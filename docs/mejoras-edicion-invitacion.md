# Mejoras en la edición de invitación

Todo lo que va en la rama `claude/stickers-exactos` (diciembre 2026), en dos PR que se despliegan en este orden:

1. **iattend-events**: https://github.com/serranxxx/iattend-events/pull/3. Es la pieza: lo que ve el invitado y el iframe del editor.
2. **iattend-vite**: https://github.com/serranxxx/iattend-vite/pull/10. Es el editor.

Si vite sale antes que events, el editor manda datos que la pieza vieja todavía no sabe pintar: encuadres, figuras, espacios en blanco, estilos de los textos sueltos, el nombre de la Mesa de regalos. Nada se rompe, pero no se ven.

No hay migraciones: todo vive en `invitations.data` (JSON) o en el `localStorage` del navegador.

Partes:
- **Parte 1**: el primer commit.
- **Parte 2**: el segundo commit (encuadre, figuras, espacio en blanco, Guardar).
- **Parte 3**: los ajustes del 19 de diciembre (figuras realistas, Mesa de regalos, textos sueltos, arreglos).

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

## Parte 2 · Segundo commit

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

## Parte 3 · Ajustes del 19 de diciembre

### 8. Figuras más realistas
- **Luz y sombra**: más relieve y sombra en todas las figuras. El papel rasgado ahora es blanco.
- **Voltear**: se voltea dentro del SVG, sin perder la luz ni la textura del sello. Chrome pinta en negro los filtros de luz de un SVG bajo un espejo o un giro de CSS. Por eso las piezas que giran 180° van sin filtro.
- **Foto de la figura**: se recorta con los mismos gestos que las demás fotos (`EncuadreBar` + `EncuadreActivo`), guardada en `decorations.<sección>.<i>.frames`. Su proporción va en `fotoAr` para que el encuadre sea exacto. Ya no se recorta con sliders.
- **Subidos se queda eligiendo**: al poner la foto de una figura, cada clic en Subidos la cambia, hasta cerrar el aviso.
- **Menú de Figuras**: las muestras salen con los colores de la invitación. Va antes de Íconos en Elementos.
- **En la pieza**: "+ Separador" y "+ Espacio en blanco" van en una sola fila.
- `figuras.js` exporta `MATERIAL`, `filtroRelieve`, `filtroSombra`, `gradLuz` y `lacreSvg`, que también usa la Mesa de regalos. Sigue **idéntico** en vite y en events.

### 9. Mesa de regalos con luz y sombra
Archivo nuevo en events: `components/Invitation/Gifts/luzRegalos.ts`. Arma cada pieza como SVG con los filtros de luz de las figuras.
- **Sobre (1c)**: cuerpo, solapa y sello de lacre (`sobreSvg`, `solapaSvg`, `selloSvg`). Las esquinas de arriba del cuerpo son rectas para que la solapa abierta empalme recta.
- **Caja (1h)**: caja y tapa con listón satinado y moño (`cajaSvg`, `tapaSvg`).
- **Cartera (1a)** (`Wallet.tsx`): funda y bolsillo en SVG (`carteraSvg`, `bolsilloSvg`), medidos con un ResizeObserver. Radios: funda 26, costura 21, hueco 17 y bolsillo 18. Solo lleva el título, con relieve; se quitó el subtítulo.
- **Nombre**: alineado a la izquierda (antes quedaba cargado a la derecha), con relieve (`relieveTexto`: sombra abajo a la derecha y una luz leve arriba a la izquierda).
- Se quitó el subtítulo "Tarjetas de regalo".

### 10. Lluvia de sobres (estilo 1l)
Sexto estilo de la Mesa de regalos. En el selector va como "Lluvia de sobres" (`GiftStylePicker.jsx`, con su muestra).
- **Cómo se ve**: al abrir el sobre caen 42 sobrecitos desde arriba de la pantalla, durante unos 5 s (`LluviaSobres.tsx` + `.module.css`: portal en `<body>`, sin puntero).
- **Colores**: los sobrecitos usan los colores de la paleta (primary, secondary, accent y actions, sin repetir).
- **Tarjeta**: una tira de papel mate (`tiraSvg`) queda a medias dentro del sobre, con el título y los nombres.
- **Cada toque vuelve a llover**: el sobre no se cierra. Tocarlo otra vez, o tocar el botón, repite la lluvia.
- Con "reducir movimiento" no llueve.
- No lleva "+ Tarjeta": funciona sin tarjetas.
- Textos: `envelopeRain` en `invitation_ui_es.ts`.

