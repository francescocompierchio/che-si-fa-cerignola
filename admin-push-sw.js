/* Worker separato, limitato alla pagina admin. Nessun topic o iscrizione pubblica. */
self.addEventListener("notificationclick",event=>{
  if(event.notification.tag!=="csf-admin-push")return;
  event.stopImmediatePropagation();
  event.notification.close();
  event.waitUntil((async()=>{
    const target=new URL("admin.html",self.location.href).href;
    const windows=await self.clients.matchAll({type:"window",includeUncontrolled:true});
    const admin=windows.find(c=>c.url.split(/[?#]/)[0]===target);
    if(admin)await admin.focus();else await self.clients.openWindow(target);
  })());
});
importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js");
const firebaseConfig = {
      apiKey: "AIzaSyB9XXi9bFa6qSFVcQHFc8KgULhK0fxrGfY",
      authDomain: "chesifa-cerignola.firebaseapp.com",
      databaseURL: "https://chesifa-cerignola-default-rtdb.europe-west1.firebasedatabase.app",
      projectId: "chesifa-cerignola",
      storageBucket: "chesifa-cerignola.firebasestorage.app",
      messagingSenderId: "953544345505",
      appId: "1:953544345505:web:4ec5aa4d1468975d1e2de0"
    };
firebase.initializeApp(firebaseConfig);
firebase.messaging();
