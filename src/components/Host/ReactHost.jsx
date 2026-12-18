// ReactHost.jsx
import { useEffect, useMemo, useRef } from "react";

// Remoto (Next): producción por defecto; en local, VITE_IATTEND_EVENTS_URL
// (http://localhost:3000 en .env.local) — igual que SideEventHost y
// SaveTheDateHost.
const EVENTS_URL = import.meta.env.VITE_IATTEND_EVENTS_URL || "https://www.iattend.events";

// Dominios permitidos del remoto (Next)
const ALLOWED_ORIGINS = new Set([
  "https://www.iattend.events",
  "https://iattend.events",
  "http://localhost:3000",
  new URL(EVENTS_URL).origin,
]);


export default function ReactHost({
  config, onHide, screens, scrollToSection, onSectionChange, textureOverride, fontOverride, activeLang,
  // Se llama una vez cuando el remoto avisa que ya cargó (REMOTE_READY). El
  // onboarding lo usa para quitar la portada de carga.
  onReady,
  // Modo edición (EditCanvas): la pieza marca cada módulo como zona tocable y
  // avisa cuál se eligió (REMOTE_SELECT_SECTION) y qué texto se escribió
  // encima (REMOTE_FIELD_CHANGE). Ver docs/entorno-edicion.md.
  editMode = false,
  selectedSection = null,
  // Editor de escritorio con barra de texto: la pieza no muestra sus "T".
  textBar = false,
  // Editor del celular: la pieza agranda sus botones de edición ("Cambiar
  // fondo") a la medida del dedo (iattend-events HostClient → html[data-edit-movil]).
  editMovil = false,
  // "Ver en vivo" → Confirmado: la pieza usa un invitado de ejemplo ya
  // confirmado (iattend-events Invitation `vistaConfirmada`).
  vistaConfirmada = false,
  // Plan de la invitación (solo "Ver en vivo"): la pieza pinta lo del plan
  // (dock Pro, barra Lite) como la ve el invitado.
  plan = null,
  onSelectSection,
  onFieldChange,
  // La pieza pidió abrir la herramienta de una parte (tipografía del título)
  // y dice dónde está su botón, en px de la pieza.
  onFieldTool,
  // La pieza soltó la parte elegida de la portada sin elegir otra cosa.
  onClearField,
  // Se tocó cualquier parte de la pieza (para cerrar popovers del editor).
  onPiecePointerDown,
  // Sube cada vez que se toca el tablero fuera de la pieza: la pieza suelta
  // los bloques elegidos (título, fecha…).
  deselectSignal = 0,
  // { section, n }: lleva la pieza a esa sección aunque ya sea la actual
  // (p. ej. después de mover un módulo en la lista de orden). `n` cambia en
  // cada pedido para que se repita.
  scrollRequest = null,
  // Herramienta Dibujar (EditorWorkspace): "pincel" | "seleccion" | null
  // (html[data-dibujo] en la pieza) y `completa` = alto de una pantalla (px)
  // para pintar la invitación a todo su largo. `onAltura(px)` recibe el alto
  // de la pieza (REMOTE_HEIGHT) y `onDibujo(cambio)` cada trazo guardado
  // (REMOTE_DIBUJO: { cambios: { sección: lista }, tipo, id, section }).
  dibujo = null,
  completa = null,
  // Alto de una pantalla (px) para la portada aunque el iframe mida menos: el
  // modo Acercar del editor enseña una ventana más corta de la misma pieza.
  pantalla = null,
  // Modo Acercar (Editor/cercaContext.js): { z, min, max, aire, n } o null. La
  // pieza avisa el zoom al pellizcar (REMOTE_ZOOM) y los toques fuera de la
  // invitación (REMOTE_TABLERO).
  cerca = null,
  onCercaZoom,
  onCercaFase,
  onTablero,
  // Invitación en PDF → Diseño → Edición avanzada: en lugar de la pieza, el
  // remoto pinta el dock (o el CONFIRMAR de Lite) para usarlo con los colores
  // elegidos (iattend-events components/InvitacionPdf/MuestrarioPdf.tsx).
  // Valor = la página que se edita ('dock', 'pases', 'lia'…); false = la pieza.
  muestrario = false,
  // El remoto avisa qué pieza del muestrario se tocó (REMOTE_ESTILO_SLOT):
  // (sección, fila) para abrirla en el panel.
  onEstiloSlot,
  onAltura,
  onDibujo,
}) {
  const iframeRef = useRef(null);
  const lastSentHashRef = useRef("");
  const lastSentSectionRef = useRef(null);
  const lastReceivedSectionRef = useRef(null);
  const onSectionChangeRef = useRef(onSectionChange);
  const isFirstScrollRef = useRef(true);

  const onReadyRef = useRef(onReady);
  const onAlturaRef = useRef(onAltura);
  useEffect(() => { onAlturaRef.current = onAltura; }, [onAltura]);
  const onEstiloSlotRef = useRef(onEstiloSlot);
  useEffect(() => { onEstiloSlotRef.current = onEstiloSlot; }, [onEstiloSlot]);
  const tableroRef = useRef({});
  useEffect(() => { tableroRef.current = { onCercaZoom, onCercaFase, onTablero }; });
  const onDibujoRef = useRef(onDibujo);
  useEffect(() => { onDibujoRef.current = onDibujo; }, [onDibujo]);
  const onSelectSectionRef = useRef(onSelectSection);
  const onFieldChangeRef = useRef(onFieldChange);
  const onFieldToolRef = useRef(onFieldTool);
  useEffect(() => { onFieldToolRef.current = onFieldTool; }, [onFieldTool]);
  const onClearFieldRef = useRef(onClearField);
  useEffect(() => { onClearFieldRef.current = onClearField; }, [onClearField]);
  const onPiecePointerDownRef = useRef(onPiecePointerDown);
  useEffect(() => { onPiecePointerDownRef.current = onPiecePointerDown; }, [onPiecePointerDown]);
  useEffect(() => { onSelectSectionRef.current = onSelectSection; }, [onSelectSection]);
  useEffect(() => { onFieldChangeRef.current = onFieldChange; }, [onFieldChange]);

  useEffect(() => {
    onSectionChangeRef.current = onSectionChange;
  }, [onSectionChange]);

  useEffect(() => {
    onReadyRef.current = onReady;
  }, [onReady]);

  // URL del componente remoto: /shared/[invitation_label]/[invitation_name]
  const url = useMemo(() => {
    return new URL("/host/", EVENTS_URL).toString();
  }, []);

  // Origin destino calculado desde la URL (soporta prod/local)
  const targetOrigin = useMemo(() => new URL(url).origin, [url]);

  // Función segura para postMessage
  const postProps = (reason = "manual") => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;

    // hash simple para evitar re-envíos idénticos
    const hash = JSON.stringify({ config, textureOverride, fontOverride, activeLang, editMode, selectedSection, textBar, editMovil, vistaConfirmada, plan, dibujo, completa, pantalla, cerca, muestrario });
    if (hash === lastSentHashRef.current && reason !== "ready") return;
    lastSentHashRef.current = hash;

    win.postMessage(
      {
        type: "HOST_PROPS",
        payload: {
          invitationConfig: config,
          textureOverride: textureOverride ?? null,
          fontOverride: fontOverride ?? null,
          lang: activeLang ?? null,
          editMode,
          selectedSection,
          textBar,
          editMovil,
          vistaConfirmada,
          plan,
          dibujo,
          completa,
          pantalla,
          cerca,
          muestrario,
          sentAt: Date.now(),
          reason,
        },
      },
      targetOrigin
    );
  };

  // Función segura para pedir auto-scroll a una sección
  const postScrollTo = (section) => {
    const win = iframeRef.current?.contentWindow;
    if (!win || !section) return;

    win.postMessage(
      { type: "HOST_SCROLL_TO", payload: { section } },
      targetOrigin
    );
  };

  // 1) Handshake: cuando el remoto avisa que está listo, manda la versión actual
  useEffect(() => {
    function onMessage(ev) {
      if (!ALLOWED_ORIGINS.has(ev.origin)) return;
      if (ev.data?.type === "REMOTE_READY") {
        postProps("ready");
        onReadyRef.current?.();
      }
      // (Opcional) si implementas un ping en el remoto:
      if (ev.data?.type === "REMOTE_REQUEST_LATEST") {
        postProps("request-latest");
      }
      // El invitado scrolleó dentro del iframe: avisar al builder qué sección quedó activa
      if (ev.data?.type === "REMOTE_SCROLL_SECTION" && ev.data?.payload?.section) {
        lastReceivedSectionRef.current = ev.data.payload.section;
        onSectionChangeRef.current?.(ev.data.payload.section);
      }
      // Modo edición: el organizador tocó un módulo o escribió sobre la pieza.
      if (ev.data?.type === "REMOTE_SELECT_SECTION" && ev.data?.payload?.section) {
        // La zona ya está a la vista: no hay que pedirle al remoto que scrollee.
        lastReceivedSectionRef.current = ev.data.payload.section;
        onSelectSectionRef.current?.(ev.data.payload.section, ev.data.payload.field ?? null);
      }
      if (ev.data?.type === "REMOTE_ESTILO_SLOT" && ev.data?.payload?.seccion) {
        onEstiloSlotRef.current?.(ev.data.payload.seccion, ev.data.payload.slot ?? null);
      }
      if (ev.data?.type === "REMOTE_POINTER_DOWN") {
        onPiecePointerDownRef.current?.();
      }
      if (ev.data?.type === "REMOTE_ZOOM" && ev.data?.payload?.z) {
        tableroRef.current.onCercaZoom?.(ev.data.payload.z);
      }
      if (ev.data?.type === "REMOTE_CERCA" && ev.data?.payload?.fase) {
        tableroRef.current.onCercaFase?.(ev.data.payload.fase);
      }
      if (ev.data?.type === "REMOTE_TABLERO") {
        tableroRef.current.onTablero?.();
      }
      if (ev.data?.type === "REMOTE_CLEAR_FIELD") {
        onClearFieldRef.current?.();
      }
      if (ev.data?.type === "REMOTE_FIELD_TOOL" && ev.data?.payload?.field) {
        onFieldToolRef.current?.(ev.data.payload.field, ev.data.payload.rect, ev.data.payload.section ?? 'cover');
      }
      // Texto con el foco ({ rect, fontSize } en px de la pieza, o null): el
      // editor sube la pieza si el teclado de pantalla lo tapa (iPad) y el del
      // celular la acerca y la centra (Editor/useZoomTexto.js).
      if (ev.data?.type === "REMOTE_TEXT_FOCUS") {
        window.dispatchEvent(new CustomEvent("iattend-text-focus", { detail: { rect: ev.data.payload?.rect ?? null, fontSize: ev.data.payload?.fontSize ?? null, source: ev.source } }));
      }
      // Texto de un bloque elegido ({ path, kind } o null): barra de texto.
      if (ev.data?.type === "REMOTE_TEXT_FIELD") {
        window.dispatchEvent(new CustomEvent("iattend-text-field", { detail: ev.data.payload ?? null }));
      }
      // Elemento suelto elegido en la pieza ({ section, id } o null): el
      // editor de escritorio muestra su barra de propiedades (ElementBar).
      if (ev.data?.type === "REMOTE_LAYER_SELECT") {
        window.dispatchEvent(new CustomEvent("iattend-layer-selection", { detail: ev.data.payload ?? null }));
      }
      // Entró o salió de recortar una foto desde la pieza ({ id } o null).
      if (ev.data?.type === "REMOTE_RECORTE") {
        window.dispatchEvent(new CustomEvent("iattend-layer-recorte", { detail: ev.data.payload ?? null }));
      }
      // Encuadre de una foto (Editor/encuadre.js): gesto en la pieza → { path, src, e, inicio };
      // ENCUADRE_FIN = Listo, Enter o tocar fuera ({ cancelar: true } = Esc).
      if (ev.data?.type === "REMOTE_ENCUADRE") {
        window.dispatchEvent(new CustomEvent("iattend-encuadre", { detail: ev.data.payload ?? null }));
      }
      if (ev.data?.type === "REMOTE_ENCUADRE_FIN") {
        window.dispatchEvent(new CustomEvent("iattend-encuadre-fin", { detail: ev.data.payload ?? null }));
      }
      // ⌘S / Ctrl+S con el foco dentro de la pieza: guarda BuildPage.
      if (ev.data?.type === "REMOTE_GUARDAR") {
        window.dispatchEvent(new CustomEvent("iattend-guardar"));
      }
      // ⌘C / ⌘X / ⌘V con el foco dentro de la pieza (useElementClipboard).
      if (ev.data?.type === "REMOTE_ELEMENT_KEY" && ev.data?.payload?.action) {
        window.dispatchEvent(new CustomEvent("iattend-element-key", { detail: { action: ev.data.payload.action } }));
      }
      // ⌘V con una imagen dentro de la pieza: el editor la sube como sticker.
      if (ev.data?.type === "REMOTE_PASTE_IMAGE" && ev.data?.payload?.file) {
        window.dispatchEvent(new CustomEvent("iattend-layer-paste", { detail: ev.data.payload }));
      }
      if (ev.data?.type === "REMOTE_HEIGHT" && ev.data?.payload?.height) {
        onAlturaRef.current?.(ev.data.payload.height);
      }
      if (ev.data?.type === "REMOTE_DIBUJO" && ev.data?.payload?.cambios) {
        onDibujoRef.current?.(ev.data.payload);
      }
      // Elementos de antes que la pieza pasó a la posición exacta al abrirse
      // (iattend-events, SectionLayer): BuildPage los guarda en silencio.
      if (ev.data?.type === "REMOTE_LAYERS_EXACTA" && ev.data?.payload?.section) {
        window.dispatchEvent(new CustomEvent("iattend-layers-exacta", { detail: ev.data.payload }));
      }
      if (ev.data?.type === "REMOTE_FIELD_CHANGE" && ev.data?.payload?.path) {
        onFieldChangeRef.current?.(ev.data.payload.path, ev.data.payload.value ?? "");
      }
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [targetOrigin, config, textureOverride, fontOverride, activeLang, editMode, selectedSection]);

  // 2) Re-enviar cada que cambie `config`, `textureOverride` o el idioma activo
  useEffect(() => {
    postProps("config-change");
  }, [config, textureOverride, fontOverride, activeLang, editMode, selectedSection, textBar, editMovil, vistaConfirmada, plan, dibujo, completa, pantalla, cerca, muestrario, targetOrigin]);

  // 2·) Elementos sueltos arrastrados desde los paneles del editor
  // (layerItems.js): el punto llega en px de la ventana y la pieza lo quiere
  // en px de su documento (el lienzo está escalado por el zoom).
  useEffect(() => {
    if (!editMode) return;
    const post = (type, payload) => iframeRef.current?.contentWindow?.postMessage({ type, payload }, targetOrigin);
    const toLocal = (p) => {
      const iframe = iframeRef.current;
      if (!iframe || !p) return null;
      const r = iframe.getBoundingClientRect();
      if (p.x < r.left || p.x > r.right || p.y < r.top || p.y > r.bottom) return null;
      const scale = r.width / (iframe.clientWidth || r.width);
      return { x: (p.x - r.left) / scale, y: (p.y - r.top) / scale };
    };
    let hovering = false;
    const onHover = (e) => {
      const local = toLocal(e.detail);
      if (local) { hovering = true; post("HOST_LAYER_HOVER", local); }
      else if (hovering) { hovering = false; post("HOST_LAYER_HOVER", null); }
    };
    const onDrop = (e) => {
      hovering = false;
      const local = toLocal(e.detail);
      if (local) post("HOST_LAYER_DROP", { ...local, item: e.detail.item });
      else post("HOST_LAYER_HOVER", null);
    };
    const onAdd = (e) => post("HOST_LAYER_ADD", e.detail);
    // Dibujar: el trazo terminado ({ pts en px de la ventana, pincel }) va a la
    // pieza en px de su documento (EditCanvas → capa de trazo).
    const onTrazo = (e) => {
      const iframe = iframeRef.current;
      if (!iframe || !e.detail?.pts?.length) return;
      const r = iframe.getBoundingClientRect();
      const scale = r.width / (iframe.clientWidth || r.width);
      const pts = e.detail.pts.map(([x, y]) => [(x - r.left) / scale, (y - r.top) / scale]);
      post("HOST_DIBUJO_TRAZO", { pts, pincel: e.detail.pincel });
    };
    window.addEventListener("iattend-host-dibujo", onTrazo);
    // Capas: elegir un elemento suelto desde el panel ({ section, id }).
    const onPick = (e) => post("HOST_LAYER_SELECT", e.detail);
    window.addEventListener("iattend-host-layer-select", onPick);
    // Recortar la foto elegida ({ id } o null = terminar).
    const onRecorte = (e) => post("HOST_RECORTE", e.detail);
    window.addEventListener("iattend-host-recorte", onRecorte);
    // Encuadrar una foto ({ path, src } o null = terminar).
    const onEncuadre = (e) => post("HOST_ENCUADRE", e.detail);
    window.addEventListener("iattend-host-encuadre", onEncuadre);
    window.addEventListener("iattend-layer-hover", onHover);
    window.addEventListener("iattend-layer-drop", onDrop);
    window.addEventListener("iattend-layer-add", onAdd);
    return () => {
      window.removeEventListener("iattend-layer-hover", onHover);
      window.removeEventListener("iattend-layer-drop", onDrop);
      window.removeEventListener("iattend-layer-add", onAdd);
      window.removeEventListener("iattend-host-layer-select", onPick);
      window.removeEventListener("iattend-host-recorte", onRecorte);
      window.removeEventListener("iattend-host-encuadre", onEncuadre);
      window.removeEventListener("iattend-host-dibujo", onTrazo);
    };
  }, [editMode, targetOrigin]);

  // 2a) Tocar fuera de la pieza: soltar lo elegido adentro.
  useEffect(() => {
    if (!editMode || !deselectSignal) return;
    iframeRef.current?.contentWindow?.postMessage({ type: "HOST_DESELECT" }, targetOrigin);
  }, [deselectSignal, editMode, targetOrigin]);

  // 2b) Pedir auto-scroll cada que cambie la sección activa en el builder.
  // El primer mount no debe reenviar la sección inicial ("cover"): el remoto ya abre
  // ahí, y ese scrollIntoView redundante es lo que traba el primer swipe del usuario.
  useEffect(() => {
    if (isFirstScrollRef.current) {
      isFirstScrollRef.current = false;
      lastSentSectionRef.current = scrollToSection;
      return;
    }

    if (!scrollToSection || scrollToSection === lastSentSectionRef.current) return;

    // Si este valor llegó como eco del propio scroll del invitado, no hay que reenviarlo
    if (scrollToSection === lastReceivedSectionRef.current) {
      lastSentSectionRef.current = scrollToSection;
      lastReceivedSectionRef.current = null;
      return;
    }

    lastSentSectionRef.current = scrollToSection;
    postScrollTo(scrollToSection);
  }, [scrollToSection, targetOrigin]);

  useEffect(() => {
    if (!scrollRequest?.section) return;
    lastSentSectionRef.current = scrollRequest.section;
    postScrollTo(scrollRequest.section);
  }, [scrollRequest?.n]);

  // 3) (Opcional) al cargar/navegar el iframe, vuelve a enviar
  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;
    const onLoad = () => postProps("iframe-load");
    iframe.addEventListener("load", onLoad);
    return () => iframe.removeEventListener("load", onLoad);
  }, [url, targetOrigin, config, textureOverride, fontOverride, activeLang]);

  return (
    <iframe
      ref={iframeRef}
      src={url}
      title="I attend Remote Component"
      className="iframe_class"
      style={{ width: "100%", minHeight: pantalla ? 0 : '620px', height: '100%', pointerEvents: screens ? onHide ? 'auto' : 'none' : 'auto', border:'none'}}
      allow="clipboard-write; clipboard-read"
    />
  );
}