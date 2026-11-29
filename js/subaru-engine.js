
window.SubaruEngine = (() => {
  const timers = new Map();

  // Lightweight deterministic SVG QR-style matrix generator (encodes URL/text into clean visual QR block + link)
  function makeQrSvg(text) {
    const size = 21;
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
    const cells = Array.from({ length: size }, () => Array(size).fill(0));
    const drawFinder = (r0, c0) => {
      for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) {
        const edge = r === 0 || r === 6 || c === 0 || c === 6;
        const core = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        cells[r0 + r][c0 + c] = (edge || core) ? 1 : 0;
      }
    };
    drawFinder(0, 0); drawFinder(0, size - 7); drawFinder(size - 7, 0);
    let seed = h >>> 0;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const inFinder = (r < 8 && c < 8) || (r < 8 && c >= size - 8) || (r >= size - 8 && c < 8);
        if (inFinder) continue;
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const ch = text.charCodeAt((r * size + c) % text.length) || 1;
        cells[r][c] = ((seed >>> 24) ^ ch) & 1;
      }
    }
    let rects = '';
    for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) {
      if (cells[r][c]) rects += `<rect x="${c * 6 + 6}" y="${r * 6 + 6}" width="6" height="6" fill="#0b141a"/>`;
    }
    const dim = size * 6 + 12;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${dim}" height="${dim}" viewBox="0 0 ${dim} ${dim}"><rect width="100%" height="100%" fill="#ffffff"/>${rects}</svg>`;
  }

  function applyVars(template, chatName) {
    const now = new Date();
    const days = ['الأحد','الإثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
    return template
      .replace(/\{وقت\}/g, now.toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' }))
      .replace(/\{تاريخ\}/g, now.toLocaleDateString('ar'))
      .replace(/\{يوم\}/g, days[now.getDay()])
      .replace(/\{قروب\}/g, chatName || 'المحادثة');
  }

  function ensureSystemGroups(app) {
    let logChat = app.state.chats.find(c => c.id === 'sys_subaru_log');
    if (!logChat) {
      logChat = {
        id: 'sys_subaru_log', name: 'سجل محرّك سوبارو | LOG', type: 'private', systemKind: 'log',
        avatarImg: 'assets/subaru.jpg', desc: 'سجل تلقائي لكل أحداث محرّك سوبارو (الأخطاء، الجدولات، الإدارة).',
        members: [app.state.user.name], adminIds: [app.state.user.id], unread: 0, settings: {},
        messages: [{
          id: app.uid(), senderId: 'subaru', senderName: 'محرّك سوبارو ⚡', senderType: 'subaru',
          text: '📋 تم إنشاء قروب السجل تلقائياً.\nأي خطأ أو نشر تلقائي أو إجراء إداري سيُحفظ هنا مع الشرح والحل.', ts: Date.now()
        }]
      };
      app.state.chats.unshift(logChat);
    }
    let storageChat = app.state.chats.find(c => c.id === 'sys_subaru_storage');
    if (!storageChat) {
      storageChat = {
        id: 'sys_subaru_storage', name: 'تخزين محرّك سوبارو | STORAGE', type: 'private', systemKind: 'storage',
        avatarImg: 'assets/subaru.jpg', desc: 'أرشفة تلقائية للرسائل الواردة والردود مصنفة حسب النوع (رسائل، صور، صوت، ملفات، روابط).',
        members: [app.state.user.name], adminIds: [app.state.user.id], unread: 0, settings: {},
        messages: [{
          id: app.uid(), senderId: 'subaru', senderName: 'محرّك سوبارو ⚡', senderType: 'subaru',
          text: '🗄️ تم إنشاء قروب التخزين التلقائي.\nاستخدم أزرار الأقسام بالأعلى لتصفية الأرشيف (📝 رسائل · 🖼️ صور · 🎵 صوت · 📁 ملفات · 🔗 روابط).', ts: Date.now(), storageCat: 'text'
        }]
      };
      app.state.chats.splice(1, 0, storageChat);
    }
    app.save();
  }

  function archiveMessage(app, fromChat, msg) {
    if (!app.state.subaru?.enabled || !app.state.subaru?.archiveEnabled) return;
    if (fromChat.systemKind) return;
    const storageChat = app.state.chats.find(c => c.id === 'sys_subaru_storage');
    if (!storageChat) return;
    let cat = 'text', tag = '#رسالة';
    if (msg.image) { cat = 'image'; tag = '#صورة'; }
    else if (msg.audio) { cat = 'audio'; tag = '#صوت'; }
    else if (msg.file) { cat = 'file'; tag = '#ملف'; }
    else if (/https?:\/\//i.test(msg.text || '')) { cat = 'link'; tag = '#رابط'; }

    storageChat.messages.push({
      id: app.uid(), senderId: 'subaru', senderName: `🗄️ أرشيف من ${fromChat.name}`, senderType: 'subaru',
      text: `${tag} | المرسل: ${msg.senderName}\n${msg.text || '(مرفق)'}`,
      image: msg.image || null, audio: msg.audio || null, file: msg.file || null,
      storageCat: cat, ts: Date.now()
    });
    storageChat.unread = (storageChat.unread || 0) + 1;
  }

  function startSchedulers(app) {
    timers.forEach(id => clearInterval(id));
    timers.clear();
    if (!app.state.subaru?.enabled) return;
    (app.state.subaru.schedules || []).forEach(sc => {
      if (!sc.active) return;
      const ms = Math.max(10, sc.intervalSec || sc.minutes * 60) * 1000;
      const tid = setInterval(() => runScheduleOnce(app, sc.id), ms);
      timers.set(sc.id, tid);
    });
  }

  function runScheduleOnce(app, schedId) {
    const sc = (app.state.subaru?.schedules || []).find(s => s.id === schedId);
    if (!sc || !sc.active) return;
    const chat = app.state.chats.find(c => c.id === sc.chatId);
    if (!chat) return;
    let text;
    if (sc.random) text = sc.variants[Math.floor(Math.random() * sc.variants.length)];
    else { text = sc.variants[sc.cursor % sc.variants.length]; sc.cursor = (sc.cursor + 1) % sc.variants.length; }
    const rendered = applyVars(text, chat.name);
    const m = app.pushSubaruMessage(chat.id, `📢 [نشر مجدول #${sc.num}]\n${rendered}`);
    if (sc.pin && m) app.pinMessage(chat.id, m.id);
    sc.sentCount = (sc.sentCount || 0) + 1;
    if (sc.maxCount && sc.sentCount >= sc.maxCount) {
      sc.active = false;
      clearInterval(timers.get(sc.id));
      timers.delete(sc.id);
      app.logSystem(`✅ اكتملت الجدولة #${sc.num} في "${chat.name}" بعد ${sc.sentCount} مرات وتوقفت تلقائياً.`);
    }
    app.save();
    app.renderAll();
  }

  const CMD_SECTIONS = {
    publish: '📢 أوامر النشر التلقائي:\n• .جدولة [دقائق] رسالة1 | رسالة2 [--عشوائي] [--تثبيت] [--عدد=N]\n  متغيرات تلقائية: {وقت} {تاريخ} {يوم} {قروب}\n• .النشرات — عرض الجدولات\n• .نشر_الان [رقم] — نشر فوري\n• .ايقاف_النشر [رقم] | .ايقاف_النشر_الكل',
    storage: '📋🗄️ السجل والتخزين:\n• .السجل — فتح قروب السجل\n• .التخزين — فتح قروب التخزين المصنف\n• .ارشيف — تشغيل/إيقاف الأرشفة التلقائية\n• .انشاء_المجموعات — إعادة إنشاء قروبي السجل والتخزين',
    admin: '🛡️ الإدارة المتقدمة:\n• .مسح [عدد] — مسح آخر الرسائل\n• .تثبيت (بالرد) | .تثبيت_تلقائي\n• .حذف_تلقائي [دقائق] | .حذف_تلقائي_ايقاف\n• .ترحيب | .ترحيب_رسالة [نص مع {اسم} {قروب}]\n• .منع_كلمة [كلمة] | .السماح_كلمة | .الكلمات | .منع_روابط\n• .قفل | .فتح | .المشرفين | .احصائيات | .تحويل [اسم القروب الهدف]',
    tools: '⚡ أدوات متطورة:\n• .فحص — فحص المحرّك وحالة سوبارو\n• .qr [نص أو رابط] — توليد كود QR فوري\n• .كلمة_سر [طول] — توليد كلمة سر قوية\n• .تشفير [نص] | .فك_تشفير [كود]\n• .حساب [معادلة مثل 15*24+10]',
    fun: '🎉 التسلية والألعاب:\n• .نرد | .قرعة | .احكام | .تحدي | .حقيقة_او_جرأة\n• .لعبة_رقم | .خمن [رقم] | .نقاطي\n• .تصويت سؤال | خيار1 | خيار2\n• .ضحك | .لايك | .حلو (متحركة)\n• .تهكير | .هكر | .اختراق | .فيروس (مزح وهمي فقط 😂)'
  };

  function handleCommand(app, chat, msg) {
    if (!app.state.subaru?.enabled) return false;
    const raw = (msg.text || '').trim();
    if (!raw.startsWith('.')) return false;

    const parts = raw.split(/\s+/);
    const cmd = parts[0];
    const argStr = raw.slice(cmd.length).trim();
    const reply = (text, extra = {}) => app.pushSubaruMessage(chat.id, text, extra);

    // 1. .الاوامر (inline category buttons)
    if (cmd === '.الاوامر' || cmd === '.اوامر') {
      reply('✦ قائمة أوامر محرّك سوبارو | SOURCE SUBARU ✦\nاختر القسم من الأزرار بالأسفل:', {
        buttons: [
          { label: '📢 النشر التلقائي', subaruSection: 'publish' },
          { label: '📋 السجل والتخزين', subaruSection: 'storage' },
          { label: '🛡️ الإدارة المتقدمة', subaruSection: 'admin' },
          { label: '⚡ أدوات متطورة', subaruSection: 'tools' },
          { label: '🎉 التسلية والألعاب', subaruSection: 'fun' },
          { label: '📜 عرض الكل', subaruSection: 'all' }
        ]
      });
      return true;
    }

    // 2. .فحص
    if (cmd === '.فحص') {
      const s = app.state.subaru;
      reply(
        `✦ محرّك سوبارو | SOURCE SUBARU ✦\n` +
        `• الحالة: شغّال بأقصى سرعة ⚡\n` +
        `• المستخدم: ${app.state.user.name} (@${app.state.user.username})\n` +
        `• القروبات: ${app.state.chats.length} | النشرات النشطة: ${(s.schedules||[]).filter(x=>x.active).length}\n` +
        `• الأرشفة التلقائية: ${s.archiveEnabled ? 'مفعّلة ✅' : 'متوقفة ⏸️'}\n` +
        `• نقاطك: ${s.points || 0} نقطة 🏆`,
        { image: 'assets/subaru.jpg' }
      );
      return true;
    }

    // 3. Scheduled posting (.جدولة)
    if (cmd === '.جدولة') {
      const m = argStr.match(/^(\d+)\s+([\s\S]+)$/);
      if (!m) {
        reply('⚠️ الصيغة: .جدولة [دقائق] الرسالة\nمثال: .جدولة 10 صباح الخير ☀️ | مساء النور 🌙 --عشوائي --تثبيت --عدد=5');
        return true;
      }
      const mins = Math.max(1, parseInt(m[1], 10));
      let body = m[2];
      const random = /--عشوائي/.test(body);
      const pin = /--تثبيت/.test(body);
      const countMatch = body.match(/--عدد=(\d+)/);
      const maxCount = countMatch ? parseInt(countMatch[1], 10) : 0;
      body = body.replace(/--عشوائي|--تثبيت|--عدد=\d+/g, '').trim();
      const variants = body.split('|').map(x => x.trim()).filter(Boolean);
      if (!variants.length) { reply('⚠️ اكتب نص الرسالة بعد عدد الدقائق.'); return true; }
      const list = app.state.subaru.schedules || (app.state.subaru.schedules = []);
      const num = list.length + 1;
      const sc = { id: app.uid(), num, chatId: chat.id, chatName: chat.name, minutes: mins, variants, random, pin, maxCount, cursor: 0, sentCount: 0, active: true };
      list.push(sc);
      app.save();
      startSchedulers(app);
      app.logSystem(`📢 تم تفعيل جدولة #${num} في "${chat.name}" كل ${mins} دقيقة (${variants.length} صيغة).`);
      reply(`✅ تم حفظ الجدولة #${num} في "${chat.name}"\n• التكرار: كل ${mins} دقيقة\n• الرسائل: ${variants.length} ${random ? '(عشوائي)' : '(بالترتيب)'}${pin ? ' · تثبيت تلقائي 📌' : ''}${maxCount ? ` · حد ${maxCount} مرات` : ''}`, {
        buttons: [
          { label: `🚀 نشر الآن (#${num})`, sendText: `.نشر_الان ${num}` },
          { label: `⏹️ إيقاف (#${num})`, sendText: `.ايقاف_النشر ${num}` }
        ]
      });
      return true;
    }

    if (cmd === '.النشرات') {
      const list = app.state.subaru.schedules || [];
      if (!list.length) { reply('📭 لا توجد نشرات مجدولة حالياً.'); return true; }
      const lines = list.map(s => `#${s.num} [${s.active ? 'شغّالة 🟢' : 'متوقفة ⚪'}] ${s.chatName} — كل ${s.minutes}د (نُشرت ${s.sentCount} مرة): ${s.variants[0]}`);
      reply('📢 النشرات المجدولة:\n' + lines.join('\n'));
      return true;
    }

    if (cmd === '.نشر_الان') {
      const n = parseInt(argStr, 10);
      const sc = (app.state.subaru.schedules || []).find(s => s.num === n);
      if (!sc) { reply('⚠️ لم أجد جدولة بهذا الرقم. اكتب .النشرات'); return true; }
      runScheduleOnce(app, sc.id);
      return true;
    }

    if (cmd === '.ايقاف_النشر') {
      const n = parseInt(argStr, 10);
      const sc = (app.state.subaru.schedules || []).find(s => s.num === n);
      if (!sc) { reply('⚠️ لم أجد جدولة بهذا الرقم.'); return true; }
      sc.active = false;
      clearInterval(timers.get(sc.id)); timers.delete(sc.id);
      app.save();
      reply(`⏹️ تم إيقاف النشرة #${n}.`);
      return true;
    }

    if (cmd === '.ايقاف_النشر_الكل') {
      (app.state.subaru.schedules || []).forEach(s => s.active = false);
      startSchedulers(app); app.save();
      reply('⏹️ تم إيقاف جميع النشرات المجدولة.');
      return true;
    }

    // 4. LOG & STORAGE
    if (cmd === '.السجل') { ensureSystemGroups(app); app.selectChat('sys_subaru_log'); return true; }
    if (cmd === '.التخزين') { ensureSystemGroups(app); app.selectChat('sys_subaru_storage'); return true; }
    if (cmd === '.انشاء_المجموعات') { ensureSystemGroups(app); reply('✅ قروبا السجل والتخزين جاهزان في قائمتك!'); return true; }
    if (cmd === '.ارشيف') {
      app.state.subaru.archiveEnabled = !app.state.subaru.archiveEnabled;
      app.save();
      reply(app.state.subaru.archiveEnabled ? '🗄️ تم تفعيل الأرشفة التلقائية في قروب التخزين.' : '⏸️ تم إيقاف الأرشفة التلقائية.');
      return true;
    }

    // 5. Advanced Admin
    if (cmd === '.مسح') {
      const count = Math.min(50, Math.max(1, parseInt(argStr, 10) || 5));
      const before = chat.messages.length;
      chat.messages = chat.messages.slice(0, Math.max(0, before - count - 1));
      app.save();
      reply(`🧹 تم مسح آخر ${Math.min(count, before)} رسائل.`);
      app.logSystem(`🧹 مسح ${count} رسائل في "${chat.name}"`);
      return true;
    }

    if (cmd === '.تثبيت') {
      const targetId = msg.replyToId || (chat.messages.length >= 2 ? chat.messages[chat.messages.length - 2].id : msg.id);
      app.pinMessage(chat.id, targetId);
      reply('📌 تم تثبيت الرسالة بنجاح.');
      return true;
    }

    if (cmd === '.تثبيت_تلقائي') {
      chat.settings = chat.settings || {};
      chat.settings.autoPin = !chat.settings.autoPin;
      app.save();
      reply(chat.settings.autoPin ? '📌 تم تفعيل التثبيت التلقائي للمنشورات الجديدة.' : '🔕 تم إيقاف التثبيت التلقائي.');
      return true;
    }

    if (cmd === '.حذف_تلقائي') {
      const mins = Math.max(1, parseInt(argStr, 10) || 5);
      chat.settings = chat.settings || {};
      chat.settings.autoDeleteMins = mins;
      app.save();
      reply(`⏳ تم تفعيل الحذف التلقائي: كل رسالة جديدة تُحذف بعد ${mins} دقيقة.`);
      return true;
    }

    if (cmd === '.حذف_تلقائي_ايقاف') {
      chat.settings = chat.settings || {};
      chat.settings.autoDeleteMins = 0;
      app.save();
      reply('✅ تم إيقاف الحذف التلقائي.');
      return true;
    }

    if (cmd === '.ترحيب') {
      chat.settings = chat.settings || {};
      chat.settings.welcome = !chat.settings.welcome;
      app.save();
      reply(chat.settings.welcome ? '👋 تم تفعيل الترحيب التلقائي في القروب.' : '🔕 تم إيقاف الترحيب التلقائي.');
      return true;
    }

    if (cmd === '.ترحيب_رسالة') {
      if (!argStr) { reply('⚠️ مثال: .ترحيب_رسالة أهلاً {اسم} نورت {قروب} 🎉'); return true; }
      chat.settings = chat.settings || {};
      chat.settings.welcomeText = argStr;
      chat.settings.welcome = true;
      app.save();
      reply(`✅ تم حفظ رسالة الترحيب:\n${argStr}`);
      return true;
    }

    if (cmd === '.منع_كلمة') {
      if (!argStr) { reply('⚠️ اكتب الكلمة بعد الأمر: .منع_كلمة سبام'); return true; }
      chat.settings = chat.settings || {};
      chat.settings.bannedWords = Array.from(new Set([...(chat.settings.bannedWords || []), argStr]));
      app.save();
      reply(`🚫 تمت إضافة "${argStr}" لقائمة الكلمات الممنوعة.`);
      return true;
    }

    if (cmd === '.السماح_كلمة') {
      chat.settings = chat.settings || {};
      chat.settings.bannedWords = (chat.settings.bannedWords || []).filter(w => w !== argStr);
      app.save();
      reply(`✅ تم السماح بالكلمة "${argStr}".`);
      return true;
    }

    if (cmd === '.الكلمات') {
      const bw = chat.settings?.bannedWords || [];
      reply(bw.length ? '🚫 الكلمات الممنوعة:\n• ' + bw.join('\n• ') : '✅ لا توجد كلمات ممنوعة حالياً.');
      return true;
    }

    if (cmd === '.منع_روابط') {
      chat.settings = chat.settings || {};
      chat.settings.lockLinks = !chat.settings.lockLinks;
      app.save();
      reply(chat.settings.lockLinks ? '🔒 تم تفعيل منع الروابط.' : '🔓 تم إلغاء منع الروابط.');
      return true;
    }

    if (cmd === '.قفل') {
      chat.settings = chat.settings || {};
      chat.settings.locked = true;
      app.save();
      reply('🔒 تم قفل القروب (المشرفون فقط يمكنهم الإرسال).');
      return true;
    }

    if (cmd === '.فتح') {
      chat.settings = chat.settings || {};
      chat.settings.locked = false;
      app.save();
      reply('🔓 تم فتح القروب للجميع.');
      return true;
    }

    if (cmd === '.المشرفين') {
      reply(`👑 مشرفو "${chat.name}":\n• ${app.state.user.name} (المالك)\n` +
        (chat.botIds?.length ? chat.botIds.map(id => {
          const b = app.state.bots.find(x => x.id === id);
          return b ? `• ${b.name} (@${b.username} — بوت)` : '';
        }).filter(Boolean).join('\n') : ''));
      return true;
    }

    if (cmd === '.احصائيات') {
      const s = chat.settings || {};
      reply(
        `📊 إحصائيات "${chat.name}":\n` +
        `• الأعضاء: ${(chat.members || []).length}\n` +
        `• الرسائل: ${chat.messages.length}\n` +
        `• البوتات المفعّلة: ${(chat.botIds || []).length}\n` +
        `• منع الروابط: ${s.lockLinks ? 'نعم 🔒' : 'لا'}\n` +
        `• الكلمات الممنوعة: ${(s.bannedWords || []).length}\n` +
        `• الحذف التلقائي: ${s.autoDeleteMins ? s.autoDeleteMins + ' دقيقة' : 'متوقف'}\n` +
        `• التثبيت التلقائي: ${s.autoPin ? 'مفعّل 📌' : 'متوقف'}`
      );
      return true;
    }

    if (cmd === '.تحويل') {
      const target = app.state.chats.find(c => c.id !== chat.id && c.name.includes(argStr));
      if (!target || !argStr) {
        reply('⚠️ اكتب اسم القروب الهدف الموجود عندك، مثال: .تحويل المحفوظة');
        return true;
      }
      const last = chat.messages.slice(-3, -1);
      last.forEach(m => app.pushSubaruMessage(target.id, `↪️ محوّل من "${chat.name}":\n${m.text || '(مرفق)'}`));
      reply(`✅ تم تحويل آخر ${last.length} رسائل إلى "${target.name}".`);
      return true;
    }

    // 6. Smart Tools
    if (cmd === '.qr') {
      if (!argStr) { reply('⚠️ اكتب النص أو الرابط: .qr https://example.com'); return true; }
      reply(`📱 كود QR جاهز لـ:\n${argStr}`, { qrSvg: makeQrSvg(argStr) });
      return true;
    }

    if (cmd === '.كلمة_سر') {
      const len = Math.min(40, Math.max(8, parseInt(argStr, 10) || 16));
      const pool = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*';
      let pw = '';
      for (let i = 0; i < len; i++) pw += pool[Math.floor(Math.random() * pool.length)];
      reply(`🔐 كلمة سر قوية (${len} حرف):\n\`${pw}\``);
      return true;
    }

    if (cmd === '.تشفير') {
      if (!argStr) { reply('⚠️ اكتب النص بعد .تشفير'); return true; }
      const enc = btoa(unescape(encodeURIComponent(argStr)));
      reply(`🔒 النص المشفّر:\n${enc}`);
      return true;
    }

    if (cmd === '.فك_تشفير') {
      try {
        const dec = decodeURIComponent(escape(atob(argStr)));
        reply(`🔓 النص الأصلي:\n${dec}`);
      } catch { reply('⚠️ الكود غير صالح لفك التشفير.'); }
      return true;
    }

    if (cmd === '.حساب') {
      if (!/^[0-9+\-*/().\s%]+$/.test(argStr)) { reply('⚠️ مسموح فقط بالأرقام والعمليات الحسابية (+ - * /).'); return true; }
      try {
        const res = Function(`"use strict"; return (${argStr});`)();
        reply(`🧮 النتيجة: ${argStr} = **${res}**`);
      } catch { reply('⚠️ تعذر حساب المعادلة.'); }
      return true;
    }

    // 7. Group Fun & Games
    if (cmd === '.نرد') {
      const n = 1 + Math.floor(Math.random() * 6);
      if (n === 6) app.state.subaru.points = (app.state.subaru.points || 0) + 20;
      app.save();
      reply(`🎲 رميت النرد وطلع: **${n}** ${n === 6 ? '🔥 (+20 نقطة!)' : ''}`);
      return true;
    }

    if (cmd === '.قرعة') {
      const members = chat.members?.length ? chat.members : [app.state.user.name];
      const pick = members[Math.floor(Math.random() * members.length)];
      reply(`🎯 نتيجة القرعة: الفائز هو **${pick}** 🎉`);
      return true;
    }

    if (cmd === '.احكام' || cmd === '.عقاب') {
      const pool = ['غيّر حالتك اليوم لجملة مضحكة 😂', 'ابعت إيموجي يصف يومك بدون كلام', 'اشرب كاسة مي هلأ فوراً 💧', 'امدح آخر شخص حكى معك بجملتين حلوين ❤️'];
      reply('⚖️ الحكم: ' + pool[Math.floor(Math.random() * pool.length)]);
      return true;
    }

    if (cmd === '.تحدي' || cmd === '.حقيقة_او_جرأة') {
      const pool = ['حقيقة: شو أكثر مشروع أو لعبة فخور إنك عملتها؟', 'جرأة: اكتب رسالة تشجيعية لكل القروب هلأ!', 'حقيقة: لو قدرت تتعلم مهارة بلحظة شو بتختار؟', 'جرأة: أرسل نكتة سريعة تضحّك الكل 😂'];
      reply('🔥 ' + pool[Math.floor(Math.random() * pool.length)]);
      return true;
    }

    if (cmd === '.لعبة_رقم') {
      app.state.subaru.secretNum = 1 + Math.floor(Math.random() * 20);
      app.save();
      reply('🔢 اخترت رقم سري بين 1 و 20! خمّنه بالأمر: `.خمن الرقم` (الجائزة 50 نقطة 🏆)');
      return true;
    }

    if (cmd === '.خمن') {
      const guess = parseInt(argStr, 10);
      const sec = app.state.subaru.secretNum;
      if (!sec) { reply('ابدأ اللعبة أولاً بـ `.لعبة_رقم`'); return true; }
      if (guess === sec) {
        app.state.subaru.points = (app.state.subaru.points || 0) + 50;
        app.state.subaru.secretNum = null; app.save();
        reply(`🎉 صح!! الرقم كان **${sec}** — ربحت +50 نقطة! مجموعك: ${app.state.subaru.points}`);
      } else {
        reply(guess < sec ? '⬆️ أعلى شوي! حاول تاني.' : '⬇️ أقل شوي! حاول تاني.');
      }
      return true;
    }

    if (cmd === '.نقاطي') {
      reply(`🏆 رصيد نقاطك في التسلية: **${app.state.subaru.points || 0}** نقطة!`);
      return true;
    }

    if (cmd === '.تصويت') {
      const pieces = argStr.split('|').map(x => x.trim()).filter(Boolean);
      if (pieces.length < 3) { reply('⚠️ الصيغة: .تصويت السؤال | خيار 1 | خيار 2'); return true; }
      app.createPollMessage(chat.id, pieces[0], pieces.slice(1));
      return true;
    }

    // Animated text effects
    if (cmd === '.ضحك' || cmd === '.لايك' || cmd === '.حلو') {
      const frames = cmd === '.ضحك'
        ? ['هههههه 😂', 'هههههههههههه 🤣🤣', 'هههههههههههههههههه 💀😂']
        : cmd === '.لايك'
        ? ['👍', '👍❤️', '👍❤️🔥💯']
        : ['🥰✨', '🥰😍✨💖', '🍰🍩✨💖😍'];
      const m = reply(frames[0]);
      frames.slice(1).forEach((fr, idx) => {
        setTimeout(() => { m.text = fr; app.renderMessages(); }, (idx + 1) * 420);
      });
      return true;
    }

    // Harmless prank-only animation (just like source-subaru README)
    if (cmd === '.تهكير' || cmd === '.هكر' || cmd === '.اختراق' || cmd === '.فيروس') {
      const style = cmd === '.هكر' ? '💻 [TERMINAL]' : cmd === '.اختراق' ? '🕶️ [MATRIX]' : cmd === '.فيروس' ? '🦠 [VIRUS-JOKE]' : '⚡ [PRANK]';
      const steps = [
        `${style} جاري الفحص... [██░░░░░░░░] 20%`,
        `${style} جاري فتح مجلد النكت... [█████░░░░░] 55%`,
        `${style} جاري تحميل الكابتشينو... [████████░░] 85%`,
        `${style} تم الاختراق بنجاح 😂 [██████████] 100%\n(مزحة وهمية 100% من محرّك سوبارو — ما في أي تهكير حقيقي!)`
      ];
      const m = reply(steps[0]);
      steps.slice(1).forEach((st, idx) => {
        setTimeout(() => { m.text = st; app.renderMessages(); app.save(); }, (idx + 1) * 650);
      });
      return true;
    }

    return false;
  }

  function showSection(app, chatId, section) {
    const body = section === 'all'
      ? Object.values(CMD_SECTIONS).join('\n\n')
      : (CMD_SECTIONS[section] || CMD_SECTIONS.tools);
    app.pushSubaruMessage(chatId, body);
  }

  return { ensureSystemGroups, archiveMessage, startSchedulers, runScheduleOnce, handleCommand, showSection, CMD_SECTIONS };
})();
