/* ============================================================
   Спокойствие — PWA для борьбы с тревогой
   ============================================================ */
"use strict";

/* ---------- Хранилище ---------- */
const Store = {
  get(key, def) {
    try { const v = JSON.parse(localStorage.getItem("calm." + key)); return v ?? def; }
    catch { return def; }
  },
  set(key, val) { localStorage.setItem("calm." + key, JSON.stringify(val)); }
};

const todayKey = () => new Date().toISOString().slice(0, 10);

function logEvent(type, meta = {}) {
  const log = Store.get("events", []);
  log.push({ type, date: todayKey(), ts: Date.now(), ...meta });
  if (log.length > 500) log.splice(0, log.length - 500);
  Store.set("events", log);
}

/* ---------- Тема ---------- */
function applyTheme() {
  const saved = Store.get("theme", null);
  const prefersDark = matchMedia("(prefers-color-scheme: dark)").matches;
  const dark = saved ?? prefersDark;
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.getElementById("themeToggle").textContent = dark ? "☀️" : "🌙";
}
applyTheme();
document.getElementById("themeToggle").onclick = () => {
  const dark = document.documentElement.dataset.theme === "dark";
  Store.set("theme", !dark);
  applyTheme();
};

/* ---------- Навигация ---------- */
const TAB_TITLES = {
  home: ["Спокойствие", "дыши мягко. всё пройдёт"],
  breathing: ["Дыхание", "следуй за цветком"],
  grounding: ["Заземление", "вернись в «здесь и сейчас»"],
  thoughts: ["Мысли", "оспорь тревогу фактами"],
  sounds: ["Звуки", "фоновый шум для спокойствия"],
  games: ["Анти-стресс игры", "отвлеки мозг"],
  stats: ["Статистика", "следи за своим состоянием"]
};

let currentView = "home";

function showView(name) {
  document.querySelectorAll(".view").forEach(v => v.classList.toggle("hidden", v.id !== "view-" + name));
  document.querySelectorAll(".tab").forEach(t => t.classList.toggle("active", t.dataset.view === name));
  const [title, sub] = TAB_TITLES[name];
  document.getElementById("pageTitle").textContent = title;
  document.getElementById("pageSub").textContent = sub;
  currentView = name;
  document.querySelector("main").scrollTop = 0;
  if (name === "stats") renderStats();
  if (name === "sounds") renderSounds();
  if (name !== "games") resetGames();
}

document.querySelectorAll(".tab").forEach(t =>
  t.onclick = () => showView(t.dataset.view));
document.querySelectorAll("[data-nav]").forEach(b =>
  b.onclick = () => showView(b.dataset.nav));

/* ---------- Настроение ---------- */
const MOOD_NOTES = {
  1: "Отлично! Запиши 3 вещи, за которые благодарен.",
  2: "Хорошо. Сделай пару циклов дыхания для закрепления.",
  3: "Нормально. Попробуй заземление 5-4-3-2-1.",
  4: "Тревога заметна. Дыхание 4-7-8 и запись мыслей помогут.",
  5: "Сильная тревога. Включи экстренную кнопку — она рядом."
};

const moodRow = document.getElementById("moodRow");
const savedMood = Store.get("mood-" + todayKey(), null);
moodRow.querySelectorAll(".mood").forEach(btn => {
  if (+btn.dataset.v === savedMood) btn.classList.add("selected");
  btn.onclick = () => {
    moodRow.querySelectorAll(".mood").forEach(b => b.classList.remove("selected"));
    btn.classList.add("selected");
    const v = +btn.dataset.v;
    Store.set("mood-" + todayKey(), v);
    document.getElementById("moodNote").textContent = MOOD_NOTES[v];
    logEvent("mood", { value: v });
  };
});
if (savedMood) document.getElementById("moodNote").textContent = MOOD_NOTES[savedMood];

/* ---------- Дыхание ---------- */
const PHASES_BOX = [
  { name: "Вдох", sec: 4, scale: 1 },
  { name: "Задержка", sec: 4, scale: 1 },
  { name: "Выдох", sec: 4, scale: 0.85 },
  { name: "Задержка", sec: 4, scale: 0.85 }
];
const PHASES_478 = [
  { name: "Вдох носом", sec: 4, scale: 1 },
  { name: "Задержка", sec: 7, scale: 1 },
  { name: "Выдох ртом", sec: 8, scale: 0.85 }
];

let breathMode = "box";
let breathTimer = null;
let breathPhaseIdx = 0;
let breathCycles = 0;

const breathPeony = document.getElementById("breathPeony");
const breathPhaseEl = document.getElementById("breathPhase");
const breathCyclesEl = document.getElementById("breathCycles");
const breathStartBtn = document.getElementById("breathStart");
const breathStopBtn = document.getElementById("breathStop");

document.getElementById("modeBox").onclick = () => setMode("box");
document.getElementById("mode478").onclick = () => setMode("478");

function setMode(m) {
  breathMode = m;
  document.getElementById("modeBox").classList.toggle("active", m === "box");
  document.getElementById("mode478").classList.toggle("active", m === "478");
}

