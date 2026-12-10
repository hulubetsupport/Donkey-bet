(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    var api = factory();
    root.DonkiyTerms = api;
    root.HuluTerms = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function nVal(v, fallback) {
    var n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  }

  function getIconSvg(kind) {
    var map = {
      shield: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>',
      rotate: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/></svg>',
      gift: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/></svg>',
      cashout: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/></svg>'
    };
    return map[kind] || map.shield;
  }

  function buildBilingualMessages(opts) {
    var o = opts || {};
    var wagerMult = nVal(o.wagerReqMult, 100);
    var wagerLeft = Math.max(0, nVal(o.wagerLeft, 0));
    var depWagerMult = nVal(o.depositWagerMult !== undefined ? o.depositWagerMult : o.depositOddReq, 5);
    var depWagerLeft = Math.max(0, nVal(o.depositWagerLeft !== undefined ? o.depositWagerLeft : o.depositOddsLeft, 0));

    var depositWagerMsg =
      'After deposit, you must play ' + depWagerMult + 'x (' + depWagerLeft.toFixed(2) + ' ETB wager left) before withdrawing. | ተቀማጭ ካደረጉ በኋላ ገንዘብ ለማውጣት ' + depWagerMult + 'x (' + depWagerLeft.toFixed(2) + ' ETB ቀሪ ውርርድ) መጫወት ያስፈልጋል።';

    return {
      firstDepositRequiredToast:
        'First deposit required before withdrawal. | ገንዘብ ከማውጣትዎ በፊት የመጀመሪያ ተቀማጭ (Deposit) ማድረግ ግዴታ ነው።',
      wageringToast:
        'Bonus withdrawal requires ' + wagerMult + 'x wagering (' + wagerLeft.toFixed(2) + ' ETB left) & 1st deposit. | በቦነስ ለማውጣት ' + wagerMult + 'x ውርርድ (' + wagerLeft.toFixed(2) + ' ETB ቀሪ) እና የመጀመሪያ ተቀማጭ ማድረግ ያስፈልጋል።',
      depositWagerToast: depositWagerMsg,
      depositOddsToast: depositWagerMsg,
      seeMoreLabel: 'See more details · ዝርዝር ይመልከቱ'
    };
  }

  function getTermsSections(opts) {
    var o = opts || {};
    var wagerMult = nVal(o.wagerReqMult, 100);
    var depWagerMult = nVal(o.depositWagerMult !== undefined ? o.depositWagerMult : o.depositOddReq, 5);
    var fdbMin = nVal(o.firstDepBonusMin, 100);
    var fdbPct = nVal(o.firstDepBonusPct, 50);
    var refBonus = nVal(o.referralBonus, 30);
    var minDep = nVal(o.minDep, 100);
    var minWd = nVal(o.minWd, 100);
    var maxWd = nVal(o.maxWd, 50000);

    return [
      {
        id: 'first-deposit',
        icon: 'shield',
        accent: '#14c38e',
        titleEn: '1. First Deposit Requirement (Min ' + minDep + ' ETB)',
        titleAm: '1. የመጀመሪያ ተቀማጭ ግዴታ (ዝቅተኛው ' + minDep + ' ብር)',
        en: [
          'Every Donkey Bet player — including accounts playing with welcome, spin, cashback, or promo bonus credit — must complete at least one approved deposit (min ' + minDep + ' ETB) before any withdrawal can be submitted or approved.',
          'Withdrawals requested without a completed first deposit are automatically blocked and flagged for review.'
        ],
        am: [
          'ሁሉም የDonkey Bet ተጫዋቾች (በእንኳን ደህና መጡ ቦነስ፣ በLucky Spin፣ በCashback ወይም በPromo ኮድ የሚጫወቱትን ጨምሮ) ገንዘብ ከማውጣታቸው በፊት ቢያንስ አንድ የጸደቀ የመጀመሪያ ተቀማጭ (ዝቅተኛው ' + minDep + ' ብር) ማድረግ ግዴታ ነው።',
          'የመጀመሪያ ተቀማጭ ሳይደረግ የሚጠየቁ የገንዘብ ማውጣት ጥያቄዎች በሲስተሙ ይታገዳሉ እና አይፈቀዱም።'
        ]
      },
      {
        id: 'wagering',
        icon: 'rotate',
        accent: '#f5a623',
        titleEn: '2. Wagering Rule (' + wagerMult + 'x Bonus & ' + depWagerMult + 'x After Deposit)',
        titleAm: '2. የውርርድ ደንብ (' + wagerMult + 'x ቦነስ እና ከተቀማጭ በኋላ ' + depWagerMult + 'x)',
        en: [
          'Bonus withdrawal: Welcome bonus, Lucky Spin, Cashback, Referral, and Promo bonuses carry a ' + wagerMult + 'x wagering requirement plus a completed first deposit before withdrawal.',
          'After deposit play: Once you deposit real money, you must wager at least ' + depWagerMult + 'x your deposit amount (e.g. ' + (100 * depWagerMult) + ' ETB played on a 100 ETB deposit) before cashout.'
        ],
        am: [
          'የቦነስ ማውጣት መስፈርት፡ የእንኳን ደህና መጡ ቦነስ፣ Lucky Spin፣ Cashback፣ የጓደኛ ግብዣ እና Promo ቦነሶች ' + wagerMult + 'x የውርርድ ግዴታ እና የተሟላ የመጀመሪያ ተቀማጭ ያስፈልጋቸዋል።',
          'ከተቀማጭ በኋላ መጫወት፡ ገንዘብ ካስገቡ በኋላ ለማውጣት ያስገቡትን ገንዘብ ቢያንስ ' + depWagerMult + 'x እጥፍ መጫወት (ለምሳሌ 100 ብር ካስገቡ ' + (100 * depWagerMult) + ' ብር ውርርድ) ያስፈልጋል።'
        ]
      },
      {
        id: 'bonus',
        icon: 'gift',
        accent: '#f5a623',
        titleEn: '3. Bonus & Referral Terms',
        titleAm: '3. የቦነስ እና የግብዣ ደንቦች',
        en: [
          'First Deposit Cashback: Complete your very first deposit (min ' + fdbMin + ' ETB) to receive +' + fdbPct + '% bonus cashback credit (' + wagerMult + 'x wagering applies).',
          'Invite Bonus: You earn ' + refBonus + ' ETB referral bonus only once when your invited friend completes their first approved deposit.',
          'Abuse, duplicate bank references, or multi-accounting results in bonus forfeiture.'
        ],
        am: [
          'የመጀመሪያ ተቀማጭ ቦነስ፡ በመጀመሪያ ተቀማጭዎ (' + fdbMin + '+ ብር) +' + fdbPct + '% የመጀመሪያ ተቀማጭ ካሽባክ ቦነስ (' + wagerMult + 'x ውርርድ) ያገኛሉ።',
          'የጓደኛ ግብዣ ቦነስ፡ የጋበዙት ሰው የመጀመሪያ ተቀማጭ ሲፈጽም ብቻ ' + refBonus + ' ብር ቦነስ ይገባልዎታል።',
          'የተደጋገመ የባንክ ሪፈረንስ ወይም ከአንድ በላይ አካውንት መጠቀም ቦነሱን ያሳጣል።'
        ]
      },
      {
        id: 'withdrawal',
        icon: 'cashout',
        accent: '#38bdf8',
        titleEn: '4. Withdrawal Limits & Verification Rules',
        titleAm: '4. የገንዘብ ማውጣት ገደቦች እና ማረጋገጫ ደንቦች',
        en: [
          'Withdrawal limits via Telebirr or CBE: Minimum ' + minWd + ' ETB, Maximum ' + maxWd.toLocaleString('en-US') + ' ETB per request.',
          'You must enter the exact First Name registered on your Telebirr or CBE account for automated SMS payout verification.',
          'Deposits above automatic limits or flagged accounts may undergo manual cashier review.'
        ],
        am: [
          'በTelebirr ወይም በCBE የማውጣት ገደብ፡ ዝቅተኛው ' + minWd + ' ብር፣ ከፍተኛው ' + maxWd.toLocaleString('en-US') + ' ብር በአንድ ጥያቄ ነው።',
          'ክፍያው በአውቶማቲክ SMS እንዲረጋገጥ በTelebirr ወይም CBE አካውንትዎ ላይ ያለውን ትክክለኛ የመጀመሪያ ስም (First Name) ማስገባት አለብዎት።',
          'ከፍተኛ መጠን ያላቸው ወይም ምልክት የተደረገባቸው ጥያቄዎች በካሺየር በእጅ ሊረጋገጡ ይችላሉ።'
        ]
      }
    ];
  }

  function renderTermsHtml(opts, langMode) {
    var mode = langMode === 'en' || langMode === 'am' ? langMode : 'both';
    var sections = getTermsSections(opts);
    return sections.map(function (sec) {
      var showEn = mode === 'both' || mode === 'en';
      var showAm = mode === 'both' || mode === 'am';
      var enHtml = showEn
        ? '<div class="terms-lang-block"><div class="terms-lang-tag">ENGLISH</div><ul class="terms-list">' +
          sec.en.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') +
          '</ul></div>'
        : '';
      var amHtml = showAm
        ? '<div class="terms-lang-block terms-lang-am"><div class="terms-lang-tag terms-lang-tag-am">አማርኛ</div><ul class="terms-list">' +
          sec.am.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') +
          '</ul></div>'
        : '';

      return (
        '<section id="terms-sec-' + esc(sec.id) + '" class="terms-card">' +
          '<div class="terms-card-head">' +
            '<div class="terms-card-ico" style="color:' + esc(sec.accent) + ';border-color:' + esc(sec.accent) + '44;background:' + esc(sec.accent) + '14;">' +
              getIconSvg(sec.icon) +
            '</div>' +
            '<div>' +
              (showEn ? '<div class="terms-card-title">' + esc(sec.titleEn) + '</div>' : '') +
              (showAm ? '<div class="terms-card-title-am">' + esc(sec.titleAm) + '</div>' : '') +
            '</div>' +
          '</div>' +
          enHtml + amHtml +
        '</section>'
      );
    }).join('');
  }

  return {
    buildBilingualMessages: buildBilingualMessages,
    getTermsSections: getTermsSections,
    renderTermsHtml: renderTermsHtml
  };
});
