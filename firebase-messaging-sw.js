importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: "AIzaSyDX0d7mg4QZyPpInb4ylQ8JShZKu1-hE1c",
  authDomain: "tdoconnect-ee90b.firebaseapp.com",
  projectId: "tdoconnect-ee90b",
  storageBucket: "tdoconnect-ee90b.firebasestorage.app",
  messagingSenderId: "55083159670",
  appId: "1:55083159670:web:8efc7f3a6898defb42cf57"
});

const messaging = firebase.messaging();