function breathStep() {
  const phases = breathMode === "box" ? PHASES_BOX : PHASES_478;
  const p = phases[breathPhaseIdx % phases.length];
  breathPhaseEl.textContent = p.name;
  breathPeony.style.setProperty("--d", p.sec + "s");
  breathPeony.classList.toggle("open", p.scale >= 1);
  breathPeony.classList.toggle("closed", p.scale < 1);
  breathTimer = setTimeout(() => {
    breathPhaseIdx++;
    if (breathPhaseIdx % phases.length === 0) {
      breathCycles++;
      breathCyclesEl.textContent = "циклов: " + breathCycles;
    }
    breathStep();
  }, p.sec * 1000);
}

breathStartBtn.onclick = () => {
  breathPhaseIdx = 0; breathCycles = 0;
  breathCyclesEl.textContent = "циклов: 0";
  breathStartBtn.classList.add("hidden");
  breathStopBtn.classList.remove("hidden");
  breathStep();
};

breathStopBtn.onclick = () => stopBreathing();

function stopBreathing() {
  clearTimeout(breathTimer);
  breathStartBtn.classList.remove("hidden");
  breathStopBtn.classList.add("hidden");
  breathPhaseEl.textContent = "Нажми старт";
  breathPeony.classList.remove("open");
  breathPeony.classList.add("closed");
  if (breathCycles > 0) logEvent("breathing", { cycles: breathCycles, mode: breathMode });
}

/* ---------- Заземление (автогенерация) ---------- */
const GROUND_POOL = [
  { icon: "👀", phrase: "вещи, которые ты ВИДИШЬ", hints: ["Вокруг себя", "За окном", "На столе или одежде", "Любые предметы в поле взгляда"] },
  { icon: "✋", phrase: "вещи, которых ты МОЖЕШЬ коснуться", hints: ["Ткань одежды", "Стол или телефон", "Стена, дверная ручка", "Свои руки"] },
  { icon: "👂", phrase: "звуки, которые ты СЛЫШИШЬ", hints: ["Гул техники", "Шаги или транспорт", "Собственное дыхание", "Тишина между звуками"] },
  { icon: "👃", phrase: "запахи, которые ты ЧУВСТВУЕШЬ", hints: ["Воздух вокруг", "Кофе или чай", "Духи или шампунь", "Свежесть улицы"] },
  { icon: "👅", phrase: "вкус во рту", hints: ["Остатки еды или напитка", "Вода", "Собственные губы", "Свежесть воздуха"] },
  { icon: "🌡️", phrase: "ощущение температуры кожей", hints: ["Воздух на лице", "Ткань на коже", "Прохладная поверхность", "Тепло собственных рук"] },
  { icon: "🧍", phrase: "ощущения тела", hints: ["Ступни на полу", "Спина, касающаяся стула", "Напряжение в плечах", "Где сейчас твоё тело"] },
  { icon: "💨", phrase: "движение воздуха", hints: ["Ветер или сквозняк", "Поток от вентилятора", "Дыхание ноздрями"] },
  { icon: "✨", phrase: "источники света", hints: ["Лампа или солнце", "Отбрасываемые тени", "Экран телефона"] }
];

const groundCards = document.getElementById("groundCards");
const groundFinish = document.getElementById("groundFinish");
let groundDone = 0;

function renderGrounding() {
  groundDone = 0;
  groundFinish.classList.add("hidden");
  groundCards.innerHTML = "";

  // Случайные 5 категорий без повторов, счёт 5→1
  const pool = [...GROUND_POOL].sort(() => Math.random() - 0.5);
  const counts = [5, 4, 3, 2, 1];

  pool.slice(0, 5).forEach((item, i) => {
    const n = counts[i];
    const hint = item.hints[Math.floor(Math.random() * item.hints.length)];
    const card = document.createElement("div");
    card.className = "g-card";
    card.innerHTML = `
      <div class="g-num">${n}</div>
      <div class="g-text"><b>${item.icon} ${n} ${item.phrase}</b><span>${hint}</span></div>
      <div class="g-check">✓</div>`;
    card.onclick = () => {
      if (card.classList.contains("done")) return;
      card.classList.add("done");
      groundDone++;
      if (groundDone === 5) {
        groundFinish.classList.remove("hidden");
        logEvent("grounding", {});
      }
    };
    groundCards.appendChild(card);
  });
}
renderGrounding();

document.getElementById("groundShuffle").onclick = renderGrounding;

groundFinish.onclick = () => {
  logEvent("grounding_complete", {});
  showView("home");
};

/* ---------- Звуки (реальные записи, HTML5 Audio) ---------- */
const SOUND_DEFS = [
  { id: "rain",  name: "Дождь",  icon: "🌧️", desc: "Тёплый ливень, мягкий шум" },
  { id: "ocean", name: "Океан",  icon: "🌊", desc: "Шум моря, волны и прибой" },
  { id: "wind",  name: "Ветер",  icon: "🍃", desc: "Зимний ветер с вьюгой" },
  { id: "fire",  name: "Костёр", icon: "🔥", desc: "Треск дерева в огне" }
];

const SOUND_FILES = {
  rain: "sounds/rain.mp3",
  ocean: "sounds/ocean.mp3",
  wind: "sounds/wind.mp3",
  fire: "sounds/fire.mp3"
};

