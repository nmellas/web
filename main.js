/*
  Un solo campo de partículas, fijo detrás de la página.
  Al hacer scroll se reorganiza en siete figuras:
    0  el nombre         "Nicolás Mella." en 3D: gira siguiendo el mouse
    1  sobre mí          oferta y demanda: dos curvas que se cruzan
    2  investigación     barras de países OCDE con Chile destacado (ilustrativo, sin datos)
    3  Dato País         el mapa de Chile y, a su izquierda, series de tiempo (ilustrativas, sin datos)
    4  SUE               el logo de la SUE en rojo, con sus letras caladas; un clic lo hace estallar
    5  charlas           un marco fino en el borde de la pantalla, para dejar ver las fotos
    6  contacto          "hola."
  Las primeras K partículas son el punto amarillo: el punto final del nombre,
  el equilibrio del mercado, la barra de Chile, Santiago en el mapa,
  el punto final de "SUE." y el de "hola." Es el mismo grupo de partículas viajando por toda la página.
*/
(() => {
  const canvas = document.getElementById('field');
  const ctx = canvas.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement;

  const PALETTE = [
    { bg: '#1530D9', fg: '#FFFFFF', ac: '#FFD43B', ink: '#FFFFFF' },
    { bg: '#EEF0F5', fg: '#1530D9', ac: '#F2B705', ink: '#0E1757' },
    { bg: '#0E1757', fg: '#EEF0F5', ac: '#FFD43B', ink: '#EEF0F5' },
    { bg: '#1530D9', fg: '#FFFFFF', ac: '#FFD43B', ink: '#FFFFFF' },
    { bg: '#EEF0F5', fg: '#BE0F22', ac: '#F2B705', ink: '#0E1757' },
    { bg: '#0E1757', fg: '#EEF0F5', ac: '#FFD43B', ink: '#EEF0F5' },
    { bg: '#1530D9', fg: '#FFFFFF', ac: '#FFD43B', ink: '#FFFFFF' },
  ];
  const SUE_STEP = 4;
  const sueImg = new Image();
  sueImg.src = 'img/sue-mark.png';
  let sueRect = null;
  const FONT = '"Bricolage Grotesque", system-ui, sans-serif';
  const NORMAL = '#0000ff';
  const ACCENT = '#ff0000';

  let W = 0, H = 0, DPR = 1, N = 0, K = 0, mobile = false;
  let px, py, vx, vy, delay, phase;
  let shapes = [];
  let depth, zOut, pivot = [0, 0];
  // puntos extra: solo rellenan el nombre; al bajar siguen a los demás y se desvanecen
  let XN = 0, EX, EXS, ex, ey, evx, evy, eDepth, ePhase, eZ, exHidden = false;
  // en celular la figura va pegada a su sección: sube con el texto en vez de quedar fija detrás
  const panels = Array.from(document.querySelectorAll('.panel'));
  let scrollOff = 0, canvasTop = 0, prevCo = 0, canvasMode = 'fixed', canvasDocTop = 0;
  function placeCanvas() {
    const m = state.morph, r = Math.round(m);
    if (mobile && Math.abs(m - r) < 1e-4 && !FIXED_SHAPES.has(r) && panels[r]) {
      const top = panels[r].getBoundingClientRect().top;
      if (top < 0) {
        const docTop = Math.round(top + window.scrollY);
        if (canvasMode !== 'abs' || canvasDocTop !== docTop) {
          Object.assign(canvas.style, { position: 'absolute', top: docTop + 'px', bottom: 'auto', height: H + 'px' });
          canvasMode = 'abs'; canvasDocTop = docTop;
        }
        return canvasDocTop - window.scrollY;
      }
    }
    if (canvasMode !== 'fixed') {
      Object.assign(canvas.style, { position: '', top: '', bottom: '', height: '' });
      canvasMode = 'fixed';
    }
    return 0;
  }
  const FIXED_SHAPES = new Set([5]); // el marco de "Charlas" sí queda fijo al borde de la pantalla
  function sectionOffset() {
    if (!mobile) return 0;
    const m = clamp(state.morph, 0, panels.length - 1);
    const i = Math.min(Math.floor(m), panels.length - 2), f = smooth(m - i);
    const off = k => (FIXED_SHAPES.has(k) || !panels[k]) ? 0 : Math.min(0, panels[k].getBoundingClientRect().top);
    return off(i) * (1 - f) + off(i + 1) * f;
  }
  const rot = { x: 0, y: 0 };
  const state = { morph: 0 };
  const mouse = { x: -1e4, y: -1e4 };

  // ---------- utilidades ----------
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smooth = t => t * t * (3 - 2 * t);
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => {
    const A = hex(a), B = hex(b);
    return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
  };
  const padPx = () => clamp(W * 0.05, 20, 80);

  // Zona donde se dibujan las figuras 1 a 4
  function region() {
    if (mobile) return { x: W * 0.08, y: H * 0.11, w: W * 0.84, h: H * 0.34 };
    return { x: W * 0.53, y: H * 0.17, w: W * 0.41, h: H * 0.68 };
  }

  // ---------- figuras ----------
  function drawName(c) {
    const p = padPx();
    const fs = mobile ? Math.min(W * 0.215, H * 0.16) : Math.min(W * 0.165, H * 0.29);
    const top = mobile ? H * 0.15 : H * 0.13;
    c.font = `800 ${fs}px ${FONT}`;
    c.textBaseline = 'top';
    c.fillStyle = NORMAL;
    c.fillText('Nicolás', p - fs * 0.04, top);
    const y2 = top + fs * 0.9;
    c.fillText('Mella', p - fs * 0.04, y2);
    const w = c.measureText('Mella').width;
    c.fillStyle = ACCENT;
    c.fillText('.', p - fs * 0.04 + w + fs * 0.02, y2);
  }

  function quad(p0, c1, p2, t) {
    const u = 1 - t;
    return [u * u * p0[0] + 2 * u * t * c1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * c1[1] + t * t * p2[1]];
  }

  function drawMarket(c) {
    const { x, y, w, h } = region();
    const lw = Math.max(4, w * 0.012);
    c.strokeStyle = NORMAL;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.lineWidth = lw;
    // ejes
    c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + h); c.lineTo(x + w, y + h); c.stroke();
    // demanda y oferta
    const D = [[x + 0.1 * w, y + 0.06 * h], [x + 0.3 * w, y + 0.78 * h], [x + 0.96 * w, y + 0.84 * h]];
    const S = [[x + 0.1 * w, y + 0.9 * h], [x + 0.72 * w, y + 0.82 * h], [x + 0.93 * w, y + 0.06 * h]];
    for (const [a, b, d] of [D, S]) {
      c.beginPath(); c.moveTo(...a); c.quadraticCurveTo(...b, ...d); c.stroke();
    }
    // equilibrio
    let best = Infinity, E = [0, 0];
    for (let i = 0; i <= 160; i++) {
      const a = quad(...D, i / 160);
      for (let j = 0; j <= 160; j++) {
        const b = quad(...S, j / 160);
        const d = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
        if (d < best) { best = d; E = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }
      }
    }
    c.lineWidth = lw * 0.55;
    c.setLineDash([lw * 1.6, lw * 1.8]);
    c.beginPath(); c.moveTo(x, E[1]); c.lineTo(E[0], E[1]); c.lineTo(E[0], y + h); c.stroke();
    c.setLineDash([]);
    c.fillStyle = ACCENT;
    c.beginPath(); c.arc(E[0], E[1], Math.max(11, w * 0.034), 0, Math.PI * 2); c.fill();
  }

  // Barras de países de la OCDE; Chile en amarillo y el promedio punteado.
  // Es una ilustración: las alturas no son datos.
  function drawBars(c) {
    const { x, y, w, h } = region();
    const heights = [0.34, 0.42, 0.5, 0.57, 0.63, 0.7, 0.78, 0.86, 0.95];
    const chile = 1;
    const n = heights.length, gap = w * 0.028;
    const bw = (w - gap * (n - 1)) / n;
    const base = y + h;
    const lw = Math.max(4, w * 0.012);
    heights.forEach((v, i) => {
      const bh = h * v * 0.92;
      const bx = x + i * (bw + gap);
      if (i === chile) {
        c.fillStyle = ACCENT;
        c.fillRect(bx, base - bh, bw, bh);
      } else {
        c.strokeStyle = NORMAL; c.lineWidth = lw * 0.7;
        c.strokeRect(bx + lw * 0.35, base - bh + lw * 0.35, bw - lw * 0.7, bh - lw * 0.7);
      }
    });
    c.strokeStyle = NORMAL; c.lineWidth = lw;
    c.beginPath(); c.moveTo(x - w * 0.02, base + lw); c.lineTo(x + w * 1.02, base + lw); c.stroke();
    const avg = base - h * 0.64 * 0.92;
    c.lineWidth = lw * 0.55; c.setLineDash([lw * 1.6, lw * 1.8]);
    c.beginPath(); c.moveTo(x - w * 0.02, avg); c.lineTo(x + w * 1.02, avg); c.stroke();
    c.setLineDash([]);
  }

  // Contorno simplificado de Chile continental, en [longitud, latitud]: frontera este de norte a sur y costa de sur a norte
  const CHILE = [
    [-70.3, -18.3], [-69.5, -17.5], [-69.0, -18.9], [-68.4, -19.8], [-68.6, -21.3], [-67.9, -22.6], [-67.2, -23.2],
    [-67.4, -24.4], [-68.5, -25.4], [-68.6, -27.0], [-69.4, -28.4], [-69.9, -30.2], [-70.4, -31.9], [-70.0, -33.3],
    [-70.3, -34.6], [-70.6, -36.2], [-71.1, -37.8], [-71.4, -39.6], [-71.8, -41.4], [-71.7, -43.2], [-71.6, -44.6],
    [-71.8, -46.0], [-72.4, -47.6], [-73.2, -49.2], [-72.6, -50.6], [-71.9, -51.8], [-69.5, -52.2], [-68.6, -52.6],
    [-68.6, -54.9], [-67.3, -55.3], [-68.9, -55.9], [-70.6, -55.4], [-72.6, -54.4], [-74.4, -52.6], [-75.4, -50.4],
    [-75.6, -48.2], [-74.8, -46.6], [-74.4, -45.2], [-73.6, -43.4], [-73.9, -41.8], [-73.7, -40.2], [-73.5, -38.3],
    [-73.1, -37.0], [-72.6, -35.6], [-71.9, -34.0], [-71.6, -32.6], [-71.5, -30.6], [-71.4, -28.6], [-70.9, -27.0],
    [-70.6, -25.4], [-70.5, -23.6], [-70.2, -22.0], [-70.2, -20.2],
  ];
  const SANTIAGO = [-70.65, -33.45];

  // Dato País: el mapa de Chile a la derecha, con Santiago en amarillo, y a su izquierda una grilla de series de tiempo.
  // Es una ilustración: las curvas no son datos.
  function drawSeries(c) {
    const { x, y, w, h } = region();
    const lw = Math.max(3, w * 0.009);
    c.lineCap = 'round'; c.lineJoin = 'round';

    // mapa: proyección simple, con la longitud achicada por el coseno de la latitud media
    const kx = Math.cos(37 * Math.PI / 180);
    const lon0 = -76, lon1 = -66.8, lat0 = -17.3, lat1 = -56.1;
    const mh = h, scale = mh / (lat0 - lat1), mw = (lon1 - lon0) * kx * scale;
    const mx = x + w - mw;
    const P = ([lo, la]) => [mx + (lo - lon0) * kx * scale, y + (lat0 - la) * scale];
    c.beginPath(); CHILE.forEach((p, i) => i ? c.lineTo(...P(p)) : c.moveTo(...P(p))); c.closePath();
    // relleno a media densidad (los puntos se toman cada 2 px): así el mapa no se lleva todas las partículas
    const tile = document.createElement('canvas'); tile.width = tile.height = 4;
    const tc = tile.getContext('2d'); tc.fillStyle = NORMAL; tc.fillRect(0, 0, 1, 1); tc.fillRect(2, 2, 1, 1);
    c.fillStyle = c.createPattern(tile, 'repeat'); c.fill();
    c.strokeStyle = NORMAL; c.lineWidth = lw * 0.8; c.stroke();
    const [sx, sy] = P(SANTIAGO);
    c.fillStyle = ACCENT;
    c.beginPath(); c.arc(sx, sy, Math.max(6, mw * 0.11), 0, Math.PI * 2); c.fill();

    // series: 2 columnas por 3 filas, a la izquierda del mapa
    const gw = w - mw - w * 0.1;
    const cols = 2, rows = 3, gx = gw * 0.12, gy = h * 0.11;
    const cw = (gw - gx * (cols - 1)) / cols, ch = (h * 0.9 - gy * (rows - 1)) / rows;
    const series = [
      [0.2, 0.35, 0.3, 0.5, 0.45, 0.62, 0.7, 0.66, 0.85],
      [0.8, 0.7, 0.74, 0.55, 0.5, 0.42, 0.35, 0.38, 0.25],
      [0.4, 0.55, 0.35, 0.6, 0.4, 0.65, 0.45, 0.7, 0.55],
      [0.3, 0.32, 0.4, 0.38, 0.5, 0.58, 0.55, 0.7, 0.78],
      [0.7, 0.75, 0.6, 0.62, 0.45, 0.5, 0.38, 0.3, 0.34],
      [0.15, 0.2, 0.3, 0.28, 0.42, 0.5, 0.62, 0.75, 0.82],
    ];
    c.strokeStyle = NORMAL;
    series.forEach((s, k) => {
      const ox = x + (k % cols) * (cw + gx), oy = y + h * 0.05 + Math.floor(k / cols) * (ch + gy);
      c.lineWidth = lw * 0.5;
      c.beginPath(); c.moveTo(ox, oy + ch); c.lineTo(ox + cw, oy + ch); c.stroke();
      c.lineWidth = lw;
      c.beginPath(); s.forEach((v, i) => { const a = ox + (i / (s.length - 1)) * cw, b = oy + ch * (1 - v); i ? c.lineTo(a, b) : c.moveTo(a, b); }); c.stroke();
    });
  }

  // El logo de la SUE: el recuadro rojo con las letras caladas, y el punto amarillo como punto final
  function drawSue(c) {
    const { x, y, w, h } = region();
    const ratio = (sueImg.naturalWidth || 715) / (sueImg.naturalHeight || 481);
    const iw = Math.min(w * 0.86, h * 0.9 * ratio), ih = iw / ratio;
    const ix = x, iy = y + (h - ih) / 2;
    if (sueImg.complete && sueImg.naturalWidth) {
      c.drawImage(sueImg, ix, iy, iw, ih);
      c.globalCompositeOperation = 'source-in';
      c.fillStyle = NORMAL;
      c.fillRect(ix, iy, iw, ih);
      c.globalCompositeOperation = 'source-over';
    } else {
      c.fillStyle = NORMAL;
      c.fillRect(ix, iy, iw, ih);
    }
    const r = ih * 0.075;
    c.fillStyle = ACCENT;
    c.beginPath(); c.arc(ix + iw + r * 1.9, iy + ih - r, r, 0, Math.PI * 2); c.fill();
    sueRect = { x: ix, y: iy, w: iw + r * 3, h: ih };
  }

  // Al hacer clic en el logo, las partículas estallan desde el punto y vuelven a armarlo
  let burstAt = -1e9;
  function burst(cx, cy) {
    cy -= canvasTop;
    burstAt = performance.now();
    for (let i = 0; i < N; i++) {
      const dx = px[i] - cx, dy = py[i] - cy;
      const d = Math.hypot(dx, dy) || 1;
      const f = (6 + Math.random() * 12) * Math.max(0.2, 1 - d / (W * 0.5));
      const a = Math.atan2(dy, dx) + (Math.random() - 0.5) * 0.6;
      vx[i] += Math.cos(a) * f;
      vy[i] += Math.sin(a) * f;
    }
    for (let e = 0; e < XN; e++) {
      const dx = ex[e] - cx, dy = ey[e] - cy, d = Math.hypot(dx, dy) || 1;
      const f = (6 + Math.random() * 12) * Math.max(0.2, 1 - d / (W * 0.5));
      const a = Math.atan2(dy, dx) + (Math.random() - 0.5) * 0.6;
      evx[e] += Math.cos(a) * f; evy[e] += Math.sin(a) * f;
    }
  }
  const onSue = (x, y) => sueRect && Math.abs(state.morph - SUE_STEP) < 0.12 &&
    x >= sueRect.x && x <= sueRect.x + sueRect.w && y >= sueRect.y + scrollOff && y <= sueRect.y + sueRect.h + scrollOff;

  // Un marco fino pegado al borde de la pantalla; el punto amarillo en la esquina inferior derecha
  function drawFrame(c) {
    const m = mobile ? 8 : 14, lw = mobile ? 3 : 4;
    c.strokeStyle = NORMAL; c.lineWidth = lw;
    c.strokeRect(m, m, W - m * 2, H - m * 2);
    c.fillStyle = ACCENT;
    c.beginPath(); c.arc(W - m, H - m, mobile ? 9 : 13, 0, Math.PI * 2); c.fill();
  }

  function drawHola(c) {
    const { x, y, w, h } = region();
    c.font = `800 100px ${FONT}`;
    const unit = c.measureText('hola.').width / 100;
    const fs = Math.min(w / unit, h * 0.9);
    c.font = `800 ${fs}px ${FONT}`;
    c.textBaseline = 'middle';
    c.fillStyle = NORMAL;
    c.fillText('hola', x, y + h / 2);
    const tw = c.measureText('hola').width;
    c.fillStyle = ACCENT;
    c.fillText('.', x + tw + fs * 0.02, y + h / 2);
  }

  // Dibuja una figura fuera de pantalla y reparte N puntos sobre ella
  function sample(draw, count = N, k = K) {
    const oc = document.createElement('canvas');
    oc.width = W; oc.height = H;
    const c = oc.getContext('2d', { willReadFrequently: true });
    draw(c);
    const data = c.getImageData(0, 0, W, H).data;
    const normal = [], accent = [];
    const step = mobile ? 2 : 2;
    for (let yy = 0; yy < H; yy += step) {
      for (let xx = 0; xx < W; xx += step) {
        const i = (yy * W + xx) * 4;
        if (data[i + 3] < 128) continue;
        (data[i] > data[i + 2] ? accent : normal).push(xx, yy);
      }
    }
    const out = new Float32Array(count * 2);
    const pick = (arr, j) => {
      const src = arr.length ? arr : normal;
      const k = (Math.random() * (src.length / 2)) | 0;
      out[j * 2] = src[k * 2] + (Math.random() - 0.5) * step;
      out[j * 2 + 1] = src[k * 2 + 1] + (Math.random() - 0.5) * step;
    };
    for (let j = 0; j < count; j++) pick(j < k ? accent : normal, j);
    return out;
  }

  function build() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    mobile = W < 760;
    canvas.width = W * DPR; canvas.height = H * DPR;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

    const n = mobile ? 1900 : 4200;
    if (n !== N) {
      const old = N;
      const grow = (a, f) => { const b = new Float32Array(n); b.set(a ? a.subarray(0, Math.min(old, n)) : []); for (let i = old; i < n; i++) b[i] = f(); return b; };
      px = grow(px, () => Math.random() * W);
      py = grow(py, () => Math.random() * H);
      vx = grow(vx, () => 0); vy = grow(vy, () => 0);
      delay = grow(delay, Math.random);
      phase = grow(phase, () => Math.random() * Math.PI * 2);
      N = n; K = Math.round(N * 0.055);
      // profundidad para el nombre en 3D: una cara delantera, una trasera y relleno entre ambas
      depth = new Float32Array(N); zOut = new Float32Array(N);
      for (let i = 0; i < N; i++) { const r = Math.random(); depth[i] = r < 0.55 ? -1 : r < 0.8 ? 1 : Math.random() * 2 - 1; }
    }
    shapes = [drawName, drawMarket, drawBars, drawSeries, drawSue, drawFrame, drawHola].map(f => sample(f));
    const xn = mobile ? 1700 : 5200;
    if (xn !== XN) {
      XN = xn;
      ex = new Float32Array(XN); ey = new Float32Array(XN); evx = new Float32Array(XN); evy = new Float32Array(XN);
      eDepth = new Float32Array(XN); ePhase = new Float32Array(XN); eZ = new Float32Array(XN);
      for (let i = 0; i < XN; i++) {
        ex[i] = Math.random() * W; ey[i] = Math.random() * H; ePhase[i] = Math.random() * Math.PI * 2;
        const r = Math.random(); eDepth[i] = r < 0.7 ? -1 : r < 0.9 ? 1 : Math.random() * 2 - 1;
      }
    }
    EX = sample(drawName, XN, 0);
    EXS = sample(drawSue, XN, 0); // y también el logo de la SUE
    // centro del nombre: el pivote del giro 3D
    let sx = 0, sy = 0; for (let i = 0; i < N; i++) { sx += shapes[0][i * 2]; sy += shapes[0][i * 2 + 1]; }
    pivot = [sx / N, sy / N];
    if (reduce) { const s = target(); for (let i = 0; i < N; i++) { px[i] = s.x(i); py[i] = s.y(i); } }
  }

  // ---------- animación ----------
  function target() {
    const m = clamp(state.morph, 0, shapes.length - 1);
    const i = Math.min(Math.floor(m), shapes.length - 2);
    const f = m - i;
    const A = shapes[i], B = shapes[i + 1];
    const fp = j => reduce ? (f < 0.5 ? 0 : 1) : smooth(clamp(f * 1.6 - delay[j] * 0.6, 0, 1));
    return {
      x: j => A[j * 2] + (B[j * 2] - A[j * 2]) * fp(j),
      y: j => A[j * 2 + 1] + (B[j * 2 + 1] - A[j * 2 + 1]) * fp(j),
    };
  }

  function colors() {
    const m = clamp(state.morph, 0, PALETTE.length - 1);
    const i = Math.min(Math.floor(m), PALETTE.length - 2);
    const f = smooth(m - i);
    const a = PALETTE[i], b = PALETTE[i + 1];
    return { bg: mix(a.bg, b.bg, f), fg: mix(a.fg, b.fg, f), ac: mix(a.ac, b.ac, f), ink: mix(a.ink, b.ink, f) };
  }

  let lastBg = '';
  function frame(t) {
    const col = colors();
    if (col.bg !== lastBg) {
      root.style.setProperty('--bg', col.bg);
      root.style.setProperty('--ink', col.ink);
      lastBg = col.bg;
    }
    const tg = target();
    const R = mobile ? 70 : 110, R2 = R * R;
    const tt = t * 0.0012;
    // tras un clic en el logo: menos resorte y menos freno por un momento, así vuelan y luego vuelven
    const since = (t - burstAt) / 1000;
    const loose = since < 0 ? 0 : Math.max(0, 1 - since / 0.9);
    const spring = 0.05 - 0.042 * loose, damp = 0.83 + 0.12 * loose;

    // nombre en 3D: gira siguiendo el mouse; sin mouse, se mece solo
    const w3 = (reduce || mobile) ? 0 : clamp(1 - state.morph * 1.6, 0, 1); // 3D solo en computador
    if (w3 > 0) {
      const has = mouse.x > -1000;
      const ty_ = has ? (mouse.x / W - 0.5) * (mobile ? 0.5 : 0.75) : Math.sin(t * 0.00045) * 0.32;
      const tx_ = has ? -(mouse.y / H - 0.5) * 0.45 : Math.sin(t * 0.0003 + 1) * 0.12;
      rot.y += (ty_ - rot.y) * 0.06; rot.x += (tx_ - rot.x) * 0.06;
    }
    const cy3 = Math.cos(rot.y), sy3 = Math.sin(rot.y), cx3 = Math.cos(rot.x), sx3 = Math.sin(rot.x);
    // off: dónde debe verse la figura respecto de la pantalla; canvasTop: dónde está el lienzo.
    // Cuando la figura va pegada a su sección, el lienzo mismo se ancla a la página y lo mueve
    // el scroll nativo del navegador (suave), en vez de redibujar los puntos en cada cuadro.
    const off = sectionOffset(); scrollOff = off;
    canvasTop = placeCanvas();
    const co = off - canvasTop, dCo = co - prevCo; prevCo = co;
    if (dCo) { for (let i = 0; i < N; i++) py[i] += dCo; for (let e = 0; e < XN; e++) ey[e] += dCo; }
    const my = mouse.y - canvasTop;
    const Dz = mobile ? 24 : 46, F = 1100;

    for (let i = 0; i < N; i++) {
      let tx = tg.x(i), ty = tg.y(i) + co;
      if (w3 > 0) {
        const dx0 = tx - pivot[0], dy0 = ty - pivot[1], dz0 = depth[i] * Dz;
        const x1 = dx0 * cy3 + dz0 * sy3, z1 = -dx0 * sy3 + dz0 * cy3;
        const y2 = dy0 * cx3 - z1 * sx3, z2 = dy0 * sx3 + z1 * cx3;
        const k = (F + dz0) / (F + z2); // en reposo k = 1: el nombre se lee perfecto
        tx += (pivot[0] + x1 * k - tx) * w3; ty += (pivot[1] + y2 * k - ty) * w3;
        zOut[i] = z2 * w3;
      } else zOut[i] = 0;
      if (reduce) { px[i] = tx; py[i] = ty; continue; }
      tx += Math.sin(tt + phase[i]) * 0.9;
      ty += Math.cos(tt * 0.9 + phase[i]) * 0.9;
      vx[i] += (tx - px[i]) * spring;
      vy[i] += (ty - py[i]) * spring;
      const dx = px[i] - mouse.x, dy = py[i] - my, d2 = dx * dx + dy * dy;
      if (d2 < R2 && d2 > 0.01) {
        const d = Math.sqrt(d2), force = (1 - d / R) * 7;
        vx[i] += dx / d * force; vy[i] += dy / d * force;
      }
      vx[i] *= damp; vy[i] *= damp;
      px[i] += vx[i]; py[i] += vy[i];
    }

    // puntos extra: rellenan el nombre y el logo de la SUE; entre medio se van con la corriente y se desvanecen
    const eName = reduce ? (state.morph < 0.5 ? 1 : 0) : 1 - smooth(clamp(state.morph * 1.4, 0, 1));
    const dSue = Math.abs(state.morph - SUE_STEP);
    const eSue = reduce ? (dSue < 0.5 ? 1 : 0) : 1 - smooth(clamp(dSue * 1.4, 0, 1));
    const onSueShape = eSue > eName;
    const ea = Math.max(eName, eSue), EXT = onSueShape ? EXS : EX;
    if (ea > 0.002) {
      if (exHidden) { for (let e = 0; e < XN; e++) { const j = e % N; ex[e] = px[j]; ey[e] = py[j]; evx[e] = evy[e] = 0; } exHidden = false; }
      const fm = 1 - ea;
      for (let e = 0; e < XN; e++) {
        let tx = EXT[e * 2], ty = EXT[e * 2 + 1] + co;
        if (w3 > 0 && !onSueShape) {
          const dx0 = tx - pivot[0], dy0 = ty - pivot[1], dz0 = eDepth[e] * Dz;
          const x1 = dx0 * cy3 + dz0 * sy3, z1 = -dx0 * sy3 + dz0 * cy3;
          const y2 = dy0 * cx3 - z1 * sx3, z2 = dy0 * sx3 + z1 * cx3;
          const k = (F + dz0) / (F + z2);
          tx += (pivot[0] + x1 * k - tx) * w3; ty += (pivot[1] + y2 * k - ty) * w3;
          eZ[e] = z2 * w3;
        } else eZ[e] = 0;
        const j = e % N;
        tx += (px[j] - tx) * fm; ty += (py[j] - ty) * fm;
        if (reduce) { ex[e] = tx; ey[e] = ty; continue; }
        tx += Math.sin(tt + ePhase[e]) * 0.9; ty += Math.cos(tt * 0.9 + ePhase[e]) * 0.9;
        evx[e] += (tx - ex[e]) * spring; evy[e] += (ty - ey[e]) * spring;
        const dx = ex[e] - mouse.x, dy = ey[e] - my, d2 = dx * dx + dy * dy;
        if (d2 < R2 && d2 > 0.01) { const d = Math.sqrt(d2), force = (1 - d / R) * 7; evx[e] += dx / d * force; evy[e] += dy / d * force; }
        evx[e] *= damp; evy[e] *= damp; ex[e] += evx[e]; ey[e] += evy[e];
      }
    } else exHidden = true;

    ctx.clearRect(0, 0, W, H);
    // en el logo de la SUE las partículas crecen para que las letras caladas se lean
    const s = (mobile ? 1.7 : 2.1) * (1 + 0.7 * Math.max(0, 1 - Math.abs(state.morph - SUE_STEP)));
    ctx.fillStyle = col.fg;
    if (w3 > 0) {
      // en 3D, la cara trasera se dibuja primero y más tenue: da volumen a las letras
      ctx.globalAlpha = 0.42;
      for (let i = K; i < N; i++) if (zOut[i] > 6) ctx.fillRect(px[i], py[i], s * 0.85, s * 0.85);
      ctx.globalAlpha = 0.42 * ea;
      for (let e = 0; e < XN; e++) if (eZ[e] > 6) ctx.fillRect(ex[e], ey[e], s * 0.85, s * 0.85);
      ctx.globalAlpha = 1;
      for (let i = K; i < N; i++) if (zOut[i] <= 6) ctx.fillRect(px[i], py[i], s, s);
      ctx.globalAlpha = ea;
      for (let e = 0; e < XN; e++) if (eZ[e] <= 6) ctx.fillRect(ex[e], ey[e], s, s);
      ctx.globalAlpha = 1;
    } else {
      for (let i = K; i < N; i++) ctx.fillRect(px[i], py[i], s, s);
      if (ea > 0.002) {
        ctx.globalAlpha = ea;
        for (let e = 0; e < XN; e++) ctx.fillRect(ex[e], ey[e], s, s);
        ctx.globalAlpha = 1;
      }
    }
    ctx.fillStyle = col.ac;
    const sa = s * 1.35;
    for (let i = 0; i < K; i++) ctx.fillRect(px[i], py[i], sa, sa);

    requestAnimationFrame(frame);
  }

  // ---------- eventos ----------
  addEventListener('pointermove', e => {
    mouse.x = e.clientX; mouse.y = e.clientY;
    const over = !reduce && onSue(e.clientX, e.clientY) && !e.target.closest('a, button');
    document.body.classList.toggle('over-sue', !!over);
  }, { passive: true });
  addEventListener('pointerdown', e => {
    if (reduce || e.target.closest('a, button') || !onSue(e.clientX, e.clientY)) return;
    burst(e.clientX, e.clientY);
  });
  addEventListener('pointerleave', () => { mouse.x = mouse.y = -1e4; });
  document.addEventListener('pointerout', e => { if (!e.relatedTarget) mouse.x = mouse.y = -1e4; });
  addEventListener('touchend', () => { mouse.x = mouse.y = -1e4; }, { passive: true });

  let rt;
  addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(() => {
      if (!window.innerWidth || !window.innerHeight) return;
      // en móvil la barra del navegador cambia la altura al hacer scroll: ignoramos cambios solo de alto
      if (mobile && Math.abs(window.innerWidth - W) < 2) return;
      build();
    }, 180);
  });

  function setupScroll() {
    const sections = gsap.utils.toArray('.panel');
    const links = document.querySelectorAll('.nav nav a');
    gsap.registerPlugin(ScrollTrigger);

    sections.slice(1).forEach((sec, k) => {
      gsap.fromTo(state, { morph: k }, {
        morph: k + 1,
        ease: 'none',
        immediateRender: false,
        scrollTrigger: { trigger: sec, start: 'top 62%', end: 'top 12%', scrub: reduce ? true : 1 },
      });
    });

    sections.forEach(sec => {
      ScrollTrigger.create({
        trigger: sec, start: 'top 50%', end: 'bottom 50%',
        onToggle: ({ isActive }) => {
          if (!isActive) return;
          links.forEach(a => a.toggleAttribute('aria-current', a.getAttribute('href') === '#' + sec.id));
          links.forEach(a => a.hasAttribute('aria-current') && a.setAttribute('aria-current', 'true'));
        },
      });
    });

    // las fotos se descubren de abajo hacia arriba al entrar en pantalla
    if (!reduce) {
      gsap.utils.toArray('.shot .frame').forEach((f, i) => {
        gsap.fromTo(f, { clipPath: 'inset(100% 0% 0% 0%)' }, {
          clipPath: 'inset(0% 0% 0% 0%)', duration: 1.2, ease: 'power3.inOut', delay: (i % 3) * 0.12,
          scrollTrigger: { trigger: f, start: 'top 88%', once: true },
        });
        const img = f.querySelector('img');
        gsap.fromTo(img, { scale: 1.18 }, {
          scale: 1, duration: 1.6, ease: 'power3.out', delay: (i % 3) * 0.12, clearProps: 'transform',
          scrollTrigger: { trigger: f, start: 'top 88%', once: true },
        });
      });
    }

    if (!reduce) {
      gsap.from('.nav, .hero__foot', { autoAlpha: 0, y: 14, duration: 1.1, ease: 'power3.out', delay: 0.7, stagger: 0.15 });
    }
  }

  async function start() {
    try {
      await Promise.race([
        document.fonts.load(`800 100px "Bricolage Grotesque"`),
        new Promise(r => setTimeout(r, 2500)),
      ]);
    } catch (_) { /* seguimos con la fuente de respaldo */ }
    try { await sueImg.decode(); } catch (_) { /* sin logo usamos un recuadro */ }
    // la ventana puede abrirse oculta (tamaño 0): esperamos a que tenga tamaño
    while (!window.innerWidth || !window.innerHeight) await new Promise(r => setTimeout(r, 150));
    build();
    if (window.gsap && window.ScrollTrigger) setupScroll();
    requestAnimationFrame(frame);
  }

  start();
})();
