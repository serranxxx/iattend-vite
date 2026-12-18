// Figuras para la invitación (handoff "Figuras para invitación", 18 dic 2026).
// 12 figuras SVG sin texto (placas, etiquetas, sobres, sello, papel, boleto y
// tres con foto) con color, línea, tono, sombra, líneas grabadas y textura.
// Son elementos sueltos `kind: 'figura'` de decorations.<sección>:
//   { fig, color, line, tono (0–100), sombra (0–100), lineas, textura,
//     foto?, frame? { z, x, y }, sello?, colorSello? } + x / y / w / ar de siempre.
// `figuraSvg(item, { uid, edicion })` arma el <svg> como texto. ESTE ARCHIVO ES
// IDÉNTICO en iattend-vite (src/modules/Editor/figuras.js) y en iattend-events
// (src/helpers/figuras.js): si cambia uno, copiar al otro.

const M = 50 // margen alrededor, para que la sombra no se corte
const SOMBRA = '#1A0E08'
const LINEA = '#E9DFC6'

export const SUGERIDOS = ['#6B7340', '#4A1C1C', '#1F3A40', '#C9B48A']
export const SUGERIDOS_PAPEL = ['#F3EEE4', '#EDE3CF', '#E6E1D8', '#F7F3EC']

// sinLinea: no llevan Línea ni Líneas grabadas. foto: llevan hueco con foto.
export const FIGURAS = [
    { id: 'placa', es: 'Placa ornamental', en: 'Ornamental plaque', W: 360, H: 500, color: '#6B7340', line: LINEA },
    { id: 'etiqueta', es: 'Etiqueta festoneada', en: 'Scalloped label', W: 700, H: 260, color: '#6B7340', line: LINEA },
    { id: 'concava', es: 'Placa con esquinas cóncavas', en: 'Concave-corner plaque', W: 400, H: 520, color: '#4A1C1C', line: LINEA },
    { id: 'sobre', es: 'Sobre cerrado', en: 'Closed envelope', W: 720, H: 480, color: '#4A1C1C', line: LINEA, sinLinea: true },
    { id: 'sobreAbierto', es: 'Sobre abierto con forro', en: 'Open lined envelope', W: 600, H: 760, color: '#4A1C1C', line: LINEA, sinLinea: true, foto: true },
    { id: 'sello', es: 'Sello de lacre', en: 'Wax seal', W: 300, H: 300, color: '#6E1F22', line: '#B65A57' },
    { id: 'medallon', es: 'Medallón ovalado', en: 'Oval medallion', W: 420, H: 540, color: '#6B7340', line: LINEA, foto: true },
    { id: 'arco', es: 'Ventana en arco', en: 'Arched window', W: 420, H: 560, color: '#4A1C1C', line: LINEA, foto: true },
    { id: 'papel', es: 'Papel rasgado', en: 'Torn paper', W: 640, H: 440, color: '#F3EEE4', line: LINEA, sinLinea: true, papel: true },
    { id: 'colgante', es: 'Etiqueta colgante', en: 'Hang tag', W: 320, H: 560, color: '#C9B48A', line: '#7A6A48' },
    { id: 'insignia', es: 'Insignia festoneada', en: 'Scalloped badge', W: 440, H: 440, color: '#6B7340', line: LINEA },
    { id: 'boleto', es: 'Boleto', en: 'Ticket', W: 720, H: 300, color: '#4A1C1C', line: LINEA },
]
export const figuraDe = (id) => FIGURAS.find((f) => f.id === id) ?? FIGURAS[0]

// Elemento nuevo (lo que se arrastra desde Elementos): ancho en % de la sección.
export const itemFigura = (id, w = 60) => {
    const f = figuraDe(id)
    return {
        kind: 'figura', fig: f.id, w, ar: (f.H + 2 * M) / (f.W + 2 * M), rot: 0, opacity: 1,
        color: f.color, line: f.line, tono: 60, sombra: 45, lineas: true, textura: true,
        ...(f.id === 'sobreAbierto' ? { sello: true, colorSello: '#6E1F22' } : {}),
    }
}

// ── utilidades ──
const n = (v) => Math.round(v * 10) / 10
const hex = (c, porDefecto) => (typeof c === 'string' && /^#[0-9a-f]{3,8}$/i.test(c) ? c : porDefecto)
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
const lim = (v, a, b) => Math.min(b, Math.max(a, v))
// Pseudoazar fijo (las figuras irregulares siempre salen iguales).
const azar = (semilla) => {
    let s = semilla
    return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646 }
}