const SoundManager = {
  currentId: null, audio: {}, vol: 50,

  stopAll() {
    if (this.currentId) {
      const a = this.audio[this.currentId];
      if (a) { a.pause(); a.currentTime = 0; }
      this.currentId = null;
    }
  },

  play(id) {
    this.stopAll();
    this.currentId = id;
    let a = this.audio[id];
    if (!a) {
      a = new Audio(SOUND_FILES[id]);
      a.loop = true;
      a.preload = "auto";
      this.audio[id] = a;
    }
    a.volume = 0;
    const ramp = () => {
      if (this.currentId !== id || !this.audio[id]) return;
      const target = this.vol / 100; // актуальная громкость на каждый шаг
      if (a.volume >= target) return;
      a.volume = Math.min(target, a.volume + 0.02); // плавный вход ~1 сек
      requestAnimationFrame(ramp);
    };
    const p = a.play();
    if (p && p.then) p.then(ramp).catch(() => {});
    else ramp();
  },

  setVolume(v) {
    this.vol = v;
    if (this.currentId && this.audio[this.currentId]) {
      this.audio[this.currentId].volume = v / 100;
    }
  }
};

function renderSounds() {
  const list = document.getElementById("soundList");
  list.innerHTML = "";
  SOUND_DEFS.forEach(def => {
    const card = document.createElement("button");
    card.className = "sound-card" + (SoundManager.currentId === def.id ? " playing" : "");
    card.innerHTML = `
      <span class="sound-icon">${def.icon}</span>
      <div class="sound-meta"><b>${def.name}</b><span>${def.desc}</span></div>
      <span>${SoundManager.currentId === def.id ? "⏸" : "▶"}</span>`;
    card.onclick = () => {
      if (SoundManager.currentId === def.id) {
        SoundManager.stopAll();
        clearSoundTimers();
      } else {
        SoundManager.play(def.id);
        startSoundTimers();
      }
      renderSounds();
    };
    list.appendChild(card);
  });
}

const soundVolEl = document.getElementById("soundVol");
soundVolEl.value = Store.get("soundVol", 50);
soundVolEl.oninput = () => {
  SoundManager.setVolume(+soundVolEl.value);
  Store.set("soundVol", +soundVolEl.value);
};
document.getElementById("soundStopAll").onclick = () => {
  SoundManager.stopAll();
  clearSoundTimers();
  renderSounds();
};

/* ---------- Таймер звука ---------- */
const soundTimerSeg = document.getElementById("soundTimerSeg");
const soundTimerNote = document.getElementById("soundTimerNote");
let soundStopTimer = null, soundNoteTimer = null;

function clearSoundTimers() {
  clearTimeout(soundStopTimer);
  clearInterval(soundNoteTimer);
  soundStopTimer = soundNoteTimer = null;
  Store.set("soundTimerEnd", 0);
}

function updateTimerNote() {
  const endAt = +Store.get("soundTimerEnd", 0);
  const min = +Store.get("soundTimer", 0);
  if (!min || !endAt || !SoundManager.currentId) { soundTimerNote.textContent = ""; return; }
  const left = Math.max(0, Math.ceil((endAt - Date.now()) / 60000));
  soundTimerNote.textContent = left > 1 ? `⏳ остановится через ${left} мин` : "⏳ вот-вот остановится…";
}

function startSoundTimers() {
  clearSoundTimers();
  const min = +Store.get("soundTimer", 0);
  if (!min) { updateTimerNote(); return; }
  const endAt = Date.now() + min * 60000;
  Store.set("soundTimerEnd", endAt);
  soundStopTimer = setTimeout(() => {
    SoundManager.stopAll();
    renderSounds();
    updateTimerNote();
  }, min * 60000);
  soundNoteTimer = setInterval(updateTimerNote, 30000);
  updateTimerNote();
}

function renderTimerSeg() {
  const cur = +Store.get("soundTimer", 0);
  soundTimerSeg.querySelectorAll(".seg").forEach(b =>
    b.classList.toggle("active", +b.dataset.min === cur));
}
renderTimerSeg();

soundTimerSeg.querySelectorAll(".seg").forEach(b => {
  b.onclick = () => {
    Store.set("soundTimer", +b.dataset.min);
    renderTimerSeg();
    if (SoundManager.currentId) startSoundTimers();
    else updateTimerNote();
  };
});

/* ---------- Анти-стресс игры ---------- */

/* ---------- Мысли ---------- */
const thoughtForm = document.getElementById("thoughtForm");
const thoughtList = document.getElementById("thoughtList");

function renderThoughts() {
  const list = Store.get("thoughts", []);
  thoughtList.innerHTML = "";
  if (!list.length) {
    thoughtList.innerHTML = '<p class="hint" style="text-align:center">Записанных мыслей пока нет.<br>Первая запись — самый простой шаг.</p>';
    return;
  }
  [...list].reverse().slice(0, 30).forEach((t, i) => {
    const origIdx = list.length - 1 - i;
    const el = document.createElement("div");
    el.className = "thought-item";
    const d = new Date(t.date).toLocaleDateString("ru-RU", { day: "numeric", month: "short" });
    el.innerHTML = `
      <button class="th-del" title="Удалить" aria-label="Удалить запись">🗑</button>
      <div class="th-title">💭 ${escapeHtml(t.title)}</div>
      <div class="th-q">Доказательства:</div><div class="th-answer">${escapeHtml(t.evidence) || "—"}</div>
      <div class="th-q">Что самое плохое?</div><div class="th-answer">${escapeHtml(t.worst) || "—"}</div>
      <div class="th-reframe">🌱 ${escapeHtml(t.reframe)}</div>
      <div class="th-date">${d}</div>`;
    el.querySelector(".th-del").onclick = () => {
      if (!confirm("Удалить эту запись?")) return;
      list.splice(origIdx, 1);
      Store.set("thoughts", list);
      renderThoughts();
    };
    thoughtList.appendChild(el);
  });
}

