/* ============================================================
   TypeRocket Kids – game.js  v2.0  (FULL DYNAMIC ENGINE)
   ============================================================ */

// ─────────────────────────────────────────────────────────────
//  WORD BANK
// ─────────────────────────────────────────────────────────────
const WORDS = {
  easy: {
    Animals: ['cat','dog','hen','cow','pig','bee','ant','fox','owl','bat','rat','cub'],
    Colors:  ['red','blue','pink','gold','lime','teal','rose','gray'],
    Food:    ['egg','milk','pie','cake','rice','corn','fish','meat','jam','nut'],
    Nature:  ['sun','moon','star','leaf','tree','rain','snow','lake','sea','fog'],
    Fun:     ['joy','fun','wow','play','jump','run','hop','skip','spin','zoom'],
  },
  medium: {
    Animals: ['tiger','eagle','shark','horse','zebra','panda','koala','llama','otter','bison'],
    Colors:  ['purple','orange','yellow','silver','crimson','violet','indigo','scarlet'],
    Food:    ['pizza','mango','grape','bread','pasta','donut','salad','melon','tacos','curry'],
    Nature:  ['cloud','storm','river','ocean','forest','desert','island','canyon','comet','frost'],
    Space:   ['star','comet','orbit','lunar','solar','saturn','galaxy','rocket','meteor','nebula'],
  },
  hard: {
    Science:  ['gravity','element','crystal','photon','quantum','proton','neutron','nucleus'],
    Geography:['volcano','tsunami','plateau','equator','climate','glacier','canyon','tectonic'],
    Math:     ['fraction','decimal','algebra','integer','formula','theorem','polygon','equation'],
    Fun:      ['champion','adventure','lightning','fantastic','keyboard','universe','alphabet'],
    Tech:     ['program','network','browser','digital','gadget','android','monitor','wireless'],
  },
};

// ─────────────────────────────────────────────────────────────
//  STATE
// ─────────────────────────────────────────────────────────────
const G = {
  mode: 'car', diff: 'easy', level: 1,
  score: 0, lives: 3, wordsDone: 0, wordsPerLevel: 10,
  currentWord: '', currentCat: '',
  timer: 15, timerRAF: null, timerStart: null,
  paused: false, active: false,
  combo: 0, bestCombo: 0,
  startTime: null,
  totalWords: 0, totalChars: 0, correctChars: 0,
  dashSpeed: 0.8,           // seconds per dash cycle
  planeTopPct: 50,          // current plane y%
  carLeftPx: 80,            // current car x
};

// ─────────────────────────────────────────────────────────────
//  HELPERS
// ─────────────────────────────────────────────────────────────
const $ = id => document.getElementById(id);
const SCREENS = { welcome: $('welcome-screen'), game: $('game-screen'), result: $('result-screen') };

function showScreen(name) {
  for (const [k, el] of Object.entries(SCREENS)) {
    el.style.display = 'none';
    el.classList.remove('active');
    el.style.opacity = '0';
  }
  const t = SCREENS[name];
  t.style.display = 'flex';
  requestAnimationFrame(() => { t.classList.add('active'); t.style.opacity = '1'; });
}

// ─────────────────────────────────────────────────────────────
//  WELCOME SCREEN
// ─────────────────────────────────────────────────────────────
function setDiff(d) {
  G.diff = d;
  document.querySelectorAll('.diff-btn').forEach(b => b.classList.remove('active'));
  $('diff-' + d).classList.add('active');
}

function selectMode(mode) {
  G.mode = mode;
  startGame();
}

function refreshHS() {
  $('hs-val').textContent = localStorage.getItem('typerocket_hs') || 0;
}

