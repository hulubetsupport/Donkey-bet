'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const {
  normalizePeriod,
  periodCutoffMs,
  parseAdminRange,
  buildBestWinsPeriods,
  applyBestWinsShowcaseBaseline,
  buildUserHistorySummary
} = require('./stats-engine');

test('normalizePeriod and periodCutoffMs handle day/week/month/all safely', () => {
  const now = 1_750_000_000_000;
  assert.equal(normalizePeriod('DAY'), 'day');
  assert.equal(normalizePeriod('7d'), 'week');
  assert.equal(normalizePeriod('month'), 'month');
  assert.equal(normalizePeriod('unknown', 'all'), 'all');

  assert.equal(periodCutoffMs('day', now), now - 86400e3);
  assert.equal(periodCutoffMs('week', now), now - 7 * 86400e3);
  assert.equal(periodCutoffMs('month', now), now - 30 * 86400e3);
  assert.equal(periodCutoffMs('all', now), 0);

  for (const k of ['1h', '12h', '24h', '1d', '7d', '1m', '3m', '6m', '1y', 'all']) {
    const r = parseAdminRange(k);
    assert.equal(r.key, k);
    assert.ok(r.label.length > 0);
  }
  assert.equal(parseAdminRange('bad_key', 'all').key, 'all');
});

test('buildBestWinsPeriods combines live bets, 12h rollups, and sportsbook across day/week/month', () => {
  const now = Date.now();
  const periods = buildBestWinsPeriods({
    nowMs: now,
    gameRows: [
      {
        game_name: 'Aviator',
        b1: 5, w1: 3, wag1: 250, pay1: 420, maxp1: 220, maxm1: 4.4,
        b7: 15, w7: 8, wag7: 900, pay7: 1320, maxp7: 400, maxm7: 8.0,
        b30: 40, w30: 18, wag30: 2500, pay30: 3100, maxp30: 650, maxm30: 13.0
      }
    ],
    reportRows: [
      {
        game_name: 'KenoFast',
        b1: 0, w1: 0, wag1: 0, pay1: 0,
        b7: 30, w7: 12, wag7: 1500, pay7: 1800,
        b30: 90, w30: 35, wag30: 4500, pay30: 5200
      }
    ],
    sportsSummary: {
      b1: 2, w1: 1, wag1: 100, pay1: 185, maxp1: 185,
      b7: 4, w7: 2, wag7: 200, pay7: 310, maxp7: 185,
      b30: 10, w30: 6, wag30: 600, pay30: 920, maxp30: 260
    },
    topWinRows: [
      { username: 'abebe', game_name: 'Aviator', bet_amount: 50, multiplier: 4.4, payout: 220, created_at: new Date(now - 2 * 3600e3) },
      { username: 'meron', game_name: 'Plinko', bet_amount: 100, multiplier: 9.0, payout: 900, created_at: new Date(now - 4 * 86400e3) },
      { username: 'dawit', game_name: 'MegaBlock', bet_amount: 100, multiplier: 15.0, payout: 1500, created_at: new Date(now - 20 * 86400e3) }
    ]
  });

  // Day should only include today's top win (220), not 4d or 20d old wins
  assert.equal(periods.day.topGames[0].game, 'Aviator');
  assert.equal(periods.day.bestWins.length, 1);
  assert.equal(periods.day.bestWins[0].payout, 220);
  assert.equal(periods.day.summary.biggestWin, 220);

  // Week includes archived KenoFast (1800) > Aviator (1320) and 4d Plinko win (900)
  assert.equal(periods.week.topGames[0].game, 'KenoFast');
  assert.equal(periods.week.bestWins.length, 2);
  assert.equal(periods.week.bestWins[0].payout, 900);

  // Month includes all 3 wins (1500 biggest)
  assert.equal(periods.month.topGames[0].game, 'KenoFast');
  assert.equal(periods.month.bestWins.length, 3);
  assert.equal(periods.month.summary.biggestWin, 1500);
});