function escapeHtml(s) {
  return (s || "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

thoughtForm.onsubmit = e => {
  e.preventDefault();
  const t = {
    title: document.getElementById("t1").value.trim(),
    evidence: document.getElementById("t2").value.trim(),
    worst: document.getElementById("t3").value.trim(),
    reframe: document.getElementById("t4").value.trim(),
    date: todayKey()
  };
  const list = Store.get("thoughts", []);
  list.push(t);
  Store.set("thoughts", list);
  thoughtForm.reset();
  logEvent("reframe", {});
  renderThoughts();
};
renderThoughts();

const gameArea = document.getElementById("gameArea");
let gameSession = 0; // защита от отложенных вызовов после выхода из игры

function resetGames() {
  gameSession++;
  clearInterval(diffTimer);
  gameArea.classList.add("hidden");
  gameArea.innerHTML = "";
}

/* ================= Игра: Три в ряд ================= */
const M3_N = 6;
const M3_COLORS = ["#eeb0bf", "#b9dfc9", "#b5d6ea", "#cbb9e8", "#f6c9b4"];
let m3Board = [], m3Sel = null, m3Score = 0, m3Busy = false;
let m3Cell = 46, m3Gap = 8;

function m3Pos(r, c) {
  return { left: c * (m3Cell + m3Gap), top: r * (m3Cell + m3Gap) };
}

function m3MakeTile(color, r, c) {
  const el = document.createElement("div");
  el.className = "m3-tile";
  el.style.background = M3_COLORS[color];
  el.style.width = el.style.height = m3Cell + "px";
  const p = m3Pos(r, c);
  el.style.left = p.left + "px";
  el.style.top = p.top + "px";
  const tile = { el, color, r, c };
  el.onclick = () => m3Tap(tile);
  return tile;
}

function m3Start() {
  resetGames();
  gameArea.classList.remove("hidden");

  const availW = Math.min(window.innerWidth, 480) - 36;
  m3Cell = Math.max(34, Math.floor((availW - (M3_N - 1) * m3Gap) / M3_N));
  const size = M3_N * m3Cell + (M3_N - 1) * m3Gap;
  m3Score = 0; m3Sel = null; m3Busy = false;

  gameArea.innerHTML = `
    <div class="game-hud">
      <button class="game-close">✕</button>
      <div class="score">0</div>
      <div class="timer">три в ряд</div>
    </div>
    <div class="m3-wrap">
      <div class="m3-board" id="m3Board" style="width:${size}px;height:${size}px"></div>
    </div>`;
  gameArea.querySelector(".game-close").onclick = m3Close;
  gameArea.querySelector(".score").textContent = "0";

  // генерация поля без готовых комбинаций
  m3Board = [];
  for (let r = 0; r < M3_N; r++) {
    m3Board[r] = [];
    for (let c = 0; c < M3_N; c++) {
      let color;
      do { color = Math.floor(Math.random() * M3_COLORS.length); }
      while (
        (c >= 2 && m3Board[r][c - 1] === color && m3Board[r][c - 2] === color) ||
        (r >= 2 && m3Board[r - 1][c] === color && m3Board[r - 2][c] === color)
      );
      m3Board[r][c] = color;
    }
  }

  const boardEl = document.getElementById("m3Board");
  for (let r = 0; r < M3_N; r++) {
    for (let c = 0; c < M3_N; c++) {
      const tile = m3MakeTile(m3Board[r][c], r, c);
      m3Board[r][c] = tile;
      boardEl.appendChild(tile.el);
    }
  }
}

function m3Tap(tile) {
  if (m3Busy) return;
  if (!m3Sel) { m3Sel = tile; tile.el.classList.add("sel"); return; }
  if (m3Sel === tile) { m3Sel.el.classList.remove("sel"); m3Sel = null; return; }
  if (Math.abs(m3Sel.r - tile.r) + Math.abs(m3Sel.c - tile.c) !== 1) {
    m3Sel.el.classList.remove("sel");
    m3Sel = tile; tile.el.classList.add("sel");
    return;
  }
  m3Sel.el.classList.remove("sel");
  m3Swap(m3Sel, tile);
  m3Sel = null;
}

function m3Swap(a, b) {
  m3Busy = true;
  const run = gameSession;
  const ar = a.r, ac = a.c, br = b.r, bc = b.c;
  m3Board[ar][ac] = b; m3Board[br][bc] = a;
  a.r = br; a.c = bc; b.r = ar; b.c = ac;
  const pa = m3Pos(ar, ac), pb = m3Pos(br, bc);
  a.el.style.left = pb.left + "px"; a.el.style.top = pb.top + "px";
  b.el.style.left = pa.left + "px"; b.el.style.top = pa.top + "px";
  setTimeout(() => { if (gameSession === run) m3Resolve(); }, 280);
}

function m3FindMatches() {
  const found = [];
  const add = (r, c) => { if (!found.some(([rr, cc]) => rr === r && cc === c)) found.push([r, c]); };
  for (let r = 0; r < M3_N; r++) {
    let run = 1;
    for (let c = 1; c <= M3_N; c++) {
      const same = c < M3_N && m3Board[r][c].color === m3Board[r][c - 1].color;
      if (same) run++;
      else { if (run >= 3) for (let k = c - run; k < c; k++) add(r, k); run = 1; }
    }
  }
  for (let c = 0; c < M3_N; c++) {
    let run = 1;
    for (let r = 1; r <= M3_N; r++) {
      const same = r < M3_N && m3Board[r][c].color === m3Board[r - 1][c].color;
      if (same) run++;
      else { if (run >= 3) for (let k = r - run; k < r; k++) add(k, c); run = 1; }
    }
  }
  return found;
}

function m3Resolve() {
  const run = gameSession;
  const found = m3FindMatches();
  if (!found.length) { m3Busy = false; return; }
  m3Score += found.length;
  gameArea.querySelector(".score").textContent = m3Score;
  if (navigator.vibrate) navigator.vibrate(15);
  found.forEach(([r, c]) => m3Board[r][c].el.classList.add("match"));
  setTimeout(() => {
    if (gameSession !== run) return;
    found.forEach(([r, c]) => { m3Board[r][c].el.remove(); m3Board[r][c] = null; });
    m3Collapse();
  }, 240);
}

function m3Collapse() {
  const run = gameSession;
  const boardEl = document.getElementById("m3Board");
  const spawned = [];
  for (let c = 0; c < M3_N; c++) {
    const stack = [];
    for (let r = M3_N - 1; r >= 0; r--) if (m3Board[r][c]) stack.push(m3Board[r][c]);
    for (let r = 0; r < M3_N; r++) m3Board[r][c] = null;
    stack.forEach((tile, i) => {
      const nr = M3_N - 1 - i;
      m3Board[nr][c] = tile;
      tile.r = nr;
      tile.el.style.top = m3Pos(nr, c).top + "px";
    });
    const need = M3_N - stack.length;
    for (let i = 0; i < need; i++) {
      const nr = need - 1 - i;
      const tile = m3MakeTile(Math.floor(Math.random() * M3_COLORS.length), nr, c);
      tile.el.style.transition = "none";
      tile.el.style.top = m3Pos(-1 - i, c).top + "px";
      void tile.el.offsetHeight; // фиксация стартовой позиции
      tile.el.style.transition = "";
      m3Board[nr][c] = tile;
      boardEl.appendChild(tile.el);
      spawned.push(tile);
    }
  }
  requestAnimationFrame(() => {
    if (gameSession !== run) return;
    spawned.forEach(tile => { tile.el.style.top = m3Pos(tile.r, tile.c).top + "px"; });
  });
  setTimeout(() => { if (gameSession === run) m3Resolve(); }, 400);
}

function m3Close() {
  logEvent("game", { score: m3Score, game: "match3" });
  resetGames();
}

/* ================= Игра: Переливания (сортировка жидкостей) ================= */
/* Палитра расширяется по мере роста уровня; для каждого уровня
   выбирается случайная комбинация цветов — игра выглядит по-разному */
const WS_COLORS = [
  "#f2aebd", "#a8d8bf", "#a9cbe8", "#c3b3e6", "#f6c6a8", "#bfe0d8",
  "#f5e3b8", "#e9c9d9", "#cfe8cd", "#bcdce8", "#f2d9c4", "#d9c9ec"
];
let wsTubes = [], wsSel = -1, wsMoves = 0, wsUndoStack = [], wsBusy = false, wsLevel = 1;
let wsCap = 4, wsPal = [];

/* Конфигурация уровня. Каждым уровнем становится чуть сложнее:
   больше цветов, выше колбы, глубже перемешивание, позже — меньше пустых. */
function wsLevelConfig(level) {
  const colors = Math.min(3 + Math.floor((level - 1) / 2), 10);
  const cap = level >= 9 ? 6 : level >= 5 ? 5 : 4;
  const empties = level >= 11 ? 1 : 2;
  const shuffle = 40 + level * 18;
  return { colors, cap, empties, shuffle };
}

function wsColorWord(n) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1) return "цвет";
  if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return "цвета";
  return "цветов";
}