// ─────────────────────────────────────────────────────────────
//  GAME START / RESET
// ─────────────────────────────────────────────────────────────
function startGame() {
  Object.assign(G, {
    score: 0, lives: 3, wordsDone: 0,
    combo: 0, bestCombo: 0,
    totalWords: 0, totalChars: 0, correctChars: 0,
    startTime: Date.now(), active: true, paused: false,
    carLeftPx: 80, planeTopPct: 75,
    dashSpeed: G.diff === 'hard' ? 0.5 : G.diff === 'medium' ? 0.65 : 0.85,
  });

  showScreen('game');
  applyTheme();
  updateHUD();
  renderLives();
  renderProgress();
  spawnTrees();
  setDashSpeed(G.dashSpeed);

  // reset vehicles
  $('car-wrap').style.left   = G.carLeftPx + 'px';
  $('car-wrap').style.bottom = '95px';
  $('plane-wrap').style.top  = G.planeTopPct + '%';
  $('fuel-bar').style.width  = '100%';
  $('alt-bar').style.width   = '25%';

  nextWord();
  $('type-input').focus();
}

function applyTheme() {
  const isCar = G.mode === 'car';
  $('car-scene').classList.toggle('hidden', !isCar);
  $('plane-scene').classList.toggle('hidden', isCar);

  const fill = $('progress-fill');
  fill.className = 'progress-fill' + (isCar ? '' : ' plane-fill');

  const tfg = $('t-fg');
  tfg.style.stroke = isCar ? '#ffcc00' : '#3ec6ff';

  $('type-input').style.caretColor = isCar ? '#ffcc00' : '#3ec6ff';
}

// ─────────────────────────────────────────────────────────────
//  ROAD DASH SPEED (controlled via CSS animation-duration)
// ─────────────────────────────────────────────────────────────
function setDashSpeed(secs) {
  document.querySelectorAll('.dash').forEach(d => {
    d.style.animationDuration = secs + 's';
  });
}

// ─────────────────────────────────────────────────────────────
//  TREES
// ─────────────────────────────────────────────────────────────
const TREE_EMOJIS = ['🌲','🌳','🌴','🌵'];
function spawnTrees() {
  const row = $('tree-row');
  row.innerHTML = '';
  for (let i = 0; i < 8; i++) {
    const t = document.createElement('div');
    t.className = 'tree';
    t.textContent = TREE_EMOJIS[Math.floor(Math.random() * TREE_EMOJIS.length)];
    const dur = 5 + Math.random() * 6;
    const delay = -(Math.random() * dur);
    t.style.cssText = `--ts:${dur}s; animation-delay:${delay}s;`;
    row.appendChild(t);
  }
}

// ─────────────────────────────────────────────────────────────
//  WORD SYSTEM
// ─────────────────────────────────────────────────────────────
function pickWord() {
  const bank = WORDS[G.diff];
  const cats = Object.keys(bank);
  const cat  = cats[Math.floor(Math.random() * cats.length)];
  const arr  = bank[cat];
  return { word: arr[Math.floor(Math.random() * arr.length)], cat };
}

function nextWord() {
  cancelAnimationFrame(G.timerRAF);
  $('type-input').value = '';
  $('type-input').className = 'type-input';
  hideCombo();

  const { word, cat } = pickWord();
  G.currentWord = word;
  G.currentCat  = cat;

  renderLetters(word, '');
  $('word-cat').textContent = '📦 ' + cat;

  const maxSecs = { easy: 18, medium: 13, hard: 9 }[G.diff];
  G.timer = maxSecs;
  renderTimerUI(maxSecs, maxSecs);
  startTimer(maxSecs);
}

// ─────────────────────────────────────────────────────────────
//  LETTER BOXES
// ─────────────────────────────────────────────────────────────
function renderLetters(word, typed) {
  const row = $('letters-row');
  row.innerHTML = '';
  for (let i = 0; i < word.length; i++) {
    const box = document.createElement('div');
    box.className = 'letter-box';
    box.textContent = word[i];
    if (i < typed.length) {
      box.classList.add(typed[i] === word[i] ? 'correct' : 'incorrect');
    } else if (i === typed.length) {
      box.classList.add('active');
    }
    row.appendChild(box);
  }
}