const rectR = (x, y, w, h, r) => `M${n(x + r)},${n(y)}H${n(x + w - r)}Q${n(x + w)},${n(y)} ${n(x + w)},${n(y + r)}V${n(y + h - r)}Q${n(x + w)},${n(y + h)} ${n(x + w - r)},${n(y + h)}H${n(x + r)}Q${n(x)},${n(y + h)} ${n(x)},${n(y + h - r)}V${n(y + r)}Q${n(x)},${n(y)} ${n(x + r)},${n(y)}Z`
const elipse = (cx, cy, rx, ry) => `M${n(cx - rx)},${n(cy)}A${n(rx)} ${n(ry)} 0 1 0 ${n(cx + rx)},${n(cy)}A${n(rx)} ${n(ry)} 0 1 0 ${n(cx - rx)},${n(cy)}Z`
const capsula = (x, y, w, h) => rectR(x, y, w, h, h / 2)

// Festón: `pt(t)` da { x, y, nx, ny } (punto y normal hacia fuera) en t ∈ [0, 1).
// Una curva cuadrática por onda, con el control empujado `amp` hacia fuera.
const feston = (pt, ondas, amp) => {
    const p = (i) => pt((i % ondas) / ondas)
    let d = ''
    for (let i = 0; i < ondas; i += 1) {
        const a = p(i)
        const b = p(i + 1)
        const m = pt(((i + 0.5) % ondas) / ondas)
        if (!i) d += `M${n(a.x)},${n(a.y)}`
        d += `Q${n(m.x + m.nx * amp * 2)},${n(m.y + m.ny * amp * 2)} ${n(b.x)},${n(b.y)}`
    }
    return `${d}Z`
}
const ptElipse = (cx, cy, rx, ry) => (t) => {
    const a = t * Math.PI * 2
    const x = Math.cos(a)
    const y = Math.sin(a)
    const nx = x / rx
    const ny = y / ry
    const l = Math.hypot(nx, ny)
    return { x: cx + rx * x, y: cy + ry * y, nx: nx / l, ny: ny / l }
}
// Cápsula por largo de arco (las ondas quedan parejas en rectas y curvas).
const ptCapsula = (x, y, w, h) => {
    const r = h / 2
    const recta = w - h
    const total = 2 * recta + 2 * Math.PI * r
    return (t) => {
        let s = t * total
        if (s < recta) return { x: x + r + s, y, nx: 0, ny: -1 }
        s -= recta
        if (s < Math.PI * r) { const a = -Math.PI / 2 + s / r; return { x: x + w - r + r * Math.cos(a), y: y + r + r * Math.sin(a), nx: Math.cos(a), ny: Math.sin(a) } }
        s -= Math.PI * r
        if (s < recta) return { x: x + w - r - s, y: y + h, nx: 0, ny: 1 }
        s -= recta
        const a = Math.PI / 2 + s / r
        return { x: x + r + r * Math.cos(a), y: y + r + r * Math.sin(a), nx: Math.cos(a), ny: Math.sin(a) }
    }
}

