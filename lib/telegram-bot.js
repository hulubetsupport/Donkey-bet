'use strict';

const { parseBroadcasterIds, PREMIUM_EFFECTS } = require('./broadcast');

const AUDIENCE_CYCLE = ['all', 'depositors', 'non_depositors', 'test_broadcasters'];
const AUDIENCE_LABELS = {
  all: 'All Active Players',
  depositors: 'Depositors Only',
  non_depositors: 'Non-Depositors Only',
  test_broadcasters: 'Broadcasters Only (Test)'
};
const EFFECT_CYCLE = ['none', 'fire', 'party', 'heart', 'star', 'thumbs'];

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
  const lines = String(raw || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const out = [];
  for (const line of lines.slice(0, 6)) {
    const parts = line.split('|').map(p => p.trim());
    const text = (parts[0] || '').slice(0, 64);
    const val = parts[1] || defaultWebAppUrl;
    const rawType = String(parts[2] || '').toLowerCase();
    const type = ['webapp', 'web_app', 'app'].includes(rawType)
      ? 'webapp'
      : (['copy', 'copy_text'].includes(rawType) ? 'copy' : 'url');
    if (text && val) {
      out.push(type === 'copy' ? { text, copyText: val, type: 'copy' } : { text, url: val, type });
    }
  }
  return out;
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
    // Treat typed hour as EAT (UTC+3) for operator convenience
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
      step: 'menu',
      targetMode: 'all',
      text: '',
      entities: undefined,
      parseMode: '',
      mediaType: '',
      mediaFileId: '',
      imageUrl: '',
      buttons: [],
      scheduleAt: '',
      repeatRule: 'none',
      effectKey: 'none',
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

  function renderStudioPanel(d) {
    const eff = PREMIUM_EFFECTS[d.effectKey] || PREMIUM_EFFECTS.none;
    const schedText = d.scheduleAt
      ? `${new Date(d.scheduleAt).toISOString().replace('T', ' ').slice(0, 16)} UTC${d.repeatRule !== 'none' ? ` (${d.repeatRule})` : ''}`
      : (d.repeatRule !== 'none' ? `Immediate + ${d.repeatRule}` : 'Send Immediately');
    const contentPreview = d.text
      ? escapeHtml(d.text.slice(0, 180)) + (d.text.length > 180 ? '…' : '')
      : '<i>Not set — tap "Set Content" and send text/photo/video/GIF (Premium emojis supported!)</i>';
    const mediaLabel = d.mediaFileId ? `${(d.mediaType || 'photo').toUpperCase()} (Telegram file_id)` : (d.imageUrl ? 'Image URL' : 'Text only');
    const customEmojiCount = Array.isArray(d.entities) ? d.entities.filter(e => e.type === 'custom_emoji').length : 0;
    const btnSummary = d.buttons.length ? d.buttons.map(b => `[${escapeHtml(b.text)}]`).join(' ') : 'None';

    const text =
      `📣 <b>Donkey Bot Broadcast Studio</b>\n\n` +
      `👥 <b>Audience:</b> ${escapeHtml(AUDIENCE_LABELS[d.targetMode] || d.targetMode)}\n` +
      `🖼 <b>Media:</b> ${mediaLabel}${customEmojiCount ? ` · ✨ ${customEmojiCount} Premium Emoji(s)` : ''}\n` +
      `🔘 <b>Buttons (${d.buttons.length}/6):</b> ${btnSummary}\n` +
      `⏰ <b>Schedule:</b> ${escapeHtml(schedText)}\n` +
      `✨ <b>Premium Opts:</b> Effect=${eff.label} · CapTop=${d.showCaptionAboveMedia ? 'ON' : 'OFF'} · Spoiler=${d.hasSpoiler ? 'ON' : 'OFF'} · Protect=${d.protectContent ? 'ON' : 'OFF'} · Silent=${d.disableNotification ? 'ON' : 'OFF'}\n\n` +
      `📝 <b>Draft Message:</b>\n<blockquote>${contentPreview}</blockquote>`;

    const sendLabel = d.scheduleAt ? '⏰ Queue Broadcast' : '🚀 SEND BROADCAST NOW';
    const reply_markup = {
      inline_keyboard: [
        [
          { text: '📝 Set Content', callback_data: 'bc_set_content' },
          { text: '👁 Preview to Me', callback_data: 'bc_preview' }
        ],
        [
          { text: `👥 Audience: ${AUDIENCE_LABELS[d.targetMode]?.split(' ')[0] || d.targetMode}`, callback_data: 'bc_cycle_aud' },
          { text: '🔘 Custom Buttons', callback_data: 'bc_set_buttons' }
        ],
        [
          { text: '+ Play App', callback_data: 'bc_btn_play' },
          { text: '+ Deposit', callback_data: 'bc_btn_dep' },
          { text: '+ Channel', callback_data: 'bc_btn_chan' },
          { text: 'Clear Btns', callback_data: 'bc_btn_clear' }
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
          { text: sendLabel, callback_data: 'bc_send' },
          { text: '📋 Scheduled', callback_data: 'bc_list_jobs' },
          { text: '🔄 Reset', callback_data: 'bc_reset' }
        ]
      ]
    };

    return { text, parse_mode: 'HTML', reply_markup };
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
      buttons: d.buttons,
      scheduleAt: d.scheduleAt,
      repeatRule: d.repeatRule,
      messageEffectId: eff.id,
      showCaptionAboveMedia: d.showCaptionAboveMedia,
      hasSpoiler: d.hasSpoiler,
      protectContent: d.protectContent,
      disableNotification: d.disableNotification,
      disableWebPagePreview: d.disableWebPagePreview
    };
  }

  async function upsertStudioMessage(chatId, messageId, draft) {
    const panel = renderStudioPanel(draft);
    if (messageId) {
      const edited = await tgApi('editMessageText', {
        chat_id: chatId,
        message_id: messageId,
        ...panel
      });
      if (edited && edited.ok) return edited;
    }
    return tgApi('sendMessage', { chat_id: chatId, ...panel });
  }

  async function sendScheduledList(chatId) {
    if (!broadcastService) {
      return tgApi('sendMessage', { chat_id: chatId, text: 'Broadcast service unavailable.' });
    }
    const ov = await broadcastService.listOverview();
    const lines = [];
    if (ov.runningProgress) {
      const p = ov.runningProgress;
      lines.push(`🚀 <b>Sending Now:</b> <code>${escapeHtml(p.jobId)}</code> (${p.sent}/${p.total} sent, ${p.ratePerSec || 0} msg/s)`);
    }
    if (ov.scheduled.length) {
      lines.push('<b>⏰ Scheduled Queue:</b>');
      for (const j of ov.scheduled.slice(0, 8)) {
        lines.push(`• <code>${escapeHtml(j.id)}</code> [${escapeHtml(j.targetMode)}] ${j.scheduleAt ? new Date(j.scheduleAt).toISOString().slice(0, 16) : 'Now'} (${escapeHtml(j.repeatRule || 'none')})`);
      }
    } else {
      lines.push('No scheduled broadcasts in queue.');
    }
    if (ov.history.length) {
      const h0 = ov.history[0];
      lines.push(`\n<b>Last Finished:</b> <code>${escapeHtml(h0.id)}</code> — ${h0.sent}/${h0.targetCount} sent (${h0.ratePerSec || '-'} msg/s)`);
    }
    const cancelRows = ov.scheduled
      .filter(j => j.status === 'SCHEDULED')
      .slice(0, 4)
      .map(j => [{ text: `❌ Cancel ${j.id}`, callback_data: `bc_cancel_${j.id}` }]);
    cancelRows.push([{ text: '⬅️ Back to Studio', callback_data: 'bc_studio' }]);
    return tgApi('sendMessage', {
      chat_id: chatId,
      text: lines.join('\n'),
      parse_mode: 'HTML',
      reply_markup: { inline_keyboard: cancelRows }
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
    } else {
      draft.mediaType = '';
      draft.mediaFileId = '';
    }
    draft.step = 'menu';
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
        const draft = getDraft(uid);
        const arg = text.replace(/^\/\S+\s*/, '').trim();
        if (arg) {
          draft.text = arg;
          draft.entities = Array.isArray(msg.entities) && msg.entities.length
            ? msg.entities.filter(e => e.offset >= (text.length - arg.length)).map(e => ({ ...e, offset: e.offset - (text.length - arg.length) }))
            : undefined;
          draft.mediaType = '';
          draft.mediaFileId = '';
        }
        draft.step = 'menu';
        await upsertStudioMessage(chatId, null, draft);
        return;
      }

      // Interactive input capture for broadcasters inside private chat
      if (chatType === 'private' && !cmd && isAuthorizedBroadcaster(uid)) {
        const draft = drafts.get(uid);
        if (draft && draft.step && draft.step !== 'menu') {
          if (draft.step === 'await_content') {
            applyMessageToDraft(draft, msg);
            await upsertStudioMessage(chatId, null, draft);
            return;
          }
          if (draft.step === 'await_buttons') {
            const parsed = parseButtonLines(text, webAppUrl);
            if (!parsed.length) {
              await tgApi('sendMessage', {
                chat_id: chatId,
                text: 'Could not parse buttons. Send lines formatted as:\n`Play Now | https://t.me/Donkeybetbot/ethiopia | webapp`\n`Join Channel | https://t.me/DonkeyBetofficial | url`\n`Copy Code | DONKEY50 | copy`',
                parse_mode: 'Markdown'
              });
              return;
            }
            draft.buttons = [...draft.buttons, ...parsed].slice(0, 6);
            draft.step = 'menu';
            await upsertStudioMessage(chatId, null, draft);
            return;
          }
          if (draft.step === 'await_schedule') {
            const parsed = parseScheduleExpression(text);
            if (!parsed) {
              await tgApi('sendMessage', {
                chat_id: chatId,
                text: 'Invalid time. Examples:\n• `15m` (in 15 minutes)\n• `2h` (in 2 hours)\n• `daily 10:00` (daily at 10:00 EAT)\n• `2026-12-10 20:00` (EAT time)\n• `now` (send immediately)',
                parse_mode: 'Markdown'
              });
              return;
            }
            draft.scheduleAt = parsed.scheduleAt;
            draft.repeatRule = parsed.repeatRule;
            draft.step = 'menu';
            await upsertStudioMessage(chatId, null, draft);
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
        const bcastHelp = isAuthorizedBroadcaster(uid) ? '\n/broadcast - Open Fast Broadcast Studio\n/schedule - View scheduled broadcasts' : '';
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
        const draft = getDraft(uid);
        if (data === 'bc_studio') {
          draft.step = 'menu';
          await upsertStudioMessage(chatId, null, draft);
          return;
        }
        if (data === 'bc_reset') {
          const fresh = makeFreshDraft(uid);
          drafts.set(uid, fresh);
          await upsertStudioMessage(chatId, msgId, fresh);
          return;
        }
        if (data === 'bc_set_content') {
          draft.step = 'await_content';
          await tgApi('sendMessage', {
            chat_id: chatId,
            text: '📝 <b>Send or forward your broadcast message now!</b>\nYou can send plain text, HTML, photo, video, GIF, and <b>Telegram Premium custom emojis</b> — everything will be preserved.',
            parse_mode: 'HTML'
          });
          return;
        }
        if (data === 'bc_cycle_aud') {
          const i = AUDIENCE_CYCLE.indexOf(draft.targetMode);
          draft.targetMode = AUDIENCE_CYCLE[(i + 1) % AUDIENCE_CYCLE.length];
          await upsertStudioMessage(chatId, msgId, draft);
          return;
        }
        if (data === 'bc_btn_play') {
          if (draft.buttons.length < 6) {
            draft.buttons.push({ text: '🎮 Play Donkey Bet', url: webAppUrl, type: 'webapp' });
          }
          await upsertStudioMessage(chatId, msgId, draft);
          return;
        }
        if (data === 'bc_btn_dep') {
          if (draft.buttons.length < 6) {
            draft.buttons.push({ text: '💳 Deposit Now', url: `https://t.me/${botUsername}/ethiopia`, type: 'url' });
          }
          await upsertStudioMessage(chatId, msgId, draft);
          return;
        }
        if (data === 'bc_btn_chan') {
          if (draft.buttons.length < 6) {
            draft.buttons.push({ text: '📢 Official Channel', url: 'https://t.me/DonkeyBetofficial', type: 'url' });
          }
          await upsertStudioMessage(chatId, msgId, draft);
          return;
        }
        if (data === 'bc_btn_clear') {
          draft.buttons = [];
          await upsertStudioMessage(chatId, msgId, draft);
          return;
        }
        if (data === 'bc_set_buttons') {
          draft.step = 'await_buttons';
          await tgApi('sendMessage', {
            chat_id: chatId,
            text: '🔘 <b>Send inline buttons (1 per line):</b>\n<code>Label | https://... | url</code>\n<code>Play Aviator | https://donkey-bet.app.aletcloud.com/ | webapp</code>\n<code>Promo Code | DONKEY50 | copy</code>',
            parse_mode: 'HTML'
          });
          return;
        }
        if (data === 'bc_sched_now') {
          draft.scheduleAt = '';
          draft.repeatRule = 'none';
          await upsertStudioMessage(chatId, msgId, draft);
          return;
        }
        if (data === 'bc_sched_15m') {
          draft.scheduleAt = new Date(Date.now() + 15 * 60e3).toISOString();
          draft.repeatRule = 'none';
          await upsertStudioMessage(chatId, msgId, draft);
          return;
        }
        if (data === 'bc_sched_1h') {
          draft.scheduleAt = new Date(Date.now() + 3600e3).toISOString();
          draft.repeatRule = 'none';
          await upsertStudioMessage(chatId, msgId, draft);
          return;
        }
        if (data === 'bc_sched_daily') {
          const parsed = parseScheduleExpression('daily 10:00');
          draft.scheduleAt = parsed.scheduleAt;
          draft.repeatRule = 'daily';
          await upsertStudioMessage(chatId, msgId, draft);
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
          await upsertStudioMessage(chatId, msgId, draft);
          return;
        }
        if (data === 'bc_tog_spoiler') {
          draft.hasSpoiler = !draft.hasSpoiler;
          await upsertStudioMessage(chatId, msgId, draft);
          return;
        }
        if (data === 'bc_tog_protect') {
          draft.protectContent = !draft.protectContent;
          await upsertStudioMessage(chatId, msgId, draft);
          return;
        }
        if (data === 'bc_tog_silent') {
          draft.disableNotification = !draft.disableNotification;
          await upsertStudioMessage(chatId, msgId, draft);
          return;
        }
        if (data === 'bc_tog_captop') {
          draft.showCaptionAboveMedia = !draft.showCaptionAboveMedia;
          await upsertStudioMessage(chatId, msgId, draft);
          return;
        }
        if (data === 'bc_tog_html') {
          draft.parseMode = draft.parseMode === 'HTML' ? '' : 'HTML';
          await upsertStudioMessage(chatId, msgId, draft);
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
        if (data === 'bc_preview') {
          if (!broadcastService) return;
          try {
            await broadcastService.sendTestPreview(draftToBroadcastInput(draft), [chatId]);
          } catch (e) {
            await tgApi('sendMessage', { chat_id: chatId, text: `⚠️ Preview failed: ${e.message}` });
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
                  const done = p.sent + p.failed;
                  const textP = done >= p.total
                    ? `✅ Broadcast <b>${escapeHtml(p.jobId)}</b> Complete!\nSent: <b>${p.sent}</b> / ${p.total} · Failed: ${p.failed} · Speed: <b>${p.ratePerSec} msg/s</b>${p.lastError ? `\nLast error: ${escapeHtml(p.lastError)}` : ''}`
                    : `🚀 Sending <b>${escapeHtml(p.jobId)}</b>…\nProgress: <b>${done}/${p.total}</b> (${p.sent} ok, ${p.failed} err)\nSpeed: <b>${p.ratePerSec} msg/s</b> · ETA: ${p.etaSec}s`;
                  await tgApi('editMessageText', {
                    chat_id: chatId,
                    message_id: statusMsgId,
                    text: textP,
                    parse_mode: 'HTML'
                  });
                }
              }
            );
            if (res.scheduled) {
              await tgApi('sendMessage', { chat_id: chatId, text: `⏰ ${res.message}` });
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
        { command: 'broadcast', description: 'Broadcast studio (authorized broadcasters)' },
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
    parseScheduleExpression
  };
}

module.exports = {
  buildStartMessage,
  normalizeBotCommand,
  escapeMd,
  parseButtonLines,
  parseScheduleExpression,
  registerTelegramBot
};
