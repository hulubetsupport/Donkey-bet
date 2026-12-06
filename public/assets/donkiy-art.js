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
      <rect x="2" y="2" width="36" height="36" rx="8" fill="#0D1017" stroke="url(#${gid})" stroke-width="2.2"/>
      <path d="M13.5 11.5L16.8 17.5L19.8 16.4L23.2 11.5L24.8 18.2L29.5 21.5L26.8 25.8L22.2 25.2L20.5 30.2H15.2L16.4 24.4L11.8 22.8L14.2 18.5L13.5 11.5Z" fill="url(#${gid})"/>
      <circle cx="22.8" cy="19.6" r="1.35" fill="#090B10"/>
      <path d="M14 31.5H26" stroke="#14C38E" stroke-width="2" stroke-linecap="round"/>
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
    home: '<path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5Z"/>',
    dice: '<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8.5" cy="8.5" r="1.3" fill="currentColor" stroke="none"/><circle cx="15.5" cy="8.5" r="1.3" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="8.5" cy="15.5" r="1.3" fill="currentColor" stroke="none"/><circle cx="15.5" cy="15.5" r="1.3" fill="currentColor" stroke="none"/>',
    football: '<circle cx="12" cy="12" r="9.5"/><polygon points="12,7 16,10 14.5,15 9.5,15 8,10"/><line x1="12" y1="2.5" x2="12" y2="7"/>',
    trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
    flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5Z"/>',
    rocket: '<path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09Z"/><path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2Z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/>',
    keno: '<circle cx="8" cy="8.5" r="4.5"/><circle cx="16.5" cy="9.5" r="4"/><circle cx="12" cy="16" r="4.5"/>',
    sparkles: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z"/><path d="M19 16l.9 2.1L22 19l-2.1.9L19 22l-.9-2.1L16 19l2.1-.9L19 16Z"/>',
    search: '<circle cx="11" cy="11" r="7.5"/><line x1="20.5" y1="20.5" x2="16.5" y2="16.5"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    columns: '<rect x="3" y="4" width="7.5" height="16" rx="1.5"/><rect x="13.5" y="4" width="7.5" height="16" rx="1.5"/>',
    play: '<polygon points="6 4 20 12 6 20 6 4" fill="currentColor" stroke="none"/>',
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
    bellOff: '<path d="M13.73 21a2 2 0 0 1-3.46 0"/><path d="M18.63 13A17.89 17.89 0 0 1 18 8"/><path d="M6.26 6.26A5.86 5.86 0 0 0 6 8c0 7-3 9-3 9h14"/><path d="M18 8a6 6 0 0 0-9.33-5"/><line x1="2" y1="2" x2="22" y2="22"/>',
    gift: '<polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5" rx="1"/><line x1="12" y1="22" x2="12" y2="7"/><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7Z"/><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7Z"/>',
    wheel: '<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="2.5"/><line x1="12" y1="2.5" x2="12" y2="9.5"/><line x1="12" y1="14.5" x2="12" y2="21.5"/><line x1="2.5" y1="12" x2="9.5" y2="12"/><line x1="14.5" y1="12" x2="21.5" y2="12"/>',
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
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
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
    sliders: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/>',
    bank: '<polygon points="12 2 2 7 22 7 12 2"/><line x1="4" y1="10" x2="4" y2="18"/><line x1="9" y1="10" x2="9" y2="18"/><line x1="15" y1="10" x2="15" y2="18"/><line x1="20" y1="10" x2="20" y2="18"/><line x1="2" y1="21" x2="22" y2="21"/>',
    chart: '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
    archive: '<rect x="2" y="4" width="20" height="5" rx="1"/><path d="M4 9v10a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9"/><line x1="10" y1="13" x2="14" y2="13"/>',
    percent: '<line x1="19" y1="5" x2="5" y2="19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
    qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="3" height="3"/><rect x="18" y="18" width="3" height="3"/><rect x="18" y="14" width="3" height="3"/>',
    star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
    starFilled: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" fill="currentColor"/>'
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

  function splitTitleLines(raw) {
    const clean = String(raw || 'DONKEY BET').trim().toUpperCase();
    const parts = clean.split(/\s+/);
    if (parts.length <= 1) return [clean, ''];
    if (parts.length === 2) return [parts[0], parts[1]];
    const mid = Math.ceil(parts.length / 2);
    return [parts.slice(0, mid).join(' '), parts.slice(mid).join(' ')];
  }

  let coverSeq = 0;

  function renderGameSvgArt(gameId, title, category) {
    const id = String(gameId || 'game').toLowerCase();
    const h = hashStr(id + '|' + (title || ''));
    const seq = ++coverSeq;
    const palettes = [
      ['#24110b', '#6d1d09', '#f5a623', '#fef08a'],
      ['#08241d', '#0f4c3a', '#14c38e', '#fbbf24'],
      ['#1b102c', '#3c1854', '#f5a623', '#38bdf8'],
      ['#0d1c33', '#15395f', '#38bdf8', '#fde047'],
      ['#281408', '#5c2b0a', '#fbbf24', '#fb7185'],
      ['#112214', '#1f4d28', '#4ade80', '#facc15']
    ];
    let pal = palettes[h % palettes.length];
    if (id.includes('keno')) pal = ['#450a0a', '#991b1b', '#facc15', '#ffffff'];
    else if (id.includes('slot') || id.includes('7')) pal = ['#063225', '#0f6a4b', '#fbbf24', '#ef4444'];
    else if (id.includes('jet') || id.includes('avia')) pal = ['#0c1932', '#173869', '#38bdf8', '#fbbf24'];
    else if (id.includes('roast')) pal = ['#3b0d0c', '#8b1e10', '#fb923c', '#fde047'];
    else if (id.includes('chicken') || id.includes('cluck')) pal = ['#122719', '#255c2e', '#fbbf24', '#f8fafc'];
    else if (id.includes('buffalo')) pal = ['#2c1608', '#6b3211', '#f5a623', '#fde047'];
    else if (id.includes('roulette')) pal = ['#09291d', '#145338', '#f5a623', '#ef4444'];

    const [bg1, bg2, acc1, acc2] = pal;
    const gid = `dkg_${seq}_${h.toString(36)}`;
    const rgid = `dkr_${seq}_${h.toString(36)}`;
    let motif = '';

    if (id === 'jetx' || id.includes('jet') || id.includes('rocket') || id.includes('999x')) {
      motif = `
        <path d="M18 124 Q86 102 156 32" fill="none" stroke="${acc1}" stroke-width="10" stroke-linecap="round" opacity="0.28"/>
        <path d="M22 122 Q88 98 158 30" fill="none" stroke="${acc2}" stroke-width="4" stroke-linecap="round"/>
        <polygon points="174,20 132,36 146,48 148,66" fill="#ffffff"/>
        <polygon points="146,48 126,58 148,66" fill="${acc1}"/>
        <circle cx="54" cy="40" r="18" fill="#090b10" fill-opacity="0.72" stroke="${acc1}" stroke-width="2"/>
        <text x="54" y="44" text-anchor="middle" fill="${acc2}" font-family="JetBrains Mono, monospace" font-size="11" font-weight="800">${id.includes('999') ? '999x' : '35x'}</text>`;
    } else if (id === 'avia' || id.includes('avia')) {
      motif = `
        <path d="M20 122 L180 122" stroke="#38bdf8" stroke-width="22" opacity="0.18"/>
        <path d="M20 122 L180 122" stroke="${acc2}" stroke-width="2" stroke-dasharray="10 8"/>
        <path d="M30 96 Q90 66 154 34" fill="none" stroke="#14c38e" stroke-width="4" stroke-dasharray="6 5"/>
        <g transform="translate(132 48) rotate(-20)">
          <ellipse cx="0" cy="0" rx="28" ry="8" fill="${acc1}"/>
          <polygon points="-10,-4 -24,-22 4,-6" fill="#f8fafc"/>
          <circle cx="18" cy="-2" r="4" fill="#ffffff"/>
        </g>
        <rect x="20" y="22" width="54" height="24" rx="5" fill="#090b10" fill-opacity="0.78" stroke="#14c38e" stroke-width="1.6"/>
        <text x="47" y="38" text-anchor="middle" fill="#14c38e" font-family="JetBrains Mono, monospace" font-size="11" font-weight="800">+25x</text>`;
    } else if (id.includes('keno')) {
      const balls = [
        [54, 48, '#facc15', '10', '#160d00', 22],
        [106, 38, '#fbbf24', '23', '#160d00', 19],
        [150, 56, '#fde047', '36', '#160d00', 21],
        [74, 96, '#f59e0b', '25', '#160d00', 23],
        [130, 96, '#fef08a', '13', '#160d00', 20]
      ];
      motif = balls.map(([bx, by, bc, num, tc, r]) =>
        `<circle cx="${bx}" cy="${by}" r="${r}" fill="${bc}" stroke="#ffffff" stroke-opacity="0.45" stroke-width="2"/>
         <circle cx="${bx - 3}" cy="${by - 3}" r="${r * 0.56}" fill="#ffffff" fill-opacity="0.9"/>
         <text x="${bx - 2}" y="${by + 2}" text-anchor="middle" fill="${tc}" font-family="JetBrains Mono, monospace" font-size="12" font-weight="900">${num}</text>`
      ).join('');
    } else if (id.includes('lucky') || id.includes('chicken') || id.includes('road') || id.includes('cluck')) {
      motif = `
        <path d="M18 118 L182 118" stroke="#f8fafc" stroke-opacity="0.25" stroke-width="3" stroke-dasharray="10 8"/>
        <rect x="24" y="76" width="42" height="36" rx="6" fill="#090b10" fill-opacity="0.75" stroke="${acc1}" stroke-width="2.2"/>
        <rect x="78" y="54" width="44" height="44" rx="6" fill="#090b10" fill-opacity="0.82" stroke="#14c38e" stroke-width="2.2"/>
        <rect x="134" y="34" width="46" height="48" rx="6" fill="${acc1}" stroke="#ffffff" stroke-opacity="0.5" stroke-width="1.5"/>
        <text x="45" y="99" text-anchor="middle" fill="${acc1}" font-family="JetBrains Mono, monospace" font-size="11" font-weight="800">2.1x</text>
        <text x="100" y="81" text-anchor="middle" fill="#14c38e" font-family="JetBrains Mono, monospace" font-size="12" font-weight="800">5.6x</text>
        <text x="157" y="63" text-anchor="middle" fill="#160d00" font-family="JetBrains Mono, monospace" font-size="13" font-weight="900">18x</text>`;
    } else if (id.includes('roast')) {
      motif = `
        <circle cx="100" cy="72" r="46" fill="#2c0909" stroke="#fb923c" stroke-width="3"/>
        <path d="M100 28 C118 48, 128 66, 114 92 C108 104, 90 104, 84 90 C74 70, 88 48, 100 28Z" fill="#f97316"/>
        <path d="M100 48 C110 60, 114 72, 106 86 C100 94, 92 92, 90 84 C88 70, 95 58, 100 48Z" fill="#fde047"/>
        <circle cx="52" cy="46" r="6" fill="#fde047" opacity="0.8"/>
        <circle cx="150" cy="52" r="5" fill="#fb7185" opacity="0.85"/>`;
    } else if (id.includes('roulette')) {
      motif = `
        <circle cx="100" cy="74" r="50" fill="#090b10" stroke="${acc1}" stroke-width="4"/>
        <circle cx="100" cy="74" r="38" fill="none" stroke="#ef4444" stroke-width="10" stroke-dasharray="10 10"/>
        <circle cx="100" cy="74" r="24" fill="#145338" stroke="${acc1}" stroke-width="2.5"/>
        <path d="M100 40V108M66 74H134M76 50L124 98M124 50L76 98" stroke="#fde047" stroke-width="2" stroke-linecap="round"/>
        <circle cx="100" cy="74" r="8" fill="#fbbf24"/>
        <circle cx="122" cy="44" r="5" fill="#ffffff"/>`;
    } else if (id.includes('plinko')) {
      const pegs = [];
      for (let r = 0; r < 5; r++) {
        const count = r + 2;
        for (let c = 0; c < count; c++) {
          const px = 100 - (count - 1) * 13 + c * 26;
          const py = 36 + r * 17;
          pegs.push(`<circle cx="${px}" cy="${py}" r="4" fill="${(r + c) % 2 === 0 ? '#ffffff' : acc1}"/>`);
        }
      }
      motif = `${pegs.join('')}
        <circle cx="100" cy="20" r="7.5" fill="#fbbf24"/>
        <rect x="26" y="114" width="32" height="16" rx="3" fill="#ef4444"/>
        <rect x="64" y="114" width="32" height="16" rx="3" fill="#f5a623"/>
        <rect x="102" y="114" width="32" height="16" rx="3" fill="#38bdf8"/>
        <rect x="140" y="114" width="32" height="16" rx="3" fill="#14c38e"/>`;
    } else if (id.includes('mega-block') || id.includes('megablock')) {
      motif = `
        <rect x="42" y="94" width="116" height="24" rx="4" fill="#1c2335" stroke="${acc1}" stroke-width="2.5"/>
        <rect x="54" y="66" width="92" height="24" rx="4" fill="#161b29" stroke="${acc2}" stroke-width="2.5"/>
        <rect x="68" y="38" width="64" height="24" rx="4" fill="${acc1}"/>
        <text x="100" y="55" text-anchor="middle" fill="#160d00" font-family="JetBrains Mono, monospace" font-size="12" font-weight="900">10.0x</text>`;
    } else if (id.includes('slot') || id.includes('fruit') || id.includes('fruty') || id.includes('crown') || id.includes('foxy') || id.includes('olympus') || id.includes('abyssinia') || id.includes('enkutatash') || id.includes('safari') || id.includes('simba')) {
      const sym = id.includes('slot') || id.includes('7') ? ['7', '7', '7']
        : id.includes('crown') ? ['K', '7', 'K']
        : ['W', 'I', 'N'];
      motif = `
        <rect x="28" y="30" width="42" height="72" rx="6" fill="#090b10" fill-opacity="0.82" stroke="${acc1}" stroke-width="2.5"/>
        <rect x="79" y="24" width="42" height="84" rx="6" fill="#090b10" fill-opacity="0.92" stroke="${acc2}" stroke-width="3"/>
        <rect x="130" y="30" width="42" height="72" rx="6" fill="#090b10" fill-opacity="0.82" stroke="${acc1}" stroke-width="2.5"/>
        <text x="49" y="74" text-anchor="middle" fill="${acc1}" font-family="Bricolage Grotesque, sans-serif" font-size="24" font-weight="800">${sym[0]}</text>
        <text x="100" y="76" text-anchor="middle" fill="#fbbf24" font-family="Bricolage Grotesque, sans-serif" font-size="28" font-weight="800">${sym[1]}</text>
        <text x="151" y="74" text-anchor="middle" fill="${acc1}" font-family="Bricolage Grotesque, sans-serif" font-size="24" font-weight="800">${sym[2]}</text>
        <line x1="20" y1="66" x2="180" y2="66" stroke="#fde047" stroke-width="2" stroke-dasharray="5 4" opacity="0.85"/>`;
    } else if (id.includes('dice')) {
      motif = `
        <rect x="46" y="34" width="52" height="52" rx="10" transform="rotate(-10 72 60)" fill="#090b10" stroke="${acc1}" stroke-width="3"/>
        <rect x="100" y="48" width="52" height="52" rx="10" transform="rotate(12 126 74)" fill="${acc1}"/>
        <circle cx="72" cy="60" r="5" fill="#ffffff"/>
        <circle cx="116" cy="64" r="4.5" fill="#160d00"/>
        <circle cx="136" cy="84" r="4.5" fill="#160d00"/>`;
    } else if (id.includes('penalty') || id.includes('cricket')) {
      motif = `
        <rect x="38" y="32" width="124" height="66" rx="4" fill="none" stroke="#ffffff" stroke-width="3" opacity="0.78"/>
        <line x1="68" y1="32" x2="68" y2="98" stroke="#ffffff" stroke-width="1.2" opacity="0.3"/>
        <line x1="100" y1="32" x2="100" y2="98" stroke="#ffffff" stroke-width="1.2" opacity="0.3"/>
        <line x1="132" y1="32" x2="132" y2="98" stroke="#ffffff" stroke-width="1.2" opacity="0.3"/>
        <circle cx="122" cy="68" r="16" fill="${acc1}" stroke="#ffffff" stroke-width="2"/>
        <path d="M32 114L168 114" stroke="#14c38e" stroke-width="4" stroke-linecap="round"/>`;
    } else if (id.includes('fish')) {
      motif = `
        <path d="M52 72 Q100 32 150 72 Q100 112 52 72Z" fill="${acc1}"/>
        <polygon points="52,72 30,52 30,92" fill="${acc2}"/>
        <circle cx="128" cy="66" r="5" fill="#090b10"/>
        <circle cx="164" cy="48" r="6" fill="#38bdf8" opacity="0.8"/>
        <circle cx="174" cy="34" r="4" fill="#ffffff" opacity="0.7"/>`;
    } else {
      motif = `
        <path d="M28 108 C64 72, 102 104, 134 54 L168 30" fill="none" stroke="${acc1}" stroke-width="5" stroke-linecap="round"/>
        <circle cx="64" cy="84" r="12" fill="${acc2}"/>
        <circle cx="104" cy="80" r="12" fill="#14c38e"/>
        <circle cx="146" cy="46" r="13" fill="${acc1}" stroke="#ffffff" stroke-width="2"/>`;
    }

    const [l1, l2] = splitTitleLines(title || category || 'DONKEY BET');
    const subTxt = String(category || 'ARCADE').toUpperCase();
    return `<svg class="game-svg-cover" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${escAttr(title || 'Game cover')}">
      <defs>
        <linearGradient id="${gid}" x1="0" y1="0" x2="200" y2="200" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="${bg1}"/>
          <stop offset="100%" stop-color="${bg2}"/>
        </linearGradient>
        <radialGradient id="${rgid}" cx="50%" cy="42%" r="60%">
          <stop offset="0%" stop-color="${acc1}" stop-opacity="0.34"/>
          <stop offset="100%" stop-color="${bg1}" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="200" height="200" fill="url(#${gid})"/>
      <rect width="200" height="200" fill="url(#${rgid})"/>
      ${motif}
      <rect x="0" y="130" width="200" height="70" fill="#090b10" fill-opacity="0.72"/>
      <text x="100" y="${l2 ? 156 : 166}" text-anchor="middle" fill="#ffffff" font-family="Bricolage Grotesque, sans-serif" font-size="${l1.length > 10 ? 18 : 21}" font-weight="800" letter-spacing="-0.02em">${escAttr(l1)}</text>
      ${l2 ? `<text x="100" y="177" text-anchor="middle" fill="${acc1}" font-family="Bricolage Grotesque, sans-serif" font-size="${l2.length > 11 ? 15.5 : 18}" font-weight="800" letter-spacing="0.02em">${escAttr(l2)}</text>` : ''}
      <text x="100" y="192" text-anchor="middle" fill="#cbd5e1" opacity="0.82" font-family="JetBrains Mono, monospace" font-size="8.5" font-weight="700">${escAttr(subTxt)}</text>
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