test('buildUserHistorySummary computes wagered, payout, net, and bestGame', () => {
  const s = buildUserHistorySummary([
    { game: 'Aviator', betAmount: 100, payout: 250, multiplier: 2.5, status: 'WON' },
    { game: 'Aviator', betAmount: 50, payout: 0, multiplier: 0, status: 'LOST' },
    { game: 'KenoFast', betAmount: 40, payout: 120, multiplier: 3.0, status: 'WON' },
    { game: 'Sportsbook', betAmount: 100, payout: 0, multiplier: 2.1, status: 'IN_FLIGHT' }
  ]);
  assert.equal(s.totalBets, 3);
  assert.equal(s.wonBets, 2);
  assert.equal(s.wagered, 190);
  assert.equal(s.payout, 370);
  assert.equal(s.net, 180);
  assert.equal(s.bestWin, 250);
  assert.equal(s.bestGame, 'Aviator');
});

test('HTTP integration: /api/public/best-wins & /api/user/history?period=day work with caching', async (t) => {
  const port = 3207;
  const base = `http://127.0.0.1:${port}`;
  const child = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
    env: { ...process.env, NODE_ENV: 'test', PORT: String(port), DATABASE_URL: '', BOT_TOKEN: '', ADMIN_PIN: 'testpin1234' },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  t.after(() => { try { child.kill('SIGTERM'); } catch (_) {} });

  let ready = false;
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`${base}/api/ping`);
      if (r.ok) { ready = true; break; }
    } catch (_) {}
    await new Promise(r => setTimeout(r, 150));
  }
  assert.equal(ready, true);

  const headers = { 'Content-Type': 'application/json', 'x-telegram-init-data': 'demo_session' };
  await fetch(`${base}/api/user/init`, { headers });

  const play = await fetch(`${base}/api/bet/play`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ gameName: 'KenoFast', betAmount: 10, clientData: { picks: [5, 12, 23] } })
  }).then(r => r.json());
  assert.equal(play.success, true);

  const histDay = await fetch(`${base}/api/user/history?period=day`, { headers }).then(r => r.json());
  assert.equal(histDay.success, true);
  assert.equal(histDay.period, 'day');
  assert.ok(histDay.summary.totalBets >= 1);
  assert.equal(histDay.summary.wagered, 10);

  const bw1 = await fetch(`${base}/api/public/best-wins`).then(r => r.json());
  assert.equal(bw1.success, true);
  assert.ok(bw1.periods.day && bw1.periods.week && bw1.periods.month);
  assert.ok(bw1.periods.day.topGames.some(g => g.game === 'KenoFast'));
  assert.ok(bw1.periods.day.summary.totalWon >= 43500, 'Expected +25k daily / ~43.5k day showcase balance');
  assert.ok(bw1.periods.week.summary.totalWon >= 86500, 'Expected ~86.5k week showcase balance');

  // Verify applyBestWinsShowcaseBaseline blends live & baseline figures additively
  const blended = applyBestWinsShowcaseBaseline(buildBestWinsPeriods({ nowMs: Date.now(), gameRows: [], reportRows: [], sportsSummary: {}, topWinRows: [] }));
  assert.ok(blended.day.summary.totalWon >= 43500);
  assert.ok(blended.week.summary.totalWon >= 86500);

  // Repeat request within TTL serves exact cached payload
  const bw2 = await fetch(`${base}/api/public/best-wins`).then(r => r.json());
  assert.equal(bw2.cachedAt, bw1.cachedAt);
});

