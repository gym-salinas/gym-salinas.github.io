'use strict';
(function () {
  const APP_VERSION = '1.5.1';
  const DB_NAME = 'gym_salinas_db';
  const KV = 'kv';
  const PH = 'photos';
  const DAY_MS = 86400000;
  const POSES = ['frente', 'perfil', 'espalda'];
  const POSE_LABEL = { frente: 'Frente', perfil: 'Perfil', espalda: 'Espalda' };

  // ================= Rutina =================
  const EX = {
    cajon: { name: 'Saltos al cajón', kind: 'cajon', sets: 1, warmup: false, target: '1 serie continua · 60 a 100 reps', note: 'Manos en la cintura, bajar a fondo y explotar hacia arriba' },
    sentadilla: { name: 'Sentadilla', kind: 'peso', sets: 3, reps: 5, warmup: true, target: '3 series × 5 reps', note: 'Bajar lento, subir explosivo' },
    pesoMuerto: { name: 'Peso muerto', kind: 'peso', sets: 3, reps: 7, warmup: true, target: '3 series × 7 reps', note: 'Siempre con más kg que la sentadilla' },
    bulgara: { name: 'Búlgara', kind: 'mancuerna', sets: 3, reps: 7, warmup: false, target: '3 series × 7 reps por pierna' },
    hiit: { name: 'HIIT', kind: 'hiit', sets: 0, warmup: false, target: 'Cinta · 2 min de calentamiento y 4 rondas de 1 min rápido y 1 lento' },
    barras: { name: 'Barras', kind: 'asistido', sets: 4, reps: 8, warmup: false, target: '4 series iguales × 8 a 12 reps', tg: ['salto', 'ayuda', 'extra'] },
    pressBanca: { name: 'Press banca', kind: 'peso', sets: 3, reps: 6, warmup: true, target: '3 series × 5 a 7 reps', note: 'Subir rápido' },
    remo: { name: 'Remo sentado', kind: 'peso', sets: 3, reps: 8, warmup: true, target: '3 series × 8 reps' },
    fondos: { name: 'Fondos asistidos', kind: 'asistido', sets: 3, reps: 8, warmup: false, target: '3 series × 8 a 12 reps', tg: ['ayuda', 'extra'] },
    jalon: { name: 'Jalón al pecho', kind: 'peso', sets: 3, reps: 8, warmup: false, target: '3 series × 8 reps' },
    vuelos: { name: 'Vuelos laterales', kind: 'mancuerna', sets: 3, reps: 8, warmup: false, target: '3 series × 8 reps' },
    biceps: { name: 'Bíceps con mancuernas', kind: 'mancuerna', sets: 3, reps: 8, warmup: false, target: '3 series × 8 reps' }
  };
  const DAYS = {
    piernas: ['cajon', 'sentadilla', 'pesoMuerto', 'bulgara', 'hiit'],
    brazos: ['barras', 'pressBanca', 'remo', 'fondos', 'jalon', 'vuelos', 'biceps']
  };
  const DAY_LABEL = { piernas: 'Piernas', brazos: 'Brazos' };
  const DAY_CLS = { piernas: 'leg', brazos: 'arm' };
  const OTHER = { piernas: 'brazos', brazos: 'piernas' };

  function exDef(key) {
    if (EX[key]) return EX[key];
    const c = S && S.custom.find(x => x.key === key);
    if (c) return { name: c.name, kind: c.kind === 'tiempo' ? 'extraTiempo' : 'extraReps', sets: 1, warmup: false, target: c.kind === 'tiempo' ? 'Ejercicio extra por tiempo' : 'Ejercicio extra', custom: true };
    return { name: key, kind: 'extraReps', sets: 1, warmup: false, target: '', custom: true };
  }

  // ================= Utilidades =================
  const $ = (sel, root) => (root || document).querySelector(sel);
  const pad2 = n => String(n).padStart(2, '0');
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const MES3 = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const DIA3 = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  function ymd(d) { d = d instanceof Date ? d : new Date(d); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function today() { return ymd(new Date()); }
  function parseYmd(s) { const p = s.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }
  function daysBetween(a, b) { return Math.round((parseYmd(b) - parseYmd(a)) / DAY_MS); }
  function addDays(s, n) { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); }
  function fmtShort(s) { const d = parseYmd(s); return DIA3[d.getDay()] + ' ' + d.getDate() + ' ' + MES3[d.getMonth()]; }
  function fmtDM(s) { const d = parseYmd(s); return d.getDate() + ' ' + MES3[d.getMonth()]; }
  function fmtLong(s) { const d = parseYmd(s); const t = DIAS[d.getDay()]; return t.charAt(0).toUpperCase() + t.slice(1) + ' ' + d.getDate() + ' de ' + MESES[d.getMonth()]; }
  function fmtClock(sec) { sec = Math.max(0, Math.floor(sec)); const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60; return h ? h + ':' + pad2(m) + ':' + pad2(s) : m + ':' + pad2(s); }
  function fmtHM(ms) { const d = new Date(ms); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  function fmtNum(n, dec) { if (n == null || !isFinite(n)) return ''; const f = Math.pow(10, dec == null ? 1 : dec); return String(Math.round(n * f) / f).replace('.', ','); }
  function fmtMin(sec) { if (sec == null) return '—'; const m = Math.round(sec / 60); return m >= 60 ? Math.floor(m / 60) + ' h ' + (m % 60) + ' min' : m + ' min'; }
  function parseNum(s, min, max) {
    if (s == null) return null;
    const t = String(s).trim().replace(',', '.');
    if (t === '') return null;
    if (!/^\d+(\.\d*)?$/.test(t)) return NaN;
    const n = Number(t);
    if (!isFinite(n) || n < min || n > max) return NaN;
    return n;
  }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function num(v, min, max) { return typeof v === 'number' && isFinite(v) && v >= min && v <= max ? v : null; }
  function str(v, max) { return typeof v === 'string' ? v.slice(0, max) : ''; }
  const isYmd = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
  function mondayOf(d) { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; }
  function vib(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (_) { /* sin vibración */ } }

  function h(tag, p) {
    const el = document.createElement(tag);
    if (p) {
      for (const k in p) {
        const v = p[k];
        if (v == null || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k === 'style') Object.assign(el.style, v);
        else if (k === 'text') el.textContent = v;
        else if (k === 'value') el.value = v;
        else if (k === 'checked') el.checked = !!v;
        else if (k.slice(0, 2) === 'on' && typeof v === 'function') el.addEventListener(k.slice(2), v);
        else el.setAttribute(k, v === true ? '' : String(v));
      }
    }
    for (let i = 2; i < arguments.length; i++) add(el, arguments[i]);
    return el;
  }
  function add(el, c) {
    if (c == null || c === false) return;
    if (Array.isArray(c)) { c.forEach(x => add(el, x)); return; }
    el.appendChild(typeof c === 'object' ? c : document.createTextNode(String(c)));
  }
  const SVG = 'http://www.w3.org/2000/svg';
  function sv(tag, attrs) {
    const el = document.createElementNS(SVG, tag);
    if (attrs) for (const k in attrs) if (attrs[k] != null) el.setAttribute(k, String(attrs[k]));
    for (let i = 2; i < arguments.length; i++) if (arguments[i]) el.appendChild(arguments[i]);
    return el;
  }
  const ICONS = {
    home: ['M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z'],
    chart: ['M4 4v16h16', 'M7 15l4-4 3 3 5-6'],
    camera: ['M5 7h3l2-3h4l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z', 'M12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z'],
    settings: ['M4 7h9M17 7h3M4 17h3M11 17h9', 'M15 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4z', 'M9 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z'],
    back: ['M15 6l-6 6 6 6'], prev: ['M15 6l-6 6 6 6'], next: ['M9 6l6 6-6 6'],
    clock: ['M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16z', 'M12 9v4l2 2M9 3h6'],
    check: ['M5 12.5l4.5 4.5L19 7.5'],
    trash: ['M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3'],
    plus: ['M12 5v14M5 12h14'],
    edit: ['M4 20h4L19 9l-4-4L4 16z']
  };
  function ico(name, size) {
    const s = size || 22;
    const el = sv('svg', { width: s, height: s, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' });
    for (const d of ICONS[name] || []) el.appendChild(sv('path', { d }));
    return el;
  }
  const MOUTH = { r: 'M8 14c1 1.4 2.3 2.1 4 2.1s3-.7 4-2.1', n: 'M8.5 15h7', l: 'M8 16.5c1-1.4 2.3-2.1 4-2.1s3 .7 4 2.1' };
  function faceIco(f, size) {
    const s = size || 28;
    const el = sv('svg', { width: s, height: s, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'aria-hidden': 'true' });
    el.appendChild(sv('circle', { cx: 12, cy: 12, r: 10 }));
    el.appendChild(sv('path', { d: MOUTH[f] }));
    el.appendChild(sv('path', { d: 'M9 9.5h.01M15 9.5h.01' }));
    return el;
  }
  const FACE_LABEL = { r: 'Rápida', n: 'Normal', l: 'Lenta' };

  // ================= Estado =================
  let S = null;
  const ui = {
    route: 'inicio', calY: null, calM: null, chartKey: 'sentadilla', chartMetric: null, chartRange: '3m',
    pose: 'frente', cmpL: null, cmpR: null, editId: null, resumenId: null, sportDate: null,
    lastTap: {}, lastFace: {}, banner: null, saveFailed: false, forgotAsked: false, nt: null, errors: [], noDb: false
  };

  function defaultSettings() {
    return { restSet: 150, restEx: 120, restWarm: 90, warn: 20, dark: false, weightDays: 14, photoDays: 42, tg: { barras: { salto: true, ayuda: true, extra: false }, fondos: { ayuda: true, extra: false } } };
  }
  function emptyState() {
    return { v: 1, settings: defaultSettings(), workouts: [], active: null, timer: null, days: {}, weights: [], photoSets: [], hiitSpeeds: {}, custom: [], sportTimer: null, lastBackup: null, seeded: false, drive: null };
  }
  function newSet() {
    return { id: uid(), warmup: false, done: false, face: null, doneAt: null, kg: null, each: null, count: 2, reps: null, ayuda: null, extra: null, salto: false, nivel: null, secs: null, sw: null };
  }
  const BOX = [20, 24, 30];
  const boxFromLevel = v => (v === 1 ? 20 : v === 2 ? 24 : v === 3 ? 30 : v);
  function exEntry(key, status, sets) { return { key, status, slow: false, sets: sets || [], hiit: null, note: '' }; }

  function seedDay0(st) {
    const mk = o => Object.assign(newSet(), { done: true }, o);
    const w = { id: uid(), type: 'piernas', date: '2026-12-05', startedAt: null, endedAt: null, lastActivity: null, warmupDone: true, current: null, order: DAYS.piernas.slice(), ex: {}, day0: true };
    w.ex.cajon = exEntry('cajon', 'done', [mk({ nivel: 20, reps: 30 }), mk({ nivel: 24, reps: 20 })]);
    w.ex.sentadilla = exEntry('sentadilla', 'done', [mk({ warmup: true, kg: 20, reps: 5 }), mk({ kg: 30, reps: 5 }), mk({ kg: 30, reps: 5 }), mk({ kg: 30, reps: 5 })]);
    w.ex.pesoMuerto = exEntry('pesoMuerto', 'done', [mk({ warmup: true, kg: 30, reps: 7 }), mk({ kg: 40, reps: 7 }), mk({ kg: 40, reps: 7 }), mk({ kg: 40, reps: 7 })]);
    w.ex.bulgara = exEntry('bulgara', 'done', [mk({ each: 10, count: 2, reps: 7 }), mk({ each: 10, count: 2, reps: 7 })]);
    w.ex.hiit = exEntry('hiit', 'done', []);
    w.ex.hiit.hiit = { level: 8, minutes: 10, warm: 5.7, fast: 8.8, slow: null, done: true };
    st.workouts.push(w);
    st.hiitSpeeds['8'] = { warm: 5.7, fast: 8.8, slow: null };
    st.seeded = true;
  }

  function validKey(k) { return typeof k === 'string' && k.length <= 80 && (EX[k] || k.slice(0, 2) === 'x:'); }
  function normSet(s) {
    if (!s || typeof s !== 'object') return null;
    return {
      id: str(s.id, 40) || uid(), warmup: s.warmup === true, done: s.done === true,
      face: ['r', 'n', 'l'].indexOf(s.face) >= 0 ? s.face : null, doneAt: num(s.doneAt, 0, 9e15),
      kg: num(s.kg, 0, 1000), each: num(s.each, 0, 500), count: s.count === 1 ? 1 : 2, reps: num(s.reps, 0, 1000),
      ayuda: num(s.ayuda, 0, 300), extra: num(s.extra, 0, 300), salto: s.salto === true, nivel: num(s.nivel, 0, 50),
      secs: num(s.secs, 0, 36000), sw: num(s.sw, 0, 9e15), added: s.added === true
    };
  }
  function normHiit(x) {
    if (!x || typeof x !== 'object') return null;
    // El calentamiento va a la misma velocidad que los minutos lentos: si falta una, vale la otra.
    const warm = num(x.warm, 0, 40), slow = num(x.slow, 0, 40);
    return { level: num(x.level, 1, 50), minutes: num(x.minutes, 1, 180) || 10, warm: warm != null ? warm : slow, fast: num(x.fast, 0, 40), slow: slow != null ? slow : warm, done: x.done === true };
  }
  function normalizeState(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('estado inválido');
    if (!Array.isArray(raw.workouts)) throw new Error('sin entrenos');
    const st = emptyState();
    const rs = raw.settings || {};
    const d = st.settings;
    d.restSet = num(rs.restSet, 15, 900) || d.restSet;
    d.restEx = num(rs.restEx, 15, 900) || d.restEx;
    d.restWarm = num(rs.restWarm, 15, 900) || d.restWarm;
    d.warn = num(rs.warn, 0, 120) != null ? rs.warn : d.warn;
    d.dark = rs.dark === true;
    d.weightDays = num(rs.weightDays, 1, 90) || d.weightDays;
    d.photoDays = num(rs.photoDays, 7, 180) || d.photoDays;
    const tg = rs.tg || {};
    for (const k of ['barras', 'fondos']) for (const f in d.tg[k]) if (tg[k] && typeof tg[k][f] === 'boolean') d.tg[k][f] = tg[k][f];
    const ids = new Set();
    for (const w of raw.workouts) {
      if (!w || typeof w !== 'object' || !DAYS[w.type] || !isYmd(w.date)) continue;
      const id = str(w.id, 40);
      if (!id || ids.has(id)) continue;
      ids.add(id);
      const nw = { id, type: w.type, date: w.date, startedAt: num(w.startedAt, 0, 9e15), endedAt: num(w.endedAt, 0, 9e15), lastActivity: num(w.lastActivity, 0, 9e15), warmupDone: w.warmupDone === true, current: null, order: [], ex: {}, day0: w.day0 === true };
      const ex = w.ex && typeof w.ex === 'object' ? w.ex : {};
      for (const k of Object.keys(ex)) {
        if (!validKey(k)) continue;
        const e = ex[k];
        if (!e || typeof e !== 'object') continue;
        const ne = exEntry(k, ['pending', 'done', 'skipped'].indexOf(e.status) >= 0 ? e.status : 'done', []);
        ne.slow = e.slow === true;
        ne.note = str(e.note, 300);
        if (Array.isArray(e.sets)) for (const s of e.sets.slice(0, 60)) { const ns = normSet(s); if (ns) ne.sets.push(ns); }
        if (k === 'cajon') for (const x of ne.sets) x.nivel = boxFromLevel(x.nivel);
        ne.hiit = normHiit(e.hiit);
        nw.ex[k] = ne;
      }
      const order = Array.isArray(w.order) ? w.order.filter(k => validKey(k) && nw.ex[k]) : [];
      for (const k of Object.keys(nw.ex)) if (order.indexOf(k) < 0) order.push(k);
      nw.order = order.filter((k, i) => order.indexOf(k) === i);
      nw.current = typeof w.current === 'string' && nw.ex[w.current] ? w.current : null;
      st.workouts.push(nw);
    }
    st.active = typeof raw.active === 'string' && st.workouts.some(w => w.id === raw.active && !w.endedAt) ? raw.active : null;
    if (raw.timer && typeof raw.timer === 'object' && st.active) {
      const t = raw.timer;
      const sa = num(t.startedAt, 0, 9e15), ea = num(t.endsAt, 0, 9e15);
      if (sa && ea && ea >= sa) st.timer = { startedAt: sa, endsAt: ea, kind: t.kind === 'exercise' || t.kind === 'warm' ? t.kind : 'set', warned: t.warned === true, ended: t.ended === true, from: str(t.from, 40) || null };
    }
    if (raw.days && typeof raw.days === 'object') {
      for (const k of Object.keys(raw.days)) {
        if (!isYmd(k)) continue;
        const dd = raw.days[k] || {};
        const sports = Array.isArray(dd.sports) ? dd.sports.filter(x => x && typeof x === 'object').map(x => ({ id: str(x.id, 40) || uid(), name: str(x.name, 60) || 'Deporte', minutes: num(x.minutes, 0, 1440), note: str(x.note, 300) })).slice(0, 20) : [];
        if (dd.rest === true || sports.length) st.days[k] = { rest: dd.rest === true, sports };
      }
    }
    if (Array.isArray(raw.weights)) {
      for (const x of raw.weights) if (x && isYmd(x.date) && num(x.kg, 20, 400) != null) st.weights.push({ date: x.date, kg: x.kg });
      st.weights.sort((a, b) => (a.date < b.date ? -1 : 1));
    }
    if (Array.isArray(raw.photoSets)) {
      for (const p of raw.photoSets) {
        if (!p || !isYmd(p.date)) continue;
        const photos = {};
        if (p.photos && typeof p.photos === 'object') for (const pose of POSES) if (typeof p.photos[pose] === 'string' && p.photos[pose].length <= 60) photos[pose] = p.photos[pose];
        st.photoSets.push({ id: str(p.id, 40) || uid(), date: p.date, kg: num(p.kg, 20, 400), photos });
      }
      st.photoSets.sort((a, b) => (a.date < b.date ? -1 : 1));
    }
    if (raw.hiitSpeeds && typeof raw.hiitSpeeds === 'object') {
      for (const k of Object.keys(raw.hiitSpeeds)) {
        const x = raw.hiitSpeeds[k];
        if (!/^\d{1,2}$/.test(k) || !x) continue;
        const wa = num(x.warm, 0, 40), sl = num(x.slow, 0, 40);
        st.hiitSpeeds[k] = { warm: wa != null ? wa : sl, fast: num(x.fast, 0, 40), slow: sl != null ? sl : wa };
      }
    }
    if (Array.isArray(raw.custom)) {
      for (const c of raw.custom) if (c && validKey(c.key) && c.key.slice(0, 2) === 'x:' && str(c.name, 40)) st.custom.push({ key: c.key, name: str(c.name, 40), kind: c.kind === 'tiempo' ? 'tiempo' : 'reps' });
    }
    if (raw.sportTimer && num(raw.sportTimer.startedAt, 0, 9e15)) st.sportTimer = { startedAt: raw.sportTimer.startedAt };
    st.lastBackup = num(raw.lastBackup, 0, 9e15);
    st.seeded = raw.seeded === true;
    if (raw.drive && typeof raw.drive === 'object') {
      const d0 = raw.drive, photos = {};
      if (d0.photos && typeof d0.photos === 'object') for (const k of Object.keys(d0.photos)) if (k.length <= 60 && typeof d0.photos[k] === 'string' && /^[A-Za-z0-9_-]{5,200}$/.test(d0.photos[k])) photos[k] = d0.photos[k];
      const ids = {};
      if (d0.ids && typeof d0.ids === 'object') for (const k of ['root', 'fotos', 'data']) if (typeof d0.ids[k] === 'string' && /^[A-Za-z0-9_-]{5,200}$/.test(d0.ids[k])) ids[k] = d0.ids[k];
      st.drive = { email: str(d0.email, 120), week: isYmd(d0.week) ? d0.week : null, last: num(d0.last, 0, 9e15), pending: d0.pending === true, photos, ids };
    }
    return st;
  }

  // ================= Guardado (IndexedDB) =================
  const DB = {
    db: null,
    open() {
      return new Promise((res, rej) => {
        if (!('indexedDB' in window)) { rej(new Error('sin indexedDB')); return; }
        const rq = indexedDB.open(DB_NAME, 1);
        rq.onupgradeneeded = () => {
          const db = rq.result;
          if (!db.objectStoreNames.contains(KV)) db.createObjectStore(KV);
          if (!db.objectStoreNames.contains(PH)) db.createObjectStore(PH);
        };
        rq.onsuccess = () => { DB.db = rq.result; DB.db.onversionchange = () => DB.db.close(); res(); };
        rq.onerror = () => rej(rq.error);
        rq.onblocked = () => rej(new Error('base bloqueada'));
      });
    },
    tx(store, mode, fn) {
      return new Promise((res, rej) => {
        if (!DB.db) { rej(new Error('sin base')); return; }
        let out;
        const t = DB.db.transaction(store, mode);
        const r = fn(t.objectStore(store));
        if (r) r.onsuccess = () => { out = r.result; };
        t.oncomplete = () => res(out);
        t.onerror = () => rej(t.error);
        t.onabort = () => rej(t.error || new Error('abortado'));
      });
    },
    get(store, key) { return DB.tx(store, 'readonly', os => os.get(key)); },
    put(store, key, val) { return DB.tx(store, 'readwrite', os => os.put(val, key)); },
    del(store, key) { return DB.tx(store, 'readwrite', os => os.delete(key)); }
  };

  let saveTimer = null, saving = false, saveAgain = false, lastGoodAt = 0;
  // Guarda a más tardar 120 ms después del primer cambio, aunque sigas tocando cosas.
  function save() { if (saveTimer) return; saveTimer = setTimeout(flush, 120); }
  async function flush() {
    clearTimeout(saveTimer); saveTimer = null;
    if (!DB.db) return;
    if (saving) { saveAgain = true; return; }
    saving = true;
    try {
      await DB.put(KV, 'state', S);
      if (Date.now() - lastGoodAt > 5 * 60000) { lastGoodAt = Date.now(); await DB.put(KV, 'lastgood', S); }
      if (ui.saveFailed) { ui.saveFailed = false; render(); }
    } catch (e) {
      logError('guardar', e);
      if (!ui.saveFailed) { ui.saveFailed = true; render(); }
      setTimeout(save, 3000);
    } finally {
      saving = false;
      if (saveAgain) { saveAgain = false; flush(); }
    }
  }
  async function flushNow() { await flush(); while (saving) await new Promise(r => setTimeout(r, 30)); }

  function logError(where, e) {
    const msg = (where + ': ' + (e && (e.stack || e.message) ? (e.stack || e.message) : String(e))).slice(0, 600);
    ui.errors.push({ t: Date.now(), msg });
    if (ui.errors.length > 30) ui.errors.shift();
    if (DB.db) DB.put(KV, 'errors', ui.errors).catch(() => {});
    try { console.error(msg); } catch (_) { /* nada */ }
  }
  window.addEventListener('error', ev => { logError('global', ev.error || ev.message); toast('Algo falló, pero tus datos están a salvo.'); });
  window.addEventListener('unhandledrejection', ev => { logError('promesa', ev.reason); });

  async function load() {
    try { await DB.open(); } catch (e) {
      logError('abrir base', e);
      ui.noDb = true; S = emptyState(); seedDay0(S); return;
    }
    try { const er = await DB.get(KV, 'errors'); if (Array.isArray(er)) ui.errors = er.slice(-30); } catch (_) { /* nada */ }
    let raw = null;
    try { raw = await DB.get(KV, 'state'); } catch (e) { logError('leer', e); }
    if (raw == null) { S = emptyState(); seedDay0(S); await flushNow(); return; }
    try {
      S = normalizeState(raw);
      lastGoodAt = Date.now();
      DB.put(KV, 'lastgood', S).catch(e => logError('copia buena', e));
    } catch (e) {
      logError('datos dañados', e);
      try { await DB.put(KV, 'corrupt_' + Date.now(), raw); } catch (_) { /* nada */ }
      let good = null;
      try { good = await DB.get(KV, 'lastgood'); } catch (_) { /* nada */ }
      try { S = normalizeState(good); ui.banner = 'Tus datos tenían un problema. Volví a la última versión buena y guardé aparte la copia dañada.'; }
      catch (_) { S = emptyState(); seedDay0(S); ui.banner = 'No pude leer tus datos guardados. Carga tu último respaldo desde Configuración.'; }
      await flushNow();
    }
  }

  async function askPersist() {
    try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (_) { /* nada */ }
  }

  // ================= Fotos =================
  const urlCache = new Map();
  async function photoURL(id) {
    if (urlCache.has(id)) return urlCache.get(id);
    const b = await DB.get(PH, id);
    if (!b) return null;
    const u = URL.createObjectURL(b);
    urlCache.set(id, u);
    return u;
  }
  function hydratePhotos() {
    document.querySelectorAll('img[data-photo]').forEach(img => {
      const id = img.getAttribute('data-photo');
      photoURL(id).then(u => { if (u) img.src = u; else img.replaceWith(h('span', { text: 'Foto no disponible' })); }).catch(e => logError('foto', e));
    });
  }
  function loadImg(file) {
    return new Promise((res, rej) => {
      const u = URL.createObjectURL(file);
      const im = new Image();
      im.onload = () => { res(im); setTimeout(() => URL.revokeObjectURL(u), 1000); };
      im.onerror = () => { URL.revokeObjectURL(u); rej(new Error('imagen ilegible')); };
      im.src = u;
    });
  }
  async function compress(file) {
    let src;
    try { src = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (_) { src = await loadImg(file); }
    const max = 1080;
    const sc = Math.min(1, max / Math.max(src.width, src.height));
    const w = Math.max(1, Math.round(src.width * sc)), hh = Math.max(1, Math.round(src.height * sc));
    const c = document.createElement('canvas');
    c.width = w; c.height = hh;
    c.getContext('2d').drawImage(src, 0, 0, w, hh);
    if (src.close) src.close();
    return new Promise((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error('no se pudo comprimir'))), 'image/jpeg', 0.82));
  }
  function blobToDataURL(b) {
    return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(b); });
  }
  function dataURLToBlob(u) {
    const i = u.indexOf(',');
    const mime = u.slice(5, u.indexOf(';'));
    const bin = atob(u.slice(i + 1));
    const arr = new Uint8Array(bin.length);
    for (let k = 0; k < bin.length; k++) arr[k] = bin.charCodeAt(k);
    return new Blob([arr], { type: mime });
  }

  // ================= Modal y aviso =================
  function toast(msg) {
    const t = $('#toast');
    if (!t) return;
    t.textContent = msg; t.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(() => { t.hidden = true; }, 2800);
  }
  function modal(o) {
    const root = $('#modal-root');
    root.replaceChildren();
    const box = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'm-title' },
      h('h2', { id: 'm-title', class: 'm-title', text: o.title }),
      o.body ? h('div', { class: 'm-body' }, o.body) : null,
      h('div', { class: 'm-actions' }, (o.actions || []).map(a => h('button', {
        class: 'btn btn-block ' + (a.primary ? 'btn-primary' : a.danger ? 'btn-danger' : ''),
        onclick: () => { if (a.onClick && a.onClick() === false) return; closeModal(); }
      }, a.label))));
    root.appendChild(h('div', { class: 'backdrop', onclick: ev => { if (ev.target === ev.currentTarget && !o.sticky) closeModal(); } }, box));
    root.hidden = false;
    const f = box.querySelector('input, button.btn-primary, button');
    if (f) setTimeout(() => f.focus(), 30);
  }
  function closeModal() { const r = $('#modal-root'); if (r) { r.hidden = true; r.replaceChildren(); } }
  function confirmBox(title, text, okLabel, onOk, danger) {
    modal({ title, body: text ? h('p', { text }) : null, actions: [{ label: okLabel, primary: !danger, danger: !!danger, onClick: onOk }, { label: 'Cancelar' }] });
  }

  // ================= Entrenos: consultas =================
  function sortedWorkouts() {
    return S.workouts.slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.startedAt || 0) - (b.startedAt || 0)));
  }
  function activeW() { return S.active ? S.workouts.find(w => w.id === S.active) || null : null; }
  function workSets(e) { return e.sets.filter(s => !s.warmup); }
  function doneWork(e) { return e.sets.filter(s => !s.warmup && s.done); }
  // La última nota que escribiste en este ejercicio, aunque ese día no lo hayas hecho
  function lastNote(key, excludeId) {
    const ws = sortedWorkouts();
    for (let i = ws.length - 1; i >= 0; i--) {
      const e = ws[i].ex[key];
      if (ws[i].id !== excludeId && e && e.note) return { w: ws[i], e };
    }
    return null;
  }
  function lastSession(key, excludeId) {
    const ws = sortedWorkouts();
    for (let i = ws.length - 1; i >= 0; i--) {
      const w = ws[i];
      if (w.id === excludeId) continue;
      const e = w.ex[key];
      if (!e) continue;
      if (key === 'hiit' ? e.hiit && e.hiit.done : doneWork(e).length) return { w, e };
    }
    return null;
  }
  function setWeight(s, kind) {
    if (kind === 'mancuerna') return s.each != null ? s.each * (s.count || 2) : null;
    if (kind === 'peso' || kind === 'extraReps') return s.kg;
    return null;
  }
  function volumeOf(e, kind) {
    let v = 0;
    for (const s of doneWork(e)) { const wt = setWeight(s, kind); if (wt != null && s.reps != null) v += wt * s.reps; }
    return v;
  }
  function workoutVolume(w) { let v = 0; for (const k of w.order) if (w.ex[k]) v += volumeOf(w.ex[k], exDef(k).kind); return v; }
  function faceOfSets(sets) {
    let any = false, n = false, l = false;
    for (const s of sets) { if (s.face) any = true; if (s.face === 'n') n = true; if (s.face === 'l') l = true; }
    return !any ? 'none' : l ? 'l' : n ? 'n' : 'r';
  }
  function durationSec(w) { return w.startedAt ? ((w.endedAt || Date.now()) - w.startedAt) / 1000 : null; }
  function lastType() { const ws = sortedWorkouts(); return ws.length ? ws[ws.length - 1].type : null; }
  function nextType() { const t = lastType(); return t ? OTHER[t] : 'piernas'; }
  function findSet(id) {
    for (const w of S.workouts) for (const k in w.ex) { const s = w.ex[k].sets.find(x => x.id === id); if (s) return s; }
    return null;
  }

  function summarize(e, kind) {
    if (kind === 'hiit') {
      const x = e.hiit || {};
      return 'Nivel ' + (x.level != null ? x.level : '—') + ' · ' + (x.minutes || 10) + ' min' + (x.fast != null ? ' · rápido ' + fmtNum(x.fast) + ' km/h' : '');
    }
    const ws = doneWork(e);
    if (!ws.length) return 'Sin series';
    const r = s => (s.reps != null ? fmtNum(s.reps, 0) : '—');
    if (kind === 'cajon') return ws.map(s => (s.nivel != null ? fmtNum(s.nivel, 0) + '"' : '—') + ' × ' + r(s)).join(' · ');
    if (kind === 'extraTiempo') return ws.map(s => fmtClock(s.secs || 0)).join(' · ');
    if (kind === 'asistido') {
      const ay = ws.map(s => s.ayuda).filter(v => v != null);
      const ex = ws.map(s => s.extra).filter(v => v != null && v > 0);
      let t = ws.map(r).join(' · ') + ' reps';
      if (ay.length) t += ' · ayuda ' + fmtNum(Math.min.apply(null, ay)) + ' kg';
      if (ex.length) t += ' · +' + fmtNum(Math.max.apply(null, ex)) + ' kg';
      if (ws.some(s => s.salto)) t += ' · con salto';
      return t;
    }
    if (kind === 'mancuerna') {
      const same = ws.every(s => s.each === ws[0].each && s.count === ws[0].count);
      if (same) return ws[0].count + ' × ' + (ws[0].each != null ? fmtNum(ws[0].each) : '—') + ' kg × ' + ws.map(r).join(' · ');
      return ws.map(s => s.count + '×' + fmtNum(s.each) + '×' + r(s)).join(' · ');
    }
    const same = ws.every(s => s.kg === ws[0].kg);
    if (same) return (ws[0].kg != null ? fmtNum(ws[0].kg) : '—') + ' kg × ' + ws.map(r).join(' · ');
    return ws.map(s => fmtNum(s.kg) + '×' + r(s)).join(' · ') + ' kg';
  }
  function faceDots(sets) {
    const ws = sets.filter(s => !s.warmup && s.done);
    return h('span', { class: 'dots', 'aria-label': ws.map(s => (s.face ? FACE_LABEL[s.face] : 'sin carita')).join(', ') },
      ws.map(s => h('span', { class: 'dot ' + (s.face || '') })));
  }

  // ================= Entrenos: acciones =================
  function touch(w) { w.lastActivity = Date.now(); }
  function copyVals(s, from, warmup) {
    s.warmup = warmup;
    if (from) for (const k of ['kg', 'each', 'count', 'reps', 'ayuda', 'extra', 'salto', 'nivel']) s[k] = from[k];
    return s;
  }
  function buildEntry(key, wid) {
    const d = exDef(key);
    const e = exEntry(key, 'pending', []);
    if (d.kind === 'hiit') { e.hiit = { level: null, minutes: 10, warm: null, fast: null, slow: null, done: false }; return e; }
    const prev = lastSession(key, wid);
    const pw = prev ? prev.e.sets.find(s => s.warmup && s.done) : null;
    const pk = prev ? doneWork(prev.e) : [];
    if (d.warmup) e.sets.push(copyVals(newSet(), pw, true));
    // Los extras repiten las filas de la vez anterior; el resto sigue el plan.
    // El cajón es una sola tanda: toma la última altura y reps que usaste.
    if (d.kind === 'cajon') { e.sets.push(copyVals(newSet(), pk[pk.length - 1] || null, false)); return e; }
    const n = d.custom ? Math.max(1, pk.length) : Math.max(1, d.sets);
    for (let i = 0; i < n; i++) e.sets.push(copyVals(newSet(), pk[i] || pk[pk.length - 1] || null, false));
    return e;
  }
  function startWorkout(type) {
    if (activeW()) { go('entreno'); return; }
    const now = Date.now();
    const w = { id: uid(), type, date: today(), startedAt: now, endedAt: null, lastActivity: now, warmupDone: false, current: null, order: DAYS[type].slice(), ex: {}, day0: false };
    for (const k of w.order) w.ex[k] = buildEntry(k, w.id);
    S.workouts.push(w);
    S.active = w.id; S.timer = null;
    if (S.days[w.date] && S.days[w.date].rest) S.days[w.date].rest = false;
    flush(); askPersist();
    go('entreno');
  }
  function nextPending(w, exclude) { return w.order.find(k => k !== exclude && w.ex[k] && w.ex[k].status === 'pending') || null; }
  function startRest(kind, from) {
    const dur = kind === 'exercise' ? S.settings.restEx : kind === 'warm' ? S.settings.restWarm : S.settings.restSet;
    const now = Date.now();
    S.timer = { startedAt: now, endsAt: now + dur * 1000, kind, warned: dur <= S.settings.warn, ended: false, from: from || null };
    if (kind !== 'exercise') ui.stay = null;
  }
  function markFace(w, key, setId, face) {
    const e = w.ex[key];
    const s = e && e.sets.find(x => x.id === setId);
    if (!s) return;
    const now = Date.now();
    // Doble toque en la misma carita: se ignora. Tocar otra carita al tiro sí vale (es una corrección).
    const lt = ui.lastFace[setId];
    if (lt && now - lt.t < 900 && lt.f === face) return;
    ui.lastFace[setId] = { t: now, f: face };
    touch(w);
    if (s.done && s.face === face) { undoSet(w, key, s); return; }
    if (s.done) { s.face = face; save(); render(); return; }
    s.done = true; s.face = face; s.doneAt = now;
    if (e.status !== 'pending') e.status = 'pending';
    const left = workSets(e).filter(x => !x.done).length;
    if (face === 'l' && left > 0) {
      startRest('set', setId); save(); render();
      modal({
        title: 'Serie lenta',
        body: h('p', { text: 'Tu entrenador recomienda no seguir cuando la serie sale lenta. ¿Terminar el ejercicio?' }),
        actions: [{ label: 'Terminar ejercicio', primary: true, onClick: () => finishExercise(w, key, true) }, { label: 'Seguir igual' }]
      });
      return;
    }
    if (left === 0) { finishExercise(w, key, false, setId); return; }
    startRest('set', setId); save(); render();
  }
  // Quitar la carita (o el ✓): la serie vuelve a quedar pendiente, el ejercicio vuelve a ser el actual
  // y, si el descanso lo había empezado esa serie, se cancela.
  function undoSet(w, key, s) {
    const e = w.ex[key];
    s.done = false; s.face = null; s.doneAt = null;
    if (e.status !== 'pending') e.status = 'pending';
    w.current = key;
    if (S.timer && S.timer.from === s.id) S.timer = null;
    save(); render();
  }
  function markDone(w, key, setId) {
    const e = w.ex[key];
    const s = e && e.sets.find(x => x.id === setId);
    if (!s) return;
    const now = Date.now();
    if (ui.lastTap[setId] && now - ui.lastTap[setId] < 900) return;
    ui.lastTap[setId] = now;
    touch(w);
    if (s.done) { undoSet(w, key, s); return; }
    if (s.sw) { s.secs = Math.round((s.secs || 0) + (now - s.sw) / 1000); s.sw = null; }
    s.done = true; s.doneAt = now;
    // Calentamiento del ejercicio: descanso corto (1:30) antes de la primera serie
    if (s.warmup) { startRest('warm', setId); save(); render(); return; }
    if (e.status !== 'pending') e.status = 'pending';
    const left = workSets(e).filter(x => !x.done).length;
    if (left === 0) { finishExercise(w, key, false, setId); return; }
    startRest('set', setId); save(); render();
  }
  function finishExercise(w, key, slow, from) {
    const e = w.ex[key];
    if (!e) return;
    const any = doneWork(e).length > 0 || (e.hiit && e.hiit.done);
    e.status = any ? 'done' : 'skipped';
    if (slow) e.slow = true;
    e.sets = e.sets.filter(s => s.done);
    touch(w);
    const nxt = nextPending(w, key);
    w.current = nxt;
    if (nxt && any) { startRest('exercise', from); ui.stay = key; } else if (!nxt) S.timer = null;
    save(); render();
  }
  function skipExercise(w, key) {
    const e = w.ex[key];
    if (!e) return;
    if (doneWork(e).length) { finishExercise(w, key, false); return; }
    e.status = 'skipped'; e.sets = e.sets.filter(s => s.done);
    w.current = nextPending(w, key);
    touch(w); save(); render();
  }
  function deferExercise(w, key) {
    const others = w.order.filter(k => k !== key && k !== 'hiit' && w.ex[k].status === 'pending');
    if (!others.length) {
      const hp = w.ex.hiit && w.ex.hiit.status === 'pending';
      modal({
        title: 'Es el último pendiente',
        body: h('p', { text: exDef(key).name + ' es el último ejercicio pendiente' + (hp ? ' antes del HIIT' : '') + '. ¿Lo saltas hoy?' }),
        actions: [{ label: 'Saltarlo hoy', primary: true, onClick: () => skipExercise(w, key) }, { label: 'Hacerlo ahora' }]
      });
      return;
    }
    w.order = w.order.filter(k => k !== key);
    const hi = w.order.indexOf('hiit');
    if (hi >= 0) w.order.splice(hi, 0, key); else w.order.push(key);
    w.current = nextPending(w, key);
    touch(w); save(); render();
    toast(exDef(key).name + ' quedó para después');
  }
  function addSetTo(w, key) {
    const e = w.ex[key];
    const ws = workSets(e);
    const last = ws[ws.length - 1] || null;
    const ns = copyVals(newSet(), last, false);
    ns.added = true; // agregada con "+ Serie": se puede quitar si fue sin querer
    e.sets.push(ns);
    e.status = 'pending';
    if (w.current !== key) w.current = key;
    touch(w); save(); render();
  }
  function addExtra(w, name, kind) {
    name = name.trim().slice(0, 40);
    if (!name) return false;
    const slug = name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || uid();
    const key = 'x:' + slug.slice(0, 60);
    if (!S.custom.find(c => c.key === key)) S.custom.push({ key, name, kind: kind === 'tiempo' ? 'tiempo' : 'reps' });
    if (!w.ex[key]) {
      w.ex[key] = buildEntry(key, w.id);
      const hi = w.order.indexOf('hiit');
      if (hi >= 0 && w.ex.hiit.status === 'pending') w.order.splice(hi, 0, key); else w.order.push(key);
    } else w.ex[key].status = 'pending';
    w.current = key; w.warmupDone = true;
    touch(w); save(); render();
    return true;
  }
  function endWorkout(w, endAt) {
    for (const k of w.order) {
      const e = w.ex[k];
      if (!e) continue;
      for (const s of e.sets) if (s.sw) { s.secs = Math.round((s.secs || 0) + (Date.now() - s.sw) / 1000); s.sw = null; }
      if (e.status === 'pending') e.status = doneWork(e).length || (e.hiit && e.hiit.done) ? 'done' : 'skipped';
      e.sets = e.sets.filter(s => s.done);
    }
    w.endedAt = endAt || Date.now();
    if (w.startedAt && w.endedAt < w.startedAt) w.endedAt = w.startedAt;
    w.current = null; w.warmupDone = true;
    S.active = null; S.timer = null;
    lastGoodAt = 0;
    flush();
    ui.resumenId = w.id;
    go('resumen', true);
    driveAfterWorkout(w.id);
  }

  // ================= Cronómetros =================
  function tickTimer() {
    const t = S && S.timer;
    if (!t) return;
    const rem = (t.endsAt - Date.now()) / 1000;
    if (!t.warned && rem <= S.settings.warn && rem > 0) { t.warned = true; vib(200); save(); }
    if (!t.ended && rem <= 0) { t.ended = true; t.warned = true; if (rem > -5) vib([500, 200, 500]); save(); }
    if (rem < -600) { S.timer = null; save(); render(); }
  }
  function adjustTimer(sec) {
    const t = S.timer;
    if (!t) return;
    const now = Date.now();
    if (sec > 0) t.endsAt = Math.max(t.endsAt, now) + sec * 1000;
    else t.endsAt = Math.max(now, t.endsAt + sec * 1000);
    const rem = (t.endsAt - now) / 1000;
    t.ended = rem <= 0;
    t.warned = rem <= S.settings.warn;
    save(); updateLive();
  }
  function updateLive() {
    if (!S) return;
    const now = Date.now();
    const w = activeW();
    document.querySelectorAll('[data-live]').forEach(el => {
      const k = el.getAttribute('data-live');
      if (k === 'total') el.textContent = w && w.startedAt ? fmtClock((now - w.startedAt) / 1000) : '';
      else if (k === 'rest' && S.timer) { const rem = (S.timer.endsAt - now) / 1000; el.textContent = fmtClock(Math.max(0, Math.ceil(rem))); }
      else if (k === 'restbar' && S.timer) { const tot = Math.max(1, S.timer.endsAt - S.timer.startedAt); el.style.width = Math.min(100, Math.max(0, ((now - S.timer.startedAt) / tot) * 100)) + '%'; }
      else if (k === 'restlabel' && S.timer) {
        const ended = S.timer.endsAt <= now;
        const rem = (S.timer.endsAt - now) / 1000;
        el.textContent = ended ? 'Terminó tu descanso' : 'Descanso';
        const bar = el.closest('.restbar');
        if (bar) { bar.classList.toggle('ended', ended); bar.classList.toggle('warn', !ended && S.settings.warn > 0 && rem <= S.settings.warn); }
      } else if (k === 'sport' && S.sportTimer) el.textContent = fmtClock((now - S.sportTimer.startedAt) / 1000);
      else if (k === 'sw') { const s = findSet(el.getAttribute('data-set')); if (s) el.textContent = fmtClock((s.secs || 0) + (s.sw ? (now - s.sw) / 1000 : 0)); }
    });
  }

  let wake = null, wakeBusy = false;
  async function manageWake() {
    if (wakeBusy) return;
    const want = !!(S && activeW()) && document.visibilityState === 'visible';
    wakeBusy = true;
    try {
      if (want && !wake && navigator.wakeLock) {
        wake = await navigator.wakeLock.request('screen');
        wake.addEventListener('release', () => { wake = null; });
      } else if (!want && wake) { await wake.release(); wake = null; }
    } catch (_) { wake = null; } finally { wakeBusy = false; }
  }

  function checkForgotten() {
    const w = activeW();
    if (!w || ui.forgotAsked || !w.lastActivity) return;
    if (Date.now() - w.lastActivity < 2 * 3600 * 1000) return;
    ui.forgotAsked = true;
    const sug = w.lastActivity + 5 * 60000;
    const inp = h('input', { class: 'txt', type: 'time', value: fmtHM(sug), 'aria-label': 'Hora de término' });
    modal({
      title: '¿Olvidaste terminar el entreno?',
      sticky: true,
      body: [h('p', { text: 'Tu último registro fue el ' + fmtShort(ymd(w.lastActivity)) + ' a las ' + fmtHM(w.lastActivity) + '. ¿A qué hora terminaste?' }), h('label', { class: 'field' }, 'Hora de término', inp)],
      actions: [
        { label: 'Terminar con esa hora', primary: true, onClick: () => {
          const m = /^(\d{2}):(\d{2})$/.exec(inp.value);
          let end = sug;
          if (m) { const d = new Date(w.lastActivity); d.setHours(Number(m[1]), Number(m[2]), 0, 0); end = d.getTime(); }
          if (w.startedAt && end < w.startedAt) end = sug;
          endWorkout(w, end);
        } },
        { label: 'Seguir entrenando', onClick: () => { touch(w); save(); } }
      ]
    });
  }

  // ================= Navegación =================
  function go(route, replace) {
    ui.route = route;
    try { history[replace ? 'replaceState' : 'pushState']({ route }, ''); } catch (_) { /* nada */ }
    window.scrollTo(0, 0);
    render();
  }
  window.addEventListener('popstate', ev => {
    closeModal();
    ui.route = (ev.state && ev.state.route) || 'inicio';
    render();
  });

  // ================= Componentes =================
  function numInput(val, o) {
    const inp = h('input', { class: 'num', type: 'text', inputmode: 'decimal', autocomplete: 'off', enterkeyhint: 'done', value: val == null ? '' : fmtNum(val, o.dec == null ? 1 : o.dec), placeholder: o.ph || '', 'aria-label': o.label });
    inp.addEventListener('input', () => {
      const v = parseNum(inp.value, o.min, o.max);
      if (Number.isNaN(v) || (o.dec === 0 && v != null && !Number.isInteger(v))) { inp.classList.add('bad'); return; }
      inp.classList.remove('bad');
      o.set(v);
      if (o.touch) touch(o.touch);
      save();
    });
    inp.addEventListener('blur', () => { if (inp.classList.contains('bad')) toast('Revisa el número de ' + o.label.toLowerCase()); });
    inp.addEventListener('focus', () => { try { inp.select(); } catch (_) { /* nada */ } });
    return inp;
  }
  function header(title, sub, right) {
    return h('div', { class: 'between' }, h('div', null, h('h1', { text: title }), sub ? h('p', { class: 'small muted', text: sub }) : null), right || null);
  }
  function backBtn(label, fn) { return h('button', { class: 'back', onclick: fn || (() => history.back()) }, ico('back', 18), label || 'Volver'); }
  function pill(type) { return h('span', { class: 'pill ' + DAY_CLS[type], text: DAY_LABEL[type] }); }
  function tabbar() {
    const w = activeW();
    const tab = (route, label, iconEl, on) => h('button', { class: 'tab' + (on ? ' on' : ''), 'aria-current': on ? 'page' : null, onclick: () => {
      if ((route === 'piernas' || route === 'brazos') && w && w.type === route) { go('entreno'); return; }
      ui.dia = route === 'piernas' || route === 'brazos' ? route : ui.dia;
      go(route === 'piernas' || route === 'brazos' ? 'dia' : route);
    } }, iconEl, label);
    const r = ui.route;
    return h('nav', { class: 'tabbar', 'aria-label': 'Secciones' },
      tab('inicio', 'Inicio', ico('home'), r === 'inicio'),
      tab('piernas', 'Piernas', h('span', { class: 'tab-badge leg', text: 'P' }), r === 'dia' && ui.dia === 'piernas'),
      tab('brazos', 'Brazos', h('span', { class: 'tab-badge arm', text: 'B' }), r === 'dia' && ui.dia === 'brazos'),
      tab('graficos', 'Gráficos', ico('chart'), r === 'graficos'),
      tab('fotos', 'Fotos', ico('camera'), r === 'fotos'));
  }
  function banners() {
    const out = [];
    if (ui.saveFailed) out.push(h('div', { class: 'banner warn', role: 'alert' }, h('span', { text: 'No se pudo guardar en el teléfono. Sigo intentando; no cierres la app.' })));
    if (ui.noDb) out.push(h('div', { class: 'banner warn', role: 'alert' }, h('span', { text: 'Este navegador no deja guardar datos. Lo que anotes se perderá al cerrar.' })));
    if (ui.banner) out.push(h('div', { class: 'banner warn', role: 'alert' }, h('span', { text: ui.banner }), h('button', { class: 'btn', onclick: () => { ui.banner = null; render(); } }, 'OK')));
    return out;
  }

  // ================= Pantalla: Inicio =================
  function dayInfo(date) {
    const gym = S.workouts.filter(w => w.date === date).map(w => w.type);
    const d = S.days[date] || {};
    return { gym, rest: !!d.rest, sports: d.sports || [] };
  }
  function reminders() {
    const out = [];
    const t = today();
    // Cronómetro de deporte corriendo: que no quede olvidado si cerraste la app
    if (S.sportTimer) out.push([h('span', null, 'Cronómetro de deporte corriendo · ', h('span', { class: 'strong', 'data-live': 'sport' })), 'Ver', () => { ui.sportDate = t; go('deporte'); }]);
    const lw = S.weights[S.weights.length - 1];
    if (!lw) out.push(['Anota tu peso corporal para empezar el registro.', 'Anotar', weightModal]);
    else if (daysBetween(lw.date, t) >= S.settings.weightDays) out.push(['Toca pesarte: tu último registro fue hace ' + daysBetween(lw.date, t) + ' días.', 'Anotar', weightModal]);
    const lp = S.photoSets[S.photoSets.length - 1];
    if (!lp) out.push(['Saca tu primera tanda de fotos de progreso.', 'Fotos', () => go('fotos')]);
    else if (daysBetween(lp.date, t) >= S.settings.photoDays) out.push(['Toca una nueva tanda de fotos.', 'Fotos', () => go('fotos')]);
    if (S.drive && S.drive.pending) out.push(['El respaldo en Google Drive quedó pendiente.', 'Respaldar', () => driveRun('backup')]);
    else if (!S.drive && S.workouts.length > 1 && (!S.lastBackup || Date.now() - S.lastBackup > 7 * DAY_MS)) out.push(['Respaldo pendiente: conecta Google Drive o descárgalo.', 'Respaldar', () => go('config')]);
    return out.map(r => h('div', { class: 'banner' }, typeof r[0] === 'string' ? h('span', { text: r[0] }) : r[0], h('button', { class: 'btn btn-soft', onclick: r[2] }, r[1])));
  }
  function screenInicio() {
    const t = today();
    const w = activeW();
    const now = new Date();
    if (ui.calY == null) { ui.calY = now.getFullYear(); ui.calM = now.getMonth(); }
    const mon = mondayOf(now);
    const monS = ymd(mon), sunS = addDays(monS, 6);
    const week = S.workouts.filter(x => x.date >= monS && x.date <= sunS).length;
    const mPref = now.getFullYear() + '-' + pad2(now.getMonth() + 1);
    const month = S.workouts.filter(x => x.date.slice(0, 7) === mPref).length;
    let card;
    if (w) {
      card = h('div', { class: 'card', style: { display: 'flex', flexDirection: 'column', gap: '12px' } },
        h('div', { class: 'between' }, h('div', null, h('p', { class: 'small muted', text: 'Entreno en curso' }), h('p', { class: 'today-type ' + DAY_CLS[w.type], text: DAY_LABEL[w.type] })),
          h('span', { class: 'clock' }, ico('clock', 16), h('span', { 'data-live': 'total' }))),
        h('button', { class: 'btn btn-primary', onclick: () => go('entreno') }, 'Volver al entreno'));
    } else if (sortedWorkouts().some(x => x.date === t)) {
      // Hoy ya se entrenó: lo que sigue toca mañana
      const nt = nextType();
      const done = sortedWorkouts().filter(x => x.date === t).pop();
      card = h('div', { class: 'card', style: { display: 'flex', flexDirection: 'column', gap: '12px' } },
        h('div', { class: 'between' }, h('div', null, h('p', { class: 'small muted', text: 'Hoy ya entrenaste' }), h('p', { class: 'today-type ' + DAY_CLS[done.type], text: DAY_LABEL[done.type] })),
          h('span', { class: 'pill ' + DAY_CLS[nt], text: 'Mañana: ' + DAY_LABEL[nt].toLowerCase() })),
        h('p', { class: 'small muted', text: 'Mañana toca ' + DAY_LABEL[nt].toLowerCase() + '. Si hoy haces deporte, anótalo abajo.' }),
        h('button', { class: 'btn', onclick: () => startWorkout(nt) }, 'Entrenar ' + DAY_LABEL[nt].toLowerCase() + ' igual hoy'));
    } else {
      const nt = nextType();
      const lt = lastType();
      card = h('div', { class: 'card', style: { display: 'flex', flexDirection: 'column', gap: '12px' } },
        h('div', { class: 'between' }, h('div', null, h('p', { class: 'small muted', text: 'Hoy toca' }), h('p', { class: 'today-type ' + DAY_CLS[nt], text: DAY_LABEL[nt] })),
          lt ? h('span', { class: 'pill ' + DAY_CLS[lt], text: 'Último: ' + DAY_LABEL[lt].toLowerCase() }) : null),
        h('button', { class: 'btn btn-primary', onclick: () => startWorkout(nt) }, 'Iniciar día de ' + DAY_LABEL[nt].toLowerCase()),
        h('button', { class: 'btn-link', onclick: () => confirmBox('¿Hacer ' + DAY_LABEL[OTHER[nt]].toLowerCase() + ' hoy?', 'Hoy tocaba ' + DAY_LABEL[nt].toLowerCase() + '.', 'Sí, iniciar ' + DAY_LABEL[OTHER[nt]].toLowerCase(), () => startWorkout(OTHER[nt])) }, 'Hacer ' + DAY_LABEL[OTHER[nt]].toLowerCase() + ' en su lugar'));
    }
    const todayInfo = dayInfo(t);
    return [
      header('Gym Salinas', fmtLong(t), h('button', { class: 'icon-btn', 'aria-label': 'Configuración', onclick: () => go('config') }, ico('settings'))),
      banners(), reminders(), card,
      h('div', { class: 'grid2' },
        h('div', { class: 'card tight stat' }, h('p', { class: 'tiny muted', text: 'Esta semana' }), h('p', { class: 'v' }, String(week) + ' ', h('span', { text: week === 1 ? 'entreno' : 'entrenos' }))),
        h('div', { class: 'card tight stat' }, h('p', { class: 'tiny muted', text: MESES[now.getMonth()].charAt(0).toUpperCase() + MESES[now.getMonth()].slice(1) }), h('p', { class: 'v' }, String(month) + ' ', h('span', { text: month === 1 ? 'entreno' : 'entrenos' })))),
      calendarCard(),
      h('div', { class: 'grid3' },
        h('button', { class: 'btn', 'aria-pressed': todayInfo.rest ? 'true' : 'false', onclick: () => toggleRest(t) }, todayInfo.rest ? 'Descanso ✓' : 'Descanso'),
        h('button', { class: 'btn', onclick: () => { ui.sportDate = t; go('deporte'); } }, 'Deporte'),
        h('button', { class: 'btn btn-soft', onclick: weightModal }, 'Anotar peso'))
    ];
  }
  function toggleRest(date) {
    const d = S.days[date] || { rest: false, sports: [] };
    d.rest = !d.rest;
    S.days[date] = d;
    if (!d.rest && !d.sports.length) delete S.days[date];
    save(); render();
  }
  function calendarCard() {
    const y = ui.calY, m = ui.calM;
    const first = new Date(y, m, 1);
    const lead = (first.getDay() + 6) % 7;
    const ndays = new Date(y, m + 1, 0).getDate();
    const t = today();
    const cells = [];
    for (let i = 0; i < lead; i++) cells.push(h('span', { class: 'cal-cell empty' }));
    for (let d = 1; d <= ndays; d++) {
      const ds = y + '-' + pad2(m + 1) + '-' + pad2(d);
      const info = dayInfo(ds);
      let cls = 'cal-cell';
      let what = '';
      if (info.gym.length) { cls += info.gym[0] === 'piernas' ? ' c-leg' : ' c-arm'; what = info.gym.map(g => DAY_LABEL[g]).join(' y '); }
      else if (info.sports.length) { cls += ' c-sport'; what = 'Deporte'; }
      else if (info.rest) { cls += ' c-rest'; what = 'Descanso'; }
      if (ds === t) cls += ' c-today';
      const withSport = info.gym.length && info.sports.length;
      cells.push(h('button', { class: cls, 'aria-label': d + ' de ' + MESES[m] + (what ? ': ' + what : '') + (withSport ? ' y deporte' : ''), onclick: () => dayModal(ds) },
        String(d), withSport ? h('span', { class: 'emo', text: '🏋️🏟️' }) : null));
    }
    const nav = dir => { let nm = ui.calM + dir, ny = ui.calY; if (nm < 0) { nm = 11; ny--; } if (nm > 11) { nm = 0; ny++; } ui.calM = nm; ui.calY = ny; render(); };
    return h('div', { class: 'card', style: { display: 'flex', flexDirection: 'column', gap: '8px' } },
      h('div', { class: 'cal-head' }, h('p', { class: 'strong', text: MESES[m].charAt(0).toUpperCase() + MESES[m].slice(1) + ' ' + y }),
        h('div', { class: 'row', style: { gap: '4px' } },
          h('button', { class: 'icon-btn sm', 'aria-label': 'Mes anterior', onclick: () => nav(-1) }, ico('prev', 18)),
          h('button', { class: 'icon-btn sm', 'aria-label': 'Mes siguiente', onclick: () => nav(1) }, ico('next', 18)))),
      h('div', { class: 'cal-wd', 'aria-hidden': 'true' }, ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(x => h('span', { text: x }))),
      h('div', { class: 'cal-grid' }, cells),
      h('div', { class: 'legend' },
        h('span', null, h('i', { class: 'sw', style: { background: 'var(--leg)' } }), 'Piernas'),
        h('span', null, h('i', { class: 'sw', style: { background: 'var(--arm)' } }), 'Brazos'),
        h('span', null, h('i', { class: 'sw', style: { background: 'var(--rest)' } }), 'Descanso'),
        h('span', null, h('i', { class: 'sw', style: { background: 'var(--sport)' } }), 'Solo deporte'),
        h('span', null, '🏋️🏟️ Gimnasio + deporte')));
  }
  function dayModal(ds) {
    const info = dayInfo(ds);
    const ws = S.workouts.filter(w => w.date === ds);
    const body = [];
    for (const w of ws) {
      const doneEx = w.order.filter(k => w.ex[k].status === 'done').length;
      body.push(h('div', { class: 'between card tight' },
        h('div', null, pill(w.type), h('p', { class: 'small muted', style: { marginTop: '4px' }, text: (w.endedAt ? fmtMin(durationSec(w)) + ' · ' : w.id === S.active ? 'En curso · ' : '') + doneEx + ' ejercicios' })),
        h('button', { class: 'btn', onclick: () => { closeModal(); ui.editId = w.id; go('editar'); } }, ico('edit', 16), 'Ver')));
    }
    for (const sp of info.sports) {
      body.push(h('div', { class: 'between card tight' },
        h('div', null, h('p', { class: 'strong', text: '🏟️ ' + sp.name }), h('p', { class: 'small muted', text: (sp.minutes != null ? sp.minutes + ' min' : '') + (sp.note ? ' · ' + sp.note : '') })),
        h('button', { class: 'icon-btn sm', 'aria-label': 'Borrar ' + sp.name, onclick: () => {
          const d = S.days[ds];
          d.sports = d.sports.filter(x => x.id !== sp.id);
          if (!d.rest && !d.sports.length) delete S.days[ds];
          save(); closeModal(); render(); toast('Deporte borrado');
        } }, ico('trash', 18))));
    }
    if (!ws.length && !info.sports.length) body.push(h('p', { class: 'muted', text: info.rest ? 'Día de descanso.' : 'Sin registros este día.' }));
    const actions = [];
    if (ds <= today()) actions.push({ label: '+ Deporte este día', onClick: () => { ui.sportDate = ds; go('deporte'); } });
    actions.push({ label: info.rest ? 'Quitar descanso' : 'Marcar descanso', onClick: () => toggleRest(ds) });
    actions.push({ label: 'Cerrar' });
    modal({ title: fmtLong(ds), body, actions });
  }
  function weightModal() {
    const lw = S.weights[S.weights.length - 1];
    let val = lw ? lw.kg : null;
    const inp = numInput(val, { label: 'Peso corporal en kg', min: 20, max: 400, ph: 'kg', set: v => { val = v; } });
    modal({
      title: 'Anotar peso', body: [h('label', { class: 'field' }, 'Peso de la balanza (kg) · ' + fmtShort(today()), inp)],
      actions: [{ label: 'Guardar', primary: true, onClick: () => {
        if (val == null || inp.classList.contains('bad')) { inp.classList.add('bad'); toast('Escribe un peso válido'); return false; }
        const t = today();
        S.weights = S.weights.filter(x => x.date !== t);
        S.weights.push({ date: t, kg: val });
        S.weights.sort((a, b) => (a.date < b.date ? -1 : 1));
        save(); render(); toast('Peso guardado');
      } }, { label: 'Cancelar' }]
    });
  }

  // ================= Pantalla: Día (pestañas Piernas / Brazos) =================
  function screenDia() {
    const type = ui.dia || 'piernas';
    const w = activeW();
    const list = DAYS[type].map(k => {
      const d = EX[k];
      const prev = lastSession(k, null);
      return h('div', { class: 'card tight' },
        h('div', { class: 'between' }, h('p', { class: 'strong', text: d.name }), d.warmup ? h('span', { class: 'pill gray', text: 'Con calentamiento' }) : null),
        h('p', { class: 'small muted', text: d.target }),
        prev ? h('p', { class: 'small', style: { marginTop: '4px' }, text: 'Última vez (' + fmtDM(prev.w.date) + '): ' + summarize(prev.e, d.kind) }) : null);
    });
    let action;
    if (w && w.type === type) action = h('button', { class: 'btn btn-primary', onclick: () => go('entreno') }, 'Volver al entreno');
    else if (w) action = h('div', { class: 'banner' }, h('span', { text: 'Tienes un entreno de ' + DAY_LABEL[w.type].toLowerCase() + ' en curso.' }), h('button', { class: 'btn btn-soft', onclick: () => go('entreno') }, 'Ir'));
    else action = h('button', { class: 'btn btn-primary', onclick: () => startWorkout(type) }, 'Iniciar día de ' + DAY_LABEL[type].toLowerCase());
    return [header(DAY_LABEL[type], 'Calentamiento general y ' + DAYS[type].length + ' ejercicios', pill(type)), action, list];
  }

  // ================= Pantalla: Entreno =================
  function screenEntreno() {
    const w = activeW();
    if (!w) { setTimeout(() => go('inicio', true), 0); return [h('p', { class: 'muted', text: 'No hay entreno en curso.' })]; }
    const top = h('div', { class: 'topbar' },
      h('div', { class: 'row' }, h('button', { class: 'icon-btn sm', 'aria-label': 'Ir al inicio sin terminar', onclick: () => go('inicio') }, ico('home', 18)), pill(w.type), h('span', { class: 'clock' }, ico('clock', 16), h('span', { 'data-live': 'total' }))),
      h('button', { class: 'btn', style: { minHeight: '38px' }, onclick: () => askEnd(w) }, 'Terminar entreno'));
    const out = [top, banners()];
    if (!w.warmupDone) {
      const first = nextPending(w, null);
      out.push(h('div', { class: 'card', style: { display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '8px' } },
        h('h1', { text: 'Calentamiento general' }),
        h('p', { class: 'muted', text: 'Sin tiempo fijo. Cuando estés listo, parte con ' + (first ? exDef(first).name.toLowerCase() : 'tu primer ejercicio') + '.' }),
        h('button', { class: 'btn btn-primary', onclick: () => { w.warmupDone = true; w.current = first; touch(w); save(); render(); } }, 'Listo, empezar')));
      return out;
    }
    const shown = shownKey(w);
    out.push(chipsRow(w, shown));
    if (!shown) {
      out.push(h('div', { class: 'card', style: { display: 'flex', flexDirection: 'column', gap: '12px' } },
        h('h1', { text: '¡Todo listo!' }),
        h('p', { class: 'muted', text: 'Hiciste todos los ejercicios de hoy.' }),
        h('button', { class: 'btn btn-primary', onclick: () => askEnd(w) }, 'Terminar entreno'),
        h('button', { class: 'btn btn-dashed', onclick: () => extraModal(w) }, '+ Ejercicio extra')));
    } else {
      out.push(exerciseView(w, shown));
    }
    if (S.timer) out.push(restBar(w));
    return out;
  }
  // Durante el descanso entre ejercicios sigues viendo el que terminaste, para anotar la última serie.
  // Al tocar Seguir, Saltar o "Ir a…", pasas al siguiente.
  function shownKey(w) {
    if (ui.stay && S.timer && S.timer.kind === 'exercise' && w.ex[ui.stay]) return ui.stay;
    return w.current && w.ex[w.current] ? w.current : null;
  }
  function chipsRow(w, shown) {
    const chips = [h('button', { class: 'chip done', onclick: () => { w.warmupDone = false; save(); render(); } }, '✓ Calentamiento')];
    for (const k of w.order) {
      const e = w.ex[k];
      const st = e.status;
      const cls = k === shown ? 'chip cur' : st === 'done' ? 'chip done' : st === 'skipped' ? 'chip skip' : 'chip';
      chips.push(h('button', { class: cls, 'aria-current': k === shown ? 'step' : null, onclick: () => {
        if (st === 'skipped') e.status = 'pending';
        ui.stay = null; w.current = k; touch(w); save(); render();
      } }, (st === 'done' && k !== shown ? '✓ ' : '') + exDef(k).name));
    }
    chips.push(h('button', { class: 'chip add', onclick: () => extraModal(w) }, '+ Extra'));
    const row = h('div', { class: 'chips', role: 'navigation', 'aria-label': 'Ejercicios de hoy' }, chips);
    setTimeout(() => { const c = row.querySelector('.cur'); if (c && c.scrollIntoView) c.scrollIntoView({ inline: 'center', block: 'nearest' }); }, 0);
    return row;
  }
  function exerciseView(w, key) {
    const d = exDef(key);
    const e = w.ex[key];
    const prev = lastSession(key, w.id);
    const parts = [h('div', null, h('h1', { text: d.name }), h('p', { class: 'small muted', text: d.target }), d.note ? h('p', { class: 'small muted', text: d.note }) : null)];
    if (key === 'pesoMuerto') {
      const sq = w.ex.sentadilla ? doneWork(w.ex.sentadilla).map(s => s.kg).filter(v => v != null) : [];
      if (sq.length) parts.push(h('p', { class: 'small strong', text: 'Sentadilla hoy: ' + fmtNum(Math.max.apply(null, sq)) + ' kg' }));
    }
    if (prev) {
      parts.push(h('div', { class: 'card tight between' },
        h('div', null, h('p', { class: 'tiny muted', text: 'La vez anterior · ' + fmtShort(prev.w.date) }),
          h('p', { class: 'strong', text: summarize(prev.e, d.kind) }),
          prev.e.slow ? h('p', { class: 'tiny muted', text: 'Paraste por una serie lenta' }) : null,
          prev.e.note ? h('p', { class: 'small', style: { marginTop: '2px' }, text: '📝 ' + prev.e.note }) : null),
        d.kind !== 'hiit' ? faceDots(prev.e.sets) : null));
    }
    // Si la última nota no es de "la vez anterior", se muestra aparte con su fecha
    const ln = lastNote(key, w.id);
    if (ln && (!prev || ln.w.id !== prev.w.id)) {
      parts.push(h('div', { class: 'card tight' }, h('p', { class: 'tiny muted', text: 'Última nota · ' + fmtShort(ln.w.date) + (ln.e.status === 'skipped' ? ' · ese día no lo hiciste' : '') }), h('p', { class: 'small', text: '📝 ' + ln.e.note })));
    }
    if (d.kind === 'hiit') { parts.push(hiitForm(w, e), noteBox(w, e, true)); return parts; }
    parts.push(setsCard(w, key, e, d, { live: true }));
    parts.push(noteBox(w, e, true));
    if (d.kind !== 'hiit' && doneWork(e).length) parts.push(h('p', { class: 'tiny muted', style: { textAlign: 'center', margin: '-4px 0 4px' }, text: '¿Te equivocaste? Toca otra carita para cambiarla, o la misma para quitarla.' }));
    if (e.status === 'done' && !e.sets.some(s => !s.done)) {
      const nx = ui.stay === key ? w.current : nextPending(w, key);
      parts.push(h('div', { class: 'grid2' },
        d.kind === 'cajon' ? null : h('button', { class: 'btn btn-dashed', style: { gridColumn: '1 / -1' }, onclick: () => { ui.stay = null; addSetTo(w, key); } }, '+ Serie'),
        h('button', { class: 'btn btn-primary', style: { gridColumn: '1 / -1' }, onclick: () => { ui.stay = null; w.current = nx; touch(w); save(); render(); } },
          nx ? 'Ir a ' + exDef(nx).name.toLowerCase() : 'Listo con los ejercicios')));
      return parts;
    }
    parts.push(h('div', { class: 'grid2' },
      d.kind === 'cajon' ? null : h('button', { class: 'btn btn-dashed', style: { gridColumn: '1 / -1' }, onclick: () => addSetTo(w, key) }, '+ Serie'),
      h('button', { class: 'btn', onclick: () => deferExercise(w, key) }, 'Dejar para después'),
      h('button', { class: 'btn', onclick: () => {
        if (!doneWork(e).length) confirmBox('¿Saltar ' + d.name.toLowerCase() + '?', 'No marcaste ninguna serie.', 'Saltar ejercicio', () => skipExercise(w, key));
        else finishExercise(w, key, false);
      } }, 'Terminar ejercicio')));
    return parts;
  }

  // Nota del ejercicio (p. ej. "la máquina estaba mala"). Se guarda mientras escribes
  // y aparece la próxima vez en "La vez anterior".
  function noteBox(w, e, live) {
    const open = !!(e.note || ui.noteOpen === e);
    if (!open) return h('button', { class: 'btn-link', style: { alignSelf: 'flex-start' }, onclick: () => { ui.noteOpen = e; render(); setTimeout(() => { const t = $('textarea.ex-note[data-new]'); if (t) t.focus(); }, 0); } }, '📝 Agregar nota');
    const ta = h('textarea', { class: 'txt ex-note', maxlength: 300, rows: 2, placeholder: 'Ej.: la máquina estaba mala', 'aria-label': 'Nota del ejercicio', 'data-new': ui.noteOpen === e && !e.note ? '1' : null });
    ta.value = e.note || '';
    ta.addEventListener('input', () => { e.note = ta.value.slice(0, 300); if (live) touch(w); save(); });
    return h('label', { class: 'field' }, 'Nota', ta);
  }

  // Tabla de series, compartida por el entreno y la edición
  function setsCard(w, key, e, d, mode) {
    const live = mode.live;
    const kind = d.kind;
    const tg = (S.settings.tg[key]) || {};
    const firstOpen = live ? e.sets.find(s => !s.done && !s.warmup) : null;
    const rows = [];
    const headCols = kind === 'cajon' ? null
      : kind === 'mancuerna' ? ['Serie', 'kg c/u', 'Reps', live ? '¿Cómo salió?' : 'Carita']
      : kind === 'extraTiempo' ? ['Serie', 'Tiempo', 'Segundos', '']
      : kind === 'asistido' ? ['Serie', 'Reps', tg.ayuda ? 'Ayuda kg' : '', tg.extra ? 'Extra kg' : ''].sort((a, b) => (a === '' ? 1 : 0) - (b === '' ? 1 : 0))
      : ['Serie', 'kg', 'Reps', live ? '¿Cómo salió?' : 'Carita'];
    if (headCols) rows.push(h('div', { class: 'set-head' + (kind === 'asistido' ? ' wrap' : '') }, headCols.map(c => h('span', { text: c }))));
    if (kind === 'cajon') rows.push(h('div', { class: 'set-head wrap' }, h('span', { text: 'Serie' }), h('span', { style: { gridColumn: 'span 2' }, text: 'Altura del cajón' }), h('span', { text: 'Reps' })));
    if (kind === 'mancuerna') {
      const cur = (e.sets.find(s => !s.done) || e.sets[e.sets.length - 1] || {}).count || 2;
      rows.unshift(h('div', { class: 'between', style: { padding: '6px 0' } }, h('span', { class: 'small muted', text: 'Mancuernas' }),
        h('div', { class: 'seg', role: 'group', 'aria-label': 'Cantidad de mancuernas', style: { width: '140px' } },
          [1, 2].map(n => h('button', { 'aria-pressed': cur === n ? 'true' : 'false', onclick: () => { for (const s of e.sets) if (!s.done || !live) s.count = n; save(); render(); } }, n === 1 ? '1' : '2')))));
    }
    let workIdx = 0;
    e.sets.forEach(s => {
      const label = s.warmup ? 'Calent.' : String(++workIdx);
      const cur = live && s === firstOpen;
      const tch = live ? w : null;
      const canDel = !live || (s.added && !s.done);
      const del = canDel ? h('button', { class: 'icon-btn sm', 'aria-label': 'Borrar serie ' + label, onclick: () => { e.sets = e.sets.filter(x => x !== s); if (live) touch(w); save(); render(); } }, ico('trash', 16)) : null;
      const labelEl = h('div', { class: 'lbl' }, label, del);
      if (kind === 'asistido') {
        const fields = [numInput(s.reps, { label: 'Reps serie ' + label, min: 0, max: 200, dec: 0, ph: 'reps', set: v => { s.reps = v; }, touch: tch })];
        if (tg.ayuda) fields.push(numInput(s.ayuda, { label: 'Ayuda kg serie ' + label, min: 0, max: 200, ph: 'ayuda', set: v => { s.ayuda = v; }, touch: tch }));
        if (tg.extra) fields.push(numInput(s.extra, { label: 'Peso extra kg serie ' + label, min: 0, max: 200, ph: '+kg', set: v => { s.extra = v; }, touch: tch }));
        while (fields.length < 3) fields.push(h('span'));
        const bottom = h('div', { class: 'set-faces' },
          tg.salto ? h('button', { class: 'toggle-chip', 'aria-pressed': s.salto ? 'true' : 'false', onclick: () => { s.salto = !s.salto; save(); render(); } }, 'Con salto') : h('span'),
          facesFor(w, key, s, live));
        rows.push(h('div', { class: 'set-row wrap' + (cur ? ' cur' : '') }, labelEl, fields, bottom));
        return;
      }
      if (kind === 'cajon') {
        const seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Altura del cajón serie ' + label, style: { gridColumn: 'span 2' } },
          BOX.map(v => h('button', { 'aria-pressed': s.nivel === v ? 'true' : 'false', 'aria-label': v + ' pulgadas', onclick: () => { s.nivel = v; if (tch) touch(tch); save(); render(); } }, v + '"')));
        const reps = numInput(s.reps, { label: 'Reps serie ' + label, min: 0, max: 500, dec: 0, ph: '60-100', set: v => { s.reps = v; }, touch: tch });
        rows.push(h('div', { class: 'set-row wrap' + (cur ? ' cur' : '') }, labelEl, seg, reps, h('div', { class: 'set-faces' }, h('span'), facesFor(w, key, s, live))));
        return;
      }
      let a, b;
      if (kind === 'mancuerna') {
        a = numInput(s.each, { label: 'kg de cada mancuerna serie ' + label, min: 0, max: 200, ph: 'kg', set: v => { s.each = v; }, touch: tch });
        b = numInput(s.reps, { label: 'Reps serie ' + label, min: 0, max: 200, dec: 0, ph: d.reps ? String(d.reps) : 'reps', set: v => { s.reps = v; }, touch: tch });
      } else if (kind === 'extraTiempo') {
        a = h('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' } },
          h('span', { class: 'strong', 'data-live': 'sw', 'data-set': s.id, text: fmtClock(s.secs || 0) }),
          live && !s.done ? h('button', { class: 'toggle-chip', 'aria-pressed': s.sw ? 'true' : 'false', onclick: () => {
            const now = Date.now();
            if (s.sw) { s.secs = Math.round((s.secs || 0) + (now - s.sw) / 1000); s.sw = null; } else s.sw = now;
            touch(w); save(); render();
          } }, s.sw ? 'Parar' : 'Iniciar') : null);
        b = numInput(s.secs, { label: 'Segundos serie ' + label, min: 0, max: 3600, dec: 0, ph: 'seg', set: v => { s.secs = v; }, touch: tch });
      } else {
        a = numInput(s.kg, { label: 'kg serie ' + label, min: 0, max: 500, ph: 'kg', set: v => { s.kg = v; }, touch: tch });
        b = numInput(s.reps, { label: 'Reps serie ' + label, min: 0, max: 200, dec: 0, ph: d.reps ? String(d.reps) : 'reps', set: v => { s.reps = v; }, touch: tch });
      }
      rows.push(h('div', { class: 'set-row' + (s.warmup ? ' warm' : '') + (cur ? ' cur' : '') }, labelEl, a, b,
        s.warmup || kind === 'extraTiempo' ? h('div', { style: { display: 'flex', justifyContent: 'center' } }, checkBtn(w, key, s, live)) : facesFor(w, key, s, live)));
    });
    if (!live) rows.push(h('button', { class: 'btn btn-dashed btn-block', style: { marginTop: '8px' }, onclick: () => { const ws = workSets(e); const ns = copyVals(newSet(), ws[ws.length - 1] || null, false); ns.done = true; ns.doneAt = Date.now(); e.sets.push(ns); if (e.status === 'skipped') e.status = 'done'; save(); render(); } }, '+ Serie'));
    return h('div', { class: 'card sets' }, rows);
  }
  function facesFor(w, key, s, live) {
    return h('div', { class: 'faces', role: 'group', 'aria-label': 'Cómo salió la serie' }, ['r', 'n', 'l'].map(f => {
      const sel = s.face === f;
      const dim = live && !s.done && !isCurrent(w, key, s);
      return h('button', { class: 'face ' + f + (sel ? ' sel' : '') + (dim ? ' dim' : ''), 'aria-label': FACE_LABEL[f] + (sel ? ', elegida' : ''), 'aria-pressed': sel ? 'true' : 'false', onclick: () => {
        if (live) markFace(w, key, s.id, f);
        else { s.face = sel ? null : f; save(); render(); }
      } }, faceIco(f, 30));
    }));
  }
  function isCurrent(w, key, s) { const e = w.ex[key]; const f = e.sets.find(x => !x.done && !x.warmup); return f === s; }
  function checkBtn(w, key, s, live) {
    return h('button', { class: 'check' + (s.done ? ' on' : ''), 'aria-label': s.done ? 'Hecha' : 'Marcar como hecha', 'aria-pressed': s.done ? 'true' : 'false', onclick: () => {
      if (live) markDone(w, key, s.id);
      else { s.done = !s.done; save(); render(); }
    } }, ico('check', 20));
  }
  function hiitForm(w, e) {
    const x = e.hiit;
    const lv = numInput(x.level, { label: 'Nivel', min: 1, max: 50, dec: 0, ph: 'Nivel', set: v => { x.level = v; }, touch: w });
    const fIn = numInput(x.fast, { label: 'Velocidad rápida', min: 0, max: 30, set: v => { x.fast = v; }, touch: w });
    const sIn = numInput(x.slow, { label: 'Velocidad lenta', min: 0, max: 30, set: v => { x.slow = v; x.warm = v; }, touch: w });
    // Al salir del nivel, completa las velocidades vacías con las de ese nivel, sin redibujar
    // (redibujar cerraba el teclado justo cuando tocabas el campo siguiente).
    lv.addEventListener('change', () => {
      const sp = x.level != null ? S.hiitSpeeds[String(x.level)] : null;
      if (!sp) return;
      [['fast', fIn], ['slow', sIn]].forEach(([k, el]) => {
        if (x[k] == null && sp[k] != null && document.activeElement !== el) { x[k] = sp[k]; el.value = fmtNum(sp[k], 1); el.classList.remove('bad'); }
      });
      x.warm = x.slow;
      save();
    });
    return h('div', { class: 'card', style: { display: 'flex', flexDirection: 'column', gap: '12px' } },
      h('div', { class: 'grid2' },
        h('label', { class: 'field' }, 'Nivel de hoy', lv),
        h('label', { class: 'field' }, 'Minutos', numInput(x.minutes, { label: 'Minutos', min: 1, max: 120, dec: 0, set: v => { x.minutes = v || 10; }, touch: w }))),
      h('div', { class: 'grid2' },
        h('label', { class: 'field' }, 'Rápido km/h', fIn),
        h('label', { class: 'field' }, 'Lento km/h', sIn)),
      h('p', { class: 'tiny muted', text: 'El calentamiento va a la velocidad lenta. Al escribir un nivel que ya usaste, las velocidades se completan solas.' }),
      h('button', { class: 'btn btn-primary', onclick: () => {
        if (x.level == null) { toast('Escribe el nivel de hoy'); return; }
        x.done = true;
        S.hiitSpeeds[String(x.level)] = { warm: x.warm, fast: x.fast, slow: x.slow };
        finishExercise(w, 'hiit', false);
      } }, x.done ? 'Guardar cambios' : 'Guardar HIIT'));
  }
  function restBar(w) {
    const t = S.timer;
    let next = '';
    if (w.current && w.ex[w.current]) {
      const e = w.ex[w.current];
      const ws = workSets(e);
      const idx = ws.findIndex(s => !s.done);
      next = exDef(w.current).name + (t.kind !== 'exercise' && idx >= 0 ? ' · serie ' + (idx + 1) : '');
    }
    const ended = t.endsAt <= Date.now();
    const close = () => { S.timer = null; ui.stay = null; save(); render(); };
    // Mientras corre: tiempo, −30/+30 y Saltar. Al llegar a 0: aviso y un solo botón para seguir.
    return h('div', { class: 'restbar' + (ended ? ' ended' : ''), role: 'timer', 'aria-label': 'Descanso' },
      h('div', { class: 'between small' }, h('span', { 'data-live': 'restlabel', text: ended ? 'Terminó tu descanso' : 'Descanso' }), next ? h('span', { text: 'Sigue: ' + next }) : null),
      h('div', { class: 'row run', style: { alignItems: 'baseline' } }, h('span', { class: 't', 'data-live': 'rest' }),
        h('span', { class: 'small', text: 'de ' + fmtClock((t.endsAt - t.startedAt) / 1000) + (S.settings.warn ? ' · vibra a los ' + S.settings.warn + ' s' : '') })),
      h('div', { class: 'prog run' }, h('div', { 'data-live': 'restbar' })),
      h('div', { class: 'grid3 run' },
        h('button', { class: 'btn', onclick: () => adjustTimer(-30) }, '−30 s'),
        h('button', { class: 'btn', onclick: () => adjustTimer(30) }, '+30 s'),
        h('button', { class: 'btn', onclick: close }, 'Saltar')),
      h('p', { class: 'done-msg' }, t.kind === 'exercise' ? '¡Al siguiente ejercicio!' : t.kind === 'warm' ? '¡A la primera serie!' : '¡A la siguiente serie!'),
      h('button', { class: 'btn btn-block done-btn', onclick: close }, 'Seguir'));
  }
  function askEnd(w) {
    const pend = w.order.filter(k => w.ex[k].status === 'pending' && !doneWork(w.ex[k]).length && !(w.ex[k].hiit && w.ex[k].hiit.done));
    modal({
      title: '¿Terminar el entreno?',
      body: h('p', { text: pend.length ? 'Quedan sin hacer: ' + pend.map(k => exDef(k).name).join(', ') + '. Quedarán como no hechos.' : 'Se guarda y ves el resumen del día.' }),
      actions: [
        { label: 'Terminar entreno', primary: true, onClick: () => endWorkout(w) },
        { label: 'Borrar este entreno', danger: true, onClick: () => { confirmBox('¿Borrar este entreno?', 'Se borra todo lo que anotaste en él. Úsalo si fue una falsa partida o una prueba.', 'Borrar entreno', () => deleteWorkout(w.id), true); return false; } },
        { label: 'Seguir entrenando' }
      ]
    });
  }
  function deleteWorkout(id) {
    S.workouts = S.workouts.filter(x => x.id !== id);
    if (S.active === id) { S.active = null; S.timer = null; }
    save(); go('inicio', true); toast('Entreno borrado');
  }
  function extraModal(w) {
    const nameIn = h('input', { class: 'txt', type: 'text', maxlength: 40, list: 'extra-names', placeholder: 'Abdominales', 'aria-label': 'Nombre del ejercicio' });
    let kind = 'reps';
    const seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Tipo' });
    const paint = () => { seg.replaceChildren(...[['reps', 'Reps y kg'], ['tiempo', 'Por tiempo']].map(o => h('button', { 'aria-pressed': kind === o[0] ? 'true' : 'false', onclick: () => { kind = o[0]; paint(); } }, o[1]))); };
    paint();
    const dl = h('datalist', { id: 'extra-names' }, S.custom.map(c => h('option', { value: c.name })));
    nameIn.addEventListener('input', () => { const c = S.custom.find(x => x.name.toLowerCase() === nameIn.value.trim().toLowerCase()); if (c) { kind = c.kind; paint(); } });
    modal({
      title: 'Ejercicio extra',
      body: [h('label', { class: 'field' }, 'Nombre', nameIn), dl, seg],
      actions: [{ label: 'Agregar', primary: true, onClick: () => { if (!addExtra(w, nameIn.value, kind)) { nameIn.classList.add('bad'); return false; } } }, { label: 'Cancelar' }]
    });
  }

  // ================= Pantalla: Resumen =================
  function screenResumen() {
    const w = S.workouts.find(x => x.id === ui.resumenId);
    if (!w) { setTimeout(() => go('inicio', true), 0); return []; }
    const fc = { r: 0, n: 0, l: 0 };
    for (const k of w.order) for (const s of doneWork(w.ex[k])) if (s.face) fc[s.face]++;
    const vol = workoutVolume(w);
    return [
      h('div', null, h('h1', { text: 'Entreno terminado' }), h('p', { class: 'small muted', text: fmtLong(w.date) })),
      h('div', { class: 'grid2' },
        h('div', { class: 'card tight stat' }, h('p', { class: 'tiny muted', text: 'Duración' }), h('p', { class: 'v', text: fmtMin(durationSec(w)) })),
        h('div', { class: 'card tight stat' }, h('p', { class: 'tiny muted', text: 'Volumen total' }), h('p', { class: 'v', text: fmtNum(vol, 0) + ' kg' }))),
      h('div', { class: 'card', style: { display: 'flex', justifyContent: 'space-around' } }, ['r', 'n', 'l'].map(f => h('div', { class: 'row', style: { gap: '6px' }, 'aria-label': FACE_LABEL[f] + ': ' + fc[f] }, h('span', { class: 'face sel ' + f }, faceIco(f, 26)), h('span', { class: 'strong', text: String(fc[f]) })))),
      h('div', { class: 'card' }, w.order.map(k => {
        const e = w.ex[k];
        const line = h('div', { class: 'between', style: { minHeight: '40px' } }, h('span', { class: e.status === 'done' ? 'strong' : 'muted', text: (e.status === 'done' ? '✓ ' : '— ') + exDef(k).name }),
          h('span', { class: 'small muted', text: e.status === 'done' ? summarize(e, exDef(k).kind) : 'No hecho' }));
        return e.note ? [line, h('p', { class: 'small muted', style: { margin: '-6px 0 8px' }, text: '📝 ' + e.note })] : line;
      })),
      driveCard(true),
      h('button', { class: 'btn btn-primary', onclick: () => go('inicio', true) }, 'Listo')
    ];
  }

  // ================= Pantalla: Editar entreno =================
  function timeEditor(label, ms, date, set) {
    const inp = h('input', { class: 'txt', type: 'time', value: ms ? fmtHM(ms) : '', 'aria-label': label });
    inp.addEventListener('change', () => {
      const m = /^(\d{2}):(\d{2})$/.exec(inp.value);
      if (!m) return;
      const d = parseYmd(date); d.setHours(Number(m[1]), Number(m[2]), 0, 0);
      set(d.getTime()); save();
    });
    return h('label', { class: 'field' }, label, inp);
  }
  function screenEditar() {
    const w = S.workouts.find(x => x.id === ui.editId);
    if (!w) { setTimeout(() => go('inicio', true), 0); return []; }
    const isActive = w.id === S.active;
    const blocks = [backBtn(), h('div', { class: 'between' }, h('div', null, h('h1', { text: 'Editar entreno' }), h('p', { class: 'small muted', text: fmtLong(w.date) })), pill(w.type))];
    if (isActive) blocks.push(h('div', { class: 'banner' }, h('span', { text: 'Este entreno está en curso.' }), h('button', { class: 'btn btn-soft', onclick: () => go('entreno') }, 'Ir')));
    if (w.startedAt) blocks.push(h('div', { class: 'grid2' },
      timeEditor('Hora de inicio', w.startedAt, w.date, v => { w.startedAt = v; }),
      isActive ? h('span') : timeEditor('Hora de término', w.endedAt, w.date, v => { w.endedAt = Math.max(v, w.startedAt || v); })));
    for (const k of w.order) {
      const e = w.ex[k];
      const d = exDef(k);
      blocks.push(h('h2', { text: d.name + (e.status === 'skipped' ? ' · no hecho' : '') }));
      if (d.kind === 'hiit') {
        const x = e.hiit || (e.hiit = { level: null, minutes: 10, warm: null, fast: null, slow: null, done: false });
        blocks.push(h('div', { class: 'card grid2' },
          h('label', { class: 'field' }, 'Nivel', numInput(x.level, { label: 'Nivel', min: 1, max: 50, dec: 0, set: v => { x.level = v; x.done = v != null; e.status = v != null ? 'done' : e.status; } })),
          h('label', { class: 'field' }, 'Minutos', numInput(x.minutes, { label: 'Minutos', min: 1, max: 120, dec: 0, set: v => { x.minutes = v || 10; } })),
          h('label', { class: 'field' }, 'Rápido km/h', numInput(x.fast, { label: 'Velocidad rápida', min: 0, max: 30, set: v => { x.fast = v; } })),
          h('label', { class: 'field' }, 'Lento km/h', numInput(x.slow, { label: 'Velocidad lenta', min: 0, max: 30, set: v => { x.slow = v; x.warm = v; } }))));
      } else blocks.push(setsCard(w, k, e, d, { live: false }));
      blocks.push(noteBox(w, e, false));
    }
    blocks.push(h('button', { class: 'btn btn-danger', onclick: () => confirmBox('¿Borrar este entreno?', 'Se borra del historial y de los gráficos. No se puede deshacer.', 'Borrar entreno', () => deleteWorkout(w.id), true) }, 'Borrar este entreno'));
    return blocks;
  }

  // ================= Pantalla: Deporte =================
  function screenDeporte() {
    const date = ui.sportDate && ui.sportDate <= today() ? ui.sportDate : today();
    const f = ui.sf || (ui.sf = { name: '', minutes: null, note: '', date });
    const names = ['Tenis', 'Pickleball', 'Correr', 'Fútbol', 'Nadar', 'Bicicleta', 'Trekking'];
    for (const d of Object.values(S.days)) for (const sp of d.sports || []) if (names.indexOf(sp.name) < 0) names.push(sp.name);
    const nameIn = h('input', { class: 'txt', type: 'text', maxlength: 60, list: 'sport-names', value: f.name, placeholder: 'Tenis', 'aria-label': 'Deporte' });
    nameIn.addEventListener('input', () => { f.name = nameIn.value; });
    const dateIn = h('input', { class: 'txt', type: 'date', value: f.date, max: today(), 'aria-label': 'Fecha' });
    dateIn.addEventListener('change', () => { if (isYmd(dateIn.value) && dateIn.value <= today()) f.date = dateIn.value; else dateIn.value = f.date; });
    const noteIn = h('textarea', { class: 'txt', maxlength: 300, placeholder: 'Opcional', 'aria-label': 'Nota' });
    noteIn.value = f.note;
    noteIn.addEventListener('input', () => { f.note = noteIn.value; });
    const st = S.sportTimer;
    return [
      backBtn('Volver', () => { ui.sf = null; history.back(); }),
      h('h1', { text: 'Deporte' }),
      h('label', { class: 'field' }, 'Qué hiciste', nameIn), h('datalist', { id: 'sport-names' }, names.map(n => h('option', { value: n }))),
      h('div', { class: 'card', style: { display: 'flex', flexDirection: 'column', gap: '10px', alignItems: 'center' } },
        h('p', { class: 'small muted', text: 'Cronómetro' }),
        h('p', { class: 'big', 'data-live': 'sport', text: st ? fmtClock((Date.now() - st.startedAt) / 1000) : '0:00' }),
        st ? h('button', { class: 'btn btn-primary btn-block', onclick: () => {
          const sec = (Date.now() - st.startedAt) / 1000;
          f.minutes = Math.max(1, Math.round(sec / 60)); f.date = ymd(st.startedAt);
          S.sportTimer = null; save(); render();
        } }, 'Detener') : h('button', { class: 'btn btn-soft btn-block', onclick: () => { S.sportTimer = { startedAt: Date.now() }; save(); render(); } }, 'Iniciar cronómetro')),
      h('p', { class: 'small muted', text: 'O anótalo a mano:' }),
      h('div', { class: 'grid2' }, h('label', { class: 'field' }, 'Fecha', dateIn),
        h('label', { class: 'field' }, 'Minutos', numInput(f.minutes, { label: 'Minutos', min: 1, max: 1440, dec: 0, set: v => { f.minutes = v; } }))),
      h('label', { class: 'field' }, 'Nota', noteIn),
      h('button', { class: 'btn btn-primary', onclick: () => {
        const name = f.name.trim().slice(0, 60);
        if (!name) { nameIn.classList.add('bad'); toast('Escribe qué deporte hiciste'); return; }
        if (f.minutes == null) { toast('Escribe los minutos o usa el cronómetro'); return; }
        const d = S.days[f.date] || { rest: false, sports: [] };
        d.sports.push({ id: uid(), name, minutes: f.minutes, note: f.note.trim().slice(0, 300) });
        d.rest = false;
        S.days[f.date] = d;
        ui.sf = null; save(); toast('Deporte guardado'); go('inicio', true);
      } }, 'Guardar deporte')
    ];
  }

  // ================= Pantalla: Gráficos =================
  function chartOptions() {
    const g = [['Piernas', DAYS.piernas], ['Brazos', DAYS.brazos]];
    const extras = S.custom.map(c => c.key);
    if (extras.length) g.push(['Extras', extras]);
    g.push(['Cuerpo', ['peso']]);
    return g;
  }
  function metricsFor(kind) {
    if (kind === 'peso' || kind === 'mancuerna' || kind === 'extraReps') return [['adecuado', 'Peso adecuado'], ['volumen', 'Volumen']];
    if (kind === 'asistido') return [['ayuda', 'Ayuda kg'], ['reps', 'Reps']];
    return null;
  }
  function seriesFor(key, metric) {
    if (key === 'peso') return { unit: 'kg', pts: S.weights.map(x => ({ date: x.date, y: x.kg, face: 'plain' })) };
    const kind = exDef(key).kind;
    const sess = [];
    for (const w of sortedWorkouts()) {
      const e = w.ex[key];
      if (!e) continue;
      if (kind === 'hiit') { if (e.hiit && e.hiit.done) sess.push({ w, e }); continue; }
      const ws = doneWork(e);
      if (ws.length) sess.push({ w, e, ws });
    }
    if (kind === 'hiit') return { unit: 'km/h', pts: sess.filter(s => s.e.hiit.fast != null).map(s => ({ date: s.w.date, y: s.e.hiit.fast, face: 'plain', wid: s.w.id, text: summarize(s.e, kind) })) };
    if (kind === 'cajon') return { unit: 'reps', pts: sess.map(s => ({ date: s.w.date, y: s.ws.reduce((a, x) => a + (x.reps || 0), 0), face: faceOfSets(s.ws), wid: s.w.id, sets: s.e.sets, text: summarize(s.e, kind) })) };
    if (kind === 'extraTiempo') return { unit: 's', pts: sess.map(s => ({ date: s.w.date, y: s.ws.reduce((a, x) => a + (x.secs || 0), 0), face: 'plain', wid: s.w.id, text: summarize(s.e, kind) })) };
    if (kind === 'asistido') {
      if (metric === 'reps') return { unit: 'reps', pts: sess.map(s => ({ date: s.w.date, y: s.ws.reduce((a, x) => a + (x.reps || 0), 0), face: faceOfSets(s.ws), wid: s.w.id, sets: s.e.sets, text: summarize(s.e, kind) })) };
      return { unit: 'kg', lowerBetter: true, pts: sess.map(s => { const ay = s.ws.map(x => x.ayuda).filter(v => v != null); return ay.length ? { date: s.w.date, y: Math.min.apply(null, ay), face: faceOfSets(s.ws), wid: s.w.id, sets: s.e.sets, text: summarize(s.e, kind) } : null; }).filter(Boolean) };
    }
    if (metric === 'volumen') return { unit: 'kg', pts: sess.map(s => ({ date: s.w.date, y: volumeOf(s.e, kind), face: faceOfSets(s.ws), wid: s.w.id, sets: s.e.sets, text: summarize(s.e, kind) })) };
    // Peso adecuado
    let L = null;
    const pts = [];
    for (const s of sess) {
      const wts = s.ws.map(x => setWeight(x, kind)).filter(v => v != null);
      if (!wts.length) continue;
      const minW = Math.min.apply(null, wts), maxW = Math.max.apply(null, wts);
      const face = faceOfSets(s.ws);
      const slow = s.ws.some(x => x.face === 'l');
      if (L == null) { if (!slow) L = minW; else { const ok = s.ws.filter(x => x.face !== 'l').map(x => setWeight(x, kind)).filter(v => v != null); if (ok.length) L = Math.min.apply(null, ok); } }
      else if (!slow && minW > L) L = minW;
      const test = maxW > minW && (L == null || maxW > L) ? maxW : null;
      pts.push({ date: s.w.date, y: minW, face, test, L, wid: s.w.id, sets: s.e.sets, text: summarize(s.e, kind) });
    }
    return { unit: 'kg', step: true, pts };
  }
  function niceStep(range) {
    const steps = [0.5, 1, 2, 2.5, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000, 10000];
    for (const s of steps) if (range / s <= 4) return s;
    return 20000;
  }
  function drawChart(data) {
    const pts = data.pts;
    const W = 334, H = 210, L0 = 44, R0 = 326, T0 = 14, B0 = 172;
    const vals = [];
    for (const p of pts) { vals.push(p.y); if (p.test != null) vals.push(p.test); if (p.L != null) vals.push(p.L); }
    let lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
    if (lo === hi) { lo -= lo > 5 ? 5 : 1; hi += 5; }
    const st = niceStep(hi - lo);
    lo = Math.floor(lo / st) * st; hi = Math.ceil(hi / st) * st;
    if (lo < 0) lo = 0;
    const y = v => B0 - ((v - lo) / (hi - lo)) * (B0 - T0);
    const n = pts.length;
    const x = i => (n === 1 ? (L0 + R0) / 2 : L0 + 12 + (i * (R0 - L0 - 24)) / (n - 1));
    const svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Gráfico con ' + n + ' registros' });
    for (let v = lo; v <= hi + 1e-9; v += st) {
      svg.appendChild(sv('line', { x1: L0 - 4, x2: R0, y1: y(v), y2: y(v), stroke: 'var(--line)', 'stroke-width': 1 }));
      const tx = sv('text', { x: L0 - 8, y: y(v) + 4, 'text-anchor': 'end', 'font-size': 11, fill: 'var(--muted)' });
      tx.textContent = fmtNum(v);
      svg.appendChild(tx);
    }
    if (data.step) {
      let d = '';
      let prev = null;
      pts.forEach((p, i) => {
        if (p.L == null) return;
        if (prev == null) d += 'M' + x(i) + ' ' + y(p.L);
        else if (prev.L !== p.L) { const mx = (x(prev.i) + x(i)) / 2; d += ' H' + mx + ' V' + y(p.L) + ' H' + x(i); }
        else d += ' H' + x(i);
        prev = { L: p.L, i };
      });
      if (d) svg.appendChild(sv('path', { d, fill: 'none', stroke: 'var(--primary)', 'stroke-width': 3, 'stroke-linejoin': 'round' }));
    } else if (n > 1) {
      svg.appendChild(sv('polyline', { points: pts.map((p, i) => x(i) + ',' + y(p.y)).join(' '), fill: 'none', stroke: 'var(--primary)', 'stroke-width': 2.5, 'stroke-linejoin': 'round' }));
    }
    const col = { r: 'var(--g)', n: 'var(--y)', l: 'var(--r)', none: 'var(--gray)', plain: 'var(--primary)' };
    pts.forEach((p, i) => {
      svg.appendChild(sv('circle', { cx: x(i), cy: y(p.y), r: 6.5, fill: col[p.face] || 'var(--gray)', stroke: 'var(--card)', 'stroke-width': 1.5 }));
      if (p.test != null) svg.appendChild(sv('circle', { cx: x(i), cy: y(p.test), r: 5.5, fill: 'var(--card)', stroke: 'var(--primary)', 'stroke-width': 2.5 }));
    });
    const labelIdx = n <= 6 ? pts.map((_, i) => i) : [0, Math.round((n - 1) / 3), Math.round((2 * (n - 1)) / 3), n - 1];
    labelIdx.forEach((i, j) => {
      const p = pts[i];
      const dt = parseYmd(p.date);
      const tx = sv('text', { x: x(i), y: H - 16, 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--muted)' });
      tx.textContent = j === 0 || dt.getDate() <= 7 ? dt.getDate() + ' ' + MES3[dt.getMonth()] : String(dt.getDate());
      svg.appendChild(tx);
    });
    return svg;
  }
  function screenGraficos() {
    const key = ui.chartKey;
    const kind = key === 'peso' ? 'corporal' : exDef(key).kind;
    const mets = metricsFor(kind);
    if (mets && !mets.some(m => m[0] === ui.chartMetric)) ui.chartMetric = mets[0][0];
    const metric = mets ? ui.chartMetric : null;
    const sel = h('select', { class: 'sel', 'aria-label': 'Ejercicio', onchange: ev => { ui.chartKey = ev.target.value; ui.chartMetric = null; render(); } },
      chartOptions().map(g => h('optgroup', { label: g[0] }, g[1].map(k => h('option', { value: k, selected: k === key }, k === 'peso' ? 'Peso corporal' : exDef(k).name)))));
    const range = h('select', { class: 'sel', 'aria-label': 'Rango', style: { width: '120px' }, onchange: ev => { ui.chartRange = ev.target.value; render(); } },
      [['1m', '1 mes'], ['3m', '3 meses'], ['all', 'Todo']].map(o => h('option', { value: o[0], selected: o[0] === ui.chartRange }, o[1])));
    const data = seriesFor(key, metric);
    const cut = ui.chartRange === 'all' ? '0000-00-00' : addDays(today(), ui.chartRange === '1m' ? -31 : -92);
    const all = data.pts;
    data.pts = all.filter(p => p.date >= cut);
    const out = [h('h1', { text: 'Gráficos' }), h('label', { class: 'field' }, 'Ejercicio', sel),
      h('div', { class: 'row' }, mets ? h('div', { class: 'seg', role: 'group', 'aria-label': 'Qué mostrar', style: { flex: '1' } }, mets.map(m => h('button', { 'aria-pressed': m[0] === metric ? 'true' : 'false', onclick: () => { ui.chartMetric = m[0]; render(); } }, m[1]))) : h('div', { style: { flex: '1' } }), range)];
    if (!data.pts.length) { out.push(h('div', { class: 'card empty-note', text: all.length ? 'No hay registros en este rango.' : 'Todavía no hay registros de este ejercicio.' })); return out; }
    const last = data.pts[data.pts.length - 1];
    const firstAll = all[0];
    let big, sub = null;
    if (data.step) {
      const lastL = [...all].reverse().find(p => p.L != null);
      const firstL = all.find(p => p.L != null);
      big = lastL ? fmtNum(lastL.L) + ' kg' : '—';
      if (lastL && firstL && lastL.L !== firstL.L) sub = (lastL.L > firstL.L ? '+' : '') + fmtNum(lastL.L - firstL.L) + ' kg desde ' + fmtDM(firstL.date);
    } else {
      big = fmtNum(last.y, data.unit === 's' || data.unit === 'reps' ? 0 : 1) + ' ' + data.unit;
      const diff = last.y - firstAll.y;
      if (all.length > 1 && diff) sub = (diff > 0 ? '+' : '') + fmtNum(diff) + ' ' + data.unit + ' desde ' + fmtDM(firstAll.date) + (data.lowerBetter ? (diff < 0 ? ' · menos ayuda' : '') : '');
    }
    out.push(h('div', { class: 'row', style: { alignItems: 'baseline' } }, h('span', { class: 'big', text: big }), sub ? h('span', { class: 'small strong', style: { color: 'var(--g-fg)' }, text: sub }) : null));
    const legend = [];
    if (data.step) legend.push(h('span', null, h('i', { class: 'sw', style: { background: 'var(--primary)', height: '3px', width: '16px' } }), 'Peso adecuado'));
    const has = f => data.pts.some(p => p.face === f);
    if (has('r')) legend.push(h('span', null, h('i', { class: 'dot r' }), 'Todas rápidas'));
    if (has('n')) legend.push(h('span', null, h('i', { class: 'dot n' }), 'Alguna normal'));
    if (has('l')) legend.push(h('span', null, h('i', { class: 'dot l' }), 'Día con serie lenta'));
    if (has('none')) legend.push(h('span', null, h('i', { class: 'dot' }), 'Sin caritas'));
    if (data.pts.some(p => p.test != null)) legend.push(h('span', null, h('i', { class: 'dot hollow' }), 'Prueba con más peso'));
    out.push(h('div', { class: 'card chart', style: { display: 'flex', flexDirection: 'column', gap: '8px' } }, drawChart(data), legend.length ? h('div', { class: 'legend' }, legend) : null));
    const histRows = data.pts.slice().reverse().slice(0, 30).map(p => {
      const txt = key === 'peso' ? fmtNum(p.y) + ' kg' : p.text || fmtNum(p.y);
      return h('button', { class: 'hist-row', onclick: p.wid ? () => { ui.editId = p.wid; go('editar'); } : null, disabled: p.wid ? null : true },
        h('span', { class: 'small muted', style: { width: '64px', flexShrink: '0' }, text: fmtShort(p.date) }),
        h('span', { class: 'small strong', style: { flex: '1' }, text: txt }),
        p.sets ? faceDots(p.sets) : null);
    });
    out.push(h('div', null, h('h2', { text: 'Historial', style: { marginBottom: '4px' } }), h('div', { class: 'card tight' }, histRows)));
    return out;
  }

  // ================= Pantalla: Fotos =================
  function screenFotos() {
    const lw = S.weights[S.weights.length - 1];
    const sets = S.photoSets;
    const out = [h('h1', { text: 'Fotos y peso' })];
    out.push(h('div', { class: 'card between' },
      h('div', null, h('p', { class: 'tiny muted', text: 'Peso corporal' }), h('p', { class: 'big', text: lw ? fmtNum(lw.kg) + ' kg' : '— kg' }),
        h('p', { class: 'tiny muted', text: lw ? fmtShort(lw.date) + ' · próximo aviso: ' + fmtDM(addDays(lw.date, S.settings.weightDays)) : 'Sin registros todavía' })),
      h('button', { class: 'btn btn-soft', onclick: weightModal }, 'Anotar')));
    out.push(h('h2', { text: 'Comparar' }));
    out.push(h('div', { class: 'seg', role: 'group', 'aria-label': 'Pose' }, POSES.map(p => h('button', { 'aria-pressed': ui.pose === p ? 'true' : 'false', onclick: () => { ui.pose = p; render(); } }, POSE_LABEL[p]))));
    if (!sets.length) out.push(h('div', { class: 'card empty-note', text: 'Todavía no hay fotos. Tu primera tanda queda como punto de partida.' }));
    else {
      if (!sets.some(s => s.id === ui.cmpL)) ui.cmpL = sets[0].id;
      if (!sets.some(s => s.id === ui.cmpR)) ui.cmpR = sets[sets.length - 1].id;
      const col = side => {
        const id = side === 'L' ? ui.cmpL : ui.cmpR;
        const ps = sets.find(s => s.id === id);
        const pid = ps && ps.photos[ui.pose];
        const sel = h('select', { class: 'sel', 'aria-label': side === 'L' ? 'Tanda izquierda' : 'Tanda derecha', onchange: ev => { if (side === 'L') ui.cmpL = ev.target.value; else ui.cmpR = ev.target.value; render(); } },
          sets.map((s, i) => h('option', { value: s.id, selected: s.id === id }, 'Tanda ' + (i + 1) + ' · ' + fmtDM(s.date))));
        return h('div', { style: { display: 'flex', flexDirection: 'column', gap: '6px' } },
          h('div', { class: 'photo' }, pid ? h('img', { 'data-photo': pid, alt: POSE_LABEL[ui.pose] + ' ' + fmtDM(ps.date) }) : 'Sin foto de ' + POSE_LABEL[ui.pose].toLowerCase()),
          sel, h('p', { class: 'tiny muted', text: ps && ps.kg != null ? fmtNum(ps.kg) + ' kg' : 'Sin peso' }));
      };
      out.push(h('div', { class: 'grid2' }, col('L'), col('R')));
    }
    out.push(h('button', { class: 'btn btn-primary', onclick: () => { ui.nt = { date: today(), kg: lw ? lw.kg : null, files: {}, blobs: {}, previews: {}, dateTouched: false }; go('nuevaTanda'); } }, 'Nueva tanda de fotos'));
    out.push(h('p', { class: 'tiny muted', style: { textAlign: 'center' }, text: 'Frente, perfil y espalda frente al espejo · mismo lugar y luz · brazos y abdomen relajados' }));
    if (sets.length) {
      out.push(h('h2', { text: 'Tandas' }));
      out.push(h('div', { class: 'card tight' }, sets.slice().reverse().map(s => {
        const i = sets.indexOf(s) + 1;
        const n = POSES.filter(p => s.photos[p]).length;
        return h('div', { class: 'between', style: { minHeight: '52px' } },
          h('span', { class: 'small' }, h('b', { text: 'Tanda ' + i }), ' · ' + fmtShort(s.date) + (s.kg != null ? ' · ' + fmtNum(s.kg) + ' kg' : '') + ' · ' + n + (n === 1 ? ' foto' : ' fotos')),
          h('button', { class: 'icon-btn sm', 'aria-label': 'Borrar tanda ' + i, onclick: () => confirmBox('¿Borrar la tanda ' + i + '?', 'Se borran sus fotos de la app. Las originales siguen en tu galería.', 'Borrar tanda', async () => {
            S.photoSets = S.photoSets.filter(x => x.id !== s.id);
            save(); render();
            for (const p of POSES) if (s.photos[p]) { try { await DB.del(PH, s.photos[p]); const u = urlCache.get(s.photos[p]); if (u) { URL.revokeObjectURL(u); urlCache.delete(s.photos[p]); } } catch (e) { logError('borrar foto', e); } }
          }, true) }, ico('trash', 18)));
      })));
    }
    return out;
  }
  function screenNuevaTanda() {
    const nt = ui.nt;
    if (!nt) { setTimeout(() => go('fotos', true), 0); return []; }
    const prev = S.photoSets[S.photoSets.length - 1];
    const dateIn = h('input', { class: 'txt', type: 'date', value: nt.date, max: today(), 'aria-label': 'Fecha de las fotos' });
    dateIn.addEventListener('change', () => { if (isYmd(dateIn.value) && dateIn.value <= today()) { nt.date = dateIn.value; nt.dateTouched = true; } else dateIn.value = nt.date; });
    const poseCard = p => {
      const input = h('input', { type: 'file', accept: 'image/*', class: 'sr-only', 'aria-label': 'Elegir foto de ' + POSE_LABEL[p].toLowerCase() });
      input.addEventListener('change', async () => {
        const f = input.files && input.files[0];
        if (!f) return;
        if (!/^image\//.test(f.type)) { toast('Ese archivo no es una foto'); return; }
        try {
          const b = await compress(f);
          if (nt.previews[p]) URL.revokeObjectURL(nt.previews[p]);
          nt.blobs[p] = b; nt.previews[p] = URL.createObjectURL(b);
          if (!nt.dateTouched && f.lastModified) { const d = ymd(f.lastModified); if (d <= today()) nt.date = d; }
          render();
        } catch (e) { logError('comprimir', e); toast('No pude leer esa foto. Prueba con otra.'); }
      });
      return h('div', { class: 'card', style: { display: 'flex', flexDirection: 'column', gap: '8px' } },
        h('div', { class: 'between' }, h('p', { class: 'strong', text: POSE_LABEL[p] }),
          prev && prev.photos[p] ? h('div', { class: 'row', style: { gap: '6px' } }, h('span', { class: 'tiny muted', text: 'Guía' }), h('div', { class: 'thumbs' }, h('div', { class: 'photo' }, h('img', { 'data-photo': prev.photos[p], alt: 'Foto anterior de ' + POSE_LABEL[p].toLowerCase() })))) : null),
        h('div', { class: 'photo sm' }, nt.previews[p] ? h('img', { src: nt.previews[p], alt: 'Nueva foto de ' + POSE_LABEL[p].toLowerCase() }) : 'Sin foto'),
        h('label', { class: 'btn btn-soft' }, nt.previews[p] ? 'Cambiar foto' : 'Elegir foto', input));
    };
    return [
      backBtn('Volver', () => { clearNt(); history.back(); }),
      h('h1', { text: 'Nueva tanda' }),
      h('p', { class: 'small muted', text: 'Saca las fotos con la cámara normal (quedan en tu galería) y elígelas aquí. La app guarda una copia liviana.' }),
      h('div', { class: 'grid2' }, h('label', { class: 'field' }, 'Fecha', dateIn),
        h('label', { class: 'field' }, 'Peso (kg)', numInput(nt.kg, { label: 'Peso', min: 20, max: 400, ph: 'kg', set: v => { nt.kg = v; } }))),
      POSES.map(poseCard),
      h('button', { class: 'btn btn-primary', onclick: async ev => {
        const btn = ev.currentTarget;
        const poses = POSES.filter(p => nt.blobs[p]);
        if (!poses.length) { toast('Elige al menos una foto'); return; }
        btn.disabled = true;
        try {
          const ps = { id: uid(), date: nt.date, kg: nt.kg, photos: {} };
          for (const p of poses) { const id = uid(); await DB.put(PH, id, nt.blobs[p]); ps.photos[p] = id; }
          S.photoSets.push(ps);
          S.photoSets.sort((a, b) => (a.date < b.date ? -1 : 1));
          if (nt.kg != null && !S.weights.some(x => x.date === nt.date)) { S.weights.push({ date: nt.date, kg: nt.kg }); S.weights.sort((a, b) => (a.date < b.date ? -1 : 1)); }
          ui.cmpR = ps.id;
          clearNt(); save(); toast('Tanda guardada'); go('fotos', true);
        } catch (e) { logError('guardar fotos', e); btn.disabled = false; toast('No se pudieron guardar las fotos. Intenta de nuevo.'); }
      } }, 'Guardar tanda')
    ];
  }
  function clearNt() { if (ui.nt) for (const p in ui.nt.previews) URL.revokeObjectURL(ui.nt.previews[p]); ui.nt = null; }

  // ================= Respaldo =================
  async function buildBackup() {
    const photos = {};
    for (const ps of S.photoSets) for (const p of POSES) {
      const id = ps.photos[p];
      if (!id) continue;
      try { const b = await DB.get(PH, id); if (b) photos[id] = await blobToDataURL(b); } catch (e) { logError('respaldo foto', e); }
    }
    return { app: 'gym-salinas', format: 1, version: APP_VERSION, exportedAt: new Date().toISOString(), state: S, photos };
  }
  async function downloadBackup(preferShare) {
    try {
      const data = await buildBackup();
      const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
      const name = 'gym_salinas_respaldo_' + today() + '.json';
      let shared = false;
      if (preferShare && navigator.canShare && typeof File === 'function') {
        const file = new File([blob], name, { type: 'application/json' });
        if (navigator.canShare({ files: [file] })) {
          try { await navigator.share({ files: [file], title: 'Respaldo Gym Salinas' }); shared = true; } catch (e) { if (e && e.name === 'AbortError') return; }
        }
      }
      if (!shared) {
        const u = URL.createObjectURL(blob);
        const a = h('a', { href: u, download: name });
        document.body.appendChild(a); a.click();
        setTimeout(() => { URL.revokeObjectURL(u); a.remove(); }, 2000);
      }
      S.lastBackup = Date.now(); save(); render(); toast('Respaldo listo');
    } catch (e) { logError('respaldo', e); toast('No se pudo crear el respaldo'); }
  }
  async function importBackup(file) {
    if (!file) return;
    if (file.size > 300 * 1024 * 1024) { toast('Ese archivo es demasiado grande'); return; }
    let data;
    try { data = JSON.parse(await file.text()); } catch (_) { toast('Ese archivo no es un respaldo de Gym Salinas'); return; }
    if (!data || data.app !== 'gym-salinas' || data.format !== 1) { toast('Ese archivo no es un respaldo de Gym Salinas'); return; }
    let ns;
    try { ns = normalizeState(data.state); } catch (_) { toast('El respaldo está dañado'); return; }
    const photos = {};
    if (data.photos && typeof data.photos === 'object') {
      for (const id of Object.keys(data.photos)) {
        const u = data.photos[id];
        if (id.length <= 60 && typeof u === 'string' && u.length < 20e6 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(u)) photos[id] = u;
      }
    }
    const when = typeof data.exportedAt === 'string' ? data.exportedAt.slice(0, 10) : '';
    confirmBox('¿Cargar este respaldo?', (isYmd(when) ? 'Respaldo del ' + fmtShort(when) + ': ' : '') + ns.workouts.length + ' entrenos y ' + Object.keys(photos).length + ' fotos. Reemplaza los datos actuales; antes guardo una copia de lo que hay.', 'Cargar respaldo', async () => {
      try {
        await DB.put(KV, 'before_import_' + Date.now(), S);
        for (const id of Object.keys(photos)) await DB.put(PH, id, dataURLToBlob(photos[id]));
        S = ns; await flushNow();
        ui.route = S.active ? 'entreno' : 'inicio';
        render(); toast('Respaldo cargado');
      } catch (e) { logError('cargar respaldo', e); toast('No se pudo cargar el respaldo'); }
    });
  }


  // ================= Google Drive =================
  // Inicio de sesión con redirección de Google (sin librerías externas). El permiso es solo
  // "drive.file": la app ve únicamente los archivos que ella misma crea. El pase de Google se
  // guarda solo en memoria y dura alrededor de una hora.
  const GOOGLE = {
    clientId: '490436394479-8oqte6ehdentpeifo9bir3vtt7ve30sr.apps.googleusercontent.com',
    scope: 'https://www.googleapis.com/auth/drive.file',
    api: 'https://www.googleapis.com/drive/v3',
    up: 'https://www.googleapis.com/upload/drive/v3',
    folder: 'Gym Salinas',
    photos: 'Fotos',
    data: 'gym_salinas_datos.json'
  };
  let gToken = null, gTokenExp = 0;
  function tokenValid() { return !!gToken && Date.now() < gTokenExp - 60000; }
  function redirectUri() { return location.origin + location.pathname.replace(/[^/]*$/, ''); }
  async function driveAuth(after) {
    if (!navigator.onLine) { toast('Necesitas internet para conectar con Google'); return; }
    const st = uid() + uid() + uid();
    try { sessionStorage.setItem('gs_oauth_state', st); sessionStorage.setItem('gs_after', JSON.stringify(after || {})); }
    catch (_) { toast('Este navegador no permite conectar con Google'); return; }
    await flushNow();
    const p = new URLSearchParams({ client_id: GOOGLE.clientId, redirect_uri: redirectUri(), response_type: 'token', scope: GOOGLE.scope, include_granted_scopes: 'true', state: st });
    if (S.drive && S.drive.email) p.set('login_hint', S.drive.email);
    location.assign('https://accounts.google.com/o/oauth2/v2/auth?' + p.toString());
  }
  function readAuthReturn() {
    const hs = location.hash;
    if (!hs || hs.length < 2) return null;
    const p = new URLSearchParams(hs.slice(1));
    if (!p.has('access_token') && !p.has('error')) return null;
    let st = null, after = {};
    try {
      st = sessionStorage.getItem('gs_oauth_state');
      after = JSON.parse(sessionStorage.getItem('gs_after') || '{}') || {};
      sessionStorage.removeItem('gs_oauth_state'); sessionStorage.removeItem('gs_after');
    } catch (_) { /* nada */ }
    try { history.replaceState(null, '', location.pathname); } catch (_) { /* nada */ }
    if (!st || p.get('state') !== st) return { error: 'state', after: {} };
    if (p.has('error')) return { error: p.get('error'), after };
    const tok = p.get('access_token') || '';
    if (!/^[A-Za-z0-9._~+/-]+=*$/.test(tok) || tok.length > 4096) return { error: 'token', after };
    gToken = tok;
    gTokenExp = Date.now() + Math.min(3600, Number(p.get('expires_in')) || 3600) * 1000;
    return { ok: true, after };
  }
  async function handleAuthReturn(a) {
    if (!a.ok) {
      toast(a.error === 'access_denied' ? 'No diste permiso a Google Drive' : 'No se pudo conectar con Google');
      if (a.error !== 'state') logError('google', a.error);
      return;
    }
    if (!S.drive) S.drive = { email: '', week: null, last: null, pending: false, photos: {}, ids: {} };
    save();
    const what = a.after.do || 'backup';
    if (what === 'restore') { restoreFromDrive(); return; }
    await driveBackupNow(a.after.do === 'connect' ? 'Google Drive conectado y respaldado' : 'Respaldo en Drive listo');
  }
  async function gfetch(url, opt) {
    opt = opt || {};
    opt.headers = Object.assign({ Authorization: 'Bearer ' + gToken }, opt.headers || {});
    const r = await fetch(url, opt);
    if (r.status === 401) { gToken = null; throw new Error('pase vencido'); }
    if (!r.ok) throw new Error('Drive respondió ' + r.status);
    return r;
  }
  function qEsc(v) { return v.replace(/\\/g, '\\\\').replace(/'/g, "\\'"); }
  async function driveFind(name, parent, folder) {
    let q = "name='" + qEsc(name) + "' and trashed=false";
    if (folder) q += " and mimeType='application/vnd.google-apps.folder'";
    if (parent) q += " and '" + qEsc(parent) + "' in parents";
    const r = await gfetch(GOOGLE.api + '/files?spaces=drive&pageSize=10&orderBy=modifiedTime%20desc&fields=files(id,name)&q=' + encodeURIComponent(q));
    const j = await r.json();
    return j && Array.isArray(j.files) && j.files[0] && typeof j.files[0].id === 'string' ? j.files[0].id : null;
  }
  // Cada archivo de Drive tiene un número que no cambia aunque lo muevas o le cambies el nombre.
  // La app guarda esos números y los usa primero; el nombre es solo el plan B.
  async function driveAlive(id) {
    if (!id) return null;
    const r = await fetch(GOOGLE.api + '/files/' + encodeURIComponent(id) + '?fields=id,trashed,parents', { headers: { Authorization: 'Bearer ' + gToken } });
    if (r.status === 404) return null;
    if (r.status === 401) { gToken = null; throw new Error('pase vencido'); }
    if (!r.ok) throw new Error('Drive respondió ' + r.status);
    const j = await r.json();
    return j && j.id === id && !j.trashed ? j : null;
  }
  // Dónde está tu carpeta: por su número; si no, donde esté el archivo de datos (aunque la hayas
  // movido o renombrado); si no, por nombre; y si no existe, se crea.
  async function driveRoot(ids) {
    const byId = await driveAlive(ids.root);
    if (byId) return byId.id;
    const d = await driveAlive(ids.data) || await driveAlive(await driveFind(GOOGLE.data, null, false));
    const par = d && Array.isArray(d.parents) && typeof d.parents[0] === 'string' ? await driveAlive(d.parents[0]) : null;
    if (par) { ids.data = d.id; return par.id; }
    return driveFolder(GOOGLE.folder, null);
  }
  async function driveFolder(name, parent) {
    const id = await driveFind(name, parent, true);
    if (id) return id;
    const meta = { name, mimeType: 'application/vnd.google-apps.folder' };
    if (parent) meta.parents = [parent];
    const r = await gfetch(GOOGLE.api + '/files?fields=id', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(meta) });
    return (await r.json()).id;
  }
  async function driveCreate(meta, blob) {
    const b = 'gymsalinas' + uid();
    const body = new Blob(['--' + b + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify(meta) + '\r\n--' + b + '\r\nContent-Type: ' + (blob.type || 'application/octet-stream') + '\r\n\r\n', blob, '\r\n--' + b + '--']);
    const r = await gfetch(GOOGLE.up + '/files?uploadType=multipart&fields=id', { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + b }, body });
    return (await r.json()).id;
  }
  async function driveUpdate(id, blob) {
    await gfetch(GOOGLE.up + '/files/' + encodeURIComponent(id) + '?uploadType=media', { method: 'PATCH', headers: { 'Content-Type': blob.type }, body: blob });
  }
  async function backupToDrive() {
    if (!tokenValid()) throw new Error('sin pase');
    if (!S.drive.email) {
      try { const r = await gfetch(GOOGLE.api + '/about?fields=user(emailAddress)'); const j = await r.json(); S.drive.email = str(j && j.user && j.user.emailAddress, 120); } catch (e) { logError('drive correo', e); }
    }
    const ids = S.drive.ids || (S.drive.ids = {});
    const root = await driveRoot(ids);
    if (ids.root !== root) { ids.root = root; ids.fotos = null; save(); }
    const fotosOk = await driveAlive(ids.fotos);
    const fotos = fotosOk ? fotosOk.id : await driveFolder(GOOGLE.photos, root);
    if (ids.fotos !== fotos) { ids.fotos = fotos; save(); }
    const up = S.drive.photos;
    for (const ps of S.photoSets) for (const pose of POSES) {
      const id = ps.photos[pose];
      if (!id || up[id]) continue;
      const blob = await DB.get(PH, id);
      if (!blob) continue;
      up[id] = await driveCreate({ name: ps.date + '_' + pose + '_' + id.slice(-5) + '.jpg', parents: [fotos] }, blob);
      save();
    }
    const json = new Blob([JSON.stringify({ app: 'gym-salinas', format: 1, version: APP_VERSION, exportedAt: new Date().toISOString(), state: S, photos: {} })], { type: 'application/json' });
    // Un solo archivo, siempre reescrito. Drive guarda solo sus versiones anteriores (30 días).
    const dOk = await driveAlive(ids.data);
    let did = dOk ? dOk.id : await driveFind(GOOGLE.data, root, false);
    if (did) await driveUpdate(did, json);
    else did = await driveCreate({ name: GOOGLE.data, parents: [root], mimeType: 'application/json' }, json);
    ids.data = did;
    S.drive.last = Date.now(); S.drive.pending = false; S.lastBackup = Date.now();
    save();
  }
  async function driveBackupNow(okMsg) {
    if (ui.driveBusy) return;
    ui.driveBusy = true; ui.driveError = null; render();
    try { await backupToDrive(); toast(okMsg || 'Respaldo en Drive listo'); }
    catch (e) { logError('drive respaldo', e); S.drive.pending = true; save(); ui.driveError = 'No se pudo respaldar. Revisa tu internet y toca Reintentar.'; }
    finally { ui.driveBusy = false; render(); }
  }
  function driveRun(what, extra) {
    if (what === 'backup' && tokenValid()) { driveBackupNow(); return; }
    if (what === 'restore' && tokenValid()) { restoreFromDrive(); return; }
    driveAuth(Object.assign({ do: what, route: ui.route === 'resumen' ? null : ui.route }, extra || {}));
  }
  function driveAfterWorkout(wid) {
    if (!S.drive) return;
    S.drive.pending = true; save(); render();
    if (!navigator.onLine) return;
    if (tokenValid()) driveBackupNow();
    else driveAuth({ do: 'backup', resumen: wid });
  }
  async function restoreFromDrive() {
    ui.driveBusy = true; render();
    try {
      const did = await driveFind(GOOGLE.data, null, false);
      if (!did) { toast('No encontré respaldos de Gym Salinas en tu Drive'); return; }
      const data = await (await gfetch(GOOGLE.api + '/files/' + encodeURIComponent(did) + '?alt=media')).json();
      if (!data || data.app !== 'gym-salinas' || data.format !== 1) { toast('El respaldo de Drive no es válido'); return; }
      const ns = normalizeState(data.state);
      const when = typeof data.exportedAt === 'string' ? data.exportedAt.slice(0, 10) : '';
      ui.driveBusy = false; render();
      confirmBox('¿Recuperar desde Drive?', (isYmd(when) ? 'Respaldo del ' + fmtShort(when) + ': ' : '') + ns.workouts.length + ' entrenos. Reemplaza los datos de este teléfono; antes guardo una copia de lo que hay.', 'Recuperar', async () => {
        try {
          ui.driveBusy = true; render();
          await DB.put(KV, 'before_restore_' + Date.now(), S);
          const map = (ns.drive && ns.drive.photos) || {};
          let n = 0;
          for (const ps of ns.photoSets) for (const pose of POSES) {
            const id = ps.photos[pose];
            if (!id || !map[id] || await DB.get(PH, id)) continue;
            const b = await (await gfetch(GOOGLE.api + '/files/' + encodeURIComponent(map[id]) + '?alt=media')).blob();
            if (!/^image\//.test(b.type) || b.size > 20e6) continue;
            await DB.put(PH, id, b); n++;
          }
          S = ns;
          if (!S.drive) S.drive = { email: '', week: null, last: null, pending: false, photos: map, ids: {} };
          if (!S.drive.ids) S.drive.ids = {};
          S.drive.ids.data = did; S.drive.pending = false; // lo recuperado ya es lo que está en Drive
          await flushNow();
          ui.route = S.active ? 'entreno' : 'inicio';
          toast('Datos recuperados desde Drive' + (n ? ' con ' + n + ' fotos' : ''));
        } catch (e) { logError('drive recuperar', e); toast('No se pudo recuperar. Intenta de nuevo.'); }
        finally { ui.driveBusy = false; render(); }
      });
    } catch (e) { logError('drive buscar', e); toast('No se pudo leer tu Drive. Intenta de nuevo.'); }
    finally { if (ui.driveBusy) { ui.driveBusy = false; render(); } }
  }
  function driveDisconnect() {
    confirmBox('¿Desconectar Google Drive?', 'Tus respaldos siguen en tu Drive. La app deja de subir copias hasta que vuelvas a conectarla.', 'Desconectar', () => {
      if (gToken) { fetch('https://oauth2.googleapis.com/revoke?token=' + encodeURIComponent(gToken), { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }).catch(() => {}); }
      gToken = null; S.drive = null; save(); render(); toast('Google Drive desconectado');
    }, true);
  }
  function driveCard(inResumen) {
    const d = S.drive;
    const card = h('div', { class: 'card', style: { display: 'flex', flexDirection: 'column', gap: '10px' } });
    const last = d && d.last ? fmtShort(ymd(d.last)) + ' ' + fmtHM(d.last) : 'todavía no';
    if (!d) {
      add(card, [
        h('div', { class: 'between' }, h('span', { class: 'strong', text: 'Google Drive' }), h('span', { class: 'pill gray', text: 'No conectado' })),
        h('p', { class: 'small muted', text: 'Al conectarlo, cada entreno terminado se guarda en la carpeta Gym Salinas de tu Drive, siempre en el mismo archivo.' }),
        h('button', { class: 'btn btn-primary', onclick: () => driveRun('connect') }, 'Conectar Google Drive'),
        inResumen ? null : h('button', { class: 'btn', onclick: () => driveRun('restore') }, 'Recuperar desde Drive')]);
      return card;
    }
    const state = ui.driveBusy ? 'Subiendo…' : d.pending ? 'Pendiente' : 'Al día';
    add(card, [
      h('div', { class: 'between' }, h('span', { class: 'strong', text: 'Google Drive' }), h('span', { class: 'pill ' + (d.pending && !ui.driveBusy ? 'gray' : 'ok'), text: state })),
      h('p', { class: 'small muted', text: (d.email ? d.email + ' · ' : '') + 'Último respaldo: ' + last }),
      ui.driveError ? h('p', { class: 'small', style: { color: 'var(--bad)' }, text: ui.driveError }) : null,
      h('button', { class: 'btn ' + (d.pending ? 'btn-primary' : 'btn-soft'), disabled: ui.driveBusy ? true : null, onclick: () => driveRun('backup') }, d.pending ? (ui.driveError ? 'Reintentar' : 'Respaldar ahora') : 'Respaldar de nuevo')]);
    if (!inResumen) add(card, [
      h('button', { class: 'btn', disabled: ui.driveBusy ? true : null, onclick: () => driveRun('restore') }, 'Recuperar desde Drive'),
      h('button', { class: 'btn-link', onclick: driveDisconnect }, 'Desconectar')]);
    return card;
  }

  // ================= Pantalla: Configuración =================
  function screenConfig() {
    const st = S.settings;
    const stepper = (label, sub, val, fmt, min, max, step, set) => h('div', { class: 'setting' },
      h('div', null, h('p', { text: label }), sub ? h('p', { class: 'tiny muted', text: sub }) : null),
      h('div', { class: 'stepper' },
        h('button', { class: 'icon-btn', 'aria-label': 'Menos ' + label.toLowerCase(), onclick: () => { set(Math.max(min, val - step)); save(); render(); } }, '−'),
        h('span', { class: 'val', text: fmt(val) }),
        h('button', { class: 'icon-btn', 'aria-label': 'Más ' + label.toLowerCase(), onclick: () => { set(Math.min(max, val + step)); save(); render(); } }, '+')));
    const sw = (label, checked, set) => h('label', { class: 'setting' }, h('span', { text: label }), h('input', { class: 'switch', type: 'checkbox', role: 'switch', checked, onchange: ev => { set(ev.target.checked); save(); render(); } }));
    const selRow = (label, val, opts, set) => h('label', { class: 'setting' }, h('span', { text: label }),
      h('select', { class: 'sel', style: { width: '170px' }, onchange: ev => { set(Number(ev.target.value)); save(); render(); } }, opts.map(o => h('option', { value: o[0], selected: o[0] === val }, o[1]))));
    const fileIn = h('input', { type: 'file', accept: 'application/json,.json', class: 'sr-only', 'aria-label': 'Elegir respaldo' });
    fileIn.addEventListener('change', () => { importBackup(fileIn.files && fileIn.files[0]); fileIn.value = ''; });
    const persisted = h('span', { class: 'small muted', text: '…' });
    if (navigator.storage && navigator.storage.persisted) navigator.storage.persisted().then(p => { persisted.textContent = p ? 'Permanente' : 'Normal (Chrome podría borrarlo si falta espacio)'; }).catch(() => { persisted.textContent = 'Desconocido'; });
    else persisted.textContent = 'Desconocido';
    return [
      backBtn('Inicio', () => go('inicio', true)), h('h1', { text: 'Configuración' }),
      h('h2', { text: 'Descansos' }),
      h('div', { class: 'card tight' },
        stepper('Tras el calentamiento', 'Antes de la primera serie', st.restWarm, fmtClock, 15, 600, 15, v => { st.restWarm = v; }),
        stepper('Entre series', null, st.restSet, fmtClock, 30, 600, 15, v => { st.restSet = v; }),
        stepper('Entre ejercicios', null, st.restEx, fmtClock, 30, 600, 15, v => { st.restEx = v; }),
        stepper('Vibración corta', 'Antes del final del descanso', st.warn, v => (v ? v + ' s' : 'No'), 0, 60, 5, v => { st.warn = v; })),
      h('p', { class: 'small muted', text: 'En modo silencio Android no deja vibrar a la app. En el gimnasio deja el celular en modo vibración.' }),
      h('h2', { text: 'Apariencia' }),
      h('div', { class: 'card tight' }, sw('Modo oscuro', st.dark, v => { st.dark = v; })),
      h('h2', { text: 'Opciones por ejercicio' }),
      h('div', { class: 'card tight' },
        h('p', { class: 'strong', style: { marginTop: '8px' }, text: 'Barras' }),
        sw('Con salto', st.tg.barras.salto, v => { st.tg.barras.salto = v; }),
        sw('Ayuda en kg (máquina)', st.tg.barras.ayuda, v => { st.tg.barras.ayuda = v; }),
        sw('Peso extra', st.tg.barras.extra, v => { st.tg.barras.extra = v; }),
        h('p', { class: 'strong', style: { marginTop: '12px' }, text: 'Fondos asistidos' }),
        sw('Ayuda en kg (máquina)', st.tg.fondos.ayuda, v => { st.tg.fondos.ayuda = v; }),
        sw('Peso extra', st.tg.fondos.extra, v => { st.tg.fondos.extra = v; })),
      h('p', { class: 'tiny muted', text: 'Lo que apagues desaparece de la pantalla del ejercicio.' }),
      h('h2', { text: 'Avisos en el inicio' }),
      h('div', { class: 'card tight' },
        selRow('Pesarme', st.weightDays, [[7, 'Cada semana'], [14, 'Cada 2 semanas'], [21, 'Cada 3 semanas'], [28, 'Cada 4 semanas']], v => { st.weightDays = v; }),
        selRow('Fotos de progreso', st.photoDays, [[28, 'Cada 4 semanas'], [42, 'Cada 6 semanas'], [56, 'Cada 8 semanas']], v => { st.photoDays = v; })),
      h('h2', { text: 'Respaldo' }),
      driveCard(false),
      h('p', { class: 'small muted', text: 'Respaldo a mano (archivo en el teléfono):' }),
      h('div', { class: 'grid2' },
        h('button', { class: 'btn', onclick: () => downloadBackup(true) }, 'Guardar respaldo'),
        h('label', { class: 'btn' }, 'Cargar respaldo', fileIn)),
      h('h2', { text: 'Sobre la app' }),
      h('div', { class: 'card tight' },
        h('div', { class: 'setting' }, h('span', { text: 'Guardado en el teléfono' }), persisted),
        h('div', { class: 'setting' }, h('span', { text: 'Informe de errores' }),
          h('button', { class: 'btn', onclick: () => {
            const txt = ui.errors.length ? ui.errors.map(e => new Date(e.t).toISOString() + ' ' + e.msg).join('\n') : 'Sin errores';
            const ta = h('textarea', { class: 'txt', readonly: true, style: { minHeight: '160px', fontSize: '12px' } });
            ta.value = 'Gym Salinas ' + APP_VERSION + '\n' + txt;
            modal({ title: 'Informe de errores', body: [h('p', { class: 'small muted', text: ui.errors.length + ' errores registrados. Cópialo y mándamelo si algo falla.' }), ta],
              actions: [{ label: 'Copiar', primary: true, onClick: () => { try { navigator.clipboard.writeText(ta.value).then(() => toast('Copiado')); } catch (_) { ta.select(); } } }, { label: 'Cerrar' }] });
          } }, 'Ver (' + ui.errors.length + ')')),
        h('div', { class: 'setting' }, h('span', { text: 'Versión' }), h('span', { class: 'small muted', text: APP_VERSION })))
    ];
  }

  // ================= Render =================
  const SCREENS = { inicio: screenInicio, dia: screenDia, entreno: screenEntreno, resumen: screenResumen, editar: screenEditar, deporte: screenDeporte, graficos: screenGraficos, fotos: screenFotos, nuevaTanda: screenNuevaTanda, config: screenConfig };
  const NO_TABS = ['entreno', 'resumen', 'editar', 'deporte', 'nuevaTanda', 'config'];
  function render() {
    if (!S) return;
    const app = $('#app');
    try {
      document.documentElement.setAttribute('data-theme', S.settings.dark ? 'dark' : 'light');
      const meta = $('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', S.settings.dark ? '#0F141B' : '#F5F7FB');
      const keepY = render._route === ui.route ? window.scrollY : 0;
      const fn = SCREENS[ui.route] || screenInicio;
      const tabs = NO_TABS.indexOf(ui.route) < 0;
      const content = fn();
      const main = h('main', { class: 'screen' + (tabs ? ' with-tabs' : '') + (ui.route === 'entreno' && S.timer ? ' with-rest' : '') }, content);
      if (tabs) app.replaceChildren(main, tabbar()); else app.replaceChildren(main); // replaceChildren(null) escribiría "null"
      render._route = ui.route;
      if (keepY) window.scrollTo(0, keepY);
      hydratePhotos(); updateLive(); manageWake();
    } catch (e) {
      logError('pantalla ' + ui.route, e);
      app.replaceChildren(h('main', { class: 'screen' }, h('div', { class: 'card', style: { display: 'flex', flexDirection: 'column', gap: '12px' } },
        h('h1', { text: 'Algo falló' }), h('p', { class: 'muted', text: 'Esta pantalla tuvo un error, pero tus datos están guardados.' }),
        h('button', { class: 'btn btn-primary', onclick: () => { ui.route = 'inicio'; render(); } }, 'Volver al inicio'))));
    }
  }

  // ================= Inicio de la app =================
  async function init() {
    await load();
    if (S.active) ui.route = 'entreno';
    const auth = readAuthReturn();
    if (auth && auth.after) {
      if (auth.after.resumen && S.workouts.some(x => x.id === auth.after.resumen)) { ui.resumenId = auth.after.resumen; ui.route = 'resumen'; }
      else if (auth.after.route && SCREENS[auth.after.route] && !S.active) ui.route = auth.after.route;
    }
    try { history.replaceState({ route: ui.route }, ''); } catch (_) { /* nada */ }
    render();
    if (auth) handleAuthReturn(auth);
    checkForgotten();
    setInterval(() => { try { tickTimer(); updateLive(); } catch (e) { logError('reloj', e); } }, 250);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flush();
      else { tickTimer(); updateLive(); checkForgotten(); }
      manageWake();
    });
    window.addEventListener('pagehide', () => { flush(); });
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('./sw.js').catch(e => logError('service worker', e));
      navigator.serviceWorker.ready.then(reg => { if (navigator.onLine && reg.active) reg.active.postMessage({ type: 'recache' }); }).catch(() => {});
    }
  }
  window.GymSalinas = { version: APP_VERSION, _state: () => S, _flush: flushNow };
  init().catch(e => {
    logError('inicio', e);
    const app = $('#app');
    if (app) app.textContent = 'No se pudo abrir Gym Salinas. Cierra y vuelve a abrir la app.';
  });
})();