### 11. Nombre editable de la Mesa de regalos
- El nombre de sobre, caja, cartera y lluvia se escribe directo en la pieza (`EditableText` con la ruta `gifts.names`).
- Sin valor propio usa el nombre de la portada. Si se cambia, queda propio y ya no sigue a la portada.
- **Estilo**: al tocarlo sale la barra de texto completa (tipografía, tamaño, color, negrita, cursiva, alineación, espaciado…). Se guarda en `text_styles['gifts.names']`.
- Va siempre con estilo propio, sin el candado de "todos los textos": en vite, `textoPropio` de `EditorWorkspace`. El relieve se conserva.
- **Dato**: `gifts.names` (tipo `GiftsSection.names`).

### 12. Textos sueltos (elemento `kind: 'text'`)
**Escribir sin perder el texto**
- Mientras se escribe, React ya no controla el texto: un cambio de color o de tamaño lo reconciliaba y lo dejaba vacío o en el texto de muestra.
- Lo último que se escribió gana sobre una copia atrasada del editor hasta que el editor lo regresa (`escritos` en `SectionLayer.tsx`). También al estirar, girar o mover sin salir antes.
- Al entrar a escribir, la pieza ya no se recorre (`focus({ preventScroll: true })`).

**Tamaño del recuadro**
- Las esquinas escalan el recuadro y la letra juntos.
- Las **asas de los lados** (como en Canva) cambian solo el ancho del recuadro; la letra se queda. Así un nombre largo cabe en una línea.
- **Dato**: `fs` = tamaño de la letra en % del ancho de la pieza. Sin `fs`, la letra sale del ancho como antes (`w × factor`: título 0.16, subtítulo 0.1, cuerpo 0.06).

**Barra en dos modos: Texto y Objeto** (Propuesta B, elegida por Alberto)
- A la izquierda va un selector **Texto | Objeto** (pastilla gris `#EDEBE6` con la opción activa en blanco) que cambia toda la fila.
- Arranca en Texto y se recuerda mientras siga elegido el mismo elemento.
- **Texto**: la misma barra de texto de los demás textos (`TextBar embebida`): tipografía, tamaño − / +, color, negrita, cursiva, subrayado, tachado, mayúsculas, alineación, espaciado / interlineado / grosor.
- **Objeto**: voltear H · V | Fundir · Transparencia ▾ · Efecto ▾ | Capas | Bloquear · Duplicar | Eliminar.
- **Datos**: `font` (tipografía), `color`, `fs` (tamaño; en la barra son px a 390 = `fs × 3.9`), `tx` (negrita, cursiva, subrayado, tachado, mayúsculas, espaciado, interlineado y `align`). La transparencia es la `opacity` del elemento.
- **Código**:
  - vite: `tsElemento` en `EditorWorkspace.jsx` (el adaptador de la barra); `ElementBar` con prop `prefijo` y `modoBarra`; `TextBar` con props `embebida` y `ts.sinOpacidad`.
  - events: `fontExtras(it.tx)` en `SectionLayer.tsx`.
- Las barras de solo texto y de solo sticker no cambian.

**Fundir y Efecto**
- **Fundir** (`blend: true`): `mix-blend-mode: multiply`, igual que las fotos, stickers y figuras. El texto va al plano de mezcla.
- **Efecto → Grabado** (`efecto: 'embossed'`, `efectoFuerza` 10–100, sin valor 50): el mismo relieve que los nombres de la Mesa de regalos, en em para que siga el tamaño de la letra. En 50 queda igual al de la mesa de regalos (`efectoTexto` en `SectionLayer.tsx`).

**Tocar un elemento ya no salta al inicio del módulo**
- El clic de un elemento (o de su recuadro) ya no elige también su módulo. Elegir el módulo movía la pieza al inicio de la sección.
- Tocar el módulo sigue funcionando igual.

### 13. Arreglos
- **Recortar fotos de Actividades / destinos**: con el detalle abierto, la misma foto está en la tarjeta de la lista (debajo) y en el detalle (encima). El recorte agarraba la de abajo y el marco salía flotando. Ahora `EncuadreActivo` elige, entre las visibles, la que está más arriba en el punto (`elementsFromPoint`).
- **Galería y dresscode**: "Agregar imagen" deja Subidos en modo elegir; cada clic agrega otra foto hasta cerrar el aviso o cambiar de barra o de elemento (`mediaSider.open({ persistente: true })` + `soltarPersistente`).
- **Aviso al recargar**: con cambios sin guardar, recargar o cerrar la pestaña pide confirmación del navegador (`beforeunload` en `BuildPage.jsx`). Antes se perdían en silencio, porque el autoguardado viene apagado.

---

## Mensajes entre el editor y la pieza