// ── Contornos ── Cada figura: { sil, hueco?, abajo?, encima?, lineas, foto? }
// sil = silueta (con hueco: evenodd); abajo = trazos bajo la silueta (fibra del
// papel); encima = sombreados [{ d, c: '#000'|'#fff', o }]; lineas = [{ d, punteada }];
// foto = { recorte, x, y, w, h } (en coordenadas del viewBox de la figura).
const placa = (d) => {
    const W = 360; const H = 500; const cx = W / 2
    const x0 = d; const x1 = W - d; const y0 = d * 1.5; const y1 = H - d * 1.5
    const ys = 34 + d * 0.6
    return `M${cx},${n(y0)}C${cx + 22},${n(y0 + 26)} ${cx + 52},${n(ys)} ${cx + 86},${n(ys)}Q${n(x1 - 6)},${n(ys + 4)} ${n(x1)},${n(ys + 44)}`
        + `V230Q${n(x1 - 18)},250 ${n(x1)},270V${n(H - ys - 44)}Q${n(x1 - 6)},${n(H - ys - 4)} ${cx + 86},${n(H - ys)}C${cx + 52},${n(H - ys)} ${cx + 22},${n(y1 - 26)} ${cx},${n(y1)}`
        + `C${cx - 22},${n(y1 - 26)} ${cx - 52},${n(H - ys)} ${cx - 86},${n(H - ys)}Q${n(x0 + 6)},${n(H - ys - 4)} ${n(x0)},${n(H - ys - 44)}`
        + `V270Q${n(x0 + 18)},250 ${n(x0)},230V${n(ys + 44)}Q${n(x0 + 6)},${n(ys + 4)} ${cx - 86},${n(ys)}C${cx - 52},${n(ys)} ${cx - 22},${n(y0 + 26)} ${cx},${n(y0)}Z`
}
const concava = (d) => {
    const W = 400; const H = 520; const cx = W / 2; const banda = 24; const r = 34
    const T = banda + d; const B = H - banda - d; const L = d; const R = W - d
    const rad = r + d
    const a = Math.sqrt(rad * rad - d * d)
    const pico = 4 + d * 1.2
    return `M${n(L)},${n(banda + a)}A${n(rad)} ${n(rad)} 0 0 0 ${n(a)},${n(T)}H${cx - 60}C${cx - 25},${n(T)} ${cx - 12},${n(pico + 6)} ${cx},${n(pico)}C${cx + 12},${n(pico + 6)} ${cx + 25},${n(T)} ${cx + 60},${n(T)}`
        + `H${n(W - a)}A${n(rad)} ${n(rad)} 0 0 0 ${n(R)},${n(banda + a)}V${n(H - banda - a)}A${n(rad)} ${n(rad)} 0 0 0 ${n(W - a)},${n(B)}`
        + `H${cx + 60}C${cx + 25},${n(B)} ${cx + 12},${n(H - pico - 6)} ${cx},${n(H - pico)}C${cx - 12},${n(H - pico - 6)} ${cx - 25},${n(B)} ${cx - 60},${n(B)}`
        + `H${n(a)}A${n(rad)} ${n(rad)} 0 0 0 ${n(L)},${n(H - banda - a)}Z`
}
const boleto = (d) => {
    const W = 720; const H = 300; const r = 34 + d; const rr = 14
    const k = Math.sqrt(r * r - d * d)
    return `M${n(d + rr)},${n(d)}H${n(W - d - rr)}Q${n(W - d)},${n(d)} ${n(W - d)},${n(d + rr)}V${n(150 - k)}A${n(r)} ${n(r)} 0 0 0 ${n(W - d)},${n(150 + k)}`
        + `V${n(H - d - rr)}Q${n(W - d)},${n(H - d)} ${n(W - d - rr)},${n(H - d)}H${n(d + rr)}Q${n(d)},${n(H - d)} ${n(d)},${n(H - d - rr)}V${n(150 + k)}A${n(r)} ${n(r)} 0 0 0 ${n(d)},${n(150 - k)}V${n(d + rr)}Q${n(d)},${n(d)} ${n(d + rr)},${n(d)}Z`
}
const colgante = (d) => {
    const W = 320; const H = 560; const c = 80
    const e = d * 0.41 // el corte a 45° se recorre poco menos que d
    return `M${n(c + e)},${n(d)}H${n(W - c - e)}L${n(W - d)},${n(c + e)}V${n(H - d - 12)}Q${n(W - d)},${n(H - d)} ${n(W - d - 12)},${n(H - d)}H${n(d + 12)}Q${n(d)},${n(H - d)} ${n(d)},${n(H - d - 12)}V${n(c + e)}Z`
}
const arco = (x, y, w, h) => `M${n(x)},${n(y + h)}V${n(y + w / 2)}A${n(w / 2)} ${n(w / 2)} 0 0 1 ${n(x + w)},${n(y + w / 2)}V${n(y + h)}Z`
const sello = (cx, cy, base, var1, semilla) => {
    const rnd = azar(semilla)
    const lobulos = 16
    const pts = []
    for (let i = 0; i < lobulos; i += 1) pts.push({ v: base - 10 + rnd() * var1, p: base + 10 + rnd() * var1 })
    let d = ''
    for (let i = 0; i < lobulos; i += 1) {
        const a0 = (i / lobulos) * Math.PI * 2
        const am = ((i + 0.5) / lobulos) * Math.PI * 2
        const a1 = ((i + 1) / lobulos) * Math.PI * 2
        const v0 = pts[i].v
        const v1 = pts[(i + 1) % lobulos].v
        if (!i) d += `M${n(cx + Math.cos(a0) * v0)},${n(cy + Math.sin(a0) * v0)}`
        d += `Q${n(cx + Math.cos(am) * pts[i].p * 1.08)},${n(cy + Math.sin(am) * pts[i].p * 1.08)} ${n(cx + Math.cos(a1) * v1)},${n(cy + Math.sin(a1) * v1)}`
    }
    return `${d}Z`
}
const rasgado = (W, H, hondo, paso, semilla, extra = 0) => {
    const rnd = azar(semilla)
    const pts = []
    const lado = (ax, ay, bx, by, nx, ny) => {
        const l = Math.hypot(bx - ax, by - ay)
        const k = Math.max(2, Math.round(l / paso))
        for (let i = 0; i < k; i += 1) {
            const t = i / k
            const h = rnd() * hondo - extra
            pts.push([ax + (bx - ax) * t - nx * h, ay + (by - ay) * t - ny * h])
        }
    }
    lado(0, 0, W, 0, 0, -1); lado(W, 0, W, H, 1, 0); lado(W, H, 0, H, 0, 1); lado(0, H, 0, 0, -1, 0)
    return `M${pts.map(([x, y]) => `${n(x)},${n(y)}`).join('L')}Z`
}