function wsMakePalette(num) {
  const start = Math.floor(Math.random() * WS_COLORS.length);
  const pal = [];
  for (let i = 0; i < num; i++) pal.push(WS_COLORS[(start + i) % WS_COLORS.length]);
  return pal;
}

function wsIsSolved(tubes) {
  return tubes.every(t => t.length === 0 || (t.length === wsCap && t.every(c => c === t[0])));
}

function wsGenerate(cfg) {
  const tubes = [];
  for (let c = 0; c < cfg.colors; c++) tubes.push(Array(cfg.cap).fill(c));
  for (let e = 0; e < cfg.empties; e++) tubes.push([]);
  // перемешивание только обратимыми ходами — решение гарантировано
  for (let i = 0; i < cfg.shuffle; i++) {
    const from = Math.floor(Math.random() * tubes.length);
    if (!tubes[from].length) continue;
    const dests = [];
    tubes.forEach((t, to) => {
      if (to !== from && t.length < cfg.cap &&
          (!t.length || t[t.length - 1] === tubes[from][tubes[from].length - 1])) dests.push(to);
    });
    if (!dests.length) continue;
    tubes[dests[Math.floor(Math.random() * dests.length)]].push(tubes[from].pop());
  }
  if (wsIsSolved(tubes)) return wsGenerate(cfg);
  return tubes;
}