| Mensaje | Dirección | Para qué |
|---|---|---|
| `HOST_ENCUADRE` | editor → pieza | Empezar a encuadrar una foto (`path`, `src`). |
| `REMOTE_ENCUADRE` | pieza → editor | Nuevo encuadre (un paso de deshacer por gesto). |
| `REMOTE_ENCUADRE_FIN` | pieza → editor | Terminar (`cancelar: true` = regresar al de antes). |
| `REMOTE_GUARDAR` | pieza → editor | ⌘S con el foco en la pieza. |
| `REMOTE_ZOOM` / `REMOTE_TABLERO` / `REMOTE_CERCA` | pieza → editor | Estado del modo Acercar. |
| `REMOTE_LAYERS_EXACTA` | pieza → editor | Convertir elementos del formato viejo al exacto. |
| `REMOTE_TEXT_FIELD` | pieza → editor | Se tocó un texto editable (abre su barra de texto; también `gifts.names`). |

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
- `src/components/Invitation/Gifts/luzRegalos.ts`, `Gifts/LluviaSobres.tsx` + `.module.css`
- Del primer commit: `layout/Lienzo.tsx`, `helpers/posicionElemento.ts`, `helpers/recorte.ts`, `helpers/letreros.ts`, `Itinerary/MomentFields.tsx`

## Datos nuevos de hoy (en `invitations.data`)
- `gifts.style = '1l'` (Lluvia de sobres) y `gifts.names`.
- `text_styles['gifts.names']`.
- En un texto suelto: `fs`, `tx`, `efecto`, `efectoFuerza`, `blend`.

## Archivos gemelos (cambiar los dos)
- `vite Editor/figuras.js` ↔ `events helpers/figuras.js` (idénticos, copiar).
- `vite Editor/encuadre.js` ↔ `events helpers/encuadre.tsx`.
- `vite Editor/recorte.js` ↔ `events helpers/recorte.ts`.
- Factores de tamaño del texto suelto (`title 0.16 · subtitle 0.1 · body 0.06`): `tsElemento` en vite `EditorWorkspace.jsx` ↔ `TEXT_FACTOR` en events `SectionLayer.tsx`.
- Relieve del Grabado: `relieveTexto` (events `luzRegalos.ts`) ↔ `efectoTexto` (events `SectionLayer.tsx`) ↔ la muestra `.efectoMuestra` (vite `ElementBar.module.css`).

## Pruebas
- `npm run build` de vite y ESLint de los archivos tocados, sin errores. `tsc` de events, limpio.
- Probado en el editor local (vite :3001 con la pieza de events :3000), en una página de prueba con datos de ejemplo: encuadre, separador, mezcla, barras, figuras (niveles de Ajustes, Líneas, Textura y Sello; Esc regresa un nivel), espacio en blanco con fondo y elementos dentro.
- Hoy, en páginas de prueba de events con datos reales de Supabase (invitación de prueba) y un simulador del editor que regresa cada cambio a la pieza:
  - Mesa de regalos: sobre, caja, cartera y lluvia; los colores, repetir la lluvia, el papel mate.
  - Recorte en el detalle de destinos.
  - Textos sueltos: escribir y luego estirar o cambiar el color; asas laterales; estilos de `tx`; Grabado.
  - Tocar un elemento ya no elige el módulo.
  - El nombre de la Mesa de regalos editable con su estilo.
- **No probado**:
  - Dentro del editor real, porque necesita la sesión de Alberto: la barra Texto / Objeto, el botón Efecto y Subidos persistente.
  - En un iPad real.

## Pendientes
- **Color de los títulos de Itinerario y Personas que se pierde al refrescar** (en investigación):
  - En Supabase, el último guardado no trae ese color: el color general de los títulos es el de Textos (`#3D3B26`) y `text_styles` solo tiene `gifts.names`.
  - Revisado y bien: el guardado manda la invitación completa, `update-data` la escribe tal cual y la pieza pinta los dos tipos de color.
  - Formas en que se pierde hoy:
    1. Refrescar sin guardar. Ya avisa el navegador.
    2. Cambiar el color de Textos o aplicar una paleta sugerida. Por diseño, los títulos regresan al color de Textos.
  - Falta que Alberto diga si usa el candado abierto o cerrado, si guarda antes de refrescar y si toca la paleta después.
- Elegir otra vez la barra Texto / Objeto al cambiar de elemento: hoy vuelve a Texto (confirmar con Alberto si se prefiere recordar el último modo).
- Figuras: mover el encuadre de la foto con gestos sobre la pieza (hoy solo con sliders).
- Mezcla: entre fotos con y sin mezcla, el orden de Capas puede no respetarse (limitación de CSS).