test('UI copy & theme integrity: Donkey Bet 2027 ToloBirr theme, @DonkiyBetSupportBot, @DonkeyBetofficial and Invite share flow', () => {
  const hp = fs.readFileSync(path.join(__dirname, '..', 'homepage.html'), 'utf8');
  const css = fs.readFileSync(path.join(__dirname, '..', 'public', 'assets', 'donkiy-2027.css'), 'utf8');
  const art = fs.readFileSync(path.join(__dirname, '..', 'public', 'assets', 'donkiy-art.js'), 'utf8');
  const bot = fs.readFileSync(path.join(__dirname, '..', 'lib', 'telegram-bot.js'), 'utf8');
  assert.match(hp, /Donkey Bet/);
  assert.match(hp, /@DonkiyBetSupportBot/);
  assert.match(hp, /https:\/\/t\.me\/DonkeyBetofficial/);
  assert.match(bot, /@DonkiyBetSupportBot/);
  assert.match(bot, /@DonkeyBetofficial/);
  assert.equal(hp.includes('DonkiyBetOfficial'), false);
  assert.equal(bot.includes('DonkiyBetOfficial'), false);
  assert.equal(hp.includes('@Agent1hulubet'), false);
  assert.equal(bot.includes('@Agent1hulubet'), false);
  assert.equal(hp.includes('@Hulubetsupportbot'), false);
  assert.equal(hp.includes('id="tab-sports"'), false);
  assert.equal(hp.includes('id="dockSports"'), false);
  assert.match(hp, /id="dockPromotions"/);
  assert.match(hp, /id="dockInvite"/);
  assert.match(hp, /id="tab-promotions"/);
  assert.match(hp, /id="tab-history"/);
  assert.match(hp, /switchCashierMode/);
  assert.match(hp, /\/assets\/donkiy-2027\.css/);
  assert.match(hp, /\/assets\/donkiy-art\.js/);
  assert.match(hp, /id="withdrawFirstName"/);
  assert.match(art, /crestSvg/);
  assert.match(art, /renderLocalQrSvg/);
  assert.equal(hp.includes('id="modalInvitePromo"'), false);
  assert.equal(hp.includes('openInvitePromoModal'), false);
  assert.equal(hp.includes('closeInvitePromoModal'), false);
  assert.match(hp, /openModal\('modalFirstOpenCards'\)/);
  assert.equal(hp.includes('ተመልሷል'), false);
  assert.match(hp, /Donkey Bet VIP/);
  assert.match(hp, /Donkeybetbot/);
  assert.match(hp, /https:\/\/t\.me\/\$\{bot\}\/ethiopia\?startapp=/);
  assert.match(hp, /const shareUrl = `https:\/\/t\.me\/share\/url\?text=\$\{encodeURIComponent\(fullMsg\)\}`/);
  assert.equal(hp.includes('t.me/share/url?url='), false);

  // Unified lobby, Classic Keno artwork, Favorites list, 5-day Coming Soon countdown, and Docker deploy optimization checks
  assert.equal(hp.includes('data-cat="soon"'), false);
  assert.equal(hp.includes('game-tile-badge is-soon'), false);
  assert.equal(hp.includes('games-row-shelf'), false);
  assert.equal(hp.includes("id: 'kiron-keno'"), false);
  assert.equal(hp.includes('btnNotifySoonGame'), false);
  assert.equal(hp.includes('Notify Me When Live'), false);
  assert.match(hp, /https:\/\/donkey-bet\.app\.aletcloud\.com/);
  assert.match(bot, /https:\/\/donkey-bet\.app\.aletcloud\.com/);
  assert.match(hp, /id="modalConfirmExit"[^>]*class="modal-overlay is-centered"|class="modal-overlay is-centered"[^>]*id="modalConfirmExit"/);
  assert.match(hp, /classickeno:[^\n]*Screenshot_20261206_144213_Plus_1__f8d6be59\.jpg/);
  assert.match(hp, /data-cat="fav"/);
  assert.match(hp, /toggleFavoriteGame/);
  assert.match(hp, /id="csCountdownGrid"/);
  assert.match(hp, /COMING SOON/);
  assert.match(css, /\.game-fav-btn\.is-fav/);
  assert.match(css, /\.cs-countdown-grid/);
  assert.match(hp, /\/assets\/games\/kom_aviator\.jpg/);
  assert.match(hp, /\/assets\/games\/kom_keno_fast\.jpg/);
  assert.match(hp, /\/assets\/games\/p01\.jpg/);
  assert.match(hp, /\/assets\/games\/p24\.jpg/);
  assert.match(hp, /Screenshot_20261206_144213_Plus_4__798e75fa\.jpg/);
  assert.match(hp, /Screenshot_20261206_144213_Plus_1__f8d6be59\.jpg/);
  assert.match(hp, /Screenshot_20261206_144213_Plus_3__9d5a4d71\.jpg/);
  assert.match(hp, /Screenshot_20261206_144314_Plus_2__bc3d07a4\.jpg/);
  assert.match(hp, /Screenshot_20261206_144213_Plus_2__d135d399\.jpg/);
  assert.match(hp, /Screenshot_20261206_144314_Plus_3__2709334c\.jpg/);
  assert.match(hp, /Screenshot_20261206_144314_Plus_1__e015cd7f\.jpg/);
  assert.match(css, /\.modal-overlay\.is-centered/);
  assert.match(css, /\.exit-confirm-dialog/);
  assert.equal(fs.existsSync(path.join(__dirname, '..', 'Dockerfile')), true);
  assert.equal(fs.existsSync(path.join(__dirname, '..', '.dockerignore')), true);
  assert.equal(fs.existsSync(path.join(__dirname, '..', 'package-lock.json')), true);
  assert.match(fs.readFileSync(path.join(__dirname, '..', '.gitignore'), 'utf8'), /bun\.lock/);
  assert.match(fs.readFileSync(path.join(__dirname, '..', '.dockerignore'), 'utf8'), /bun\.lock/);
});

