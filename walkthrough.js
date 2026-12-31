/* CircuitLab walkthrough: a game-like, explorable 3D circuit.
   Original procedural Canvas rendering (no CDN, no library, no assets),
   so it runs under the live CSP (script-src 'self'). The bench, 2D
   diagram and calculator above stay untouched and remain the accessible
   source of truth; this view mirrors their live values and topology.
   Every action is also a real DOM button, so nothing needs the canvas. */

import { simulate, formatValue, MAX_INPUT } from './logic.js';
const $ = id => document.getElementById(id);
const section = $('walkthrough');
if (section) initWalkthrough();

function initWalkthrough() {
  const viewport = $('walkViewport');
  const canvas = $('walkCanvas');
  const ctx = canvas.getContext('2d');
  const panelTitle = $('walkPanelTitle');
  const panelKicker = $('walkPanelKicker');
  const panelBody = $('walkPanelBody');
  const panelMetrics = $('walkMetrics');
  const panelTry = $('walkTry');
  const status = $('walkStatus');
  const progress = $('walkProgress');
  const progressFill = $('walkProgressFill');
  const progressText = $('walkProgressText');
  const minimapNote = $('walkMinimapNote');
  const modeNote = $('walkModeNote');

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const lowPower = Boolean(
    (navigator.connection && navigator.connection.saveData) ||
    (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2) ||
    (navigator.deviceMemory && navigator.deviceMemory <= 2));
  const still = reduced || lowPower;
  if (still) {
    section.classList.add('walk-still');
    modeNote.textContent = reduced
      ? 'Reduced-motion mode: the view is still, with no flowing animation. Use the station buttons or arrow keys to explore.'
      : 'Low-power mode: the view is still to save battery and data. Use the station buttons or arrow keys to explore.';
  }

  /* Stations in tour order. Positions are world units on the bench plane
     (x right, y towards the viewer); parallel moves R1/R2 onto branches. */
  const STATIONS = [
    { id: 'battery', name: 'Battery', series: [-2.6, 0], parallel: [-2.6, 0] },
    { id: 'r1', name: 'R1', series: [-0.2, -1.35], parallel: [0, -0.75] },
    { id: 'r2', name: 'R2', series: [0.9, 1.35], parallel: [0, 0.75] },
    { id: 'bulb', name: 'Bulb', series: [2.6, -0.4], parallel: [2.6, 0] },
    { id: 'switch', name: 'Switch', series: [-1.1, 1.35], parallel: [-1.3, 1.35] },
    { id: 'rails', name: 'Rails', series: [2.6, 1.35], parallel: [2.6, 0.75] },
  ];
  const stationButtons = STATIONS.map(s => $('walkStation-' + s.id));
  const minimapDots = STATIONS.map(s => $('mm-' + s.id));

  const HOME = { yaw: -0.34, pitch: 0.64, zoom: 1, panX: 0, panY: 0, focus: [0, 0] };
  const cam = { ...HOME, focus: [...HOME.focus] };
  const target = { ...HOME, focus: [...HOME.focus] };
  let active = 0;
  let state = readState();
  let markers = []; /* projected hotspot centres for click hit-testing */
  let visible = true;
  let rafId = 0;
  let flowT = 0;
  let lastFrame = 0;

  /* Reveal the interactive controls only now that JS can drive them.
     Without JS the static station guide below stays and nothing is dead. */
  $('walkControls').hidden = false;
  viewport.hidden = false;
  $('walkStatic').hidden = true;
  section.dataset.ready = 'true';

  function readState() {
    const num = id => {
      const raw = $(id).value.trim();
      return raw === '' ? NaN : Number(raw);
    };
    const clamp = n => Math.min(MAX_INPUT, Math.max(-MAX_INPUT, n));
    const voltage = clamp(num('voltage'));
    const r1 = clamp(num('r1')), r2 = clamp(num('r2'));
    const mode = $('mode').value === 'parallel' ? 'parallel' : 'series';
    const valid = [voltage, r1, r2].every(Number.isFinite) && r1 >= 0 && r2 >= 0;
    if (!valid) return { valid: false, mode };
    const sim = simulate(voltage, r1, r2, mode);
    return { valid: true, ...sim };
  }

  const fmt = (n, unit) => formatValue(n, unit);
  const ma = amps => formatValue(amps, 'A');

  function panelFor(id) {
    const s = state;
    if (!s.valid) {
      return {
        body: 'Those control values cannot be calculated yet. Fix the highlighted field above and this station will update with the live circuit.',
        metrics: [['Status', 'Waiting for valid values'], ['Layout', s.mode]],
        hint: 'Try this: voltage from −1,000,000 to 1,000,000 V, resistance 0 to 1,000,000 Ω. Negative resistance is not physical for a passive part.',
      };
    }
    const parallel = s.mode === 'parallel';
    switch (id) {
      case 'battery': return {
        body: parallel
          ? 'The battery holds the same voltage across both parallel branches, so each resistor gets the full supply.'
          : 'The battery pushes one shared current around the single series loop. R1 and R2 split its voltage between them.',
        metrics: [['Supply', fmt(s.voltage, 'V')], ['Total current', ma(s.current)], ['Total power', fmt(s.power, 'W')]],
        hint: 'Try this: raise the voltage and watch the bulb glow and electron flow speed up.',
      };
      case 'r1': return {
        body: parallel
          ? 'R1 sits on the upper branch between the two rails, so the full battery voltage appears across it.'
          : 'R1 is in the single loop, so the loop current flows through it and it takes a share of the voltage.',
        metrics: [['Resistance', fmt(s.r1, 'Ω')], ['Voltage across R1', fmt(s.branch.r1.v, 'V')], ['Current through R1', ma(s.branch.r1.i)]],
        hint: parallel
          ? 'Try this: change R2 and notice R1 keeps the full voltage either way.'
          : 'Try this: make R1 much larger than R2 and see it take most of the voltage.',
      };
      case 'r2': return {
        body: parallel
          ? 'R2 sits on the lower branch. It shares the rails with R1 but carries its own branch current.'
          : 'R2 shares the loop current with R1. Together their resistances add up to the total.',
        metrics: [['Resistance', fmt(s.r2, 'Ω')], ['Voltage across R2', fmt(s.branch.r2.v, 'V')], ['Current through R2', ma(s.branch.r2.i)]],
        hint: parallel
          ? 'Try this: lower R2 and watch total current rise while R1 is unchanged.'
          : 'Try this: swap the R1 and R2 values. The total stays the same.',
      };
      case 'bulb': return {
        body: 'The bulb is the visual load indicator. Its glow follows the calculated total current, and it adds no extra resistance to the maths above.',
        metrics: [['Total current', ma(s.current)], ['Total power', fmt(s.power, 'W')], ['Layout', s.mode]],
        hint: 'Try this: switch between series and parallel and compare the glow at the same values.',
      };
      case 'switch': return {
        body: parallel
          ? 'The switch lever shows the parallel layout: current splits at the left rail and rejoins at the right rail.'
          : 'The switch lever shows the series layout: one unbroken loop through R1 and R2.',
        metrics: [['Layout', s.mode], ['Total resistance', fmt(s.total, 'Ω')], ['Total current', ma(s.current)]],
        hint: 'Try this: change Layout in the controls and watch the branches redraw here.',
      };
      default: return {
        body: parallel
          ? 'The rails are the two shared conductors. Every branch connects between the same pair of rails, which is why each resistor sees the full voltage.'
          : 'In series there are no shared rails, just one loop. Switch the layout to parallel to see the two rails and their junction nodes appear.',
        metrics: parallel
          ? [['Voltage between rails', fmt(s.voltage, 'V')], ['R1 branch', ma(s.branch.r1.i)], ['R2 branch', ma(s.branch.r2.i)]]
          : [['Loop current', ma(s.current)], ['Total resistance', fmt(s.total, 'Ω')], ['Layout', 'series']],
        hint: parallel
          ? 'Try this: follow the glowing dots splitting at the left rail junctions.'
          : 'Try this: choose Parallel in the controls, then come back to this station.',
      };
    }
  }

  function renderPanel() {
    const station = STATIONS[active];
    const info = panelFor(station.id);
    panelKicker.textContent = 'Station ' + (active + 1) + ' of ' + STATIONS.length +
      ' · ' + (state.mode === 'parallel' ? 'Parallel' : 'Series') + ' layout';
    panelTitle.textContent = station.name;
    panelBody.textContent = state.valid
      ? info.body + ' Right now: ' + state.title + '. ' + state.explanation
      : info.body;
    const metrics = state.valid
      ? [['Circuit state', state.title], ...info.metrics] : info.metrics;
    panelMetrics.replaceChildren(...metrics.map(([k, v]) => {
      const row = document.createElement('div');
      const dt = document.createElement('dt'); dt.textContent = k;
      const dd = document.createElement('dd'); dd.textContent = v;
      row.append(dt, dd);
      return row;
    }));
    panelTry.textContent = info.hint;
    progressText.textContent = 'Station ' + (active + 1) + ' of ' + STATIONS.length + ': ' + station.name;
    progress.setAttribute('aria-valuenow', String(active + 1));
    progress.setAttribute('aria-valuetext', progressText.textContent);
    progressFill.style.setProperty('--progress', ((active + 1) / STATIONS.length * 100) + '%');
    minimapNote.textContent = state.mode === 'parallel'
      ? 'Minimap: parallel branches between the rails. Highlighted dot is your station.'
      : 'Minimap: single series loop. Highlighted dot is your station.';
    stationButtons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === active)));
    const mmPos = state.mode === 'parallel'
      ? [[18, 46], [75, 30], [75, 62], [132, 46], [48, 78], [132, 62]]
      : [[18, 46], [68, 14], [88, 78], [132, 34], [48, 78], [132, 78]];
    minimapDots.forEach((d, i) => {
      if (!d) return;
      d.classList.toggle('active', i === active);
      d.setAttribute('cx', mmPos[i][0]);
      d.setAttribute('cy', mmPos[i][1]);
    });
    section.dataset.station = station.id;
    section.dataset.mode = state.mode;
    section.dataset.state = state.valid ? state.state : 'invalid';
    viewport.setAttribute('aria-label',
      'Interactive 3D circuit explorer. Current station: ' + station.name +
      ', ' + state.mode + ' layout. Drag to orbit, scroll or pinch to zoom, ' +
      'Shift and drag to pan. Press W, A, S, D or the arrow keys to move between stations, ' +
      'plus and minus to zoom, and 0 to reset the view.');
  }

  function select(index, announce = true) {
    active = (index + STATIONS.length) % STATIONS.length;
    const pos = STATIONS[active][state.mode];
    target.focus = [...pos];
    target.zoom = Math.max(target.zoom, 1.22);
    if (still) snap();
    renderPanel();
    if (announce) status.textContent = 'Station ' + (active + 1) + ' of ' +
      STATIONS.length + ': ' + STATIONS[active].name + '.';
    requestDraw();
  }

  function resetView() {
    Object.assign(target, { ...HOME, focus: [...HOME.focus] });
    section.dataset.zoom = HOME.zoom.toFixed(2);
    section.dataset.yaw = HOME.yaw.toFixed(2);
    active = 0;
    if (still) snap();
    renderPanel();
    status.textContent = 'View reset to the full circuit. Station 1 of ' +
      STATIONS.length + ': Battery.';
    requestDraw();
  }

  function snap() {
    Object.assign(cam, { ...target, focus: [...target.focus] });
  }

  function setZoom(z) {
    target.zoom = Math.min(2.6, Math.max(0.65, z));
    section.dataset.zoom = target.zoom.toFixed(2);
    if (still) snap();
    requestDraw();
  }

  /* ---- controls ---- */
  stationButtons.forEach((b, i) => b.addEventListener('click', () => select(i)));
  $('walkNext').addEventListener('click', () => select(active + 1));
  $('walkPrev').addEventListener('click', () => select(active - 1));
  $('walkZoomIn').addEventListener('click', () => setZoom(target.zoom * 1.25));
  $('walkZoomOut').addEventListener('click', () => setZoom(target.zoom / 1.25));
  $('walkReset').addEventListener('click', resetView);

  viewport.addEventListener('keydown', e => {
    const key = e.key.toLowerCase();
    const next = ['d', 'w', 'arrowright', 'arrowdown'].includes(key);
    const prev = ['a', 's', 'arrowleft', 'arrowup'].includes(key);
    if (next) { e.preventDefault(); select(active + 1); }
    else if (prev) { e.preventDefault(); select(active - 1); }
    else if (key === '+' || key === '=') { e.preventDefault(); setZoom(target.zoom * 1.25); }
    else if (key === '-' || key === '_') { e.preventDefault(); setZoom(target.zoom / 1.25); }
    else if (key === '0') { e.preventDefault(); resetView(); }
  });

  /* ---- pointer: drag orbit, Shift/right-drag pan, pinch zoom, tap hotspot ---- */
  const pointers = new Map();
  let dragMoved = 0;
  let pinchStart = 0;
  let pinchZoom = 1;
  viewport.addEventListener('pointerdown', e => {
    viewport.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, pan: e.shiftKey || e.button === 2 });
    dragMoved = 0;
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinchStart = Math.hypot(a.x - b.x, a.y - b.y);
      pinchZoom = target.zoom;
    }
  });
  viewport.addEventListener('pointermove', e => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    dragMoved += Math.abs(dx) + Math.abs(dy);
    if (pointers.size === 2 && pinchStart > 0) {
      const [a, b] = [...pointers.values()];
      setZoom(pinchZoom * Math.hypot(a.x - b.x, a.y - b.y) / pinchStart);
      return;
    }
    if (p.pan) {
      target.panX = Math.min(200, Math.max(-200, target.panX + dx));
      target.panY = Math.min(160, Math.max(-160, target.panY + dy));
    } else {
      target.yaw = Math.min(1.1, Math.max(-1.1, target.yaw + dx * 0.008));
      target.pitch = Math.min(1.15, Math.max(0.25, target.pitch + dy * 0.005));
      section.dataset.yaw = target.yaw.toFixed(2);
    }
    if (still) snap();
    requestDraw();
  });
  function endPointer(e) {
    const wasTap = pointers.size === 1 && dragMoved < 6;
    pointers.delete(e.pointerId);
    if (!wasTap) return;
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (canvas.clientWidth / rect.width);
    const y = (e.clientY - rect.top) * (canvas.clientHeight / rect.height);
    const hit = markers.find(m => Math.hypot(m.x - x, m.y - y) < 34);
    if (hit) select(hit.index);
  }
  viewport.addEventListener('pointerup', endPointer);
  viewport.addEventListener('pointercancel', e => pointers.delete(e.pointerId));
  viewport.addEventListener('contextmenu', e => e.preventDefault());
  viewport.addEventListener('wheel', e => {
    e.preventDefault();
    setZoom(target.zoom * Math.exp(-e.deltaY * 0.0015));
  }, { passive: false });

  /* ---- live sync with the calculator ---- */
  function sync() {
    const modeChanged = readState().mode !== state.mode;
    state = readState();
    if (modeChanged) target.focus = [...STATIONS[active][state.mode]];
    renderPanel();
    requestDraw();
  }
  document.addEventListener('circuit:state', sync);
  ['voltage', 'r1', 'r2', 'mode'].forEach(id => $(id).addEventListener('input', sync));
  new MutationObserver(requestDraw).observe(document.documentElement,
    { attributes: true, attributeFilter: ['class'] });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting;
      if (visible) requestDraw();
    }, { threshold: 0.05 }).observe(viewport);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) requestDraw(); });
  window.addEventListener('resize', requestDraw);

  /* ---- procedural pseudo-3D rendering ---- */
  function project(x, y, z, w, h) {
    const scale = Math.min(w / 7.4, h / 4.4) * cam.zoom;
    const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
    const rotate = (px, py) => [px * cy - py * sy, px * sy + py * cy];
    const [rx, ry] = rotate(x, y);
    const [fx, fy] = rotate(cam.focus[0], cam.focus[1]);
    return [
      w / 2 + (rx - fx * 0.42) * scale + cam.panX,
      h / 2 + ((ry - fy * 0.42) * Math.cos(cam.pitch) - z * Math.sin(cam.pitch)) * scale + cam.panY,
      scale,
    ];
  }

  function wirePaths() {
    if (state.mode === 'parallel') {
      return [
        [[-2.6, -0.75], [2.6, -0.75]],
        [[-2.6, 0.75], [2.6, 0.75]],
        [[-2.6, -0.75], [-2.6, 0.75]],
        [[2.6, -0.75], [2.6, 0.75]],
        [[2.6, 0.75], [2.6, 1.35], [-2.6, 1.35], [-2.6, 0.75]],
      ];
    }
    return [[[-2.6, -1.35], [2.6, -1.35], [2.6, 1.35], [-2.6, 1.35], [-2.6, -1.35]]];
  }

  function draw() {
    const dpr = Math.min(window.devicePixelRatio || 1, lowPower ? 1 : 2);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const css = getComputedStyle(document.documentElement);
    const sky = css.getPropertyValue('--bench-sky').trim() || '#cffafe';
    const benchA = css.getPropertyValue('--bench-a').trim() || '#164e63';
    const benchB = css.getPropertyValue('--bench-b').trim() || '#0b3548';
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, sky); bg.addColorStop(0.55, benchA); bg.addColorStop(1, benchB);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const glow = state.valid ? state.glow : 0.05;
    const hot = state.valid && state.state === 'overheating';
    const dead = !state.valid || !state.flowing;

    /* bench plane + grid */
    const corners = [[-3.5, -2], [3.5, -2], [3.5, 2], [-3.5, 2]]
      .map(([x, y]) => project(x, y, 0, w, h));
    ctx.beginPath();
    corners.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath();
    ctx.fillStyle = benchA;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.28)';
    ctx.lineWidth = 1;
    for (let gx = -3.5; gx <= 3.51; gx += 0.5) line(project(gx, -2, 0, w, h), project(gx, 2, 0, w, h));
    for (let gy = -2; gy <= 2.01; gy += 0.5) line(project(-3.5, gy, 0, w, h), project(3.5, gy, 0, w, h));

    /* wires + flowing electrons */
    const paths = wirePaths();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const path of paths) {
      ctx.beginPath();
      path.forEach(([x, y], i) => {
        const [px, py] = project(x, y, 0.08, w, h);
        i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
      });
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = Math.max(5, 7 * cam.zoom);
      ctx.stroke();
      ctx.strokeStyle = dead ? '#64748b' : hot ? '#ef4444' : '#f59e0b';
      ctx.lineWidth = Math.max(3, 4 * cam.zoom);
      ctx.shadowColor = 'rgba(34,211,238,.85)';
      ctx.shadowBlur = dead ? 0 : glow * 14;
      ctx.stroke();
      ctx.shadowBlur = 0;
    }
    if (state.valid && state.flowing) {
      ctx.fillStyle = hot ? '#fecaca' : '#fef9c3';
      for (const path of paths) {
        for (let i = 0; i < 3; i++) {
          const [x, y] = pointOnPath(path, ((state.direction < 0 ? 1 - flowT : flowT) + i / 3) % 1);
          const [px, py] = project(x, y, 0.14, w, h);
          ctx.beginPath();
          ctx.arc(px, py, Math.max(2.5, 3.5 * cam.zoom), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    /* junction nodes on the rails */
    const junctions = state.mode === 'parallel'
      ? [[-2.6, -0.75], [2.6, -0.75], [-2.6, 0.75], [2.6, 0.75]]
      : [[-2.6, -1.35], [2.6, -1.35], [2.6, 1.35], [-2.6, 1.35]];
    for (const [x, y] of junctions) {
      const [px, py] = project(x, y, 0.12, w, h);
      ctx.beginPath(); ctx.arc(px, py, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#fef9c3'; ctx.fill();
      ctx.strokeStyle = '#92400e'; ctx.lineWidth = 2; ctx.stroke();
    }

    /* components, far to near */
    const parts = STATIONS
      .map((s, i) => ({ s, i, pos: s[state.mode] }))
      .sort((a, b) => project(a.pos[0], a.pos[1], 0, w, h)[1] -
        project(b.pos[0], b.pos[1], 0, w, h)[1]);
    for (const { s, pos } of parts) drawPart(s.id, pos[0], pos[1], w, h, glow);

    /* hotspot markers + labels */
    markers = STATIONS.map((s, i) => {
      const [x, y] = s[state.mode];
      const [px, py] = project(x, y, 1.28, w, h);
      return { index: i, x: px, y: py, name: s.name };
    });
    for (const m of markers) {
      if (m.x < 18 || m.x > w - 18 || m.y < 42 || m.y > h - 18) continue;
      const isActive = m.index === active;
      ctx.beginPath();
      ctx.arc(m.x, m.y, isActive ? 17 : 14, 0, Math.PI * 2);
      ctx.fillStyle = isActive ? '#facc15' : '#083344';
      ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = isActive ? '#083344' : '#ffffff';
      ctx.font = '800 13px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(m.index + 1), m.x, m.y + 0.5);
      /* name pill, clamped inside the canvas */
      ctx.font = '700 12px system-ui, sans-serif';
      const tw = ctx.measureText(m.name).width + 16;
      const lx = Math.min(Math.max(m.x, tw / 2 + 4), w - tw / 2 - 4);
      const ly = Math.min(Math.max(14, m.y - 30), h - 14);
      ctx.beginPath();
      ctx.roundRect(lx - tw / 2, ly - 11, tw, 22, 11);
      ctx.fillStyle = isActive ? '#facc15' : 'rgba(8,51,68,.92)';
      ctx.fill();
      ctx.fillStyle = isActive ? '#083344' : '#ffffff';
      ctx.fillText(m.name, lx, ly + 0.5);
    }
  }

  function line(a, b) {
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
  }

  function pointOnPath(path, t) {
    const lengths = [];
    let total = 0;
    for (let i = 1; i < path.length; i++) {
      const len = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
      lengths.push(len); total += len;
    }
    let d = t * total;
    for (let i = 0; i < lengths.length; i++) {
      if (d <= lengths[i]) {
        const f = lengths[i] ? d / lengths[i] : 0;
        return [path[i][0] + (path[i + 1][0] - path[i][0]) * f,
          path[i][1] + (path[i + 1][1] - path[i][1]) * f];
      }
      d -= lengths[i];
    }
    return path[path.length - 1];
  }

  function box(x, y, w, h, bw, bd, bh, top, side, label) {
    const c = [[x - bw / 2, y - bd / 2], [x + bw / 2, y - bd / 2],
      [x + bw / 2, y + bd / 2], [x - bw / 2, y + bd / 2]];
    const base = c.map(([px, py]) => project(px, py, 0.08, w, h));
    const lid = c.map(([px, py]) => project(px, py, bh, w, h));
    /* shadow */
    ctx.beginPath();
    base.forEach(([px, py], i) => i ? ctx.lineTo(px + 8, py + 10) : ctx.moveTo(px + 8, py + 10));
    ctx.closePath(); ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fill();
    /* front + right faces, then lid */
    for (const [a, b] of [[3, 2], [2, 1]]) {
      ctx.beginPath();
      ctx.moveTo(...base[a]); ctx.lineTo(...base[b]);
      ctx.lineTo(...lid[b]); ctx.lineTo(...lid[a]);
      ctx.closePath(); ctx.fillStyle = side; ctx.fill();
    }
    ctx.beginPath();
    lid.forEach(([px, py], i) => i ? ctx.lineTo(px, py) : ctx.moveTo(px, py));
    ctx.closePath(); ctx.fillStyle = top; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.5; ctx.stroke();
    if (label) {
      const [cx, cy] = project(x, y, bh, w, h);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 ' + Math.max(12, 15 * cam.zoom) + 'px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(label, cx, cy);
    }
  }

  function drawPart(id, x, y, w, h, glow) {
    if (id === 'battery') {
      box(x, y, w, h, 0.85, 0.7, 0.72, '#0e7490', '#083344', state.valid ? fmt(state.voltage, 'V') : 'V');
    } else if (id === 'r1') {
      box(x, y, w, h, 1.05, 0.5, 0.34, state.valid && state.state === 'overheating' ? '#dc2626' : '#c2410c', '#7c2d12', 'R1');
    } else if (id === 'r2') {
      box(x, y, w, h, 1.05, 0.5, 0.34, state.valid && state.state === 'overheating' ? '#dc2626' : '#15803d', '#14532d', 'R2');
    } else if (id === 'switch') {
      box(x, y, w, h, 0.9, 0.5, 0.2, '#334155', '#1e293b', '');
      const a = project(x - 0.32, y, 0.28, w, h);
      const lift = state.valid && !state.flowing ? 0.55 : state.mode === 'parallel' ? 0.12 : 0.42;
      const b = project(x + 0.34, y, 0.28 + lift, w, h);
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
      ctx.strokeStyle = '#facc15'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.stroke();
      ctx.beginPath(); ctx.arc(b[0], b[1], 7, 0, Math.PI * 2);
      ctx.fillStyle = '#facc15'; ctx.fill();
    } else if (id === 'bulb') {
      const [bx, by, scale] = project(x, y, 0.62, w, h);
      const [sx, sy] = project(x, y, 0.08, w, h);
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(bx, by + scale * 0.3);
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 7; ctx.stroke();
      const r = Math.max(18, scale * 0.36);
      const grad = ctx.createRadialGradient(bx - r * 0.35, by - r * 0.35, r * 0.1, bx, by, r);
      const bulbState = state.valid ? state.state : 'invalid';
      const deadBulb = ['off', 'open', 'burst', 'short', 'invalid'].includes(bulbState);
      grad.addColorStop(0, deadBulb ? '#e2e8f0' : '#fffef2');
      grad.addColorStop(0.55, deadBulb ? '#94a3b8'
        : bulbState === 'overheating' ? '#fdba74' : '#fde68a');
      grad.addColorStop(1, deadBulb ? '#475569'
        : bulbState === 'overheating' ? '#ea580c' : '#f59e0b');
      ctx.beginPath(); ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.shadowColor = 'rgba(250,204,21,.9)';
      ctx.shadowBlur = deadBulb ? 0 : glow * 46;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#92400e'; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath();
      ctx.arc(bx, by + r * 0.12, r * 0.34, Math.PI * 0.15, Math.PI * 0.85);
      ctx.strokeStyle = '#b45309'; ctx.lineWidth = 2.5; ctx.stroke();
      if (state.valid && state.smoke) {
        ctx.fillStyle = 'rgba(100,116,139,.75)';
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.arc(bx - r * 0.3 + i * r * 0.35, by - r * (1.25 + i * 0.38),
            r * (0.3 + i * 0.12), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (state.valid && state.fuseBlown) {
        ctx.strokeStyle = '#1f2937'; ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(bx - r * 0.4, by - r * 0.6);
        ctx.lineTo(bx + r * 0.1, by); ctx.lineTo(bx - r * 0.25, by + r * 0.6);
        ctx.moveTo(bx + r * 0.45, by - r * 0.5);
        ctx.lineTo(bx, by + r * 0.1); ctx.lineTo(bx + r * 0.4, by + r * 0.55);
        ctx.stroke();
        ctx.strokeStyle = '#facc15'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
        for (const [dx, dy] of [[0, -1.7], [-1.3, -1.1], [1.3, -1.1], [-1.7, 0], [1.7, 0]]) {
          ctx.beginPath();
          ctx.moveTo(bx + dx * r * 0.75, by + dy * r * 0.75);
          ctx.lineTo(bx + dx * r * 1.15, by + dy * r * 1.15);
          ctx.stroke();
        }
      }
    } else if (id === 'rails') {
      const [px, py] = project(x, y, 0.3, w, h);
      ctx.beginPath(); ctx.arc(px, py, 11, 0, Math.PI * 2);
      ctx.fillStyle = '#22d3ee'; ctx.fill();
      ctx.strokeStyle = '#083344'; ctx.lineWidth = 3; ctx.stroke();
    }
  }

  /* Animation only while visible, tab shown, motion allowed. Camera
     eases towards its target; electron flow speed follows current. */
  function frame(now) {
    rafId = 0;
    const dt = Math.min(50, now - lastFrame || 16);
    lastFrame = now;
    let moving = false;
    for (const k of ['yaw', 'pitch', 'zoom', 'panX', 'panY']) {
      const diff = target[k] - cam[k];
      if (Math.abs(diff) > 0.001) { cam[k] += diff * 0.14; moving = true; }
      else cam[k] = target[k];
    }
    for (let i = 0; i < 2; i++) {
      const diff = target.focus[i] - cam.focus[i];
      if (Math.abs(diff) > 0.005) { cam.focus[i] += diff * 0.14; moving = true; }
      else cam.focus[i] = target.focus[i];
    }
    if (state.valid && state.flowing && !still) {
      const speed = 0.05 + Math.min(0.35, Math.log10(Math.abs(state.current) * 1000 + 1) * 0.12);
      flowT = (flowT + speed * dt / 1000) % 1;
    }
    draw();
    if (!still && visible && !document.hidden && (moving || (state.valid && state.flowing))) {
      rafId = requestAnimationFrame(frame);
    }
  }
  function requestDraw() {
    if (still) { draw(); return; }
    if (!rafId) rafId = requestAnimationFrame(frame);
  }

  section.dataset.zoom = '1.00';
  section.dataset.yaw = HOME.yaw.toFixed(2);
  renderPanel();
  requestDraw();
}
