const admin = require('firebase-admin');

const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();

function getKSTNow() {
  const now = new Date(Date.now() + 9 * 60 * 60 * 1000);
  const dateStr = now.toISOString().slice(0, 10);
  const hours = now.getUTCHours();
  const mins = now.getUTCMinutes();
  return { dateStr, nowStr: `${String(hours).padStart(2,'0')}:${String(mins).padStart(2,'0')}`, nowTotalMins: hours * 60 + mins };
}

function toMins(timeStr) {
  if (!timeStr || !timeStr.includes(':')) return null;
  const [h, m] = timeStr.split(':').map(Number);
  return h * 60 + m;
}

async function run() {
  const { dateStr, nowStr, nowTotalMins } = getKSTNow();
  console.log(`=== 실행 시각(KST): ${dateStr} ${nowStr} ===`);

  const snapshot = await db.collection('tdo').get();
  console.log(`총 문서 수: ${snapshot.size}`);

  for (const doc of snapshot.docs) {
    const data = doc.data();
    const tokens = data.fcmTokens || [];
    console.log(`\n문서 [${doc.id}] / 토큰 수: ${tokens.length}`);
    if (tokens.length === 0) continue;

    const toNotify = [];

    // 1. 일반 일정(items) 확인
    (data.items || []).forEach(item => {
      if (item.start <= dateStr && (item.end || item.start) >= dateStr && item.time && !item.done) {
        const m = toMins(item.time);
        console.log(`  - 오늘 일정: "${item.title}" / 시간: ${item.time} / 완료: ${item.done}`);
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
      console.log(`  - 오늘 루틴: "${st.title || r.title}" / 시간: ${t}`);
      if (m !== null && nowTotalMins >= m && nowTotalMins < m + 5) {
        toNotify.push({ title: st.title || r.title, time: t });
      }
    });

    console.log(`  => 발송 대상 수: ${toNotify.length}`);

    for (const n of toNotify) {
      const res = await admin.messaging().sendEachForMulticast({
        tokens,
        notification: {
          title: `TDO · ${n.time}`,
          body: `${n.title} 할 시간이에요!`
        }
      });
      console.log(`  => 발송 결과: 성공 ${res.successCount} / 실패 ${res.failureCount}`);
      if (res.failureCount > 0) {
        res.responses.forEach((r, i) => {
          if (!r.success) console.log(`     실패 원인[${i}]:`, r.error.message);
        });
      }
    }
  }
}

run().catch(console.error);