// ─────────────────────────────────────────────────────────────
//  TIMER (requestAnimationFrame for smoothness)
// ─────────────────────────────────────────────────────────────
function startTimer(max) {
  G.timerStart = performance.now();
  function tick() {
    if (!G.active || G.paused) { G.timerRAF = requestAnimationFrame(tick); return; }
    const elapsed = (performance.now() - G.timerStart) / 1000;
    const remaining = Math.max(0, max - elapsed);
    renderTimerUI(remaining, max);
    if (remaining <= 0) { onMiss(); return; }
    G.timerRAF = requestAnimationFrame(tick);
  }
  G.timerRAF = requestAnimationFrame(tick);
}

function renderTimerUI(cur, max) {
  const pct = cur / max;
  const offset = 264 * (1 - pct);
  const fg = $('t-fg');
  fg.style.strokeDashoffset = offset;
  fg.style.stroke = pct > .5 ? '#ffcc00' : pct > .25 ? '#ff9d00' : '#f87171';
  $('timer-num').textContent = Math.ceil(Math.max(0, cur));
}

// ─────────────────────────────────────────────────────────────
//  INPUT HANDLER
// ─────────────────────────────────────────────────────────────
$('type-input').addEventListener('input', function () {
  if (!G.active || G.paused) return;
  const typed = this.value.toLowerCase();
  const word  = G.currentWord;

  renderLetters(word, typed);
  G.totalChars++;

  if (typed === word) {
    onCorrect(typed);
  } else {
    // partial check – flash red if any wrong letter
    const bad = [...typed].some((c, i) => c !== word[i]);
    this.className = bad ? 'type-input incorrect-glow' : 'type-input';
  }
});

// ─────────────────────────────────────────────────────────────
//  CORRECT WORD
// ─────────────────────────────────────────────────────────────
function onCorrect(typed) {
  if (!G.active) return;
  cancelAnimationFrame(G.timerRAF);

  G.correctChars += typed.length;
  G.combo++;
  if (G.combo > G.bestCombo) G.bestCombo = G.combo;
  G.wordsDone++;
  G.totalWords++;

  const timeBonus  = Math.max(0, Math.ceil(G.timer) * 6);
  const diffMult   = { easy:1, medium:1.6, hard:2.4 }[G.diff];
  const comboBonus = G.combo >= 3 ? G.combo * 12 : 0;
  const pts = Math.round((12 + timeBonus + comboBonus) * diffMult);
  G.score += pts;

  // Visual feedback
  $('type-input').className = 'type-input correct-glow';
  spawnHitFlash();
  spawnScorePop('+' + pts);
  spawnBurst();

  // Combo message
  if (G.combo >= 2) showCombo();

  // Advance vehicles
  advanceVehicle();
  updateHUD();
  renderProgress();
  updateBars();

  // Speed up road on combo
  if (G.combo >= 3) {
    const boost = Math.max(0.3, G.dashSpeed - G.combo * 0.04);
    setDashSpeed(boost);
  }

  setTimeout(() => {
    if (!G.active) return;
    if (G.wordsDone >= G.wordsPerLevel) levelComplete();
    else nextWord();
  }, 400);
}

// ─────────────────────────────────────────────────────────────
//  MISS
// ─────────────────────────────────────────────────────────────
function onMiss() {
  if (!G.active) return;
  cancelAnimationFrame(G.timerRAF);

  G.lives--;
  G.combo = 0;
  setDashSpeed(G.dashSpeed); // reset speed

  $('type-input').className = 'type-input incorrect-glow';
  spawnMissFlash();
  shakeScreen();

  if (G.mode === 'car') {
    $('car-wrap').classList.add('shaking');
    setTimeout(() => $('car-wrap').classList.remove('shaking'), 400);
  } else {
    $('plane-wrap').classList.add('plane-miss');
    setTimeout(() => $('plane-wrap').classList.remove('plane-miss'), 600);
  }

  renderLives();
  if (G.lives <= 0) { gameOver(); return; }
  setTimeout(() => { if (G.active) nextWord(); }, 600);
}