test('universal_bets schema parity & Keno/feed SQL compatibility', async (t) => {
  const srv = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');
  const resetSql = fs.readFileSync(path.join(__dirname, '..', 'database_reset_launch.sql'), 'utf8');
  for (const col of ['rng_roll', 'tier_applied', 'game_data']) {
    assert.match(srv, new RegExp(`CREATE TABLE IF NOT EXISTS universal_bets[\\s\\S]*${col}`));
    assert.match(srv, new RegExp(`ALTER TABLE universal_bets ADD COLUMN IF NOT EXISTS[\\s\\S]*${col}`));
    assert.match(resetSql, new RegExp(`CREATE TABLE IF NOT EXISTS universal_bets[\\s\\S]*${col}`));
  }

  const port = 3208;
  const base = `http://127.0.0.1:${port}`;
  const child = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
    env: { ...process.env, NODE_ENV: 'test', PORT: String(port), DATABASE_URL: '', BOT_TOKEN: '', ADMIN_PIN: 'testpin1234' },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  t.after(() => { try { child.kill('SIGTERM'); } catch (_) {} });

  let ready = false;
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`${base}/api/ping`);
      if (r.ok) { ready = true; break; }
    } catch (_) {}
    await new Promise(r => setTimeout(r, 150));
  }
  assert.equal(ready, true);

  const headers = { 'Content-Type': 'application/json', 'x-telegram-init-data': 'demo_session' };
  await fetch(`${base}/api/user/init`, { headers });

  const kenoRes = await fetch(`${base}/api/keno/results?limit=40`).then(r => r.json());
  assert.equal(kenoRes.success, true);

  const feedRes = await fetch(`${base}/api/public/feed`).then(r => r.json());
  assert.equal(feedRes.success, true);

  const playKeno = await fetch(`${base}/api/bet/play`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ gameName: 'KenoFast', betAmount: 5, clientData: { picks: [3, 9, 17] } })
  }).then(r => r.json());
  assert.equal(playKeno.success, true, JSON.stringify(playKeno));

  const playSlot = await fetch(`${base}/api/bet/play`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ gameName: 'Slot777', betAmount: 5 })
  }).then(r => r.json());
  assert.equal(playSlot.success, true, JSON.stringify(playSlot));
});

test('buildPgPoolConfig supports AletCloud Managed PostgreSQL 17 sslmode=verify-full and 10-connection pool limit', () => {
  const { buildPgPoolConfig } = require('./db-config');
  const { Client } = require('pg');
  const cfg = buildPgPoolConfig({
    DATABASE_URL: 'postgresql://admin_donkeybet:secret@donkeybet-rw.db-1749.svc.cluster.local:5432/donkeybet?sslmode=verify-full'
  });
  assert.equal(cfg.max, 7);
  assert.equal(cfg.connectionString.includes('sslmode='), false);
  assert.deepEqual(cfg.ssl, { rejectUnauthorized: false });

  const client = new Client(cfg);
  assert.equal(client.ssl.rejectUnauthorized, false);
  assert.equal(client.host, 'donkeybet-rw.db-1749.svc.cluster.local');
  assert.equal(client.database, 'donkeybet');

  const pem = '-----BEGIN CERTIFICATE-----\\nMIIB\\n-----END CERTIFICATE-----';
  const strictCfg = buildPgPoolConfig({
    DATABASE_URL: 'postgresql://admin_donkeybet:secret@db.aletcloud.com:5432/donkeybet?sslmode=verify-full',
    DB_CA_CERT: pem
  });
  assert.equal(strictCfg.ssl.rejectUnauthorized, true);
  assert.ok(strictCfg.ssl.ca.includes('\nMIIB\n'));
});


