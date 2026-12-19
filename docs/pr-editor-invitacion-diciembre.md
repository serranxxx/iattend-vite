# PR "Editor de la invitación" (diciembre 2026)

Todo lo que va en la rama `claude/stickers-exactos`, en dos PR que se despliegan en este orden:

1. **iattend-events** — https://github.com/serranxxx/iattend-events/pull/3 (la pieza: lo que ve el invitado y el iframe del editor).
2. **iattend-vite** — https://github.com/serranxxx/iattend-vite/pull/10 (el editor).

Si vite sale antes que events, el editor manda datos que la pieza vieja todavía no sabe pintar (encuadres, figuras, espacios en blanco). Nada se rompe, pero no se ven.

No hay migraciones: todo vive en `invitations.data` (JSON) o en el `localStorage` del navegador.

---

## Parte 1 · Primer commit (ya estaba en los PR)

### Stickers en su lugar exacto
- **Lienzo de 390 escalado** (events `layout/Lienzo.tsx`): la invitación se arma a 390 px y se escala (máximo 1.3). Así un sticker cae en el mismo punto en cualquier pantalla. La portada ocupa todo el ancho; antes, en iPad vertical, quedaba como franja al centro.
- **Posición exacta**: `y` va en % del **ancho** con `u: 'w'`; en la portada, además `anc` (arriba / centro / abajo). Los elementos con el formato viejo (sin `u`) se convierten solos al abrir el editor (`REMOTE_LAYERS_EXACTA`). Reglas: events `helpers/posicionElemento.ts`.
- **Táctil** (events `helpers/toque.ts`): deslizar es scroll, solo lo elegido se arrastra.

### Editor
- **Barra del elemento**: Bloquear, Duplicar, Eliminar y orden de capas, arriba de la pieza.
- **iPad, tablero fijo**: la pieza no se mueve y se ajusta sola a la pantalla. Se quitó el botón de zoom.
- **Acercar** (dock): la invitación como hoja con zoom de 50 a 400 % dentro del iframe (events `app/host/useCerca.ts`, vite `Editor/cercaContext.js`). Capas se queda a la vista. Entra y sale con una transición de 620 ms.
- **Pantalla completa**: esconde el header del dashboard.
- **Riel agrupado**: Diseño · Recursos · Gestión, y "Usar mi PDF" al final.
- **Arrastrar fotos** de Fotos o Subidos a la pieza, como stickers.
- **Recortar fotos sueltas** (`RecorteBar.jsx`, `Editor/recorte.js` + events `helpers/recorte.ts`): `crop: { ar, z, x, y }`. También **esquinas redondeadas** (`radius`).
- **Espacio entre módulos** (panel Diseño, bloque 4): `generals.module_gap`, 0–160 px, sin valor 44. Va como margen, nunca como padding, para no mover los elementos sueltos.
- **Títulos del itinerario** y otros textos editables en la pieza, con placeholders.
- **⌘S / Ctrl+S** = Publicar (Escribir en Administración), solo con cambios. Con el foco en la pieza llega por `REMOTE_GUARDAR`.
- **Ver en vivo**: el panel Diseño se queda abierto y los cambios se ven al momento (`enVivo: true`).

---

## Parte 2 · Lo nuevo de este commit

### 1. Recortar todas las fotos de la invitación (encuadre)
Zoom + encuadre sin cambiar la forma de la foto. Aplica a separadores, Cita, el fondo de cada módulo, dresscode, galería (todos sus estilos), momentos del itinerario, destinos y portada.