const GEOMETRIA = {
    placa: () => ({ sil: placa(0), lineas: [{ d: placa(14) }, { d: placa(22) }] }),
    etiqueta: () => ({
        sil: feston(ptCapsula(8, 8, 684, 244), 64, 5),
        lineas: [{ d: capsula(30, 30, 640, 200) }, { d: capsula(40, 40, 620, 180), punteada: true }],
    }),
    concava: () => ({ sil: concava(0), lineas: [{ d: concava(14) }] }),
    sobre: () => ({
        sil: rectR(0, 0, 720, 480, 10),
        encima: [
            { d: 'M0,14L300,262L0,470Z', c: '#000', o: 0.07 },
            { d: 'M720,14L420,262L720,470Z', c: '#000', o: 0.07 },
            { d: 'M10,480L360,250L710,480Z', c: '#fff', o: 0.04 },
            // sombra de la solapa y la solapa
            { d: 'M4,10L336,298Q360,320 384,298L716,10Z', c: '#000', o: 0.2 },
            { d: 'M4,4L338,286Q360,304 382,286L716,4Z', c: '#fff', o: 0.07 },
        ],
        lineas: [],
    }),
    sobreAbierto: () => ({
        sil: `${rectR(0, 300, 600, 460, 12)}M0,312L282,34Q300,18 318,34L600,312Z`,
        encima: [{ d: 'M22,312L292,52Q300,44 308,52L578,312Z', c: '#000', o: 0.22 }],
        lineas: [],
        foto: { recorte: 'M28,320L300,66L572,320V620H28Z', x: 28, y: 66, w: 544, h: 554 },
        bolsillo: 'M0,430L300,600L600,430V748Q600,760 588,760H12Q0,760 0,748Z',
    }),
    sello: () => ({
        sil: sello(150, 150, 124, 12, 7),
        encima: [{ d: elipse(150, 150, 92, 92), c: '#000', o: 0.1 }, { d: elipse(146, 144, 80, 80), c: '#fff', o: 0.06 }],
        lineas: [{ d: elipse(150, 150, 92, 92) }],
    }),
    medallon: () => ({
        sil: `${feston(ptElipse(210, 270, 196, 256), 46, 4)}${elipse(210, 270, 148, 208)}`,
        hueco: true,
        lineas: [{ d: elipse(210, 270, 162, 222) }, { d: elipse(210, 270, 176, 236), punteada: true }],
        foto: { recorte: elipse(210, 270, 152, 212), x: 58, y: 58, w: 304, h: 424 },
    }),
    arco: () => ({
        sil: `${arco(0, 0, 420, 560)}${arco(40, 40, 340, 480)}`,
        hueco: true,
        lineas: [{ d: arco(28, 28, 364, 504) }, { d: arco(14, 14, 392, 532) }],
        foto: { recorte: arco(36, 36, 348, 488), x: 36, y: 36, w: 348, h: 488 },
    }),
    papel: () => ({
        sil: rasgado(640, 440, 12, 16, 11, -6),
        abajo: [{ d: rasgado(640, 440, 9, 9, 23, 0), c: '#FFFFFF', o: 0.95 }],
        lineas: [],
    }),
    colgante: () => ({
        sil: `${colgante(0)}${elipse(160, 70, 16, 16)}`,
        hueco: true,
        encima: [{ d: elipse(160, 70, 28, 28), c: '#000', o: 0.08 }],
        lineas: [{ d: colgante(16) }, { d: elipse(160, 70, 28, 28) }],
    }),
    insignia: () => ({
        sil: feston(ptElipse(220, 220, 202, 202), 30, 8),
        encima: [{ d: elipse(220, 220, 150, 150), c: '#fff', o: 0.06 }],
        lineas: [{ d: elipse(220, 220, 172, 172) }, { d: elipse(220, 220, 160, 160), punteada: true }],
    }),
    boleto: () => ({
        sil: boleto(0),
        lineas: [{ d: boleto(16) }, { d: 'M520,20V280', punteada: true }],
    }),
}
const cache = {}
const geometria = (id) => (cache[id] ??= (GEOMETRIA[id] ?? GEOMETRIA.placa)())