// ─────────────────────────────────────────────────────────────
//  VEHICLE MOVEMENT
// ─────────────────────────────────────────────────────────────
function advanceVehicle() {
  const pct = G.wordsDone / G.wordsPerLevel;

  if (G.mode === 'car') {
    // car moves right; max is 65% of screen width
    const maxRight = window.innerWidth * 0.65;
    G.carLeftPx = 80 + pct * (maxRight - 80);
    $('car-wrap').style.left = G.carLeftPx + 'px';

    // Boost animation
    $('car-wrap').classList.remove('boosting');
    void $('car-wrap').offsetWidth; // reflow
    $('car-wrap').classList.add('boosting');
    setTimeout(() => $('car-wrap').classList.remove('boosting'), 400);

  } else {
    // Plane flies UP as words are typed
    const minTop = 8;   // near top
    const maxTop = 75;  // near bottom
    G.planeTopPct = maxTop - pct * (maxTop - minTop);
    $('plane-wrap').style.top = G.planeTopPct + '%';

    // Boost animation
    $('plane-wrap').classList.remove('plane-boost');
    void $('plane-wrap').offsetWidth;
    $('plane-wrap').classList.add('plane-boost');
    setTimeout(() => $('plane-wrap').classList.remove('plane-boost'), 600);

    // Puff clouds behind plane
    spawnBoostPuff();
  }
}

function updateBars() {
  const pct = G.wordsDone / G.wordsPerLevel;
  if (G.mode === 'car') {
    // fuel depletes
    $('fuel-bar').style.width = Math.max(0, (1 - pct) * 100) + '%';
  } else {
    // altitude rises
    $('alt-bar').style.width = (20 + pct * 80) + '%';
  }
}

// Puff behind plane on boost
function spawnBoostPuff() {
  const plane = $('plane-wrap');
  const rect  = plane.getBoundingClientRect();
  for (let i = 0; i < 3; i++) {
    setTimeout(() => {
      const el = document.createElement('div');
      el.className = 'boost-puff';
      const size = 20 + Math.random() * 30;
      el.style.cssText = `
        width:${size}px; height:${size}px;
        left:${rect.left - size - Math.random()*30}px;
        top:${rect.top + rect.height/2 - size/2 + (Math.random()-0.5)*20}px;
      `;
      document.body.appendChild(el);
      setTimeout(() => el.remove(), 900);
    }, i * 80);
  }
}

// ─────────────────────────────────────────────────────────────
//  HUD UPDATES
// ─────────────────────────────────────────────────────────────
function updateHUD() {
  $('score-display').textContent = G.score;
  $('level-display').textContent = G.level;
}
function renderLives() {
  let s = '';
  for (let i = 0; i < 3; i++) s += (i < G.lives ? '❤️' : '🖤') + (i < 2 ? ' ' : '');
  $('lives-display').textContent = s;
}
function renderProgress() {
  const pct = (G.wordsDone / G.wordsPerLevel) * 100;
  $('progress-fill').style.width = pct + '%';
  $('progress-txt').textContent  = `${G.wordsDone} / ${G.wordsPerLevel}`;
}

// ─────────────────────────────────────────────────────────────
//  COMBO DISPLAY
// ─────────────────────────────────────────────────────────────
function showCombo() {
  const el = $('combo-strip');
  const msgs = {
    2: '⚡ NICE! ×2',  3: '🔥 HOT! ×3',  4: '💥 COMBO ×4',
    5: '🚀 BLAZING ×5', 6: '🌟 SUPER ×6', 7: '👑 GODLIKE ×' + G.combo,
  };
  el.textContent = msgs[Math.min(G.combo, 7)] || `👑 ×${G.combo} UNSTOPPABLE!`;
  el.style.display = 'block';
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = 'combo-rise .4s ease';
  clearTimeout(G._comboTimeout);
  G._comboTimeout = setTimeout(hideCombo, 1500);
}
function hideCombo() { $('combo-strip').style.display = 'none'; }