- **Botón Recortar (✂)** en la barra de cada foto (`BotonRecortar` en `EncuadreBar.jsx`). En dresscode, galería y portada, la miniatura elegida.
- **Dato**: junto a la imagen, `frames = { [url]: { z, x, y } }`. Rutas: `cover.image.frames`, `quote.image.frames`, `<módulo>.dynamic_background.frames`, `<módulo>.dynamic_separator.image.frames`, `dresscode.frames`, `gallery.frames`, `itinerary.object.N.frames`, `destinations.cards.N.frames` (Familia = `people`). Cambiar la foto la deja sin encuadre.
- **Reglas**: vite `Editor/encuadre.js` y su gemela events `helpers/encuadre.tsx` (`estiloEncuadre` para `<img>` / `<video>`, `FondoFoto` para fondos, `attrsEncuadre` marca el recuadro con `data-encuadre`).
- **Gestos en la pieza** (events `app/host/EncuadreActivo.tsx`): arrastrar = mover; rueda o dos dedos = zoom 1–5. La pista "Arrastra para mover · rueda para zoom" va sobre la foto y lo que queda fuera se ve tenue. Esc cancela (regresa el encuadre con que se abrió); Listo, Enter o tocar fuera guardan. Cada gesto es un paso de deshacer.
- **Protocolo**: `HOST_ENCUADRE { path, src }` → `REMOTE_ENCUADRE { path, src, e, inicio }` / `REMOTE_ENCUADRE_FIN { cancelar? }`.
- **Barra `EncuadreBar`**: zoom, Restablecer, Listo. Va antes que las demás barras; mientras está abierta, tocar la pieza no suelta la foto (`EditCanvas retener`).
- Los stickers siguen con su propio recorte (`RecorteBar`), que sí cambia la proporción.

### 2. Imagen del separador
Lo pinta events `ModuleSeparator.tsx`. Datos en `<módulo>.dynamic_separator.image`:
- **Forma** (`ar` = alto / ancho): Libre · Original · 1:1 · 4:5 · 3:4 · 9:16 · 4:3 · 16:9. En **Libre**: Ancho (`width`, 40–100 %) y Alto (`height`, px). Un aspecto fijo pone `width` en 100.
- **Tamaño** (`size`, 20–100 %, sin valor 100): el recuadro conserva su espacio y la imagen se achica al centro.
- **Esquinas** (`radius`, px; sin valor 8): rectas · suaves · redondas + radio exacto.

### 3. Combinar con el fondo (multiply)
Siempre `mix-blend-mode: multiply`, con interruptor y opacidad.
- **Fotos de los módulos**: botón ⊘ (`BotonMezcla`) junto a Recortar. En la barra de fondo y en Cita, `ControlesMezcla` dentro de su menú. Se guarda en la misma entrada del encuadre: `frames[url].m` = opacidad 0.1–1 (sin `m` = normal). Al recortar se conserva `m`.
- **Stickers, vectores y figuras**: `blend: true` (botón **Fundir**, prop `conFundir` del `ElementBar`) con su `opacity` de siempre. Los Pops no lo pintan.
- **Detalle técnico**: un ancestro con `z-index` aísla la mezcla. Por eso el separador va sin z-index cuando la lleva, y en `SectionLayer` las fotos con `blend` van en el plano `.clipMezcla` (cada una con su propio z-index). Entre fotos con y sin mezcla, el orden de Capas puede no respetarse.

### 4. Barras rediseñadas (separador y sticker)
Lenguaje común: solo íconos con su nombre en tooltip y un punto morado en lo que ya se cambió.
- **Piezas compartidas**: `PageSections/barraAjustes.jsx` (`Btn`, `Punto`, `Mini`, `MiniSlider`, `Esquina`, `Desliza`, `Flecha`, `AquiEstas`) y `useAnchoSuave.js`, que anima el ancho de la barra al crecer o encogerse (WAAPI) y, si otra barra se acaba de ir, parte de su ancho.
- **Separador** (`SeparatorBar`): Vector / Imagen · miniatura · Recortar · Forma · Tamaño ▾ · Esquinas · Fondo ▾ ("Fundir con el papel" + Fuerza) · ojo.
- **Sticker** (`ElementBar`): Recortar · Esquinas | Voltear H · V | Fundir · Transparencia ▾ | Capas | Bloquear · Duplicar | Eliminar.
- **Modos que transforman la barra** hasta Listo / Enter / Esc: Esquinas, Capas (Al frente · Subir · Bajar · Detrás), Forma y Recortar. A la izquierda queda solo el ícono del ajuste.
- **Vectores**: Fundir y Transparencia también en la barra (la hoja de Grosor del trazo ya no tiene transparencia).

