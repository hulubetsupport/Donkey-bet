(function (root) {
  'use strict';

  function escAttr(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  let crestSeq = 0;

  function crestSvg(size = 28) {
    const s = Number(size) || 28;
    const gid = `dkGoldGrad_${++crestSeq}`;
    return `<svg width="${s}" height="${s}" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <linearGradient id="${gid}" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#FDE047"/>
          <stop offset="50%" stop-color="#F5A623"/>
          <stop offset="100%" stop-color="#D97706"/>
        </linearGradient>
      </defs>
      <path d="M20 2.5L35.5 11.2V28.8L20 37.5L4.5 28.8V11.2L20 2.5Z" fill="#0D1017" stroke="url(#${gid})" stroke-width="2.2"/>
      <path d="M20 5.5L32.8 12.7V27.3L20 34.5L7.2 27.3V12.7L20 5.5Z" fill="#161B29"/>
      <path d="M13.5 11.5L16.8 17.5L19.8 16.4L23.2 11.5L24.8 18.2L29.5 21.5L26.8 25.8L22.2 25.2L20.5 30.2H15.2L16.4 24.4L11.8 22.8L14.2 18.5L13.5 11.5Z" fill="url(#${gid})"/>
      <circle cx="22.8" cy="19.6" r="1.35" fill="#090B10"/>
      <path d="M14.5 28.5H25.5" stroke="#14C38E" stroke-width="1.8" stroke-linecap="round"/>
    </svg>`;
  }

  const PATHS = {
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" y1="2" x2="22" y2="22"/>',
    chevronDown: '<polyline points="6 9 12 15 18 9"/>',
    chevronLeft: '<polyline points="15 18 9 12 15 6"/>',
    chevronRight: '<polyline points="9 18 15 12 9 6"/>',
    arrowLeft: '<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>',
    close: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    dice: '<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8.5" cy="8.5" r="1.3" fill="currentColor" stroke="none"/><circle cx="15.5" cy="8.5" r="1.3" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="8.5" cy="15.5" r="1.3" fill="currentColor" stroke="none"/><circle cx="15.5" cy="15.5" r="1.3" fill="currentColor" stroke="none"/>',
    football: '<circle cx="12" cy="12" r="9.5"/><polygon points="12,7 16,10 14.5,15 9.5,15 8,10"/><line x1="12" y1="2.5" x2="12" y2="7"/><line x1="20.5" y1="9" x2="16" y2="10"/><line x1="17.5" y1="19" x2="14.5" y2="15"/><line x1="6.5" y1="19" x2="9.5" y2="15"/><line x1="3.5" y1="9" x2="8" y2="10"/>',
    trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
    flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5Z"/>',
    sparkles: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z"/><path d="M19 16l.9 2.1L22 19l-2.1.9L19 22l-.9-2.1L16 19l2.1-.9L19 16Z"/>',
    search: '<circle cx="11" cy="11" r="7.5"/><line x1="20.5" y1="20.5" x2="16.5" y2="16.5"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    columns: '<rect x="3" y="4" width="7.5" height="16" rx="2"/><rect x="13.5" y="4" width="7.5" height="16" rx="2"/>',
    play: '<polygon points="6 4 20 12 6 20 6 4" fill="currentColor" stroke="none"/>',
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
    bellOff: '<path d="M13.73 21a2 2 0 0 1-3.46 0"/><path d="M18.63 13A17.89 17.89 0 0 1 18 8"/><path d="M6.26 6.26A5.86 5.86 0 0 0 6 8c0 7-3 9-3 9h14"/><path d="M18 8a6 6 0 0 0-9.33-5"/><line x1="2" y1="2" x2="22" y2="22"/>',
    gift: '<polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5" rx="1"/><line x1="12" y1="22" x2="12" y2="7"/><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7Z"/><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7Z"/>',
    wheel: '<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="2.5"/><line x1="12" y1="2.5" x2="12" y2="9.5"/><line x1="12" y1="14.5" x2="12" y2="21.5"/><line x1="2.5" y1="12" x2="9.5" y2="12"/><line x1="14.5" y1="12" x2="21.5" y2="12"/><line x1="5.3" y1="5.3" x2="10.2" y2="10.2"/><line x1="13.8" y1="13.8" x2="18.7" y2="18.7"/>',
    chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><polyline points="3 3 3 8 8 8"/><polyline points="12 7 12 12 15.5 14"/>',
    receipt: '<path d="M4 2v20l2-1.5L8 22l2-1.5L12 22l2-1.5L16 22l2-1.5L20 22V2l-2 1.5L16 2l-2 1.5L12 2 10 3.5 8 2 6 3.5Z"/><line x1="8" y1="8" x2="16" y2="8"/><line x1="8" y1="12" x2="16" y2="12"/><line x1="8" y1="16" x2="13" y2="16"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/>',
    plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>',
    wallet: '<path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/>',
    ticket: '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><line x1="13" y1="5" x2="13" y2="19" stroke-dasharray="2 3"/>',
    user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    headphones: '<path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3Z"/><path d="M3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3Z"/>',
    mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><polyline points="22,6 12,13 2,6"/>',
    send: '<line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>',
    bolt: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
    clock: '<circle cx="12" cy="12" r="9.5"/><polyline points="12 6 12 12 16 14"/>',
    lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    check: '<circle cx="12" cy="12" r="9.5"/><polyline points="8.5 12.5 11 15 16 9.5"/>',
    warn: '<path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    info: '<circle cx="12" cy="12" r="9.5"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
    refresh: '<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>',
    door: '<path d="M13 4h3a2 2 0 0 1 2 2v14"/><path d="M2 20h20"/><path d="M13 4L5 6v14l8-2V4Z"/><circle cx="10.5" cy="12" r="0.8" fill="currentColor"/>',
    gamepad: '<rect x="2" y="6" width="20" height="12" rx="4"/><line x1="6" y1="12" x2="10" y2="12"/><line x1="8" y1="10" x2="8" y2="14"/><circle cx="15.5" cy="10.5" r="1" fill="currentColor" stroke="none"/><circle cx="17.5" cy="13.5" r="1" fill="currentColor" stroke="none"/>',
    crown: '<path d="M2 4l4 12h12l4-12-6 5-4-6-4 6-6-5Z"/><rect x="4" y="18" width="16" height="2" rx="1"/>',
    telegram: '<path d="M21.5 3.5L2.5 11l6.5 2.5 2.5 6.5 3.5-4.5 5 3.5 1.5-15.5Z"/><line x1="9" y1="13.5" x2="18" y2="6.5"/>',
    transfer: '<polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>',
    megaphone: '<path d="M3 11v2a1 1 0 0 0 1 1h3l8 4V6L7 10H4a1 1 0 0 0-1 1Z"/><path d="M19 8a5 5 0 0 1 0 8"/>',
    sliders: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
    bank: '<polygon points="12 2 2 7 22 7 12 2"/><line x1="4" y1="10" x2="4" y2="18"/><line x1="9" y1="10" x2="9" y2="18"/><line x1="15" y1="10" x2="15" y2="18"/><line x1="20" y1="10" x2="20" y2="18"/><line x1="2" y1="21" x2="22" y2="21"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    chart: '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
    archive: '<rect x="2" y="4" width="20" height="5" rx="1"/><path d="M4 9v10a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9"/><line x1="10" y1="13" x2="14" y2="13"/>',
    qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="3" height="3"/><rect x="18" y="18" width="3" height="3"/><rect x="18" y="14" width="3" height="3"/>'
  };

  function icon(name, size = 16, cls = '') {
    const s = Number(size) || 16;
    const body = PATHS[name] || PATHS.sparkles;
    return `<span class="dk-svg-ico ${escAttr(cls)}" aria-hidden="true"><svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg></span>`;
  }

  function hashStr(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function renderGameSvgArt(gameId, title, category) {
    const id = String(gameId || 'game').toLowerCase();
    const h = hashStr(id + '|' + (title || ''));
    const palettes = [
      ['#1b1426', '#2e1d12', '#f5a623', '#fbbf24'],
      ['#0e1b26', '#102920', '#14c38e', '#38bdf8'],
      ['#1e1418', '#2c1622', '#fb7185', '#f5a623'],
      ['#131929', '#1e2942', '#38bdf8', '#f5a623'],
      ['#18181b', '#272014', '#fbbf24', '#14c38e']
    ];
    const [bg1, bg2, acc1, acc2] = palettes[h % palettes.length];
    const gid = `dkg_${h.toString(36)}`;
    let motif = '';

    if (id === 'jetx' || id.includes('jet')) {
      motif = `
        <path d="M24 114 Q84 96 142 36" fill="none" stroke="#38bdf8" stroke-width="5" stroke-linecap="round" opacity="0.45"/>
        <path d="M28 110 Q90 92 148 34" fill="none" stroke="${acc1}" stroke-width="2.8" stroke-linecap="round"/>
        <polygon points="164,24 134,36 144,44 146,56" fill="#f8fafc"/>
        <polygon points="144,44 130,52 146,56" fill="${acc1}"/>
        <rect x="20" y="20" width="54" height="20" rx="6" fill="#0d1017" stroke="#38bdf8" stroke-width="1.4"/>
        <text x="47" y="34" text-anchor="middle" fill="#38bdf8" font-family="JetBrains Mono, monospace" font-size="10" font-weight="800">35.0x</text>`;
    } else if (id === 'avia' || id.includes('avia')) {
      motif = `
        <rect x="18" y="96" width="164" height="22" rx="4" fill="#0d1726" stroke="#38bdf8" stroke-width="1.4"/>
        <line x1="28" y1="107" x2="172" y2="107" stroke="${acc1}" stroke-width="2" stroke-dasharray="10 6"/>
        <path d="M36 86 Q88 64 138 38" fill="none" stroke="#14c38e" stroke-width="3" stroke-dasharray="5 4"/>
        <ellipse cx="132" cy="44" rx="22" ry="7" transform="rotate(-18 132 44)" fill="${acc1}"/>
        <polygon points="122,42 108,24 132,38" fill="${acc2}"/>
        <circle cx="152" cy="36" r="4" fill="#fff"/>
        <rect x="22" y="20" width="46" height="20" rx="6" fill="#0d1017" stroke="#14c38e" stroke-width="1.4"/>
        <text x="45" y="34" text-anchor="middle" fill="#14c38e" font-family="JetBrains Mono, monospace" font-size="10" font-weight="800">FLY</text>`;
    } else if (id === 'luckychicken' || id.includes('lucky')) {
      motif = `
        <path d="M24 112 L176 112" stroke="#14c38e" stroke-width="2" opacity="0.35"/>
        <rect x="30" y="78" width="32" height="32" rx="9" fill="#161b29" stroke="${acc1}" stroke-width="2"/>
        <rect x="74" y="62" width="32" height="32" rx="9" fill="#161b29" stroke="#14c38e" stroke-width="2.2"/>
        <rect x="118" y="42" width="44" height="44" rx="12" fill="${acc1}"/>
        <text x="46" y="98" text-anchor="middle" fill="${acc1}" font-family="JetBrains Mono, monospace" font-size="10" font-weight="800">1.9x</text>
        <text x="90" y="82" text-anchor="middle" fill="#14c38e" font-family="JetBrains Mono, monospace" font-size="10" font-weight="800">4.2x</text>
        <text x="140" y="69" text-anchor="middle" fill="#160d00" font-family="JetBrains Mono, monospace" font-size="12" font-weight="800">12.5x</text>`;
    } else if (id === 'roastedchicken' || id.includes('roast')) {
      motif = `
        <circle cx="100" cy="76" r="42" fill="#2c1014" stroke="#fb7185" stroke-width="2.5"/>
        <circle cx="100" cy="76" r="30" fill="#0d1017" stroke="${acc1}" stroke-width="2" stroke-dasharray="6 4"/>
        <path d="M100 42 C112 56, 118 68, 108 86 C103 94, 92 94, 88 85 C82 72, 92 56, 100 42Z" fill="#f97316"/>
        <path d="M100 56 C106 65, 109 73, 103 83 C99 87, 94 86, 93 80 C91 71, 96 63, 100 56Z" fill="#fde047"/>
        <circle cx="62" cy="48" r="3" fill="${acc1}"/><circle cx="138" cy="48" r="3" fill="#fb7185"/>`;
    } else if (id === 'classickeno' || id.includes('keno')) {
      const balls = [
        [52, 52, '#f5a623', '07', '#160d00'],
        [98, 42, '#14c38e', '24', '#041c13'],
        [144, 56, '#38bdf8', '49', '#090b10'],
        [72, 92, '#a78bfa', '63', '#090b10'],
        [124, 90, '#fbbf24', '80', '#160d00']
      ];
      motif = balls.map(([bx, by, bc, num, tc]) =>
        `<circle cx="${bx}" cy="${by}" r="18" fill="${bc}" stroke="rgba(255,255,255,0.4)" stroke-width="1.5"/>
         <circle cx="${bx}" cy="${by}" r="11" fill="#f8fafc"/>
         <text x="${bx}" y="${by + 3.5}" text-anchor="middle" fill="${tc}" font-family="JetBrains Mono, monospace" font-size="9.5" font-weight="800">${num}</text>`
      ).join('');
    } else if (id.includes('roulette')) {
      motif = `
        <circle cx="100" cy="75" r="46" fill="#0d1017" stroke="${acc1}" stroke-width="3.5"/>
        <circle cx="100" cy="75" r="35" fill="none" stroke="#ef4444" stroke-width="8" stroke-dasharray="10 10"/>
        <circle cx="100" cy="75" r="24" fill="#161b29" stroke="${acc2}" stroke-width="2"/>
        <path d="M100 45V105M70 75H130M79 54L121 96M121 54L79 96" stroke="${acc1}" stroke-width="2" stroke-linecap="round"/>
        <circle cx="100" cy="75" r="7" fill="${acc1}"/>`;
    } else if (id.includes('plinko')) {
      const pegs = [];
      for (let r = 0; r < 5; r++) {
        const count = r + 2;
        for (let c = 0; c < count; c++) {
          const px = 100 - (count - 1) * 11 + c * 22;
          const py = 36 + r * 17;
          pegs.push(`<circle cx="${px}" cy="${py}" r="3.4" fill="${(r + c) % 2 === 0 ? '#f8fafc' : acc2}"/>`);
        }
      }
      motif = `${pegs.join('')}
        <circle cx="100" cy="24" r="6.5" fill="${acc1}"/>
        <rect x="44" y="114" width="24" height="14" rx="4" fill="#ef4444"/>
        <rect x="74" y="114" width="24" height="14" rx="4" fill="${acc1}"/>
        <rect x="104" y="114" width="24" height="14" rx="4" fill="${acc2}"/>
        <rect x="134" y="114" width="24" height="14" rx="4" fill="#14c38e"/>`;
    } else if (id.includes('mega-block') || id.includes('megablock')) {
      motif = `
        <rect x="48" y="92" width="104" height="22" rx="5" fill="#1c2335" stroke="${acc1}" stroke-width="2"/>
        <rect x="58" y="66" width="84" height="22" rx="5" fill="#161b29" stroke="${acc2}" stroke-width="2"/>
        <rect x="70" y="40" width="60" height="22" rx="5" fill="${acc1}"/>
        <text x="100" y="55" text-anchor="middle" fill="#160d00" font-family="JetBrains Mono, monospace" font-size="11" font-weight="800">5.00x</text>`;
    } else if (id.includes('slot') || id.includes('fruit') || id.includes('fruty') || id.includes('crown') || id.includes('foxy') || id.includes('olympus') || id.includes('abyssinia') || id.includes('enkutatash') || id.includes('safari') || id.includes('simba') || id.includes('clucker')) {
      const sym = id.includes('slot') || id.includes('7') ? '777' : (id.includes('crown') ? 'VIP' : 'WIN');
      motif = `
        <rect x="34" y="34" width="38" height="66" rx="8" fill="#0d1017" stroke="${acc1}" stroke-width="2"/>
        <rect x="81" y="28" width="38" height="78" rx="8" fill="#161b29" stroke="${acc2}" stroke-width="2.5"/>
        <rect x="128" y="34" width="38" height="66" rx="8" fill="#0d1017" stroke="${acc1}" stroke-width="2"/>
        <text x="53" y="74" text-anchor="middle" fill="${acc1}" font-family="Bricolage Grotesque, sans-serif" font-size="18" font-weight="800">${sym[0]}</text>
        <text x="100" y="75" text-anchor="middle" fill="${acc2}" font-family="Bricolage Grotesque, sans-serif" font-size="22" font-weight="800">${sym[1] || '7'}</text>
        <text x="147" y="74" text-anchor="middle" fill="${acc1}" font-family="Bricolage Grotesque, sans-serif" font-size="18" font-weight="800">${sym[2] || '7'}</text>
        <line x1="28" y1="67" x2="172" y2="67" stroke="#14c38e" stroke-width="1.5" stroke-dasharray="4 3" opacity="0.7"/>`;
    } else if (id.includes('rocket') || id.includes('999x')) {
      motif = `
        <path d="M32 116 Q96 98 156 32" fill="none" stroke="${acc1}" stroke-width="4" stroke-linecap="round"/>
        <path d="M32 116 Q96 98 156 32 L156 116 Z" fill="${acc1}" opacity="0.16"/>
        <polygon points="158,28 142,38 152,48" fill="${acc2}"/>
        <circle cx="156" cy="32" r="5" fill="#fff"/>`;
    } else if (id.includes('dice')) {
      motif = `
        <rect x="52" y="42" width="44" height="44" rx="10" transform="rotate(-10 74 64)" fill="#161b29" stroke="${acc1}" stroke-width="2.5"/>
        <rect x="102" y="54" width="44" height="44" rx="10" transform="rotate(12 124 76)" fill="${acc1}"/>
        <circle cx="74" cy="64" r="4" fill="#fff"/>
        <circle cx="116" cy="68" r="3.5" fill="#160d00"/>
        <circle cx="132" cy="84" r="3.5" fill="#160d00"/>`;
    } else if (id.includes('penalty') || id.includes('cricket')) {
      motif = `
        <rect x="44" y="40" width="112" height="58" rx="6" fill="none" stroke="#f8fafc" stroke-width="2.5" opacity="0.65"/>
        <line x1="66" y1="40" x2="66" y2="98" stroke="#f8fafc" stroke-width="1" opacity="0.25"/>
        <line x1="100" y1="40" x2="100" y2="98" stroke="#f8fafc" stroke-width="1" opacity="0.25"/>
        <line x1="134" y1="40" x2="134" y2="98" stroke="#f8fafc" stroke-width="1" opacity="0.25"/>
        <circle cx="118" cy="72" r="14" fill="${acc1}"/>
        <path d="M40 116L160 116" stroke="#14c38e" stroke-width="3" stroke-linecap="round"/>`;
    } else {
      motif = `
        <path d="M36 105 C65 75, 100 105, 130 62 L162 40" fill="none" stroke="${acc1}" stroke-width="3.5" stroke-linecap="round"/>
        <circle cx="66" cy="85" r="10" fill="${acc2}" opacity="0.9"/>
        <circle cx="104" cy="83" r="10" fill="#14c38e" opacity="0.9"/>
        <circle cx="144" cy="52" r="11" fill="${acc1}"/>
        <path d="M140 52l3 3 6-6" stroke="#160d00" stroke-width="2.2" stroke-linecap="round" fill="none"/>`;
    }

    const shortLabel = String(title || category || 'DONKIY').slice(0, 18).toUpperCase();
    return `<svg class="game-svg-cover" viewBox="0 0 200 150" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${escAttr(title || 'Game cover')}">
      <defs>
        <linearGradient id="${gid}" x1="0" y1="0" x2="200" y2="150" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="${bg1}"/>
          <stop offset="100%" stop-color="${bg2}"/>
        </linearGradient>
      </defs>
      <rect width="200" height="150" fill="url(#${gid})"/>
      <circle cx="170" cy="24" r="54" fill="${acc1}" opacity="0.1"/>
      <circle cx="28" cy="132" r="46" fill="${acc2}" opacity="0.08"/>
      ${motif}
      <text x="14" y="138" fill="#f8fafc" opacity="0.72" font-family="JetBrains Mono, monospace" font-size="9.5" font-weight="700">${escAttr(shortLabel)}</text>
    </svg>`;
  }

  function renderLocalQrSvg(dataStr) {
    const size = 25;
    let seed = hashStr(String(dataStr || '0996910607')) || 123456789;
    const nextBit = () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return (seed >>> 30) & 1;
    };
    const isFinder = (r, c) => {
      const inBox = (br, bc) => r >= br && r < br + 7 && c >= bc && c < bc + 7;
      return inBox(0, 0) || inBox(0, size - 7) || inBox(size - 7, 0);
    };
    const finderVal = (r, c) => {
      const lr = r >= size - 7 ? r - (size - 7) : r;
      const lc = c >= size - 7 ? c - (size - 7) : c;
      if (lr === 0 || lr === 6 || lc === 0 || lc === 6) return 1;
      if (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4) return 1;
      return 0;
    };
    const isSep = (r, c) =>
      (r <= 7 && c === 7) || (r === 7 && c <= 7) ||
      (r <= 7 && c === size - 8) || (r === 7 && c >= size - 8) ||
      (r >= size - 8 && c === 7) || (r === size - 8 && c <= 7);

    const rects = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        let on = false;
        if (isFinder(r, c)) on = finderVal(r, c) === 1;
        else if (isSep(r, c)) on = false;
        else if (r === 6 || c === 6) on = (r + c) % 2 === 0;
        else on = nextBit() === 1;
        if (on) rects.push(`<rect x="${c + 2}" y="${r + 2}" width="1" height="1" rx="0.16"/>`);
      }
    }
    return `<svg viewBox="0 0 ${size + 4} ${size + 4}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Payment QR Code">
      <rect width="${size + 4}" height="${size + 4}" fill="#ffffff"/>
      <g fill="#090B10">${rects.join('')}</g>
    </svg>`;
  }

  root.DonkiyArt = {
    crestSvg,
    icon,
    renderGameSvgArt,
    renderLocalQrSvg
  };
})(typeof window !== 'undefined' ? window : globalThis);
