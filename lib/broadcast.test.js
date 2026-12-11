'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const {
  parseBroadcasterIds,
  buildReplyMarkup,
  registerBroadcastRoutes,
  PREMIUM_EFFECTS
} = require('./broadcast');
const {
  registerTelegramBot,
  parseButtonLines,
  parseScheduleExpression
} = require('./telegram-bot');

function createInMemoryPool(usersRows = []) {
  const settings = new Map();
  return {
    settings,
    async query(sql, params = []) {
      if (/SELECT value FROM system_settings WHERE key=\$1/i.test(sql)) {
        const val = settings.get(params[0]);
        return { rows: val === undefined ? [] : [{ value: val }] };
      }
      if (/INSERT INTO system_settings/i.test(sql)) {
        settings.set(params[0], params[1]);
        return { rows: [] };
      }
      if (/FROM users/i.test(sql)) {
        let list = usersRows.filter(u => String(u.status || 'active').toLowerCase() === 'active');
        if (/COALESCE\(total_deposited,0\)>0/i.test(sql)) {
          list = list.filter(u => Number(u.total_deposited || 0) > 0 || String(u.first_deposit_completed || '').toUpperCase() === 'YES');
        } else if (/COALESCE\(total_deposited,0\)<=0/i.test(sql)) {
          list = list.filter(u => Number(u.total_deposited || 0) <= 0 && String(u.first_deposit_completed || 'NO').toUpperCase() !== 'YES');
        }
        if (/COUNT\(\*\)/i.test(sql)) {
          return { rows: [{ total: list.length }] };
        }
        return { rows: list };
      }
      return { rows: [] };
    }
  };
}

test('parseBroadcasterIds parses multiple IDs across env keys and deduplicates cleanly', () => {
  const ids = parseBroadcasterIds({
    BROADCASTER_ID: '111222333, 444555666',
    BRODCASTER_ID: '444555666 777888999;notanid',
    ADMIN_CHAT_ID: '999000111'
  });
  assert.deepEqual(ids, ['111222333', '444555666', '777888999', '999000111']);
});

test('buildReplyMarkup supports multi-buttons with url, webapp, and copy_text types', () => {
  const kb = buildReplyMarkup([
    { text: 'Play Now', url: 'https://t.me/Donkeybetbot/ethiopia', type: 'webapp' },
    { text: 'Channel', url: 'https://t.me/DonkeyBetofficial', type: 'url' },
    { text: 'Copy Code', copyText: 'DONKEY50', type: 'copy' }
  ]);
  assert.ok(kb && Array.isArray(kb.inline_keyboard));
  assert.equal(kb.inline_keyboard.length, 2); // 2 in row 1, 1 in row 2
  assert.deepEqual(kb.inline_keyboard[0][0], { text: 'Play Now', web_app: { url: 'https://t.me/Donkeybetbot/ethiopia' } });
  assert.deepEqual(kb.inline_keyboard[0][1], { text: 'Channel', url: 'https://t.me/DonkeyBetofficial' });
  assert.deepEqual(kb.inline_keyboard[1][0], { text: 'Copy Code', copy_text: { text: 'DONKEY50' } });
});