// Ajustes con sus valores por omisión (los de la figura y del handoff).
export const ajustesDe = (it) => {
    const f = figuraDe(it?.fig)
    return {
        f,
        color: hex(it?.color, f.color),
        line: hex(it?.line, f.line),
        tono: lim(typeof it?.tono === 'number' ? it.tono : 60, 0, 100),
        sombra: lim(typeof it?.sombra === 'number' ? it.sombra : 45, 0, 100),
        lineas: !f.sinLinea && it?.lineas !== false,
        // Líneas: 'solida' (sin valor = como las dibuja la figura), 'guiones' o 'puntos'; opacidad 0–100.
        lineaEstilo: ['solida', 'guiones', 'puntos'].includes(it?.lineaEstilo) ? it.lineaEstilo : null,
        lineaOp: lim(typeof it?.lineaOp === 'number' ? it.lineaOp : 90, 0, 100),
        // Textura del menú (las de Diseño): su imagen en mosaico; sin ella, el grano.
        ...texturaDe(it, 'textura'),
        sello: it?.sello !== false,
        colorSello: hex(it?.colorSello, '#6E1F22'),
        // El sello lleva su propio relieve, sombra y textura (selloTextura, selloTexturaImg…).
        selloTono: lim(typeof it?.selloTono === 'number' ? it.selloTono : 60, 0, 100),
        selloSombra: lim(typeof it?.selloSombra === 'number' ? it.selloSombra : 45, 0, 100),
        ...texturaDe(it, 'selloTextura'),
    }
}

// Textura con prefijo: `<p>` (false = ninguna), `<p>Img`, `<p>Op`, `<p>Blend`.
function texturaDe(it, p) {
    return {
        [p]: it?.[p] !== false,
        [`${p}Img`]: typeof it?.[`${p}Img`] === 'string' && it[`${p}Img`] ? it[`${p}Img`] : null,
        [`${p}Op`]: lim(typeof it?.[`${p}Op`] === 'number' ? it[`${p}Op`] : 30, 0, 100),
        [`${p}Blend`]: /^[a-z-]+$/.test(it?.[`${p}Blend`] ?? '') ? it[`${p}Blend`] : 'multiply',
    }
}

// Encuadre de la foto (zoom y punto, como el Recortar de la barra de imagen).
const rectFoto = (h, frame) => {
    const z = lim(frame?.z ?? 1, 1, 5)
    const fx = lim(frame?.x ?? 50, 0, 100) / 100
    const fy = lim(frame?.y ?? 50, 0, 100) / 100
    const w = h.w * z
    const hh = h.h * z
    return { x: h.x - (w - h.w) * fx, y: h.y - (hh - h.h) * fy, w, h: hh }
}

