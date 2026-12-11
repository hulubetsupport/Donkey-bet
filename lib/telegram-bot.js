'use strict';

const {
  parseBroadcasterIds,
  parseButtonRowsInput,
  PREMIUM_EFFECTS
} = require('./broadcast');

const AUDIENCE_CYCLE = ['all', 'depositors', 'non_depositors', 'test_broadcasters'];
const AUDIENCE_LABELS = {
  all: 'All Active Players',
  depositors: 'Depositors Only',
  non_depositors: 'Non-Depositors Only',
  test_broadcasters: 'Broadcasters Only (Test)'
};
const EFFECT_CYCLE = ['none', 'fire', 'party', 'heart', 'star', 'thumbs'];
const SPEED_CYCLE = [
  { concurrency: 25, label: 'Fast (25/s)' },
  { concurrency: 30, label: 'Turbo (30/s)' },
  { concurrency: 12, label: 'Safe (12/s)' }
];

const STUDIO_REPLY_KEYBOARD = {
  keyboard: [
    [{ text: '👁 Preview' }, { text: '⚙️ Options' }, { text: '🔘 Get Buttons' }, { text: '📝 Edit Content' }],
    [{ text: '❌ Cancel' }, { text: '☑️ Done' }]
  ],
  resize_keyboard: true,
  persistent: true
};

function escapeMd(s) {
  return String(s || '').replace(/([_*`[\]])/g, '\\$1');
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
}

function buildStartMessage(firstName, webAppUrl, userId) {
  const name = escapeMd(firstName || 'Player');
  const botUser = process.env.BOT_USERNAME || 'Donkeybetbot';
  const refLink = userId ? `https://t.me/${botUser}/ethiopia?startapp=${userId}` : '';
  return {
    text:
      `*Welcome to Donkey Bet, ${name}!*\n\n` +
      `• 13 Instant, Crash & Keno Casino Games (Aviator, JetX, Fast Keno, Classic Keno, Roulette, Plinko, 777 Slot, Avia Masters, Mega Block, Buffalo Gold Canyon, Chicken Road 2, Lucky Chicken, Roasted Chicken)\n` +
      `• Instant Telebirr & CBE Deposits and Fast Cashouts\n` +
      `• 15 ETB Welcome Bonus, 50% First Deposit Cashback & 10% Daily Cashback (10:00 AM EAT)\n` +
      (refLink ? `\nYour Referral Link:\n\`${refLink}\`` : ''),
    reply_markup: {
      inline_keyboard: [
        [{ text: 'Open Donkey Bet Full Screen', web_app: { url: webAppUrl } }],
        [
          { text: 'Balance', callback_data: 'hb_balance' },
          { text: 'Deposit', callback_data: 'hb_deposit' }
        ],
        [
          { text: 'Invite & Earn 30 ETB', callback_data: 'hb_referral' },
          { text: 'Support', url: 'https://t.me/DonkiyBetSupportBot' }
        ]
      ]
    }
  };
}

function normalizeBotCommand(rawText) {
  const firstToken = String(rawText || '').trim().split(/\s+/)[0] || '';
  if (!firstToken.startsWith('/')) return '';
  return firstToken.split('@')[0].toLowerCase();
}

function parseButtonLines(raw, defaultWebAppUrl) {
  const rows = parseButtonRowsInput(raw, defaultWebAppUrl);
  return rows.flat();
}

function parseScheduleExpression(raw) {
  const s = String(raw || '').trim();
  const low = s.toLowerCase();
  if (!s || low === 'now') return { scheduleAt: '', repeatRule: 'none' };

  const rel = low.match(/^(\d{1,4})\s*([mhd])$/);
  if (rel) {
    const n = Number(rel[1]);
    const unit = rel[2] === 'm' ? 60e3 : (rel[2] === 'h' ? 3600e3 : 86400e3);
    return { scheduleAt: new Date(Date.now() + n * unit).toISOString(), repeatRule: 'none' };
  }

  const dailyMatch = low.match(/^daily(?:\s+(\d{1,2}):(\d{2}))?$/);
  if (dailyMatch) {
    const h = Math.min(23, Math.max(0, Number(dailyMatch[1] ?? 10)));
    const m = Math.min(59, Math.max(0, Number(dailyMatch[2] ?? 0)));
    const now = new Date();
    const targetUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), h - 3, m, 0));
    if (targetUtc.getTime() <= Date.now() + 15000) targetUtc.setUTCDate(targetUtc.getUTCDate() + 1);
    return { scheduleAt: targetUtc.toISOString(), repeatRule: 'daily' };
  }

  if (low === 'weekly') {
    return { scheduleAt: new Date(Date.now() + 60e3).toISOString(), repeatRule: 'weekly' };
  }

  const dt = new Date(s.includes('T') || s.includes('+') || s.endsWith('Z') ? s : s.replace(' ', 'T') + '+03:00');
  if (Number.isFinite(dt.getTime()) && dt.getTime() > Date.now() + 15000) {
    return { scheduleAt: dt.toISOString(), repeatRule: 'none' };
  }
  return null;
}

function buildBuilderMarkup(buttonRows) {
  const rows = Array.isArray(buttonRows) ? buttonRows : [];
  const totalBtns = rows.reduce((s, r) => s + r.length, 0);
  const kb = [];

  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    if (!Array.isArray(row) || !row.length) continue;
    const inlineRow = row.map((b, c) => ({
      text: b.text,
      callback_data: `bc_btn_del_${r}_${c}`
    }));
    if (row.length < 4 && totalBtns < 8) {
      inlineRow.push({ text: '➕', callback_data: `bc_row_add_${r}` });
    }
    kb.push(inlineRow);
  }

  if (!kb.length) {
    kb.push([{ text: '➕', callback_data: 'bc_row_add_0' }]);
  } else if (totalBtns < 8 && kb.length < 6) {
    kb.push([{ text: '➕', callback_data: 'bc_row_new' }]);
  }
  return { inline_keyboard: kb };
}

function renderProgressBar(done, total) {
  const pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;
  const filled = Math.round(pct / 10);
  return `${'█'.repeat(filled)}${'░'.repeat(10 - filled)} ${pct}%`;
}