test('Broadcast engine sends fast in parallel with Telegram Premium options, 429 retry, audience filters, and recurring schedule', async () => {
  const origFetch = global.fetch;
  const sentCalls = [];
  let rateLimitedOnce = false;

  global.fetch = async (url, init = {}) => {
    const endpoint = String(url).split('/').pop();
    const payload = init.body && typeof init.body === 'string' ? JSON.parse(init.body) : {};
    sentCalls.push({ endpoint, payload });

    if (payload.chat_id === '100002' && !rateLimitedOnce) {
      rateLimitedOnce = true;
      return {
        status: 429,
        ok: false,
        text: async () => JSON.stringify({ ok: false, error_code: 429, description: 'Too Many Requests', parameters: { retry_after: 0.05 } })
      };
    }
    return {
      status: 200,
      ok: true,
      text: async () => JSON.stringify({ ok: true, result: { message_id: 901 } })
    };
  };

  try {
    const users = [
      { user_id: '100001', total_deposited: 200, first_deposit_completed: 'YES', status: 'active' },
      { user_id: '100002', total_deposited: 500, first_deposit_completed: 'YES', status: 'active' },
      { user_id: '100003', total_deposited: 0, first_deposit_completed: 'NO', status: 'active' }
    ];
    const pool = createInMemoryPool(users);
    const app = express();
    const svc = registerBroadcastRoutes(app, {
      pool,
      env: { BOT_TOKEN: 'test-token', BROADCASTER_ID: '555111222,666333444' },
      admin: (_q, _r, n) => n(),
      h: fn => (q, r, n) => Promise.resolve(fn(q, r, n)).catch(n),
      Biz: class Biz extends Error {},
      alog: () => {}
    });

    assert.equal(svc.isBroadcaster('555111222'), true);
    assert.equal(svc.isBroadcaster('666333444'), true);
    assert.equal(svc.isBroadcaster('100001'), false);

    // 1. Test preview to both configured broadcasters with Premium options + imageUrl
    const previewRes = await svc.sendTestPreview({
      text: '<tg-emoji emoji-id="5368324170671202286">🔥</tg-emoji> <b>VIP Promo</b>',
      parseMode: 'HTML',
      imageUrl: 'https://donkey-bet.app.aletcloud.com/banner.jpg',
      messageEffectId: PREMIUM_EFFECTS.fire.id,
      showCaptionAboveMedia: true,
      hasSpoiler: true,
      protectContent: true,
      disableNotification: true,
      buttons: [{ text: 'Open App', url: 'https://t.me/Donkeybetbot/ethiopia', type: 'webapp' }]
    });
    assert.equal(previewRes.sent, 2);
    assert.equal(previewRes.total, 2);

    const previewCall = sentCalls.find(c => c.payload.chat_id === '555111222');
    assert.equal(previewCall.endpoint, 'sendPhoto');
    assert.equal(previewCall.payload.parse_mode, 'HTML');
    assert.equal(previewCall.payload.message_effect_id, PREMIUM_EFFECTS.fire.id);
    assert.equal(previewCall.payload.show_caption_above_media, true);
    assert.equal(previewCall.payload.has_spoiler, true);
    assert.equal(previewCall.payload.protect_content, true);
    assert.equal(previewCall.payload.disable_notification, true);
    assert.equal(previewCall.payload.reply_markup.inline_keyboard[0][0].web_app.url, 'https://t.me/Donkeybetbot/ethiopia');

    // 2. Filtered depositors broadcast with custom entities + 429 retry + daily repeat scheduling
    sentCalls.length = 0;
    const resDep = await svc.createAndQueueBroadcast({
      targetMode: 'depositors',
      text: 'Depositor Cashback Ready!',
      entities: [{ type: 'custom_emoji', offset: 0, length: 9, custom_emoji_id: '5368324170671202286' }],
      repeatRule: 'daily',
      buttons: [{ text: 'Claim', url: 'https://donkey-bet.app.aletcloud.com/', type: 'url' }]
    }, 'Broadcaster555', { awaitCompletion: true, concurrency: 10, dispatchIntervalMs: 0 });

    assert.equal(resDep.summary.targetCount, 2);
    assert.equal(resDep.summary.sent, 2);
    assert.equal(resDep.summary.failed, 0);
    // 100003 (non-depositor) must NOT receive depositor broadcast
    assert.equal(sentCalls.some(c => c.payload.chat_id === '100003'), false);
    assert.equal(sentCalls.filter(c => c.payload.chat_id === '100002').length, 2); // retried after 429
    assert.equal(sentCalls[0].payload.entities[0].type, 'custom_emoji');

    // Daily recurring next job automatically queued!
    const ov = await svc.listOverview();
    assert.equal(ov.scheduled.length, 1);
    assert.equal(ov.scheduled[0].repeatRule, 'daily');
    assert.equal(ov.scheduled[0].status, 'SCHEDULED');
  } finally {
    global.fetch = origFetch;
  }
});