// Sello de lacre del sobre abierto: su sombra, relieve y textura propios
// (`selloSombra`, `selloTono`, `selloTextura*`), en el espacio de 300 × 300 del sello.
function selloSvg(k, a, x, y, escala) {
    const s = a.selloSombra / 100
    const t = a.selloTono / 100
    const d = sello(150, 150, 124, 12, 7)
    const defs = [
        // El sello va escalado: la sombra se compensa para medir como la de la figura.
        `<filter id="${k}-ssh" x="-30%" y="-30%" width="160%" height="160%" color-interpolation-filters="sRGB"><feDropShadow dx="0" dy="${n((2 + 10 * s) / escala)}" stdDeviation="${n((2 + 16 * s) / escala)}" flood-color="${SOMBRA}" flood-opacity="${s ? n((0.12 + 0.38 * s) * 100) / 100 : 0}"/></filter>`,
        `<linearGradient id="${k}-stone" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="${n(28 * t) / 100}"/><stop offset="0.5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="${n(40 * t) / 100}"/></linearGradient>`,
        `<clipPath id="${k}-sclip"><path d="${d}"/></clipPath>`,
        `<filter id="${k}-stx" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="${n(0.9 * escala * 100) / 100}" numOctaves="3" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>`,
    ]
    if (a.selloTextura && a.selloTexturaImg) defs.push(`<pattern id="${k}-stxp" patternUnits="userSpaceOnUse" width="300" height="300"><image href="${esc(a.selloTexturaImg)}" x="0" y="0" width="300" height="300" preserveAspectRatio="xMidYMid slice"/></pattern>`)
    const op = n(a.selloTexturaOp) / 100
    const textura = !a.selloTextura ? ''
        : a.selloTexturaImg ? `<rect width="300" height="300" fill="url(#${k}-stxp)" opacity="${op}" style="mix-blend-mode:${a.selloTexturaBlend}" clip-path="url(#${k}-sclip)"/>`
        : `<rect width="300" height="300" filter="url(#${k}-stx)" opacity="${op}" style="mix-blend-mode:multiply" clip-path="url(#${k}-sclip)"/>`
    return `<defs>${defs.join('')}</defs><g transform="translate(${n(x)} ${n(y)}) scale(${n(escala * 1000) / 1000})">`
        + `<path d="${d}" fill="${a.colorSello}" filter="url(#${k}-ssh)"/>`
        + `<rect width="300" height="300" fill="url(#${k}-stone)" clip-path="url(#${k}-sclip)"/>${textura}`
        + `<path d="${elipse(150, 150, 92, 92)}" fill="#000" fill-opacity="${n(20 * t) / 100}"/><path d="${elipse(146, 144, 80, 80)}" fill="#fff" fill-opacity="${n(14 * t) / 100}"/></g>`
}