function renderProgressStatusMessage(p) {
  const done = Number(p.sent || 0) + Number(p.failed || 0);
  const total = Number(p.total || 0);
  const st = String(p.status || 'SENDING').toUpperCase();
  const bar = renderProgressBar(done, total);

  if (st === 'COMPLETED' || st === 'STOPPED') {
    const icon = st === 'STOPPED' ? '⏹' : '✅';
    const title = st === 'STOPPED' ? 'Broadcast Stopped' : 'Broadcast Complete';
    return {
      text:
        `${icon} <b>${title}</b> (<code>${escapeHtml(p.jobId)}</code>)\n\n` +
        `<code>${bar}</code>\n` +
        `Sent: <b>${p.sent}</b> / ${total} · Failed: ${p.failed}\n` +
        `Speed: <b>${p.ratePerSec || 0} msg/s</b>` +
        (p.lastError ? `\nNote: ${escapeHtml(p.lastError)}` : ''),
      parse_mode: 'HTML',
      reply_markup: {
        inline_keyboard: [[{ text: '📌 Create another post', callback_data: 'bc_new_post' }]]
      }
    };
  }

  const isPaused = st === 'PAUSED' || Boolean(p.paused);
  const header = isPaused ? '⏸ <b>Broadcast Paused</b>' : '🚀 <b>Sending Fast Broadcast…</b>';
  const controls = isPaused
    ? [
        { text: '▶️ Resume', callback_data: `bc_job_resume_${p.jobId}` },
        { text: '⏹ Stop', callback_data: `bc_job_stop_${p.jobId}` }
      ]
    : [
        { text: '⏸ Pause', callback_data: `bc_job_pause_${p.jobId}` },
        { text: '⏹ Stop', callback_data: `bc_job_stop_${p.jobId}` }
      ];

  return {
    text:
      `${header} (<code>${escapeHtml(p.jobId)}</code>)\n\n` +
      `<code>${bar}</code>\n` +
      `Progress: <b>${done}/${total}</b> (${p.sent} ok, ${p.failed} err)\n` +
      `Speed: <b>${p.ratePerSec || 0} msg/s</b> · ETA: ${p.etaSec || 0}s`,
    parse_mode: 'HTML',
    reply_markup: { inline_keyboard: [controls] }
  };
}