function wsRender() {
  const boardEl = document.getElementById("wsBoard");
  if (!boardEl) return;
  const n = wsTubes.length;
  const availW = Math.min(window.innerWidth, 480) - 40;
  const tw = Math.max(34, Math.min(56, Math.floor((availW - (n - 1) * 10) / n)));
  const th = Math.round(tw * 4.1);
  boardEl.style.setProperty("--tw", tw + "px");
  boardEl.style.setProperty("--th", th + "px");
  boardEl.innerHTML = "";
  wsTubes.forEach((tube, i) => {
    const el = document.createElement("div");
    el.className = "ws-tube" + (i === wsSel ? " sel" : "");
    el.onclick = () => wsTap(i);
    const liquid = document.createElement("div");
    liquid.className = "ws-liquid";
    tube.forEach((color, k) => {
      const seg = document.createElement("div");
      seg.className = "ws-seg" + (k === tube.length - 1 ? " top" : "");
      seg.style.background = wsPal[color];
      seg.style.bottom = (k * 100 / wsCap) + "%";
      seg.style.height = (100 / wsCap) + "%";
      liquid.appendChild(seg);
    });
    el.appendChild(liquid);
    boardEl.appendChild(el);
  });
  const scoreEl = gameArea.querySelector(".game-hud .score");
  if (scoreEl) scoreEl.textContent = wsMoves;
}

function wsTap(i) {
  if (wsBusy) return;
  if (wsSel === -1) {
    if (!wsTubes[i].length) return;
    wsSel = i;
    wsRender();
    return;
  }
  if (wsSel === i) { wsSel = -1; wsRender(); return; }

  const from = wsSel, to = i;
  const src = wsTubes[from];
  const topColor = src[src.length - 1];
  let run = 1;
  while (run < src.length && src[src.length - 1 - run] === topColor && run < wsCap) run++;
  const dst = wsTubes[to];
  const space = wsCap - dst.length;
  const canPour = dst.length === 0 || dst[dst.length - 1] === topColor;
  const amount = Math.min(run, space);

  if (amount <= 0 || !canPour) {
    const el = gameArea.querySelectorAll(".ws-tube")[to];
    if (el) {
      el.classList.add("shake");
      setTimeout(() => el.classList.remove("shake"), 400);
    }
    return;
  }

  wsSel = -1;
  wsPour(from, to, amount, topColor);
}

function wsUpdateTube(i, animateFill) {
  const el = gameArea.querySelectorAll(".ws-tube")[i];
  if (!el) return;
  const liquid = el.querySelector(".ws-liquid");
  liquid.innerHTML = "";
  wsTubes[i].forEach((color, k, arr) => {
    const seg = document.createElement("div");
    seg.className = "ws-seg" + (k === arr.length - 1 ? " top" : "");
    seg.style.background = wsPal[color];
    seg.style.bottom = (k * 100 / wsCap) + "%";
    seg.style.height = (100 / wsCap) + "%";
    if (animateFill && k === arr.length - 1) {
      seg.style.height = "0%";
      liquid.appendChild(seg);
      void seg.offsetHeight;
      seg.style.height = (100 / wsCap) + "%";
      return;
    }
    liquid.appendChild(seg);
  });
}

function wsPour(from, to, amount, color) {
  const run = gameSession;
  wsBusy = true;
  wsUndoStack.push(wsTubes.map(t => t.slice()));
  for (let i = 0; i < amount; i++) wsTubes[to].push(wsTubes[from].pop());
  wsMoves++;

  const tubesEls = gameArea.querySelectorAll(".ws-tube");
  const srcEl = tubesEls[from], dstEl = tubesEls[to];
  const drop = document.createElement("div");
  drop.className = "ws-drop";
  drop.style.background = wsPal[color];
  const sr = srcEl.getBoundingClientRect(), dr = dstEl.getBoundingClientRect();
  drop.style.left = (sr.left + sr.width / 2 - 9) + "px";
  drop.style.top = (sr.top - 12) + "px";
  gameArea.appendChild(drop);

  requestAnimationFrame(() => {
    drop.style.left = (dr.left + dr.width / 2 - 9) + "px";
    drop.style.top = (dr.top - 6) + "px";
  });

  setTimeout(() => {
    if (gameSession !== run) return;
    drop.remove();
    wsUpdateTube(from, false);
    wsUpdateTube(to, true);
    const scoreEl = gameArea.querySelector(".game-hud .score");
    if (scoreEl) scoreEl.textContent = wsMoves;
    wsBusy = false;
    if (wsIsSolved(wsTubes)) wsWin();
  }, 500);
}

function wsUndoMove() {
  if (wsBusy || !wsUndoStack.length) return;
  wsTubes = wsUndoStack.pop();
  wsMoves = Math.max(0, wsMoves - 1);
  wsSel = -1;
  wsRender();
}