### 5. Guardar y autoguardado
Handoff "Botón Guardar". `Header/BotonGuardar.jsx` + `.module.css`; lógica en `BuildPage`.
- Publicar / Escribir es una sola píldora **Guardar**, de 30 px (el alto de los demás botones del header). Estados: Sin guardar · Guardando · Guardado · Autoguardando · Autoguardado activo · Reintentar.
- Desde Guardado o Autoguardado activo, tocarla abre el desplegable "Guardar automáticamente" (switch).
- El **autoguardado** es opcional y viene apagado, porque guardar = publicar (los invitados lo ven y queda una versión en `invitation_versions`). Se recuerda en `localStorage` `iattend_autoguardado_invitacion` y también corre en el editor del celular.
- **Cuándo guarda**: 5 s después del último cambio, a lo más 30 s editando sin parar. Encenderlo con cambios guarda ya. Si se edita mientras guarda, vuelve a guardar al terminar. Tras un error no reintenta solo.
- Con traducciones y textos cambiados **no** se autoguarda (eso lo decide el aviso de Publicar).
- Los pases de Wallet se refrescan 60 s después del último autoguardado (y al salir), no en cada uno.
- Textos en `build_save.*`.

### 6. Figuras (Elementos → Figuras)
Handoff "Figuras para invitación". Solo la invitación (`ElementsPanel conFiguras`), después de Vectores.
- **12 SVG sin texto**: placa ornamental, etiqueta festoneada, placa cóncava, sobre cerrado, sobre abierto con forro, sello de lacre, medallón, ventana en arco, papel rasgado, etiqueta colgante, insignia y boleto.
- **Elemento** `kind: 'figura'` en `decorations.<sección>` con: `fig`, `color`, `line`, `tono` (relieve) y `sombra` (0–100), `lineas`, `lineaEstilo` (sin valor = las de la figura · `solida` · `guiones` · `puntos`), `lineaOp` (0–100, 90), `textura` (`false` = ninguna; sin `texturaImg` = grano; con `texturaId` / `texturaImg` / `texturaBlend` = una de tus texturas en mosaico), `texturaOp` (30), `blend`.
- **Figuras con hueco** (sobre abierto, medallón, arco): `foto` + `frame { z, x, y }`. Sin foto, el editor dice "Foto"; publicada, solo el fondo.
- **Sello del sobre abierto**: `sello`, `colorSello` y su propio relieve, sombra y textura (`selloTono`, `selloSombra`, `selloTextura*`), dibujado por `selloSvg`.
- **El SVG** lo arma `figuraSvg` de vite `modules/Editor/figuras.js`, **idéntico** a events `src/helpers/figuras.js` (copiar al cambiar). Los ids llevan el id del elemento para no chocar.
- **Sin parpadeo**: events `SectionLayer/FiguraSvg.tsx` solo cambia atributos cuando la estructura del SVG no cambia. Rehacerlo entero recargaba las imágenes y parpadeaba al mover un color.
- **Barra** (`ElementBar`): Color (con 4 sugerencias del handoff), Color de las líneas, Ajustes y Sello como **niveles de la barra**, sin panel flotante (handoff "Relieve, sombra y textura sin tapar la invitación"):
  - **Ajustes**: Relieve ▾ · Sombra ▾ · Líneas › · Textura ›.
  - **Líneas**: Sin líneas · Original · Continua · Guiones · Puntos · Opacidad ▾.
  - **Textura**: ninguna · grano · tus texturas en miniaturas que se desplazan de lado · Intensidad ▾.
  - **Sello**: mostrar · color · Relieve ▾ · Sombra ▾ · Textura ›.
  - ‹ y Esc regresan un nivel (`PADRE`); Listo y Enter cierran.
  - Foto + encuadre con sliders (zoom, horizontal, vertical); todavía sin gestos sobre la pieza.