// ─────────────────────────────────────────────────────────────
//  PARTICLE EFFECTS
// ─────────────────────────────────────────────────────────────
function spawnScorePop(text) {
  const el = document.createElement('div');
  el.className = 'score-pop';
  el.textContent = text;
  el.style.left = 35 + Math.random() * 30 + '%';
  el.style.top  = 55 + Math.random() * 8 + '%';
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1300);
}

function spawnBurst() {
  const input = $('type-input');
  const rect  = input.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top;
  const colors = ['#ffcc00','#ff4f39','#4ade80','#3ec6ff','#c084fc','#f87171'];
  for (let i = 0; i < 14; i++) {
    const el = document.createElement('div');
    el.className = 'burst-particle';
    const angle = (Math.random() * Math.PI * 2);
    const dist  = 50 + Math.random() * 90;
    el.style.cssText = `
      left:${cx}px; top:${cy}px;
      background:${colors[Math.floor(Math.random() * colors.length)]};
      --tx:${Math.cos(angle)*dist}px;
      --ty:${Math.sin(angle)*dist}px;
      --bd2:${0.5 + Math.random() * 0.5}s;
      width:${5 + Math.random()*7}px;
      height:${5 + Math.random()*7}px;
    `;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1100);
  }
}

function spawnHitFlash() {
  const el = document.createElement('div');
  el.className = 'hit-flash';
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 300);
}

function spawnMissFlash() {
  const el = document.createElement('div');
  el.className = 'miss-flash';
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 400);
}

function shakeScreen() {
  document.body.classList.remove('screen-shake');
  void document.body.offsetWidth;
  document.body.classList.add('screen-shake');
  setTimeout(() => document.body.classList.remove('screen-shake'), 350);
}

// ─────────────────────────────────────────────────────────────
//  LEVEL COMPLETE / GAME OVER
// ─────────────────────────────────────────────────────────────
function levelComplete() {
  G.active = false;
  cancelAnimationFrame(G.timerRAF);

  const elapsed = (Date.now() - G.startTime) / 60000;
  const wpm = Math.round(G.totalWords / Math.max(elapsed, 0.017));
  const acc = G.totalChars ? Math.round(G.correctChars / G.totalChars * 100) : 100;

  let stars = 1;
  if (acc >= 80 && G.lives >= 2) stars = 2;
  if (acc >= 92 && G.lives === 3) stars = 3;

  const hs = parseInt(localStorage.getItem('typerocket_hs') || 0);
  if (G.score > hs) localStorage.setItem('typerocket_hs', G.score);

  const MSGS = [
    ['Keep practicing! 💪', 'Not bad! Try again for more stars! 🌟', 'Good effort! 🎯'],
    ['Well done! 👏', 'Great typing! You\'re improving! 🚀', 'Awesome! 🎊'],
    ['PERFECT! 🌟', 'You\'re a typing wizard! 🧙‍♂️', 'INCREDIBLE! Are you a pro?! 🏆'],
  ];
  const pool = MSGS[stars - 1];
  const msg  = pool[Math.floor(Math.random() * pool.length)];

  showResult({
    emoji: stars===3?'🎉':stars===2?'🎊':'😊',
    title: `Level ${G.level} Complete!`,
    score: G.score, acc, wpm, combo: G.bestCombo,
    stars, msg, isGameOver: false,
  });
}

function gameOver() {
  G.active = false;
  cancelAnimationFrame(G.timerRAF);
  const elapsed = (Date.now() - G.startTime) / 60000;
  const wpm = Math.round(G.totalWords / Math.max(elapsed, 0.017));
  const acc = G.totalChars ? Math.round(G.correctChars / G.totalChars * 100) : 0;

  showResult({
    emoji: '😢', title: 'Game Over!',
    score: G.score, acc, wpm, combo: G.bestCombo,
    stars: 0, msg: 'Don\'t give up — try again! 💪',
    isGameOver: true,
  });
}

