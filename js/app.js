
(() => {
  const STORAGE_KEY = 'risala_app_state_v1';

  const PUBLIC_DIRECTORY = [
    { id: 'pub_devs', name: 'مجتمع مطوري رسالة 💻', type: 'public', desc: 'قروب عام لتبادل أفكار البوتات ومحرّك سوبارو والبرمجة', members: ['أحمد','سارة','يوسف','عمر','نور'], inviteCode: 'RISALA-DEVS' },
    { id: 'pub_anime', name: 'نادي الأنمي والألعاب 🎮', type: 'public', desc: 'نقاشات Re:Zero و Undertale والألعاب المستقلة', members: ['أحمد','خالد','ريم','سوبارو'], inviteCode: 'ANIME-CLUB' },
    { id: 'pub_english', name: 'تعلّم الإنجليزية معاً 🇬🇧', type: 'public', desc: 'ممارسة يومية ومحادثات وتحديات مفردات', members: ['أحمد','منى','طارق'], inviteCode: 'ENG-HUB' }
  ];

  const App = {
    state: null,
    activeChatId: null,
    activeNav: 'chats',
    activeFilter: 'all',
    storageCat: 'all',
    replyToId: null,
    searchQuery: '',
    inChatQuery: '',
    mediaRecorder: null,
    audioChunks: [],
    storyTimer: null,
    storyIdx: 0,

    uid: () => 'id_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7),

    toast(msg) {
      const el = document.getElementById('toast');
      el.textContent = msg;
      el.classList.remove('hidden');
      clearTimeout(this._toastT);
      this._toastT = setTimeout(() => el.classList.add('hidden'), 3000);
    },

    esc(s) {
      return String(s ?? '').replace(/[&<>"']/g, m => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]));
    },

    fmtTime(ts) {
      return new Date(ts).toLocaleTimeString(this.state?.lang === 'en' ? 'en-US' : 'ar', { hour: '2-digit', minute: '2-digit' });
    },

    defaultState(user) {
      const now = Date.now();
      const guardBot = {
        id: 'bot_guard_1', name: 'حارس رسالة 🛡️', username: 'RisalaGuardBot',
        template: 'guard', active: true, token: BotEngine.generateToken('RisalaGuardBot'),
        code: BotEngine.DEFAULT_CUSTOM_CODE, createdAt: now
      };
      const gamesBot = {
        id: 'bot_games_1', name: 'بوت الألعاب 🎮', username: 'RisalaGamesBot',
        template: 'games', active: true, token: BotEngine.generateToken('RisalaGamesBot'),
        code: BotEngine.DEFAULT_CUSTOM_CODE, createdAt: now
      };
      return {
        user,
        lang: 'ar',
        theme: 'emerald',
        subaru: { enabled: true, archiveEnabled: true, schedules: [], points: 20, secretNum: null },
        bots: [guardBot, gamesBot],
        stories: [
          {
            id: 'st_1', uid: 'u_sara', name: 'سارة', text: 'أهلاً بالجميع في تطبيق رسالة ⚡ التصميم رهيب!',
            bg: 'linear-gradient(135deg,#00a884,#0284c7)', ts: now - 3600_000, seen: false
          },
          {
            id: 'st_2', uid: 'u_subaru', name: 'سوبارو', text: '✦ محرّك سوبارو جاهز! اكتب .الاوامر في أي شات وجرّب السحر ⚡',
            bg: 'linear-gradient(135deg,#6d28d9,#db2777)', image: 'assets/subaru.jpg', ts: now - 1800_000, seen: false
          }
        ],
        chats: [
          {
            id: 'chat_public_main', name: 'قروب رسالة العام 🌐', type: 'public',
            desc: 'القروب العام الرسمي لتجربة المحادثات، بوت الحماية، ومحرّك سوبارو!',
            inviteCode: 'RISALA-MAIN', members: [user.name, 'سارة', 'يوسف', 'حارس رسالة 🛡️'],
            adminIds: [user.id], botIds: ['bot_guard_1', 'bot_games_1'], unread: 1,
            settings: { lockLinks: false, welcome: true, welcomeText: 'أهلاً {اسم} نورت {قروب} 🎉', bannedWords: [], locked: false, autoPin: false, autoDeleteMins: 0 },
            pinnedMsgId: null,
            messages: [
              { id: 'm1', senderId: 'u_sara', senderName: 'سارة', senderType: 'user', text: 'أهلاً بك في **تطبيق رسالة**! 👋 جرّب الستوريات فوق، أو اكتب `/rules` لبوت الحماية، أو `.الاوامر` لمحرّك سوبارو ⚡', ts: now - 240_000, reactions: { '🔥': ['u_sara'] } },
              { id: 'm2', senderId: 'bot_guard_1', senderName: 'حارس رسالة 🛡️', senderType: 'bot', text: '🛡️ بوت الحماية مفعّل في هذا القروب! اكتب `/lock_links` لمنع الروابط أو `/dice` لبوت الألعاب.', ts: now - 120_000, buttons: [{ label: '🛡️ قواعد الحماية', sendText: '/rules' }, { label: '⚡ أوامر سوبارو', sendText: '.الاوامر' }] }
            ]
          },
          {
            id: 'chat_private_squad', name: 'قروب الأصدقاء الخاص 🔒', type: 'private',
            desc: 'مجموعة خاصة برمز دعوة سري', inviteCode: 'PRIV-8842',
            members: [user.name, 'يوسف', 'عمر'], adminIds: [user.id], botIds: [], unread: 0,
            settings: { lockLinks: false, welcome: false, bannedWords: [], locked: false },
            messages: [
              { id: 'm3', senderId: 'u_yousef', senderName: 'يوسف', senderType: 'user', text: 'يا هلا! هذا قروب خاص ما يدخله غير اللي معه رمز الدعوة 🔒', ts: now - 600_000 }
            ]
          },
          {
            id: 'chat_dm_sara', name: 'سارة', type: 'dm', username: 'sara', phone: '+44 7700 900123',
            desc: 'متصلة الآن 🟢', members: [user.name, 'سارة'], adminIds: [user.id], botIds: [], unread: 0, settings: {},
            messages: [
              { id: 'm4', senderId: 'u_sara', senderName: 'سارة', senderType: 'user', text: 'مرحباً! تقدر ترسل رسائل صوتية 🎙️ أو صور 📎 أو ردود وتفاعلات هنا.', ts: now - 900_000 }
            ]
          },
          {
            id: 'chat_saved', name: 'الرسائل المحفوظة 🔖', type: 'dm',
            desc: 'مساحتك السحابية الشخصية للملاحظات والملفات', members: [user.name], adminIds: [user.id], botIds: [], unread: 0, settings: {},
            messages: [
              { id: 'm5', senderId: 'system', senderName: 'النظام', senderType: 'system', text: '🔖 احفظ ملاحظاتك، ملفاتك، وأوامر سوبارو الخاصة هنا.', ts: now - 1200_000 }
            ]
          },
          {
            id: 'chat_bot_guard', name: 'حارس رسالة 🛡️', type: 'bot', botId: 'bot_guard_1', username: 'RisalaGuardBot',
            desc: 'بوت جاهز لحماية القروبات', members: [user.name, 'حارس رسالة 🛡️'], adminIds: [user.id], botIds: ['bot_guard_1'], unread: 0, settings: {},
            messages: [
              { id: 'm6', senderId: 'bot_guard_1', senderName: 'حارس رسالة 🛡️', senderType: 'bot', text: '🛡️ مرحباً! أنا بوت حماية القروبات الجاهز. يمكنك إضافتي لأي قروب من زر المعلومات (ℹ️) أو صناعة بوت جديد بكودك الخاص من استوديو البوتات 🤖', ts: now - 1500_000 }
            ]
          }
        ]
      };
    },

    save() {
      if (!this.state) return;
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state)); } catch (e) { console.warn('save err', e); }
    },

    load() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) return JSON.parse(raw);
      } catch {}
      return null;
    },

    async init() {
      const fbOk = await FirebaseBridge.init();
      this.updateFirebaseBadge(fbOk);
      this.bindAuthEvents();
      this.bindAppEvents();

      const saved = this.load();
      if (saved && saved.user) {
        this.state = saved;
        this.enterApp();
      }
    },

    updateFirebaseBadge(isFb) {
      const badgeText = document.getElementById('auth-firebase-badge-text');
      const livePill = document.getElementById('live-mode-pill');
      if (badgeText) {
        badgeText.textContent = isFb
          ? '🔥 متصل بـ Firebase الحقيقي (Phone SMS OTP + Firestore Realtime)'
          : 'وضع فوري جاهز للتجربة · يدعم ربط Firebase Phone OTP الحقيقي بأي لحظة';
      }
      if (livePill) {
        livePill.textContent = isFb ? 'Firebase لايف 🔥' : 'فوري ⚡';
        livePill.classList.toggle('firebase', isFb);
      }
    },

    bindAuthEvents() {
      document.querySelectorAll('.auth-tab').forEach(btn => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('.auth-tab').forEach(b => b.classList.remove('active'));
          document.querySelectorAll('.auth-panel').forEach(p => p.classList.remove('active'));
          btn.classList.add('active');
          document.getElementById(`auth-${btn.dataset.authTab}-panel`).classList.add('active');
        });
      });

      document.getElementById('btn-send-otp').addEventListener('click', async () => {
        const cc = document.getElementById('auth-country').value;
        const phone = document.getElementById('auth-phone').value.trim().replace(/\s+/g, '');
        if (phone.length < 6) return this.toast('⚠️ أدخل رقم هاتف صحيح');
        const full = cc + phone.replace(/^0+/, '');
        try {
          const res = await FirebaseBridge.sendPhoneOTP(full);
          document.getElementById('phone-step-1').classList.add('hidden');
          document.getElementById('phone-step-2').classList.remove('hidden');
          const info = document.getElementById('otp-info-box');
          if (res.real) {
            info.innerHTML = `📲 تم إرسال رسالة SMS حقيقية برمز التحقق إلى <b dir="ltr">${this.esc(full)}</b>`;
          } else {
            info.innerHTML = `📲 تم إرسال رمز التحقق للرقم <b dir="ltr">${this.esc(full)}</b><br/>⚡ رمز الدخول الفوري (وضع التجربة): <b style="font-size:18px;color:#c084fc">${res.demoCode}</b>`;
            document.getElementById('auth-otp').value = res.demoCode;
          }
        } catch (err) {
          this.toast('❌ خطأ بإرسال الرمز: ' + err.message);
        }
      });

      document.getElementById('btn-back-phone').addEventListener('click', () => {
        document.getElementById('phone-step-2').classList.add('hidden');
        document.getElementById('phone-step-1').classList.remove('hidden');
      });

      document.getElementById('btn-verify-otp').addEventListener('click', async () => {
        const code = document.getElementById('auth-otp').value.trim();
        const cc = document.getElementById('auth-country').value;
        const phone = cc + document.getElementById('auth-phone').value.trim().replace(/^0+/, '');
        const name = document.getElementById('auth-name').value.trim() || 'أحمد';
        const username = document.getElementById('auth-username').value.trim() || 'ahmad';
        try {
          const user = await FirebaseBridge.verifyPhoneOTP(code, { name, username, phone });
          this.state = this.load() || this.defaultState(user);
          this.state.user = user;
          this.save();
          this.enterApp();
        } catch (err) {
          this.toast('❌ ' + err.message);
        }
      });

      document.getElementById('btn-email-login').addEventListener('click', async () => {
        const email = document.getElementById('auth-email').value.trim();
        const pass = document.getElementById('auth-pass').value.trim();
        const name = document.getElementById('auth-email-name').value.trim() || 'أحمد';
        if (!email.includes('@') || pass.length < 4) return this.toast('⚠️ أدخل بريد صحيح وكلمة مرور (4 أحرف+)');
        try {
          const user = await FirebaseBridge.emailLogin(email, pass, name);
          this.state = this.load() || this.defaultState(user);
          this.state.user = user;
          this.save();
          this.enterApp();
        } catch (err) {
          this.toast('❌ ' + err.message);
        }
      });

      document.getElementById('btn-quick-demo').addEventListener('click', () => {
        const name = document.getElementById('auth-name').value.trim() || 'أحمد';
        const username = document.getElementById('auth-username').value.trim() || 'ahmad';
        const user = { id: 'u_me', name, username, phone: '+44 7407785671', bio: 'مؤسس تطبيق رسالة ⚡', avatar: '', firebase: false };
        this.state = this.load() || this.defaultState(user);
        this.state.user = user;
        this.save();
        this.enterApp();
      });

      document.getElementById('btn-open-fb-from-auth').addEventListener('click', () => this.openFirebaseModal());
      document.getElementById('btn-lang-auth').addEventListener('click', () => this.toggleLang());
    },

    enterApp() {
      document.getElementById('auth-screen').classList.add('hidden');
      document.getElementById('app-shell').classList.remove('hidden');
      this.applyTheme(this.state.theme || 'emerald');
      this.applyLang(this.state.lang || 'ar');
      if (this.state.subaru?.enabled) {
        SubaruEngine.ensureSystemGroups(this);
        SubaruEngine.startSchedulers(this);
      }
      this.renderAll();
      if (!this.activeChatId && this.state.chats.length) {
        const first = this.state.chats.find(c => !c.systemKind) || this.state.chats[0];
        if (window.innerWidth > 860) this.selectChat(first.id);
      }
    },

    applyTheme(theme) {
      this.state && (this.state.theme = theme);
      document.documentElement.setAttribute('data-theme', theme);
    },

    applyLang(lang) {
      if (this.state) this.state.lang = lang;
      document.documentElement.lang = lang;
      document.documentElement.dir = lang === 'en' ? 'ltr' : 'rtl';
      const titleEl = document.getElementById('sidebar-title');
      if (titleEl) titleEl.textContent = lang === 'en' ? 'Risala' : 'رسالة';
    },

    toggleLang() {
      const cur = (this.state?.lang || document.documentElement.lang || 'ar');
      const next = cur === 'ar' ? 'en' : 'ar';
      this.applyLang(next);
      this.save();
      this.toast(next === 'en' ? 'Language switched to English' : 'تم التحويل إلى العربية');
    },

    bindAppEvents() {
      // Navigation buttons (desktop rail + mobile bottom nav)
      document.querySelectorAll('[data-nav]').forEach(btn => {
        btn.addEventListener('click', () => {
          this.activeNav = btn.dataset.nav;
          document.querySelectorAll('[data-nav]').forEach(b => b.classList.toggle('active', b.dataset.nav === this.activeNav));
          this.renderSidebarList();
        });
      });

      // Filter pills
      document.querySelectorAll('#filter-pills .pill').forEach(p => {
        p.addEventListener('click', () => {
          this.activeFilter = p.dataset.filter;
          document.querySelectorAll('#filter-pills .pill').forEach(x => x.classList.toggle('active', x === p));
          this.renderSidebarList();
        });
      });

      // Storage category pills
      document.querySelectorAll('#storage-tabs .pill').forEach(p => {
        p.addEventListener('click', () => {
          this.storageCat = p.dataset.scat;
          document.querySelectorAll('#storage-tabs .pill').forEach(x => x.classList.toggle('active', x === p));
          this.renderMessages();
        });
      });

      // Search
      document.getElementById('chat-search').addEventListener('input', e => {
        this.searchQuery = e.target.value.trim().toLowerCase();
        this.renderSidebarList();
      });

      // Top actions
      document.getElementById('btn-new-chat').addEventListener('click', () => this.openCreateChatModal());
      document.getElementById('empty-new-group').addEventListener('click', () => this.openCreateChatModal());
      document.getElementById('empty-open-bots').addEventListener('click', () => { this.activeNav = 'bots'; this.renderAll(); this.openCreateBotModal(); });
      document.getElementById('empty-open-subaru').addEventListener('click', () => { this.activeNav = 'subaru'; this.renderAll(); });
      document.getElementById('btn-discover').addEventListener('click', () => this.openDiscoverModal());
      document.getElementById('btn-open-settings').addEventListener('click', () => this.openSettingsModal());
      document.getElementById('btn-mobile-settings').addEventListener('click', () => this.openSettingsModal());
      document.getElementById('btn-my-profile').addEventListener('click', () => this.openProfileModal());
      document.getElementById('btn-toggle-lang').addEventListener('click', () => this.toggleLang());

      // Chat controls
      document.getElementById('btn-back-list').addEventListener('click', () => {
        document.getElementById('chat-stage').classList.remove('mobile-open');
      });
      document.getElementById('btn-chat-info').addEventListener('click', () => this.toggleInfoDrawer());
      document.getElementById('btn-open-chat-info').addEventListener('click', () => this.toggleInfoDrawer());
      document.getElementById('btn-close-drawer').addEventListener('click', () => document.getElementById('info-drawer').classList.add('hidden'));
      document.getElementById('btn-chat-poll').addEventListener('click', () => this.openPollModal());
      document.getElementById('btn-chat-search').addEventListener('click', () => {
        document.getElementById('inchat-search-bar').classList.toggle('hidden');
        document.getElementById('inchat-search-input').focus();
      });
      document.getElementById('btn-close-inchat-search').addEventListener('click', () => {
        this.inChatQuery = '';
        document.getElementById('inchat-search-input').value = '';
        document.getElementById('inchat-search-bar').classList.add('hidden');
        this.renderMessages();
      });
      document.getElementById('inchat-search-input').addEventListener('input', e => {
        this.inChatQuery = e.target.value.trim().toLowerCase();
        this.renderMessages();
      });
      document.getElementById('btn-unpin-banner').addEventListener('click', () => {
        const c = this.getActiveChat();
        if (c) { c.pinnedMsgId = null; this.save(); this.renderChatHeaderAndPin(); }
      });
      document.getElementById('btn-cancel-reply').addEventListener('click', () => this.setReply(null));

      // Quick Subaru command bar
      document.querySelectorAll('.sq-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          document.getElementById('msg-input').value = btn.dataset.cmd;
          this.sendCurrentInput();
        });
      });

      // Composer send
      document.getElementById('btn-send').addEventListener('click', () => this.sendCurrentInput());
      const input = document.getElementById('msg-input');
      input.addEventListener('keydown', e => {
        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); this.sendCurrentInput(); }
      });

      // File / image attachment
      document.getElementById('file-upload').addEventListener('change', e => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = reader.result;
          if (file.type.startsWith('image/')) this.sendMessage({ text: file.name, image: dataUrl });
          else if (file.type.startsWith('audio/')) this.sendMessage({ text: '🎵 ' + file.name, audio: dataUrl });
          else this.sendMessage({ text: '', file: { name: file.name, size: file.size, dataUrl } });
        };
        reader.readAsDataURL(file);
        e.target.value = '';
      });

      // Voice note recorder
      document.getElementById('btn-voice-rec').addEventListener('click', () => this.toggleVoiceRecord());

      // Modal close
      document.getElementById('btn-close-modal').addEventListener('click', () => this.closeModal());
      document.getElementById('modal-backdrop').addEventListener('click', e => {
        if (e.target.id === 'modal-backdrop') this.closeModal();
      });

      // Story viewer
      document.getElementById('btn-close-story').addEventListener('click', () => this.closeStoryViewer());
      document.getElementById('sv-next').addEventListener('click', () => this.stepStory(1));
      document.getElementById('sv-prev').addEventListener('click', () => this.stepStory(-1));
      document.querySelectorAll('.sreact').forEach(b => {
        b.addEventListener('click', () => {
          const st = this.getActiveStories()[this.storyIdx];
          this.toast(`تم إرسال تفاعل ${b.dataset.r} على ستوري ${st?.name || ''}`);
        });
      });
      document.getElementById('sv-reply-send').addEventListener('click', () => {
        const inp = document.getElementById('sv-reply-input');
        const txt = inp.value.trim();
        if (!txt) return;
        const st = this.getActiveStories()[this.storyIdx];
        inp.value = '';
        this.closeStoryViewer();
        const dm = this.state.chats.find(c => c.type === 'dm' && c.name === st.name) || this.state.chats[0];
        if (dm) {
          this.selectChat(dm.id);
          this.sendMessage({ text: `↩️ رد على ستوري "${st.name}": ${txt}` });
        }
      });
    },

    async toggleVoiceRecord() {
      const btn = document.getElementById('btn-voice-rec');
      if (this.mediaRecorder && this.mediaRecorder.state === 'recording') {
        this.mediaRecorder.stop();
        btn.classList.remove('recording');
        return;
      }
      if (!navigator.mediaDevices?.getUserMedia) return this.toast('⚠️ التسجيل الصوتي غير مدعوم في هذا المتصفح');
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        this.audioChunks = [];
        this.mediaRecorder = new MediaRecorder(stream);
        this.mediaRecorder.ondataavailable = e => this.audioChunks.push(e.data);
        this.mediaRecorder.onstop = () => {
          stream.getTracks().forEach(t => t.stop());
          const blob = new Blob(this.audioChunks, { type: 'audio/webm' });
          const r = new FileReader();
          r.onload = () => this.sendMessage({ text: '🎙️ رسالة صوتية', audio: r.result });
          r.readAsDataURL(blob);
        };
        this.mediaRecorder.start();
        btn.classList.add('recording');
        this.toast('🎙️ جاري التسجيل... اضغط مرة أخرى للإرسال');
      } catch {
        this.toast('⚠️ يرجى السماح بصلاحية الميكروفون للتسجيل');
      }
    },

    getActiveChat() {
      return this.state?.chats.find(c => c.id === this.activeChatId) || null;
    },

    getActiveStories() {
      const cutoff = Date.now() - 24 * 3600 * 1000;
      return (this.state?.stories || []).filter(s => s.ts > cutoff);
    },

    renderAll() {
      if (!this.state) return;
      const profBtn = document.getElementById('btn-my-profile');
      if (this.state.user.avatar) profBtn.innerHTML = `<img src="${this.state.user.avatar}" alt="avatar" />`;
      else profBtn.textContent = (this.state.user.name || 'أ')[0];

      document.getElementById('rail-subaru-dot').classList.toggle('hidden', !this.state.subaru?.enabled);
      const totalUnread = this.state.chats.reduce((a, c) => a + (c.unread || 0), 0);
      const bEl = document.getElementById('badge-chats');
      bEl.textContent = totalUnread;
      bEl.classList.toggle('hidden', totalUnread === 0);

      this.renderStories();
      this.renderSidebarList();
      if (this.activeChatId) {
        this.renderChatHeaderAndPin();
        this.renderMessages();
      }
    },

    renderStories() {
      const strip = document.getElementById('stories-strip');
      const stories = this.getActiveStories();
      let html = `<div class="story-item" id="btn-add-story">
        <div class="story-ring add"><div class="story-ring-inner">➕</div></div>
        <span class="story-name">ستوريك</span>
      </div>`;
      stories.forEach((st, idx) => {
        html += `<div class="story-item" data-story-idx="${idx}">
          <div class="story-ring ${st.seen ? 'seen' : ''}">
            <div class="story-ring-inner">${st.image ? `<img src="${st.image}" alt="" />` : this.esc(st.name[0])}</div>
          </div>
          <span class="story-name">${this.esc(st.name)}</span>
        </div>`;
      });
      strip.innerHTML = html;
      document.getElementById('btn-add-story').addEventListener('click', () => this.openStoryCreatorModal());
      strip.querySelectorAll('[data-story-idx]').forEach(el => {
        el.addEventListener('click', () => this.openStoryViewer(parseInt(el.dataset.storyIdx, 10)));
      });
    },

    renderSidebarList() {
      const list = document.getElementById('sidebar-list');
      const filterRow = document.getElementById('filter-pills');
      filterRow.classList.toggle('hidden', this.activeNav !== 'chats');

      if (this.activeNav === 'bots') return this.renderBotsSidebar(list);
      if (this.activeNav === 'subaru') return this.renderSubaruSidebar(list);

      let chats = [...this.state.chats];
      if (this.activeNav === 'groups') {
        chats = chats.filter(c => c.type === 'public' || c.type === 'private' || c.type === 'channel');
      } else if (this.activeFilter !== 'all') {
        chats = chats.filter(c => c.type === this.activeFilter);
      }
      if (this.searchQuery) {
        chats = chats.filter(c =>
          c.name.toLowerCase().includes(this.searchQuery) ||
          (c.desc || '').toLowerCase().includes(this.searchQuery) ||
          (c.username || '').toLowerCase().includes(this.searchQuery)
        );
      }

      if (!chats.length) {
        list.innerHTML = `<div class="panel-card" style="text-align:center"><h4>لا توجد محادثات هنا</h4><p>أنشئ محادثة أو قروب عام/خاص جديد، أو اكتشف القروبات العامة.</p><button class="btn btn-primary btn-sm" id="btn-empty-create">➕ إنشاء جديد</button></div>`;
        document.getElementById('btn-empty-create')?.addEventListener('click', () => this.openCreateChatModal());
        return;
      }

      list.innerHTML = chats.map(c => {
        const last = c.messages[c.messages.length - 1];
        const preview = last ? (last.text || (last.image ? '🖼️ صورة' : last.audio ? '🎙️ رسالة صوتية' : last.poll ? '📊 تصويت' : '📎 ملف')) : (c.desc || '');
        const avClass = c.systemKind ? 'subaru' : c.type;
        const badge = c.systemKind ? `<span class="mini-tag subaru">⚡ سوبارو</span>`
          : c.type === 'bot' ? `<span class="mini-tag bot">بوت</span>`
          : c.type === 'public' ? `<span class="mini-tag">عام</span>`
          : c.type === 'private' ? `<span class="mini-tag">خاص</span>` : '';
        return `<div class="chat-row ${c.id === this.activeChatId ? 'active' : ''}" data-chat-id="${c.id}">
          <div class="avatar ${avClass}">${c.avatarImg ? `<img src="${c.avatarImg}" alt="" />` : this.esc(c.name[0])}</div>
          <div class="chat-row-body">
            <div class="chat-row-top">
              <div class="chat-row-name">${this.esc(c.name)} ${badge}</div>
              <span class="chat-row-time">${last ? this.fmtTime(last.ts) : ''}</span>
            </div>
            <div class="chat-row-bottom">
              <div class="chat-row-preview">${this.esc(preview)}</div>
              ${c.unread ? `<span class="unread-dot">${c.unread}</span>` : ''}
            </div>
          </div>
        </div>`;
      }).join('');

      list.querySelectorAll('[data-chat-id]').forEach(el => {
        el.addEventListener('click', () => this.selectChat(el.dataset.chatId));
      });
    },

    renderBotsSidebar(list) {
      const bots = this.state.bots || [];
      let html = `<div class="panel-card">
        <h4>🤖 استوديو صنع البوتات (BotFather)</h4>
        <p>اصنع بوتك الخاص بضغطة زر: اختر <b>بوت جاهز</b> (حماية قروبات، تواصل، ألعاب، أو شامل) أو <b>اكتب كود JavaScript</b> خاص بك!</p>
        <button class="btn btn-primary btn-full" id="btn-create-bot-side">➕ صناعة بوت جديد</button>
      </div>`;

      bots.forEach(b => {
        const tpl = BotEngine.TEMPLATES[b.template] || BotEngine.TEMPLATES.custom;
        html += `<div class="panel-card">
          <h4>${tpl.icon} ${this.esc(b.name)} <span class="mini-tag bot">@${this.esc(b.username)}</span></h4>
          <p>${this.esc(tpl.name)} · التوكن: <code style="font-size:11px">${this.esc(b.token.slice(0,18))}…</code></p>
          <div class="row-gap" style="flex-wrap:wrap">
            <button class="btn btn-soft btn-sm" data-open-bot="${b.id}">💬 فتح الشات</button>
            <button class="btn btn-ghost btn-sm" data-edit-bot="${b.id}">⚙️ تعديل / الكود</button>
            <button class="btn btn-ghost btn-sm" data-add-bot-group="${b.id}">➕ إضافة لقروب</button>
          </div>
        </div>`;
      });

      list.innerHTML = html;
      document.getElementById('btn-create-bot-side').addEventListener('click', () => this.openCreateBotModal());
      list.querySelectorAll('[data-open-bot]').forEach(el => el.addEventListener('click', () => this.openBotChat(el.dataset.openBot)));
      list.querySelectorAll('[data-edit-bot]').forEach(el => el.addEventListener('click', () => this.openCreateBotModal(el.dataset.editBot)));
      list.querySelectorAll('[data-add-bot-group]').forEach(el => el.addEventListener('click', () => this.openAssignBotModal(el.dataset.addBotGroup)));
    },

    renderSubaruSidebar(list) {
      const s = this.state.subaru;
      const activeScheds = (s.schedules || []).filter(x => x.active).length;
      list.innerHTML = `
        <div class="panel-card" style="border-color:rgba(168,85,247,0.4)">
          <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px">
            <div class="avatar subaru"><img src="assets/subaru.jpg" alt="Subaru" /></div>
            <div>
              <h4 style="margin:0">⚡ محرّك سوبارو (Userbot)</h4>
              <span style="font-size:11.5px;color:#d8b4fe">ميزة اختيارية مستوحاة من Telethon / Source Subaru</span>
            </div>
          </div>
          <p>يمكن لأي مستخدم تفعيل أو إيقاف المحرّك لحسابه! عند التفعيل تعمل جميع أوامر النقطة (<code>.الاوامر</code>، <code>.جدولة</code>، <code>.فحص</code>، <code>.qr</code>، الإدارة والتسلية) مع قروبي السجل والتخزين التلقائيين.</p>
          <div class="switch-row">
            <strong>تفعيل محرّك سوبارو لحسابي</strong>
            <label class="switch"><input type="checkbox" id="chk-subaru-on" ${s.enabled ? 'checked' : ''} /><span class="slider"></span></label>
          </div>
          <div class="switch-row">
            <span>🗄️ الأرشفة التلقائية في STORAGE</span>
            <label class="switch"><input type="checkbox" id="chk-subaru-arch" ${s.archiveEnabled ? 'checked' : ''} /><span class="slider"></span></label>
          </div>
        </div>
        <div class="panel-card">
          <h4>📋🗄️ قروبات المحرّك التلقائية</h4>
          <p>النشرات النشطة: <b>${activeScheds}</b> · نقاطك: <b>${s.points || 0} 🏆</b></p>
          <div class="row-gap" style="flex-wrap:wrap">
            <button class="btn btn-violet btn-sm" id="btn-open-log">📋 قروب السجل (LOG)</button>
            <button class="btn btn-soft btn-sm" id="btn-open-storage">🗄️ قروب التخزين</button>
          </div>
        </div>
        <div class="panel-card">
          <h4>📜 جرّب الأوامر فوراً في الشات</h4>
          <p><code>.الاوامر</code> · <code>.فحص</code> · <code>.جدولة 5 مرحباً {قروب} {وقت}</code> · <code>.مسح 5</code> · <code>.تثبيت</code> · <code>.منع_روابط</code> · <code>.qr رابط</code> · <code>.نرد</code> · <code>.تهكير</code></p>
        </div>
      `;
      document.getElementById('chk-subaru-on').addEventListener('change', e => {
        this.state.subaru.enabled = e.target.checked;
        if (e.target.checked) {
          SubaruEngine.ensureSystemGroups(this);
          SubaruEngine.startSchedulers(this);
          this.toast('⚡ تم تفعيل محرّك سوبارو وإنشاء قروبي السجل والتخزين!');
        } else {
          SubaruEngine.startSchedulers(this);
          this.toast('⏸️ تم إيقاف محرّك سوبارو — رسائل النقطة أصبحت عادية');
        }
        this.save(); this.renderAll();
      });
      document.getElementById('chk-subaru-arch').addEventListener('change', e => {
        this.state.subaru.archiveEnabled = e.target.checked;
        this.save();
        this.toast(e.target.checked ? '🗄️ تم تفعيل الأرشفة التلقائية' : '⏸️ تم إيقاف الأرشفة');
      });
      document.getElementById('btn-open-log').addEventListener('click', () => {
        SubaruEngine.ensureSystemGroups(this); this.selectChat('sys_subaru_log');
      });
      document.getElementById('btn-open-storage').addEventListener('click', () => {
        SubaruEngine.ensureSystemGroups(this); this.selectChat('sys_subaru_storage');
      });
    },

    selectChat(chatId) {
      const chat = this.state.chats.find(c => c.id === chatId);
      if (!chat) return;
      this.activeChatId = chatId;
      chat.unread = 0;
      this.replyToId = null;
      this.storageCat = 'all';
      this.save();

      document.getElementById('chat-empty').classList.add('hidden');
      document.getElementById('chat-active').classList.remove('hidden');
      document.getElementById('chat-stage').classList.add('mobile-open');
      document.getElementById('reply-bar').classList.add('hidden');

      this.renderSidebarList();
      this.renderChatHeaderAndPin();
      this.renderMessages();

      FirebaseBridge.subscribeChat(chatId, remoteMsg => {
        if (!chat.messages.some(m => m.id === remoteMsg.id)) {
          chat.messages.push(remoteMsg);
          this.save();
          if (this.activeChatId === chatId) this.renderMessages();
        }
      });
    },

    renderChatHeaderAndPin() {
      const chat = this.getActiveChat();
      if (!chat) return;
      const av = document.getElementById('chat-avatar');
      av.className = 'avatar ' + (chat.systemKind ? 'subaru' : chat.type);
      av.innerHTML = chat.avatarImg ? `<img src="${chat.avatarImg}" alt="" />` : this.esc(chat.name[0]);

      document.getElementById('chat-title').textContent = chat.name;
      const tagMap = { public: 'قروب عام 🌐', private: 'قروب خاص 🔒', dm: 'خاص', bot: 'بوت 🤖', channel: 'قناة 📢' };
      document.getElementById('chat-type-tag').textContent = chat.systemKind ? 'محرّك سوبارو ⚡' : (tagMap[chat.type] || chat.type);
      document.getElementById('chat-sub').textContent = chat.type === 'dm'
        ? (chat.desc || 'متصل الآن 🟢')
        : `${(chat.members || []).length} أعضاء${chat.botIds?.length ? ` · ${chat.botIds.length} بوت` : ''}${chat.settings?.locked ? ' · 🔒 مقفول' : ''}`;

      document.getElementById('storage-tabs').classList.toggle('hidden', chat.systemKind !== 'storage');
      document.getElementById('subaru-quickbar').classList.toggle('hidden', !this.state.subaru?.enabled);

      const lockedForMe = chat.settings?.locked && !(chat.adminIds || []).includes(this.state.user.id);
      document.getElementById('composer').classList.toggle('hidden', lockedForMe);
      document.getElementById('chat-locked-notice').classList.toggle('hidden', !lockedForMe);

      const pinBanner = document.getElementById('pinned-banner');
      const pinned = chat.pinnedMsgId ? chat.messages.find(m => m.id === chat.pinnedMsgId) : null;
      if (pinned) {
        pinBanner.classList.remove('hidden');
        document.getElementById('pinned-text').textContent = pinned.text || '(مرفق)';
      } else {
        pinBanner.classList.add('hidden');
      }
    },

    renderMessages() {
      const chat = this.getActiveChat();
      if (!chat) return;
      const feed = document.getElementById('messages-feed');
      let msgs = chat.messages || [];
      if (chat.systemKind === 'storage' && this.storageCat !== 'all') {
        msgs = msgs.filter(m => m.storageCat === this.storageCat);
      }
      if (this.inChatQuery) {
        msgs = msgs.filter(m => (m.text || '').toLowerCase().includes(this.inChatQuery));
      }

      feed.innerHTML = msgs.map(m => {
        if (m.senderType === 'system') return `<div class="msg-sys">${this.esc(m.text)}</div>`;
        const isOut = m.senderId === this.state.user.id;
        const bClass = m.senderType === 'subaru' ? 'subaru-bubble' : m.senderType === 'bot' ? 'bot-bubble' : '';
        const quote = m.replyToId ? chat.messages.find(x => x.id === m.replyToId) : null;
        const quoteHtml = quote ? `<div class="msg-quote"><div class="qa">${this.esc(quote.senderName)}</div><div class="qt">${this.esc(quote.text || '(مرفق)')}</div></div>` : '';

        let bodyHtml = '';
        if (m.poll) {
          const total = m.poll.options.reduce((a, o) => a + o.votes.length, 0);
          bodyHtml = `<div class="poll-card"><div class="poll-q">📊 ${this.esc(m.poll.question)}</div>` +
            m.poll.options.map((opt, idx) => {
              const pct = total ? Math.round((opt.votes.length / total) * 100) : 0;
              const voted = opt.votes.includes(this.state.user.id);
              return `<div class="poll-opt" data-vote-msg="${m.id}" data-vote-idx="${idx}">
                <div class="poll-opt-fill" style="width:${pct}%"></div>
                <span>${voted ? '✅ ' : ''}${this.esc(opt.label)}</span>
                <span>${pct}% (${opt.votes.length})</span>
              </div>`;
            }).join('') +
            `<div class="poll-total">${total} صوت</div></div>`;
        } else {
          if (m.text) bodyHtml += `<div class="msg-text">${this.formatText(m.text)}</div>`;
          if (m.image) bodyHtml += `<img class="msg-img" src="${m.image}" alt="image" />`;
          if (m.audio) bodyHtml += `<audio class="msg-audio" controls src="${m.audio}"></audio>`;
          if (m.file) bodyHtml += `<a class="msg-file" href="${m.file.dataUrl}" download="${this.esc(m.file.name)}">📄 ${this.esc(m.file.name)} (${Math.max(1, Math.round(m.file.size/1024))} KB)</a>`;
          if (m.qrSvg) bodyHtml += `<div class="msg-qr">${m.qrSvg}</div>`;
        }

        const btnHtml = m.buttons?.length ? `<div class="inline-kb ${m.buttons.length === 1 ? 'cols-1' : ''}">` +
          m.buttons.map((b, i) => `<button class="ikb-btn" data-ikb-msg="${m.id}" data-ikb-idx="${i}">${this.esc(b.label)}</button>`).join('') +
          `</div>` : '';

        const reactEntries = Object.entries(m.reactions || {}).filter(([, arr]) => arr.length);
        const reactHtml = reactEntries.length ? `<div class="msg-reacts">` +
          reactEntries.map(([em, arr]) => `<button class="react-chip ${arr.includes(this.state.user.id) ? 'me' : ''}" data-react-msg="${m.id}" data-react-em="${em}">${em} ${arr.length}</button>`).join('') +
          `</div>` : '';

        return `<div class="msg-wrap ${isOut ? 'out' : 'in'}" data-msg-id="${m.id}">
          <div class="msg-bubble ${bClass}">
            ${!isOut || m.senderType === 'subaru' ? `<div class="msg-sender ${m.senderType || ''}">${this.esc(m.senderName)}</div>` : ''}
            ${quoteHtml}${bodyHtml}${btnHtml}${reactHtml}
            <div class="msg-meta"><span>${this.fmtTime(m.ts)}</span>${isOut ? '<span>✓✓</span>' : ''}</div>
          </div>
          <div class="msg-actions">
            <button class="mact" data-act-reply="${m.id}">↩️ رد</button>
            <button class="mact" data-act-react="${m.id}">❤️</button>
            <button class="mact" data-act-pin="${m.id}">📌</button>
            <button class="mact" data-act-del="${m.id}">🗑️</button>
          </div>
        </div>`;
      }).join('');

      feed.scrollTop = feed.scrollHeight;

      // Wire message events
      feed.querySelectorAll('[data-act-reply]').forEach(el => el.addEventListener('click', () => this.setReply(el.dataset.actReply)));
      feed.querySelectorAll('[data-act-pin]').forEach(el => el.addEventListener('click', () => { this.pinMessage(chat.id, el.dataset.actPin); this.toast('📌 تم تثبيت الرسالة'); }));
      feed.querySelectorAll('[data-act-del]').forEach(el => el.addEventListener('click', () => this.deleteMessage(chat.id, el.dataset.actDel)));
      feed.querySelectorAll('[data-act-react]').forEach(el => el.addEventListener('click', () => this.toggleReaction(chat.id, el.dataset.actReact, '❤️')));
      feed.querySelectorAll('[data-react-msg]').forEach(el => el.addEventListener('click', () => this.toggleReaction(chat.id, el.dataset.reactMsg, el.dataset.reactEm)));
      feed.querySelectorAll('[data-vote-msg]').forEach(el => el.addEventListener('click', () => this.votePoll(chat.id, el.dataset.voteMsg, parseInt(el.dataset.voteIdx, 10))));
      feed.querySelectorAll('[data-ikb-msg]').forEach(el => el.addEventListener('click', () => {
        const msg = chat.messages.find(x => x.id === el.dataset.ikbMsg);
        const btn = msg?.buttons?.[parseInt(el.dataset.ikbIdx, 10)];
        if (!btn) return;
        if (btn.subaruSection) SubaruEngine.showSection(this, chat.id, btn.subaruSection);
        else if (btn.sendText) { document.getElementById('msg-input').value = btn.sendText; this.sendCurrentInput(); }
      }));
    },

    formatText(t) {
      return this.esc(t)
        .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
        .replace(/`([^`]+)`/g, '<code style="background:rgba(0,0,0,0.28);padding:1px 5px;border-radius:5px">$1</code>')
        .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener" style="color:#7dd3fc">$1</a>');
    },

    setReply(msgId) {
      this.replyToId = msgId;
      const bar = document.getElementById('reply-bar');
      const chat = this.getActiveChat();
      const target = msgId && chat ? chat.messages.find(m => m.id === msgId) : null;
      if (!target) { bar.classList.add('hidden'); return; }
      bar.classList.remove('hidden');
      document.getElementById('reply-author').textContent = target.senderName;
      document.getElementById('reply-text').textContent = target.text || '(مرفق)';
      document.getElementById('msg-input').focus();
    },

    sendCurrentInput() {
      const inp = document.getElementById('msg-input');
      const text = inp.value.trim();
      if (!text) return;
      inp.value = '';
      this.sendMessage({ text });
    },

    sendMessage(payload) {
      const chat = this.getActiveChat();
      if (!chat) return;
      const msg = {
        id: this.uid(),
        senderId: this.state.user.id,
        senderName: this.state.user.name,
        senderType: 'user',
        text: payload.text || '',
        image: payload.image || null,
        audio: payload.audio || null,
        file: payload.file || null,
        replyToId: this.replyToId || null,
        reactions: {},
        ts: Date.now()
      };
      chat.messages.push(msg);
      this.setReply(null);

      if (chat.settings?.autoPin) chat.pinnedMsgId = msg.id;
      if (chat.settings?.autoDeleteMins > 0) {
        setTimeout(() => this.deleteMessage(chat.id, msg.id, true), chat.settings.autoDeleteMins * 60_000);
      }

      FirebaseBridge.syncMessage(chat.id, msg);

      // Run Subaru Userbot commands if enabled
      const handledBySubaru = SubaruEngine.handleCommand(this, chat, msg);
      // Run installed bots if not consumed as Subaru command
      if (!handledBySubaru) {
        BotEngine.processMessage(this, chat, msg);
      }

      // Friendly simulated reply in DM with Sara if local mode
      if (!FirebaseBridge.isFirebase() && chat.id === 'chat_dm_sara' && !handledBySubaru) {
        this.showTyping('سارة تكتب...');
        setTimeout(() => {
          this.showTyping('');
          const replyMsg = {
            id: this.uid(), senderId: 'u_sara', senderName: 'سارة', senderType: 'user',
            text: `وصلتني رسالتك "${(msg.text || 'المرفق').slice(0, 40)}"! 👍 (جرّب ربط Firebase من الإعدادات ⚙️ للدردشة الفورية مع أصدقائك الحقيقيين)`,
            ts: Date.now(), reactions: {}
          };
          chat.messages.push(replyMsg);
          SubaruEngine.archiveMessage(this, chat, replyMsg);
          this.save(); this.renderAll();
        }, 700);
      }

      this.save();
      this.renderAll();
    },

    pushBotMessage(chatId, bot, text, extra = {}) {
      const chat = this.state.chats.find(c => c.id === chatId);
      if (!chat) return null;
      const m = {
        id: this.uid(), senderId: bot.id, senderName: `${bot.name}`, senderType: 'bot',
        text, ts: Date.now(), reactions: {}, ...extra
      };
      chat.messages.push(m);
      this.save();
      if (this.activeChatId === chatId) this.renderMessages();
      return m;
    },

    pushSubaruMessage(chatId, text, extra = {}) {
      const chat = this.state.chats.find(c => c.id === chatId);
      if (!chat) return null;
      const m = {
        id: this.uid(), senderId: 'subaru', senderName: 'محرّك سوبارو ⚡', senderType: 'subaru',
        text, ts: Date.now(), reactions: {}, ...extra
      };
      chat.messages.push(m);
      this.save();
      if (this.activeChatId === chatId) this.renderMessages();
      return m;
    },

    logSystem(text) {
      const logChat = this.state.chats.find(c => c.id === 'sys_subaru_log');
      if (!logChat) return;
      logChat.messages.push({ id: this.uid(), senderId: 'subaru', senderName: 'سجل سوبارو 📋', senderType: 'subaru', text, ts: Date.now() });
      logChat.unread = (logChat.unread || 0) + 1;
    },

    createPollMessage(chatId, question, options) {
      const chat = this.state.chats.find(c => c.id === chatId);
      if (!chat) return;
      chat.messages.push({
        id: this.uid(), senderId: this.state.user.id, senderName: this.state.user.name, senderType: 'user',
        text: '', poll: { question, options: options.map(label => ({ label, votes: [] })) },
        ts: Date.now(), reactions: {}
      });
      this.save(); this.renderMessages();
    },

    votePoll(chatId, msgId, optIdx) {
      const chat = this.state.chats.find(c => c.id === chatId);
      const msg = chat?.messages.find(m => m.id === msgId);
      if (!msg?.poll) return;
      msg.poll.options.forEach((o, i) => {
        o.votes = o.votes.filter(u => u !== this.state.user.id);
        if (i === optIdx) o.votes.push(this.state.user.id);
      });
      this.save(); this.renderMessages();
    },

    toggleReaction(chatId, msgId, em) {
      const chat = this.state.chats.find(c => c.id === chatId);
      const msg = chat?.messages.find(m => m.id === msgId);
      if (!msg) return;
      msg.reactions = msg.reactions || {};
      const arr = msg.reactions[em] || [];
      if (arr.includes(this.state.user.id)) msg.reactions[em] = arr.filter(x => x !== this.state.user.id);
      else msg.reactions[em] = [...arr, this.state.user.id];
      this.save(); this.renderMessages();
    },

    pinMessage(chatId, msgId) {
      const chat = this.state.chats.find(c => c.id === chatId);
      if (!chat) return;
      chat.pinnedMsgId = msgId;
      this.save(); this.renderChatHeaderAndPin();
    },

    deleteMessage(chatId, msgId, silent) {
      const chat = this.state.chats.find(c => c.id === chatId);
      if (!chat) return;
      chat.messages = chat.messages.filter(m => m.id !== msgId);
      if (chat.pinnedMsgId === msgId) chat.pinnedMsgId = null;
      this.save();
      if (this.activeChatId === chatId) { this.renderChatHeaderAndPin(); this.renderMessages(); }
      if (!silent) this.toast('🗑️ تم حذف الرسالة');
    },

    showTyping(txt) {
      const el = document.getElementById('typing-bar');
      el.textContent = txt;
      el.classList.toggle('hidden', !txt);
    },

    // MODALS
    openModal(title, html) {
      document.getElementById('modal-title').textContent = title;
      document.getElementById('modal-body').innerHTML = html;
      document.getElementById('modal-backdrop').classList.remove('hidden');
    },
    closeModal() {
      document.getElementById('modal-backdrop').classList.add('hidden');
    },

    openCreateChatModal() {
      this.openModal('➕ إنشاء محادثة / قروب / قناة', `
        <label class="field-label">النوع</label>
        <select id="nc-type" class="input">
          <option value="public">🌐 قروب عام (قابل للبحث والانضمام)</option>
          <option value="private">🔒 قروب خاص (برمز دعوة فقط)</option>
          <option value="channel">📢 قناة بث</option>
          <option value="dm">💬 محادثة خاصة (شخص جديد)</option>
        </select>
        <label class="field-label">الاسم</label>
        <input id="nc-name" class="input" placeholder="مثال: قروب المبرمجين" />
        <label class="field-label">الوصف</label>
        <input id="nc-desc" class="input" placeholder="وصف مختصر..." />
        <button class="btn btn-primary btn-full" id="nc-submit">إنشاء الآن ✅</button>
      `);
      document.getElementById('nc-submit').addEventListener('click', () => {
        const type = document.getElementById('nc-type').value;
        const name = document.getElementById('nc-name').value.trim();
        const desc = document.getElementById('nc-desc').value.trim();
        if (!name) return this.toast('⚠️ اكتب اسماً أولاً');
        const inviteCode = 'RSL-' + Math.random().toString(36).slice(2, 7).toUpperCase();
        const c = {
          id: this.uid(), name, type, desc: desc || 'مجموعة في تطبيق رسالة',
          inviteCode, members: [this.state.user.name], adminIds: [this.state.user.id],
          botIds: [], unread: 0, settings: { lockLinks: false, welcome: true, bannedWords: [], locked: false },
          messages: [{ id: this.uid(), senderId: 'system', senderName: 'النظام', senderType: 'system', text: `تم إنشاء "${name}" · رمز الدعوة: ${inviteCode}`, ts: Date.now() }]
        };
        this.state.chats.unshift(c);
        FirebaseBridge.syncChat(c);
        this.save(); this.closeModal(); this.renderAll(); this.selectChat(c.id);
      });
    },

    openDiscoverModal() {
      const cards = PUBLIC_DIRECTORY.map(g => {
        const joined = this.state.chats.some(c => c.id === g.id);
        return `<div class="panel-card" style="margin:0">
          <h4>${this.esc(g.name)} <span class="mini-tag">${g.members.length} عضو</span></h4>
          <p>${this.esc(g.desc)}</p>
          <button class="btn ${joined ? 'btn-ghost' : 'btn-primary'} btn-sm" data-join-pub="${g.id}">${joined ? 'فتح القروب' : 'انضمام فوري ➕'}</button>
        </div>`;
      }).join('');
      this.openModal('🧭 اكتشف القروبات العامة أو انضم برمز', `
        <div class="row-gap">
          <input id="join-code-inp" class="input" placeholder="أدخل رمز دعوة قروب خاص (مثال: PRIV-8842)" />
          <button class="btn btn-soft" id="btn-join-code">انضمام</button>
        </div>
        ${cards}
      `);
      document.getElementById('btn-join-code').addEventListener('click', () => {
        const code = document.getElementById('join-code-inp').value.trim().toUpperCase();
        const found = this.state.chats.find(c => (c.inviteCode || '').toUpperCase() === code) || PUBLIC_DIRECTORY.find(g => g.inviteCode === code);
        if (!found) return this.toast('⚠️ لم يتم العثور على قروب بهذا الرمز');
        if (!this.state.chats.some(c => c.id === found.id)) {
          this.state.chats.unshift({ ...found, adminIds: [this.state.user.id], botIds: [], unread: 0, settings: {}, messages: [{ id: this.uid(), senderId: 'system', senderName: 'النظام', senderType: 'system', text: `أهلاً بك في ${found.name}! 🎉`, ts: Date.now() }] });
        }
        this.save(); this.closeModal(); this.renderAll(); this.selectChat(found.id);
      });
      document.querySelectorAll('[data-join-pub]').forEach(el => {
        el.addEventListener('click', () => {
          const g = PUBLIC_DIRECTORY.find(x => x.id === el.dataset.joinPub);
          if (!this.state.chats.some(c => c.id === g.id)) {
            this.state.chats.unshift({ ...g, adminIds: [this.state.user.id], botIds: ['bot_guard_1'], unread: 0, settings: { welcome: true }, messages: [{ id: this.uid(), senderId: 'system', senderName: 'النظام', senderType: 'system', text: `انضممت إلى ${g.name} 🎉`, ts: Date.now() }] });
            this.save();
          }
          this.closeModal(); this.renderAll(); this.selectChat(g.id);
        });
      });
    },

    openCreateBotModal(editId) {
      const existing = editId ? this.state.bots.find(b => b.id === editId) : null;
      let selectedTpl = existing?.template || 'guard';
      const tplCards = Object.values(BotEngine.TEMPLATES).map(t => `
        <button type="button" class="tpl-card ${selectedTpl === t.id ? 'selected' : ''}" data-tpl="${t.id}">
          <div class="t-title">${t.icon} ${this.esc(t.name)}</div>
          <div class="t-desc">${this.esc(t.desc)}</div>
        </button>`).join('');

      this.openModal(existing ? `⚙️ تعديل البوت: ${existing.name}` : '🤖 صناعة بوت جديد (BotFather Studio)', `
        <label class="field-label">اسم البوت</label>
        <input id="bot-name" class="input" value="${this.esc(existing?.name || '')}" placeholder="مثال: بوت حماية قروبي" />
        <label class="field-label">يوزر البوت (@username)</label>
        <input id="bot-user" class="input" dir="ltr" value="${this.esc(existing?.username || '')}" placeholder="MyGuardBot" />
        <label class="field-label">اختر نوع البوت (جاهز أو كود تكتبه بنفسك)</label>
        <div class="template-grid" id="bot-tpl-grid">${tplCards}</div>
        <div id="bot-code-wrap" class="${selectedTpl === 'custom' ? '' : 'hidden'}">
          <label class="field-label">كود البوت (JavaScript — يعمل تلقائياً على كل رسالة)</label>
          <textarea id="bot-code" class="input code-editor">${this.esc(existing?.code || BotEngine.DEFAULT_CUSTOM_CODE)}</textarea>
          <div class="row-gap" style="margin-top:6px">
            <input id="bot-test-inp" class="input" placeholder="اكتب رسالة تجريبية (مثل /start أو /time)" value="/start" />
            <button type="button" class="btn btn-soft btn-sm" id="btn-test-bot-code">▶️ تجربة الكود</button>
          </div>
          <div id="bot-test-out" style="font-size:12.5px;color:#7dd3fc;margin-top:4px"></div>
        </div>
        <button class="btn btn-primary btn-full" id="btn-save-bot">${existing ? 'حفظ التعديلات ✅' : 'إنشاء وتوليد التوكن 🚀'}</button>
      `);

      document.querySelectorAll('#bot-tpl-grid .tpl-card').forEach(card => {
        card.addEventListener('click', () => {
          selectedTpl = card.dataset.tpl;
          document.querySelectorAll('#bot-tpl-grid .tpl-card').forEach(c => c.classList.toggle('selected', c === card));
          document.getElementById('bot-code-wrap').classList.toggle('hidden', selectedTpl !== 'custom');
        });
      });

      document.getElementById('btn-test-bot-code').addEventListener('click', () => {
        const code = document.getElementById('bot-code').value;
        const sample = document.getElementById('bot-test-inp').value;
        const logs = [];
        try {
          BotEngine.runCustomCode(code, {
            text: sample, sender: this.state.user.name, chatName: 'قروب التجربة', isAdmin: true,
            reply: t => logs.push('🤖 رد: ' + t),
            replyButtons: t => logs.push('🤖 رد بأزرار: ' + t),
            deleteMessage: () => logs.push('🗑️ حذف الرسالة'),
            pinMessage: () => logs.push('📌 تثبيت الرسالة'),
            warnUser: () => logs.push('⚠️ إنذار المستخدم')
          });
          document.getElementById('bot-test-out').textContent = logs.length ? logs.join(' | ') : '✅ الكود سليم (لم يطابق رسالة التجربة)';
        } catch (err) {
          document.getElementById('bot-test-out').textContent = '❌ خطأ: ' + err.message;
        }
      });

      document.getElementById('btn-save-bot').addEventListener('click', () => {
        const name = document.getElementById('bot-name').value.trim();
        const username = document.getElementById('bot-user').value.trim().replace(/^@/, '') || ('Bot_' + Math.floor(Math.random()*999));
        const code = document.getElementById('bot-code').value;
        if (!name) return this.toast('⚠️ اكتب اسم البوت');
        if (existing) {
          existing.name = name; existing.username = username; existing.template = selectedTpl; existing.code = code;
          this.toast('✅ تم تحديث البوت!');
        } else {
          const b = { id: this.uid(), name, username, template: selectedTpl, code, active: true, token: BotEngine.generateToken(username), createdAt: Date.now() };
          this.state.bots.unshift(b);
          this.openBotChat(b.id);
          this.toast(`🤖 تم إنشاء @${username} بنجاح!`);
        }
        this.save(); this.closeModal(); this.renderAll();
      });
    },

    openBotChat(botId) {
      const bot = this.state.bots.find(b => b.id === botId);
      if (!bot) return;
      let chat = this.state.chats.find(c => c.type === 'bot' && c.botId === bot.id);
      if (!chat) {
        chat = {
          id: 'chat_' + bot.id, name: bot.name, type: 'bot', botId: bot.id, username: bot.username,
          desc: BotEngine.TEMPLATES[bot.template]?.name || 'بوت مخصص',
          members: [this.state.user.name, bot.name], adminIds: [this.state.user.id], botIds: [bot.id], unread: 0, settings: {},
          messages: [{ id: this.uid(), senderId: bot.id, senderName: bot.name, senderType: 'bot', text: `🤖 أهلاً! أنا **${bot.name}** (@${bot.username}).\nالتوكن الخاص بي:\n\`${bot.token}\`\nجرّب تكتب \`/start\` هنا أو أضفني لأي قروب!`, ts: Date.now() }]
        };
        this.state.chats.unshift(chat);
        this.save();
      }
      this.selectChat(chat.id);
    },

    openAssignBotModal(botId) {
      const bot = this.state.bots.find(b => b.id === botId);
      const groups = this.state.chats.filter(c => c.type === 'public' || c.type === 'private');
      this.openModal(`➕ إضافة ${bot.name} إلى قروب`, groups.map(g => {
        const has = (g.botIds || []).includes(botId);
        return `<div class="member-row">
          <span>${this.esc(g.name)}</span>
          <button class="btn ${has ? 'btn-danger' : 'btn-primary'} btn-sm" data-tog-bot-g="${g.id}">${has ? 'إزالة' : 'إضافة كمشرف ➕'}</button>
        </div>`;
      }).join('') || '<p>أنشئ قروب أولاً لتضيف له البوت.</p>');
      document.querySelectorAll('[data-tog-bot-g]').forEach(el => {
        el.addEventListener('click', () => {
          const g = this.state.chats.find(c => c.id === el.dataset.togBotG);
          g.botIds = g.botIds || [];
          if (g.botIds.includes(botId)) g.botIds = g.botIds.filter(x => x !== botId);
          else { g.botIds.push(botId); this.pushBotMessage(g.id, bot, `🤖 تمت إضافتي كمشرف في "${g.name}" بنجاح!`); }
          this.save(); this.closeModal(); this.renderAll(); this.toast('✅ تم التحديث');
        });
      });
    },

    openStoryCreatorModal() {
      let bg = 'linear-gradient(135deg,#00a884,#0284c7)';
      let imgData = '';
      this.openModal('✨ إضافة ستوري جديد (يدوم 24 ساعة)', `
        <label class="field-label">نص الستوري</label>
        <textarea id="st-text" class="input" placeholder="اكتب حالتك أو فكرتك اليوم..."></textarea>
        <label class="field-label">أو اختر صورة للستوري (اختياري)</label>
        <input id="st-img" type="file" accept="image/*" class="input" />
        <label class="field-label">لون الخلفية</label>
        <div class="row-gap" id="st-colors">
          <button type="button" class="btn btn-sm" style="background:linear-gradient(135deg,#00a884,#0284c7);color:#fff" data-bg="linear-gradient(135deg,#00a884,#0284c7)">زمردي</button>
          <button type="button" class="btn btn-sm" style="background:linear-gradient(135deg,#7c3aed,#db2777);color:#fff" data-bg="linear-gradient(135deg,#7c3aed,#db2777)">سوبارو</button>
          <button type="button" class="btn btn-sm" style="background:linear-gradient(135deg,#f59e0b,#ef4444);color:#fff" data-bg="linear-gradient(135deg,#f59e0b,#ef4444)">غروب</button>
          <button type="button" class="btn btn-sm" style="background:linear-gradient(135deg,#0f172a,#334155);color:#fff" data-bg="linear-gradient(135deg,#0f172a,#334155)">ليلي</button>
        </div>
        <button class="btn btn-primary btn-full" id="btn-pub-story">نشر الستوري ✨</button>
      `);
      document.querySelectorAll('#st-colors [data-bg]').forEach(b => b.addEventListener('click', () => { bg = b.dataset.bg; this.toast('تم اختيار اللون'); }));
      document.getElementById('st-img').addEventListener('change', e => {
        const f = e.target.files?.[0]; if (!f) return;
        const r = new FileReader(); r.onload = () => imgData = r.result; r.readAsDataURL(f);
      });
      document.getElementById('btn-pub-story').addEventListener('click', () => {
        const text = document.getElementById('st-text').value.trim();
        if (!text && !imgData) return this.toast('⚠️ اكتب نص أو اختر صورة');
        const st = { id: this.uid(), uid: this.state.user.id, name: this.state.user.name, text, bg, image: imgData, ts: Date.now(), seen: false };
        this.state.stories.unshift(st);
        FirebaseBridge.syncStory(st);
        this.save(); this.closeModal(); this.renderStories(); this.toast('✨ تم نشر الستوري بنجاح!');
      });
    },

    openStoryViewer(idx) {
      const stories = this.getActiveStories();
      if (!stories.length) return;
      this.storyIdx = Math.max(0, Math.min(idx, stories.length - 1));
      document.getElementById('story-viewer').classList.remove('hidden');
      this.showCurrentStory();
    },

    showCurrentStory() {
      clearTimeout(this.storyTimer);
      const stories = this.getActiveStories();
      const st = stories[this.storyIdx];
      if (!st) return this.closeStoryViewer();
      st.seen = true; this.save(); this.renderStories();

      document.getElementById('story-progress-row').innerHTML = stories.map((_, i) =>
        `<div class="sp-bar"><div class="sp-fill" style="width:${i < this.storyIdx ? 100 : i === this.storyIdx ? 100 : 0}%;transition:${i === this.storyIdx ? 'width 5s linear' : 'none'}"></div></div>`
      ).join('');
      document.getElementById('sv-avatar').textContent = st.name[0];
      document.getElementById('sv-name').textContent = st.name;
      document.getElementById('sv-time').textContent = this.fmtTime(st.ts);
      const content = document.getElementById('sv-content');
      content.style.background = st.bg || '#111';
      content.innerHTML = (st.image ? `<img src="${st.image}" alt="" />` : '') +
        (st.text ? `<div class="${st.image ? 'story-caption' : ''}">${this.esc(st.text)}</div>` : '');
      this.storyTimer = setTimeout(() => this.stepStory(1), 5000);
    },

    stepStory(dir) {
      const stories = this.getActiveStories();
      const next = this.storyIdx + dir;
      if (next < 0 || next >= stories.length) return this.closeStoryViewer();
      this.storyIdx = next;
      this.showCurrentStory();
    },

    closeStoryViewer() {
      clearTimeout(this.storyTimer);
      document.getElementById('story-viewer').classList.add('hidden');
    },

    openPollModal() {
      this.openModal('📊 إنشاء تصويت في المحادثة', `
        <label class="field-label">السؤال</label>
        <input id="poll-q" class="input" placeholder="شو رأيكم بميزة اليوم؟" />
        <label class="field-label">الخيارات (خيار في كل سطر)</label>
        <textarea id="poll-opts" class="input" placeholder="ممتازة 🔥&#10;تحتاج تعديل 💡&#10;أضف ميزات أكثر 🚀"></textarea>
        <button class="btn btn-primary btn-full" id="poll-send">إرسال التصويت 📊</button>
      `);
      document.getElementById('poll-send').addEventListener('click', () => {
        const q = document.getElementById('poll-q').value.trim();
        const opts = document.getElementById('poll-opts').value.split('\n').map(x => x.trim()).filter(Boolean);
        if (!q || opts.length < 2) return this.toast('⚠️ اكتب سؤال وخيارين على الأقل');
        this.createPollMessage(this.activeChatId, q, opts);
        this.closeModal();
      });
    },

    toggleInfoDrawer() {
      const drawer = document.getElementById('info-drawer');
      if (!drawer.classList.contains('hidden')) { drawer.classList.add('hidden'); return; }
      const chat = this.getActiveChat();
      if (!chat) return;
      drawer.classList.remove('hidden');
      const botsHtml = (this.state.bots || []).map(b => {
        const on = (chat.botIds || []).includes(b.id);
        return `<div class="member-row">
          <span>🤖 ${this.esc(b.name)}</span>
          <button class="btn ${on ? 'btn-danger' : 'btn-soft'} btn-sm" data-dr-bot="${b.id}">${on ? 'إزالة' : 'تفعيل'}</button>
        </div>`;
      }).join('');
      document.getElementById('drawer-body').innerHTML = `
        <div class="info-hero">
          <div class="avatar ${chat.systemKind ? 'subaru' : chat.type}">${chat.avatarImg ? `<img src="${chat.avatarImg}" alt="" />` : this.esc(chat.name[0])}</div>
          <h4>${this.esc(chat.name)}</h4>
          <p style="font-size:12.5px;color:var(--muted)">${this.esc(chat.desc || '')}</p>
        </div>
        ${chat.inviteCode ? `<div class="info-box"><h5>🔗 رمز الدعوة</h5><div class="row-gap"><code style="flex:1">${chat.inviteCode}</code><button class="btn btn-soft btn-sm" id="btn-copy-inv">نسخ</button></div></div>` : ''}
        <div class="info-box"><h5>🤖 البوتات المفعّلة في هذا القروب</h5>${botsHtml || '<p>لا توجد بوتات</p>'}</div>
        <div class="info-box"><h5>👥 الأعضاء (${(chat.members || []).length})</h5>${(chat.members || []).map(m => `<div class="member-row"><span>${this.esc(m)}</span><span class="mini-tag">${m === this.state.user.name ? 'مشرف' : 'عضو'}</span></div>`).join('')}</div>
      `;
      document.getElementById('btn-copy-inv')?.addEventListener('click', () => {
        navigator.clipboard?.writeText(chat.inviteCode);
        this.toast('✅ تم نسخ رمز الدعوة: ' + chat.inviteCode);
      });
      document.querySelectorAll('[data-dr-bot]').forEach(el => {
        el.addEventListener('click', () => {
          const bid = el.dataset.drBot;
          chat.botIds = chat.botIds || [];
          if (chat.botIds.includes(bid)) chat.botIds = chat.botIds.filter(x => x !== bid);
          else chat.botIds.push(bid);
          this.save(); this.renderChatHeaderAndPin(); this.toggleInfoDrawer(); this.toggleInfoDrawer();
        });
      });
    },

    openProfileModal() {
      const u = this.state.user;
      this.openModal('👤 ملفي الشخصي', `
        <label class="field-label">الاسم</label>
        <input id="pf-name" class="input" value="${this.esc(u.name)}" />
        <label class="field-label">اسم المستخدم (@)</label>
        <input id="pf-user" class="input" dir="ltr" value="${this.esc(u.username)}" />
        <label class="field-label">النبذة (Bio)</label>
        <input id="pf-bio" class="input" value="${this.esc(u.bio || '')}" />
        <label class="field-label">رقم الهاتف</label>
        <input id="pf-phone" class="input" dir="ltr" value="${this.esc(u.phone || '')}" />
        <button class="btn btn-primary btn-full" id="pf-save">حفظ التعديلات ✅</button>
      `);
      document.getElementById('pf-save').addEventListener('click', () => {
        u.name = document.getElementById('pf-name').value.trim() || u.name;
        u.username = document.getElementById('pf-user').value.trim().replace(/^@/, '') || u.username;
        u.bio = document.getElementById('pf-bio').value.trim();
        u.phone = document.getElementById('pf-phone').value.trim();
        this.save(); this.closeModal(); this.renderAll(); this.toast('✅ تم تحديث ملفك الشخصي');
      });
    },

    openSettingsModal() {
      this.openModal('⚙️ إعدادات تطبيق رسالة', `
        <label class="field-label">🎨 المظهر (Theme)</label>
        <div class="row-gap" style="flex-wrap:wrap">
          <button class="btn btn-soft btn-sm" data-set-theme="emerald">زمردي (واتساب)</button>
          <button class="btn btn-soft btn-sm" data-set-theme="telegram">أزرق (تيليجرام)</button>
          <button class="btn btn-violet btn-sm" data-set-theme="subaru">سوبارو بنفسجي</button>
          <button class="btn btn-ghost btn-sm" data-set-theme="light">فاتح ☀️</button>
        </div>
        <div class="panel-card" style="margin:8px 0">
          <h4>🔥 ربط Firebase الحقيقي (Phone SMS OTP + Firestore)</h4>
          <p>لتشغيل تسجيل الدخول الحقيقي برسائل SMS ومزامنة المحادثات بين كل الأجهزة الحقيقية، الصق إعدادات مشروعك من Firebase Console.</p>
          <button class="btn btn-primary btn-sm" id="btn-st-fb">إعداد / لصق Firebase Config 🔥</button>
        </div>
        <div class="row-gap" style="justify-content:space-between;margin-top:8px">
          <button class="btn btn-ghost btn-sm" id="btn-st-lang">🌐 تغيير اللغة (AR/EN)</button>
          <button class="btn btn-danger btn-sm" id="btn-logout">تسجيل خروج</button>
        </div>
      `);
      document.querySelectorAll('[data-set-theme]').forEach(b => b.addEventListener('click', () => {
        this.applyTheme(b.dataset.setTheme); this.save(); this.toast('🎨 تم تغيير المظهر');
      }));
      document.getElementById('btn-st-fb').addEventListener('click', () => this.openFirebaseModal());
      document.getElementById('btn-st-lang').addEventListener('click', () => this.toggleLang());
      document.getElementById('btn-logout').addEventListener('click', () => {
        localStorage.removeItem(STORAGE_KEY);
        location.reload();
      });
    },

    openFirebaseModal() {
      const cur = FirebaseBridge.getSavedConfig();
      this.openModal('🔥 ربط Firebase الحقيقي (Phone OTP + Firestore)', `
        <p style="font-size:12.5px;color:var(--muted);line-height:1.6">
          1. افتح <b>console.firebase.google.com</b> وأنشئ مشروع.<br/>
          2. فعّل <b>Authentication → Phone</b> (و Email) وفعّل <b>Cloud Firestore</b>.<br/>
          3. انسخ <code>firebaseConfig</code> كـ JSON والصقه هنا:
        </p>
        <textarea id="fb-json-inp" class="input code-editor" placeholder='{"apiKey":"...","authDomain":"...","projectId":"...","appId":"..."}'>${cur ? JSON.stringify(cur, null, 2) : ''}</textarea>
        <div class="row-gap">
          <button class="btn btn-primary" style="flex:1" id="btn-fb-save">حفظ وتفعيل الاتصال 🔥</button>
          <button class="btn btn-danger" id="btn-fb-clear">فصل</button>
        </div>
      `);
      document.getElementById('btn-fb-save').addEventListener('click', async () => {
        try {
          const ok = await FirebaseBridge.saveConfig(document.getElementById('fb-json-inp').value);
          this.updateFirebaseBadge(ok);
          this.closeModal();
          this.toast(ok ? '🔥 تم الربط بـ Firebase الحقيقي بنجاح!' : '⚠️ تعذر الاتصال، تحقق من الإعدادات');
        } catch (err) {
          this.toast('❌ JSON غير صالح: ' + err.message);
        }
      });
      document.getElementById('btn-fb-clear').addEventListener('click', () => {
        FirebaseBridge.clearConfig();
        this.updateFirebaseBadge(false);
        this.closeModal();
        this.toast('تم فصل Firebase والعودة للوضع الفوري');
      });
    }
  };

  window.RisalaApp = App;
  window.addEventListener('DOMContentLoaded', () => App.init());
})();