// El <svg> completo, como texto. `uid` hace únicos los ids (varias figuras
// en la página); `edicion` = el editor (sin foto se lee "Foto"; publicada, no).
export const figuraSvg = (it, { uid = 'f', edicion = false, etiqueta } = {}) => {
    const a = ajustesDe(it)
    const { f } = a
    const g = geometria(f.id)
    const s = a.sombra / 100
    const t = a.tono / 100
    const k = `${String(uid).replace(/[^a-zA-Z0-9_-]/g, '')}-${f.id}`
    const W = f.W
    const H = f.H
    const fill = g.hueco ? ' fill-rule="evenodd" clip-rule="evenodd"' : ''
    const grabado = a.lineas ? 0.45 * t * (a.lineaOp / 90) : 0
    const opLinea = a.lineas ? n(a.lineaOp) / 100 : 0

    const defs = [
        `<filter id="${k}-sh" x="-25%" y="-25%" width="150%" height="150%" color-interpolation-filters="sRGB"><feDropShadow dx="0" dy="${n(2 + 10 * s)}" stdDeviation="${n(2 + 16 * s)}" flood-color="${SOMBRA}" flood-opacity="${s ? n((0.12 + 0.38 * s) * 100) / 100 : 0}"/></filter>`,
        `<linearGradient id="${k}-tone" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="${n(28 * t) / 100}"/><stop offset="0.5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="${n(40 * t) / 100}"/></linearGradient>`,
        `<filter id="${k}-tx" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="3" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>`,
        `<clipPath id="${k}-clip"><path d="${g.sil}"${fill}/></clipPath>`,
    ]
    const tile = n(Math.max(W, H) * 0.6)
    if (a.textura && a.texturaImg) defs.push(`<pattern id="${k}-txp" patternUnits="userSpaceOnUse" width="${tile}" height="${tile}"><image href="${esc(a.texturaImg)}" x="0" y="0" width="${tile}" height="${tile}" preserveAspectRatio="xMidYMid slice"/></pattern>`)
    if (g.bolsillo) defs.push(`<clipPath id="${k}-clip2"><path d="${g.bolsillo}"/></clipPath>`)
    if (g.foto) defs.push(`<clipPath id="${k}-foto"><path d="${g.foto.recorte}"/></clipPath>`)

    const relleno = (clip) => [
        `<rect x="0" y="0" width="${W}" height="${H}" fill="url(#${k}-tone)" clip-path="url(#${clip})"/>`,
        !a.textura ? ''
            : a.texturaImg ? `<rect x="0" y="0" width="${W}" height="${H}" fill="url(#${k}-txp)" opacity="${n(a.texturaOp) / 100}" style="mix-blend-mode:${a.texturaBlend}" clip-path="url(#${clip})"/>`
            : `<rect x="0" y="0" width="${W}" height="${H}" filter="url(#${k}-tx)" opacity="${n(a.texturaOp) / 100}" style="mix-blend-mode:multiply" clip-path="url(#${clip})"/>`,
    ].join('')

    const foto = () => {
        if (!g.foto) return ''
        const h = g.foto
        if (it?.foto) {
            const r = rectFoto(h, it.frame)
            return `<g clip-path="url(#${k}-foto)"><image href="${esc(it.foto)}" x="${n(r.x)}" y="${n(r.y)}" width="${n(r.w)}" height="${n(r.h)}" preserveAspectRatio="xMidYMid slice"/></g>`
        }
        return `<g clip-path="url(#${k}-foto)"><rect x="${h.x}" y="${h.y}" width="${h.w}" height="${h.h}" fill="#D9D0BF"/></g>`
            + (edicion ? `<text x="${n(h.x + h.w / 2)}" y="${n(f.id === 'sobreAbierto' ? 300 : h.y + h.h / 2)}" text-anchor="middle" dominant-baseline="middle" font-family="sans-serif" font-size="30" fill="#8C826F">Foto</text>` : '')
    }

    const lineas = (g.lineas ?? []).map((l) => {
        const estilo = a.lineaEstilo ?? (l.punteada ? 'puntos' : 'solida')
        const dash = estilo === 'puntos' ? ' stroke-dasharray="0.5 6" stroke-linecap="round"'
            : estilo === 'guiones' ? ' stroke-dasharray="10 7" stroke-linecap="round"' : ''
        return `<path d="${l.d}" fill="none" stroke="#000" stroke-opacity="${n(grabado * 100) / 100}" stroke-width="1.6" transform="translate(0 1.4)"${dash}/>`
            + `<path d="${l.d}" fill="none" stroke="${a.line}" stroke-opacity="${opLinea}" stroke-width="1.6"${dash}/>`
    }).join('')

    const sombreados = (g.encima ?? []).map((e) => `<path d="${e.d}" fill="${e.c}" fill-opacity="${e.o}" clip-path="url(#${k}-clip)"/>`).join('')
    const abajo = (g.abajo ?? []).map((e) => `<path d="${e.d}" fill="${e.c}" fill-opacity="${e.o}"/>`).join('')

    // Sobre abierto: sobre y solapa → foto del forro → bolsillo → sello.
    let cuerpo
    if (g.bolsillo) {
        const r = 46
        cuerpo = `<g filter="url(#${k}-sh)"><path d="${g.sil}" fill="${a.color}"/></g>${relleno(`${k}-clip`)}${sombreados}${foto()}`
            + `<g filter="url(#${k}-sh)"><path d="${g.bolsillo}" fill="${a.color}"/></g>${relleno(`${k}-clip2`)}`
            + `<path d="M0,430L300,600L600,430" fill="none" stroke="#fff" stroke-opacity="0.12" stroke-width="2"/>`
            + (a.sello ? selloSvg(k, a, 300 - r, 600 - r, r / 150) : '')
    } else {
        cuerpo = `${foto()}<g filter="url(#${k}-sh)">${abajo}<path d="${g.sil}" fill="${a.color}"${fill}/></g>${relleno(`${k}-clip`)}${sombreados}${lineas}`
    }

    const nombre = etiqueta ?? f.es
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-M} ${-M} ${W + 2 * M} ${H + 2 * M}" width="100%" height="100%" role="img" aria-label="${esc(nombre)}" style="display:block;overflow:visible"><defs>${defs.join('')}</defs>${cuerpo}</svg>`
}
