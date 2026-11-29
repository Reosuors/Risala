
window.FirebaseBridge = (() => {
  let app = null, auth = null, db = null, confirmationResult = null;
  let ready = false, usingFirebase = false;
  let unsubs = [];

  function getSavedConfig() {
    try {
      const s = localStorage.getItem('risala_firebase_config');
      if (s) {
        const parsed = JSON.parse(s);
        if (parsed && parsed.apiKey && parsed.projectId) return parsed;
      }
    } catch {}
    const c = window.PULSECHAT_FIREBASE_CONFIG || {};
    if (c.apiKey && c.projectId) return c;
    return null;
  }

  function loadScript(src) {
    return new Promise((res, rej) => {
      if (document.querySelector(`script[src="${src}"]`)) return res();
      const s = document.createElement('script');
      s.src = src; s.onload = res; s.onerror = rej;
      document.head.appendChild(s);
    });
  }

  async function init() {
    const cfg = getSavedConfig();
    if (!cfg) { ready = true; usingFirebase = false; return false; }
    try {
      await loadScript('https://www.gstatic.com/firebasejs/10.12.5/firebase-app-compat.js');
      await loadScript('https://www.gstatic.com/firebasejs/10.12.5/firebase-auth-compat.js');
      await loadScript('https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore-compat.js');
      if (!firebase.apps.length) app = firebase.initializeApp(cfg);
      else app = firebase.app();
      auth = firebase.auth();
      db = firebase.firestore();
      usingFirebase = true; ready = true;
      return true;
    } catch (e) {
      console.warn('Firebase init fallback to local mode:', e);
      usingFirebase = false; ready = true;
      return false;
    }
  }

  async function saveConfig(jsonText) {
    const parsed = JSON.parse(jsonText);
    if (!parsed.apiKey || !parsed.projectId) throw new Error('تأكد من وجود apiKey و projectId');
    localStorage.setItem('risala_firebase_config', JSON.stringify(parsed));
    return await init();
  }

  function clearConfig() {
    localStorage.removeItem('risala_firebase_config');
    usingFirebase = false;
  }

  async function sendPhoneOTP(fullPhone) {
    if (usingFirebase && auth) {
      if (!window._risalaRecaptcha) {
        window._risalaRecaptcha = new firebase.auth.RecaptchaVerifier('recaptcha-container', { size: 'invisible' });
      }
      confirmationResult = await auth.signInWithPhoneNumber(fullPhone, window._risalaRecaptcha);
      return { real: true, demoCode: null };
    }
    // Realistic instant OTP in local/live demo mode
    const demoCode = String(Math.floor(100000 + Math.random() * 900000));
    sessionStorage.setItem('risala_demo_otp', demoCode);
    return { real: false, demoCode };
  }

  async function verifyPhoneOTP(code, profile) {
    if (usingFirebase && confirmationResult) {
      const cred = await confirmationResult.confirm(code);
      const u = {
        id: cred.user.uid,
        name: profile.name || 'مستخدم رسالة',
        username: (profile.username || ('user_' + cred.user.uid.slice(0,5))).replace(/^@/, ''),
        phone: cred.user.phoneNumber || profile.phone,
        bio: 'متصل عبر تطبيق رسالة ⚡',
        avatar: '',
        firebase: true
      };
      await db.collection('users').doc(u.id).set(u, { merge: true });
      return u;
    }
    const expected = sessionStorage.getItem('risala_demo_otp');
    if (code !== expected && code !== '123456') throw new Error('رمز التحقق غير صحيح');
    return {
      id: 'u_me',
      name: profile.name || 'أحمد',
      username: (profile.username || 'ahmad').replace(/^@/, ''),
      phone: profile.phone,
      bio: 'مطور تطبيق رسالة ⚡',
      avatar: '',
      firebase: false
    };
  }

  async function emailLogin(email, password, name) {
    if (usingFirebase && auth) {
      let cred;
      try { cred = await auth.signInWithEmailAndPassword(email, password); }
      catch { cred = await auth.createUserWithEmailAndPassword(email, password); }
      const u = {
        id: cred.user.uid,
        name: name || email.split('@')[0],
        username: email.split('@')[0].replace(/[^a-zA-Z0-9_]/g, ''),
        email, phone: '', bio: 'متصل عبر رسالة ⚡', avatar: '', firebase: true
      };
      await db.collection('users').doc(u.id).set(u, { merge: true });
      return u;
    }
    return {
      id: 'u_me',
      name: name || email.split('@')[0] || 'أحمد',
      username: (email.split('@')[0] || 'ahmad').replace(/[^a-zA-Z0-9_]/g, ''),
      email, phone: '', bio: 'مطور تطبيق رسالة ⚡', avatar: '', firebase: false
    };
  }

  async function syncMessage(chatId, msg) {
    if (!usingFirebase || !db) return;
    try {
      await db.collection('chats').doc(chatId).collection('messages').doc(msg.id).set(msg, { merge: true });
    } catch (e) { console.warn('Firestore syncMessage:', e); }
  }

  async function syncChat(chat) {
    if (!usingFirebase || !db) return;
    try {
      const copy = { ...chat };
      delete copy.messages;
      await db.collection('chats').doc(chat.id).set(copy, { merge: true });
    } catch (e) { console.warn('Firestore syncChat:', e); }
  }

  async function syncStory(story) {
    if (!usingFirebase || !db) return;
    try {
      await db.collection('stories').doc(story.id).set(story, { merge: true });
    } catch (e) { console.warn('Firestore syncStory:', e); }
  }

  function subscribeChat(chatId, onRemoteMsg) {
    unsubs.forEach(fn => { try { fn(); } catch {} });
    unsubs = [];
    if (!usingFirebase || !db) return;
    const u = db.collection('chats').doc(chatId).collection('messages')
      .orderBy('ts', 'asc').limitToLast(100)
      .onSnapshot(snap => {
        snap.docChanges().forEach(ch => {
          if (ch.type === 'added') onRemoteMsg(ch.doc.data());
        });
      }, err => console.warn('onSnapshot:', err));
    unsubs.push(u);
  }

  return {
    init, saveConfig, clearConfig, getSavedConfig,
    sendPhoneOTP, verifyPhoneOTP, emailLogin,
    syncMessage, syncChat, syncStory, subscribeChat,
    isFirebase: () => usingFirebase
  };
})();
