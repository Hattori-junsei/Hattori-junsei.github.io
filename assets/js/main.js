(function () {
  const LANG_KEY = 'preferred-lang';
  const CHIPS_KEY = 'jh-poker-chips';
  const CLUE_KEY = 'jh-poker-clue-v2';
  const GATE_KEY = 'jh-backstage-unlocked-v2';
  const langToggle = document.getElementById('lang-toggle');
  const toastEl = document.getElementById('toast');
  let toastTimer = null;

  function getLang() {
    return document.body.getAttribute('data-lang') === 'en' ? 'en' : 'ja';
  }

  function setLanguage(lang) {
    const normalized = lang === 'en' ? 'en' : 'ja';
    document.body.setAttribute('data-lang', normalized);
    document.documentElement.setAttribute('lang', normalized);
    try {
      localStorage.setItem(LANG_KEY, normalized);
    } catch (_) {
      // Ignore storage errors
    }
    if (pokerState.overlay && !pokerState.overlay.hidden) {
      renderPoker();
    }
    if (typeof updateReplayDesc === 'function') {
      updateReplayDesc();
    }
  }

  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === 'en' || saved === 'ja') {
      setLanguage(saved);
    }
  } catch (_) {
    // Default stays 'ja'
  }

  if (langToggle) {
    langToggle.addEventListener('click', function () {
      setLanguage(getLang() === 'ja' ? 'en' : 'ja');
    });
  }

  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.classList.remove('show');
    }, 2200);
  }

  document.querySelectorAll('.copy-email-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      const email = btn.getAttribute('data-email');
      if (!email) return;
      const successMsg = getLang() === 'en' ? 'Copied email address' : 'メールアドレスをコピーしました';

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(email).then(
          function () { showToast(successMsg); },
          function () { window.location.href = 'mailto:' + email; }
        );
      } else {
        window.location.href = 'mailto:' + email;
      }
    });
  });

  // =========================================================
  // Easter Egg: Hidden 5-Card Draw Video Poker (Jacks or Better)
  // Triggers:
  //   1. Type "poker" anywhere on the page
  //   2. Konami Code (↑↑↓↓←→←→BA)
  //   3. Click "© 2026 Junsei Hattori" or "ポーカー"/"poker" 5 times
  // =========================================================
  const SUITS = ['♠', '♥', '♦', '♣'];
  const RANKS = [
    { v: 2, l: '2' }, { v: 3, l: '3' }, { v: 4, l: '4' }, { v: 5, l: '5' },
    { v: 6, l: '6' }, { v: 7, l: '7' }, { v: 8, l: '8' }, { v: 9, l: '9' },
    { v: 10, l: '10' }, { v: 11, l: 'J' }, { v: 12, l: 'Q' }, { v: 13, l: 'K' },
    { v: 14, l: 'A' }
  ];

  const HAND_NAMES = {
    royal:    { mult: 250, ja: 'ロイヤルフラッシュ', en: 'Royal Flush' },
    sflush:   { mult: 50,  ja: 'ストレートフラッシュ', en: 'Straight Flush' },
    four:     { mult: 25,  ja: 'フォーカード', en: 'Four of a Kind' },
    full:     { mult: 9,   ja: 'フルハウス', en: 'Full House' },
    flush:    { mult: 6,   ja: 'フラッシュ', en: 'Flush' },
    straight: { mult: 4,   ja: 'ストレート', en: 'Straight' },
    three:    { mult: 3,   ja: 'スリーカード', en: 'Three of a Kind' },
    twopair:  { mult: 2,   ja: 'ツーペア', en: 'Two Pair' },
    jacks:    { mult: 1,   ja: 'ジャックス・オア・ベター', en: 'Jacks or Better' },
    none:     { mult: 0,   ja: '役なし', en: 'No Pair' }
  };

  function loadChips() {
    try {
      const n = parseInt(localStorage.getItem(CHIPS_KEY), 10);
      return Number.isFinite(n) && n >= 0 ? n : 1000;
    } catch (_) {
      return 1000;
    }
  }

  function saveChips(n) {
    try {
      localStorage.setItem(CHIPS_KEY, String(n));
    } catch (_) {
      // ignore
    }
  }

  function hasWonClue() {
    try {
      return localStorage.getItem(CLUE_KEY) === '1';
    } catch (_) {
      return false;
    }
  }

  function markWonClue() {
    try {
      localStorage.setItem(CLUE_KEY, '1');
    } catch (_) {
      // ignore
    }
  }

  const pokerState = {
    overlay: null,
    chips: loadChips(),
    bet: 50,
    phase: 'idle', // 'idle' | 'dealt' | 'done'
    deck: [],
    hand: [],
    held: [false, false, false, false, false],
    resultKey: null,
    lastWin: 0,
    clueUnlocked: hasWonClue()
  };

  function createShuffledDeck() {
    const deck = [];
    for (let s = 0; s < SUITS.length; s++) {
      for (let r = 0; r < RANKS.length; r++) {
        deck.push({ suit: SUITS[s], rank: RANKS[r].v, label: RANKS[r].l });
      }
    }
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = deck[i];
      deck[i] = deck[j];
      deck[j] = tmp;
    }
    return deck;
  }

  function evaluateHand(cards) {
    const ranks = cards.map(function (c) { return c.rank; }).sort(function (a, b) { return a - b; });
    const isFlush = cards.every(function (c) { return c.suit === cards[0].suit; });

    const counts = {};
    ranks.forEach(function (r) { counts[r] = (counts[r] || 0) + 1; });
    const uniqueRanks = Object.keys(counts).map(Number).sort(function (a, b) { return a - b; });
    const freq = Object.values(counts).sort(function (a, b) { return b - a; });

    const isWheel = uniqueRanks.length === 5 &&
      uniqueRanks[0] === 2 && uniqueRanks[1] === 3 && uniqueRanks[2] === 4 &&
      uniqueRanks[3] === 5 && uniqueRanks[4] === 14;
    const isStraight = uniqueRanks.length === 5 && ((uniqueRanks[4] - uniqueRanks[0] === 4) || isWheel);
    const isRoyal = isFlush && uniqueRanks.length === 5 && uniqueRanks[0] === 10 && uniqueRanks[4] === 14;

    if (isRoyal) return 'royal';
    if (isFlush && isStraight) return 'sflush';
    if (freq[0] === 4) return 'four';
    if (freq[0] === 3 && freq[1] === 2) return 'full';
    if (isFlush) return 'flush';
    if (isStraight) return 'straight';
    if (freq[0] === 3) return 'three';
    if (freq[0] === 2 && freq[1] === 2) return 'twopair';
    if (freq[0] === 2) {
      const pairRank = Number(Object.keys(counts).find(function (k) { return counts[k] === 2; }));
      if (pairRank >= 11) return 'jacks';
    }
    return 'none';
  }

  function buildPokerModal() {
    if (pokerState.overlay) return;
    const overlay = document.createElement('div');
    overlay.className = 'poker-overlay';
    overlay.hidden = true;
    overlay.innerHTML =
      '<div class="poker-modal" role="dialog" aria-modal="true" aria-label="Secret Poker Table">' +
        '<div class="poker-head">' +
          '<h3 class="poker-title">♠ Secret Table — 5-Card Draw</h3>' +
          '<button type="button" class="poker-close" aria-label="Close">&times;</button>' +
        '</div>' +
        '<div class="poker-body">' +
          '<div class="poker-stats">' +
            '<span class="poker-chips"></span>' +
            '<div class="poker-bets">' +
              '<button type="button" class="poker-bet-btn" data-bet="10">10</button>' +
              '<button type="button" class="poker-bet-btn" data-bet="50">50</button>' +
              '<button type="button" class="poker-bet-btn" data-bet="100">100</button>' +
            '</div>' +
          '</div>' +
          '<div class="poker-payouts">' +
            '<span>RF ×250</span><span>SF ×50</span><span>4K ×25</span><span>FH ×9</span>' +
            '<span>FL ×6</span><span>ST ×4</span><span>3K ×3</span><span>2P ×2</span><span>J+ ×1</span>' +
          '</div>' +
          '<div class="poker-cards"></div>' +
          '<div class="poker-status"></div>' +
          '<div class="poker-controls">' +
            '<button type="button" class="poker-btn poker-main-btn">DEAL</button>' +
            '<button type="button" class="poker-btn poker-btn-ghost poker-reset-btn" hidden>REBUY (+1000)</button>' +
          '</div>' +
        '</div>' +
      '</div>';

    document.body.appendChild(overlay);
    pokerState.overlay = overlay;

    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) closePoker();
    });
    overlay.querySelector('.poker-close').addEventListener('click', closePoker);

    overlay.querySelectorAll('.poker-bet-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (pokerState.phase === 'dealt') return;
        pokerState.bet = Number(btn.getAttribute('data-bet'));
        renderPoker();
      });
    });

    overlay.querySelector('.poker-main-btn').addEventListener('click', function () {
      if (pokerState.phase === 'dealt') {
        drawCards();
      } else {
        dealCards();
      }
    });

    overlay.querySelector('.poker-reset-btn').addEventListener('click', function () {
      pokerState.chips = 1000;
      saveChips(pokerState.chips);
      pokerState.phase = 'idle';
      pokerState.hand = [];
      pokerState.resultKey = null;
      renderPoker();
    });
  }

  function dealCards() {
    if (pokerState.chips < pokerState.bet) {
      if (pokerState.chips >= 10) {
        pokerState.bet = 10;
      } else {
        renderPoker();
        return;
      }
    }
    pokerState.chips -= pokerState.bet;
    saveChips(pokerState.chips);
    pokerState.deck = createShuffledDeck();
    pokerState.hand = pokerState.deck.splice(0, 5);
    pokerState.held = [false, false, false, false, false];
    pokerState.phase = 'dealt';
    pokerState.resultKey = null;
    pokerState.lastWin = 0;
    renderPoker();
  }

  function drawCards() {
    for (let i = 0; i < 5; i++) {
      if (!pokerState.held[i]) {
        pokerState.hand[i] = pokerState.deck.shift();
      }
    }
    const key = evaluateHand(pokerState.hand);
    const mult = HAND_NAMES[key].mult;
    const win = pokerState.bet * mult;
    pokerState.resultKey = key;
    pokerState.lastWin = win;
    pokerState.chips += win;
    if (HAND_NAMES[key].mult >= 2 || pokerState.chips >= 1200) {
      pokerState.clueUnlocked = true;
      markWonClue();
    }
    saveChips(pokerState.chips);
    pokerState.phase = 'done';
    renderPoker();
  }

  function renderPoker() {
    if (!pokerState.overlay) return;
    const lang = getLang();
    const chipsEl = pokerState.overlay.querySelector('.poker-chips');
    const cardsEl = pokerState.overlay.querySelector('.poker-cards');
    const statusEl = pokerState.overlay.querySelector('.poker-status');
    const mainBtn = pokerState.overlay.querySelector('.poker-main-btn');
    const resetBtn = pokerState.overlay.querySelector('.poker-reset-btn');

    chipsEl.textContent = (lang === 'en' ? 'CHIPS: ' : 'チップ: ') + pokerState.chips + '  (BET ' + pokerState.bet + ')';

    pokerState.overlay.querySelectorAll('.poker-bet-btn').forEach(function (btn) {
      const val = Number(btn.getAttribute('data-bet'));
      btn.classList.toggle('active', val === pokerState.bet);
      btn.disabled = pokerState.phase === 'dealt';
    });

    cardsEl.innerHTML = '';
    for (let i = 0; i < 5; i++) {
      const cardEl = document.createElement('button');
      cardEl.type = 'button';
      if (pokerState.hand.length === 0) {
        cardEl.className = 'pcard back';
        cardEl.disabled = true;
      } else {
        const c = pokerState.hand[i];
        const isRed = c.suit === '♥' || c.suit === '♦';
        cardEl.className = 'pcard' + (isRed ? ' red' : '') + (pokerState.held[i] ? ' held' : '');
        cardEl.innerHTML =
          (pokerState.held[i] ? '<span class="pcard-hold">HOLD</span>' : '') +
          '<span class="pcard-rank">' + c.label + '</span>' +
          '<span class="pcard-suit">' + c.suit + '</span>';
        cardEl.disabled = pokerState.phase !== 'dealt';
        (function (idx) {
          cardEl.addEventListener('click', function () {
            if (pokerState.phase !== 'dealt') return;
            pokerState.held[idx] = !pokerState.held[idx];
            renderPoker();
          });
        })(i);
      }
      cardsEl.appendChild(cardEl);
    }

    statusEl.className = 'poker-status';
    if (pokerState.phase === 'idle') {
      statusEl.textContent = lang === 'en'
        ? 'Press DEAL to start a 5-card draw hand.'
        : 'DEAL を押して5カードドローを開始してください。';
    } else if (pokerState.phase === 'dealt') {
      statusEl.textContent = lang === 'en'
        ? 'Click cards to HOLD, then press DRAW.'
        : '残したいカードをクリックして HOLD し、DRAW を押してください。';
    } else if (pokerState.phase === 'done' && pokerState.resultKey) {
      const info = HAND_NAMES[pokerState.resultKey];
      const name = lang === 'en' ? info.en : info.ja;
      if (pokerState.lastWin > 0) {
        statusEl.classList.add('win');
        statusEl.textContent = name + ' !  +' + pokerState.lastWin + (lang === 'en' ? ' chips' : ' チップ');
      } else {
        statusEl.textContent = name;
      }
    }

    mainBtn.textContent = pokerState.phase === 'dealt' ? 'DRAW' : 'DEAL';
    const isBroke = pokerState.phase !== 'dealt' && pokerState.chips < 10;
    mainBtn.hidden = isBroke;
    resetBtn.hidden = !isBroke;
  }

  function openPoker() {
    buildPokerModal();
    pokerState.overlay.hidden = false;
    renderPoker();
  }

  function closePoker() {
    if (pokerState.overlay) {
      pokerState.overlay.hidden = true;
    }
  }

  // Trigger 1 & 2: Keyboard ("poker" or Konami Code) + Esc to close
  const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
  let konamiIdx = 0;
  let typedBuf = '';

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && pokerState.overlay && !pokerState.overlay.hidden) {
      closePoker();
      return;
    }
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;

    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (k === KONAMI[konamiIdx]) {
      konamiIdx++;
      if (konamiIdx === KONAMI.length) {
        konamiIdx = 0;
        openPoker();
      }
    } else {
      konamiIdx = k === KONAMI[0] ? 1 : 0;
    }

    if (e.key.length === 1) {
      typedBuf = (typedBuf + e.key.toLowerCase()).slice(-9);
      if (typedBuf.endsWith('poker')) {
        typedBuf = '';
        openPoker();
      } else if (typedBuf.endsWith('secret') || typedBuf.endsWith('backstage')) {
        typedBuf = '';
        window.location.href = 'secret.html';
      }
    }
  });

  // Trigger 3: Click ".secret-trigger" 5 times within 4 seconds (with playful countdown toast)
  document.querySelectorAll('.secret-trigger').forEach(function (el) {
    let clicks = 0;
    let resetTimer = null;
    el.addEventListener('click', function () {
      clicks++;
      clearTimeout(resetTimer);
      const remaining = 5 - clicks;
      if (remaining <= 0) {
        clicks = 0;
        openPoker();
      } else {
        const lang = getLang();
        if (clicks === 1) {
          showToast(
            lang === 'en'
              ? '♠ Something is hidden here... (4 more taps, or type "poker")'
              : '♠ 何か隠れているようです…（あと4回タップ、または "poker" と入力）'
          );
        } else {
          showToast(
            lang === 'en'
              ? '♠ ' + remaining + ' more...'
              : '♠ あと' + remaining + '回…'
          );
        }
        resetTimer = setTimeout(function () { clicks = 0; }, 4000);
      }
    });
  });

  // Backstage trigger: tap "Updated Dec 2026" 5 times (separate from Poker)
  document.querySelectorAll('.footer-updated').forEach(function (el) {
    let taps = 0;
    let tapTimer = null;
    el.addEventListener('click', function (e) {
      if (e.target && e.target.classList.contains('secret-hint')) return;
      taps++;
      clearTimeout(tapTimer);
      if (taps >= 5) {
        taps = 0;
        window.location.href = 'secret.html';
      } else {
        tapTimer = setTimeout(function () { taps = 0; }, 3000);
      }
    });
  });

  document.querySelectorAll('.secret-open-poker').forEach(function (btn) {
    btn.addEventListener('click', openPoker);
  });

  // Interactive Replay Preview (experiments.html)
  const replayTabs = document.querySelectorAll('#replay-tabs .replay-tab');
  const replayFrame = document.getElementById('replay-frame');
  const replayDesc = document.getElementById('replay-desc');
  const replayOpenLink = document.getElementById('replay-open-link');

  function updateReplayDesc() {
    if (!replayDesc || !replayTabs.length) return;
    const activeTab = document.querySelector('#replay-tabs .replay-tab.active') || replayTabs[0];
    if (!activeTab) return;
    const key = getLang() === 'en' ? 'data-desc-en' : 'data-desc-ja';
    replayDesc.textContent = activeTab.getAttribute(key) || '';
  }

  if (replayTabs.length && replayFrame) {
    replayTabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        replayTabs.forEach(function (t) {
          t.classList.remove('active');
          t.setAttribute('aria-selected', 'false');
        });
        tab.classList.add('active');
        tab.setAttribute('aria-selected', 'true');
        const src = tab.getAttribute('data-src');
        if (src) {
          replayFrame.src = src;
          if (replayOpenLink) replayOpenLink.href = src;
        }
        updateReplayDesc();
      });
    });
    updateReplayDesc();
  }

  // Experiment Report Sub-tabs (experiments.html)
  const reportTabs = document.querySelectorAll('#report-tabs .replay-tab');
  const reportPanels = document.querySelectorAll('.report-panel');

  function selectReport(id, pushHash) {
    if (!reportTabs.length || !reportPanels.length) return;
    let matched = false;
    reportPanels.forEach(function (panel) {
      const isTarget = panel.id === id;
      panel.hidden = !isTarget;
      if (isTarget) matched = true;
    });
    if (!matched && reportPanels[0]) {
      reportPanels[0].hidden = false;
      id = reportPanels[0].id;
    }
    reportTabs.forEach(function (tab) {
      const isTarget = tab.getAttribute('data-report') === id;
      tab.classList.toggle('active', isTarget);
      tab.setAttribute('aria-selected', String(isTarget));
    });
    if (pushHash && history.replaceState) {
      history.replaceState(null, '', '#' + id);
    }
  }

  if (reportTabs.length && reportPanels.length) {
    reportTabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        const id = tab.getAttribute('data-report');
        if (id) selectReport(id, true);
      });
    });

    const initialHash = window.location.hash ? window.location.hash.slice(1) : '';
    const validIds = ['edora', 'burgundy', 'splendor', 'vulture', 'skullking', 'azul'];
    if (validIds.indexOf(initialHash) !== -1) {
      selectReport(initialHash, false);
    }
  }

  // Backstage Lock Gate (secret.html)
  const gateSection = document.getElementById('secret-gate');
  const contentSection = document.getElementById('secret-content');
  const gateForm = document.getElementById('secret-gate-form');
  const gateInput = document.getElementById('secret-pass-input');
  const gateMsg = document.getElementById('secret-gate-msg');

  function hashPass(str) {
    let h = 5381;
    for (let i = 0; i < str.length; i++) {
      h = ((h * 31) + str.charCodeAt(i)) >>> 0;
    }
    return h;
  }

  function unlockBackstage() {
    if (gateSection) gateSection.hidden = true;
    if (contentSection) contentSection.hidden = false;
    try {
      localStorage.setItem(GATE_KEY, '1');
    } catch (_) {
      // ignore
    }
  }

  if (gateSection && contentSection) {
    let alreadyUnlocked = false;
    try {
      alreadyUnlocked = localStorage.getItem(GATE_KEY) === '1';
    } catch (_) {
      alreadyUnlocked = false;
    }
    if (alreadyUnlocked) {
      unlockBackstage();
    } else if (gateForm && gateInput) {
      gateForm.addEventListener('submit', function (e) {
        e.preventDefault();
        const val = gateInput.value.trim().toLowerCase();
        if (hashPass(val) === 632267946) {
          unlockBackstage();
        } else if (gateMsg) {
          gateMsg.textContent = getLang() === 'en'
            ? 'Wrong passcode. Inspect the source of About, Research, and Stylesheet.'
            : '鍵が違うようだ… 自己紹介ページ・研究ページ・CSS のソースを探してみよう。';
          gateInput.select();
        }
      });
    }
  }

  // Expose evaluator only for optional console inspection
  window.__openSecretPoker = openPoker;
  console.log('%c♠ [0/3] The table is waiting. Look deeper.', 'color:#1f4e43;font-family:monospace;');
})();
