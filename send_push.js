const admin = require('firebase-admin');

const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();

// 한국 시간(KST) 기준 현재 날짜(YYYY-MM-DD)와 시각(HH:MM) 구하기
function getKSTNow() {
  const now = new Date(Date.now() + 9 * 60 * 60 * 1000);
  const dateStr = now.toISOString().slice(0, 10);
  const hours = now.getUTCHours();
  const mins = now.getUTCMinutes();
  return { dateStr, nowTotalMins: hours * 60 + mins };
}

function toMins(timeStr) {
  if (!timeStr || !timeStr.includes(':')) return null;
  const [h, m] = timeStr.split(':').map(Number);
  return h * 60 + m;
}

async function run() {
  const { dateStr, nowTotalMins } = getKSTNow();
  const snapshot = await db.collection('tdo').get();

  for (const doc of snapshot.docs) {
    const data = doc.data();
    const tokens = data.fcmTokens || [];
    if (tokens.length === 0) continue;

    const toNotify = [];

    // 1. 일반 일정(items) 확인
    (data.items || []).forEach(item => {
      if (item.start <= dateStr && (item.end || item.start) >= dateStr && item.time && !item.done) {
        const m = toMins(item.time);
        if (m !== null && nowTotalMins >= m && nowTotalMins < m + 5) {
          toNotify.push({ title: item.title, time: item.time });
        }
      }
    });

    // 2. 매일 루틴(routines) 확인
    (data.routines || []).forEach(r => {
      if (r.startDate && dateStr < r.startDate) return;
      if (r.endDate && dateStr > r.endDate) return;
      const st = (data.routineStates || {})[`${dateStr}_${r.id}`] || {};
      if (st.skip || st.done) return;

      const t = st.time !== undefined ? st.time : r.time;
      const m = toMins(t);
      if (m !== null && nowTotalMins >= m && nowTotalMins < m + 5) {
        toNotify.push({ title: st.title || r.title, time: t });
      }
    });

    // 알림 발송
    for (const n of toNotify) {
      await admin.messaging().sendEachForMulticast({
        tokens,
        notification: {
          title: `TDO · ${n.time}`,
          body: `${n.title} 할 시간이에요!`
        }
      });
      console.log(`Sent to ${doc.id}: ${n.title}`);
    }
  }
}

run().catch(console.error);