function wsWin() {
  logEvent("game", { score: wsMoves, game: "water" });
  Store.set("wsLevel", wsLevel);
  if (navigator.vibrate) navigator.vibrate([30, 60, 30]);
  const next = wsLevelConfig(wsLevel + 1);
  const over = document.createElement("div");
  over.className = "game-over";
  over.innerHTML = `<h2>Готово! 🌊</h2>
    <p>Уровень ${wsLevel} пройден · ходов: ${wsMoves}</p>
    <p>Дальше: ${next.colors} ${wsColorWord(next.colors)}, колбы по ${next.cap} сегментов.</p>
    <button class="btn btn-primary" id="wsAgain">Ещё раз</button>
    <button class="btn btn-ghost" id="wsNext">Следующий уровень</button>`;
  gameArea.appendChild(over);
  over.querySelector("#wsAgain").onclick = () => wsStart(wsLevel);
  over.querySelector("#wsNext").onclick = () => wsStart(wsLevel + 1);
}

function wsStart(level) {
  resetGames();
  wsLevel = level;
  const cfg = wsLevelConfig(level);
  wsCap = cfg.cap;
  wsPal = wsMakePalette(cfg.colors);
  gameArea.classList.remove("hidden");
  wsTubes = wsGenerate(cfg);
  wsSel = -1; wsMoves = 0; wsUndoStack = []; wsBusy = false;

  gameArea.innerHTML = `
    <div class="game-hud">
      <button class="game-close">✕</button>
      <div class="score">0</div>
      <div class="timer">уровень ${level}</div>
    </div>
    <div class="ws-wrap">
      <div class="ws-board" id="wsBoard"></div>
      <div class="ws-tools">
        <button class="ws-tool" id="wsUndo">↩ отменить</button>
        <button class="ws-tool" id="wsRestart">↺ заново</button>
        <button class="ws-tool" id="wsFirst">с 1 уровня</button>
      </div>
    </div>`;
  gameArea.querySelector(".game-close").onclick = () => {
    logEvent("game", { score: wsMoves, game: "water" });
    resetGames();
  };
  document.getElementById("wsUndo").onclick = wsUndoMove;
  document.getElementById("wsRestart").onclick = () => wsStart(wsLevel);
  document.getElementById("wsFirst").onclick = () => wsStart(1);
  wsRender();
}

document.getElementById("openMatch3").onclick = m3Start;
document.getElementById("openWater").onclick = () => wsStart(Math.max(1, +Store.get("wsLevel", 1) || 1));

/* Игра: Найди отличие */
let diffScore = 0, diffLeft = 60, diffTimer = null;

function nextDiffRound() {
  const grid = document.getElementById("diffGrid");
  if (!grid) return;
  grid.innerHTML = "";
  const hue = Math.random() * 360;
  const diff = Math.max(12, 48 - diffScore * 2); // чем больше очков — тем сложнее
  const odd = Math.floor(Math.random() * 25);
  for (let i = 0; i < 25; i++) {
    const d = document.createElement("div");
    d.className = "diff-dot";
    const h = (i === odd) ? hue : hue + diff;
    d.style.background = `hsl(${h}, 60%, 62%)`;
    d.onclick = () => {
      if (i === odd) {
        diffScore++;
        document.querySelector(".game-hud .score").textContent = diffScore;
        if (navigator.vibrate) navigator.vibrate(12);
        nextDiffRound();
      } else {
        // Ошибка — только подсветка, игра продолжается
        d.classList.add("wrong");
        if (navigator.vibrate) navigator.vibrate(30);
        setTimeout(() => d.classList.remove("wrong"), 350);
      }
    };
    grid.appendChild(d);
  }
}

document.getElementById("openDiff").onclick = () => {
  resetGames();
  gameArea.classList.remove("hidden");
  gameArea.innerHTML = `
    <div class="game-hud">
      <button class="game-close">✕</button>
      <div class="score">0</div>
      <div class="timer">60</div>
    </div>
    <div class="diff-grid" id="diffGrid"></div>`;
  gameArea.querySelector(".game-close").onclick = () => resetGames();
  diffScore = 0; diffLeft = 60;
  clearInterval(diffTimer);
  diffTimer = setInterval(() => {
    diffLeft--;
    const t = document.querySelector(".game-hud .timer");
    if (t) t.textContent = diffLeft;
    if (diffLeft <= 0) diffGameOver();
  }, 1000);
  nextDiffRound();
};

function diffGameOver() {
  clearInterval(diffTimer);
  const over = document.createElement("div");
  over.className = "game-over";
  over.innerHTML = `<h2>Время! ${diffScore >= 15 ? "🔥" : "🎉"}</h2>
       <p>Найдено отличий: ${diffScore}</p>
       <button class="btn btn-primary" id="overOk">Ещё раз</button>`;
  gameArea.appendChild(over);
  over.querySelector("#overOk").onclick = () => resetGames();
  logEvent("game", { score: diffScore, game: "diff" });
}

/* ---------- Экстренная кнопка ---------- */
const panicScreen = document.getElementById("panicScreen");
const panicCircle = document.getElementById("panicCircle");
const panicPhase = document.getElementById("panicPhase");
const panicCounter = document.getElementById("panicCounter");
const panicDone = document.getElementById("panicDone");
const panicStop = document.getElementById("panicStop");
let panicTimer = null;

document.getElementById("panicFab").onclick = startPanic;

function startPanic() {
  panicScreen.classList.remove("hidden");
  panicDone.classList.add("hidden");
  panicCounter.textContent = "цикл 1 из 3";
  runPanicStep(0);
}