function registerTelegramBot(app, { pool, env, config, broadcastService }) {
  const botToken = env.BOT_TOKEN || '';
  const botUsername = env.BOT_USERNAME || 'Donkeybetbot';
  let lastWebhookCheck = null;
  const drafts = new Map();

  const isAuthorizedBroadcaster = uid => {
    const id = String(uid || '').trim();
    if (!id) return false;
    if (broadcastService && typeof broadcastService.isBroadcaster === 'function') {
      return broadcastService.isBroadcaster(id);
    }
    return parseBroadcasterIds(env).includes(id);
  };

  function makeFreshDraft(uid) {
    return {
      uid: String(uid),
      step: 'await_content',
      targetRowIdx: 0,
      previewMsgId: null,
      targetMode: 'all',
      text: '',
      entities: undefined,
      parseMode: '',
      mediaType: '',
      mediaFileId: '',
      imageUrl: '',
      buttonRows: [],
      scheduleAt: '',
      repeatRule: 'none',
      effectKey: 'none',
      concurrency: 25,
      showCaptionAboveMedia: false,
      hasSpoiler: false,
      protectContent: false,
      disableNotification: false,
      disableWebPagePreview: false,
      updatedAt: Date.now()
    };
  }

  function getDraft(uid) {
    const id = String(uid);
    let d = drafts.get(id);
    if (!d || Date.now() - d.updatedAt > 6 * 3600e3) {
      d = makeFreshDraft(id);
      drafts.set(id, d);
    }
    d.updatedAt = Date.now();
    return d;
  }

  const hasDraftContent = d => Boolean(d && (d.text || d.mediaFileId || d.imageUrl));

  const resolveWebAppUrl = req => {
    if (env.WEBAPP_URL) return env.WEBAPP_URL;
    if (env.RENDER_EXTERNAL_URL) return `${String(env.RENDER_EXTERNAL_URL).replace(/\/+$/, '')}/`;
    if (req) {
      const proto = req.headers['x-forwarded-proto'] || req.protocol || 'https';
      const host = req.headers['x-forwarded-host'] || req.get('host');
      if (host) return `${proto}://${host}/`;
    }
    return 'https://donkey-bet.app.aletcloud.com/';
  };

  async function tgApi(method, body) {
    if (!botToken || typeof fetch !== 'function') return null;
    const ctl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = ctl ? setTimeout(() => ctl.abort(), 10000) : null;
    try {
      const r = await fetch(`https://api.telegram.org/bot${botToken}/${method}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: ctl ? ctl.signal : undefined
      });
      const data = await r.json().catch(() => null);
      if (data && !data.ok && method === 'sendMessage' && body && body.parse_mode) {
        const plainBody = { ...body };
        delete plainBody.parse_mode;
        plainBody.text = String(plainBody.text || '').replace(/[*_`<>]/g, '');
        const retry = await fetch(`https://api.telegram.org/bot${botToken}/${method}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(plainBody)
        });
        return await retry.json().catch(() => null);
      }
      if (data && !data.ok && !String(data.description || '').includes('message is not modified')) {
        console.warn(`[TelegramBot] ${method} failed:`, data.description || r.status);
      }
      return data;
    } catch (e) {
      console.warn(`[TelegramBot] ${method} error:`, e.message);
      return null;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function safeQueryUser(uid) {
    try {
      const r = await pool.query('SELECT balance, wager_requirement_left FROM users WHERE user_id=$1', [uid]);
      return r.rows[0] || null;
    } catch (e) {
      console.warn('[TelegramBot] DB lookup warning:', e.message);
      return null;
    }
  }

  function draftToBroadcastInput(d) {
    const eff = PREMIUM_EFFECTS[d.effectKey] || PREMIUM_EFFECTS.none;
    return {
      targetMode: d.targetMode,
      text: d.text,
      entities: d.entities,
      parseMode: d.entities ? '' : d.parseMode,
      mediaType: d.mediaType,
      mediaFileId: d.mediaFileId,
      imageUrl: d.imageUrl,
      buttons: d.buttonRows,
      scheduleAt: d.scheduleAt,
      repeatRule: d.repeatRule,
      concurrency: d.concurrency,
      messageEffectId: eff.id,
      showCaptionAboveMedia: d.showCaptionAboveMedia,
      hasSpoiler: d.hasSpoiler,
      protectContent: d.protectContent,
      disableNotification: d.disableNotification,
      disableWebPagePreview: d.disableWebPagePreview
    };
  }

  function renderOptionsPanel(d) {
    const eff = PREMIUM_EFFECTS[d.effectKey] || PREMIUM_EFFECTS.none;
    const speedObj = SPEED_CYCLE.find(s => s.concurrency === d.concurrency) || SPEED_CYCLE[0];
    const schedText = d.scheduleAt
      ? `${new Date(d.scheduleAt).toISOString().replace('T', ' ').slice(0, 16)} UTC${d.repeatRule !== 'none' ? ` (${d.repeatRule})` : ''}`
      : (d.repeatRule !== 'none' ? `Immediate + ${d.repeatRule}` : 'Send Immediately');

    const text =
      `⚙️ <b>Broadcast Post Options</b>\n\n` +
      `👥 <b>Audience:</b> ${escapeHtml(AUDIENCE_LABELS[d.targetMode] || d.targetMode)}\n` +
      `⏰ <b>Schedule:</b> ${escapeHtml(schedText)}\n` +
      `⚡ <b>Speed:</b> ${escapeHtml(speedObj.label)}\n` +
      `✨ <b>Effect:</b> ${escapeHtml(eff.label)}\n` +
      `🔧 <b>Toggles:</b> CapTop=${d.showCaptionAboveMedia ? 'ON' : 'OFF'} · Spoiler=${d.hasSpoiler ? 'ON' : 'OFF'} · Protect=${d.protectContent ? 'ON' : 'OFF'} · Silent=${d.disableNotification ? 'ON' : 'OFF'} · HTML=${d.parseMode === 'HTML' ? 'ON' : 'OFF'}`;

    const reply_markup = {
      inline_keyboard: [
        [
          { text: `👥 ${AUDIENCE_LABELS[d.targetMode]?.split(' ')[0] || d.targetMode}`, callback_data: 'bc_cycle_aud' },
          { text: `⚡ ${speedObj.label}`, callback_data: 'bc_cycle_speed' }
        ],
        [
          { text: 'Now', callback_data: 'bc_sched_now' },
          { text: '+15m', callback_data: 'bc_sched_15m' },
          { text: '+1h', callback_data: 'bc_sched_1h' },
          { text: 'Daily 10:00', callback_data: 'bc_sched_daily' },
          { text: 'Custom ⏰', callback_data: 'bc_set_sched' }
        ],
        [
          { text: `Effect: ${eff.label}`, callback_data: 'bc_cycle_eff' },
          { text: `Spoiler ${d.hasSpoiler ? '✅' : '▫️'}`, callback_data: 'bc_tog_spoiler' },
          { text: `Protect ${d.protectContent ? '✅' : '▫️'}`, callback_data: 'bc_tog_protect' }
        ],
        [
          { text: `Silent ${d.disableNotification ? '✅' : '▫️'}`, callback_data: 'bc_tog_silent' },
          { text: `CapTop ${d.showCaptionAboveMedia ? '✅' : '▫️'}`, callback_data: 'bc_tog_captop' },
          { text: `HTML ${d.parseMode === 'HTML' ? '✅' : '▫️'}`, callback_data: 'bc_tog_html' }
        ],
        [
          { text: `NoLinkPrev ${d.disableWebPagePreview ? '✅' : '▫️'}`, callback_data: 'bc_tog_noprev' },
          { text: '📋 Scheduled Queue', callback_data: 'bc_list_jobs' }
        ],
        [
          { text: '👁 Back to Post Preview', callback_data: 'bc_show_preview' },
          { text: '☑️ Done / Send', callback_data: 'bc_done' }
        ]
      ]
    };

    return { text, parse_mode: 'HTML', reply_markup };
  }

  function renderDonePanel(d) {
    const eff = PREMIUM_EFFECTS[d.effectKey] || PREMIUM_EFFECTS.none;
    const schedText = d.scheduleAt
      ? `${new Date(d.scheduleAt).toISOString().replace('T', ' ').slice(0, 16)} UTC${d.repeatRule !== 'none' ? ` (${d.repeatRule})` : ''}`
      : 'Send Immediately';
    const btnCount = d.buttonRows.reduce((s, r) => s + r.length, 0);
    const mediaTag = d.mediaFileId ? d.mediaType.toUpperCase() : (d.imageUrl ? 'IMAGE URL' : 'TEXT');
    const customEmojiCount = Array.isArray(d.entities) ? d.entities.filter(e => e.type === 'custom_emoji').length : 0;

    const text =
      `☑️ <b>Ready to Publish Broadcast</b>\n\n` +
      `👥 <b>Audience:</b> ${escapeHtml(AUDIENCE_LABELS[d.targetMode] || d.targetMode)}\n` +
      `📦 <b>Post:</b> ${mediaTag}${customEmojiCount ? ` · ✨ ${customEmojiCount} Premium Emoji(s)` : ''} · ${btnCount} button(s)\n` +
      `⏰ <b>Schedule:</b> ${escapeHtml(schedText)}\n` +
      `✨ <b>Effect:</b> ${escapeHtml(eff.label)} · <b>Spoiler:</b> ${d.hasSpoiler ? 'ON' : 'OFF'} · <b>Protect:</b> ${d.protectContent ? 'ON' : 'OFF'}`;

    const sendLabel = d.scheduleAt ? '⏰ Confirm Schedule' : '🚀 Send Now';
    const reply_markup = {
      inline_keyboard: [
        [
          { text: sendLabel, callback_data: 'bc_send' },
          { text: '👁 Test to Broadcasters', callback_data: 'bc_test_me' }
        ],
        [
          { text: `👥 Switch Audience (${AUDIENCE_LABELS[d.targetMode]?.split(' ')[0] || d.targetMode})`, callback_data: 'bc_cycle_aud_done' }
        ],
        [
          { text: '⏰ +15m', callback_data: 'bc_done_sched_15m' },
          { text: '⏰ +1h', callback_data: 'bc_done_sched_1h' },
          { text: '⏰ Daily 10:00', callback_data: 'bc_done_sched_daily' },
          { text: '⏰ Send Now', callback_data: 'bc_done_sched_now' }
        ],
        [
          { text: '⬅️ Back to Preview', callback_data: 'bc_show_preview' },
          { text: '⚙️ Options', callback_data: 'bc_open_options' }
        ]
      ]
    };

    return { text, parse_mode: 'HTML', reply_markup };
  }

  async function sendBuilderPreviewAndGuide(chatId, draft) {
    const markup = buildBuilderMarkup(draft.buttonRows);
    let sentPreview = null;
    if (broadcastService && typeof broadcastService.sendDraftPreviewToChat === 'function') {
      try {
        sentPreview = await broadcastService.sendDraftPreviewToChat(chatId, draftToBroadcastInput(draft), markup);
      } catch (_) {}
    }
    if (!sentPreview) {
      const r = await tgApi('sendMessage', {
        chat_id: chatId,
        text: draft.text || '(Media post)',
        parse_mode: draft.entities ? undefined : (draft.parseMode || undefined),
        entities: draft.entities,
        reply_markup: markup
      });
      sentPreview = r?.result || null;
    }
    draft.previewMsgId = sentPreview?.message_id || null;
    draft.step = 'editing';

    const guideText =
      `<b>This is a preview of how your message would look like.</b>\n\n` +
      `• To add inline buttons, click on the <b>➕</b> key on the row you want to add a button.\n` +
      `• To delete inline buttons, click on the button you want to remove.\n` +
      `• To preview the message (without the extra ➕ buttons), press <b>👁 Preview</b>.\n` +
      `• Open <b>⚙️ Options</b> for audience, schedule, speed &amp; Telegram Premium effects, or tap <b>☑️ Done</b> to send.`;

    const guidePayload = {
      chat_id: chatId,
      text: guideText,
      parse_mode: 'HTML',
      reply_markup: STUDIO_REPLY_KEYBOARD
    };
    if (draft.previewMsgId) {
      guidePayload.reply_parameters = { message_id: draft.previewMsgId };
    }
    await tgApi('sendMessage', guidePayload);
  }

  async function promptForContent(chatId, draft, isEdit = false) {
    draft.step = 'await_content';
    const title = isEdit ? '📝 <b>Send your updated content</b>' : '📌 <b>New Broadcast Post</b>';
    await tgApi('sendMessage', {
      chat_id: chatId,
      text:
        `${title}\n\n` +
        `Send your post's content it can be anything. (text, 🖼 photo, 🎙 audio, video, GIF, document, sticker — Premium emojis preserved!)\n\n` +
        `Tip: Use <code>{first_name}</code> in text to greet each player by name.`,
      parse_mode: 'HTML',
      reply_markup: STUDIO_REPLY_KEYBOARD
    });
  }

  async function promptGetButtons(chatId) {
    await tgApi('sendMessage', {
      chat_id: chatId,
      text:
        `🔘 <b>How to Add Inline Buttons</b>\n\n` +
        `Tap any <b>➕</b> button under your post preview, or use quick presets below.\n\n` +
        `Supported text formats:\n` +
        `<code>Button text - https://example.com</code>\n` +
        `<code>Play Now - https://... | Channel - https://...</code>\n` +
        `<code>Promo Code - DONKEY50 | copy</code>`,
      parse_mode: 'HTML',
      reply_markup: {
        inline_keyboard: [
          [
            { text: '+ 🎮 Play App', callback_data: 'bc_btn_play' },
            { text: '+ 💳 Deposit', callback_data: 'bc_btn_dep' }
          ],
          [
            { text: '+ 📢 Channel', callback_data: 'bc_btn_chan' },
            { text: '+ 💬 Support', callback_data: 'bc_btn_supp' }
          ],
          [
            { text: '🗑 Clear All Buttons', callback_data: 'bc_btn_clear' },
            { text: '👁 Show Preview', callback_data: 'bc_show_preview' }
          ]
        ]
      }
    });
  }

  async function sendScheduledList(chatId) {
    if (!broadcastService) {
      return tgApi('sendMessage', { chat_id: chatId, text: 'Broadcast service unavailable.' });
    }
    const ov = await broadcastService.listOverview();
    const lines = [];
    const controls = [];
    if (ov.runningProgress) {
      const p = ov.runningProgress;
      lines.push(`🚀 <b>Active (${escapeHtml(p.status || 'SENDING')}):</b> <code>${escapeHtml(p.jobId)}</code> (${p.sent}/${p.total} sent, ${p.ratePerSec || 0} msg/s)`);
      if (p.paused) {
        controls.push([
          { text: '▶️ Resume', callback_data: `bc_job_resume_${p.jobId}` },
          { text: '⏹ Stop', callback_data: `bc_job_stop_${p.jobId}` }
        ]);
      } else {
        controls.push([
          { text: '⏸ Pause', callback_data: `bc_job_pause_${p.jobId}` },
          { text: '⏹ Stop', callback_data: `bc_job_stop_${p.jobId}` }
        ]);
      }
    }
    if (ov.scheduled.length) {
      lines.push('<b>⏰ Scheduled Queue:</b>');
      for (const j of ov.scheduled.slice(0, 8)) {
        lines.push(`• <code>${escapeHtml(j.id)}</code> [${escapeHtml(j.targetMode)}] ${j.scheduleAt ? new Date(j.scheduleAt).toISOString().slice(0, 16) : 'Now'} (${escapeHtml(j.repeatRule || 'none')})`);
      }
    } else if (!ov.runningProgress) {
      lines.push('No active or scheduled broadcasts in queue.');
    }
    if (ov.history.length) {
      const h0 = ov.history[0];
      lines.push(`\n<b>Last Finished (${escapeHtml(h0.status || 'COMPLETED')}):</b> <code>${escapeHtml(h0.id)}</code> — ${h0.sent}/${h0.targetCount} sent (${h0.ratePerSec || '-'} msg/s)`);
    }
    for (const j of ov.scheduled.filter(x => x.status === 'SCHEDULED').slice(0, 4)) {
      controls.push([{ text: `❌ Cancel ${j.id}`, callback_data: `bc_cancel_${j.id}` }]);
    }
    controls.push([{ text: '📌 Create another post', callback_data: 'bc_new_post' }]);
    return tgApi('sendMessage', {
      chat_id: chatId,
      text: lines.join('\n'),
      parse_mode: 'HTML',
      reply_markup: { inline_keyboard: controls }
    });
  }

  function applyMessageToDraft(draft, msg) {
    const captionOrText = String(msg.caption || msg.text || '').trim();
    const rawEntities = msg.caption_entities || msg.entities;
    draft.text = captionOrText;
    draft.entities = Array.isArray(rawEntities) && rawEntities.length ? rawEntities : undefined;
    if (Array.isArray(msg.photo) && msg.photo.length) {
      draft.mediaType = 'photo';
      draft.mediaFileId = msg.photo[msg.photo.length - 1].file_id;
    } else if (msg.video && msg.video.file_id) {
      draft.mediaType = 'video';
      draft.mediaFileId = msg.video.file_id;
    } else if (msg.animation && msg.animation.file_id) {
      draft.mediaType = 'animation';
      draft.mediaFileId = msg.animation.file_id;
    } else if (msg.audio && msg.audio.file_id) {
      draft.mediaType = 'audio';
      draft.mediaFileId = msg.audio.file_id;
    } else if (msg.voice && msg.voice.file_id) {
      draft.mediaType = 'voice';
      draft.mediaFileId = msg.voice.file_id;
    } else if (msg.document && msg.document.file_id) {
      draft.mediaType = 'document';
      draft.mediaFileId = msg.document.file_id;
    } else if (msg.sticker && msg.sticker.file_id) {
      draft.mediaType = 'sticker';
      draft.mediaFileId = msg.sticker.file_id;
      draft.text = '';
      draft.entities = undefined;
    } else {
      draft.mediaType = '';
      draft.mediaFileId = '';
    }
    draft.step = 'editing';
  }

  async function refreshPreviewButtonsOrResend(chatId, draft) {
    if (draft.previewMsgId) {
      const ed = await tgApi('editMessageReplyMarkup', {
        chat_id: chatId,
        message_id: draft.previewMsgId,
        reply_markup: buildBuilderMarkup(draft.buttonRows)
      });
      if (ed && ed.ok) return true;
    }
    await sendBuilderPreviewAndGuide(chatId, draft);
    return false;
  }

  async function handleUpdate(update, webAppUrl) {
    if (!update || typeof update !== 'object') return;
    if (update.message) {
      const msg = update.message;
      const chatId = msg.chat?.id;
      const chatType = msg.chat?.type || 'private';
      const uid = String(msg.from?.id || '');
      const text = String(msg.text || msg.caption || '').trim();
      const cmd = normalizeBotCommand(text);
      if (!chatId) return;

      if (cmd === '/broadcast' || cmd === '/bc' || cmd === '/schedule') {
        if (!isAuthorizedBroadcaster(uid)) {
          await tgApi('sendMessage', {
            chat_id: chatId,
            text: `⛔ Unauthorized for broadcast studio. Add your Telegram ID (${uid}) to BROADCASTER_ID in env.`
          });
          return;
        }
        if (cmd === '/schedule') {
          await sendScheduledList(chatId);
          return;
        }
        const fresh = makeFreshDraft(uid);
        drafts.set(uid, fresh);
        const arg = text.replace(/^\/\S+\s*/, '').trim();
        if (arg) {
          fresh.text = arg;
          fresh.entities = Array.isArray(msg.entities) && msg.entities.length
            ? msg.entities.filter(e => e.offset >= (text.length - arg.length)).map(e => ({ ...e, offset: e.offset - (text.length - arg.length) }))
            : undefined;
          fresh.step = 'editing';
          await sendBuilderPreviewAndGuide(chatId, fresh);
          return;
        }
        await promptForContent(chatId, fresh, false);
        return;
      }

      // Authorized broadcaster Reply Keyboard shortcuts & interactive builder capture (private chat)
      if (chatType === 'private' && !cmd && isAuthorizedBroadcaster(uid)) {
        if (text === '❌ Cancel') {
          drafts.delete(uid);
          await tgApi('sendMessage', {
            chat_id: chatId,
            text: '❌ Post creation cancelled.',
            reply_markup: { remove_keyboard: true }
          });
          await tgApi('sendMessage', {
            chat_id: chatId,
            text: 'Ready whenever you want to publish a new announcement.',
            reply_markup: {
              inline_keyboard: [[{ text: '📌 Create another post', callback_data: 'bc_new_post' }]]
            }
          });
          return;
        }

        if (text === '📌 Create another post') {
          const fresh = makeFreshDraft(uid);
          drafts.set(uid, fresh);
          await promptForContent(chatId, fresh, false);
          return;
        }

        const draft = drafts.get(uid);
        if (draft) {
          if (text === '👁 Preview') {
            if (!hasDraftContent(draft)) {
              await promptForContent(chatId, draft, false);
              return;
            }
            try {
              await broadcastService.sendTestPreview(draftToBroadcastInput(draft), [chatId]);
            } catch (e) {
              await tgApi('sendMessage', { chat_id: chatId, text: `⚠️ Preview error: ${e.message}` });
            }
            return;
          }

          if (text === '⚙️ Options') {
            await tgApi('sendMessage', { chat_id: chatId, ...renderOptionsPanel(draft) });
            return;
          }

          if (text === '🔘 Get Buttons') {
            await promptGetButtons(chatId);
            return;
          }

          if (text === '📝 Edit Content') {
            await promptForContent(chatId, draft, true);
            return;
          }

          if (text === '☑️ Done') {
            if (!hasDraftContent(draft)) {
              await promptForContent(chatId, draft, false);
              return;
            }
            await tgApi('sendMessage', { chat_id: chatId, ...renderDonePanel(draft) });
            return;
          }

          if (draft.step === 'await_content') {
            applyMessageToDraft(draft, msg);
            await sendBuilderPreviewAndGuide(chatId, draft);
            return;
          }

          if (draft.step === 'await_row_buttons') {
            const parsedRows = parseButtonRowsInput(text, webAppUrl);
            if (!parsedRows.length) {
              await tgApi('sendMessage', {
                chat_id: chatId,
                text:
                  'Could not parse button(s). Send like:\n' +
                  '<code>Play Now - https://t.me/Donkeybetbot/ethiopia</code>\n' +
                  'Or same row: <code>Play - https://... | Channel - https://t.me/DonkeyBetofficial</code>',
                parse_mode: 'HTML'
              });
              return;
            }
            const targetIdx = Math.max(0, Number(draft.targetRowIdx || 0));
            while (draft.buttonRows.length <= targetIdx) draft.buttonRows.push([]);
            const firstRow = parsedRows[0];
            for (const b of firstRow) {
              if (draft.buttonRows[targetIdx].length < 4) draft.buttonRows[targetIdx].push(b);
            }
            for (let k = 1; k < parsedRows.length; k++) {
              if (draft.buttonRows.length < 6) draft.buttonRows.push(parsedRows[k].slice(0, 4));
            }
            draft.buttonRows = draft.buttonRows.filter(r => r.length > 0).slice(0, 6);
            draft.step = 'editing';
            const editedInPlace = await refreshPreviewButtonsOrResend(chatId, draft);
            if (editedInPlace) {
              await tgApi('sendMessage', {
                chat_id: chatId,
                text: '✅ Button(s) added to preview above. Add more with <b>➕</b> or tap <b>☑️ Done</b>.',
                parse_mode: 'HTML',
                reply_markup: STUDIO_REPLY_KEYBOARD
              });
            }
            return;
          }

          if (draft.step === 'await_schedule') {
            const parsed = parseScheduleExpression(text);
            if (!parsed) {
              await tgApi('sendMessage', {
                chat_id: chatId,
                text: 'Invalid time. Examples:\n• <code>15m</code> (in 15 minutes)\n• <code>2h</code> (in 2 hours)\n• <code>daily 10:00</code> (daily at 10:00 EAT)\n• <code>2026-12-10 20:00</code> (EAT time)\n• <code>now</code> (send immediately)',
                parse_mode: 'HTML'
              });
              return;
            }
            draft.scheduleAt = parsed.scheduleAt;
            draft.repeatRule = parsed.repeatRule;
            draft.step = 'editing';
            await tgApi('sendMessage', { chat_id: chatId, ...renderOptionsPanel(draft) });
            return;
          }
        }
      }

      if (cmd === '/start' || cmd === '/menu' || cmd === '/play') {
        const refMatch = text.match(/^\/start(?:@\S+)?\s+([A-Za-z0-9_-]{1,64})/);
        const urlWithRef = refMatch ? `${webAppUrl}?refId=${encodeURIComponent(refMatch[1])}` : webAppUrl;
        const payload = buildStartMessage(msg.from?.first_name, urlWithRef, uid);
        await tgApi('sendMessage', {
          chat_id: chatId,
          text: payload.text,
          parse_mode: 'Markdown',
          reply_markup: payload.reply_markup
        });
      } else if (cmd === '/balance') {
        const u = await safeQueryUser(uid);
        const reply = u
          ? `Balance: *${Number(u.balance).toFixed(2)} ETB*\nWagering left: ${Number(u.wager_requirement_left || 0).toFixed(2)} ETB`
          : 'Tap "Open Donkey Bet" below to activate your account and claim your 15 ETB Welcome Bonus!';
        await tgApi('sendMessage', {
          chat_id: chatId,
          text: reply,
          parse_mode: 'Markdown',
          reply_markup: { inline_keyboard: [[{ text: 'Open Donkey Bet', web_app: { url: webAppUrl } }]] }
        });
      } else if (cmd === '/deposit') {
        await tgApi('sendMessage', {
          chat_id: chatId,
          text: `Open Donkey Bet Full Screen and tap *Deposit* to pay via Telebirr or CBE (minimum ${config.MIN_DEP || 100} ETB).`,
          parse_mode: 'Markdown',
          reply_markup: { inline_keyboard: [[{ text: 'Open Cashier', web_app: { url: webAppUrl } }]] }
        });
      } else if (cmd === '/withdraw') {
        await tgApi('sendMessage', {
          chat_id: chatId,
          text: `Open Donkey Bet Full Screen -> Wallet -> *Withdraw* (${config.MIN_WTH || 100} - ${config.MAX_WTH || 50000} ETB) to Telebirr or CBE.`,
          parse_mode: 'Markdown',
          reply_markup: { inline_keyboard: [[{ text: 'Open Wallet', web_app: { url: webAppUrl } }]] }
        });
      } else if (cmd === '/invite' || cmd === '/referral') {
        const link = `https://t.me/${botUsername}/ethiopia?startapp=${uid}`;
        await tgApi('sendMessage', {
          chat_id: chatId,
          text: `*Invite Friends & Earn ${config.REFERRAL_BONUS} ETB*\nShare your link (reward credits when they complete their first deposit):\n\`${link}\``,
          parse_mode: 'Markdown',
          reply_markup: { inline_keyboard: [[{ text: 'Open Donkey Bet', web_app: { url: webAppUrl } }]] }
        });
      } else if (cmd === '/help' || cmd === '/support') {
        const bcastHelp = isAuthorizedBroadcaster(uid) ? '\n/broadcast - Open Fast Broadcast Studio\n/schedule - View active & scheduled broadcasts' : '';
        await tgApi('sendMessage', {
          chat_id: chatId,
          text: `Commands:\n/start - Launch Donkey Bet App\n/balance - Check wallet balance\n/deposit - Deposit instructions\n/withdraw - Cashout instructions\n/invite - Your ${config.REFERRAL_BONUS || 30} ETB referral link${bcastHelp}\n\nOfficial Support: @DonkiyBetSupportBot\nOfficial Channel: @DonkeyBetofficial`,
          reply_markup: {
            inline_keyboard: [
              [{ text: 'Open Donkey Bet Full Screen', web_app: { url: webAppUrl } }],
              [{ text: 'Support', url: 'https://t.me/DonkiyBetSupportBot' }]
            ]
          }
        });
      } else if (chatType === 'private') {
        const payload = buildStartMessage(msg.from?.first_name, webAppUrl, uid);
        await tgApi('sendMessage', {
          chat_id: chatId,
          text: `Use the buttons below to play, check your balance, deposit, or contact @DonkiyBetSupportBot:\n\n` + payload.text,
          parse_mode: 'Markdown',
          reply_markup: payload.reply_markup
        });
      }
      return;
    }

    if (update.callback_query) {
      const cq = update.callback_query;
      const chatId = cq.message?.chat?.id;
      const msgId = cq.message?.message_id;
      const uid = String(cq.from?.id || '');
      const data = String(cq.data || '');
      await tgApi('answerCallbackQuery', { callback_query_id: cq.id });
      if (!chatId) return;

      if (data.startsWith('bc_')) {
        if (!isAuthorizedBroadcaster(uid)) {
          await tgApi('sendMessage', { chat_id: chatId, text: '⛔ Not authorized as a broadcaster.' });
          return;
        }

        // Live Job Pause / Resume / Stop controls
        if (data.startsWith('bc_job_pause_') || data.startsWith('bc_job_resume_') || data.startsWith('bc_job_stop_')) {
          if (!broadcastService) return;
          try {
            let p;
            if (data.startsWith('bc_job_pause_')) {
              p = broadcastService.pauseJob(data.slice('bc_job_pause_'.length));
            } else if (data.startsWith('bc_job_resume_')) {
              p = broadcastService.resumeJob(data.slice('bc_job_resume_'.length));
            } else {
              p = broadcastService.stopJob(data.slice('bc_job_stop_'.length));
            }
            const rendered = renderProgressStatusMessage(p);
            await tgApi('editMessageText', { chat_id: chatId, message_id: msgId, ...rendered });
          } catch (e) {
            await tgApi('sendMessage', { chat_id: chatId, text: `ℹ️ ${e.message}` });
          }
          return;
        }

        if (data === 'bc_new_post') {
          const fresh = makeFreshDraft(uid);
          drafts.set(uid, fresh);
          await promptForContent(chatId, fresh, false);
          return;
        }

        const draft = getDraft(uid);

        if (data === 'bc_show_preview') {
          if (!hasDraftContent(draft)) {
            await promptForContent(chatId, draft, false);
            return;
          }
          await sendBuilderPreviewAndGuide(chatId, draft);
          return;
        }

        if (data === 'bc_open_options') {
          await tgApi('editMessageText', { chat_id: chatId, message_id: msgId, ...renderOptionsPanel(draft) });
          return;
        }

        if (data === 'bc_done') {
          await tgApi('editMessageText', { chat_id: chatId, message_id: msgId, ...renderDonePanel(draft) });
          return;
        }

        if (data === 'bc_row_new' || data.startsWith('bc_row_add_')) {
          const rowIdx = data === 'bc_row_new'
            ? draft.buttonRows.length
            : Math.max(0, parseInt(data.slice('bc_row_add_'.length), 10) || 0);
          draft.step = 'await_row_buttons';
          draft.targetRowIdx = rowIdx;
          draft.previewMsgId = msgId || draft.previewMsgId;
          await tgApi('sendMessage', {
            chat_id: chatId,
            text:
              `🔘 <b>Add button(s) to Row ${rowIdx + 1}</b>\n\n` +
              `Send URL button as:\n<code>Play Now - https://t.me/${botUsername}/ethiopia</code>\n\n` +
              `Multiple buttons on one row:\n<code>Play - https://... | Channel - https://t.me/DonkeyBetofficial</code>\n` +
              `Or Mini App / Copy:\n<code>Open App | ${webAppUrl} | webapp</code>\n<code>Promo | DONKEY50 | copy</code>`,
            parse_mode: 'HTML'
          });
          return;
        }

        if (data.startsWith('bc_btn_del_')) {
          const parts = data.slice('bc_btn_del_'.length).split('_');
          const r = Number(parts[0]);
          const c = Number(parts[1]);
          if (draft.buttonRows[r] && draft.buttonRows[r][c]) {
            draft.buttonRows[r].splice(c, 1);
            draft.buttonRows = draft.buttonRows.filter(row => row.length > 0);
          }
          draft.previewMsgId = msgId;
          await tgApi('editMessageReplyMarkup', {
            chat_id: chatId,
            message_id: msgId,
            reply_markup: buildBuilderMarkup(draft.buttonRows)
          });
          return;
        }

        if (data === 'bc_btn_play' || data === 'bc_btn_dep' || data === 'bc_btn_chan' || data === 'bc_btn_supp') {
          const total = draft.buttonRows.reduce((s, r) => s + r.length, 0);
          if (total < 8) {
            const preset =
              data === 'bc_btn_play' ? { text: '🎮 Play Donkey Bet', url: webAppUrl, type: 'webapp' } :
              data === 'bc_btn_dep' ? { text: '💳 Deposit Now', url: `https://t.me/${botUsername}/ethiopia`, type: 'url' } :
              data === 'bc_btn_chan' ? { text: '📢 Official Channel', url: 'https://t.me/DonkeyBetofficial', type: 'url' } :
              { text: '💬 Support', url: 'https://t.me/DonkiyBetSupportBot', type: 'url' };
            draft.buttonRows.push([preset]);
          }
          await refreshPreviewButtonsOrResend(chatId, draft);
          return;
        }

        if (data === 'bc_btn_clear') {
          draft.buttonRows = [];
          await refreshPreviewButtonsOrResend(chatId, draft);
          return;
        }

        if (data === 'bc_cycle_aud' || data === 'bc_cycle_aud_done') {
          const i = AUDIENCE_CYCLE.indexOf(draft.targetMode);
          draft.targetMode = AUDIENCE_CYCLE[(i + 1) % AUDIENCE_CYCLE.length];
          const panel = data === 'bc_cycle_aud_done' ? renderDonePanel(draft) : renderOptionsPanel(draft);
          await tgApi('editMessageText', { chat_id: chatId, message_id: msgId, ...panel });
          return;
        }

        if (data === 'bc_cycle_speed') {
          const idx = SPEED_CYCLE.findIndex(s => s.concurrency === draft.concurrency);
          draft.concurrency = SPEED_CYCLE[(idx + 1) % SPEED_CYCLE.length].concurrency;
          await tgApi('editMessageText', { chat_id: chatId, message_id: msgId, ...renderOptionsPanel(draft) });
          return;
        }

        if (data === 'bc_sched_now' || data === 'bc_done_sched_now') {
          draft.scheduleAt = '';
          draft.repeatRule = 'none';
          const panel = data.startsWith('bc_done_') ? renderDonePanel(draft) : renderOptionsPanel(draft);
          await tgApi('editMessageText', { chat_id: chatId, message_id: msgId, ...panel });
          return;
        }
        if (data === 'bc_sched_15m' || data === 'bc_done_sched_15m') {
          draft.scheduleAt = new Date(Date.now() + 15 * 60e3).toISOString();
          draft.repeatRule = 'none';
          const panel = data.startsWith('bc_done_') ? renderDonePanel(draft) : renderOptionsPanel(draft);
          await tgApi('editMessageText', { chat_id: chatId, message_id: msgId, ...panel });
          return;
        }
        if (data === 'bc_sched_1h' || data === 'bc_done_sched_1h') {
          draft.scheduleAt = new Date(Date.now() + 3600e3).toISOString();
          draft.repeatRule = 'none';
          const panel = data.startsWith('bc_done_') ? renderDonePanel(draft) : renderOptionsPanel(draft);
          await tgApi('editMessageText', { chat_id: chatId, message_id: msgId, ...panel });
          return;
        }
        if (data === 'bc_sched_daily' || data === 'bc_done_sched_daily') {
          const parsed = parseScheduleExpression('daily 10:00');
          draft.scheduleAt = parsed.scheduleAt;
          draft.repeatRule = 'daily';
          const panel = data.startsWith('bc_done_') ? renderDonePanel(draft) : renderOptionsPanel(draft);
          await tgApi('editMessageText', { chat_id: chatId, message_id: msgId, ...panel });
          return;
        }
        if (data === 'bc_set_sched') {
          draft.step = 'await_schedule';
          await tgApi('sendMessage', {
            chat_id: chatId,
            text: '⏰ <b>Send schedule time:</b>\nExamples: <code>15m</code>, <code>2h</code>, <code>daily 10:00</code>, <code>2026-12-10 20:00</code>, or <code>now</code>',
            parse_mode: 'HTML'
          });
          return;
        }

        if (data === 'bc_cycle_eff') {
          const i = EFFECT_CYCLE.indexOf(draft.effectKey);
          draft.effectKey = EFFECT_CYCLE[(i + 1) % EFFECT_CYCLE.length];
          await tgApi('editMessageText', { chat_id: chatId, message_id: msgId, ...renderOptionsPanel(draft) });
          return;
        }
        if (data === 'bc_tog_spoiler') {
          draft.hasSpoiler = !draft.hasSpoiler;
          await tgApi('editMessageText', { chat_id: chatId, message_id: msgId, ...renderOptionsPanel(draft) });
          return;
        }
        if (data === 'bc_tog_protect') {
          draft.protectContent = !draft.protectContent;
          await tgApi('editMessageText', { chat_id: chatId, message_id: msgId, ...renderOptionsPanel(draft) });
          return;
        }
        if (data === 'bc_tog_silent') {
          draft.disableNotification = !draft.disableNotification;
          await tgApi('editMessageText', { chat_id: chatId, message_id: msgId, ...renderOptionsPanel(draft) });
          return;
        }
        if (data === 'bc_tog_captop') {
          draft.showCaptionAboveMedia = !draft.showCaptionAboveMedia;
          await tgApi('editMessageText', { chat_id: chatId, message_id: msgId, ...renderOptionsPanel(draft) });
          return;
        }
        if (data === 'bc_tog_html') {
          draft.parseMode = draft.parseMode === 'HTML' ? '' : 'HTML';
          await tgApi('editMessageText', { chat_id: chatId, message_id: msgId, ...renderOptionsPanel(draft) });
          return;
        }
        if (data === 'bc_tog_noprev') {
          draft.disableWebPagePreview = !draft.disableWebPagePreview;
          await tgApi('editMessageText', { chat_id: chatId, message_id: msgId, ...renderOptionsPanel(draft) });
          return;
        }

        if (data === 'bc_list_jobs') {
          await sendScheduledList(chatId);
          return;
        }
        if (data.startsWith('bc_cancel_')) {
          const jobId = data.slice('bc_cancel_'.length);
          try {
            await broadcastService.cancelJob(jobId);
            await tgApi('sendMessage', { chat_id: chatId, text: `✅ Cancelled scheduled broadcast ${jobId}` });
          } catch (e) {
            await tgApi('sendMessage', { chat_id: chatId, text: `⚠️ ${e.message}` });
          }
          return;
        }

        if (data === 'bc_test_me') {
          if (!broadcastService) return;
          try {
            await broadcastService.sendTestPreview(draftToBroadcastInput(draft));
            await tgApi('sendMessage', { chat_id: chatId, text: '✅ Test preview delivered to configured broadcaster(s).' });
          } catch (e) {
            await tgApi('sendMessage', { chat_id: chatId, text: `⚠️ Test failed: ${e.message}` });
          }
          return;
        }

        if (data === 'bc_send') {
          if (!broadcastService) {
            await tgApi('sendMessage', { chat_id: chatId, text: 'Broadcast service unavailable.' });
            return;
          }
          try {
            let statusMsg = null;
            if (!draft.scheduleAt) {
              statusMsg = await tgApi('sendMessage', {
                chat_id: chatId,
                text: `🚀 Starting fast parallel broadcast (${AUDIENCE_LABELS[draft.targetMode] || draft.targetMode})…`
              });
            }
            const statusMsgId = statusMsg?.result?.message_id || null;
            const res = await broadcastService.createAndQueueBroadcast(
              draftToBroadcastInput(draft),
              `Bot:${uid}`,
              {
                onProgress: async p => {
                  if (!statusMsgId) return;
                  const rendered = renderProgressStatusMessage(p);
                  await tgApi('editMessageText', {
                    chat_id: chatId,
                    message_id: statusMsgId,
                    ...rendered
                  });
                }
              }
            );
            if (res.scheduled) {
              await tgApi('sendMessage', {
                chat_id: chatId,
                text: `⏰ ${res.message}`,
                reply_markup: { inline_keyboard: [[{ text: '📌 Create another post', callback_data: 'bc_new_post' }]] }
              });
            }
          } catch (e) {
            await tgApi('sendMessage', { chat_id: chatId, text: `⚠️ ${e.message}` });
          }
          return;
        }
        return;
      }

      if (data === 'hb_balance') {
        const u = await safeQueryUser(uid);
        const msg = u ? `Your current balance is *${Number(u.balance).toFixed(2)} ETB*.` : 'Open the app once to initialize your wallet with 15 ETB Welcome Bonus.';
        await tgApi('sendMessage', {
          chat_id: chatId,
          text: msg,
          parse_mode: 'Markdown',
          reply_markup: { inline_keyboard: [[{ text: 'Open Donkey Bet', web_app: { url: webAppUrl } }]] }
        });
      } else if (data === 'hb_deposit') {
        await tgApi('sendMessage', {
          chat_id: chatId,
          text: `Deposit via *Telebirr* or *CBE* inside the Donkey Bet app (minimum ${config.MIN_DEP || 100} ETB).`,
          parse_mode: 'Markdown',
          reply_markup: { inline_keyboard: [[{ text: 'Deposit Now', web_app: { url: webAppUrl } }]] }
        });
      } else if (data === 'hb_referral') {
        const link = `https://t.me/${botUsername}/ethiopia?startapp=${uid}`;
        await tgApi('sendMessage', {
          chat_id: chatId,
          text: `*Invite Friends & Earn ${config.REFERRAL_BONUS} ETB*\nShare your link:\n\`${link}\``,
          parse_mode: 'Markdown'
        });
      }
    }
  }

  app.post('/api/telegram/webhook', async (req, res) => {
    const secret = env.BOT_WEBHOOK_SECRET;
    if (secret && req.headers['x-telegram-bot-api-secret-token'] !== secret) {
      return res.status(403).json({ success: false });
    }
    const url = resolveWebAppUrl(req);
    res.json({ ok: true });
    setImmediate(() => {
      handleUpdate(req.body, url).catch(e => {
        console.error('Telegram webhook error:', e.message);
      });
    });
  });

  app.get('/api/bot/status', (req, res) => {
    res.json({
      success: true,
      configured: Boolean(botToken),
      botUsername,
      broadcastersConfigured: parseBroadcasterIds(env).length,
      webAppUrl: resolveWebAppUrl(req),
      webhookPath: '/api/telegram/webhook',
      webhookInfo: lastWebhookCheck
    });
  });

  async function ensureWebhookAndCommands() {
    if (!botToken) return;
    await tgApi('setMyCommands', {
      commands: [
        { command: 'start', description: 'Open Donkey Bet Casino Games' },
        { command: 'balance', description: 'Check your ETB balance' },
        { command: 'deposit', description: 'Deposit via Telebirr or CBE' },
        { command: 'withdraw', description: 'Withdraw winnings' },
        { command: 'invite', description: 'Invite friends & earn 30 ETB' },
        { command: 'broadcast', description: 'Create & schedule broadcast post' },
        { command: 'help', description: 'Help & Support (@DonkiyBetSupportBot)' }
      ]
    }).catch(() => {});

    if (env.ENABLE_BOT_POLLING === '1') return;
    const base = String(env.WEBAPP_URL || env.RENDER_EXTERNAL_URL || 'https://donkey-bet.app.aletcloud.com').trim().replace(/\/+$/, '');
    const info = await tgApi('getWebhookInfo', {});
    if (info && info.ok && info.result) {
      lastWebhookCheck = {
        url: info.result.url || '',
        pending_update_count: info.result.pending_update_count || 0,
        last_error_message: info.result.last_error_message || '',
        checkedAt: new Date().toISOString()
      };
      if (base && (!info.result.url || !info.result.url.startsWith(base))) {
        const target = `${base}/api/telegram/webhook`;
        const payload = { url: target, drop_pending_updates: false };
        if (env.BOT_WEBHOOK_SECRET) payload.secret_token = env.BOT_WEBHOOK_SECRET;
        await tgApi('setWebhook', payload).catch(() => {});
      }
    }
  }

  if (botToken) {
    setTimeout(() => { ensureWebhookAndCommands().catch(() => {}); }, 2500).unref();
  }

  if (botToken && env.ENABLE_BOT_POLLING === '1') {
    let offset = 0;
    const poll = async () => {
      try {
        const r = await tgApi('getUpdates', { offset, timeout: 20 });
        if (r && r.ok && Array.isArray(r.result)) {
          for (const upd of r.result) {
            offset = upd.update_id + 1;
            await handleUpdate(upd, resolveWebAppUrl(null));
          }
        }
      } catch (e) {}
      setTimeout(poll, 1500).unref();
    };
    setTimeout(poll, 2000).unref();
  }

  return {
    handleUpdate,
    normalizeBotCommand,
    escapeMd,
    isAuthorizedBroadcaster,
    parseButtonLines,
    parseScheduleExpression,
    buildBuilderMarkup,
    renderProgressStatusMessage
  };
}

module.exports = {
  buildStartMessage,
  normalizeBotCommand,
  escapeMd,
  parseButtonLines,
  parseScheduleExpression,
  buildBuilderMarkup,
  renderProgressStatusMessage,
  STUDIO_REPLY_KEYBOARD,
  registerTelegramBot
};
