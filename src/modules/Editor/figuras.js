// Figuras para la invitación (handoff "Figuras para invitación", 18 dic 2026).
// 12 figuras SVG sin texto (placas, etiquetas, sobres, sello, papel, boleto y
// tres con foto) con color, línea, tono, sombra, líneas grabadas y textura.
// Son elementos sueltos `kind: 'figura'` de decorations.<sección>:
//   { fig, color, line, tono (0–100), sombra (0–100), lineas, textura,
//     foto?, fotoAr?, frames? { [foto]: { z, x, y } }, sello?, colorSello? } + x / y / w / ar de siempre.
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
    { id: 'placa', mat: 'carton', es: 'Placa ornamental', en: 'Ornamental plaque', W: 360, H: 500, color: '#6B7340', line: LINEA },
    { id: 'etiqueta', mat: 'carton', es: 'Etiqueta festoneada', en: 'Scalloped label', W: 700, H: 260, color: '#6B7340', line: LINEA },
    { id: 'concava', mat: 'carton', es: 'Placa con esquinas cóncavas', en: 'Concave-corner plaque', W: 400, H: 520, color: '#4A1C1C', line: LINEA },
    { id: 'sobre', mat: 'papel', es: 'Sobre cerrado', en: 'Closed envelope', W: 720, H: 480, color: '#4A1C1C', line: LINEA, sinLinea: true },
    { id: 'sobreAbierto', mat: 'papel', es: 'Sobre abierto con forro', en: 'Open lined envelope', W: 600, H: 760, color: '#4A1C1C', line: LINEA, sinLinea: true, foto: true },
    { id: 'sello', mat: 'lacre', es: 'Sello de lacre', en: 'Wax seal', W: 300, H: 300, color: '#6E1F22', line: '#B65A57' },
    { id: 'medallon', mat: 'carton', es: 'Medallón ovalado', en: 'Oval medallion', W: 420, H: 540, color: '#6B7340', line: LINEA, foto: true },
    { id: 'arco', mat: 'carton', es: 'Ventana en arco', en: 'Arched window', W: 420, H: 560, color: '#4A1C1C', line: LINEA, foto: true },
    { id: 'papel', mat: 'papel', es: 'Papel rasgado', en: 'Torn paper', W: 640, H: 440, color: '#FFFFFF', line: LINEA, sinLinea: true, papel: true },
    { id: 'colgante', mat: 'papel', es: 'Etiqueta colgante', en: 'Hang tag', W: 320, H: 560, color: '#C9B48A', line: '#7A6A48' },
    { id: 'insignia', mat: 'carton', es: 'Insignia festoneada', en: 'Scalloped badge', W: 440, H: 440, color: '#6B7340', line: LINEA },
    { id: 'boleto', mat: 'carton', es: 'Boleto', en: 'Ticket', W: 720, H: 300, color: '#4A1C1C', line: LINEA },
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
const sello = (cx, cy, base, var1, semilla, lobulos = 16, empuje = 1.08) => {
    const rnd = azar(semilla)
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
        d += `Q${n(cx + Math.cos(am) * pts[i].p * empuje)},${n(cy + Math.sin(am) * pts[i].p * empuje)} ${n(cx + Math.cos(a1) * v1)},${n(cy + Math.sin(a1) * v1)}`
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

// Lacre: pocos lóbulos, suaves e irregulares (como cera que se escurrió).
const SELLO = sello(150, 150, 122, 16, 7, 9, 1.03)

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
            { d: 'M0,10L318,292L0,474Z', c: '#000', o: 0.06 },
            { d: 'M720,10L402,292L720,474Z', c: '#000', o: 0.06 },
            { d: 'M6,480L360,236L714,480Z', c: '#fff', o: 0.035 },
        ],
        // pliegues: canto de las solapas (sombra fina + filo de luz)
        pliegues: ['M8,474L338,250', 'M712,474L382,250'],
        // solapa superior: capa con su propia sombra y relieve
        capas: [{ d: 'M0,10Q0,0 10,0H710Q720,0 720,10L394,300Q360,328 326,300Z', sombraY: 8 }],
        lineas: [],
    }),
    sobreAbierto: () => ({
        sil: `${rectR(0, 300, 600, 460, 12)}M0,312L282,34Q300,18 318,34L600,312Z`,
        encima: [{ d: 'M22,312L292,52Q300,44 308,52L578,312Z', c: '#000', o: 0.22 }],
        lineas: [],
        foto: { recorte: 'M28,320L300,66L572,320V620H28Z', x: 28, y: 66, w: 544, h: 554 },
        bolsillo: 'M0,430L300,600L600,430V748Q600,760 588,760H12Q0,760 0,748Z',
        pliegues: ['M2,432L300,600L598,432'],
    }),
    sello: () => ({
        sil: SELLO,
        hundido: elipse(150, 150, 100, 100),
        lineas: [{ d: elipse(150, 150, 104, 104) }],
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

// Encuadre de la foto: el mismo de las demás fotos de la invitación
// (Editor/encuadre.js): `frames[foto] = { z, x, y }` = cubrir el hueco, por z,
// y x / y = qué parte de lo que sobra queda fuera. `fotoAr` (alto / ancho de la
// foto) hace la cuenta exacta; sin él (las de antes) se aproxima. `frame` es el
// formato viejo (sliders), que se sigue leyendo.
export const encuadreFigura = (it) => (it?.foto && it?.frames?.[it.foto]) || it?.frame || null
const rectFoto = (h, frame, ar) => {
    const z = lim(frame?.z ?? 1, 1, 5)
    const fx = lim(frame?.x ?? 50, 0, 100) / 100
    const fy = lim(frame?.y ?? 50, 0, 100) / 100
    const w = (ar > 0 ? Math.max(h.w, h.h / ar) : h.w) * z
    const hh = ar > 0 ? w * ar : h.h * z
    return { x: h.x - (w - h.w) * fx, y: h.y - (hh - h.h) * fy, w, h: hh, exacta: ar > 0 }
}

// El hueco de la foto en % de la caja del elemento (para el recuadro del
// encuadre en la pieza: `data-encuadre`), ya volteado. null = sin hueco.
export const huecoFigura = (it) => {
    const f = figuraDe(it?.fig)
    const h = geometria(f.id).foto
    if (!h) return null
    const x = it?.flipX === true ? f.W - h.x - h.w : h.x
    const y = it?.flipY === true ? f.H - h.y - h.h : h.y
    const TW = f.W + 2 * M
    const TH = f.H + 2 * M
    return { left: ((x + M) / TW) * 100, top: ((y + M) / TH) * 100, width: (h.w / TW) * 100, height: (h.h / TH) * 100 }
}

// ── Luz y materia (versión "realista", 19 dic 2026) ──
// Todo sale de la silueta: su alfa desenfocado es un mapa de alturas que
// feDiffuseLighting / feSpecularLighting iluminan desde arriba a la izquierda.
// Así cada borde tiene su bisel (luz arriba-izq., sombra abajo-der.) y el
// la textura (variable de la app) va encima, como antes.
export const MATERIAL = {
    // edge = ancho del bisel; alto = cuánto sube; grano = relieve de la fibra; spec = brillo
    carton: { edge: 3.2, alto: 3.4, grano: 0.07, frec: 0.85, spec: 0.45, exp: 30 },
    papel: { edge: 1.8, alto: 2.2, grano: 0.11, frec: 1.05, spec: 0.12, exp: 20 },
    lacre: { edge: 10, alto: 7, grano: 0.025, frec: 0.5, spec: 1.2, exp: 26 },
}
const ELEV = 50
const K_LUZ = n(100 / Math.sin((ELEV * Math.PI) / 180)) / 100

// Relieve: `azimut` 225 = luz de arriba a la izquierda; 45 = hundido.
export function filtroRelieve(id, m, t, { grano = true, azimut = 225, escala = 1, fuerza = 1 } = {}) {
    const alto = n(m.alto * (0.3 + 1.4 * t) * fuerza * 100) / 100
    const altura = grano
        ? `<feTurbulence type="fractalNoise" baseFrequency="${n(m.frec * escala * 100) / 100}" numOctaves="3" seed="4" result="g"/><feComposite in="b" in2="g" operator="arithmetic" k2="0.85" k3="${m.grano}" result="h"/>`
        : '<feComposite in="b" in2="b" operator="arithmetic" k2="0.85" result="h"/>'
    return `<filter id="${id}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">`
        + `<feGaussianBlur in="SourceAlpha" stdDeviation="${n(m.edge)}" result="b"/>${altura}`
        + `<feDiffuseLighting in="h" surfaceScale="${alto}" diffuseConstant="1" lighting-color="#fff" result="d"><feDistantLight azimuth="${azimut}" elevation="${ELEV}"/></feDiffuseLighting>`
        + `<feComposite in="SourceGraphic" in2="d" operator="arithmetic" k1="${K_LUZ}" result="c"/>`
        + `<feSpecularLighting in="h" surfaceScale="${alto}" specularConstant="${n(m.spec * t * fuerza * 100) / 100}" specularExponent="${m.exp}" lighting-color="#fff" result="s"><feDistantLight azimuth="${azimut}" elevation="28"/></feSpecularLighting>`
        + '<feComposite in="s" in2="SourceAlpha" operator="in" result="s2"/>'
        + '<feComposite in="c" in2="s2" operator="arithmetic" k2="1" k3="1" result="e"/>'
        + '<feComposite in="e" in2="SourceAlpha" operator="in"/></filter>'
}

// Sombra en dos capas: la de contacto (corta y oscura) y la de ambiente (larga y suave).
export function filtroSombra(id, s, escala = 1) {
    const e = (v) => n(v / escala)
    return `<filter id="${id}" x="-30%" y="-30%" width="160%" height="175%" color-interpolation-filters="sRGB">`
        + `<feGaussianBlur in="SourceAlpha" stdDeviation="${e(0.8 + 1.4 * s)}"/><feOffset dy="${e(0.8 + 1.8 * s)}" result="a"/>`
        + `<feFlood flood-color="${SOMBRA}" flood-opacity="${n((0.22 + 0.3 * s) * 100) / 100}"/><feComposite in2="a" operator="in" result="c1"/>`
        + `<feGaussianBlur in="SourceAlpha" stdDeviation="${e(4 + 22 * s)}"/><feOffset dx="${e(2 + 4 * s)}" dy="${e(4 + 20 * s)}" result="b"/>`
        + `<feFlood flood-color="${SOMBRA}" flood-opacity="${n((0.08 + 0.3 * s) * 100) / 100}"/><feComposite in2="b" operator="in" result="c2"/>`
        + '<feMerge><feMergeNode in="c2"/><feMergeNode in="c1"/></feMerge></filter>'
}

// Luz general: claro suave arriba-izq. y caída abajo-der. (no un brillo de plástico).
export const gradLuz = (id, t) => `<radialGradient id="${id}" cx="0.22" cy="0.12" r="1.15"><stop offset="0" stop-color="#fff" stop-opacity="${n(16 * t) / 100}"/><stop offset="0.5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="${n(26 * t) / 100}"/></radialGradient>`

// Lacre: cera con su sombra, borde abultado brillante y centro hundido por el sello.
export function lacreSvg(k, color, a, { tono, sombra, tx }, x = 0, y = 0, escala = 1) {
    const m = MATERIAL.lacre
    const t = tono / 100
    const s = sombra / 100
    const g = geometria('sello')
    const defs = [
        s ? filtroSombra(`${k}-lsh`, s, escala) : '',
        filtroRelieve(`${k}-lr`, m, t, { grano: false, escala }),
        filtroRelieve(`${k}-lh`, { ...m, edge: 5, alto: 3.5 }, t, { grano: false, escala, azimut: 45, fuerza: 0.8 }),
        gradLuz(`${k}-ll`, t),
        `<clipPath id="${k}-lclip"><path d="${g.sil}"/></clipPath>`,
    ]
    // Textura del lacre (la suya en el sobre; la de la figura en el sello suelto).
    let textura = ''
    if (tx?.on && tx.img) {
        defs.push(`<pattern id="${k}-ltxp" patternUnits="userSpaceOnUse" width="180" height="180"><image href="${esc(tx.img)}" x="0" y="0" width="180" height="180" preserveAspectRatio="xMidYMid slice"/></pattern>`)
        textura = `<rect width="300" height="300" fill="url(#${k}-ltxp)" opacity="${n(tx.op) / 100}" style="mix-blend-mode:${tx.blend}" clip-path="url(#${k}-lclip)"/>`
    } else if (tx?.on) {
        defs.push(`<filter id="${k}-ltx" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="3" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>`)
        textura = `<rect width="300" height="300" filter="url(#${k}-ltx)" opacity="${n(tx.op) / 100}" style="mix-blend-mode:multiply" clip-path="url(#${k}-lclip)"/>`
    }
    const linea = a?.lineas ? `<path d="${g.lineas[0].d}" fill="none" stroke="${a.line}" stroke-opacity="${n(a.lineaOp * 0.6) / 100}" stroke-width="1.4"/>` : ''
    return `<defs>${defs.join('')}</defs><g transform="translate(${n(x)} ${n(y)}) scale(${n(escala * 1000) / 1000})">`
        + (s ? `<path d="${g.sil}" fill="#000" filter="url(#${k}-lsh)"/>` : '')
        + `<g filter="url(#${k}-lr)"><path d="${g.sil}" fill="${color}"/></g>`
        + `<rect width="300" height="300" fill="url(#${k}-ll)" clip-path="url(#${k}-lclip)"/>`
        + `<g filter="url(#${k}-lh)"><path d="${g.hundido}" fill="${color}"/></g>`
        + `<path d="${g.hundido}" fill="#000" fill-opacity="${n(10 * t) / 100}"/>${textura}${linea}</g>`
}

// El <svg> completo, como texto. `uid` hace únicos los ids (varias figuras
// en la página); `edicion` = el editor (sin foto se lee "Foto"; publicada, no).
export const figuraSvg = (it, { uid = 'f', edicion = false, etiqueta } = {}) => {
    const a = ajustesDe(it)
    const { f } = a
    const g = geometria(f.id)
    const m = MATERIAL[f.mat] ?? MATERIAL.carton
    const s = a.sombra / 100
    const t = a.tono / 100
    const k = `${String(uid).replace(/[^a-zA-Z0-9_-]/g, '')}-${f.id}`
    const W = f.W
    const H = f.H
    const fill = g.hueco ? ' fill-rule="evenodd" clip-rule="evenodd"' : ''
    const opLinea = a.lineas ? n(a.lineaOp) / 100 : 0
    // Voltear: se voltean las formas una por una, nunca el <svg> ni un grupo con
    // filtro (Chrome pinta negros los filtros de luz bajo un espejo). Así la luz
    // sigue de arriba a la izquierda, el sello no se voltea y "Foto" se lee.
    const espejo = { x: it?.flipX === true, y: it?.flipY === true }
    const mir = espejo.x || espejo.y ? `matrix(${espejo.x ? -1 : 1} 0 0 ${espejo.y ? -1 : 1} ${espejo.x ? W : 0} ${espejo.y ? H : 0})` : ''
    const tf = (antes = '') => ((antes || mir) ? ` transform="${[antes, mir].filter(Boolean).join(' ')}"` : '')

    const nombre = etiqueta ?? f.es
    const abre = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-M} ${-M} ${W + 2 * M} ${H + 2 * M}" width="100%" height="100%" role="img" aria-label="${esc(nombre)}" style="display:block;overflow:visible">`
    if (f.id === 'sello') return `${abre}${lacreSvg(k, a.color, a, { tono: a.tono, sombra: a.sombra, tx: { on: a.textura, img: a.texturaImg, op: a.texturaOp, blend: a.texturaBlend } })}</svg>`

    const defs = [
        s ? filtroSombra(`${k}-sh`, s) : '',
        filtroRelieve(`${k}-lit`, m, t, { grano: false }),
        `<filter id="${k}-tx" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="3" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>`,
        gradLuz(`${k}-luz`, t),
        `<filter id="${k}-blur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${n(3 + 7 * s)}"/></filter>`,
        `<clipPath id="${k}-clip"><path d="${g.sil}"${fill}${tf()}/></clipPath>`,
    ]
    const tile = n(Math.max(W, H) * 0.6)
    if (a.textura && a.texturaImg) defs.push(`<pattern id="${k}-txp" patternUnits="userSpaceOnUse" width="${tile}" height="${tile}"><image href="${esc(a.texturaImg)}" x="0" y="0" width="${tile}" height="${tile}" preserveAspectRatio="xMidYMid slice"/></pattern>`)
    if (g.bolsillo) defs.push(`<clipPath id="${k}-clip2"><path d="${g.bolsillo}"${tf()}/></clipPath>`)
    if (g.foto) defs.push(`<clipPath id="${k}-foto"><path d="${g.foto.recorte}"${tf()}/></clipPath>`)

    const luz = (clip) => `<rect x="0" y="0" width="${W}" height="${H}" fill="url(#${k}-luz)" clip-path="url(#${clip})"/>`
        + (!a.textura ? ''
            : a.texturaImg ? `<rect x="0" y="0" width="${W}" height="${H}" fill="url(#${k}-txp)" opacity="${n(a.texturaOp) / 100}" style="mix-blend-mode:${a.texturaBlend}" clip-path="url(#${clip})"/>`
            : `<rect x="0" y="0" width="${W}" height="${H}" filter="url(#${k}-tx)" opacity="${n(a.texturaOp) / 100}" style="mix-blend-mode:multiply" clip-path="url(#${clip})"/>`)
    const pieza = (d, extra = '') => `<g filter="url(#${k}-lit)">${extra}<path d="${d}" fill="${a.color}"${fill}${tf()}/></g>`
    const sombraDe = (inner) => (s ? `<g filter="url(#${k}-sh)">${inner}</g>` : '')

    const foto = () => {
        if (!g.foto) return ''
        // El hueco volteado (la foto en sí no se voltea).
        const h = { ...g.foto, x: espejo.x ? W - g.foto.x - g.foto.w : g.foto.x, y: espejo.y ? H - g.foto.y - g.foto.h : g.foto.y }
        const img = it?.foto
            ? (() => { const r = rectFoto(h, encuadreFigura(it), Number(it.fotoAr)); return `<image href="${esc(it.foto)}" x="${n(r.x)}" y="${n(r.y)}" width="${n(r.w)}" height="${n(r.h)}" preserveAspectRatio="${r.exacta ? 'none' : 'xMidYMid slice'}"/>` })()
            : `<rect x="${h.x}" y="${h.y}" width="${h.w}" height="${h.h}" fill="#D9D0BF"/>`
        return `<g clip-path="url(#${k}-foto)">${img}</g>`
            + (!it?.foto && edicion ? `<text x="${n(h.x + h.w / 2)}" y="${n(f.id === 'sobreAbierto' ? (espejo.y ? H - 300 : 300) : h.y + h.h / 2)}" text-anchor="middle" dominant-baseline="middle" font-family="sans-serif" font-size="30" fill="#6E6553">Foto</text>` : '')
    }

    // Líneas grabadas: surco con su sombra arriba-izq. y filo de luz abajo-der.
    const lineas = (g.lineas ?? []).map((l) => {
        const estilo = a.lineaEstilo ?? (l.punteada ? 'puntos' : 'solida')
        const dash = estilo === 'puntos' ? ' stroke-dasharray="0.5 6" stroke-linecap="round"'
            : estilo === 'guiones' ? ' stroke-dasharray="10 7" stroke-linecap="round"' : ''
        const op = opLinea
        return `<path d="${l.d}" fill="none" stroke="#000" stroke-opacity="${n(op * (0.2 + 0.4 * t) * 100) / 100}" stroke-width="2"${tf('translate(-0.8 -0.8)')}${dash}/>`
            + `<path d="${l.d}" fill="none" stroke="#fff" stroke-opacity="${n(op * 0.22 * t * 100) / 100}" stroke-width="1.6"${tf('translate(0.9 0.9)')}${dash}/>`
            + `<path d="${l.d}" fill="none" stroke="${a.line}" stroke-opacity="${op}" stroke-width="1.5"${tf()}${dash}/>`
    }).join('')

    const sombreados = (g.encima ?? []).map((e) => `<path d="${e.d}" fill="${e.c}" fill-opacity="${e.o}" clip-path="url(#${k}-clip)"${tf()}/>`).join('')
    const pliegues = (lista, clip) => (lista ?? []).map((d) => `<path d="${d}" fill="none" stroke="#000" stroke-opacity="${n((0.12 + 0.2 * t) * 100) / 100}" stroke-width="2.2" clip-path="url(#${clip})"${tf()}/>`
        + `<path d="${d}" fill="none" stroke="#fff" stroke-opacity="${n(14 * t) / 100}" stroke-width="1"${tf('translate(0 1.6)')} clip-path="url(#${clip})"/>`).join('')
    // Capa encima (solapa): sombra difusa sobre el cuerpo y su propio relieve.
    const capas = (g.capas ?? []).map((c) => `<path d="${c.d}" fill="#000" fill-opacity="${n((0.18 + 0.3 * s) * 100) / 100}" filter="url(#${k}-blur)"${tf(`translate(0 ${c.sombraY ?? 6})`)} clip-path="url(#${k}-clip)"/>`
        + `${pieza(c.d)}<path d="${c.d}" fill="url(#${k}-luz)"${tf()}/>`).join('')
    const abajo = (g.abajo ?? []).map((e) => `<path d="${e.d}" fill="${e.c}" fill-opacity="${e.o}"${tf()}/>`).join('')

    let cuerpo
    if (g.bolsillo) {
        // Sobre abierto: sobre y solapa → forro con foto → bolsillo (con su sombra) → lacre.
        const r = 46
        cuerpo = sombraDe(`<path d="${g.sil}"${tf()}/>`) + pieza(g.sil) + luz(`${k}-clip`) + sombreados + foto()
            + `<path d="${g.bolsillo}" fill="#000" fill-opacity="${n((0.2 + 0.3 * s) * 100) / 100}" filter="url(#${k}-blur)"${tf('translate(0 -3)')}/>`
            + pieza(g.bolsillo) + luz(`${k}-clip2`) + pliegues(g.pliegues, `${k}-clip2`)
            + (a.sello ? lacreSvg(`${k}-s`, a.colorSello, null, { tono: a.selloTono, sombra: a.selloSombra, tx: { on: a.selloTextura, img: a.selloTexturaImg, op: a.selloTexturaOp, blend: a.selloTexturaBlend } }, 300 - r, espejo.y ? H - 600 - r : 600 - r, r / 150) : '')
    } else {
        cuerpo = foto() + sombraDe(`${abajo}<path d="${g.sil}"${fill}${tf()}/>`)
            + pieza(g.sil, abajo) + luz(`${k}-clip`) + sombreados + pliegues(g.pliegues, `${k}-clip`) + capas + lineas
    }
    return `${abre}<defs>${defs.join('')}</defs>${cuerpo}</svg>`
}