test('Broadcast engine supports Pause, Resume, Stop, audio/sticker media, and {first_name} personalization', async () => {
  const origFetch = global.fetch;
  const sentCalls = [];
  let releaseSecondBatch;
  let countCalls = 0;

  global.fetch = async (url, init = {}) => {
    const endpoint = String(url).split('/').pop();
    const payload = init.body && typeof init.body === 'string' ? JSON.parse(init.body) : {};
    sentCalls.push({ endpoint, payload });
    countCalls++;
    if (endpoint === 'sendMessage' && countCalls === 1) {
      await new Promise(r => setTimeout(r, 30));
    }
    if (releaseSecondBatch && countCalls === 3) {
      await new Promise(r => { releaseSecondBatch = r; });
    }
    return {
      status: 200,
      ok: true,
      text: async () => JSON.stringify({ ok: true, result: { message_id: 950 + countCalls } })
    };
  };

  try {
    const users = Array.from({ length: 10 }, (_, i) => ({
      user_id: String(200001 + i),
      full_name: `Abebe${i} Kebede`,
      telegram_username: `abebe${i}`,
      total_deposited: 100,
      status: 'active'
    }));
    const pool = createInMemoryPool(users);
    const app = express();
    const svc = registerBroadcastRoutes(app, {
      pool,
      env: { BOT_TOKEN: 'test-token', BROADCASTER_ID: '555111222' },
      admin: (_q, _r, n) => n(),
      h: fn => (q, r, n) => Promise.resolve(fn(q, r, n)).catch(n),
      Biz: class Biz extends Error {},
      alog: () => {}
    });

    // 1. Test {first_name} HTML-safe personalization + sticker (no caption!) + audio
    await svc.sendTestPreview({
      text: 'Hi <b>{first_name}</b>!',
      parseMode: 'HTML',
      mediaType: 'audio',
      mediaFileId: 'AUDIO_FILE_123'
    }, ['555111222']);
    assert.equal(sentCalls.at(-1).endpoint, 'sendAudio');
    assert.equal(sentCalls.at(-1).payload.audio, 'AUDIO_FILE_123');
    assert.match(sentCalls.at(-1).payload.caption, /Hi <b>Broadcaster<\/b>!/);

    sentCalls.length = 0;
    await svc.sendTestPreview({
      mediaType: 'sticker',
      mediaFileId: 'STICKER_FILE_99'
    }, ['555111222']);
    assert.equal(sentCalls.at(-1).endpoint, 'sendSticker');
    assert.equal(sentCalls.at(-1).payload.sticker, 'STICKER_FILE_99');
    assert.equal(sentCalls.at(-1).payload.caption, undefined);

    // 2. Test Pause -> Resume -> Stop mid-broadcast with daily repeat NOT re-queued on stop
    sentCalls.length = 0;
    const progressEvents = [];
    const jobPromise = svc.createAndQueueBroadcast({
      targetMode: 'all',
      text: 'Hello {first_name}',
      repeatRule: 'daily'
    }, 'Admin', {
      awaitCompletion: true,
      concurrency: 1,
      dispatchIntervalMs: 35,
      onProgress: p => progressEvents.push({ status: p.status, sent: p.sent })
    });

    // Wait briefly so at least 1 message dispatches, then pause -> resume -> stop
    await new Promise(r => setTimeout(r, 70));
    const paused = svc.pauseJob();
    assert.equal(paused.status, 'PAUSED');
    assert.equal(paused.paused, true);
    const sentWhilePaused = sentCalls.length;
    await new Promise(r => setTimeout(r, 140));
    assert.equal(sentCalls.length, sentWhilePaused); // strictly paused, zero sends during pause

    const resumed = svc.resumeJob();
    assert.equal(resumed.status, 'SENDING');
    await new Promise(r => setTimeout(r, 50));
    svc.stopJob();

    const finalRes = await jobPromise;
    assert.equal(finalRes.summary.status, 'STOPPED');
    assert.ok(finalRes.summary.sent >= 1 && finalRes.summary.sent < 10);
    assert.match(sentCalls[0].payload.text, /Hello Abebe/);

    // Recurring daily schedule must NOT be queued when operator stopped the broadcast!
    const ov = await svc.listOverview();
    assert.equal(ov.scheduled.length, 0);
    assert.equal(ov.history[0].status, 'STOPPED');
  } finally {
    global.fetch = origFetch;
  }
});