function showResult({ emoji, title, score, acc, wpm, combo, stars, msg, isGameOver }) {
  $('res-emoji').textContent = emoji;
  $('res-title').textContent = title;
  $('res-score').textContent = score;
  $('res-acc').textContent   = acc + '%';
  $('res-wpm').textContent   = wpm;
  $('res-combo').textContent  = combo + '×';
  $('res-msg').textContent   = msg;
  $('btn-next').style.display = isGameOver ? 'none' : 'inline-block';

  ['rs1','rs2','rs3'].forEach((id, i) => {
    const el = $(id);
    el.classList.remove('lit');
    if (i < stars) setTimeout(() => el.classList.add('lit'), 350 + i * 220);
  });

  showScreen('result');
  launchConfetti(stars);
}

// ─────────────────────────────────────────────────────────────
//  CONFETTI
// ─────────────────────────────────────────────────────────────
function launchConfetti(stars) {
  const c = $('result-particles');
  c.innerHTML = '';
  if (!stars) return;
  const COLORS = ['#ff4f39','#ffcc00','#4ade80','#3ec6ff','#c084fc','#f87171','#60a5fa','#fbbf24','#fff'];
  for (let i = 0; i < stars * 30; i++) {
    const el = document.createElement('div');
    el.className = 'confetti';
    const size = 6 + Math.random() * 12;
    el.style.cssText = `
      left:${Math.random() * 100}%;
      width:${size}px; height:${size * 1.4}px;
      background:${COLORS[Math.floor(Math.random() * COLORS.length)]};
      --cd:${2 + Math.random() * 3}s;
      --cdel:${Math.random() * 1.5}s;
      --cr:${Math.random() > .5 ? '' : '-'}${360 + Math.random()*360}deg;
      border-radius:${Math.random() > .5 ? '50%' : '3px'};
    `;
    c.appendChild(el);
  }
}

// ─────────────────────────────────────────────────────────────
//  NAVIGATION
// ─────────────────────────────────────────────────────────────
function nextLevel() {
  G.level++;
  G.wordsDone = 0; G.combo = 0; G.bestCombo = 0;
  G.totalWords = 0; G.totalChars = 0; G.correctChars = 0;
  G.startTime = Date.now(); G.active = true; G.paused = false;
  G.lives = Math.min(3, G.lives + 0); // keep lives (no regen by default)
  // speed bump per level
  G.dashSpeed = Math.max(0.3, G.dashSpeed - 0.05);

  showScreen('game');
  applyTheme();
  updateHUD(); renderLives(); renderProgress();
  advanceReset();
  nextWord();
  $('type-input').focus();
}

function advanceReset() {
  G.carLeftPx = 80; G.planeTopPct = 75;
  $('car-wrap').style.left   = '80px';
  $('plane-wrap').style.top  = '75%';
  $('fuel-bar').style.width  = '100%';
  $('alt-bar').style.width   = '20%';
  setDashSpeed(G.dashSpeed);
}

function restartGame() { startGame(); }

function goHome() {
  G.active = false;
  cancelAnimationFrame(G.timerRAF);
  G.paused = false;
  refreshHS();
  showScreen('welcome');
}

function togglePause() {
  G.paused = !G.paused;
  $('pause-overlay').classList.toggle('hidden', !G.paused);
  $('pause-btn').textContent = G.paused ? '▶' : '⏸';
  if (!G.paused) $('type-input').focus();
}

// ─────────────────────────────────────────────────────────────
//  KEYBOARD SHORTCUTS
// ─────────────────────────────────────────────────────────────
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && G.active) togglePause();
});

// ─────────────────────────────────────────────────────────────
//  ANIMATED ROAD DASH SYNC  (keeps all dashes in lockstep)
// ─────────────────────────────────────────────────────────────
// Already controlled via CSS animation-duration; no extra JS needed.

// ─────────────────────────────────────────────────────────────
//  INIT
// ─────────────────────────────────────────────────────────────
refreshHS();
showScreen('welcome');