const PANIC_PHASES = [
  { name: "Вдох…", sec: 4, scale: 1 },
  { name: "Задержка", sec: 4, scale: 1 },
  { name: "Выдох…", sec: 6, scale: 0.85 },
  { name: "Пауза", sec: 2, scale: 0.85 }
];

function runPanicStep(i) {
  const p = PANIC_PHASES[i % PANIC_PHASES.length];
  panicPhase.textContent = p.name;
  panicCircle.style.transitionDuration = p.sec + "s";
  panicCircle.style.transform = "scale(" + p.scale + ")";
  panicTimer = setTimeout(() => {
    const next = i + 1;
    const cycle = Math.floor(next / PANIC_PHASES.length) + 1;
    if (cycle > 3) {
      panicDone.classList.remove("hidden");
      panicPhase.textContent = "Дыши. Ты в безопасности.";
      logEvent("panic", {});
    } else {
      panicCounter.textContent = "цикл " + Math.min(cycle, 3) + " из 3";
      runPanicStep(next);
    }
  }, p.sec * 1000);
}

panicDone.onclick = closePanic;
panicStop.onclick = closePanic;

function closePanic() {
  clearTimeout(panicTimer);
  panicScreen.classList.add("hidden");
}

/* ---------- Статистика ---------- */
function renderStats() {
  const canvas = document.getElementById("chart");
  const ctx = canvas.getContext("2d");
  const dpr = window.devicePixelRatio || 1;
  const W = canvas.clientWidth, H = 200;
  canvas.width = W * dpr; canvas.height = H * dpr;
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, W, H);

  const days = [];
  const now = new Date();
  for (let i = 13; i >= 0; i--) {
    const d = new Date(now); d.setDate(now.getDate() - i);
    days.push(d.toISOString().slice(0, 10));
  }
  const events = Store.get("events", []);
  const countBy = (day, type) => events.filter(e => e.date === day && e.type === type).length;
  const moodBy = day => {
    const m = events.filter(e => e.date === day && e.type === "mood");
    return m.length ? m[m.length - 1].value : null;
  };

  const totalActivity = days.map(d =>
    countBy(d, "breathing") + countBy(d, "grounding") + countBy(d, "reframe") + countBy(d, "game") + countBy(d, "mood"));
  const max = Math.max(1, ...totalActivity);

  const css = getComputedStyle(document.documentElement);
  const barColor = css.getPropertyValue("--lavender-dark").trim() || "#a08cd6";
  const textColor = css.getPropertyValue("--muted").trim() || "#9a93b8";

  const pad = 28, barW = (W - pad * 2) / 14;
  ctx.font = "10px sans-serif";
  ctx.textAlign = "center";

  days.forEach((day, i) => {
    const x = pad + i * barW + barW / 2;
    const h = (totalActivity[i] / max) * (H - 60);
    ctx.fillStyle = barColor;
    ctx.globalAlpha = totalActivity[i] ? 1 : 0.25;
    roundRect(ctx, x - barW * 0.32, H - 24 - h, barW * 0.64, h, 6);
    ctx.fill();

    const mood = moodBy(day);
    if (mood) {
      ctx.globalAlpha = 1;
      ctx.font = "16px sans-serif";
      const emoji = ["🙂", "😌", "😐", "😟", "😰"][mood - 1];
      ctx.fillText(emoji, x, H - 30 - h - 6);
    }

    ctx.globalAlpha = 0.7;
    ctx.fillStyle = textColor;
    ctx.font = "10px sans-serif";
    ctx.fillText(new Date(day).getDate(), x, H - 8);
  });

  // Сводка
  const weekAgo = new Date(now); weekAgo.setDate(now.getDate() - 6);
  const weekAgoKey = weekAgo.toISOString().slice(0, 10);
  const weekEvents = events.filter(e => e.date >= weekAgoKey);
  const weekSessions = weekEvents.filter(e => ["breathing", "grounding", "reframe", "game", "panic"].includes(e.type)).length;
  const weekMoods = weekEvents.filter(e => e.type === "mood");
  const avgMood = weekMoods.length ? (weekMoods.reduce((s, e) => s + e.value, 0) / weekMoods.length) : null;
  const breathCycles = weekEvents.filter(e => e.type === "breathing").reduce((s, e) => s + (e.cycles || 0), 0);

  document.getElementById("statsSummary").innerHTML = `
    <div class="stat-card"><b>${weekSessions}</b><span>практик за неделю</span></div>
    <div class="stat-card"><b>${breathCycles}</b><span>циклов дыхания</span></div>
    <div class="stat-card"><b>${avgMood ? avgMood.toFixed(1) : "—"}</b><span>средняя тревога (1–5)</span></div>
    <div class="stat-card"><b>${totalActivity.filter(v => v > 0).length}</b><span>дней с активностью</span></div>`;
}

function roundRect(ctx, x, y, w, h, r) {
  if (h <= 0) return;
  r = Math.min(r, h / 2, w / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

document.getElementById("clearStats").onclick = () => {
  if (confirm("Удалить всю статистику и записи?")) {
    Object.keys(localStorage).filter(k => k.startsWith("calm.")).forEach(k => localStorage.removeItem(k));
    renderStats();
  }
};

/* ---------- Service Worker ---------- */
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}