test('Donkey Bot ControllerBot-style /broadcast studio, + row buttons, Reply Keyboard, and live Pause/Stop callbacks', async () => {
  const origFetch = global.fetch;
  const tgCalls = [];
  let msgSeq = 100;
  global.fetch = async (url, init = {}) => {
    const method = String(url).split('/').pop();
    const body = init.body ? JSON.parse(init.body) : {};
    tgCalls.push({ method, body });
    const mid = ++msgSeq;
    return {
      ok: true,
      status: 200,
      json: async () => ({ ok: true, result: { message_id: mid } }),
      text: async () => JSON.stringify({ ok: true, result: { message_id: mid } })
    };
  };

  try {
    // Parser unit tests supporting both pipe and "Label - URL" formats
    const parsedDash = parseButtonLines(
      'Play Now - https://t.me/Donkeybetbot/ethiopia | Channel - https://t.me/DonkeyBetofficial\nCopy | BONUS100 | copy',
      'https://donkey-bet.app.aletcloud.com/'
    );
    assert.equal(parsedDash.length, 3);
    assert.equal(parsedDash[0].url, 'https://t.me/Donkeybetbot/ethiopia');
    assert.equal(parsedDash[1].url, 'https://t.me/DonkeyBetofficial');
    assert.equal(parsedDash[2].copyText, 'BONUS100');

    const schedRel = parseScheduleExpression('15m');
    assert.ok(schedRel && schedRel.scheduleAt);
    assert.equal(schedRel.repeatRule, 'none');

    const schedDaily = parseScheduleExpression('daily 10:00');
    assert.ok(schedDaily && schedDaily.scheduleAt);
    assert.equal(schedDaily.repeatRule, 'daily');

    const app = express();
    const pool = createInMemoryPool([{ user_id: '100001', full_name: 'Dawit', total_deposited: 0, status: 'active' }]);
    const env = { BOT_TOKEN: 'test-token', BROADCASTER_ID: '888111,888222' };
    const broadcastService = registerBroadcastRoutes(app, {
      pool,
      env,
      admin: (_q, _r, n) => n(),
      h: fn => (q, r, n) => Promise.resolve(fn(q, r, n)).catch(n),
      Biz: class Biz extends Error {},
      alog: () => {}
    });
    const bot = registerTelegramBot(app, {
      pool,
      env,
      config: { REFERRAL_BONUS: 30, MIN_DEP: 100, MIN_WTH: 100, MAX_WTH: 50000 },
      broadcastService
    });

    // Unauthorized user gets rejected
    await bot.handleUpdate({
      message: { chat: { id: 999999, type: 'private' }, from: { id: 999999 }, text: '/broadcast' }
    }, 'https://donkey-bet.app.aletcloud.com/');
    assert.match(tgCalls.at(-1).body.text, /Unauthorized/i);

    // 1. Authorized broadcaster sends /broadcast -> asks for any post content with Reply Keyboard
    tgCalls.length = 0;
    await bot.handleUpdate({
      message: { chat: { id: 888222, type: 'private' }, from: { id: 888222 }, text: '/broadcast' }
    }, 'https://donkey-bet.app.aletcloud.com/');
    assert.match(tgCalls.at(-1).body.text, /Send your post's content it can be anything/i);
    assert.ok(Array.isArray(tgCalls.at(-1).body.reply_markup.keyboard));

    // 2. Broadcaster sends a photo with caption -> gets exact preview with '+' inline button & Reply Keyboard guide
    tgCalls.length = 0;
    await bot.handleUpdate({
      message: {
        chat: { id: 888222, type: 'private' },
        from: { id: 888222 },
        photo: [{ file_id: 'PHOTO_999' }],
        caption: 'Hi users !!✨'
      }
    }, 'https://donkey-bet.app.aletcloud.com/');
    const previewCall = tgCalls.find(c => c.method === 'sendPhoto');
    assert.ok(previewCall);
    assert.equal(previewCall.body.photo, 'PHOTO_999');
    assert.equal(previewCall.body.reply_markup.inline_keyboard[0][0].callback_data, 'bc_row_add_0');
    const guideCall = tgCalls.find(c => c.method === 'sendMessage');
    assert.match(guideCall.body.text, /This is a preview of how your message would look like/);
    assert.equal(guideCall.body.reply_markup.keyboard[0][0].text, '👁 Preview');

    // 3. Broadcaster taps '+' on row 0 -> sends "Play - https://... | Channel - https://..."
    const previewMsgId = msgSeq - 1;
    await bot.handleUpdate({
      callback_query: {
        id: 'cb_add',
        from: { id: 888222 },
        data: 'bc_row_add_0',
        message: { chat: { id: 888222, type: 'private' }, message_id: previewMsgId }
      }
    }, 'https://donkey-bet.app.aletcloud.com/');
    tgCalls.length = 0;
    await bot.handleUpdate({
      message: {
        chat: { id: 888222, type: 'private' },
        from: { id: 888222 },
        text: 'Play Now - https://t.me/Donkeybetbot/ethiopia | Channel - https://t.me/DonkeyBetofficial'
      }
    }, 'https://donkey-bet.app.aletcloud.com/');
    const editMarkupCall = tgCalls.find(c => c.method === 'editMessageReplyMarkup');
    assert.ok(editMarkupCall);
    assert.equal(editMarkupCall.body.reply_markup.inline_keyboard[0][0].text, 'Play Now');
    assert.equal(editMarkupCall.body.reply_markup.inline_keyboard[0][1].text, 'Channel');
    assert.equal(editMarkupCall.body.reply_markup.inline_keyboard[0][2].callback_data, 'bc_row_add_0');
    assert.equal(editMarkupCall.body.reply_markup.inline_keyboard[1][0].callback_data, 'bc_row_new');

    // 4. Tapping an existing button deletes it
    tgCalls.length = 0;
    await bot.handleUpdate({
      callback_query: {
        id: 'cb_del',
        from: { id: 888222 },
        data: 'bc_btn_del_0_1',
        message: { chat: { id: 888222, type: 'private' }, message_id: previewMsgId }
      }
    }, 'https://donkey-bet.app.aletcloud.com/');
    const afterDelMarkup = tgCalls.find(c => c.method === 'editMessageReplyMarkup');
    assert.equal(afterDelMarkup.body.reply_markup.inline_keyboard[0].length, 2); // Play Now + '➕'

    // 5. Tapping '👁 Preview' sends clean photo WITHOUT '+' builder buttons
    tgCalls.length = 0;
    await bot.handleUpdate({
      message: { chat: { id: 888222, type: 'private' }, from: { id: 888222 }, text: '👁 Preview' }
    }, 'https://donkey-bet.app.aletcloud.com/');
    const cleanPrev = tgCalls.find(c => c.method === 'sendPhoto');
    assert.ok(cleanPrev);
    assert.equal(cleanPrev.body.reply_markup.inline_keyboard.length, 1);
    assert.equal(cleanPrev.body.reply_markup.inline_keyboard[0][0].url, 'https://t.me/Donkeybetbot/ethiopia');

    // 6. Tapping '⚙️ Options' and cycling Premium Effect -> Fire
    tgCalls.length = 0;
    await bot.handleUpdate({
      message: { chat: { id: 888222, type: 'private' }, from: { id: 888222 }, text: '⚙️ Options' }
    }, 'https://donkey-bet.app.aletcloud.com/');
    const optMsg = tgCalls.find(c => c.method === 'sendMessage');
    assert.match(optMsg.body.text, /Broadcast Post Options/);

    await bot.handleUpdate({
      callback_query: {
        id: 'cb_eff',
        from: { id: 888222 },
        data: 'bc_cycle_eff',
        message: { chat: { id: 888222, type: 'private' }, message_id: msgSeq }
      }
    }, 'https://donkey-bet.app.aletcloud.com/');
    const editEff = tgCalls.find(c => c.method === 'editMessageText');
    assert.match(editEff.body.text, /Fire/);

    // 7. Tapping '❌ Cancel' clears draft and removes Reply Keyboard
    tgCalls.length = 0;
    await bot.handleUpdate({
      message: { chat: { id: 888222, type: 'private' }, from: { id: 888222 }, text: '❌ Cancel' }
    }, 'https://donkey-bet.app.aletcloud.com/');
    const cancelMsg = tgCalls.find(c => c.method === 'sendMessage' && c.body.reply_markup?.remove_keyboard);
    assert.ok(cancelMsg);
  } finally {
    global.fetch = origFetch;
  }
});

