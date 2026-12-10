'use strict';

const crypto = require('crypto');

const SETTINGS_JOBS_KEY = 'hb_broadcast_jobs';
const SETTINGS_HIST_KEY = 'hb_broadcast_history';
const MAX_HISTORY = 30;
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const MAX_BUTTONS = 6;

const PREMIUM_EFFECTS = {
  none: { id: '', label: 'None' },
  fire: { id: '5104841245755180586', label: 'Fire 🔥' },
  thumbs: { id: '5107584321108051014', label: 'Like 👍' },
  heart: { id: '5159385139981059251', label: 'Heart ❤️' },
  party: { id: '5046509860389126442', label: 'Party 🎉' },
  star: { id: '5104858069142078462', label: 'Star ⭐' }
};

function isSafeHttpUrl(raw) {
  const s = String(raw || '').trim();
  if (!s) return false;
  try {
    const u = new URL(s);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch (_) {
    return false;
  }
}

function parseBroadcasterIds(env = process.env) {
  const sources = [
    env?.BROADCASTER_ID,
    env?.BROADCASTER_IDS,
    env?.BRODCASTER_ID,
    env?.BRODCASTER_IDS,
    env?.ADMIN_CHAT_ID
  ];
  const out = [];
  const seen = new Set();
  for (const raw of sources) {
    if (!raw) continue;
    for (const part of String(raw).split(/[\s,;|]+/)) {
      const id = part.trim();
      if (/^\d{4,20}$/.test(id) && !seen.has(id)) {
        seen.add(id);
        out.push(id);
      }
    }
  }
  return out;
}

function parseImageDataUrl(raw) {
  const s = String(raw || '').trim();
  const m = s.match(/^data:image\/(png|jpe?g|webp|gif);base64,([\s\S]+)$/i);
  if (!m) return null;
  const cleanB64 = m[2].replace(/\s+/g, '');
  if (!/^[A-Za-z0-9+/=]+$/.test(cleanB64)) return null;
  const ext = m[1].toLowerCase() === 'jpeg' ? 'jpg' : m[1].toLowerCase();
  const mime = ext === 'jpg' ? 'image/jpeg' : `image/${ext}`;
  const buf = Buffer.from(cleanB64, 'base64');
  if (!buf.length || buf.length > MAX_IMAGE_BYTES) return null;
  return { buf, mime, filename: `broadcast.${ext}` };
}

function toTelegramButton(b) {
  if (!b || typeof b !== 'object') return null;
  const label = String(b.text || b.label || '').trim().slice(0, 64);
  if (!label) return null;
  if (b.web_app && typeof b.web_app === 'object' && isSafeHttpUrl(b.web_app.url)) {
    return { text: label, web_app: { url: String(b.web_app.url).trim() } };
  }
  if (b.copy_text && typeof b.copy_text === 'object' && String(b.copy_text.text || '').trim()) {
    return { text: label, copy_text: { text: String(b.copy_text.text).trim().slice(0, 256) } };
  }
  const type = String(b.type || 'url').toLowerCase();
  if (type === 'copy' || type === 'copy_text') {
    const copyVal = String(b.copyText || b.copy_text || b.url || b.value || '').trim().slice(0, 256);
    if (!copyVal) return null;
    return { text: label, copy_text: { text: copyVal } };
  }
  const url = String(b.url || b.value || '').trim();
  if (!isSafeHttpUrl(url)) return null;
  if (type === 'webapp' || type === 'web_app') {
    return { text: label, web_app: { url } };
  }
  return { text: label, url };
}

function normalizeButtonsInput(buttons, fallbackText, fallbackUrl, fallbackType) {
  const list = [];
  if (Array.isArray(buttons)) {
    for (const item of buttons) {
      if (Array.isArray(item)) {
        const row = [];
        for (const cell of item) {
          const tb = toTelegramButton(cell);
          if (tb) {
            row.push(tb);
            if (row.length >= 4) break;
          }
        }
        if (row.length) list.push(row);
      } else {
        const tb = toTelegramButton(item);
        if (tb) list.push({ btn: tb, row: Number.isInteger(item?.row) ? item.row : null });
      }
      if (list.length >= MAX_BUTTONS) break;
    }
  }
  if (!list.length && fallbackText && (fallbackUrl || fallbackType === 'copy')) {
    const tb = toTelegramButton({ text: fallbackText, url: fallbackUrl, type: fallbackType });
    if (tb) return [[tb]];
  }
  if (!list.length) return [];
  if (Array.isArray(list[0])) return list.slice(0, MAX_BUTTONS);

  // Group flat button objects: explicit row index if provided, otherwise max 2 per row
  const rows = [];
  let curRow = [];
  let curExplicit = null;
  for (const entry of list.slice(0, MAX_BUTTONS)) {
    if (entry.row !== null) {
      if (curExplicit !== entry.row && curRow.length) {
        rows.push(curRow);
        curRow = [];
      }
      curExplicit = entry.row;
      curRow.push(entry.btn);
      if (curRow.length >= 3) { rows.push(curRow); curRow = []; }
    } else {
      if (curExplicit !== null && curRow.length) {
        rows.push(curRow);
        curRow = [];
      }
      curExplicit = null;
      curRow.push(entry.btn);
      if (curRow.length >= 2) { rows.push(curRow); curRow = []; }
    }
  }
  if (curRow.length) rows.push(curRow);
  return rows;
}

function buildReplyMarkup(arg1, arg2, arg3, arg4) {
  if (Array.isArray(arg1)) {
    const rows = normalizeButtonsInput(arg1, arg2, arg3, arg4);
    return rows.length ? { inline_keyboard: rows } : undefined;
  }
  const rows = normalizeButtonsInput(null, arg1, arg2, arg3);
  return rows.length ? { inline_keyboard: rows } : undefined;
}

function sanitizeEntities(raw) {
  if (!Array.isArray(raw)) return undefined;
  const clean = [];
  for (const e of raw.slice(0, 100)) {
    if (!e || typeof e !== 'object' || !e.type) continue;
    const offset = Number(e.offset);
    const length = Number(e.length);
    if (!Number.isInteger(offset) || offset < 0 || !Number.isInteger(length) || length <= 0) continue;
    const item = { type: String(e.type).slice(0, 40), offset, length };
    if (e.custom_emoji_id) item.custom_emoji_id = String(e.custom_emoji_id).slice(0, 64);
    if (e.url && isSafeHttpUrl(e.url)) item.url = String(e.url).slice(0, 1000);
    if (e.language) item.language = String(e.language).slice(0, 40);
    clean.push(item);
  }
  return clean.length ? clean : undefined;
}

function resolveEffectId(raw) {
  const s = String(raw || '').trim();
  if (!s || s === 'none') return '';
  if (PREMIUM_EFFECTS[s]) return PREMIUM_EFFECTS[s].id;
  if (/^\d{6,32}$/.test(s)) return s;
  return '';
}

function computeNextScheduleIso(currentIso, repeatRule) {
  const baseMs = currentIso ? new Date(currentIso).getTime() : Date.now();
  const safeBase = Number.isFinite(baseMs) ? Math.max(baseMs, Date.now() - 60000) : Date.now();
  if (repeatRule === 'daily') return new Date(safeBase + 24 * 60 * 60 * 1000).toISOString();
  if (repeatRule === 'weekly') return new Date(safeBase + 7 * 24 * 60 * 60 * 1000).toISOString();
  return null;
}

function registerBroadcastRoutes(app, { pool, env, admin, h, Biz, alog }) {
  const botToken = () => String(env?.BOT_TOKEN || '').trim();
  const getBroadcasterIds = () => parseBroadcasterIds(env);
  const isBroadcaster = uid => getBroadcasterIds().includes(String(uid || '').trim());

  let runningJobId = null;
  let runningProgress = null;

  async function readSettingJson(key, fallback) {
    try {
      const r = await pool.query(`SELECT value FROM system_settings WHERE key=$1`, [key]);
      if (!r.rows.length || !r.rows[0].value) return fallback;
      const parsed = JSON.parse(r.rows[0].value);
      return Array.isArray(parsed) ? parsed : fallback;
    } catch (_) {
      return fallback;
    }
  }

  async function writeSettingJson(key, val) {
    const json = JSON.stringify(val);
    await pool.query(
      `INSERT INTO system_settings (key,value) VALUES ($1,$2) ON CONFLICT (key) DO UPDATE SET value=$2`,
      [key, json]
    );
  }

  async function postTelegramOnce(token, endpoint, fetchInit) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 18000);
    try {
      const res = await fetch(`https://api.telegram.org/bot${token}/${endpoint}`, { ...fetchInit, signal: ctl.signal });
      const rawText = await res.text().catch(() => '');
      let data = null;
      try { data = rawText ? JSON.parse(rawText) : null; } catch (_) {}
      return { res, data, rawText };
    } finally {
      clearTimeout(timer);
    }
  }

  async function sendOneTelegramMessage(chatId, job, retryDepth = 0, stripOpts = {}) {
    const token = botToken();
    if (!token || typeof fetch !== 'function') {
      return { ok: false, error: 'BOT_TOKEN not configured' };
    }
    const replyMarkup = buildReplyMarkup(job.buttons, job.buttonText, job.buttonUrl, job.buttonType);
    const hasUpload = Boolean(job.imageDataUrl);
    const mediaFileId = String(job.mediaFileId || '').trim();
    const mediaType = ['photo', 'video', 'animation'].includes(job.mediaType) ? job.mediaType : (mediaFileId ? 'photo' : '');
    const hasUrlImg = !hasUpload && !mediaFileId && isSafeHttpUrl(job.imageUrl);
    const parsedUpload = hasUpload ? parseImageDataUrl(job.imageDataUrl) : null;
    if (hasUpload && !parsedUpload) return { ok: false, error: 'Invalid uploaded image' };

    const entities = sanitizeEntities(job.entities);
    const parseMode = !entities && ['HTML', 'MarkdownV2'].includes(job.parseMode) && !stripOpts.noParseMode
      ? job.parseMode
      : '';
    const effectId = !stripOpts.noEffect ? resolveEffectId(job.messageEffectId) : '';

    try {
      let out;
      if (hasUpload) {
        const form = new FormData();
        form.append('chat_id', String(chatId));
        form.append('photo', new Blob([parsedUpload.buf], { type: parsedUpload.mime }), parsedUpload.filename);
        if (job.text) form.append('caption', String(job.text).slice(0, 1024));
        if (parseMode) form.append('parse_mode', parseMode);
        if (entities) form.append('caption_entities', JSON.stringify(entities));
        if (job.hasSpoiler) form.append('has_spoiler', 'true');
        if (job.showCaptionAboveMedia) form.append('show_caption_above_media', 'true');
        if (job.protectContent) form.append('protect_content', 'true');
        if (job.disableNotification) form.append('disable_notification', 'true');
        if (effectId) form.append('message_effect_id', effectId);
        if (replyMarkup) form.append('reply_markup', JSON.stringify(replyMarkup));
        out = await postTelegramOnce(token, 'sendPhoto', { method: 'POST', body: form });
      } else if (mediaFileId || hasUrlImg) {
        const endpoint = mediaType === 'video' ? 'sendVideo' : (mediaType === 'animation' ? 'sendAnimation' : 'sendPhoto');
        const mediaField = mediaType === 'video' ? 'video' : (mediaType === 'animation' ? 'animation' : 'photo');
        const body = {
          chat_id: String(chatId),
          [mediaField]: mediaFileId || String(job.imageUrl).trim()
        };
        if (job.text) body.caption = String(job.text).slice(0, 1024);
        if (parseMode) body.parse_mode = parseMode;
        if (entities) body.caption_entities = entities;
        if (job.hasSpoiler) body.has_spoiler = true;
        if (job.showCaptionAboveMedia) body.show_caption_above_media = true;
        if (job.protectContent) body.protect_content = true;
        if (job.disableNotification) body.disable_notification = true;
        if (effectId) body.message_effect_id = effectId;
        if (replyMarkup) body.reply_markup = replyMarkup;
        out = await postTelegramOnce(token, endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        });
      } else {
        const body = {
          chat_id: String(chatId),
          text: String(job.text || '').slice(0, 4096)
        };
        if (parseMode) body.parse_mode = parseMode;
        if (entities) body.entities = entities;
        if (job.disableWebPagePreview) body.link_preview_options = { is_disabled: true };
        if (job.protectContent) body.protect_content = true;
        if (job.disableNotification) body.disable_notification = true;
        if (effectId) body.message_effect_id = effectId;
        if (replyMarkup) body.reply_markup = replyMarkup;
        out = await postTelegramOnce(token, 'sendMessage', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        });
      }

      const { res, data, rawText } = out;
      if (data && data.ok) return { ok: true };

      const desc = String(data?.description || rawText || '');
      if (res.status === 429 && retryDepth < 2) {
        const waitSec = Number(data?.parameters?.retry_after || 1);
        const waitMs = Math.min(15000, Math.max(400, waitSec * 1000 + 100));
        return { ok: false, rateLimited: true, retryAfterMs: waitMs, error: desc || '429 Too Many Requests' };
      }

      if (res.status === 400 && retryDepth === 0) {
        const lowDesc = desc.toLowerCase();
        if (effectId && (lowDesc.includes('effect') || lowDesc.includes('message_effect_id'))) {
          return sendOneTelegramMessage(chatId, job, retryDepth + 1, { ...stripOpts, noEffect: true });
        }
        if (parseMode && (lowDesc.includes('parse entities') || lowDesc.includes("can't find end"))) {
          return sendOneTelegramMessage(chatId, job, retryDepth + 1, { ...stripOpts, noParseMode: true });
        }
      }

      return {
        ok: false,
        rateLimited: res.status === 429,
        error: (data && data.description) || (rawText ? `HTTP ${res.status}: ${rawText.slice(0, 120)}` : `HTTP ${res.status}`)
      };
    } catch (e) {
      return { ok: false, error: e.name === 'AbortError' ? 'Telegram API timeout' : e.message };
    }
  }

  async function resolveRecipients(job) {
    if (job.targetMode === 'selected') {
      return [...new Set((job.userIds || []).map(x => String(x || '').trim()).filter(x => /^\d+$/.test(x)))];
    }
    if (job.targetMode === 'test_broadcasters') {
      return getBroadcasterIds();
    }
    if (job.targetMode === 'depositors') {
      const r = await pool.query(
        `SELECT user_id FROM users WHERE LOWER(COALESCE(status,'active'))='active' AND (COALESCE(total_deposited,0)>0 OR first_deposit_completed='YES') ORDER BY created_at DESC NULLS LAST, user_id DESC`
      );
      return r.rows.map(row => String(row.user_id || '').trim()).filter(id => /^\d+$/.test(id));
    }
    if (job.targetMode === 'non_depositors') {
      const r = await pool.query(
        `SELECT user_id FROM users WHERE LOWER(COALESCE(status,'active'))='active' AND COALESCE(total_deposited,0)<=0 AND COALESCE(first_deposit_completed,'NO')<>'YES' ORDER BY created_at DESC NULLS LAST, user_id DESC`
      );
      return r.rows.map(row => String(row.user_id || '').trim()).filter(id => /^\d+$/.test(id));
    }
    const r = await pool.query(
      `SELECT user_id FROM users WHERE LOWER(COALESCE(status,'active'))='active' ORDER BY created_at DESC NULLS LAST, user_id DESC`
    );
    return r.rows
      .map(row => String(row.user_id || '').trim())
      .filter(id => /^\d+$/.test(id));
  }

  async function executeBroadcastJob(job, opts = {}) {
    if (runningJobId) return null;
    runningJobId = job.id;
    const startMs = Date.now();
    runningProgress = {
      jobId: job.id,
      targetMode: job.targetMode,
      total: 0,
      sent: 0,
      failed: 0,
      ratePerSec: 0,
      etaSec: 0,
      lastError: '',
      startedAt: new Date(startMs).toISOString()
    };
    let summary = null;
    try {
      const recipients = await resolveRecipients(job);
      runningProgress.total = recipients.length;

      let sent = 0;
      let failed = 0;
      let lastError = '';
      let cursor = 0;
      let dispatchIntervalMs = Number.isFinite(opts.dispatchIntervalMs) ? opts.dispatchIntervalMs : 36; // ~27.7 req/sec
      let nextGateAt = Date.now();
      let cooldownUntil = 0;
      let lastProgressEmit = 0;

      const waitGate = async () => {
        if (dispatchIntervalMs <= 0 && Date.now() >= cooldownUntil) return;
        const now = Date.now();
        const slot = Math.max(now, nextGateAt, cooldownUntil);
        nextGateAt = slot + dispatchIntervalMs;
        const waitMs = slot - now;
        if (waitMs > 0) await new Promise(r => setTimeout(r, waitMs));
      };

      const concurrency = Math.min(
        Math.max(1, Number(opts.concurrency || job.concurrency || 25)),
        Math.max(1, recipients.length)
      );

      const updateMetrics = forceEmit => {
        const done = sent + failed;
        const elapsedSec = Math.max(0.2, (Date.now() - startMs) / 1000);
        const ratePerSec = Number((done / elapsedSec).toFixed(1));
        const rem = Math.max(0, recipients.length - done);
        const etaSec = ratePerSec > 0 ? Math.ceil(rem / ratePerSec) : 0;
        if (runningProgress) {
          runningProgress.sent = sent;
          runningProgress.failed = failed;
          runningProgress.ratePerSec = ratePerSec;
          runningProgress.etaSec = etaSec;
          runningProgress.lastError = lastError;
        }
        if (typeof opts.onProgress === 'function' && (forceEmit || Date.now() - lastProgressEmit >= 1400)) {
          lastProgressEmit = Date.now();
          Promise.resolve(opts.onProgress({ ...runningProgress })).catch(() => {});
        }
      };

      const worker = async () => {
        while (true) {
          const idx = cursor++;
          if (idx >= recipients.length) return;
          const uid = recipients[idx];
          await waitGate();
          let out = await sendOneTelegramMessage(uid, job, 0);
          if (!out.ok && out.rateLimited && out.retryAfterMs) {
            cooldownUntil = Math.max(cooldownUntil, Date.now() + out.retryAfterMs);
            dispatchIntervalMs = Math.min(120, Math.max(45, dispatchIntervalMs + 15));
            await new Promise(r => setTimeout(r, out.retryAfterMs));
            out = await sendOneTelegramMessage(uid, job, 1);
          }
          if (out.ok) sent++;
          else {
            failed++;
            if (!lastError && out.error) lastError = out.error;
          }
          updateMetrics(false);
        }
      };

      await Promise.all(Array.from({ length: concurrency }, () => worker()));
      updateMetrics(true);

      const elapsedMs = Math.max(1, Date.now() - startMs);
      const btns = normalizeButtonsInput(job.buttons, job.buttonText, job.buttonUrl, job.buttonType).flat();
      const doneRecord = {
        id: job.id,
        targetMode: job.targetMode,
        targetCount: recipients.length,
        sent,
        failed,
        durationMs: elapsedMs,
        ratePerSec: Number(((sent + failed) / Math.max(0.1, elapsedMs / 1000)).toFixed(1)),
        lastError,
        textPreview: String(job.text || '').slice(0, 140),
        hasImage: Boolean(job.imageUrl || job.imageDataUrl || job.mediaFileId),
        mediaType: job.mediaType || (job.imageUrl || job.imageDataUrl ? 'photo' : ''),
        buttonsCount: btns.length,
        buttonText: btns.map(b => b.text).join(' · ') || job.buttonText || '',
        buttonUrl: job.buttonUrl || '',
        repeatRule: job.repeatRule || 'none',
        parseMode: job.parseMode || (job.entities ? 'TelegramEntities' : 'Plain'),
        effectId: job.messageEffectId || '',
        status: 'COMPLETED',
        actor: job.actor || 'Admin',
        createdAt: job.createdAt,
        completedAt: new Date().toISOString()
      };
      summary = doneRecord;

      const hist = await readSettingJson(SETTINGS_HIST_KEY, []);
      hist.unshift(doneRecord);
      await writeSettingJson(SETTINGS_HIST_KEY, hist.slice(0, MAX_HISTORY));

      const jobs = await readSettingJson(SETTINGS_JOBS_KEY, []);
      let nextJobs = jobs.filter(j => j.id !== job.id);

      if (job.repeatRule === 'daily' || job.repeatRule === 'weekly') {
        const nextIso = computeNextScheduleIso(job.scheduleAt || job.createdAt, job.repeatRule);
        if (nextIso) {
          nextJobs.push({
            ...job,
            id: `BRC-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
            scheduleAt: nextIso,
            status: 'SCHEDULED',
            createdAt: new Date().toISOString()
          });
        }
      }
      await writeSettingJson(SETTINGS_JOBS_KEY, nextJobs.slice(-50));
    } catch (e) {
      console.error('[Broadcast] execute error:', e.message);
      try {
        const jobs = await readSettingJson(SETTINGS_JOBS_KEY, []);
        await writeSettingJson(SETTINGS_JOBS_KEY, jobs.filter(j => j.id !== job.id));
      } catch (_) {}
    } finally {
      runningJobId = null;
      runningProgress = null;
    }
    return summary;
  }

  async function runDueScheduledJobs() {
    if (runningJobId) return null;
    try {
      const jobs = await readSettingJson(SETTINGS_JOBS_KEY, []);
      if (!jobs.length) return null;
      const now = Date.now();
      const due = jobs.find(j => j.status === 'SCHEDULED' && new Date(j.scheduleAt).getTime() <= now);
      if (due) {
        due.status = 'SENDING';
        await writeSettingJson(SETTINGS_JOBS_KEY, jobs);
        return await executeBroadcastJob(due);
      }
    } catch (_) {}
    return null;
  }

  // Check scheduled broadcasts every 5s for responsive delivery
  setInterval(() => {
    runDueScheduledJobs().catch(() => {});
  }, 5000).unref();

  function validateAndBuildJob(input = {}, actor = 'Admin') {
    const allowedModes = new Set(['all', 'selected', 'depositors', 'non_depositors', 'test_broadcasters']);
    const targetMode = allowedModes.has(input.targetMode) ? input.targetMode : 'all';
    const userIds = Array.isArray(input.userIds)
      ? [...new Set(input.userIds.map(x => String(x || '').trim()).filter(x => /^\d+$/.test(x)))].slice(0, 5000)
      : [];
    const text = String(input.text || '').trim().slice(0, 4096);
    const imageUrl = String(input.imageUrl || '').trim().slice(0, 1000);
    const imageDataUrl = String(input.imageDataUrl || '').trim();
    const mediaFileId = String(input.mediaFileId || '').trim().slice(0, 256);
    const mediaType = ['photo', 'video', 'animation'].includes(input.mediaType) ? input.mediaType : (mediaFileId ? 'photo' : '');
    const entities = sanitizeEntities(input.entities);
    const parseMode = !entities && ['HTML', 'MarkdownV2'].includes(input.parseMode) ? input.parseMode : '';
    const messageEffectId = resolveEffectId(input.messageEffectId || input.effect);
    const showCaptionAboveMedia = Boolean(input.showCaptionAboveMedia);
    const hasSpoiler = Boolean(input.hasSpoiler);
    const protectContent = Boolean(input.protectContent);
    const disableNotification = Boolean(input.disableNotification);
    const disableWebPagePreview = Boolean(input.disableWebPagePreview);
    const repeatRule = ['daily', 'weekly'].includes(input.repeatRule) ? input.repeatRule : 'none';

    const buttonText = String(input.buttonText || '').trim().slice(0, 64);
    const buttonUrl = String(input.buttonUrl || '').trim().slice(0, 1000);
    const buttonType = ['webapp', 'copy', 'copy_text'].includes(input.buttonType) ? input.buttonType : 'url';
    const rawButtons = Array.isArray(input.buttons) ? input.buttons : [];
    const normalizedButtonRows = normalizeButtonsInput(rawButtons, buttonText, buttonUrl, buttonType);

    const scheduleRaw = String(input.scheduleAt || '').trim();

    if (targetMode === 'selected' && !userIds.length) {
      throw new Biz('Select at least one user with a valid numeric Telegram ID');
    }
    if (targetMode === 'test_broadcasters' && !getBroadcasterIds().length) {
      throw new Biz('No BROADCASTER_ID or ADMIN_CHAT_ID configured in server environment');
    }
    if (!text && !imageUrl && !imageDataUrl && !mediaFileId) {
      throw new Biz('Provide broadcast text, image, or Telegram media');
    }
    if (imageUrl && !isSafeHttpUrl(imageUrl)) {
      throw new Biz('Image URL must start with http:// or https://');
    }
    if (imageDataUrl && !parseImageDataUrl(imageDataUrl)) {
      throw new Biz('Uploaded image must be PNG/JPG/WEBP/GIF under 4 MB');
    }
    if (!rawButtons.length && ((buttonText && !buttonUrl && buttonType !== 'copy') || (!buttonText && buttonUrl))) {
      throw new Biz('Provide both button label and button URL, or leave both blank');
    }
    if (!rawButtons.length && buttonUrl && buttonType !== 'copy' && buttonType !== 'copy_text' && !isSafeHttpUrl(buttonUrl)) {
      throw new Biz('Button URL must start with http:// or https://');
    }

    let scheduleAt = null;
    if (scheduleRaw) {
      const ts = new Date(scheduleRaw).getTime();
      if (!Number.isFinite(ts)) throw new Biz('Invalid schedule date/time');
      if (ts > Date.now() + 10000) {
        scheduleAt = new Date(ts).toISOString();
      }
    }
    if (!scheduleAt && (repeatRule === 'daily' || repeatRule === 'weekly') && input.scheduleOnlyRecurring) {
      scheduleAt = computeNextScheduleIso(new Date().toISOString(), repeatRule);
    }

    return {
      id: `BRC-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      targetMode,
      userIds,
      text,
      entities,
      parseMode,
      imageUrl,
      imageDataUrl,
      mediaFileId,
      mediaType,
      buttons: normalizedButtonRows,
      buttonText: normalizedButtonRows.flat().map(b => b.text).join(' · ') || buttonText,
      buttonUrl,
      buttonType,
      messageEffectId,
      showCaptionAboveMedia,
      hasSpoiler,
      protectContent,
      disableNotification,
      disableWebPagePreview,
      repeatRule,
      scheduleAt,
      status: scheduleAt ? 'SCHEDULED' : 'SENDING',
      actor: String(actor || 'Admin').slice(0, 64),
      createdAt: new Date().toISOString()
    };
  }

  async function createAndQueueBroadcast(input, actor = 'Admin', opts = {}) {
    const job = validateAndBuildJob(input, actor);
    if (job.scheduleAt) {
      const jobs = await readSettingJson(SETTINGS_JOBS_KEY, []);
      jobs.push(job);
      await writeSettingJson(SETTINGS_JOBS_KEY, jobs.slice(-50));
      return {
        scheduled: true,
        job,
        message: `Broadcast ${job.id} scheduled for ${new Date(job.scheduleAt).toLocaleString()}${job.repeatRule !== 'none' ? ` (${job.repeatRule})` : ''}`
      };
    }
    if (!botToken()) {
      throw new Biz('Telegram BOT_TOKEN is not configured on the server.', 400);
    }
    if (runningJobId) {
      throw new Biz('Another broadcast is currently sending — please wait a few seconds or schedule it');
    }
    const jobs = await readSettingJson(SETTINGS_JOBS_KEY, []);
    jobs.push(job);
    await writeSettingJson(SETTINGS_JOBS_KEY, jobs.slice(-50));

    if (opts.awaitCompletion) {
      const summary = await executeBroadcastJob(job, opts);
      return {
        scheduled: false,
        job,
        summary,
        message: summary
          ? `Broadcast ${job.id} finished: ${summary.sent}/${summary.targetCount} sent (${summary.ratePerSec} msg/s)`
          : `Broadcast ${job.id} finished`
      };
    }

    setImmediate(() => {
      executeBroadcastJob(job, opts).catch(e => console.error('[Broadcast] async error:', e.message));
    });
    return {
      scheduled: false,
      job,
      message: `Broadcast ${job.id} started (${job.targetMode})`
    };
  }

  async function sendTestPreview(input, targetChatIds) {
    if (!botToken()) throw new Biz('Telegram BOT_TOKEN is not configured on the server.', 400);
    const ids = (Array.isArray(targetChatIds) && targetChatIds.length ? targetChatIds : getBroadcasterIds())
      .map(x => String(x || '').trim())
      .filter(x => /^\d+$/.test(x));
    if (!ids.length) throw new Biz('No BROADCASTER_ID configured for test preview');
    const job = validateAndBuildJob({ ...input, targetMode: 'test_broadcasters', scheduleAt: '' }, 'Test');
    const results = await Promise.all(ids.map(id => sendOneTelegramMessage(id, job, 0)));
    const sent = results.filter(r => r.ok).length;
    const err = results.find(r => !r.ok)?.error || '';
    if (!sent) throw new Biz(err || 'Failed to deliver test preview to Telegram');
    return { sent, total: ids.length, ids };
  }

  async function listOverview() {
    const [jobs, history] = await Promise.all([
      readSettingJson(SETTINGS_JOBS_KEY, []),
      readSettingJson(SETTINGS_HIST_KEY, [])
    ]);
    const sanitizedJobs = jobs.map(j => ({
      id: j.id,
      targetMode: j.targetMode,
      userIdsCount: Array.isArray(j.userIds) ? j.userIds.length : 0,
      textPreview: String(j.text || '').slice(0, 140),
      hasImage: Boolean(j.imageUrl || j.imageDataUrl || j.mediaFileId),
      mediaType: j.mediaType || '',
      buttonText: j.buttonText || '',
      buttonUrl: j.buttonUrl || '',
      buttonsCount: Array.isArray(j.buttons) ? j.buttons.flat().length : (j.buttonText ? 1 : 0),
      repeatRule: j.repeatRule || 'none',
      scheduleAt: j.scheduleAt,
      parseMode: j.parseMode || (j.entities ? 'TelegramEntities' : 'Plain'),
      messageEffectId: j.messageEffectId || '',
      status: j.status,
      actor: j.actor || 'Admin',
      createdAt: j.createdAt
    }));
    const broadcasters = getBroadcasterIds();
    return {
      botConfigured: Boolean(botToken()),
      broadcasterIds: broadcasters,
      broadcasterIdsCount: broadcasters.length,
      runningJobId,
      runningProgress,
      scheduled: sanitizedJobs,
      history
    };
  }

  async function cancelJob(jobId) {
    const id = String(jobId || '').trim();
    if (!id) throw new Biz('Broadcast jobId required');
    const jobs = await readSettingJson(SETTINGS_JOBS_KEY, []);
    const next = jobs.filter(j => j.id !== id || j.status === 'SENDING');
    if (next.length === jobs.length) throw new Biz('Scheduled broadcast not found or already sending', 404);
    await writeSettingJson(SETTINGS_JOBS_KEY, next);
    return id;
  }

  app.get('/api/admin/broadcast/users', admin, h(async (req, res) => {
    const q = String(req.query.q || '').trim().slice(0, 80);
    const lim = Math.min(200, Math.max(10, parseInt(req.query.limit || '100', 10) || 100));
    const [listRes, countRes] = await Promise.all([
      pool.query(
        `SELECT user_id,telegram_username,full_name,balance,total_deposited,first_deposit_completed,status
         FROM users
         WHERE LOWER(COALESCE(status,'active'))='active'
           AND ($1::text='' OR user_id ILIKE $2 OR telegram_username ILIKE $2 OR full_name ILIKE $2)
         ORDER BY total_deposited DESC, last_active_at DESC NULLS LAST, created_at DESC NULLS LAST, user_id DESC
         LIMIT $3`,
        [q, `%${q}%`, lim]
      ),
      pool.query(`SELECT COUNT(*)::int AS total FROM users WHERE LOWER(COALESCE(status,'active'))='active'`)
    ]);
    res.json({
      success: true,
      totalActiveUsers: Number(countRes.rows[0]?.total || 0),
      users: listRes.rows
    });
  }));

  app.get('/api/admin/broadcast/list', admin, h(async (_req, res) => {
    const ov = await listOverview();
    res.json({ success: true, ...ov });
  }));

  app.post('/api/admin/broadcast/test', admin, h(async (req, res) => {
    const customId = String(req.body?.testChatId || '').trim();
    const targets = /^\d+$/.test(customId) ? [customId] : getBroadcasterIds();
    const out = await sendTestPreview(req.body || {}, targets);
    alog(req, 'broadcast-test', `sent=${out.sent}/${out.total}`);
    res.json({ success: true, ...out, message: `Test preview delivered to ${out.sent}/${out.total} broadcaster chat(s)` });
  }));

  app.post('/api/admin/broadcast/send', admin, h(async (req, res) => {
    const out = await createAndQueueBroadcast(req.body || {}, req.actor || 'Admin');
    if (out.scheduled) {
      alog(req, 'broadcast-schedule', `${out.job.id} mode=${out.job.targetMode} at=${out.job.scheduleAt} repeat=${out.job.repeatRule}`);
      return res.json({
        success: true,
        scheduled: true,
        jobId: out.job.id,
        scheduleAt: out.job.scheduleAt,
        repeatRule: out.job.repeatRule,
        message: out.message
      });
    }
    alog(req, 'broadcast-send', `${out.job.id} mode=${out.job.targetMode} count=${out.job.targetMode === 'selected' ? out.job.userIds.length : out.job.targetMode}`);
    res.json({
      success: true,
      scheduled: false,
      jobId: out.job.id,
      message: out.message
    });
  }));

  app.post('/api/admin/broadcast/cancel', admin, h(async (req, res) => {
    const id = await cancelJob(req.body?.jobId);
    alog(req, 'broadcast-cancel', id);
    res.json({ success: true, message: `Scheduled broadcast ${id} cancelled` });
  }));

  return {
    PREMIUM_EFFECTS,
    getBroadcasterIds,
    isBroadcaster,
    sendTestPreview,
    createAndQueueBroadcast,
    executeBroadcastJob,
    runDueScheduledJobs,
    listOverview,
    cancelJob
  };
}

module.exports = {
  registerBroadcastRoutes,
  isSafeHttpUrl,
  buildReplyMarkup,
  normalizeButtonsInput,
  parseBroadcasterIds,
  PREMIUM_EFFECTS
};