### 7. Espacio en blanco
Debajo del separador de cada módulo.
- **Dato**: `<módulo>.espacio = { active, height, fondo }` (px de la pieza; Familia = `people`).
- **En la pieza** (events `espacioAfter` en `Invitation.tsx`): es una zona propia, `espacio_<sección>`, donde se pueden soltar elementos (`decorations.espacio_<sección>`). Sin espacio, el recuadro "+ Espacio en blanco" lo crea con 160 px.
- **Al elegirlo** (`BuildPage` lo guarda en `espacioElegido`, porque no es un módulo del menú), sale la barra `EspacioBar.jsx`:
  - **Fondo**: el mismo de los módulos (color, textura o foto), con `ModuleBar soloFondo fondo={['espacio','fondo']}`; lo pinta `ModuleBackdrop`.
  - **Alto**: 24–800 px.
  - **Quitar**: lo borra junto con sus elementos.
- En Capas, sus elementos van al final de su módulo.

---

## Mensajes nuevos entre el editor y la pieza

| Mensaje | Dirección | Para qué |
|---|---|---|
| `HOST_ENCUADRE` | editor → pieza | Empezar a encuadrar una foto (`path`, `src`). |
| `REMOTE_ENCUADRE` | pieza → editor | Nuevo encuadre (un paso de deshacer por gesto). |
| `REMOTE_ENCUADRE_FIN` | pieza → editor | Terminar (`cancelar: true` = regresar al de antes). |
| `REMOTE_GUARDAR` | pieza → editor | ⌘S con el foco en la pieza. |
| `REMOTE_ZOOM` / `REMOTE_TABLERO` / `REMOTE_CERCA` | pieza → editor | Estado del modo Acercar. |
| `REMOTE_LAYERS_EXACTA` | pieza → editor | Convertir elementos del formato viejo al exacto. |

## Archivos nuevos

**iattend-vite**
- `src/modules/Editor/encuadre.js`, `src/modules/Editor/figuras.js`
- `src/modules/Header/BotonGuardar.jsx` + `.module.css`
- `src/modules/Invitation/Build/PageSections/EncuadreBar.jsx`, `EspacioBar.jsx`, `barraAjustes.jsx`, `useAnchoSuave.js`
- Del primer commit: `Editor/cercaContext.js`, `Editor/moverCapa.js`, `Editor/recorte.js`, `PageSections/RecorteBar.jsx`

**iattend-events**
- `src/app/host/EncuadreActivo.tsx`
- `src/helpers/encuadre.tsx`, `src/helpers/figuras.js`
- `src/components/Invitation/SectionLayer/FiguraSvg.tsx`
- Del primer commit: `layout/Lienzo.tsx`, `helpers/posicionElemento.ts`, `helpers/recorte.ts`, `helpers/letreros.ts`, `Itinerary/MomentFields.tsx`

## Archivos gemelos (cambiar los dos)
- `vite Editor/figuras.js` ↔ `events helpers/figuras.js` (idénticos, copiar).
- `vite Editor/encuadre.js` ↔ `events helpers/encuadre.tsx`.
- `vite Editor/recorte.js` ↔ `events helpers/recorte.ts`.

## Pruebas
- `npm run build` de vite y ESLint de los archivos tocados, sin errores. `tsc` de events, limpio.
- Probado en el editor local (vite :3001 con la pieza de events :3000), en una página de prueba con datos de ejemplo: encuadre, separador, mezcla, barras, figuras (niveles de Ajustes, Líneas, Textura y Sello; Esc regresa un nivel), espacio en blanco con fondo y elementos dentro.
- **No probado**: en un iPad real ni con una invitación real publicada.

## Pendientes
- Figuras: mover el encuadre de la foto con gestos sobre la pieza (hoy solo con sliders).
- Mezcla: entre fotos con y sin mezcla, el orden de Capas puede no respetarse (limitación de CSS).
