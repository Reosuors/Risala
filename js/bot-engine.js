
window.BotEngine = (() => {
  const TEMPLATES = {
    guard: {
      id: 'guard',
      icon: '🛡️',
      name: 'بوت حماية القروبات',
      desc: 'يحذف الروابط والكلمات الممنوعة، يمنع التكرار (فلوود)، يرحب بالأعضاء الجدد، ويدعم /warn /mute /lock_links /rules'
    },
    contact: {
      id: 'contact',
      icon: '📩',
      name: 'بوت التواصل الخاص',
      desc: 'يستقبل رسائل الأعضاء ويحولها لصاحب البوت مع إمكانية الرد المباشر'
    },
    games: {
      id: 'games',
      icon: '🎮',
      name: 'بوت التسلية والألعاب',
      desc: 'نرد، أسئلة ثقافية، تحديات، وتصويتات سريعة داخل القروب (/dice /trivia /challenge)'
    },
    all: {
      id: 'all',
      icon: '✅',
      name: 'بوت شامل (حماية + تواصل + ترحيب)',
      desc: 'يجمع حماية القروبات الكاملة مع استقبال رسائل التواصل والترحيب التلقائي'
    },
    custom: {
      id: 'custom',
      icon: '💻',
      name: 'كود خاص تكتبه بنفسك (JavaScript)',
      desc: 'اكتب منطق البوت بنفسك بلغة JS مع دوال جاهزة مثل ctx.reply و ctx.deleteMessage و ctx.pinMessage'
    }
  };

  const DEFAULT_CUSTOM_CODE = `// اكتب كود البوت هنا — يُنفّذ تلقائياً عند وصول أي رسالة في القروبات المضاف لها البوت
// المتاح داخل ctx:
// ctx.text (نص الرسالة) | ctx.sender (اسم المرسل) | ctx.chatName (اسم القروب)
// ctx.reply(نص) | ctx.replyButtons(نص, [{label, cmd}]) | ctx.deleteMessage() | ctx.pinMessage()

const t = (ctx.text || '').trim();

if (t === '/start' || t === 'هلا') {
  ctx.reply('أهلاً ' + ctx.sender + ' في ' + ctx.chatName + '! 👋 أنا بوتك المبرمج بالكود الخاص.');
} else if (t.includes('http://') || t.includes('https://')) {
  ctx.deleteMessage();
  ctx.reply('🚫 يا ' + ctx.sender + '، ممنوع إرسال الروابط هنا!');
} else if (t === '/time') {
  ctx.reply('🕒 الوقت الآن: ' + new Date().toLocaleTimeString('ar'));
}`;

  const floodTracker = new Map();
  const TRIVIA = [
    { q: 'ما هي أكبر قارة في العالم؟', a: 'آسيا' },
    { q: 'كم عدد سور القرآن الكريم؟', a: '114' },
    { q: 'ما هو الكوكب الأحمر؟', a: 'المريخ' },
    { q: 'كم عدد ألوان قوس قزح؟', a: '7' },
    { q: 'ما عاصمة اليابان؟', a: 'طوكيو' }
  ];

  function generateToken(username) {
    const id = Math.floor(100000000 + Math.random() * 899999999);
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-';
    let s = '';
    for (let i = 0; i < 32; i++) s += chars[Math.floor(Math.random() * chars.length)];
    return `${id}:RSL_${s}`;
  }

  function runCustomCode(code, ctx) {
    // Sandboxed runner: shadow global dangerous references
    const fn = new Function(
      'ctx', 'window', 'document', 'localStorage', 'sessionStorage', 'fetch', 'globalThis', 'Function',
      `"use strict";\n${code}`
    );
    fn(ctx, undefined, undefined, undefined, undefined, undefined, undefined, undefined);
  }

  function processMessage(app, chat, msg) {
    if (!msg || msg.senderType === 'bot' || msg.senderType === 'system' || msg.senderType === 'subaru') return;
    const text = (msg.text || '').trim();
    if (!text) return;

    const installedBots = (app.state.bots || []).filter(b =>
      b.active && (chat.botIds?.includes(b.id) || chat.botId === b.id)
    );
    if (!installedBots.length) return;

    installedBots.forEach(bot => {
      const reply = (body, extra = {}) => {
        app.pushBotMessage(chat.id, bot, body, { replyToId: msg.id, ...extra });
      };
      const ctx = {
        text,
        sender: msg.senderName,
        senderId: msg.senderId,
        chatName: chat.name,
        isAdmin: (chat.adminIds || []).includes(msg.senderId),
        reply,
        replyButtons: (body, buttons) => reply(body, { buttons }),
        deleteMessage: () => app.deleteMessage(chat.id, msg.id, true),
        pinMessage: () => app.pinMessage(chat.id, msg.id),
        warnUser: () => {
          chat.warnings = chat.warnings || {};
          chat.warnings[msg.senderId] = (chat.warnings[msg.senderId] || 0) + 1;
          const w = chat.warnings[msg.senderId];
          reply(`⚠️ إنذار لـ ${msg.senderName} (${w}/3)${w >= 3 ? ' — تم تقييد الإرسال!' : ''}`);
        }
      };

      if (bot.template === 'custom') {
        try { runCustomCode(bot.code || DEFAULT_CUSTOM_CODE, ctx); }
        catch (err) { reply(`⚠️ خطأ في كود البوت @${bot.username}:\n${err.message}`); }
        return;
      }

      // Guard / All-in-One
      if (bot.template === 'guard' || bot.template === 'all') {
        const isAdmin = ctx.isAdmin;
        // Flood detection (4 msgs in 6s)
        const fKey = `${chat.id}:${msg.senderId}`;
        const now = Date.now();
        const arr = (floodTracker.get(fKey) || []).filter(t => now - t < 6000);
        arr.push(now);
        floodTracker.set(fKey, arr);
        if (arr.length >= 5 && !isAdmin) {
          ctx.deleteMessage();
          reply(`🔇 تم كتم ${msg.senderName} مؤقتاً (10 دقائق) بسبب التكرار السريع (فلوود).`);
          floodTracker.set(fKey, []);
          return;
        }
        // Links protection
        if (chat.settings?.lockLinks && /https?:\/\/|t\.me\/|wa\.me\//i.test(text) && !isAdmin) {
          ctx.deleteMessage();
          reply(`🛡️ تم حذف رسالة ${msg.senderName} — الروابط ممنوعة في هذا القروب.`);
          return;
        }
        // Banned words
        const banned = (chat.settings?.bannedWords || []);
        const hit = banned.find(w => w && text.toLowerCase().includes(w.toLowerCase()));
        if (hit && !isAdmin) {
          ctx.deleteMessage();
          reply(`🛡️ تم حذف رسالة تحتوي على كلمة ممنوعة بواسطة @${bot.username}.`);
          return;
        }
        // Admin slash commands
        if (text === '/lock_links') {
          chat.settings = chat.settings || {};
          chat.settings.lockLinks = !chat.settings.lockLinks;
          reply(chat.settings.lockLinks ? '🔒 تم تفعيل منع الروابط في القروب.' : '🔓 تم إلغاء منع الروابط.');
          app.save(); return;
        }
        if (text === '/welcome') {
          chat.settings = chat.settings || {};
          chat.settings.welcome = !chat.settings.welcome;
          reply(chat.settings.welcome ? '👋 تم تفعيل الترحيب التلقائي بالأعضاء الجدد.' : '🔕 تم إيقاف الترحيب التلقائي.');
          app.save(); return;
        }
        if (text.startsWith('/warn')) {
          ctx.warnUser(); app.save(); return;
        }
        if (text.startsWith('/mute')) {
          reply('🔇 تم كتم العضو لمدة 10 دقائق بواسطة بوت الحماية.'); return;
        }
        if (text.startsWith('/unmute')) {
          reply('🔊 تم فك الكتم عن العضو.'); return;
        }
        if (text.startsWith('/ban') || text.startsWith('/kick')) {
          reply('🚫 تم تنفيذ إجراء الطرد/الحظر وتسجيله في السجل.'); return;
        }
        if (text === '/rules' || text === '/start') {
          reply(`🛡️ أهلاً! أنا **${bot.name}** (@${bot.username})\nأوامر الحماية:\n/lock_links منع الروابط\n/welcome الترحيب\n/warn إنذار عضو\n/mute كتم | /unmute فك كتم\n/ban حظر | /kick طرد`);
          return;
        }
      }

      // Contact Bot
      if (bot.template === 'contact' || (bot.template === 'all' && chat.type === 'bot')) {
        if (text === '/start') {
          reply(`📩 أهلاً بك في بوت التواصل الخاص بـ ${app.state.user.name}!\nاكتب رسالتك هنا وسأوصلها فوراً.`);
        } else {
          reply(`✅ تم استلام رسالتك وتحويلها إلى ${app.state.user.name} بنجاح!`);
          app.logSystem(`📩 رسالة تواصل جديدة عبر @${bot.username} من ${msg.senderName}: "${text}"`);
        }
        return;
      }

      // Games Bot
      if (bot.template === 'games') {
        if (text === '/start' || text === '/help') {
          reply('🎮 أوامر بوت الألعاب:\n/dice رمي نرد\n/trivia سؤال ثقافي\n/challenge تحدي عشوائي', {
            buttons: [
              { label: '🎲 نرد', sendText: '/dice' },
              { label: '🧠 سؤال ثقافي', sendText: '/trivia' }
            ]
          });
        } else if (text === '/dice') {
          const n = 1 + Math.floor(Math.random() * 6);
          reply(`🎲 ${msg.senderName} رمى النرد وطلع الرقم: **${n}** ${n === 6 ? '🔥 ممتاز!' : ''}`);
        } else if (text === '/trivia') {
          const item = TRIVIA[Math.floor(Math.random() * TRIVIA.length)];
          reply(`🧠 سؤال ثقافي:\n${item.q}\n\n(الإجابة السرية: ||${item.a}||)`);
        } else if (text === '/challenge') {
          const ch = ['اكتب رسالة بدون حرف الألف!', 'شارك آخر صورة حلوة التقطتها 📸', 'قول حكمة بتحبها في سطر واحد ✨', 'اختر عضو وامدحه بجملة حلوة ❤️'];
          reply('🎯 التحدي: ' + ch[Math.floor(Math.random() * ch.length)]);
        }
      }
    });
  }

  return { TEMPLATES, DEFAULT_CUSTOM_CODE, generateToken, runCustomCode, processMessage };
})();
