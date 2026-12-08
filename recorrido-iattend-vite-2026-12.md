# Recorrido de iattend-vite — diciembre 2026

- **Repo:** `iattend-vite` (dashboard del organizador, iattend.site). Commit revisado: `4ec339e` (2 dic 2026), rama `main`.
- **Fecha del recorrido:** 5 dic 2026.
- **Método:** lectura del código (no de la documentación), carpeta por carpeta, repartida en 7 áreas: núcleo y componentes · Board / app de Pops / compras · editor de side events y Pops · invitación, editor compartido y Save the Date · invitados, mesas, ventas y header · Admin · design system y documentación. Cada área se revisó abriendo los archivos; los hallazgos de mayor impacto (lector de pases, llaves en el código, acceso de Pops, flags, sesión) se volvieron a verificar a mano. No se cambió código.
- **Marcas de certeza:** **[Confirmado en código]** = se leyó en el archivo y línea citados · **[Inferido]** = deducción a partir del código, sin probarlo en ejecución · **[Sin confirmar]** = depende de algo fuera de este repo (backend, RLS, Stripe) o no se pudo verificar.
- **Rutas:** todas las referencias `archivo:línea` son relativas a la raíz del repo (algunas tablas por área omiten el prefijo `src/` cuando el contexto lo deja claro).
- **Formato:** cada sección abre con una vista consolidada y después trae el detalle por área (subsecciones "Área: …"), que conserva la evidencia línea por línea.
- **Datos sensibles:** las llaves y los correos personales que aparecen en el código se citan por archivo y línea, nunca por su valor.

## 1. Resumen

1. iattend-vite es una SPA en React 19.2 + Vite 7.3 (JS sin TypeScript, antd 6.3, react-router 6.30) con ~900 archivos en `src/` y ~129 mil líneas de JS/JSX. Es el panel del organizador de bodas (Weddings), de planners, de Pops (eventos rápidos con suscripción Pops+), de vendedores (`/sales`, `/tablero`) y de Administración (`/admin`). [Confirmado en código]
2. Habla con dos lados. Por un lado, ~145 rutas distintas de `iattend--backend` vía `axios`/`fetch` inline, sin cliente central. Por otro, Supabase **directo con la anon key** desde ~99 archivos: 32 tablas, 11 RPCs, 3 buckets y 7 canales Realtime. [Confirmado en código]
3. Muchas escrituras sensibles siguen saliendo del navegador sin pasar por el backend: créditos de WhatsApp (leer, restar, escribir), `invitations.type`, `guests` desde el lector, `tables`/`layout_elements`, `side_events` desde el admin y `invitations.data` fuera del RPC de publicar. La seguridad depende por completo de RLS, que este recorrido no puede ver. [Confirmado en código / RLS: Sin confirmar]
4. Los guards de `/admin`, `/tablero` y "solo el dueño" leen el rol desde `localStorage`; `/dashboard/*` no tiene guard; el logout no llama `supabase.auth.signOut()`. [Confirmado en código]
5. Riesgos críticos. El lector `/scanner` lista todas las invitaciones (con `user_email`), su "clave" son los 4 primeros caracteres del id que esa misma lista expone, y con `?id=` se salta la clave. Además, el bundle lleva llaves de Google Maps (3 lugares) y el client secret de Spotify. [Confirmado en código]
6. Lo activo: el editor de invitación (diseño y PDF), el editor de Pops / side events (escritorio y celular nuevo), invitados, mesas con asientos, importador con Lia, recordatorios, Wallet, app de Pops con Free/Pops+, admin rediseñado, ventas y prospectos. [Confirmado en código]
7. Hay mucho código muerto: tres generaciones viejas de la sección Pops (~10 mil líneas), el editor "story" del celular (~850 líneas dentro de `SideEvents.jsx`), el render viejo de la invitación (`InvitationSections/**`), `insertguests.js` (2 371 líneas con datos reales de invitados), `SalesAdminPage.jsx`, servicios legacy y las dependencias `openai` y `leaflet`. [Confirmado en código]
8. No hay un design system único: conviven más de 12 prefijos de tokens, 1 679 hex distintos, 38 breakpoints y 11 familias de Google Fonts. La skill del design system está desfasada (no cubre Pops, el admin ni el editor). [Confirmado en código]
9. `CLAUDE.md` tiene contradicciones verificables: rutas y variables que faltan, `@dnd-kit` "solo en BuildDestinations", "este repo no toca traducciones", acceso de Pops "en columna" y secciones de Pops que ya no se montan. `README.md` es la plantilla de Vite y `AGENTS.md` es una copia vieja. [Confirmado en código]
10. No hay tests. Hay archivos gigantes (`SideEvents.jsx` 5 775 líneas, `GuestsPage.jsx` 3 588) y un solo TODO explícito (`RegalaIAttend.jsx:129`), pero muchas funciones a medias (traducciones, "Ahora no" de reviews, regalo, Ideas). [Confirmado en código]

## 2. Stack y estructura

### 2.1 Vista general

**Stack y versiones clave** (`package.json`; versión instalada según `node_modules/*/package.json`) [Confirmado en código]

| Pieza | Versión | Notas |
|---|---|---|
| React / React DOM | 19.2.4 (`^19.2.0`) | JS puro; `@types/react` solo para el editor |
| Vite | 7.3.1 | `vite.config.js:20-26`: plugin `funcionesCliente` (filtra `docs/funciones/*.md?cliente` al compilar), puerto 3000 con `strictPort` |
| react-router-dom | 6.30.3 | `BrowserRouter` en `src/main.jsx:12-17` |
| antd | 6.3.0 | tema en `src/context/AntdProvider.jsx` |
| @supabase/supabase-js | 2.95.3 | cliente único `src/lib/supabase.js:4-15` (`persistSession`, `autoRefreshToken`, `detectSessionInUrl`) |
| i18next / react-i18next | 26.0.8 / 17 | `src/i18n.js`, `src/locales/es.json` + `en.json` |
| lucide-react | 0.575.0 | 252 archivos; `react-icons` en 35 (código viejo) |
| axios | ^1.6.8 | sin instancia central |
| @dnd-kit/* | core 6 / sortable 10 | 15 archivos (no solo BuildDestinations) |
| xlsx | 0.20.3 desde el CDN de SheetJS | `package.json` (tgz de cdn.sheetjs.com) |
| exceljs + file-saver | 4.4 / 2.0 | `modules/GuestManagement/exportarInvitados.js` |
| pdfjs-dist | 6.5.438 | `modules/Invitation/Pdf/convertirPdf.js` (carga al vuelo) |
| html2canvas | 1.4 | imagen del link / portada de Pops |
| marked | 15 | `/funciones` |
| chart.js + react-chartjs-2 | 4 / 5 | dashboard y admin |
| html5-qrcode | 2.3 | `/scanner` |
| Sin uso real | `openai`, `leaflet` (solo un componente muerto), `@testing-library/user-event`, `react-resizable` (solo su CSS) | ver sección 8 |

**Scripts** (`package.json`): `dev` = `vite`; `build` = `vite build && node scripts/og-pages.mjs` (genera páginas OG estáticas, p. ej. `save-the-date.html` que `vercel.json` reescribe); `lint` = `eslint .`; `preview`. No hay script `test`. [Confirmado en código]

**ESLint** (`eslint.config.js:25-29`): `no-unused-vars` ignora nombres que empiezan con mayúscula o `_`; `exhaustive-deps`, `preserve-manual-memoization` y `set-state-in-effect` apagadas. [Confirmado en código]

**Despliegue** (`vercel.json`): redirige `/wedding|xv|bap|kids|event|party/:x` y `/side-event/:id` a `iattend.events`; reescribe `/save-the-date` a `/save-the-date.html` y todo lo demás a `/`. [Confirmado en código]

**Árbol de providers** (`src/IAttend.jsx:10-24`): `LiaProvider` > `AppProvider` (sesión) > `SessionBridge` + `AntdProvider` > `TexturesProvider` > `FontsProvider` > `AppRouter`; dentro de `/dashboard/*`, `DashboardRealtimeProvider` (`src/router/AppRouter.jsx:20-24`). `VendorSessionContext` solo dentro de `modules/Sales`. [Confirmado en código]

**Árbol de carpetas de primer nivel** (archivos / líneas JS+JSX+CSS aprox.) [Confirmado en código]

```
src/
  main.jsx, IAttend.jsx, i18n.js        entrada, providers, i18n
  router/          AppRouter (todas las rutas), AdminHOC, RequireSalesOrAdmin
  context/         sesión (AuthProvider/AuthContext/authReducer), SessionBridge, Lia, Texturas, Fuentes, DashboardRealtime, Antd
  lib/             supabase.js (cliente único), authHeaders.js (supabaseAuthHeaders)
  hooks/           usePlans, useAppSetting, useGiftBrands, customHook (muerto)
  services/        apiLogin / apiInvitation (muertos), apiWeather (muerto, con API key)
  helpers/         invitation/ (popEvents, espacios, sideEventLink, portada…), assets/ (eventDateTime, functions), services/ (subida de imágenes, cuota, Spotify, traducción, fuentes…)
  locales/         es.json, en.json (79 namespaces, 4 733 llaves, paridad total)
  styles/          CSS global legacy + index.css con tokens (≈9.6k líneas)
  assets/          fuentes, gifs, imágenes, stickers de Pops
  components/      123 archivos: Auth, Payment, PhotoWall, ChatContainer/AISiri (Lia), Create (GuestsCRUD), Host (iframes a iattend.events), PlannerDashboard, PopSticker/PopsLogo/PopsOnboarding/TableroAzul, IslaLia…
  modules/
    Invitation/    138 archivos · 30k — editor de la invitación (Build/PageSections = EditorWorkspace; BuildSections = editor viejo; Pdf/; InvitationSections = muerto)
    Editor/        27 · 4.9k — piezas compartidas por los tres editores (EditorShell, ColoresIOS, Deslizador, Dibujo, LienzoInmersivo, WalletPanel…)
    SideEvents/    118 · 36k — editor de side events de boda y Pops (escritorio, celular, formularios, acceso, patrocinadores, planes, presencia)
    GuestManagement/ 65 · 28k — invitados, mesas, importador, recordatorios, WhatsApp
    SaveTheDate/   7 · 4.9k
    Sales/         16 · 3.1k — portal de vendedores /sales
    Prospectos/    12 · 1.1k — /tablero
    Header/, Footer/
  pages/
    Admin/         109 · 37k — /admin y labs
    Board/         60 · 27k — /invitations (PlannerLayout, espacios, PopsApp)
    Dashboard/     20 · 6k — dashboard + Upsell + PhotoWallPage
    PreviewMood/   13 · 7.8k — /preview y onboarding wizard
    Lia/, Scanner/, PlannerEvent/, Precios/, Checkout/, Funciones/, Extras/, Success/, FeatruesPage.jsx
public/            assets, imágenes, plantillas (Excel de invitados), videos
scripts/           og-pages.mjs (post-build), plantilla-invitados.mjs
docs/              32 .md + docs/funciones/ (fuente de /funciones)
supabase-*.sql     8 migraciones sueltas en la raíz (ver sección 9)
```

**Archivos más grandes** (líneas): `modules/SideEvents/SideEvents.jsx` 5 775 · `modules/GuestManagement/GuestsPage.jsx` 3 588 · `modules/SaveTheDate/SaveTheDatePage.jsx` 2 600 · `modules/GuestManagement/Tables/TablesPage.jsx` 2 385 · `modules/GuestManagement/insertguests.js` 2 371 (muerto) · `modules/SideEvents/SideCanvas.jsx` 1 848 · `pages/PreviewMood/OnboardingWizard.jsx` 1 379. [Confirmado en código]

### 2.2 Área: Núcleo, componentes compartidos y páginas sueltas

```
src/main.jsx                 entry: importa ./styles, ./i18n, initGoogleFonts(); monta <IAttend/> en <BrowserRouter> [Confirmado en código ·main.jsx:1-19]
src/IAttend.jsx              providers: LiaProvider > AppProvider > SessionBridge + AntdProvider > TexturesProvider > FontsProvider > AppRouter [Confirmado en código ·IAttend.jsx:10-24]
src/i18n.js                  i18next es/en, idioma = localStorage 'lang' || 'es', fallback 'es' [Confirmado en código ·i18n.js:6-14]
src/router/
  AppRouter.jsx              todas las rutas + <DashboardChat/> (orbe de Lia en /dashboard/*) + DashboardLayout (Realtime) [Confirmado en código]
  AdminHOC.jsx               guard rol 'Administration' leyendo localStorage 'session' [Confirmado en código ·AdminHOC.jsx:6-10]
  RequireSalesOrAdmin.jsx    guard roles ['Administration','sales'] leyendo localStorage 'session' (no documentado en CLAUDE.md) [Confirmado en código ·RequireSalesOrAdmin.jsx:4-12]
src/context/
  AuthContext.jsx            appContext (createContext) (2 líneas)
  AuthProvider.jsx           AppProvider: login() escribe localStorage 'session'; logout() = localStorage.clear(); set_invitation_id sin uso real [Confirmado en código]
  authReducer.js / types.js  reducer legacy (LOGIN/LOGOUT + PALETTE/THEME/FONT/COVER/DATE/invitationID sin dispatchers) [Confirmado en código]
  index.js                   re-export de Auth*
  SessionBridge.jsx          al arrancar con sesión Supabase y sin 'logged' local → POST /api/auth/ensure-account + login() [Confirmado en código ·SessionBridge.jsx:25-62]
  LiaContext.jsx             uiAction, notifications (6 s), estado de créditos (sending/bubble) [Confirmado en código]
  DashboardRealtimeContext.jsx  canal único `dashboard_rt_{id|flash-<pop>}` sobre 8 tablas + notificaciones de RSVP/WhatsApp [Confirmado en código]
  TexturesContext.jsx        lee tabla `textures` activas [Confirmado en código ·TexturesContext.jsx:15-19]
  FontsContext.jsx           lee tabla `fonts` (family, active) — no documentado en CLAUDE.md [Confirmado en código ·FontsContext.jsx:15-19]
  AntdProvider.jsx           ConfigProvider es_ES, tema (colorPrimary #B5A5CC, radios), tooltips por click en táctil [Confirmado en código]
src/lib/supabase.js          cliente único (persistSession, autoRefresh, detectSessionInUrl) [Confirmado en código]
src/lib/authHeaders.js       supabaseAuthHeaders() → { Authorization: Bearer <access_token> } [Confirmado en código]
src/hooks/
  usePlans.js                GET /api/plans (promesa compartida), plansFor/planTerms/termCaption/formatMXN [Confirmado en código]
  useAppSetting.js           lee `app_settings` (cache por sesión) [Confirmado en código]
  useGiftBrands.js           lee `gift_brands` [Confirmado en código]
  customHook.js              useWeather (OpenWeather) / useInvitation (DigitalOcean legacy) [Confirmado en código]
src/services/                apiInvitation.js, apiLogin.js, apiWeather.js (patrón "operation") — legacy
src/helpers/
  roles.js                   ROLES_PLANNER = ['planner','Administration'], esRolPlanner [Confirmado en código]
  contact.js                 links wa.me de soporte [Confirmado en código]
  assets/eventDateTime.js    wall-clock de side events/Pops (+ STATE_TIMEZONES legacy) [Confirmado en código ·eventDateTime.js:13,29]
  assets/functions.js        utilidades de color/fecha + simpleaddress (Google Static Maps con key hardcodeada) + sombraDeTexto/colorDeVelo [Confirmado en código]
  assets/fonts.js, images.js, phoneCodes.js   catálogos/estáticos
  assets/app-features.js     MUERTO (ver G)
  invitation/espacios.js     espacio Weddings/Pops, destinoDeLogin, acción pendiente (sessionStorage) [Confirmado en código]
  invitation/popEvents.js    fetchPopEvents, puedeGestionarPop, popComoInvitacion [Confirmado en código]
  invitation/sideEventLink.js  urlSide/codigoSide (public_code || id) [Confirmado en código]
  invitation/portadaInvitacion.js  imagenDelLink / portada [Confirmado en código]
  invitation/popEmojis.js    emojis de Pops [Confirmado en código]
  invitation/invitation-types.js  tipos para NewInvitationDrawer [Confirmado en código]
  invitation/newInvitation.jsx  570 l; solo toFirstString se usa (resto muerto)
  invitation/transformInvitation.js  MUERTO
  services/uploadImage.jsx   subir/listar/borrar en buckets `user_images` y `assets`, usosDeArchivo/borrarArchivo, stickers, logos (612 l) [Confirmado en código]
  services/uploadAudio.js    canción → `user_images` [Confirmado en código]
  services/storageQuota.js   cuota de Subidos (RPC invitation_storage_usage / pop_storage_usage) + compras [Confirmado en código]
  services/saveTheDateDraft.js  Save the Date sin cuenta (temp storage, ensure-account, create-free, adopción) [Confirmado en código]
  services/loadFonts.js      initGoogleFonts(): lee `fonts` y arma CSS de Google Fonts [Confirmado en código ·loadFonts.js:82-93]
  services/spotify.js        búsqueda Spotify con client credentials EN EL NAVEGADOR [Confirmado en código]
  services/translationApi.js idiomas/traducción vía API de iattend-events [Confirmado en código]
  services/colorPalette.js, menuIcons.js, menuImages.js, languageFlags.js, sha1.js  catálogos/utilidades
  services/messages.js, variables.js  MUERTOS
src/locales/es.json, en.json 5204 líneas c/u, 79 namespaces, 4733 claves, paridad 100 % [Confirmado en código]
src/components/ (área)       ver C
src/pages/Dashboard/         DashboardPage (759 l), DashboardMobile, PhotoWallPage, Upsell/*, CountUp, TablesSketch, PortadaMiniatura, useBentoFit
src/pages/Lia/               Lia.jsx (1023 l, chat SSE), LiaBlocks, liaApi (headers + lector SSE), liaDestinos
src/pages/Scanner/           ScannerPage (677 l), ScannerSetup, ScannerList, GuestRow, CheckInSheet, ScanOverlay, scannerUtils
src/pages/PreviewMood/       PreviewMoodPage (/preview), OnboardingWizard (1379 l), onboardingSlides, useOnboardingDemoData, AuthModal, PublishModal, ...
src/pages/Extras/            PageNotFound, Legal/LegalPage, LinkTree/LinkTree (vivos); InvitationPage, DiscoverPage, ShareGuests (MUERTOS)
src/pages/Funciones/         FuncionesPage (marked), funcionesDocs (import.meta.glob ?cliente), versionCliente (usado por vite.config.js)
src/pages/Success/Success.jsx  "Haz agregado créditos exitosamente" (estático)
src/pages/FeatruesPage.jsx   /features (textos de i18n features_page.items)
vite.config.js               plugin funcionesCliente + puerto 3000 strictPort [Confirmado en código]
vercel.json                  7 redirects a iattend.events + rewrite /save-the-date → save-the-date.html + catch-all [Confirmado en código]
scripts/og-pages.mjs         post-build: copia dist/index.html con metas OG para /save-the-date [Confirmado en código]
scripts/plantilla-invitados.mjs  genera public/plantillas/plantilla-invitados-iattend.xlsx con exceljs [Confirmado en código]
eslint.config.js             recommended + react-hooks + react-refresh; no-unused-vars ignora ^[A-Z_]; 3 reglas hooks off [Confirmado en código ·eslint.config.js:25-30]
```

---

### 2.3 Área: Board (/invitations), app de Pops, planner, precios y checkout

```
src/pages/Board/
  InvitationsPage.jsx (464)      Página de "/" y "/invitations": carga invitaciones + Pops, arma tarjetas, monta PlannerLayout y los drawers. VIVO
  PlannerLayout.jsx (871)        Layout único de /invitations (todos los roles): espacios Weddings/Pops, secciones, barra lateral, celular. VIVO (con muchas ramas muertas)
  PlannerLayout.module.css (1963) Estilos; muchas clases (sidebarPop/Biz/Craft, movilPop/Biz/Craft) solo de ramas muertas
  EspacioSelector.jsx            Logo desplegable Weddings/Pops (EspacioSelector) + MenuEspacios (lo usa PopsApp en celular). VIVO
  PlannerExplore.jsx             "Explora I attend": carrusel con SLIDES de AdsCarousel + invitación de ejemplo. VIVO (Weddings › Inicio)
  PlannerEventList.jsx           Lista Próximos/Historial de Clientes/Eventos de Weddings. VIVO
  PlannerFeedback.jsx            "¿Te falta algo?" → POST /api/support/tickets. VIVO (variantes tarjeta/fila/oculta; pop/azul/craft solo en ramas muertas)
  PlannerSkeleton.jsx            Esqueleto mientras carga. VIVO
  MiniaturaPop.jsx               Miniatura img/video (primer cuadro). VIVO (PopsAppMisPops)
  popsDatos.js                   useConfirmados (side_events_guests), horaDePop, inicialesDePop, portadaDePop. VIVO
  usePopsTema.js + popsTema.css  Tema de Pops; TEMA_POPS_FIJO; lo usa también el editor de Pops (SideEvents.jsx:79). VIVO
  PopsTemaSwitch.jsx             Selector de estilo; vivo SOLO en el editor (SideEvents.jsx:80); en /invitations muerto
  usePopsTransicion.jsx + PopsTransicion.module.css  Velo circular al entrar/salir de Pops. VIVO
  PopsSection.jsx (404)          Sección Pops vieja. MUERTO salvo el export StickerFlotante (lo importan PlannerPopFlow y PlannerEventDrawer)
  PopsInicio.jsx (382)           "Inicio de Pops" 1c. MUERTO
  PopsInicioAzul.jsx (392)       Inicio "Collage azul". MUERTO
  PopsAzul.jsx (252)             Clientes/Mis Pops "Collage azul". MUERTO
  PopsBusiness.jsx / PopsCraft.jsx / PopsHero.jsx  Estilos Business/Craft. MUERTOS
  StickerInicio.jsx, popsTemporada.js  Solo de PopsInicio/PopsInicioAzul. MUERTOS
  PopsApp/
    PopsApp.jsx (577)            App de Pops (escritorio y celular): barra, pestañas, menú de la cuenta, cinta Pops+, páginas. VIVO
    PopsAppInicio.jsx (608)      Inicio (sin Pops: ticket de 4 pasos; con Pops: carrusel + próximos). VIVO
    PopsAppMisPops.jsx (741)     Mis Pops + Clientes, filtros, archivar, ⋯. VIVO
    PopsAppPagos.jsx             Página Pagos (Stripe vía backend). VIVO
    PopsAppIdeas.jsx             Muro de ideas. APAGADO (MOSTRAR_IDEAS=false)
    MakeAPop.jsx                 Menú "Para mí / Enviar" + ventana tipo correo. VIVO
    AvisoLimite.jsx              Banner y modal de límite Free. VIVO
    HojaPops.jsx                 Hoja inferior genérica (celular). VIVO
    usePlanPops.js               Plan Free/Pops+, Pops activos, espacio. VIVO
    suscripcionPlus.js           useCuentaPlus + irAStripePlus. VIVO
    vistaPlanAdmin.js            "Ver como" Free/Plus/Try de Administración (localStorage). VIVO
    PopsPlus/PopsPlus.jsx        MarcaPlus, BotonQuieroPlus, CintaPlus, LugaresPops, ChipPlan, BandaPlusMovil, MedidorPersonas. VIVO
    PopsPlus/TablasPlus.jsx      TablaPlusModal, TablaCompleta, GratisOPlus, TablaHojaMovil. VIVO
    PopsPlus/datosPlus.js        Filas de las tablas y frases. VIVO
    PopsPlus/useDesgloseEspacio.js  Desglose Fotos/Videos/Stickers listando Storage. VIVO
src/pages/PlannerEvent/
  PlannerEventDrawer.jsx (564)   Drawer de alta: modos compra | gratis | pop-gratis | pop-compra | pop-cliente. VIVO (parcial)
  PlannerPopFlow.jsx (325)       Flujo viejo "Crear Pop" (Para quién → Datos → Crear). VIVO por 2 caminos
  PlannerSendDrawer.jsx          Mandar al cliente un evento/Pop "por enviar". VIVO
  lanzarAnimacionNuevoPop.jsx + AnimacionNuevoPopVista.jsx + nuevoPopTiempos.js  Animación "Nuevo Pop" en una raíz propia de React. VIVO
  modoPruebaPop.js               MODO_PRUEBA_POP=false. APAGADO
  plannerEventApi.js             Cliente axios de /api/planner/*. VIVO (2 funciones sin uso)
src/pages/Precios/
  PreciosPage.jsx                CatalogoPrecios + página pública. VIVO
  catalogoPrecios.js             RUTA_CATALOGO + foto de Stripe (productos, prices, Payment Links). VIVO
  PaseQR.jsx                     QR estilo pase (antd QRCode). VIVO
  formatoPrecio.js               Formato y copiar link. VIVO
  ComprarPage.jsx                /comprar/:clave. VIVO
src/pages/Checkout/CheckoutPage.jsx  /checkout de bodas (planes, MSI, AuthModal, onboarding). VIVO
src/components/PlannerDashboard/     Dashboard del planner (?view=data): KPIs, tabla, timeline, agenda, notas. VIVO
src/components/PopSticker/PopSticker.jsx   Stickers SVG; vivo vía PlannerFeedback (variante pop, muerta), AnimacionNuevoPopVista y StickerFlotante. VIVO
src/components/PopsLogo/                    Wordmark animado; vivo en EspacioSelector y PopsAppInicio. VIVO
src/components/PopsOnboarding/PopsOnboarding.jsx  Modal con el video promo. VIVO
src/components/PopsOnboarding/PopsVideo.jsx       Tarjeta de video para PopsSection. MUERTO
src/components/TableroAzul/                 Tablero azul con cuadrícula. VIVO (PopsAppInicio, PopsAppMisPops)
```

---

### 2.4 Área: Editor de side events y Pops (modules/SideEvents)

```
src/modules/SideEvents/
  SideEvents.jsx            Componente-página único: carga datos, estado del editor, historial, autoguardado,
                            envíos WhatsApp, invitados, listado de boda y las 4 ramas de render (5 775 líneas)
  SideCanvas.jsx            Lienzo editable de la pieza (390×700): portada, elementos, dibujo, tarjetas, ajuste
                            de foto, modo soloPortada (1 848 líneas)
  side-events.css           CSS global legacy del listado e invitados
  SideEventEditor.module.css  Estilos del editor (incluye clases story* de la rama muerta) (2 150 líneas)
  SideEventsList.module.css Listado de side events de boda (riel + detalle + morph)
  popsEditorTema.css        Tokens --ed-* del editor de Pops por estilo (html[data-pops-editor])
  guardarSideEvent.js       guardarCamposSideEvent(): POST /guardar con respaldo de UPDATE directo
  mezclarBody.js            Mezcla por campo de primer nivel contra la base (estable/copia/mezclarBody)
  planPops.js               LIMITES_FREE + FUNCIONES_PLUS + funcionesPlusEnUso (gemela del backend)
  tarjetasSide.js           Tarjetas/grupos de la página (orden, ocultas, tieneDatos, clima, posición del título)
  fotosPortada.js           Lista de fotos/videos de la portada, carrusel, ajuste (imageFrames), desenfoque
  estilosBloque.js          Estilos de bloque (vidrio…recorte) → variables CSS; color sticker
  acceso.js                 Pop en línea: plataforma por URL, Zoom/Meet/YouTube, estados por hora, zona
  patrocinadores.js         Normalización y acomodo de body.sponsors (v2 categorías, lee v1)
  componerPortada.jsx       JPG 780×1400 de la portada con elementos (html2canvas) + marca de agua Free
  PortadaEnVivo.jsx         La misma composición en DOM (vista previa del link)
  PortadaCubierta.jsx       Portada "en vivo" para el simulador del pase
  VistaLinkWhatsApp.jsx     Simulación del mensaje de WhatsApp con la tarjeta del link
  datosAsistentes.js        Asistentes desde side_events_guests, ejemplo de relleno, colores de avatar
  stickersPopData.js        Elementos (stickers/textos/dibujos): topes, agrupar, contar
  efectosData.js / EfectosCapa.jsx   Catálogo y capa de partículas (efectos de portada)
  ItinerarioPop.jsx / ItinerarioWidget.jsx / IconoMomento.jsx / SelectorIconoLucide.jsx
                            Editor del itinerario, widget de la pieza, ícono por momento, selector lucide (lazy)
  CancionPop.jsx            Canción (búsqueda Spotify o archivo propio); también la usa EditCanvas de la invitación
  AsistentesMuestra.jsx     Cuadro de asistentes y chat en la pieza
  AddressAutocomplete.jsx   Autocompletado de Google Places (llave escrita en el código)
  SelectorColor.jsx         Color del tema en side events de boda (pipeta sobre imagen)
  EmojiPop.jsx              Emoji del Pop junto al nombre
  CompartirPop.jsx          Popover Compartir (portada + QR + Copiar link); CompartirContenido para el celular
  EnviarPop.jsx             "Enviar" de un Pop por enviar (asignarClientePop)
  PopoverAcceso.jsx         Candado público/privado + "Permitir acompañantes"
  EstadoGuardado.jsx        Píldora del autoguardado (Guardando/Guardado/Error/Plus)
  BuzonPop.jsx / useBuzonPop.js  Buzón de WhatsApp del Pop
  TablaInvitados.jsx        Vista Compacta de invitados (también la usa GuestsPage)
  ListaInvitadosPop.jsx     Lista de invitados de la rama story (sin uso real)
  StickersPop.jsx           Panel de PNG de la rama story (sin uso real)
  SideEventsTour.jsx        Tour viejo (apagado por flag)
  Workspace/
    SideWorkspace.jsx       Editor de escritorio sobre EditorShell (riel, paneles, barras, Capas, dock, en vivo)
    herramientas.js         HERRAMIENTAS del riel y del footer del celular (pop / hidden)
    SidePanels.jsx          DesignPanel, DrawPanel, ItineraryPanel
    SideBars.jsx            Barras contextuales: Fondo, Ajuste, Fecha, Lugar, Clima, Dibujo, DibujarEn
    barraContextual.jsx     useBarraContextual (compartida escritorio/celular)
    barraElemento.js        Lógica de la barra del elemento
    SideLayers.jsx          Capas (PORTADA / FORMULARIO / PÁGINA)
    InteractionMenu.jsx     Panel Asistentes + Chat (moderar mensajes)
    useMensajesChat.js      Mensajes reales del chat + canal side_chat_<id>
    LinkPanel.jsx           Imagen del link + "Apagar link anterior"
    WalletPanelPop.jsx / datosPasePop.js  Pase de Apple Wallet del Pop
    PatrocinadoresPanel.jsx / PatrocinadoresBar.jsx  Patrocinadores
    PaletaDibujo.jsx / AjustesPincel.jsx  Paleta de pinceles (también la usa EditorWorkspace de la invitación)
    agregarElemento.js      Agregar elemento a la pieza (soltar o tocar)
  Movil/
    EditorMovil.jsx         Editor nuevo del celular (≤720 px), vivo
    InvitadosMovil.jsx      Lista de invitados del celular
  Formularios/
    FormularioPanel.jsx / FormularioVista.jsx / PreguntasTab.jsx / RespuestasTab.jsx / AjustesTab.jsx / VistaPrevia.jsx
    modelo.js (formPublicado, TIPOS) · descargas.js (XLSX/CSV) · useFormularios.js (forms + respuestas)
  Acceso/
    AccesoPanel.jsx (panel Ubicación: presencial / en línea) · TarjetaAcceso.jsx · LogoPlataforma.jsx · materialApi.js
  Patrocinadores/  Patrocinadores.jsx · Cinta.jsx · Logo.jsx (render en la pieza)
  PlanPops/        planPopsUI.js (store Free/prueba) · InsigniaPlus.jsx · PruebaPlus.jsx (chip, barra, notas, modal) · etiquetasPlus.js
  PopInvitado/     borradorPop.js (localStorage) · PedirCuenta.jsx · TourPop.jsx (¿Cómo funciona?)
  Presencia/       usePresenciaPop.js · CursoresPop.jsx · AvataresPresencia.jsx
```

### 2.5 Área: Invitación, editor compartido, Save the Date y hosts

```
src/modules/Invitation/
  Build/PageSections/            ← editor de la invitación (/dashboard/build)
    BuildPage.jsx (1172)         ← página: carga invitations.data, deshacer/rehacer, guardar/publicar, traducciones, elige editor (escritorio / móvil nuevo / móvil viejo)
    EditorWorkspace.jsx (922)    ← editor ACTIVO (escritorio > 750 px y celular con `movil`): riel TOOLS, barras contextuales, Dibujar, PDF, color
    EditCanvas.jsx (677)         ← lienzo editable: ReactHost en editMode + popovers + Capas (ModuleLayers/PdfLayers) + capa de trazo
    ToolPanels.jsx               ← DesignPanel (paleta, paletas sugeridas, textura, "Dock y secciones"/EstiloAvanzado)
    LayerPanels.jsx / PhotosPanel.jsx / UploadsPanel.jsx ← paneles Elementos / Fotos / Subidos (compartidos con SideEvents)
    AiTextPanel.jsx, LiaRewrite.jsx ← Lia escribe/reescribe textos (POST /api/ai/write)
    WalletPanelInvitacion.jsx + datosPaseWallet.js ← adaptador del panel Pase digital (invitation.wallet)
    MomentosPase.jsx + reglasMomentosPase.js ← momentos propios del pase en PDF (wallet.momentos, wallet.zona)
    LinkPanelInvitacion.jsx      ← Imagen del link (data.linkImage; lee columna url_image)
    ElementBar, TextBar, ModuleBar, SeparatorBar, MomentBar, PaletteBar, ImagesBar, LinkBar, GiftCardBar, DateBar, CoverMediaBar, SongBar ← barras contextuales sobre la pieza
    *StylePicker.jsx (Greeting/People/Gallery/Gift/Notice/Destination/Dress/Itinerary/Countdown) ← catálogos de estilo por módulo (los usa ModuleBar/DateBar)
    ModuleLayers.jsx / ModuleOrder.jsx / moduleList.js ← panel Capas (activo) / columna de orden (solo flujo legacy sin Capas)
    layerItems.js, useEditorCatalog.js ← alta de elementos sueltos; catálogo editor_categories/editor_assets
    textStyle.js, colorUtils.js, barControls.jsx, SortableThumbs.jsx, deviceSizes.js, DevicePreview.jsx
    BuildContent.jsx             ← marco de teléfono + ReactHost (LEGACY en BuildPage; vivo en /preview y labs de Admin)
    ButtonsMenu.jsx, BuildMenu.jsx ← barra de módulos + formularios (LEGACY en BuildPage; vivos en /preview)
    BuildTour.jsx                ← tour antd (apagado por flag)
    ColorPanel.jsx               ← MUERTO (nadie lo importa)
  Build/BuildSections/           ← formularios por módulo (Build*.jsx) del editor viejo, vía index.js → PageSections/BuildMenu
    CoverMedia, CoverTitleStyle, CoverDateStyle, ModuleStyle ← piezas reutilizadas por EditCanvas (vivas)
    lugarPrincipal.js, addressFields.js ← reglas compartidas
    TypographyPanel.jsx          ← MUERTO
  InvitationSections/**          ← render viejo de la invitación dentro de vite: MUERTO completo
  Pdf/                           ← invitación en PDF
    convertirPdf.js (pdfjs-dist, conversión 2: 1440 + HD 3072, links), pdfsSubidos.js (Storage), useSubirPdf.jsx (subir/usar/mejorar + Lia)
    PdfToolPanel ("Mi PDF"), PdfBar, PdfLayers, BotonesPanel + botonesPdf.js, volverADiseno.js, pdfInvitacion.js (esPdf/SECCION_PDF)
    EstiloAvanzado.jsx + estiloPdf.js ("Controles del invitado", data.estiloPdf), MuestrarioCanvas.jsx, ModoAvanzadoBar.jsx
    InfoEventoPdf.jsx + reglasInfoEventoPdf.js (data.pdfInfo), leerDatosPdf.js (POST /api/ai/pdf-info)
src/modules/Editor/              ← piezas compartidas invitación + side events/Pop + Save the Date
  EditorShell.jsx (riel agrupado, Capas, dock, gestos iPad, inmersivo), EditorMovilShell.jsx, LienzoInmersivo.jsx, inmersivo.js
  LayersPanel.jsx, Elemento.jsx (PopElemento), vector.js (SVG saneado), Dibujo.jsx + dibujoData.js, textoElemento.js, elementoInfo.js
  ColoresIOS.jsx, ColorPopover.jsx, useColorPopover.js, usePanelColor.jsx, Deslizador.jsx (reemplazo del Slider de antd)
  WalletPanel.jsx + PaseWallet.jsx (simulador Apple Wallet), useElementClipboard.js, useEditorMovil.js, useZoomTexto.js
src/modules/SaveTheDate/         ← SaveTheDatePage.jsx (2600), StdCanvas, StdBarras, SaveTheDateTour, colorBoton.js
src/components/Host/             ← iframes a iattend.events: ReactHost (/host/), SideEventHost (/side-event-host), SaveTheDateHost (/save-the-date-host)
src/components/BuildMenu/BuildMenu.jsx ← menú "activar / invertir / fondo / separador" por módulo del editor viejo (lo usan los Build*.jsx)
src/components/IslaLia/          ← aviso tipo Dynamic Island (mostrarIsla), raíz propia en <body>
src/components/Invitation/       ← Logos.jsx (vivo), GiftCards.jsx (vivo vía Gift/GiftDrawer); resto MUERTO
```

---

### 2.6 Área: Invitados, mesas, WhatsApp, ventas, prospectos, header

```
src/modules/GuestManagement/
  GuestsPage.jsx (3588 líneas)     ← /dashboard/guests: escalera de pasos, vista compacta, envíos WhatsApp, recordatorios, isla de lote, drawer de mesas
  GuestsImportPage.jsx             ← /dashboard/guests/import (página legacy del importador; links de Lia / Save the Date)
  GuestAddTiles.jsx + guest-add-tiles.css ← menú "Agregar": Individual / De otro evento / bloque "Desde Excel" (PRO o Pops+)
  GuestsTour.jsx                   ← tour antd de la página (solo escritorio, se abre la 1ª vez)
  exportarInvitados.js             ← Excel con diseño (exceljs dinámico + file-saver), hojas Invitados y Mesas
  guests-redesign.css (1910)       ← CSS global del rediseño (tokens --gx-* en :root)
  guests-import.css                ← estilos de GuestsImportPage
  insertguests.js (2371)           ← SEED/fixture con datos reales y un insert comentado — MUERTO (ver G)
  GuestsOverview/
    GuestsOverview.jsx(.module.css)← tab "Seguimiento" (qué hacer hoy, avance, embudo, tarjeta Lia)
    GuestsPie.jsx                  ← pastel SVG propio del embudo
    LiaPlanModal.jsx               ← modal "qué haría Lia" — Lia aún no acciona (placeholder)
    MesasWidget.jsx                ← widget de mesas con queries propias a Supabase
  Importar/
    ImportarInvitados.jsx (959)    ← importador "con Lia" (Excel/CSV/pegado/otro evento), revisión y confirmación
    leerLista.js                   ← parseo con SheetJS, mapeo local, problemas, repetidos, payload final
    HojaImportar.jsx(.module.css)  ← hoja (portal) que baja de una barra y envuelve ImportarInvitados
  Reminders/
    RemindersPanel.jsx (756)       ← panel de recordatorios (banco de plantillas, audiencia, reglas, envío por lote)
    reminderVariables.js           ← REMINDER_VARIABLES, segmentos, reglas, resolución de parámetros
    WhatsappBubble.jsx             ← vista previa del mensaje (también la usa Admin › Recordatorios)
    DeadlineDialog.jsx             ← diálogo de fecha límite (rsvp_deadline)
    sendFailures.js                ← clasifica fallos de Meta leyendo invitation_send_batch_items
    primerCuadro.js                ← useImagenEncabezado: video → primer cuadro JPG / WebP → JPG, subido a Storage
  Tables/  (acomodo de mesas)
    TablesPage.jsx (2385)          ← lienzo 3500×3500, CRUD de mesas y elementos del salón, paneles, tour, demo
    DynamicTable.jsx + dynamic-table.css ← una mesa en el mapa; drag manual (mousemove/touchmove); soltar invitado HTML5
    TablePanel.jsx(.module.css)    ← panel de mesa (vista v/h, sillas, giro, mover, vaciar, eliminar)
    TablesList.jsx                 ← vista lista de mesas (bloquear, renombrar, sentar)
    GuestPanel.jsx / AddGuestsPicker.jsx ← lista lateral de invitados y selector "Sentar en la Mesa #N"
    TransferPicker.jsx             ← mover invitado(s) a otra mesa
    LayoutElement.jsx              ← elementos del salón (layout_elements)
    Onboarding.jsx                 ← alta guiada de mesas (cuántas, formas, acomodo inicial)
    AutoLayoutModal.jsx + autoLayout.js ← acomodos automáticos (LAYOUTS, buildLayout, suggestLayout)
    SeatingChrome.jsx              ← AddMenu, ProgressStrip
    TablesTour.jsx + tourDemoData.js ← tour con mesas/invitados de demo
    useTableHistory.js             ← deshacer/rehacer (30 pasos) del mapa
    asientos.js                    ← lógica de asientos (guests.seat)
    sillas.js                      ← geometría de sillas (posicionesSillas), iniciales, ángulos
    seatingGeometry.js             ← lienzo, cajas giradas, choques, findFreeSpot, relaxOverlaps
    organization-table.css (984)   ← CSS global del mapa
  WhatsappMessages/
    WhatsappMessages.jsx + whatsapp-messages.css ← buzón de conversaciones
    OpenChat/OpenChat.jsx + open-chat.css        ← chat abierto, respuesta free text, media
    phone.js                       ← phoneFormatter
src/modules/Sales/        ← /sales (portal de vendedores con JWT propio)
  SalesApp.jsx, RequireVendorSession.jsx, VendorSessionContext.jsx, VendorLogin.jsx
  VendorPanel.jsx, VendorNewSale.jsx (670), VendorPayment.jsx
  salesApi.js, paymentUtils.js, salesFormat.js, SalesUi.jsx (+ .module.css de cada uno)
src/modules/Prospectos/   ← /tablero (kanban de prospectos de Instagram, @dnd-kit)
  ProspectosPage.jsx, ProspectosBoard.jsx, ProspectoCard.jsx, ProspectoDetailDrawer.jsx,
  AsignarVendedorModal.jsx, prospectosApi.js, estados.js, nivelInteres.js
src/modules/Header/
  Header.jsx (1136)        ← HeaderBuild (páginas sueltas) y HeaderDashboard (/dashboard/*)
  PassesPill.jsx           ← contador/editor de pases (invitations.tickets)
  MobileActionsFab.jsx     ← FAB de celular (créditos, etc.)
  SupportTicketModal.jsx   ← botón Ayuda → POST /api/support/tickets
src/modules/Footer/
  FooterApp.jsx, enlacesFooter.js, footer-app.css ← pie común de la app
src/components/Create/
  GuestsCRUD.jsx (939)     ← drawer alta/edición de invitado (+ acompañantes), guests o side_events_guests
  CalculateTier/CalculateTier.jsx ← cuestionario para calcular prioridad A–D (todo local)
  NewInvitationDrawer.jsx  ← alta de invitación nueva (plantilla, URL, plan, checkout o gratis)
src/components/WhenToSend/WhenToSend.jsx ← popover/hoja con iframe a iattend.events/envio-invitacion/save-the-date
```

---

### 2.7 Área: Admin (/admin, labs, guards)

```
src/router/
  AdminHOC.jsx                 guard de /admin y labs: lee localStorage.session.user.role === 'Administration' [Confirmado en código]
  RequireSalesOrAdmin.jsx      guard de /tablero: role ∈ ['Administration','sales'] (localStorage) [Confirmado en código]

src/pages/Admin/
  AdminPage.jsx                entry delgado: importa AdminPanel.css y pinta <AdminLayout/> [Confirmado en código]
  AdminLayout.jsx (814)        shell: rail, topbar, SUBTABS, resolverRuta, reglas de dueño, carga global (profiles, invitations, conversaciones, tickets), canal Realtime [Confirmado en código]
  AdminTopbar.jsx              contexto + portales a las ranuras de la topbar: EnTopbarFiltros, EnTopbarAccion, AccionTopbar, Segmentado, SelectFiltro [Confirmado en código]
  AdminModal.jsx (+css)        modal propio del panel (reemplaza Modal de antd) [Confirmado en código]
  AdminShell.module.css        estilos del shell nuevo [Confirmado en código]
  admin-tokens.css             tokens --ac-* (importado por AdminLayout y GiftBrandLabPage) [Confirmado en código]
  AdminPanel.css               CSS global del panel VIEJO — 0 clases usadas (ver G) [Confirmado en código]
  BuzonDrawer.jsx (+css)       bandeja de WhatsApp (Buzón › Mensajes), reusa OpenChat [Confirmado en código]
  FeedbackAdminPage.jsx (+css) Buzón › Reviews (event_feedback) [Confirmado en código]
  SalesAdminPage.jsx (779,+css) panel viejo de ventas — NADIE lo importa (código muerto) [Confirmado en código]
  TextureLabPage.jsx           /admin/texture-lab: alta/edición de texturas [Confirmado en código]
  FontLabPage.jsx              /admin/font-lab: buscar e instalar Google Fonts [Confirmado en código]
  GiftBrandLabPage.jsx (+css)  /admin/gift-brand-lab: marcas de mesa de regalos [Confirmado en código]
  giftBrandStyle.js            helpers de gradiente/contraste para GiftBrandLab [Confirmado en código]
  CatalogoInvitaciones/        Laboratorio › Catálogo: grilla paginada de invitaciones con preview BuildContent [Confirmado en código]
  adminConstants.js            TEST_EMAILS, tieneRol, crearFiltroDePrueba, esEventoActivo, fechaDeEvento [Confirmado en código]
  adminCharts.js               paleta MARCA / COLOR_POR_ANIO / COLOR_POR_PLAN, tokens y opciones de Chart.js [Confirmado en código]
  analiticaCalculos.js         cálculos puros de la analítica (meses, medianas, créditos, temas de Lia…) [Confirmado en código]
  analiticaDatos.js            traerTodo / traerTodoEnParalelo (paginación de 1000 filas de PostgREST) [Confirmado en código]
  ventasCalculos.js            IVA, cargos por venta, KPIs, neto; comisión especial por vendedor hardcodeado [Confirmado en código]
  tipoDeCambio.js              hook USD→MXN (open.er-api.com, respaldo fijo) [Confirmado en código]
  useContador.js               contador animado (respeta reduced-motion) [Confirmado en código]
  buzonConversaciones.js       helpers de conversaciones de get_conversations_v2 [Confirmado en código]
  supportTickets.js            TEMAS / ESTADOS / pendientes() de support_tickets [Confirmado en código]
  *AdminApi.js (13 archivos)   clientes axios a /api/admin/* (ver D) [Confirmado en código]
  gastosFijosApi.js            API + fórmulas de meta/punto de equilibrio [Confirmado en código]
  sections/
    HoySection.jsx, HoyActividad.jsx       Hoy (punto de equilibrio, cobranza, Stripe, STD/Pops, reportes)
    EventosSection.jsx (850)               Eventos (Calendario/Activos/Todos/Pruebas; invitaciones/side/Pops)
    EventosCalendario.jsx                  calendario mensual de eventos
    EventosSecundarios.jsx                 tabla de side events / Pops
    EditarInvitacion.jsx                   "Editar información": editor columna-por-columna de invitations
    useSideEventsAdmin.js                  carga ligera de side_events + conteo de side_events_guests
    UsuariosSection.jsx (614)              Usuarios por rol (clientes/planners/admin/mkt/test)
    NuevoPlanner.jsx                       alta de planner
    VendedoresSection.jsx                  Usuarios › Vendedores › Registrados
    InteresadosSection.jsx                 Usuarios › Vendedores › Solicitudes (colaboradores_interesados)
    VentasSection.jsx                      contenedor de Ventas (pestañas + filtros Mes/Año)
    IngresosSection.jsx (1133)             Ingresos y comisiones + Histórico
    VentasCharts.jsx, MetaDelMes.jsx       gráficas y meta/gastos fijos
    StripeSection.jsx                      Ventas › Stripe (solo lectura)
    PreciosSection.jsx                     Ventas › Precios (CatalogoPrecios embebido)
    EventosAnalitica.jsx                   contenedor de Analítica (9 etapas)
    Analitica{Resumen,Invitaciones,Envios,Respuestas,Modulos,FuncionesNuevas,Lia,Promedio,Storage}.jsx
    NotificacionesSection.jsx              Buzón › Reportes (support_tickets)
    PlanesSection.jsx + DescriptionEditor  Configuración › Planes
    OnboardingSection.jsx                  Configuración › Onboarding (con iframe /onboarding-preview)
    RecordatoriosSection.jsx               Configuración › Recordatorios (reminder_templates)
    LaboratorioSection.jsx                 Laboratorio (Fonts/Texturas/Regalos/Elementos/Catálogo/Tests)
    EditorCatalogLab.jsx                   Laboratorio › Elementos (editor_categories / editor_assets / app_settings)
    TestsDeIframe.jsx, CapaInvitacion.jsx, ConfirmarPrueba.jsx, datosTest1.js   Laboratorio › Tests (banco de iframes)
```

---

### 2.8 Área: Design system y documentación (transversal)

```
index.html                         ← carga Google Fonts (2 <link>, l.35 y l.40) + preconnect a iattend.events
vite.config.js                     ← puerto 3000 strictPort (l.22-23), plugin funcionesCliente (l.9-20)
eslint.config.js                   ← reglas (l.25-29)
vercel.json                        ← 7 redirects legacy a iattend.events + rewrite /save-the-date.html + catch-all
scripts/og-pages.mjs               ← post-build: copia dist/index.html con metas OG por ruta (corre en `npm run build`)
scripts/plantilla-invitados.mjs    ← genera public/plantillas/plantilla-invitados-iattend.xlsx
public/assets/fonts/               ← 10 archivos de fuentes de marca self-hosted
src/styles/index.js                ← importa (side-effect) las hojas globales; lo importa src/main.jsx:3
src/styles/index.css               ← @font-face de marca (l.5-90) + :root con ~335 tokens (l.99-595)
src/styles/antd.css                ← overrides globales de antd (slider, color-picker, Tour)
src/styles/{header,footer,create,land-page,invitations}/*.css ← CSS global legacy (importado vía index.js)
src/styles/modules/*.css           ← CSS global de secciones de invitación (NO va en index.js; solo lo importa código muerto, ver G)
src/context/AntdProvider.jsx       ← ConfigProvider: tema antd (token + components), locale es_ES, tooltips por clic en touch
src/modules/GuestManagement/guests-redesign.css  ← tokens --gx-* en :root (l.16-27) + clases .gx-* (1 910 líneas)
src/modules/SideEvents/popsEditorTema.css        ← tokens --ed-* por html[data-pops-editor=pop|business|craft] (1 012 líneas)
src/pages/Board/popsTema.css                     ← CSS de la View Transition del cambio de estilo de Pops (26 líneas)
src/pages/Admin/admin-tokens.css                 ← tokens --ac-* del panel /admin (56 tokens, 118 líneas)
.claude/skills/iattend-design-system/            ← skill: SKILL.md + references/{colors,typography,components}.md
docs/*.md (32) + docs/funciones/*.md (13)        ← documentación interna / pública (/funciones)
*.md raíz (6) + supabase-*.sql raíz (8)          ← notas de sesión, pricing, migraciones sueltas
```

Volumen CSS **[Confirmado en código]**: 196 `*.module.css` + 65 CSS globales = **110 613 líneas** (83 606 en modules, 27 007 globales). Además **2 260** `style={{…}}` inline en JSX.
Archivos CSS más grandes: `src/pages/PreviewMood/preview-mood.css` (4 916), `src/modules/SideEvents/SideEventEditor.module.css` (2 150), `src/pages/Board/PopsApp/PopsAppMisPops.module.css` (2 055), `src/pages/Board/PlannerLayout.module.css` (1 963), `src/styles/invitations/my-guests.css` (1 913), `guests-redesign.css` (1 910).

---

## 3. Rutas / endpoints

### 3.1 Rutas del router (tabla completa)

Fuente: `src/router/AppRouter.jsx:59-136`. react-router v6 ordena por especificidad, así que `/admin` (declarada después de `/*`) sí funciona. [Confirmado en código]

| Ruta | Componente | Guard / auth | Notas |
|---|---|---|---|
| `/`, `/invitations` | `InvitationsPage` → `PlannerLayout` (y `PopsApp` en el espacio Pops) | ninguno en el router; la página lee la sesión | `:63,65` |
| `/scanner` | `ScannerPage` | ninguno; "clave" de 4 caracteres en la UI | `:64`; ver riesgos |
| `/dashboard` | `DashboardPage` | ninguno (dentro de `DashboardRealtimeProvider`) | `:68` |
| `/dashboard/build` | `BuildPage` | ninguno | `:69` |
| `/dashboard/guests` | `GuestsPage` | ninguno | `:70` |
| `/dashboard/guests/import` | `GuestsImportPage` | ninguno | `:71`; solo links de Lia / Save the Date |
| `/dashboard/side` | `SideEvents` (`?id=` boda, `?pop=`/`?flash=` Pop) | ninguno en router; `puedeGestionarPop` en el editor | `:72` |
| `/dashboard/savethedate` | `SaveTheDatePage` | ninguno | `:73` |
| `/dashboard/photowall` | `PhotoWallPage` | ninguno | `:74` |
| `/dashboard/success` | `Success` | ninguno | `:75`; nada navega aquí |
| `/features` | `FeaturesPage` (`pages/FeatruesPage.jsx`, con typo) | público | `:78` |
| `/login` | `Login` (o `LoginPops` con `espacio=pops`/`accion`) | público | `:79` |
| `/crear-pop` | `SideEvents invitado` en su propio `DashboardRealtimeProvider` | público (Pop de prueba local) | `:82` |
| `/linktree` | `LinkTree` | público | `:83` |
| `/legal` | `LegalPage` | público | `:84` |
| `/funciones`, `/funciones/:tema` | `FuncionesPage` | público | `:86-87` |
| `/luma` | `Lia` a pantalla completa | ninguno | `:88` |
| `/preview` | `PreviewMoodPage` | público | `:89` |
| `/onboarding-preview` | `OnboardingPreviewPage` | público (iframe del admin) | `:91` |
| `/login-pops-preview` | `LoginPopsPreview` | solo si `import.meta.env.DEV` | `:93` |
| `/save-the-date` | `SaveTheDatePage demo` | público | `:95` |
| `/checkout` | `CheckoutPage` | ninguno en router | `:96` |
| `RUTA_CATALOGO` (`/precios/<id>`) | `PreciosPage` | "secreto" en el bundle | `:97`, `pages/Precios/catalogoPrecios.js` |
| `/comprar/:clave` | `ComprarPage` | público | `:98` |
| `/*` | `PageNotFound` | — | `:99` |
| `/admin` | `AdminPage` | `AdminHOC` (rol `Administration` desde `localStorage.session`) | `:101-106`, `src/router/AdminHOC.jsx:6-10` |
| `/sales` | `SalesApp` | sesión propia de vendedor (JWT en `localStorage.vendor_session`) | `:108` |
| `/tablero` | `ProspectosPage` | `RequireSalesOrAdmin` (roles `Administration`/`sales` desde localStorage) | `:110-115` |
| `/admin/texture-lab`, `/admin/font-lab`, `/admin/gift-brand-lab` | labs | `AdminHOC` | `:117-136` |

Además, `DashboardChat` (`AppRouter.jsx:7-18`) monta el orbe de Lia en `/dashboard/*`, excepto en un Pop y en `/dashboard/build` en el celular. [Confirmado en código]

### 3.2 Endpoints del backend que usa el front

#### Índice generado: rutas del backend que aparecen en el código

Generado buscando literales `/api/...` en `src/**/*.{js,jsx}` (`:p` = segmento armado con `${...}`). No incluye rutas armadas sin el literal `/api/` (p. ej. `${API}/conversaciones` sobre una base que ya trae `/api/whats`); esas están en la tabla por área. El método HTTP y la auth de cada una están en las tablas por área de la sección 5. [Confirmado en código]

| Ruta | Usos | Ejemplos (archivo:línea) |
|---|---|---|
| `/api/admin/editor-catalog` | 2 | `src/pages/Admin/editorCatalogAdminApi.js:5`, `src/pages/Admin/editorCatalogAdminApi.js:8` |
| `/api/admin/fonts` | 2 | `src/pages/Admin/fontsAdminApi.js:14`, `src/pages/Admin/fontsAdminApi.js:19` |
| `/api/admin/fonts/:p` | 1 | `src/pages/Admin/fontsAdminApi.js:24` |
| `/api/admin/fonts/google-search` | 2 | `src/pages/Admin/fontsAdminApi.js:29`, `src/pages/Admin/fontsAdminApi.js:34` |
| `/api/admin/gastos-fijos` | 2 | `src/pages/Admin/gastosFijosApi.js:52`, `src/pages/Admin/gastosFijosApi.js:57` |
| `/api/admin/gift-brands` | 3 | `src/hooks/useGiftBrands.js:8`, `src/pages/Admin/giftBrandsAdminApi.js:14` (+1) |
| `/api/admin/gift-brands/:p` | 2 | `src/pages/Admin/giftBrandsAdminApi.js:24`, `src/pages/Admin/giftBrandsAdminApi.js:29` |
| `/api/admin/invitaciones` | 1 | `src/pages/Admin/catalogoAdminApi.js:14` |
| `/api/admin/invitaciones-disponibles` | 1 | `src/pages/Admin/salesAdminApi.js:44` |
| `/api/admin/invitaciones/:id` | 1 | `src/pages/Admin/sections/EditarInvitacion.jsx:8` |
| `/api/admin/invitaciones/:p` | 1 | `src/pages/Admin/catalogoAdminApi.js:36` |
| `/api/admin/invitaciones/:p/data` | 1 | `src/pages/Admin/catalogoAdminApi.js:19` |
| `/api/admin/invitaciones/:p/planner` | 1 | `src/pages/Admin/catalogoAdminApi.js:26` |
| `/api/admin/lia/datos` | 2 | `src/pages/Admin/catalogoAdminApi.js:60`, `src/pages/Admin/sections/AnaliticaLia.jsx:8` |
| `/api/admin/onboarding-slides` | 2 | `src/pages/Admin/onboardingAdminApi.js:14`, `src/pages/Admin/onboardingAdminApi.js:19` |
| `/api/admin/onboarding-slides/:p` | 2 | `src/pages/Admin/onboardingAdminApi.js:24`, `src/pages/Admin/onboardingAdminApi.js:29` |
| `/api/admin/onboarding-slides/reorder` | 1 | `src/pages/Admin/onboardingAdminApi.js:34` |
| `/api/admin/pagos` | 1 | `src/pages/Admin/salesAdminApi.js:24` |
| `/api/admin/planners` | 1 | `src/pages/Admin/usuariosAdminApi.js:40` |
| `/api/admin/planners/:p/beneficios` | 1 | `src/pages/Admin/usuariosAdminApi.js:33` |
| `/api/admin/planners/beneficios` | 1 | `src/pages/Admin/usuariosAdminApi.js:28` |
| `/api/admin/plans` | 1 | `src/pages/Admin/plansAdminApi.js:14` |
| `/api/admin/plans/:p` | 1 | `src/pages/Admin/plansAdminApi.js:19` |
| `/api/admin/pops/:p/creditos` | 1 | `src/pages/Admin/catalogoAdminApi.js:42` |
| `/api/admin/reminder-templates` | 2 | `src/pages/Admin/reminderTemplatesAdminApi.js:9`, `src/pages/Admin/reminderTemplatesAdminApi.js:12` |
| `/api/admin/reminder-templates/:p` | 2 | `src/pages/Admin/reminderTemplatesAdminApi.js:15`, `src/pages/Admin/reminderTemplatesAdminApi.js:18` |
| `/api/admin/reminder-templates/reorder` | 1 | `src/pages/Admin/reminderTemplatesAdminApi.js:21` |
| `/api/admin/settings` | 2 | `src/pages/Admin/editorCatalogAdminApi.js:39`, `src/pages/Admin/editorCatalogAdminApi.js:40` |
| `/api/admin/settings/:p` | 1 | `src/pages/Admin/editorCatalogAdminApi.js:41` |
| `/api/admin/storage` | 3 | `src/pages/Admin/catalogoAdminApi.js:67`, `src/pages/Admin/catalogoAdminApi.js:70` (+1) |
| `/api/admin/stripe/resumen` | 1 | `src/pages/Admin/stripeAdminApi.js:15` |
| `/api/admin/support-tickets` | 1 | `src/pages/Admin/supportTicketsAdminApi.js:14` |
| `/api/admin/support-tickets/:p` | 1 | `src/pages/Admin/supportTicketsAdminApi.js:19` |
| `/api/admin/usuarios/:p` | 1 | `src/pages/Admin/usuariosAdminApi.js:15` |
| `/api/admin/usuarios/:p/pops-prueba` | 1 | `src/pages/Admin/usuariosAdminApi.js:48` |
| `/api/admin/usuarios/proveedores` | 1 | `src/pages/Admin/usuariosAdminApi.js:21` |
| `/api/admin/vendedores` | 2 | `src/pages/Admin/salesAdminApi.js:29`, `src/pages/Admin/salesAdminApi.js:34` |
| `/api/admin/vendedores/:p` | 1 | `src/pages/Admin/salesAdminApi.js:39` |
| `/api/admin/ventas` | 3 | `src/pages/Admin/salesAdminApi.js:14`, `src/pages/Admin/salesAdminApi.js:49` (+1) |
| `/api/admin/ventas/:p` | 1 | `src/pages/Admin/salesAdminApi.js:19` |
| `/api/ai/chat` | 1 | `src/pages/Lia/Lia.jsx:581` |
| `/api/ai/chat/action-feedback` | 2 | `src/pages/Lia/Lia.jsx:723`, `src/pages/Lia/Lia.jsx:749` |
| `/api/ai/chat/approve` | 1 | `src/pages/Lia/Lia.jsx:684` |
| `/api/ai/chat/feedback` | 2 | `src/pages/Lia/Lia.jsx:765`, `src/pages/Lia/Lia.jsx:774` |
| `/api/ai/chat/reject` | 1 | `src/pages/Lia/Lia.jsx:717` |
| `/api/ai/credits/:p` | 1 | `src/pages/Lia/Lia.jsx:475` |
| `/api/ai/credits/packages/list` | 2 | `src/pages/Lia/Lia.jsx:303`, `src/pages/Lia/Lia.jsx:313` |
| `/api/ai/credits/purchase` | 1 | `src/pages/Lia/Lia.jsx:335` |
| `/api/ai/greeting` | 1 | `src/pages/Lia/Lia.jsx:519` |
| `/api/ai/pdf-info` | 2 | `src/modules/Invitation/Pdf/leerDatosPdf.js:6`, `src/modules/Invitation/Pdf/leerDatosPdf.js:26` |
| `/api/ai/write` | 4 | `src/modules/Invitation/Build/PageSections/AiTextPanel.jsx:12`, `src/modules/Invitation/Build/PageSections/AiTextPanel.jsx:45` (+2) |
| `/api/auth/create-user` | 5 | `src/components/Auth/CreateUser.jsx:57`, `src/components/Auth/CreateUser.jsx:58` (+3) |
| `/api/auth/ensure-account` | 2 | `src/context/SessionBridge.jsx:34`, `src/helpers/services/saveTheDateDraft.js:132` |
| `/api/comprar` | 1 | `src/pages/Precios/ComprarPage.jsx:25` |
| `/api/comprar/:clave` | 1 | `src/pages/Precios/ComprarPage.jsx:10` |
| `/api/configuracion-pagos` | 1 | `src/modules/Sales/salesApi.js:77` |
| `/api/guests/import/confirm` | 1 | `src/modules/GuestManagement/Importar/ImportarInvitados.jsx:460` |
| `/api/guests/import/desde-evento` | 1 | `src/modules/GuestManagement/Importar/ImportarInvitados.jsx:140` |
| `/api/guests/import/eventos` | 5 | `src/modules/GuestManagement/GuestsImportPage.jsx:31`, `src/modules/GuestManagement/GuestsPage.jsx:143` (+3) |
| `/api/guests/import/existentes` | 1 | `src/modules/GuestManagement/Importar/ImportarInvitados.jsx:95` |
| `/api/guests/import/map` | 1 | `src/modules/GuestManagement/Importar/ImportarInvitados.jsx:200` |
| `/api/invitation/add-owner` | 1 | `src/pages/Admin/sections/EventosSection.jsx:216` |
| `/api/invitation/create-free` | 4 | `src/components/Payment/functions.js:120`, `src/helpers/services/saveTheDateDraft.js:184` (+2) |
| `/api/invitation/create-from-preview` | 1 | `src/pages/PreviewMood/PreviewMoodPage.jsx:172` |
| `/api/invitation/remove-owner` | 1 | `src/pages/Admin/sections/EventosSection.jsx:235` |
| `/api/invitation/save-preview/:p` | 1 | `src/pages/PreviewMood/PreviewMoodPage.jsx:154` |
| `/api/invitation/update-credits` | 1 | `src/pages/Admin/catalogoAdminApi.js:49` |
| `/api/invitation/update-data` | 1 | `src/modules/Invitation/Build/PageSections/BuildPage.jsx:757` |
| `/api/invitation/update-fields` | 1 | `src/modules/Header/Header.jsx:404` |
| `/api/invitations/:id/acceso` | 1 | `src/modules/Header/Header.jsx:330` |
| `/api/invitations/:id/confirmacion-publica` | 1 | `src/modules/Header/Header.jsx:320` |
| `/api/invitations/:p/acceso` | 1 | `src/modules/Header/Header.jsx:335` |
| `/api/lector/pop` | 1 | `src/pages/Scanner/ScannerPage.jsx:23` |
| `/api/pagos` | 3 | `src/modules/Sales/salesApi.js:63`, `src/modules/Sales/salesApi.js:66` (+1) |
| `/api/pagos/:p/comprobante` | 2 | `src/modules/Sales/salesApi.js:71`, `src/pages/Admin/salesAdminApi.js:61` |
| `/api/payment/create-checkout` | 5 | `src/components/Payment/PlansModal/PlansModal.jsx:17`, `src/components/Payment/functions.js:50` (+3) |
| `/api/payment/create-checkout-gift` | 1 | `src/components/Payment/functions.js:131` |
| `/api/payment/create-checkout-invitation` | 2 | `src/components/Payment/functions.js:86`, `src/components/Payment/functions.js:87` |
| `/api/payment/create-checkout-plan` | 2 | `src/components/Payment/functions.js:105`, `src/components/Payment/functions.js:106` |
| `/api/payment/create-checkout-preview` | 2 | `src/pages/Checkout/CheckoutPage.jsx:152`, `src/pages/PreviewMood/PublishModal.jsx:111` |
| `/api/payment/create-free` | 1 | `src/components/Payment/functions.js:121` |
| `/api/payment/prices` | 2 | `src/components/Payment/functions.js:6`, `src/components/Payment/functions.js:7` |
| `/api/photos/:p` | 1 | `src/components/PhotoWall/PhotoWall.jsx:127` |
| `/api/photos/likes/event/:p` | 1 | `src/components/PhotoWall/PhotoWall.jsx:78` |
| `/api/planner/beneficios` | 1 | `src/pages/PlannerEvent/plannerEventApi.js:9` |
| `/api/planner/eventos` | 1 | `src/pages/PlannerEvent/plannerEventApi.js:13` |
| `/api/planner/eventos/:p/cliente` | 1 | `src/pages/PlannerEvent/plannerEventApi.js:40` |
| `/api/planner/eventos/checkout` | 1 | `src/pages/PlannerEvent/plannerEventApi.js:17` |
| `/api/planner/pop` | 6 | `src/modules/SideEvents/PopInvitado/borradorPop.js:4`, `src/pages/Board/PopsApp/MakeAPop.jsx:27` (+4) |
| `/api/planner/pop/:id/cliente` | 1 | `src/modules/SideEvents/EnviarPop.jsx:12` |
| `/api/planner/pop/:p/cliente` | 1 | `src/pages/PlannerEvent/plannerEventApi.js:35` |
| `/api/planner/pop/checkout` | 1 | `src/pages/PlannerEvent/plannerEventApi.js:32` |
| `/api/planner/pop/correo-preview` | 2 | `src/pages/Board/PopsApp/MakeAPop.jsx:21`, `src/pages/PlannerEvent/plannerEventApi.js:29` |
| `/api/planner/pop/precio` | 1 | `src/pages/PlannerEvent/plannerEventApi.js:22` |
| `/api/plans` | 4 | `src/hooks/usePlans.js:6`, `src/hooks/usePlans.js:19` (+2) |
| `/api/pops/suscripcion/:p` | 1 | `src/pages/Board/PopsApp/suscripcionPlus.js:51` |
| `/api/pops/suscripcion/pagos` | 2 | `src/pages/Board/PopsApp/PopsAppPagos.jsx:10`, `src/pages/Board/PopsApp/PopsAppPagos.jsx:39` |
| `/api/prospectos` | 1 | `src/modules/Prospectos/prospectosApi.js:14` |
| `/api/prospectos/:p` | 1 | `src/modules/Prospectos/prospectosApi.js:35` |
| `/api/prospectos/:p/asignar` | 1 | `src/modules/Prospectos/prospectosApi.js:24` |
| `/api/prospectos/:p/estado` | 1 | `src/modules/Prospectos/prospectosApi.js:29` |
| `/api/prospectos/:p/solicitar-activacion` | 1 | `src/modules/Prospectos/prospectosApi.js:40` |
| `/api/prospectos/mis-prospectos` | 1 | `src/modules/Prospectos/prospectosApi.js:19` |
| `/api/save-the-date/:p/reactions/:p` | 1 | `src/modules/SaveTheDate/SaveTheDatePage.jsx:262` |
| `/api/side-events/:clave/acceso` | 1 | `src/modules/SideEvents/acceso.js:14` |
| `/api/side-events/:id/asistentes` | 1 | `src/modules/SideEvents/datosAsistentes.js:100` |
| `/api/side-events/:id/confirmacion-publica` | 1 | `src/modules/SideEvents/SideEvents.jsx:2803` |
| `/api/side-events/:id/plan` | 2 | `src/modules/SideEvents/PlanPops/planPopsUI.js:4`, `src/modules/SideEvents/PlanPops/planPopsUI.js:28` |
| `/api/side-events/:p/archivar` | 1 | `src/pages/Board/PopsApp/PopsAppMisPops.jsx:193` |
| `/api/side-events/:p/chat-moderacion` | 1 | `src/modules/SideEvents/Workspace/useMensajesChat.js:21` |
| `/api/side-events/:p/chat/:p` | 1 | `src/modules/SideEvents/Workspace/InteractionMenu.jsx:68` |
| `/api/side-events/:p/chat/:p/restaurar` | 1 | `src/modules/SideEvents/Workspace/InteractionMenu.jsx:86` |
| `/api/side-events/:p/guardar` | 1 | `src/modules/SideEvents/guardarSideEvent.js:18` |
| `/api/side-events/:p/plan` | 1 | `src/modules/SideEvents/SideEvents.jsx:442` |
| `/api/side-events/:p/registro-respuestas` | 1 | `src/modules/SideEvents/Formularios/useFormularios.js:79` |
| `/api/storage/adopt-temp` | 1 | `src/helpers/services/saveTheDateDraft.js:94` |
| `/api/storage/package` | 3 | `src/modules/Invitation/Build/PageSections/UploadsPanel.jsx:30`, `src/modules/Invitation/Build/PageSections/UploadsPanel.jsx:114` (+1) |
| `/api/storage/pop-material/borrar` | 1 | `src/modules/SideEvents/Acceso/materialApi.js:43` |
| `/api/storage/pop-material/subida` | 2 | `src/modules/SideEvents/Acceso/materialApi.js:10`, `src/modules/SideEvents/Acceso/materialApi.js:27` |
| `/api/storage/pop-upgrade` | 2 | `src/helpers/services/storageQuota.js:11`, `src/modules/Invitation/Build/PageSections/UploadsPanel.jsx:146` |
| `/api/storage/temp-sweep` | 1 | `src/helpers/services/saveTheDateDraft.js:76` |
| `/api/storage/upgrade` | 2 | `src/helpers/services/storageQuota.js:7`, `src/modules/Invitation/Build/PageSections/UploadsPanel.jsx:147` |
| `/api/support/tickets` | 4 | `src/modules/GuestManagement/Reminders/RemindersPanel.jsx:340`, `src/modules/Header/SupportTicketModal.jsx:102` (+2) |
| `/api/token` | 1 | `src/helpers/services/spotify.js:13` |
| `/api/translation/invitation` | 1 | `src/helpers/services/translationApi.js:24` |
| `/api/translation/languages` | 1 | `src/helpers/services/translationApi.js:16` |
| `/api/vendedores/login` | 1 | `src/modules/Sales/salesApi.js:38` |
| `/api/vendedores/me/resumen` | 1 | `src/modules/Sales/salesApi.js:41` |
| `/api/vendedores/me/ventas` | 1 | `src/modules/Sales/salesApi.js:44` |
| `/api/ventas` | 1 | `src/modules/Sales/salesApi.js:56` |
| `/api/ventas/:id/enviar` | 1 | `src/modules/Sales/VendorNewSale.jsx:35` |
| `/api/ventas/:p/enviar` | 1 | `src/modules/Sales/salesApi.js:60` |
| `/api/ventas/check-cliente` | 1 | `src/modules/Sales/salesApi.js:50` |
| `/api/ventas/check-url` | 1 | `src/modules/Sales/salesApi.js:47` |
| `/api/ventas/clientes` | 1 | `src/modules/Sales/salesApi.js:53` |
| `/api/wallet/actualizar` | 1 | `src/modules/Invitation/Build/PageSections/BuildPage.jsx:771` |
| `/api/wallet/bienvenida` | 2 | `src/pages/Scanner/ScannerPage.jsx:199`, `src/pages/Scanner/ScannerPage.jsx:203` |
| `/api/whats` | 4 | `src/modules/GuestManagement/GuestsPage.jsx:983`, `src/modules/GuestManagement/GuestsPage.jsx:984` (+2) |
| `/api/whats/bulk` | 2 | `src/modules/GuestManagement/GuestsPage.jsx:1601`, `src/modules/SideEvents/SideEvents.jsx:1004` |
| `/api/whats/conversaciones` | 2 | `src/modules/SideEvents/useBuzonPop.js:9`, `src/modules/SideEvents/useBuzonPop.js:15` |
| `/api/whats/conversaciones/leidos` | 1 | `src/modules/GuestManagement/WhatsappMessages/WhatsappMessages.jsx:11` |
| `/api/whats/freetext` | 1 | `src/modules/GuestManagement/WhatsappMessages/OpenChat/OpenChat.jsx:116` |
| `/api/whats/media/:p` | 1 | `src/modules/GuestManagement/WhatsappMessages/OpenChat/OpenChat.jsx:17` |
| `/api/whats/reminders` | 2 | `src/modules/GuestManagement/GuestsPage.jsx:1184`, `src/modules/SideEvents/SideEvents.jsx:750` |
| `/api/whats/reminders/bulk` | 3 | `src/modules/GuestManagement/GuestsPage.jsx:1648`, `src/modules/SideEvents/SideEvents.jsx:1029` (+1) |


### 3.3 Área: Núcleo, componentes compartidos y páginas sueltas

Todas en `src/router/AppRouter.jsx`. **Ninguna ruta de `/dashboard/*` tiene guard de sesión**: `DashboardLayout` solo envuelve en `DashboardRealtimeProvider` [Confirmado en código ·AppRouter.jsx:19-23,71-80]; cada página depende de `?id=` y de RLS.

| Ruta | Componente | Qué hace | Rol / guard | Línea |
|---|---|---|---|---|
| `/` | `InvitationsPage` | Home (lista de eventos / PlannerLayout) | ninguno (la página maneja sesión) | :67 |
| `/scanner` | `ScannerPage` | Lector de pases (invitación o Pop) | ninguno; clave en cliente (ver I) | :68 |
| `/invitations` | `InvitationsPage` | igual que `/` | ninguno | :69 |
| `/dashboard` | `DashboardPage` | Dashboard del organizador (bento / upsell / móvil) | ninguno + Realtime | :72 |
| `/dashboard/build` | `BuildPage` | Editor de invitación | ninguno + Realtime | :73 |
| `/dashboard/guests` | `GuestsPage` | Invitados y mesas | ninguno + Realtime | :74 |
| `/dashboard/guests/import` | `GuestsImportPage` | Importar (links de Lia / STD) | ninguno + Realtime | :75 |
| `/dashboard/side` | `SideEvents` | Side events / Pop (`?pop=`) | ninguno + Realtime | :76 |
| `/dashboard/savethedate` | `SaveTheDatePage` | Save the Date | ninguno + Realtime | :77 |
| `/dashboard/photowall` | `PhotoWallPage` | Photo Wall del organizador | ninguno + Realtime (canal propio en PhotoWall) | :78 |
| `/dashboard/success` | `Success` | Mensaje estático de créditos | ninguno; nadie navega aquí en src [Inferido] | :79 |
| `/features` | `FeaturesPage` | Landing de features | público; sin links internos (comentado en Header.jsx:56) | :82 |
| `/login` | `Login` | Login/registro I attend o `LoginPops` si `espacio=pops`/`accion` | público | :83 |
| `/crear-pop` | `SideEvents invitado` en `DashboardRealtimeProvider` | Editor de Pop sin cuenta | público | :86 |
| `/linktree` | `LinkTree` | Link tree público | público | :87 |
| `/legal` | `LegalPage` | Aviso de privacidad / proveedores | público | :88 |
| `/funciones`, `/funciones/:tema` | `FuncionesPage` | Docs de funciones para clientes | público | :90-91 |
| `/luma` | `Lia` | Lia a pantalla completa | público (backend valida Bearer) | :92 |
| `/preview` | `PreviewMoodPage` | Preview antes de comprar + onboarding | público | :93 |
| `/onboarding-preview` | `OnboardingPreviewPage` | Solo el wizard (iframe de Admin → Onboarding) | público | :95 |
| `/login-pops-preview` | `LoginPopsPreview` | Login de Pops con sesión abierta | **solo `import.meta.env.DEV`** | :97 |
| `/save-the-date` | `SaveTheDatePage demo` | Save the Date gratis sin cuenta | público | :99 |
| `/checkout` | `CheckoutPage` | Compra de planes | público | :100 |
| `RUTA_CATALOGO` (`/precios/<id>`) | `PreciosPage` | Catálogo de precios | público (id "secreto") | :101 |
| `/comprar/:clave` | `ComprarPage` | Link propio de venta → Stripe | público | :102 |
| `/*` | `PageNotFound` | 404 | — | :103 |
| `/admin` | `AdminPage` | Panel admin | `AdminHOC` (rol `Administration`, localStorage) | :105-110 |
| `/sales` | `SalesApp` | App de vendedores | sin guard de ruta (sesión propia del módulo) | :112 |
| `/tablero` | `ProspectosPage` | Tablero de prospectos | `RequireSalesOrAdmin` (localStorage) | :114-119 |
| `/admin/texture-lab` | `TextureLabPage` | Laboratorio de texturas | `AdminHOC` | :121-126 |
| `/admin/font-lab` | `FontLabPage` | Laboratorio de fuentes | `AdminHOC` | :128-133 |
| `/admin/gift-brand-lab` | `GiftBrandLabPage` | Marcas de mesa de regalos | `AdminHOC` | :135-140 |

- `DashboardChat`: monta `ChatContainer` solo si `pathname` empieza con `/dashboard`, no hay `?pop`/`?flash`, y no es `/dashboard/build` en móvil [Confirmado en código ·AppRouter.jsx:7-17].
- Rutas a nivel Vercel (antes del router): `/wedding|xv|bap|kids|event|party/:invitation_name` y `/side-event/:side_event_id` → `https://iattend.events/...` (302, `permanent:false`) [Confirmado en código ·vercel.json:2-38]; `/save-the-date` → `/save-the-date.html` (generado por og-pages) [Confirmado en código ·vercel.json:40].

---

### 3.4 Área: Board (/invitations), app de Pops, planner, precios y checkout

| Ruta | Componente | Qué hace | Rol / guard |
|---|---|---|---|
| `/`, `/invitations` | `InvitationsPage` (`src/router/AppRouter.jsx:67,69`) | Lista de eventos + espacios Weddings/Pops | No hay guard en el router. La página lee `localStorage.session` (`InvitationsPage.jsx:42`); si no existe hace `logout()` y manda a `/login` (`:298-303`). Rol = `esRolPlanner(sessions.user.role)` (`:53`) **[Confirmado en código]** |
| `/invitations?espacio=pops` | `PopsApp` dentro de `PlannerLayout` (`PlannerLayout.jsx:606`) | App de Pops | Planner/Admin siempre. Cliente solo si `tipoCuenta` lo deja (ver C.2) **[Confirmado en código]** |
| `?seccion=` | `test` (Inicio) · `clients` · `own` · `ideas` · `pagos` · `plus` (`PlannerLayout.jsx:164-179`) | En Pops se traduce con `PAGINA_DE` (`:607`): clients→mispops | — |
| `?view=data` | `PlannerDashboard` (`InvitationsPage.jsx:56,427`) | Dashboard del planner (solo Weddings, `PlannerLayout.jsx:253`) | Solo `isPlanner` |
| `?tema=` | ignorado mientras `TEMA_POPS_FIJO` exista (`PlannerLayout.jsx:278,303`) | — | — |
| Params de entrada | `welcome=1` (`InvitationsPage.jsx:113`), `evento_planner=ok` (`:364`), `success=true` (`:378`), `plus=ok` (`PopsApp.jsx:131`, `usePlanPops.js:38`), `accion`/`luego` (`PopsApp.jsx:159-192`) | Avisos y regreso de Stripe | — |
| `/checkout` | `CheckoutPage` (`AppRouter.jsx:100`) | Compra de plan de boda | Pública; al pagar sin sesión abre `AuthModal` (`CheckoutPage.jsx:142`) |
| `RUTA_CATALOGO` = `/precios/n26b3coei7jj2yc0` | `PreciosPage` (`AppRouter.jsx:101`, `catalogoPrecios.js:15`) | Catálogo con Payment Links y QR | Pública; solo la oculta el id (que viaja en el bundle) |
| (Admin › Ventas › Precios) | `CatalogoPrecios embebido` (`src/pages/Admin/sections/PreciosSection.jsx`) | El mismo catálogo | Admin |
| `/comprar/:clave` | `ComprarPage` (`AppRouter.jsx:102`) | `GET /api/comprar/:clave` → redirige a Stripe; `?estado=lista|cancelada` | Pública, sin auth |

Navegación interna: un Pop se abre en `/dashboard/side?pop=<id>` (`InvitationsPage.jsx:292-294`, `PlannerPopFlow.jsx:119`, `MakeAPop.jsx:149`); una invitación se abre en `/dashboard?id=` (`InvitationsPage.jsx:285-288`); escáner `/scanner?id=` (`:229`); `/admin` desde la barra o el menú (`PlannerLayout.jsx:406`, `PopsApp.jsx:349`).

---

### 3.5 Área: Editor de side events y Pops (modules/SideEvents)

| Ruta | Componente | Qué hace | Rol / guard |
|---|---|---|---|
| `/dashboard/side?id=<invitation_id>` | `SideEvents` (`src/router/AppRouter.jsx:76`, dentro de `DashboardLayout`) | Listado de side events de la boda → editor del side event elegido | Organizador de la invitación. En el componente no hay guard: depende de RLS y de `DashboardLayout` **[Inferido]** |
| `/dashboard/side?pop=<side_event_id>` (y `?flash=`) | `SideEvents` (`SideEvents.jsx:399` → `popId`) | Abre directo el editor del Pop, sin listado (`SideEvents.jsx:2930-2932`) | `puedeGestionarPop` (`SideEvents.jsx:2172`; `src/helpers/invitation/popEvents.js:33-42`): dueño, planner asignado o `Administration` (rol leído de `profiles`). Si no pasa, redirige a `/invitations` **[Confirmado en código]** |
| `/dashboard/side?pop=prueba` | `SideEvents` (`POP_DEMO_ID`, `SideEvents.jsx:209`) | Pop en blanco que vive solo en el navegador (`popEnBlanco`, `:210-236`). No guarda nada (`saveSideEvent` devuelve true en `:2381`) | Cualquiera con sesión **[Inferido]** |
| `/crear-pop` | `<DashboardRealtimeProvider><SideEvents invitado/>` (`AppRouter.jsx:86`) | Editor sin cuenta: Pop de prueba + borrador en `localStorage` `iattend_pop_borrador` (`PopInvitado/borradorPop.js:9`). Guardar / Enviar / Compartir abren `PedirCuenta` (`SideEvents.jsx:3452-3463`) | Pública, sin sesión **[Confirmado en código]** |

Parámetros de URL que lee: `id`, `pop`/`flash`, `free=1` (solo DEV, `:438`), `porEnviar=1` (Pop de prueba, `:3066`), `borrador=1` + `luego=compartir|enviar` (`:3503-3516`) **[Confirmado en código]**.

### 3.6 Área: Invitación, editor compartido, Save the Date y hosts

| Ruta | Componente | Qué hace | Rol / guard |
|---|---|---|---|
| `/dashboard/build?id=<invitationId>` | `BuildPage` (`src/router/AppRouter.jsx:73`) | Editor de la invitación | Dentro de `DashboardLayout` (`AppRouter.jsx:71`, solo `DashboardRealtimeProvider`). **Sin guard de auth en el router** [Confirmado en código]. `getNewInvitations` pide `supabase.auth.getSession()` y si no hay sesión solo hace `console.error` y no carga (`BuildPage.jsx:829-835`); el acceso real depende de RLS de `invitations` [Inferido]. |
| `/dashboard/build` + `?copyFrom=&copyContent=&copyStyles=` | `BuildPage` | Copia en memoria otra invitación (Catálogo de admin) sin guardar | `BuildPage.jsx:327-331`, `:893-958` [Confirmado en código]. Cualquier usuario puede pasar `copyFrom`; la lectura depende de RLS [Inferido]. |
| `/dashboard/savethedate?id=<invitationId>` | `SaveTheDatePage` (`AppRouter.jsx:77`) | Editor del Save the Date + invitados + reacciones | Igual que arriba, sin guard; sin `id` redirige a `/invitations` (`SaveTheDatePage.jsx:387-391`). |
| `/save-the-date` | `SaveTheDatePage demo` (`AppRouter.jsx:99`) | Save the Date gratis sin cuenta: borrador en localStorage; guardar pide cuenta (`askForAccount`) | Pública [Confirmado en código]. |
| `/preview` | `PreviewMoodPage` (fuera de área) | Usa `ButtonsMenu`, `BuildMenu`, `BuildContent` del editor viejo | `src/pages/PreviewMood/PreviewMoodPage.jsx:9-11` [Confirmado en código]. |
| (sin ruta) Admin labs | `TextureLabPage`, `FontLabPage`, `CatalogoInvitaciones`, `TestsDeIframe`, `OnboardingWizard` | Reutilizan `BuildContent` (`minimalControls`) y `FontLabPage` también `BuildCover/BuildGenerals/BuildQuote` | `src/pages/Admin/FontLabPage.jsx:9-12` [Confirmado en código]. |

Selección de editor en `BuildPage` [Confirmado en código]:
- Escritorio (`!matchMedia('(max-width: 750px)')`, `BuildPage.jsx:332`) → `HeaderDashboard` + `EditorWorkspace` (`:1036-1068`).
- Celular con `EDITOR_MOVIL_INVITACION = true` (`:18`) → `EditorWorkspace movil` con botón Publicar propio (`:1072-1113`).
- Celular con flag en false → editor viejo `ButtonsMenu + BuildMenu + BuildContent` (`:1116-1150`).
- `DashboardChat` (Lia) no se monta en `/dashboard/build` en celular (`AppRouter.jsx:15`).

---

### 3.7 Área: Invitados, mesas, WhatsApp, ventas, prospectos, header

| Ruta | Componente | Qué hace | Rol / guard | Evidencia |
|---|---|---|---|---|
| `/dashboard/guests?id=<invitación>` | `GuestsPage` (default export) | Gestión de invitados de la boda | **Sin guard de ruta**; envuelta en `DashboardLayout` = solo `DashboardRealtimeProvider` (no revisa sesión). La protección real es RLS de Supabase + auth del backend. [Confirmado en código] | `src/router/AppRouter.jsx:19-23`, `:74` |
| `/dashboard/guests/import?id=…[&side_events_id=…\|&pop=…]` | `GuestsImportPage` | Importador en página completa; vuelve a guests / side | Igual, sin guard | `src/router/AppRouter.jsx:75`, `src/modules/GuestManagement/GuestsImportPage.jsx:13-21` |
| `/sales` | `SalesApp` → `RequireVendorSession` | Portal de vendedores: panel, nueva venta, cobro, "enviar después" | Login propio con código (PIN) → JWT de vendedor en `localStorage.vendor_session`; validez solo revisando `exp` del JWT en el cliente | `src/router/AppRouter.jsx:112`, `src/modules/Sales/RequireVendorSession.jsx:6-31`, `src/modules/Sales/salesApi.js:4-30` |
| `/tablero` | `ProspectosPage` en `RequireSalesOrAdmin` | Kanban de prospectos | `session.user.role ∈ ['Administration','sales']` leído de `localStorage` (solo cliente). Admin ve todos; `sales` solo los suyos | `src/router/AppRouter.jsx:114-118`, `src/router/RequireSalesOrAdmin.jsx:3-21`, `src/modules/Prospectos/ProspectosPage.jsx:10-11` |

Pantallas internas sin ruta propia:
- Mapa de mesas: `Drawer` dentro de GuestsPage con `<TablesPage invitationID onClose>` (`src/modules/GuestManagement/GuestsPage.jsx:3455-3479`).
- Tabs de GuestsPage: `seguimiento` (GuestsOverview), `creado`, `esperando`, `confirmado`, `rechazado` (`STEP_DEFS`, `GuestsPage.jsx:2463-2469`) + `recordatorios` (no está en la escalera; se abre con `openReminders`, desde el header `onOpenReminders` `GuestsPage.jsx:3203,3364`). [Confirmado en código]
- Vista Pasos vs Compacta (`localStorage iattend_vista_invitados`, `GuestsPage.jsx:130-131`); Compacta solo escritorio y sin tour (`GuestsPage.jsx:2503`).

---

### 3.8 Área: Admin (/admin, labs, guards)

#### B.1 Rutas del router

| Ruta | Componente | Guard | Rol | Evidencia |
|---|---|---|---|---|
| `/admin` | `AdminPage` → `AdminLayout` | `AdminHOC` | `Administration` | `src/router/AppRouter.jsx:105-110` [Confirmado en código] |
| `/admin/texture-lab` | `TextureLabPage` | `AdminHOC` | `Administration` | `src/router/AppRouter.jsx:121-126` [Confirmado en código] |
| `/admin/font-lab` | `FontLabPage` | `AdminHOC` | `Administration` | `src/router/AppRouter.jsx:128-133` [Confirmado en código] |
| `/admin/gift-brand-lab` | `GiftBrandLabPage` | `AdminHOC` | `Administration` | `src/router/AppRouter.jsx:135-140` [Confirmado en código] |
| `/tablero` | `ProspectosPage` (`src/modules/Prospectos/`, fuera de esta área) | `RequireSalesOrAdmin` | `Administration` o `sales` | `src/router/AppRouter.jsx:114-119` [Confirmado en código] |

- Guards: ambos leen `JSON.parse(localStorage.getItem("session"))` y exigen `session.logged && session.user` con el rol; si no, `<Navigate to="/" />` (`src/router/AdminHOC.jsx:5-17`, `src/router/RequireSalesOrAdmin.jsx:3-20`) [Confirmado en código]. **No consultan Supabase ni el backend**: el rol es lo que haya en localStorage (ver I).
- Entradas al panel desde la app: `src/modules/Header/Header.jsx:57` (`adminOnly`), `src/pages/Board/PlannerLayout.jsx:406,818`, `src/pages/Board/PopsApp/PopsApp.jsx:349` [Confirmado en código].
- `/tablero` es Prospectos (no admin), pero también accesible a admin. `docs/prospectos-tablero.md` lo cubre [Inferido].

#### B.2 Navegación interna de `/admin` (query params `?tab=&sub=`)

Constantes en `src/pages/Admin/AdminLayout.jsx`:
- `ROUTES` = `hoy, buzon, eventos, clientes, planners, vendedores, admin, mkt, test, ventas, analitica, lab, configuracion` (`:47-49`) [Confirmado en código].
- Ruta por defecto / inválida / no permitida → `hoy` (`:197-198`) [Confirmado en código].
- `goTo(key, sub)` escribe `tab`/`sub` en la URL con `replace` (`:228-239`) [Confirmado en código].

**SUBTABS** (`:55-93`; la primera visible es la de entrada, `subValida` `:189-193`):

| Ruta (`tab`) | Grupo rail | Pestañas (`sub`) | Componente | Solo dueño |
|---|---|---|---|---|
| `hoy` | Operación | — | `HoySection` (`:520-530`) | no (pero Stripe/enlaces a Ventas sí, ver abajo) |
| `buzon` | Operación | `mensajes` · `reportes` · `reviews` | `BuzonDrawer` / `NotificacionesSection` / `FeedbackAdminPage` (`:569-586`) | `reviews` sí |
| `eventos` | Operación | `calendario` · `activos` · `todos` · `pruebas` | `EventosSection` (`:593-605`) | no |
| `clientes`,`planners`,`admin`,`mkt`,`test` | Usuarios | — | `UsuariosSection rol={route}` (`:531-548`) | no |
| `vendedores` | Usuarios | `registrados` · `solicitudes` (en el contenido, `SUBTABS_EN_CONTENIDO` `:94`) | `VendedoresSection` / `InteresadosSection` (`:549-562`) | **sí** |
| `ventas` | Negocio | `ingresos` · `historico` · `stripe` · `precios` | `VentasSection tab` (`:563-564`) | **sí** |
| `analitica` | Negocio | `envios` (Últimos 30 días) · `eventos` · `historial` (Envíos) · `respuestas` · `modulos` (Mesas y side events) · `nuevas` · `lia` · `promedio` (Perfil) · `storage` | `EventosAnalitica etapa` (`:565-568`) | no |
| `lab` | Estudio | (propio: `?subtab=` fonts · texturas · regalos · elementos · catalogo · tests) | `LaboratorioSection` (`:591-592`; `sections/LaboratorioSection.jsx:14,69`) | no |
| `configuracion` | pie del rail | `planes` · `onboarding` · `recordatorios` | `PlanesSection` / `OnboardingSection` / `RecordatoriosSection` (`:587-590`) | `planes` sí |

- Rol por ruta de Usuarios (`ROL_DE_RUTA` `:162`): `planners→planner`, `vendedores→sales`, `admin→Administration`, `mkt→mkt`, `test→test`; cualquier otro rol o vacío → `clientes` (`rutaDePerfil` `:163`) [Confirmado en código].
- Barra inferior móvil (`TAB_BAR` `:154-159`): Hoy, Buzón, Eventos, Ventas (esta última filtrada por `puedeVer`, `:767-768`) [Confirmado en código].
- Laboratorio usa **otro param** (`subtab`, no `sub`) y su propio estado (`sections/LaboratorioSection.jsx:68-85`) [Confirmado en código].

**resolverRuta** (`:166-174`) y legados [Confirmado en código]:
- `RUTAS_LEGADAS` (`:98-106`): `notificaciones→buzon/reportes`, `mensajes→buzon/mensajes`, `feedback→buzon/reviews`, `planes→configuracion/planes`, `onboarding→configuracion/onboarding`, `herramientas→lab`, `usuarios→clientes`.
- `ventas&sub=vendedores` → `vendedores/registrados`; `ventas&sub=interesados` → `vendedores/solicitudes` (`:169-170`).
- `SUBS_LEGADAS` (`:108-111`): `ventas.ventas→ingresos`; `analitica.resumen→envios`, `analitica.mesas|side→modulos`.
- Los labs regresan con links legados: TextureLab/FontLab → `/admin?tab=herramientas&subtab=texturas|fonts` (`TextureLabPage.jsx:209,343`, `FontLabPage.jsx:384`), GiftBrandLab → `/admin?tab=lab&subtab=regalos` (`GiftBrandLabPage.jsx:14`). Funcionan vía `RUTAS_LEGADAS.herramientas` [Confirmado en código].

**Acción principal de la topbar** (`HEAD` `:384-440`) [Confirmado en código]: Eventos → "Agregar evento" (picker de perfil → `NewInvitationDrawer`, `:459-490,809-811`); Clientes y Pruebas → "Nuevo usuario"/"Nueva cuenta" (`CreateAccount` en dropdown, `:492-510`; muestra la contraseña devuelta `usuarioCreado.pass`, `:785-807`); Laboratorio → "Crear" navega a `/admin/font-lab` (`:438`). Planners pone "Nuevo planner" y Vendedores "Nuevo vendedor" vía `EnTopbarAccion` (`sections/UsuariosSection.jsx:526-535`) [Confirmado en código].

#### B.3 Reglas de "solo el dueño"

- `CORREO_DEL_DUENIO = '<correo del dueño>'` (`AdminLayout.jsx:40`); `esDuenio = session.user.email === CORREO_DEL_DUENIO` leído de **localStorage** (`:178-179`) [Confirmado en código].
- `RUTAS_RESERVADAS = {ventas, vendedores}` (`:43`), `SUBS_RESERVADAS = {reviews, planes}` (`:44`) [Confirmado en código].
- Se filtra en rail (`:444-451`), tabbar (`:767-768`), `goTo` (`:230`), ruta inicial (`:198`) y en el `switch` (`:550,564,580,589`) [Confirmado en código].
- Hoy: `puedeAbrirVentas={esDuenio}` (`:524`) solo oculta los enlaces "ver ventas/cobranza/Stripe" y el recuadro "Saldo en Stripe"; **no** oculta ingresos, meta y saldo por cobrar (`sections/HoySection.jsx:94-96,123,128,135-139,292,329,361`) [Confirmado en código].
- Protección del backend: solo `/api/admin/stripe/resumen` declara "solo el dueño (validarDuenio en el backend)" en un comentario (`stripeAdminApi.js:12`) [Confirmado en código ·del comentario / S del backend]. CLAUDE.md dice que `validarDuenio` cierra también `/api/admin/plans` [Sin confirmar, no verificable en este repo]. Para `/api/admin/ventas`, `/api/admin/vendedores`, `/api/admin/gastos-fijos`, `/api/pagos` y `event_feedback` (Reviews) el front no indica ningún cierre por dueño → **cualquier admin** puede llamarlos [Inferido].

---

## 4. Funciones del producto y su estado

### 4.1 Mapa de estado (consolidado)

| Función | Estado | Evidencia principal |
|---|---|---|
| Listado `/invitations` (PlannerLayout, espacios Weddings / Pops) | Activo | `pages/Board/PlannerLayout.jsx:606` |
| App de Pops (`PopsApp`: Inicio, Mis Pops, Clientes, Pagos, tabla Pops+) | Activo | `TEMA_POPS_FIJO = 'azul'` en `pages/Board/usePopsTema.js:30` lleva siempre a `PopsApp` |
| Secciones Pops anteriores (`PopsSection`, `PopsInicio`, `PopsInicioAzul`, `PopsAzul`, `PopsBusiness`, `PopsCraft`, `PopsHero`) | Legacy / muerto (nunca se montan; siguen en el bundle por `StickerFlotante`) | ver detalle del área Board |
| Ideas (Pops) | Apagado por flag | `MOSTRAR_IDEAS = false`, `pages/Board/PopsApp/PopsApp.jsx:55` |
| Tema claro/oscuro de la app de Pops | Apagado por flag | `MOSTRAR_TEMA = false`, `PopsApp.jsx:60` |
| Modo prueba al crear Pops | Apagado por flag | `MODO_PRUEBA_POP = false`, `pages/PlannerEvent/modoPruebaPop.js:6` |
| Crear Pop: `MakeAPop` (principal) / `PlannerPopFlow` (solo desde Weddings y onboarding) | Activo / parcialmente legacy | detalle Board |
| Planes Free / Pops+ y suscripción Stripe | Activo (UI); el cumplimiento real es del backend | `usePlanPops.js`, `/api/pops/suscripcion/*` |
| Editor de Pops / side events de escritorio (`SideWorkspace` sobre `EditorShell`) | Activo | `modules/SideEvents/SideEvents.jsx` |
| Editor nuevo del celular (`EditorMovil`) | Activo | `EDITOR_MOVIL_NUEVO = true`, `SideEvents.jsx:117` |
| Editor "story" viejo del celular | Muerto (inalcanzable) | `SideEvents.jsx:5277-5556` detrás del corte en `:5214` |
| Selector de estilo del editor de Pops | Apagado por flag | `SELECTOR_ESTILO_EDITOR = false`, `SideEvents.jsx:109` |
| Tour de side events / invitación | Apagado por flag | `TOUR_SIDE_ACTIVO = false` (`SideEvents.jsx:121`), `TOUR_INVITACION_ACTIVO = false` (`BuildPage.jsx:22`) |
| Tour "¿Cómo funciona?" de Pops | Activo | `modules/SideEvents/PopInvitado/TourPop.jsx` |
| Envío masivo de invitaciones (boda y side events) | Apagado por flag | `SHOW_BULK_SEND = false` (`GuestsPage.jsx:62`, `SideEvents.jsx:141`) |
| Envío individual de invitación por WhatsApp / recordatorios / buzón | Activo | detalle Invitados |
| Editor de la invitación (`EditorWorkspace`, escritorio y celular) | Activo | `EDITOR_MOVIL_INVITACION = true`, `BuildPage.jsx:18` |
| Editor viejo de la invitación (`ButtonsMenu`/`BuildMenu`/`Build*.jsx`/`BuildContent`) | Legacy, pero vivo en `/preview` y en labs del admin | detalle Invitación |
| Invitación en PDF, controles del invitado, información del evento con Lia | Activo | `modules/Invitation/Pdf/*` |
| Traducciones de la invitación | A medias: la sincronización corre, pero el selector de idioma no se alcanza desde el editor actual | `BuildPage.jsx:32-189,495-609,722-749` |
| Pase digital (Apple Wallet) | Activo | `modules/Editor/WalletPanel.jsx`, `/api/wallet/*` |
| Dibujar (invitación y Pops) | Activo (solo escritorio) | `EditorWorkspace.jsx:263` |
| Save the Date (con cuenta y demo) | Activo | `modules/SaveTheDate/SaveTheDatePage.jsx` |
| Invitados (tarjetas, vista compacta, GuestsCRUD) | Activo | `modules/GuestManagement/GuestsPage.jsx` |
| Mesas con asientos y giro | Activo | `modules/GuestManagement/Tables/*` |
| Importar invitados (Excel con Lia, "De otro evento") | Activo | `modules/GuestManagement/Importar/*` |
| Lia del dashboard (chat SSE, acciones) | Activo; bloqueada en Lite/Paperless | `pages/Lia/Lia.jsx`, `ChatContainer.jsx:72-80` |
| Photo Wall del organizador | Activo | `components/PhotoWall/PhotoWall.jsx` |
| Lector de pases `/scanner` | Activo (con riesgos graves) | `pages/Scanner/ScannerPage.jsx` |
| Dashboard + Upsell Lite/Paperless | Activo | `pages/Dashboard/*` |
| Checkout, catálogo de precios, `/comprar/:clave` | Activo | `pages/Checkout`, `pages/Precios` |
| Portal de vendedores `/sales` / Prospectos `/tablero` | Activo | `modules/Sales`, `modules/Prospectos` |
| Admin (Hoy, Buzón, Eventos, Usuarios, Vendedores, Ventas, Analítica, Configuración, Laboratorio) | Activo | `pages/Admin/*` |
| `SalesAdminPage` (panel viejo de ventas) | Muerto | sin importadores |
| Reviews ("Ahora no") | A medias | `components/FeedbackPrompt/useFeedbackTrigger.js:41-44` lee `skipped`, nada lo escribe |
| Regala I attend / GiftDrawer | A medias / inalcanzable | `RegalaIAttend.jsx:129` (TODO), `GiftDrawer` nunca se abre |
| Interfaz en inglés | Inalcanzable (nada escribe `localStorage.lang`) | `src/i18n.js:11` |
| Render viejo de la invitación en vite (`InvitationSections`, `components/Invitation/*`, `pages/Extras/InvitationPage`) | Muerto | sección 8 |

### 4.2 Área: Núcleo, componentes compartidos y páginas sueltas

| Feature | Qué hace | Archivos | Estado | Evidencia |
|---|---|---|---|---|
| Sesión de la app | `login()` guarda `localStorage.session = {logged,user}`; `init` lee claves `logged` y `user` que **nadie escribe** → tras recargar `logged=false` y `user=null` hasta que SessionBridge vuelve a loguear | AuthProvider.jsx, SessionBridge.jsx | activo, con bug | AuthProvider.jsx:8-12 vs :31-37; grep sin `setItem('logged'|'user')` [Confirmado en código] |
| SessionBridge | Con sesión de Supabase y sin `localStorage.logged` → `POST /api/auth/ensure-account` y `login()`. Como `logged` nunca se escribe, **corre en cada arranque con sesión** (salvo borrador STD) | SessionBridge.jsx | activo | SessionBridge.jsx:27-45 [Confirmado en código]; consecuencia [Inferido] |
| Logout | `localStorage.clear()`; **no hay `supabase.auth.signOut()` en todo src** | AuthProvider.jsx:44-52 | activo, incompleto | grep `signOut` = 0 [Confirmado en código]; el refresh token no se revoca en servidor [Inferido] |
| Login I attend | email/contraseña (Supabase), lee `profiles`, Google/Apple OAuth (`redirectTo` = destino), registro vía `/api/auth/create-user` con entrada automática; carrusel de videos de Storage `landing` | Login.jsx | activo | Login.jsx:140-199,221-259 [Confirmado en código] |
| Login de Pops | mismo flujo por props cuando `espacio=pops` o `accion` | LoginPops.jsx, Login.jsx:129,305-326 | activo | [Confirmado en código] |
| Crear usuario (admin) | `CreateAccount` con `Role` y Bearer | Auth/CreateUser.jsx (lo usa AdminLayout) | activo | CreateUser.jsx:51-65 [Confirmado en código] |
| Selección de idioma de la app | i18n lee `localStorage.lang`, pero **nada lo escribe ni llama `changeLanguage`** (el toggle está comentado) → inglés inalcanzable desde la UI | i18n.js:11, Login.jsx:100-104 | apagado (de facto) | grep `setItem('lang'` solo comentado [Confirmado en código] |
| Planes (catálogo) | `usePlans` → `GET /api/plans`, superficies landing/checkout/app, MSI (`planTerms`) | hooks/usePlans.js | activo | usePlans.js:16-27,63-74,163-180 [Confirmado en código] |
| Stripe: checkout de plan/créditos/upgrade | `handleCheckout` → `/api/payment/create-checkout` (Bearer); `handleCheckoutPopCredits` (sideEventId); `handleCheckoutInvitation`; `handleCreateFree`; sondeo de plan con `iattend_pending_plan` (sessionStorage) | Payment/functions.js | activo | functions.js:15-126 [Confirmado en código] |
| `handleCheckoutPlan`, `handleCheckoutGift` | checkout de plan por usuario / regalo | Payment/functions.js:97,128 | muerto | sin importadores [Confirmado en código] |
| PRICE_IDS / PRODUCTS | price ids hardcodeados (créditos, planes, upgrades, side event) | Payment/functions.js:143-185 | activo | también hardcode suelto en PublishModal.jsx:78 y catalogoPrecios.js [Confirmado en código] |
| Créditos (desktop/móvil) | selector de paquetes con `GET /api/payment/prices` | Payment/Credits/Credits.jsx, CreditsMobile.jsx | activo | Credits.jsx:19,94-95 [Confirmado en código] |
| CreditController | saldo de `invitations.credits` o `side_events.credits` + Realtime vía `useDashboardRealtime` | Payment/CreditController/* | activo | CreditController.jsx:24-51 [Confirmado en código] |
| PlansModal | elegir plan para invitación free (plansFor('app')) | Payment/PlansModal | activo (DashboardPage) | PlansModal.jsx:20-35 [Confirmado en código] |
| UpgradeBanner / ProModal | banner flotante y modal Lite→PRO (`UPGRADE_TO_PRO`) | Payment/UpgradeBanner | activo (SideEvents, GuestsPage, BuildPage, Dashboard) | UpgradeBanner.jsx:79,91 [Confirmado en código] |
| PlanActivationModal | confeti/estado al volver de Stripe | Payment/PlanActivation | activo (DashboardPage) | [Confirmado en código] |
| PlanPricing / InstallmentPicker | precio + plazos MSI | Payment/PlanPricing (Checkout), InstallmentPicker (PublishModal) | activo | [Confirmado en código] |
| AdvisorButton | botón WhatsApp de asesor | Payment/AdvisorButton | activo | [Confirmado en código] |
| Upsell Lite/Paperless | rejilla 1200 px + RailPro, SiguientePasoLite, ComparadorPlanes, BurbujaLia, ChipPlan, UpsellMovil; "Mejorar" → `/api/payment/create-checkout` con price de `UPGRADES` | pages/Dashboard/Upsell/* | activo | useMejorarPlan.js:23-41; planesUpsell.js:33-37 [Confirmado en código] |
| Dashboard | lee invitación, versiones, fotos, STD, side events, guests; bento; feedback; sondeo de plan | DashboardPage.jsx | activo | DashboardPage.jsx:95-171,183-192 [Confirmado en código] |
| Feedback (reviews) | botón tras ≥N días y con versión publicada; `upsert` a `event_feedback`; lee `skipped` pero nada lo escribe | FeedbackPrompt/useFeedbackTrigger.js, FeedbackModal.jsx | activo / "Ahora no" a medias | useFeedbackTrigger.js:18,41-44,67-73 [Confirmado en código] |
| FeedbackBanner, FeedbackButton | variantes del aviso | FeedbackPrompt/* | muertos | sin importadores [Confirmado en código] |
| Photo Wall (organizador) | masonry, canal `event_photos_{eventId}` (solo INSERT), likes `GET /api/photos/likes/event/:id`, borrar `DELETE /api/photos/:id` (Bearer), descarga por `public_url` | PhotoWall/PhotoWall.jsx, Dashboard/PhotoWallPage.jsx | activo | PhotoWall.jsx:41-74,78,127-129,144 [Confirmado en código] |
| Lia (chat) | saludo, chat SSE (`stream:true`, `lang`, timeout 60 s con AbortController), aprobar/rechazar acciones, feedback, créditos IA y compra con créditos I attend | pages/Lia/Lia.jsx, liaApi.js, ChatContainer.jsx, AISiri (WebGPU) | activo | Lia.jsx:18,303-345,475,519,581-725,749-774 [Confirmado en código] |
| Lia bloqueada en Lite/Paperless | ChatContainer lee `invitations.plan` y no abre | ChatContainer.jsx:72-80 | activo | [Confirmado en código] |
| Scanner | lista de eventos, clave, QR (html5-qrcode), llegadas, Realtime `scanner_guests_{id}` / `scanner_pop_{id}`, Pops por backend con `x-clave-lector` + sondeo 5 s, aviso Wallet | pages/Scanner/* | activo | ScannerPage.jsx:19-24,111-206,262-284 [Confirmado en código] |
| Preview / onboarding | `/preview` con invitación demo (localStorage), crear/guardar preview por backend, PublishModal → checkout-preview con `lookupKey` | pages/PreviewMood/* | activo | PreviewMoodPage.jsx:119,154,172; PublishModal.jsx:111-121 [Confirmado en código] |
| Onboarding wizard | slides de `onboarding_slides` con `DEFAULT_SLIDES` de respaldo; iframe de iattend.events | OnboardingWizard.jsx, onboardingSlides.js | activo (Invitations, Checkout, Preview, Admin) | onboardingSlides.js:99-115 [Confirmado en código] |
| Regala I attend | drawer con precios; botón "Enviar regalo" sin acción | RegalaIAttend.jsx | a medias | RegalaIAttend.jsx:129 TODO [Confirmado en código] |
| GiftDrawer | drawer de regalo; botón sin `onClick`; `setGiftVisible(true)` nunca se llama | Gift/GiftDrawer.jsx | muerto (inalcanzable) | GiftDrawer.jsx:222; InvitationsPage.jsx:44,400 [Confirmado en código] |
| GiftCards | tarjetas de mesa de regalos | Gift/GiftCards | activo vía TableGifts [Inferido: depende de que TableGifts esté vivo] | [Confirmado en código ·importador] |
| Funciones (docs cliente) | `docs/funciones/NN-*.md?cliente` filtrado al compilar, render con `marked` + `dangerouslySetInnerHTML` | pages/Funciones/*, vite.config.js | activo | funcionesDocs.js:9-13; FuncionesPage.jsx:65,145; vite.config.js:9-17 [Confirmado en código] |
| LinkTree | 3 invitaciones de ejemplo por `invitations.mongo_id` (ids de Mongo viejos) | Extras/LinkTree | activo, legacy | LinkTree.jsx:18-31 [Confirmado en código] |
| Legal | aviso de privacidad; menciona OpenAI, Anthropic, Google, Meta, Stripe, Supabase | Extras/Legal | activo | LegalPage.jsx:82-85 [Confirmado en código] |
| Features page | lista desde `t('features_page.items')` | FeatruesPage.jsx | activo, sin enlaces internos | FeatruesPage.jsx:12 [Confirmado en código] |
| Success | texto fijo de créditos | Success/Success.jsx | huérfano [Inferido] | sin `navigate('/dashboard/success')` en src [Confirmado en código] |
| Texturas / Fuentes / Ajustes / Marcas | contextos y hooks de catálogo | TexturesContext, FontsContext, useAppSetting, useGiftBrands | activo | [Confirmado en código] |
| Spotify | búsqueda de canciones desde el navegador | helpers/services/spotify.js | activo (CancionPop, STD, SongBar, BuildGenerals) | spotify.js:11-24 [Confirmado en código] |
| Traducción de invitación | idiomas y traducción contra API de iattend-events con Bearer | helpers/services/translationApi.js | activo (LanguageSelector, BuildPage) | translationApi.js:4-24 [Confirmado en código] |
| Clima (OpenWeather) | `ForecastWeather` vía `useWeather` + `apiWeather` | components/Invitation/Weather.jsx → Steps → Card → InvitationSections/Itinerary | probablemente muerto [Inferido] | Itinerary solo lo importan `InvitationSections/index.js` (sin importadores) y `InvitationPage` (muerta) [Confirmado en código] |
| Componentes UI vivos | BottomSheet, CustomLink, ImagesStorage/StorageImages, LanguageSelector, MobileFields, NotificationCard, PinCodeInput, Helpers (HowTo/Help/Icons/Conffeti/IconsImagesPicker) | — | activos | importadores en G-check [Confirmado en código] |

---

### 4.3 Área: Board (/invitations), app de Pops, planner, precios y checkout

#### C.1 Carga de `/invitations` — ACTIVO [Confirmado en código]
- Consulta `invitations`: un planner usa `.or(user_id.eq.uid, planner_id.eq.uid)`; cualquier otra cuenta, `.eq(user_id)` (`InvitationsPage.jsx:327-330`). Los Pops llegan con `fetchPopEvents` (`src/helpers/invitation/popEvents.js:16-17`, `side_events` con `invitation_id is null`) y se adaptan con `popComoInvitacion` (`InvitationsPage.jsx:336,343`).
- `esDeCliente` = `planner_id === uid && user_id !== uid` (`:70`); `esPorEnviar` = de cliente y sin `user_id` (`:77`).
- Tarjeta (`renderInvitationCard`, `:143-283`): portada, stats (días, confirmados, esperando), botón Empezar, y según el caso Enviar al cliente, escáner o copiar link (`:213-241`). Badges Pop / Ejemplo / Planner / Por enviar.
- Beneficios: `fetchBeneficios()` → `GET /api/planner/beneficios` (`:88`).
- **Código muerto dentro de la página [Confirmado en código]:** `NewInvitationDrawer` (`:398`) solo recibe `setVisible(false)` (`:380`) y nunca se abre. `GiftDrawer` (`:400`) igual: `setGiftVisible` nunca recibe `true`.

#### C.2 Espacios Weddings / Pops — ACTIVO [Confirmado en código]
- El espacio sale de `forzado ?? URL ?? sessionStorage iattend_espacio` (`PlannerLayout.jsx:156-159`). El tipo de cuenta se recuerda en `localStorage iattend_tipo_cuenta_<uid>` (`:144-151`).
- `soloPops` = cliente con Pops y sin boda real (`esBodaReal`: `started` o plan ≠ free, `:92`) (`:139`). `soloWeddings` = cliente sin Pops y `gratisPop === 0` (`:140`).
- **Como `gratisPop` vale siempre 0 (`:128`), un cliente sin Pops queda forzado a Weddings y no ve el selector ni la App de Pops** **[Confirmado en código]**. Consecuencia [Inferido, fuerte]: las acciones de entrada `accion=guardar-pop|plus|crear` (de `/crear-pop` y de la landing) las procesa solo `PopsApp` (`PopsApp.jsx:159-192`), y PopsApp no se monta para una cuenta de cliente nueva sin Pops. El parámetro `forzado` gana a `?espacio=pops` (`PlannerLayout.jsx:156`). Resultado: "Guardar mi Pop" con una cuenta recién creada probablemente no crea el Pop. Falta probarlo en el navegador.
- Las transiciones entre espacios usan `usePopsTransicion` (`PlannerLayout.jsx:321,330`).

#### C.3 Weddings (barra lateral / celular) — ACTIVO [Confirmado en código]
- Inicio = `PlannerExplore` (`PlannerLayout.jsx:529-537`). Clientes y Eventos = `PlannerEventList` con stats de `fetchPlannerData` + `buildStats` (`:239-251,538-548`). Vacíos con CTA (`:549-567`).
- Botón "Comprar evento": el planner abre el drawer en modo `compra`; el cliente va a `/checkout` (`InvitationsPage.jsx:432`). La tarjeta de regalos ("eventos gratis") sale si `free_events > 0` (`PlannerLayout.jsx:416-428`). El regalo de Pops (`:417,429-453`) está muerto.
- Menú del usuario: correo, tour (`OnboardingWizard`), Administrador (solo en celular para admin), cerrar sesión (`:373-409`). Las entradas `pops_gratis` y `estilo` están muertas (`gratisPop=0`, `conSelectorTema=false`).
- Cerrar sesión: si estaba en Pops regresa a `/login?espacio=pops` (`InvitationsPage.jsx:442`).

#### C.4 Dashboard del planner — ACTIVO [Confirmado en código]
- `PlannerDashboard` recibe las invitaciones asignadas (sin Pops; sin las `is_test` cuando ya hay reales) (`InvitationsPage.jsx:79-82,427`).
- Datos con `fetchPlannerData`: `guests`, `tables`, `side_events(hour:body->>hour)` (`src/components/PlannerDashboard/plannerData.js:18-41`).
- Notas y agenda en Supabase (`usePlannerNotes.js:39-40,61,76,86`). La preferencia de la línea de tiempo va en `localStorage planner:<uid>:timeline` (`usePlannerStorage.js:16`, `PlannerDashboard.jsx:77`). Celular = `PlannerBoardMobile` (`PlannerDashboard.jsx:70,170`).

#### C.5 App de Pops (`PopsApp`) — ACTIVO [Confirmado en código]
- Barra superior: selector (Dropdown con Weddings; la opción pops no hace nada), pestañas Inicio · Mis Pops (Ideas solo con `MOSTRAR_IDEAS`), `ChipPlan`, "Make a Pop" (fuera de Inicio y con Pops) y avatar con menú (`PopsApp.jsx:437-491`).
- Celular: header con logo y `ChipPlan movil`; barra inferior Inicio · Mis Pops · + · Ideas("Soon") · Cuenta (`:381-426`).
- Menú de la cuenta (`:284-377`):
  - Bloque del plan: Plus muestra renovación y cobro `$259`; prueba muestra el chip; Free muestra medidores y "Quiero Pops+".
  - "Mi cuenta" **solo muestra el mensaje `account_soon`** (`:338`).
  - Ayuda abre `PlannerFeedback variante='oculta'` (`:340,551`).
  - Tema claro/oscuro apagado (`MOSTRAR_TEMA=false`, `:60,341`).
  - Administrador → `/admin`.
  - "Ver como" Free/Plus/Try, solo para admin (`:357-375`).
- Cinta Pops+ (`CintaPlus`) con Free o prueba (`:217,431-436`). Abre `TablaPlusModal` (escritorio) o `TablaHojaMovil` (celular) (`:553-554`); `?seccion=plus` abre `TablaCompleta` (`:532-534`).
- Páginas: Inicio, Mis Pops, plus, Pagos (`:494-540`). Ideas apagada.
- Props que PlannerLayout pasa y PopsApp **no lee**: `onCrear`, `onEnviarPop` (`PlannerLayout.jsx:627-628` vs `PopsApp.jsx:66-70`) **[Confirmado en código]**.

#### C.6 Planes Free / Pops+ — ACTIVO (solo UI; el backend es quien hace cumplir) [Confirmado en código]
| Regla | Valor | Dónde |
|---|---|---|
| Pops activos en Free | 3 (`TOPE_POPS_FREE`) | `usePlanPops.js:18,89` |
| Pop activo | sin `archived_at` y con ≥1 invitado (`useConfirmados().total > 0`) | `usePlanPops.js:75` |
| Personas por Pop en Free | 30 (`PERSONAS_FREE`, solo informativo; el trigger está en el backend) | `usePlanPops.js:20` |
| Espacio | 50 MB Free / 500 MB Plus, suma de la RPC `pop_storage_usage` por Pop | `usePlanPops.js:21-22,57` |
| Precio mostrado | `PRECIO_PLUS = 259` | `usePlanPops.js:23` |
| Plus vigente | `pops_suscripciones.plan='plus'`, status ∈ active/trialing/past_due y `current_period_end` futuro; **o** `user.role === 'Administration'` (rol leído de localStorage) | `usePlanPops.js:24,67-69` |
| Prueba gratis (dada por Admin) | `trialing` sin `stripe_subscription_id` | `usePlanPops.js:71-73` |
| Forzar Free | `?free=1` (solo DEV) o "Ver como" = free | `usePlanPops.js:66` |
| Reintentos tras Stripe | cada 2 s, hasta 8 veces con `?plus=ok` | `usePlanPops.js:38,48` |
- `useCuentaPlus` (`suscripcionPlus.js:19-42`) repite la regla leyendo `profiles.role` y `pops_suscripciones`. **No revisa `current_period_end`**, a diferencia de `usePlanPops` (inconsistencia) **[Confirmado en código]**.
- Avisos: banner `AvisoLimite` ('limite' / 'espacio' al 90 %) y `ModalLimite` al intentar crear con 3/3 (`PopsApp.jsx:149-150,202-212,555`).
- "Duplicar" y "Traer de otro evento" solo dicen "Muy pronto" (`PopsAppMisPops.jsx:239-241`). "Comprar espacio" = "soon" (`PopsApp.jsx:316`, `PopsAppPagos.jsx:139`).

#### C.7 Suscripción Stripe de Pops+ — ACTIVO [Confirmado en código]
- `irAStripePlus(ruta)` → `POST /api/pops/suscripcion/{checkout|portal}` con `{ origin }` y `supabaseAuthHeaders()`; luego redirige a `data.url` (`suscripcionPlus.js:49-57`).
- Errores que se manejan: `YA_PLUS`, `SIN_SUSCRIPCION` (`PopsApp.jsx:117-120`).
- Pagos: `GET /api/pops/suscripcion/pagos` (`PopsAppPagos.jsx:39`) con estados paid/open/uncollectible/void (`:18-23`); `SIN_SUSCRIPCION` → vista "sin pagos".
- También lo llaman el editor (`src/modules/SideEvents/SideEvents.jsx:3425,4456`) y `PlannerPopFlow` (`:67`).
- El webhook y la escritura de `pops_suscripciones` viven en el backend (fuera de este repo) **[Sin confirmar ·desde aquí]**.

#### C.8 Crear un Pop — ACTIVO, con dos flujos que conviven [Confirmado en código]
1. **`MakeAPop` (el principal, desde PopsApp):**
   - "Para mí" → `crearPopGratis({destino:'mio', nombre:'Mi Pop', fecha: hoy})` + animación + editor (`MakeAPop.jsx:134-167`).
   - "Enviar" (solo Plus; en Free → `message.info(pop_flow.plus_only)`, `PopsApp.jsx:549`, `MakeAPop.jsx:229-231`) abre una ventana con la vista previa del correo (`GET /api/planner/pop/correo-preview`, iframe `srcDoc` con `sandbox='allow-same-origin'`, `:61-70,284-295`).
   - "Enviar ahora" = `destino:'ahora'` (`:170-186`). "Editar y enviar después" = `destino:'despues'` (`:189+`).
   - También lo abre "Send a Pop" de Clientes (`PopsApp.jsx:150,525`).
2. **`PlannerPopFlow` (flujo viejo, dentro de `PlannerEventDrawer`).** Solo se llega por:
   - (a) Weddings › "Comprar evento" (modo `compra`) → elegir la tarjeta Pop (`PlannerEventDrawer.jsx:147,164-165`);
   - (b) "Send a Pop" del modal `PopsOnboarding` → `crearPop` = `onGratisPop` → modo `pop-gratis` (`PlannerLayout.jsx:334,572`, `InvitationsPage.jsx:434`).
   - Pasos: Para quién (ahora/después bloqueados en Free con `useCuentaPlus`) → Datos → `crearPopGratis` → animación (`PlannerPopFlow.jsx:48-129`).
- **Modos muertos del drawer [Confirmado en código]:** `pop-compra` (solo lo usaban `popsSeccion`/`PopsInicioAzul`, ramas muertas) y `pop-cliente` (`onPopParaCliente` llega a PopsApp como `onEnviarPop`, que no se lee).
- Animación: `lanzarAnimacionNuevoPop` monta otra raíz de React en `<body>` (fuera del router y de los providers) y usa View Transitions (`lanzarAnimacionNuevoPop.jsx:29-47,64-85`).
- Modo prueba: `MODO_PRUEBA_POP = false` (`modoPruebaPop.js:6`) → **APAGADO**. Con `true`, solo admin manda `prueba: true` y abre `?pop=prueba` (`MakeAPop.jsx:139,147-149`).
- La tarjeta Pop del drawer todavía lee `beneficios.free_flash_events` para el badge de gratis (`PlannerEventDrawer.jsx:127-128,153`); queda en 0 si el backend ya no los da **[Inferido]**.

#### C.9 Mis Pops / Clientes — ACTIVO [Confirmado en código]
- Filtros `activos | borradores | archivo` (`PopsAppMisPops.jsx:60`). Borrador = 0 invitados; archivo = archivado o pasado (`:130-141`).
- "No van" con `side_events_guests state='rechazado'` (`:70-90`).
- Archivar/desarchivar → `POST /api/side-events/:id/archivar {archivado}` (`:193`). Maneja el código `SIN_MIGRACION`. **No hay borrar** (no hay llamada a DELETE en el área).
- Clientes (Plus): Pops con `esDeCliente`; "por enviar" = sin `user_id` → `onEnviarACliente` → `PlannerSendDrawer` (`:173-177`, `InvitationsPage.jsx:437,453-460`).

#### C.10 Mandar al cliente un evento / Pop "por enviar" — ACTIVO [Confirmado en código]
- `PlannerSendDrawer` usa `asignarClientePop` (`POST /api/planner/pop/:id/cliente`) o `asignarCliente` (`POST /api/planner/eventos/:id/cliente`) (`PlannerSendDrawer.jsx:75-76`). Puede elegir a un cliente que ya existe a partir de sus correos (`InvitationsPage.jsx:101-110`).

#### C.11 Alta de evento de boda del planner — ACTIVO [Confirmado en código]
- `PlannerEventFlow`: Cliente (o "enviar después") → Evento (URL disponible vía `checkUrlDisponible` de Sales) → Pago.
- `gratis`/`sinCosto` (Admin, decidido por localStorage `role`, `PlannerEventDrawer.jsx:264`) → `POST /api/planner/eventos`. `compra` → `POST /api/planner/eventos/checkout` con `{plan, lookupKey, origin}` y redirección a Stripe (`:266-289`).

#### C.12 PopsOnboarding (video) — ACTIVO [Confirmado en código]
- Lo abre `onConoce` desde `PopsAppInicio` (`PopsAppInicio.jsx:86-88,321-323`). Marca `localStorage pops_onboarding_seen` (`PopsOnboarding.jsx:22,48`). Videos en `/assets/onboarding/*` (`:19-21`).

#### C.13 Ideas — APAGADO POR FLAG [Confirmado en código]
- `MOSTRAR_IDEAS = false` (`PopsApp.jsx:55`). En celular solo sale el botón "Soon" (`:58,423`). `PopsAppIdeas` guardaría favoritos en `localStorage iattend_pops_ideas_guardadas` (`PopsAppIdeas.jsx:33`).

#### C.14 Catálogo de precios — ACTIVO [Confirmado en código]
- Foto a mano de Stripe live al 2026-11-10 (`catalogoPrecios.js:1-11`): Wedding (PRO contado 3999, PRO a meses 4499, Lite 2899, Paperless 849), Pops (Pop 549, Bucket 5 2249, Bucket 10 4000), Extras (Side Event 300, Cambiate a PRO 1100, créditos 50/100/200), Promos.
- Categorías plegables en `localStorage iattend_precios_cerradas` (`PreciosPage.jsx:15`). QR con `antd QRCode` (`PaseQR.jsx:4`).
- **El catálogo sigue vendiendo Pops sueltos y Buckets aunque la app trata los Pops como ilimitados y sin Pops gratis** (`PlannerLayout.jsx:126-128`) **[Confirmado en código]**: lo que se compre por esos links ya no tiene cómo usarse en la app **[Inferido]**.

#### C.15 `/comprar/:clave` — ACTIVO [Confirmado en código]
- `GET /api/comprar/:clave` sin auth → `window.location.replace(url)`. 404 → "no existe". Estados `?estado=lista|cancelada` (`ComprarPage.jsx:22-61`).

#### C.16 Checkout de bodas — ACTIVO [Confirmado en código]
- Planes de `usePlans().plansFor('checkout')` (`CheckoutPage.jsx:97-98`). Plazos con `planTerms`.
- `executePurchase`: sin sesión en localStorage abre `AuthModal`. Con sesión hace `POST /api/payment/create-checkout-preview` con `{ userId, userEmail, priceId, lookupKey, previewData, successUrl:/invitations?welcome=1, cancelUrl:/checkout }` y `supabaseAuthHeaders()` (`:140-170`).
- `previewData` = `localStorage invitation-preview` o, si no existe, `invitations.data` de la invitación demo `PREVIEW_ID = 3cb0ab8b-…` (`:19-20,36-47`).
- Carrusel de 2 videos que en realidad son **la misma URL** de Supabase Storage (bucket `landing`) (`:22-25`).

---

### 4.4 Área: Editor de side events y Pops (modules/SideEvents)

#### C.1 Pop vs side event de boda
| | Side event de boda | Pop |
|---|---|---|
| Fila | `side_events.invitation_id = <uuid>` (insert en `SideEvents.jsx:2241-2289`) | `invitation_id` nulo. Lo crea el backend; en la app, la forma de `popEnBlanco` (`:210`) |
| Carga | `select * eq invitation_id` (`:2161-2163`) | `eq id` + `puedeGestionarPop` (`:2163-2176`) |
| Créditos | `invitations.credits` (`creditsTable`, `:405`; `getCredits` `:2220-2236`) | `side_events.credits` (`:2214`) |
| Plan / tope | `invitations.plan`, `side_events_included` → `canCreate` (`:4627-4630`). Comprar suelto: `handleCheckout(id, PRICE_IDS.SIDE_EVENT)` (`:4920`, `:5007`) | `setPlan('pro')` fijo. El plan real es Free / Pops+ (`:430-454`) |
| Copiar invitados | De la boda (`getMainGuests`, `guests` eq invitation_id, `:2500-2517`; inserción en `side_events_guests` `:2689-2738`) | "De otro evento" (`POST /api/guests/import/eventos`, `:481`) |
| Plantillas de WhatsApp | `invitation_v2` / `invitation_deadline` / `invitation_retry` (retry) (`:2058`) | Siempre `invitation_retry` (`:2032`, `:902`) |
| Extras exclusivos del Pop | — | Elementos, dibujo, patrocinadores, acceso en línea, asistentes/chat, formularios, presencia, emoji, buzón, recordatorios, EnviarPop, Compartir, ¿Cómo funciona? (`herramientas.js`, `pop: true`) **[Confirmado en código]** |

#### C.2 Body JSON (`side_events.body`), campos de primer nivel que se escriben **[Confirmado en código]** (grep `body.<x>` y `setBody({x})` en el módulo)
- Base / portada: `title` {font,size,weight,opacity,line_height…}, `font`, `color`, `image`, `images` (≥2 medios), `video`, `imageFrames` (y `imageFrame` legado), `veil`, `coverBlur`, `coverHidden`, `titlePosition`, `details_shadow`, `effect`, `stickers` (elementos, dibujos con `kind:'dibujo'`), `grupos`, `stickerColor`, `blockStyle`, `emoji`.
- Fecha / lugar: `hour`, `dates`, `ends` (vía `cuerpoConFechas`, `src/helpers/assets/eventDateTime.js:177`), `timezone` (lo calcula `saveSideEvent`, `SideEvents.jsx:2389-2392`), `address`, `place_name`, `modo`, `online`, `zonaOnline`, `hideWeather`, `weatherMode`.
- Tarjetas: `cards`, `extras` (texto de las Notas), `notes_style`, `itinerary`, `showAttendees`, `attendeesStyle`, `attendeesColor`, `chat` {enabled, pinned}, `form` {enabled, formId, snapshot, scope, required…}, `sponsors`, `song`.
- Link / pase / acceso: `linkImage`, `linkFirma`, `wallet`, `allowCompanions`.
- Columnas aparte que escribe el editor: `name`, `url_image` (vía /guardar), `type` (`open`/`closed`, update directo `:2812`), `rsvp_deadline` (`:644`), `legacy_link_enabled` (`Workspace/LinkPanel.jsx:55`), `credits`.

#### C.3 Guardado, autoguardado e historial
| Feature | Evidencia | Estado |
|---|---|---|
| `guardarCamposSideEvent` → `POST /api/side-events/:id/guardar` `{cambios}`. Si la respuesta es 404 sin `ok` booleano, hace `supabase.from('side_events').update(cambios)` | `guardarSideEvent.js:15-29` | Activo, con respaldo temporal **[Confirmado en código]** |
| `saveSideEvent`: imagen del link opcional → lee `body,name` de la base → `mezclarBody` → /guardar → acceso → limpia imágenes viejas del link | `SideEvents.jsx:2380-2460` | Activo **[Confirmado en código]** |
| Autoguardado: debounce `AUTOGUARDADO_MS=5000`, `AUTOGUARDADO_ACOMPANADO_MS=1500` con presencia, tope `AUTOGUARDADO_MAX_MS=30000`; la imagen del link se rehace a los `IMAGEN_LINK_MS=20000` | `:127-132`, `:3519-3528`, `:3545-3550` | Activo **[Confirmado en código]** |
| ⌘S / Ctrl+S | `:3532-3542` | Activo **[Confirmado en código]** |
| `guardarAhora`: no guarda en el Pop de prueba ni con funciones Plus en uso (`estadoGuardado='plus'`); `versionRef` evita marcar como guardado algo que cambió durante el guardado | `:3305-3330` | Activo **[Confirmado en código]** |
| Salir (`handleBack`) primero guarda; si falla, abre el diálogo propio | `:3563-3580` | Activo **[Confirmado en código]** |
| Deshacer / rehacer de sesión (`UNDO_LIMIT=20`, coalesce de 1.5 s) | `:284`, `:3043-3108` | Activo **[Confirmado en código]** |
| `traerRemoto`: trae del body de la base los campos que cambiaron en otro lado y aquí no se tocaron; se dispara por el broadcast `guardado` y por Realtime `side_events` | `:3345-3395`, `:3398-3406` | Activo. CLAUDE.md dice que `side_events` no emite eventos **[Sin confirmar]** |

#### C.4 Presencia Realtime (solo Pop, no en el de prueba)
- `usePresenciaPop(current.id)` (`SideEvents.jsx:3735-3739`). Canal `pop_presencia_${popId}` con presence key = la pestaña y broadcast sin self (`Presencia/usePresenciaPop.js:84-85`). Eventos: presence `sync` (`:88`), broadcast `c` = cursor, throttle `CADA_MS=50` (`:18`, `:143`), broadcast `guardado` (`:104`, `:185`). En el celular no se mandan cursores (`:133`). Avatares en `AvataresPresencia.jsx`, cursores en `CursoresPop.jsx` **[Confirmado en código]**.

#### C.5 Planes Free / Pops+
- `LIMITES_FREE` = imágenes 10, portada 1, preguntas 2, estilos `vidrio/hielo/noche`. `FUNCIONES_PLUS` = imagenes, portada (más de 1 o video), estiloBloque, efectoPng, mensajeFijado, imagenLink, formulario (`planPops.js:12-60`) **[Confirmado en código]**.
- Plan: `GET /api/side-events/:popId/plan` con auth (`SideEvents.jsx:442`) → `{plus, prueba}`. Si la llamada falla, `popPlus=true` (`:446`). Override: "Ver como" de admin (`useVistaPlanAdmin`, `:437`) o `?free=1` en DEV (`:438`) **[Confirmado en código]**.
- Store `marcarPopFree` / `marcarPopPrueba` → `usePopFree`, `usePopPrueba`, `useInsigniasPlus` (`PlanPops/planPopsUI.js`). Lo lee también `src/modules/Invitation/Build/PageSections/UploadsPanel.jsx` **[Confirmado en código]**.
- En Free: no hay buzón (`:463`), ni `CreditController` (`:5255`), ni Excel (`:5258`, `:1639-1641`). "De otro evento" se ve bloqueado. El chip, la barra, las notas y el modal de Compartir están en `PlanPops/PruebaPlus.jsx`. "Pasar a Pops+" → `irAStripePlus('checkout')` (`:3425`, `:4456`) **[Confirmado en código]**.

#### C.6 Formularios (Pop)
- Mis formularios: tabla `forms` (select/insert/update, `Formularios/useFormularios.js:31,49,62`). Para contar sus usos lee `side_events` filtrando `body->form->>formId` (`:36`) **[Confirmado en código]**.
- Respuestas: `GET /api/side-events/:id/registro-respuestas` (`:79`) + broadcast `side_form_${id}`, evento `cambio` (`:90`). Descargas XLSX/CSV en `descargas.js`. "Copiar link de registro" arma `urlSide(...)?registro=<token>` con `VITE_IATTEND_EVENTS_URL` (`RespuestasTab.jsx:69-77`) **[Confirmado en código]**.
- Snapshot en `body.form` y `formPublicado` (`modelo.js`). Columna Formulario en la vista Compacta (`SideEvents.jsx:408-411`) **[Confirmado en código]**.

#### C.7 Chat y asistentes (Pop)
- Mensajes: `GET /api/side-events/:id/chat-moderacion` + broadcast `side_chat_${id}` (`Workspace/useMensajesChat.js:21,30`). Moderar: `DELETE /api/side-events/:id/chat/:msgId` y `POST …/restaurar` (`Workspace/InteractionMenu.jsx:68,86`) **[Confirmado en código]**.
- Asistentes: `asistentesDe(rawData)` desde `side_events_guests` (`datosAsistentes.js`). Se pasan a la pieza y a "Ver en vivo" **[Confirmado en código]**.

#### C.8 Acceso en línea (Pop)
- Lo privado se lee y escribe en la **tabla `side_event_acceso`** (`{side_event_id, data, updated_at}`): `leerAcceso` / `guardarAcceso` (`SideEvents.jsx:2363-2378`). Solo si la tabla no existe (42P01 / PGRST205 / PGRST106) usa la columna `side_events.acceso` (`:2374`). El comentario cita la "migración 2026-11-12c" (`:2360`). Se lee al abrir (`:3115-3122`) y se guarda solo si cambió (`:2433-2436`) **[Confirmado en código]**.
- El material va al bucket privado `pop-material`: el backend firma la subida (`POST /api/storage/pop-material/subida`) y el front llama `uploadToSignedUrl`; para borrar, `POST …/borrar` (`Acceso/materialApi.js:27-43`) **[Confirmado en código]**.
- Panel `Acceso/AccesoPanel.jsx` (herramienta oculta `acceso`, `herramientas.js:27`) **[Confirmado en código]**.
- El comentario de cabecera de `acceso.js:9-14` todavía dice "columna `side_events.acceso`" (desactualizado) **[Confirmado en código]**.

#### C.9 Envíos de WhatsApp y créditos
| Acción | Endpoint | Evidencia | Estado |
|---|---|---|---|
| Invitación individual | `POST /api/whats` | `SideEvents.jsx:2130-2135` | Activo **[Confirmado en código]** |
| Marcar enviado | update de `side_events_guests.state='esperando'` | `:2003-2021` | Activo **[Confirmado en código]** |
| Envío masivo | `POST /api/whats/bulk` | `:1003-1007` | **Apagado** (`SHOW_BULK_SEND=false`, `:141`; `:1073`) **[Confirmado en código]** |
| Recordatorio individual (plantilla `reminder`) | `POST /api/whats/reminders` | `:749-753` | Activo, en la acción de los "enviados" (`:1284`) **[Confirmado en código]** |
| Lote vivo | polling cada 2.5 s de `invitation_send_batches` | `:2920-2963` | Activo **[Confirmado en código]** |
| Estatus por invitado | Pop: `invitation_message_dispatches` eq `side_event_id` (`:1977-1986`); boda: RPC `get_latest_invitation_dispatches` (`:1991`) | — | Activo **[Confirmado en código]** |
| Créditos del Pop | RPC `consume_side_event_credits` (`:939`). Si no existe (PGRST202), select + update de `credits` directo (`:955-975`, `:2742-2785`) | — | Activo. En side events de boda **siempre** se hace select + update de `invitations.credits` desde el cliente **[Confirmado en código]** |

#### C.10 Recordatorios en un Pop
- `panelRecordatorios` (`:4433-4460`) con el mismo `RemindersPanel` (`src/modules/GuestManagement/Reminders/RemindersPanel`) en lugar de la lista. `onSendRemindersPop` → `POST /api/whats/reminders/bulk` con `{sideEventId, templateId, items}`. Si el backend responde el código `POPS_PLUS`, muestra un aviso (`:1032-1053`) **[Confirmado en código]**.

#### C.11 Buzón de WhatsApp (Pop, no Free)
- `POST /api/whats/conversaciones` y `/conversaciones/leidos` (`useBuzonPop.js:15,30,61`). Se recarga cada 20 s abierto / 60 s cerrado (`:31` relativo) y con Realtime de `whatsapp_incoming_messages` y `whatsapp_freetext_dispatches` vía `useDashboardRealtime` **[Confirmado en código]**.

#### C.12 Editor del celular y flags
| Flag | Valor | Efecto |
|---|---|---|
| `EDITOR_MOVIL_NUEVO` | `true` (`SideEvents.jsx:117`) | `current && isMobile` → `EditorMovil` (`:5214-5276`). La rama story (`:5277-5556`) no se alcanza **[Confirmado en código]** |
| `TOUR_SIDE_ACTIVO` | `false` (`:121`) | `SideEventsTour` nunca se abre (`:5195-5196`, `:3595`) **[Confirmado en código]** |
| `SELECTOR_ESTILO_EDITOR` | `false` (`:109`) | Oculta `PopsTemaSwitch` en la barra del editor (`:5647`). El tema guardado se sigue aplicando (`:3674-3694`) **[Confirmado en código]** |
| `SHOW_BULK_SEND` | `false` (`:141`) | Sin envío masivo ni checkboxes **[Confirmado en código]** |

- `EditorMovil` (≤720 px, `matchMedia`, `:356`) es el editor **vivo** y tiene herramientas: Diseño, Elementos, Fotos, Subidos, Itinerario, Interacción, Formulario, Patrocinadores, Acceso, Link, Wallet, Dibujar (`Movil/EditorMovil.jsx:1-34`). El comentario de `SideEvents.jsx:5216` ("por ahora sin herramientas") está desactualizado **[Confirmado en código]**.
- Legacy story: `PANELS` / `SECTIONS` (`:4372-4407`) y todos los `panel*` (`:3843-4370`). Solo los usa la rama `:5277-5556`. Con ellos quedan sin uso real `StickersPop.jsx` y `ListaInvitadosPop.jsx` (solo se importan en `:51,53` y se usan en `:4356`, `:5504`), las clases `story*` de `SideEventEditor.module.css` y `BottomSheet` en este archivo **[Confirmado en código]**.

#### C.13 Otras funciones (todas activas salvo nota)
- Imagen del link: `imagenDelLink` (`:2302-2327`) → `componerPortada` (html2canvas, con marca si es Free) → `uploadImagesSupabase` a `flash-<id>`. Luego `limpiarImagenesDelLink` lista y borra en `user_images` (`:2336-2357`) **[Confirmado en código]**.
- Apagar el link viejo por número: update de `legacy_link_enabled=false` (`LinkPanel.jsx:55`) **[Confirmado en código]**.
- Público / privado: update de `side_events.type` (`:2805-2820`). `body.allowCompanions` con `PopoverAcceso` **[Confirmado en código]**.
- EnviarPop: `asignarClientePop` (`src/pages/PlannerEvent/plannerEventApi`). El comentario dice `POST /api/planner/pop/:id/cliente` (`EnviarPop.jsx:5-14`) **[Confirmado en código]**.
- Pop sin cuenta: `PedirCuenta`, `rutaCrearCuentaPop`, el borrador se aplica con `?borrador=1` (`:3503-3516`). `PopsApp.jsx` también importa `borradorPop` **[Confirmado en código]**.
- TourPop (¿Cómo funciona?): sale en `/crear-pop` y en el primer Pop (count de `side_events` con `invitation_id` nulo y `user_id` o `planner_id` = uid, `:3470-3482`). Se marca como visto en `localStorage` `iattend_pop_tour_visto` **[Confirmado en código]**.
- Emoji sugerido: se guarda la primera vez, fuera del historial (`:3068-3073`) **[Confirmado en código]**.
- Importar Excel (`HojaImportar`): en side events de boda solo con plan PRO; en un Pop solo con Pops+ (`:5258`, `:1639`) **[Confirmado en código]**.
- Vista Compacta (`TablaInvitados`, `localStorage` `iattend_vista_invitados_side`, `:341`) e invitados a pantalla completa (`iattend_invitados_completo`, `:376`) **[Confirmado en código]**.
- Morph listado ↔ editor (WAAPI, `:3140-3225`): solo en side events de boda **[Confirmado en código]**.

### 4.5 Área: Invitación, editor compartido, Save the Date y hosts

| Feature | Qué hace | Archivos | Estado / evidencia |
|---|---|---|---|
| Editor de escritorio | Riel (Diseño, Dibujar, Mi PDF, Botones*, Elementos, Fotos, Subidos, Info evento*, Imagen del link, Pase digital; `ai` oculto), pieza editable, Capas, dock, "Ver en vivo" | `EditorWorkspace.jsx:65-90`, `EditCanvas.jsx`, `Editor/EditorShell.jsx` | **Activo** [Confirmado en código]. `*` = `soloPdf`. Pase digital oculto si `plan === 'paperless'` (`EditorWorkspace.jsx:236-238`). Riel agrupado por `grupo` diseno/recursos/gestion, abierto/plegado en `localStorage iattend_riel_abierto` (`EditorShell.jsx:220-228`). |
| Editor celular nuevo | Mismo `EditorWorkspace` en `EditorMovilShell` | `BuildPage.jsx:1072`, `Editor/EditorMovilShell.jsx` | **Activo** (`EDITOR_MOVIL_INVITACION = true`, `BuildPage.jsx:18`). |
| Editor celular viejo | ButtonsMenu + BuildMenu (Build*.jsx) + BuildContent | `BuildPage.jsx:1116-1150` | **Apagado por flag** en `/dashboard/build`, pero **vivo en `/preview`** (`PreviewMoodPage.jsx:9-11`, `PreviewMoodMobile.jsx:4-6`). No se puede borrar sin migrar `/preview`. |
| Tour del editor | `BuildTour` antd; auto-abre si no hay filas en `invitation_versions` | `BuildPage.jsx:22`, `:653-682`, `BuildTour.jsx:11` (`iattend_build_tour_v1`) | **Apagado por flag** `TOUR_INVITACION_ACTIVO = false` [Confirmado en código]. |
| Guardar / publicar | Publicar: RPC `publish_invitation` (crea `invitation_versions`) + `POST /api/wallet/actualizar` sin esperar. "Escribir" (rol Administration): `PATCH /api/invitation/update-data` (sin versión, sin refresco de Wallet) | `BuildPage.jsx:751-787`, botón según `session.user.role` de localStorage (`:1106`, `Header.jsx:589,610,759,767`) | **Activo** [Confirmado en código]. |
| Escritura directa fuera del RPC | `persistGenerals` hace `UPDATE invitations SET data` al agregar idioma / habilitar idioma (publica TODO el `copy` actual, no solo `generals`) | `BuildPage.jsx:486-493`, llamado en `:512`, `:533` | **Activo** pero solo alcanzable desde la UI de traducciones (ver abajo). Efecto colateral: publica cambios sin versión [Confirmado en código: lectura; impacto Inferido]. |
| Deshacer/rehacer | 20 pasos en memoria, ⌘Z/⌘⇧Z, se reinicia al cambiar idioma | `BuildPage.jsx:309-312`, `:389-466` | Activo. |
| Traducciones (DeepL) | Agregar idioma (cobra créditos en server), re-traducir, guardar traducción, sincronizar no-textos al publicar, badge de secciones desactualizadas | `BuildPage.jsx:32-189` (helpers), `:495-609`, `:722-749`; `helpers/services/translationApi.js`; `components/LanguageSelector` | **A medias / inalcanzable desde el editor actual**: el selector (`LanguageSelector`) solo se pinta en `BuildContent.jsx:170-180` (flujo legacy); `EditorWorkspace` no recibe `onAddLanguage` y `HeaderDashboard` no recibe `languagePicker` desde BuildPage [Confirmado en código]. La carga perezosa (`:575-596`) y la sincronización al publicar (`:722-749`) **sí corren siempre** que `generals.languages` tenga idiomas [Confirmado en código]. Bug: helpers usan `itinerary.items` y `family.personas` (`BuildPage.jsx:72-76`, `:104-128`) pero el dato real es `itinerary.object` (`WalletPanelInvitacion.jsx:51`, `datosPaseWallet.js:39`) y `people.personas` (`BuildFamily.jsx:17`, `PeopleStylePicker.jsx:44`) → itinerario y familia nunca se detectan ni preservan en el merge [Confirmado en código]. |
| Edición sobre la pieza | Click en módulo/campo, escribir encima (`REMOTE_FIELD_CHANGE` → `setFieldByPath`), elementos sueltos, portapapeles ⌘C/X/V | `BuildPage.jsx:364-427`, `EditorWorkspace.jsx:118-169`, `ReactHost.jsx` | Activo. |
| Elementos sueltos | `data.decorations.<sección>[]` (sticker, shape, text, icon, dibujo, boton…) | `EditorWorkspace.jsx:118-160`, `layerItems.js` | Activo. Catálogo de `editor_categories` / `editor_assets` (`useEditorCatalog.js:38-39`). |
| Dibujar | Trazos `kind: 'dibujo'` anclados a la sección donde empieza; inmersivo; pluma de selección | `EditorWorkspace.jsx:256-394`, `EditCanvas.jsx:421`, `Editor/Dibujo.jsx`, `Editor/LienzoInmersivo.jsx` | Activo solo escritorio (`modoDibujo = !movil && ...`, `EditorWorkspace.jsx:263`). |
| Texto con IA (Lia) | Generar / reescribir títulos y cuerpos | `AiTextPanel.jsx:44`, `LiaRewrite.jsx:31` | Activo; errores `NO_CREDITS` / `NOT_AVAILABLE` del backend. |
| Subidos / cuota | Lista `user_images/<carpeta>`, borra, compra más espacio (invitación o Pop) | `UploadsPanel.jsx:44-48`, `:127`, `:146-147`, `:212` | Activo (compartido con SideEvents). |
| Imagen del link | Automática / propia (`data.linkImage`); en PDF edita `cover.title.text.value` / `cover.date.value` | `LinkPanelInvitacion.jsx:19-51` | Activo. |
| Pase digital (Wallet) | `data.wallet = { enabled, title, image, momentos?, zona? }`; marcar lugar principal `itinerary.object[n].principal` | `WalletPanelInvitacion.jsx:20-51`, `Editor/WalletPanel.jsx`, `Editor/PaseWallet.jsx`, `reglasMomentosPase.js`, `BuildSections/lugarPrincipal.js` | Activo (no en Paperless). |
| Invitación en PDF | `data.formato='pdf'`, `data.pdf`, botones/zonas en `decorations.pdf`, quitar textura al pasar a PDF | `Pdf/*`, `useSubirPdf.jsx:16-56` | Activo. Topes `MAX_PAGINAS = 20`, `MAX_MB = 25` (`convertirPdf.js:47-48`), conversión 2 (`:45`). |
| Controles del invitado (PDF) | `data.estiloPdf = { palette, shape, shadow, btnStyle, assign, secShadow }`; muestrario del dock en el centro | `Pdf/estiloPdf.js:11-159`, `EstiloAvanzado.jsx`, `MuestrarioCanvas.jsx`, `EditorWorkspace.jsx:264-284` | Activo solo escritorio + PDF. |
| Información del evento (PDF) + Lia lee PDF | `data.pdfInfo`, `wallet.momentos`; Lia rellena solo lo vacío | `InfoEventoPdf.jsx`, `reglasInfoEventoPdf.js:1-60`, `leerDatosPdf.js:15-32`, `useSubirPdf.jsx:66-121` | Activo. Aviso con `IslaLia` (`useSubirPdf.jsx:83`). |
| Save the Date | Editor de portada (`save_the_dates.cover`, `event_date`), crea la fila si no existe, reacciones en vivo, invitados + dispatches, marcar invitado, fecha límite RSVP, demo sin cuenta | `SaveTheDatePage.jsx:243-391`, `:535-566`, `:1033-1052`, `:1243-1260` | Activo. Tour se abre solo la 1ª vez en escritorio (`:615-621`, `iattend_std_tour_v1`), sin flag. |
| Isla de Lia | Aviso tipo Dynamic Island | `components/IslaLia/*` | Activo; único consumidor `useSubirPdf.jsx:83`. |
| Render viejo de la invitación en vite | Cover/Greeting/… + ConfirmDrawer | `InvitationSections/**`, `components/Invitation/*` | **Legacy-muerto** (ver G). |

---

### 4.6 Área: Invitados, mesas, WhatsApp, ventas, prospectos, header

#### C1. Lista de invitados (boda) — activo
- Carga `guests` por `invitation_id` y los agrupa por familia (`companion_id`) por estado (`groupByFamilyForStates`, `GuestsPage.jsx:635-662,1296-1311`). Estados: `creado`, `esperando`, `confirmado`, `asistente`, `rechazado`. [Confirmado en código]
- Tarjetas por paso con acciones `renderCreatedAction` / `renderSentAction` / `renderTableAction` (`GuestsPage.jsx:1823,1892,1979`); vista compacta = `TablaInvitados` de SideEvents (`GuestsPage.jsx:31,2673`).
- Acciones de Lia (`uiAction`: `filter_guests`, `filter_by_state`, `open_guest_form`, `open_tables`, `open_guest_detail`) (`GuestsPage.jsx:240-268`). [Confirmado en código]
- Centro de notificaciones = `guests` ordenados por `last_update_date` con `NotificationCard` (`GuestsPage.jsx:700-715,3420-3445`).
- Realtime vía `useDashboardRealtime().subscribe('guests' | 'invitation_message_dispatches')`, filtrando por `invitation_id` en el cliente (`GuestsPage.jsx:1280-1294`).
- Público / privado desde el menú ⋯: `onSaveNewTickets` → UPDATE directo `invitations.type` con anon key (`GuestsPage.jsx:575-590,2820-2823`). Activo (`renderGlobalTools` se usa en `:2665,:3153`). Ver riesgo en I.
- Fecha límite `rsvp_deadline`: UPDATE directo a la columna (a propósito, fuera de `publish_invitation`) (`GuestsPage.jsx:1068-1094`).
- Excel con diseño: `exportarInvitados` (`GuestsPage.jsx:757-768`, `exportarInvitados.js:150` carga `exceljs` dinámico; logo `/images/logo_cover.png` `:28`).
- Tour: `GuestsTour`, 1ª vez en escritorio (`localStorage GUESTS_TOUR_STORAGE_KEY`) (`GuestsPage.jsx:208-230`). **Activo** (no hay flag tipo `TOUR_*_ACTIVO` aquí).

#### C2. Envío de invitación por WhatsApp — activo (individual); lote apagado
| Envío | Plantilla Meta | Endpoint | Créditos | Estado | Evidencia |
|---|---|---|---|---|---|
| Individual y reenvío | `invitation_retry` (`es_MX`): header imagen = `imagenEncabezado`, body 1 var `"Título - fecha"` (`textoPlantilla`), botón URL `{label}/{name}?password=<code>[&lang=xx]` | `POST /api/whats` con `supabaseAuthHeaders()` | Descuento en el **front**: `onUpdateCredits` lee y escribe `invitations.credits` (−1) con anon key, solo si no es reenvío | Activo | `GuestsPage.jsx:906-1006`, `:1008-1050` |
| Selector de idioma | mismo, agrega `&lang=` | — | — | Activo si hay `generals.languages` habilitados | `GuestsPage.jsx:868-904` |
| Masivo (lote) | `invitation_retry` | `POST /api/whats/bulk` `{invitationId, items[{guestId,guestName,guestPhone,payload}]}` → `batchId` | Reserva en el **front** (`onReserveCredits`, leer y restar N); backend reembolsa fallidos | **Apagado**: `SHOW_BULK_SEND = false` | `GuestsPage.jsx:62,1505-1632` |
| Recordatorio individual (botón "Recordar" en Esperando) | `reminder` (body: nombre, título, `formatAbsoluteDateEs(rsvp_deadline)`; botón URL) | `POST /api/whats/reminders` | Front −1 tras éxito | **Activo** (`renderSentAction` → `onSendReminder`) | `GuestsPage.jsx:1121-1203,1927-1948` |
| Recordatorios por lote (panel) | Plantilla del banco `reminder_templates` (backend arma el payload) | `POST /api/whats/reminders/bulk` `{invitationId, templateId, items}` → `{batchId,total}` | Front reserva `total` | Activo, solo `plan === 'pro'` (`RemindersPanel.jsx:102,302`) | `GuestsPage.jsx:1637-1665` |

- Al enviar, el front además marca al invitado y sus acompañantes `state: 'esperando'`, `invitation_sent_at`, `last_action*` con UPDATE directo a `guests` (`onSendInvitation`, `GuestsPage.jsx:829-866`).
- Estatus de envío por invitado: RPC `get_latest_invitation_dispatches({ p_invitation_id })` (`GuestsPage.jsx:1256-1270`) → `dispatchMap`; `pendingApiSends` cubre el hueco hasta que llega el dispatch (`:120-125,1287-1294`).
- Progreso del lote ("isla"): lee `invitation_send_batches` (`status='processing'`, `side_event_id IS NULL`) al montar y hace **polling cada 2.5 s** (no Realtime) (`GuestsPage.jsx:1346-1379,3510-3560`).
- Bloqueos del recordatorio individual: sin `rsvp_deadline`, teléfono no `+52`, ya recibió uno hoy (`last_reminder_at`, lo escribe el backend), sin créditos (`GuestsPage.jsx:1104-1119`).
- Validación previa: `hasPendingInfo` (falta `name`, `owners`, `label` o `phone_number` de la invitación) bloquea envíos (`GuestsPage.jsx:232`).
- Imagen del encabezado: `useImagenEncabezado(imagenDelLink(invitation, url_image), cover.image.prod, id)`; video → primer cuadro, WebP → JPG, subidos a `user_images/<carpeta>/link/primer-cuadro-<huella>.jpg` o `jpg-<huella>.jpg` (`GuestsPage.jsx:162-166`, `Reminders/primerCuadro.js:74-131`).

#### C3. Recordatorios (panel) — activo (PRO boda; Pops+ en Pop)
- Banco: `reminder_templates` (select de `id, slug, name, description, body, footer, header_image_variable, body_variables, button_label, button_url, button_variable, suggestion, sort_order`, `is_active = true`) (`RemindersPanel.jsx:112-124`).
- Anti-repetición 20 h: `invitation_reminder_dispatches` por `invitation_id` o `side_event_id` + `reminder_template_id` (`RemindersPanel.jsx:30,128-143`).
- Variables soportadas (`REMINDER_VARIABLES`): `guest_name`, `event_title`, `event_date`, `rsvp_deadline`, `invitation_path`, `link_image` (`Reminders/reminderVariables.js:12-68`); botón por defecto `https://www.iattend.events/{{1}}` (`:100`).
- Segmentos `todos, esperando, leyeron, confirmados, sinMesa` y reglas `state, tag, side, tier, table, read`; en Pop se recortan (`reminderVariables.js:134,150`, `RemindersPanel.jsx:108-109`).
- Fallos: `invitation_send_batch_items.error_detail` (códigos de Meta) clasificados en config/recipient/other (`Reminders/sendFailures.js:13-37`).
- "Solicitar recordatorio": `POST /api/support/tickets` `{topic:'reminder_request', body, invitation_id, event_name}` con `supabaseAuthHeaders()` (`RemindersPanel.jsx:334-354`).
- En Pop: props `sideEventId`, `guestPath`, `bloqueoPlus`, `insigniaPlus` (`RemindersPanel.jsx:43-56`). [Confirmado en código]

#### C4. Buzón de WhatsApp — activo (solo PRO en el header)
- Lista de conversaciones: RPC `get_conversations_by_invitation({ p_invitation_id })` en Header (`Header.jsx:428-433`); nombres por teléfono desde `guests` (`:435-438`); Realtime `whatsapp_incoming_messages`, `whatsapp_freetext_dispatches`, `guests` (`:560-568`).
- Marcar leído (boda): UPDATE `whatsapp_incoming_messages.read = true` **filtrando solo por `from_phone`** con anon key (`WhatsappMessages.jsx:28-37`); en Pop lo hace `onMarkRead` por backend.
- Responder: `POST /api/whats/freetext` `{to, text, invitation_id}` o `{to, text, sideEventId}` con `supabaseAuthHeaders()` (`OpenChat.jsx:101-127`).
- Media: `GET ${API}/api/whats/media/:media_id` como `src/href` directo (sin headers) (`OpenChat.jsx:16-17`).
- Link a `https://wa.me/<phone>` (`OpenChat.jsx:194`).
- Reusado por `src/modules/SideEvents/BuzonPop.jsx` y `src/pages/Admin/BuzonDrawer.jsx`.

#### C5. Acomodo de mesas (seating chart) — activo
- Tablas Supabase: `tables` (`id, invitation_id, number, name, shape (round/square/rectangle/dance), size, x, y, vertical, rotation, locked, created_at, last_update_at`) y `layout_elements` (`invitation_id, type, label, x, y, width, height, last_update_at`). Columnas leídas/escritas en `TablesPage.jsx:395-421,519-529,575-583,597-604`, `TablesList.jsx:139-163`, `useTableHistory.js:53-56`, `DynamicTable.jsx:177-180`. [Confirmado en código]
- `guests.table` + `guests.seat` (1…size): toda la lógica en `Tables/asientos.js` (`asientosDeMesa`, `asientosLibres`, `guardarAsientos` con fallback si falta la columna — códigos `PGRST204`/`42703` —, `cambiosParaFijar`, `cambiosParaSentar`, `cambiosParaQuitar`, `cambiosParaMoverAsiento`, `cambiosParaAjustar`) (`asientos.js:14-132`). Cada cambio = un UPDATE por invitado (`Promise.all`) (`asientos.js:54-58`).
- Giro: `tables.rotation`; `anguloDe = (vertical?90:0)+rotation` (`seatingGeometry.js:25`); `rotateTable` guarda `rotation` y `vertical:false` (`TablesPage.jsx:974-993`).
- Sillas: `posicionesSillas` compartido por mapa y panel (`sillas.js:12`, `DynamicTable.jsx:87`, `TablePanel.jsx:82`). `removeEmptySeat` (`TablesPage.jsx:997`).
- Soltar invitado sin mesa en silla libre más cercana: `sillaMasCercana` / `data-silla-libre` (`DynamicTable.jsx:9-13,342-357`), `soltarInvitado` (`TablesPage.jsx:1198`).
- Panel de mesa: vista v/h en `localStorage iattend_panel_mesa_vista` (default `'h'` si no hay valor) con `document.startViewTransition` (`TablePanel.jsx:20,58,105-110`).
- Drag de mesas: listeners manuales `mousemove/touchmove` y UPDATE `tables.x,y` al soltar (`DynamicTable.jsx:166-192`).
- Eliminar mesa: lee `guests` de esa mesa, UPDATE `table = null` (no limpia `seat`), DELETE `tables` (`TablesPage.jsx:1247-1290`).
- Alta: `addTable` calcula `number = último + 1` leyendo la última mesa (`TablesPage.jsx:370-430`); pista de baile `shape:'dance'` (`:505-530`); Onboarding inserta mesas en lote y puede guardar `invitations.tickets` (`Onboarding.jsx:91-135,185-198`).
- Deshacer/rehacer 30 pasos, un UPDATE por mesa (`useTableHistory.js:33-60`).
- Sin Realtime en el mapa (no hay `subscribe`/`channel` en `Tables/`). [Confirmado en código]
- Tour + demo (`TablesTour`, `DEMO_GUESTS/DEMO_TABLES`), se abre solo la 1ª vez sin mesas (`TablesPage.jsx:1629-1672`). Activo.
- `SHOW_ALIGN_ISLAND = false` → isla de alineación apagada (`TablesPage.jsx:47,1947`).
- `MesasWidget` (Seguimiento) consulta `tables` y `guests` por su cuenta (`GuestsOverview/MesasWidget.jsx:38-60`).

#### C6. Importar invitados — activo
- Componente único `ImportarInvitados` (boda, side event, Pop) en `HojaImportar` (GuestsPage `:3484-3494`) o en `GuestsImportPage`.
- Lectura local con SheetJS (`xlsx` desde el tgz del CDN de SheetJS 0.20.3, `package.json:44`; `leerLista.js:7`). Formatos `.xlsx,.xls,.csv,.ods,.numbers,.tsv,.txt`, máx 3000 filas (`leerLista.js:10-11`).
- **La IA no ve la lista completa**: `resumenParaIA(encabezados, filas)` manda encabezados + muestra (`leerLista.js:87`) a `POST /api/guests/import/map`; si falla, `mapeoLocal` (`ImportarInvitados.jsx:195-216`).
- Existentes para duplicados: `POST /api/guests/import/existentes` (`:95`). Contexto `invitations.owners, tags` por anon key (`:93`).
- De otro evento: `POST /api/guests/import/eventos` (lista; `GuestsPage.jsx:143`, `GuestsImportPage.jsx:31`) y `POST /api/guests/import/desde-evento` `{…evento, fuente:{tipo,id}}` (`ImportarInvitados.jsx:140`).
- Confirmar: `POST /api/guests/import/confirm` `{…evento, rows}`; luego, si hay etiquetas nuevas, read-modify-write de `invitations.tags` con anon key (`ImportarInvitados.jsx:449-482`).
- Todas las llamadas con `supabaseAuthHeaders()`. Payload `evento` = `{side_events_id}` (Pop) o `{invitation_id[, side_events_id]}` (`:82-84`).
- Plantilla `public/plantillas/plantilla-invitados-iattend.xlsx` (existe; generador `scripts/plantilla-invitados.mjs`). Bloque Excel solo con `plan === 'pro'` en `GuestAddTiles` (`GuestAddTiles.jsx:5-26`).

#### C7. Alta/edición de invitado (GuestsCRUD) — activo
- Escribe directo con anon key a `guests` o `side_events_guests` según `isSideEvent` (`GuestsCRUD.jsx:75-77`): insert titular y acompañantes, update, delete (`:200-480`).
- Código de acceso del invitado (`password`) generado en el navegador con `generateSimpleId()` basado en `Math.random` (`GuestsCRUD.jsx:208,253,383`, `src/helpers/assets/functions.js:194-204`).
- Etiquetas: read-modify-write de `invitations.tags` (`GuestsCRUD.jsx:165-193`).
- Usado por GuestsPage, SideEvents y SaveTheDatePage (no por el importador). [Confirmado en código]
- `CalculateTier`: cuestionario local, sin red (`CalculateTier.jsx:12-60`).

#### C8. Header del dashboard — activo
- `HeaderDashboard` (`Header.jsx:213`): lee `invitations.data, plan, name, url_image, owners, label, phone_number, type` (`:295-314`).
- Botones por plan: `conInvitados = plan ∉ {paperless, free}`, `esPro = plan==='pro'`, `puedeCambiarAcceso = esPro || paperless` (`Header.jsx:262-268`). Créditos (`CreditController`), buzón y lector `/scanner` solo PRO (`:741-754,834,885-907`); PassesPill con invitados (`:735-737,841-842`).
- Candado acceso: `PATCH /api/invitations/:id/acceso {type}` con `supabaseAuthHeaders()` (`Header.jsx:325-350`).
- "Información pendiente" (URL, label, teléfono, owners): `PATCH /api/invitation/update-fields` (`Header.jsx:395-421`); para validar la URL descarga **todos** los `invitations.name` con anon key (`:356,919`).
- Mensajes de Stripe al volver (`session_id`, `canceled`) (`Header.jsx:531-548`).
- `HeaderBuild` (`Header.jsx:44`): RPCs `get_total_invitations_by_user` / `get_confirmed_guests_count_by_user` con `p_user_id: session.user.uid` de localStorage (`:63-80`). Usado por Prospectos, Features, FontLab, TextureLab, DiscoverPage.
- `PassesPill`: lee `invitations.tickets` + `guests.state`, escribe `invitations.tickets` con anon key; Realtime `guests`/`invitations` (`PassesPill.jsx:30-60`).
- `MobileActionsFab`: lee `invitations.credits` y escucha `invitations` en el canal compartido (`MobileActionsFab.jsx:31-47`).
- `SupportTicketModal`: resuelve dueño con `invitations.user_id, user_email` y `profiles.full_name, user_email` (anon key) y manda `POST /api/support/tickets` con `Authorization: Bearer` de la sesión si existe (`SupportTicketModal.jsx:31-112`).

#### C9. Footer — activo
- `FooterApp` + `enlacesFooter(shared_user)`: Legal, "Cómo funciona" → `/funciones`, Ayuda → `advisorWhatsappUrl()`, contacto `contacto.iattend@gmail.com`, `instagram.com/iattend.mx`, o los de `shared_user` (`Footer/enlacesFooter.js:6-26`). Logo `/images/logo_negro.png` (`FooterApp.jsx:5`).

#### C10. Portal de vendedores `/sales` — activo
- Auth: `POST /api/vendedores/login {codigo_acceso}` → `{token, vendedor}` guardado en `localStorage.vendor_session`; todas las demás llamadas mandan header **`vendor-token`** (`salesApi.js:4-39`). `VendorSessionContext` solo expone `{vendedor, logout}` (`RequireVendorSession.jsx:27-31`). Independiente de AuthContext/Supabase.
- Panel: `GET /api/vendedores/me/resumen`, `GET /api/vendedores/me/ventas`, `GET /api/configuracion-pagos` (CLABE + `stripe_links`) (`VendorPanel.jsx:60-73`); sección "Por enviar" = `ventas.por_enviar` (`VendorPanel.jsx:90-91`).
- Nueva venta: `checkUrlDisponible` (`GET /api/ventas/check-url`, sin auth), `checkCliente`, `buscarClientes`, `crearVenta` (`POST /api/ventas`), modo "enviar después" `enviar_despues:true, nombre_venta`, precio personalizado `precio_personalizado:true` (`VendorNewSale.jsx:216-252`, `salesApi.js:46-57`).
- Enviar una venta por enviar: `POST /api/ventas/:ventaId/enviar` (`salesApi.js:59-60`).
- Cobro: `POST /api/pagos`, `GET /api/pagos?venta_id`, `POST /api/pagos/:id/comprobante` (multipart `archivo`) (`salesApi.js:62-74`). Métodos `transferencia, stripe, efectivo, otro` (`VendorPayment.jsx:12`).
- Precios base **hardcodeados** `DEFAULT_PRICE = { PRO: 3999, Lite: 2899 }` (`VendorNewSale.jsx:24`); descuento máximo por vendedor validado en el cliente (`vendedor.descuento_max_pct`, `VendorNewSale.jsx:78-80`) [backend: Sin confirmar].
- Links de pago: `stripe_links[`${plan}_${descuento}`]`, `${plan}_0`, `${plan}_msi_${meses}` desde `configuracion_pagos` (`VendorNewSale.jsx:97-110`, `VendorPanel.jsx:18,111-113`, `paymentUtils.js:8-15`).
- `SalesUi.jsx` también lo reusan `src/pages/PlannerEvent/PlannerSendDrawer.jsx:5` y `PlannerEventDrawer.jsx:12`.

#### C11. Tablero de prospectos `/tablero` — activo
- Kanban con `@dnd-kit` (`ProspectosBoard.jsx:1-20`); estados `sin_asignar, asignado, en_conversacion, finalizado, volver_a_contactar` (`estados.js`); interés 1–5 (`nivelInteres.js`).
- Auth: `Authorization: Bearer <access_token Supabase>` (`prospectosApi.js:6-10`). **No** usa el `vendor-token` de /sales: el "vendedor" aquí es un usuario con `profiles.role = 'sales'`. [Confirmado en código]
- Endpoints: `GET /api/prospectos` (admin), `GET /api/prospectos/mis-prospectos`, `PATCH /api/prospectos/:id/asignar {vendedor_id, notificar}`, `PATCH /api/prospectos/:id/estado {estado, motivo_finalizado}`, `PATCH /api/prospectos/:id` (patch genérico), `POST /api/prospectos/:id/solicitar-activacion` (`prospectosApi.js:12-41`). Admin además `GET /api/admin/vendedores` (`src/pages/Admin/salesAdminApi.js:27-30`, llamado en `ProspectosPage.jsx:32`).

#### C12. Alta de invitación nueva (`NewInvitationDrawer`) — activo
- Usado por `UserPopUp`, `InvitationsPage`, `AdminLayout`. Valida URL descargando todos los `invitations.name` (`NewInvitationDrawer.jsx:98-110`).
- Planes del catálogo: `usePlans().plansFor('app')` con `stripe_price_id` (`:437-467`) [Confirmado en código]; pago con `handleCheckoutInvitation`, gratis con `handleCreateFree` (`components/Payment/functions`) (`:112-146`).
- Bloque comentado de RPC `is_admin` (`:50`).

#### C13. WhenToSend — activo
- Popover/hoja con iframe a `${VITE_IATTEND_EVENTS_URL || 'https://www.iattend.events'}/envio-invitacion/save-the-date` (`WhenToSend.jsx:16-18`). Solo lo usa `SaveTheDatePage`.

#### C14. Lia en Seguimiento — a medias
- `SHOW_LIA = true` muestra la tarjeta (`GuestsOverview.jsx:19,267,311`), pero `LiaPlanModal` dice explícitamente que "Lia todavía no está disponible" y su CTA solo anuncia (`LiaPlanModal.jsx:7-14`). [Confirmado en código]

---

### 4.7 Área: Admin (/admin, labs, guards)

| Feature | Qué hace | Archivos | Estado | Evidencia |
|---|---|---|---|---|
| Shell del admin (rail 4 grupos + Configuración, topbar con ranuras, buscador global) | Navegación por `?tab/sub`, contadores por rol y eventos activos, badge de buzón | `AdminLayout.jsx`, `AdminTopbar.jsx`, `AdminShell.module.css` | activo | `AdminLayout.jsx:113-146,353-380,609-783` [Confirmado en código] |
| Buscador global | `globalQuery` pasado como `query` a Eventos, Usuarios, Reportes | `AdminLayout.jsx:708-716` | activo; el hint "⌘K" no tiene atajo implementado | no hay listener de teclado en el archivo [Confirmado en código] |
| Hoy | Punto de equilibrio del mes (ventas + gastos fijos), ventas del mes, saldo por cobrar del año, saldo Stripe (dueño), Save the Dates / Pops creados, reportes | `HoySection.jsx`, `HoyActividad.jsx`, `useContador.js`, `gastosFijosApi.js` | activo | `HoySection.jsx:16-20,96-139` [Confirmado en código] |
| Buzón › Mensajes | Conversaciones WhatsApp de todos los eventos (RPC `get_conversations_v2`), sin leer primero, nombre del side event/Pop vía dispatch; contestar con `OpenChat` | `BuzonDrawer.jsx`, `buzonConversaciones.js` | activo | `BuzonDrawer.jsx:1-23,98-125,178-184`, `AdminLayout.jsx:284-299` [Confirmado en código] |
| Buzón › Reportes | Tickets de soporte; cambiar estado (open/in_progress/resolved) y notas | `NotificacionesSection.jsx`, `supportTickets*.js` | activo | `NotificacionesSection.jsx:43,127-130` [Confirmado en código] |
| Buzón › Reviews (dueño) | Reviews `status='submitted'` | `FeedbackAdminPage.jsx`, `feedbackAdminApi.js` | activo | `feedbackAdminApi.js:3-12` [Confirmado en código] |
| Eventos › Calendario/Activos/Todos/Pruebas | Invitaciones, side events y Pops (segmentado `TIPOS`), filtro de pruebas, radiografía de módulos por evento (conteos `head:true`) | `EventosSection.jsx`, `EventosCalendario.jsx`, `EventosSecundarios.jsx`, `useSideEventsAdmin.js` | activo | `EventosSection.jsx:23-48,277-340` [Confirmado en código] |
| Eventos › acciones por fila | Editar información, copiar id, agregar side event (INSERT directo), asignar/quitar planner, agregar/quitar dueño (owners), recargar créditos (invitación o Pop) | `EventosSection.jsx`, `EditarInvitacion.jsx`, `catalogoAdminApi.js` | activo | `EventosSection.jsx:141-176,213-283,421-435` [Confirmado en código] |
| Editar información de invitación | Edita columnas de `invitations` + `profiles.full_name`; manda solo lo cambiado | `EditarInvitacion.jsx` | activo | `EditarInvitacion.jsx:39-44,162,204-348` [Confirmado en código] |
| Usuarios por rol | Tabla por rol; editar nombre/rol; planners/admin: eventos PRO gratis y % descuento; clientes: tipo (Wedding/Pops/Sin evento), plan de Pops y switch "Pops+ prueba" (30 días); proveedor de acceso (Google/Apple/correo) | `UsuariosSection.jsx`, `usuariosAdminApi.js` | activo | `UsuariosSection.jsx:65-110,166-186,195-226,241-262,417-430` [Confirmado en código] |
| Nuevo planner | Alta con 1 evento + (según comentario) 1 Pop gratis, invitación de ejemplo y correo opcional | `NuevoPlanner.jsx` | activo | `NuevoPlanner.jsx:10-17,52` [Confirmado en código] |
| Vendedores › Registrados (dueño) | Alta/edición de vendedores; **asigna "Pops gratis"** (`planner_benefits.free_flash_events`) | `VendedoresSection.jsx` | activo, pero Pops gratis contradice "Pops ilimitados" | `VendedoresSection.jsx:11-14,87,108-115,287` [Confirmado en código] |
| Vendedores › Solicitudes (dueño) | Lista `colaboradores_interesados`, marcar contactado/aceptó, dar de alta como vendedor | `InteresadosSection.jsx` | activo | `InteresadosSection.jsx:26-65`, `AdminLayout.jsx:559` [Confirmado en código] |
| Ventas › Ingresos y comisiones / Histórico (dueño) | KPIs, comisiones (cálculo en front), meta del mes con gastos fijos, editar venta, registrar abono + comprobante, venta manual | `IngresosSection.jsx`, `VentasCharts.jsx`, `MetaDelMes.jsx`, `ventasCalculos.js` | activo | `IngresosSection.jsx:6-13,81,94,484,503-511,537,577` [Confirmado en código] |
| Ventas › Stripe (dueño) | Saldo, depósitos, pagos y comisión, disputas, checkouts abandonados; solo lectura | `StripeSection.jsx` | activo | `StripeSection.jsx:12-16` [Confirmado en código] |
| Ventas › Precios (dueño) | `CatalogoPrecios embebido` + copiar/abrir link público | `PreciosSection.jsx` | activo | `PreciosSection.jsx:9-30` [Confirmado en código] |
| Analítica (9 etapas) | Ver tabla de fuentes en D. Filtros (ventana de días / periodo) en la topbar | `EventosAnalitica.jsx` + `Analitica*.jsx` | activo | `EventosAnalitica.jsx:45-139` [Confirmado en código] |
| Configuración › Planes (dueño) | Edita `plans` (créditos, side events, photo wall, price, features, superficies landing/checkout/app); precios de Stripe con `fetchPrices` | `PlanesSection.jsx`, `DescriptionEditor.jsx`, `plansAdminApi.js` | activo | `PlanesSection.jsx:4-5,12-27` [Confirmado en código] |
| Configuración › Onboarding | CRUD + orden de `onboarding_slides`; vista previa en iframe `/onboarding-preview` con postMessage (valida `e.origin === window.location.origin`) | `OnboardingSection.jsx`, `onboardingAdminApi.js` | activo | `OnboardingSection.jsx:426-473` [Confirmado en código] |
| Configuración › Recordatorios | CRUD + orden de `reminder_templates`; variables de `REMINDER_VARIABLES` | `RecordatoriosSection.jsx`, `reminderTemplatesAdminApi.js` | activo | `RecordatoriosSection.jsx:4-28` [Confirmado en código] |
| Laboratorio › Fonts | Lista fonts (uso por invitación), activar/desactivar; preview con `<link id="admin-lab-font-preview">` propio | `LaboratorioSection.jsx`, `fontsAdminApi.js` | activo | `LaboratorioSection.jsx:39-58,86-139` [Confirmado en código] |
| Laboratorio › Texturas | Lista `textures` (lectura directa) y conteo de uso por índice | `LaboratorioSection.jsx:117-127,176-191` | activo | [Confirmado en código] |
| Laboratorio › Regalos | Marcas de regalos (store/bank) + "huérfanas" | `LaboratorioSection.jsx:100-112,444+` | activo | [Confirmado en código] |
| Laboratorio › Elementos | Categorías/assets del panel del editor (dnd-kit), ajuste `app_settings.editor_design_styles` | `EditorCatalogLab.jsx`, `editorCatalogAdminApi.js` | activo | `EditorCatalogLab.jsx` cabecera [Confirmado en código] |
| Laboratorio › Catálogo | Grilla paginada de invitaciones (Clientes/Tests) con preview `BuildContent` | `CatalogoInvitaciones.jsx` | activo | `CatalogoInvitaciones.jsx` imports [Confirmado en código] |
| Laboratorio › Tests | Banco de iframes (¿qué sitios se dejan embeber?) en el marco del teléfono; réplica estática de controles de la invitación con datos fijos de `test-1` | `TestsDeIframe.jsx`, `CapaInvitacion.jsx`, `ConfirmarPrueba.jsx`, `datosTest1.js` | activo (herramienta interna) | `TestsDeIframe.jsx:1-19`, `datosTest1.js:1-11` [Confirmado en código] |
| Texture Lab | Subir imagen a Storage `assets/Textures/…`, INSERT/UPDATE `textures` directo; preview con invitación de lab fija | `TextureLabPage.jsx` | activo | `TextureLabPage.jsx:14,52,87,109-206` [Confirmado en código] |
| Font Lab | Navegar Google Fonts (backend), instalar (POST); preview con invitación de lab y builders viejos (BuildCover/BuildGenerals/BuildQuote) | `FontLabPage.jsx` | activo | `FontLabPage.jsx:6-16,47,77,93` [Confirmado en código] |
| Gift Brand Lab | CRUD marcas de regalos, alias normalizados (mismo normalize que SQL `gift_brand_key()` y `classifyGiftCard.ts` de events), logo en `assets/GiftBrands/…` | `GiftBrandLabPage.jsx`, `giftBrandStyle.js` | activo | `GiftBrandLabPage.jsx:14-25,137` [Confirmado en código] |
| Panel viejo de ventas `SalesAdminPage` | Antiguo dashboard de ventas/vendedores | `SalesAdminPage.jsx`, `.module.css` | **legacy-muerto** | sin importadores (grep) [Confirmado en código] |

---

## 5. Conexiones (backend, Supabase, servicios externos)

### 5.1 Vista general [Confirmado en código salvo que se indique]

- **Backend (`iattend--backend`)**: todas las llamadas se arman con `import.meta.env.VITE_API_URL` (80 referencias), con `axios`/`fetch` inline o con pequeños `*Api.js` por módulo (`pages/Admin/*AdminApi.js`, `modules/Sales/salesApi.js`, `modules/Prospectos/prospectosApi.js`, `pages/PlannerEvent/plannerEventApi.js`, `pages/Lia/liaApi.js`…). No hay una instancia de axios central. Hay cuatro esquemas de auth:
  1. `Authorization: Bearer <access_token de Supabase>` vía `supabaseAuthHeaders()` (`src/lib/authHeaders.js`): la mayoría de las rutas nuevas (admin, planner, Pops, Lia, pagos, side events).
  2. Header `vendor-token` con JWT propio para `/sales` (`modules/Sales/salesApi.js`, guardado en `localStorage.vendor_session`).
  3. Header `x-clave-lector` para el lector de Pops (`/api/lector/pop/*`).
  4. **Sin auth**: algunas rutas, p. ej. `POST /api/auth/ensure-account` (`context/SessionBridge.jsx:27,34`) y `POST /api/wallet/actualizar` (`modules/Invitation/Build/PageSections/BuildPage.jsx:771`). Qué valida cada ruta es [Sin confirmar] desde este repo.
- **Supabase**: cliente único con la anon key (`src/lib/supabase.js`). Con sesión, las consultas corren como `authenticated` y dependen de RLS. 32 tablas, 11 RPCs, buckets `user_images`, `assets`, `pop-material` (y lectura pública del bucket `landing` por URL fija en `components/Auth/Login.jsx:14-15`). Este repo **no** toca el bucket `event-photos`: el Photo Wall usa la `public_url` guardada en `event_photos`.
- **Canales Realtime**:

| Canal | Archivo | Tipo |
|---|---|---|
| `dashboard_rt_{id}` (o del Pop con `?pop=`) | `src/context/DashboardRealtimeContext.jsx` | postgres_changes de varias tablas del dashboard |
| `event_photos_{eventId}` | `src/components/PhotoWall/PhotoWall.jsx:55` | postgres_changes INSERT |
| `pop_presencia_{popId}` | `src/modules/SideEvents/Presencia/usePresenciaPop.js:84` | presence + broadcast `c` (cursor) y `guardado` |
| `side_form_{eventoId}` | `src/modules/SideEvents/Formularios/useFormularios.js:90` | broadcast de respuestas |
| `side_chat_{eventoId}` | `src/modules/SideEvents/Workspace/useMensajesChat.js:30` | broadcast (aviso sin contenido) |
| `scanner_guests_{id}` / `scanner_pop_{id}` | `src/pages/Scanner/ScannerPage.jsx:267` | postgres_changes |
| `upload_dynamic_admin` | `src/pages/Admin/AdminLayout.jsx:313` | postgres_changes del admin |

- **iattend-events**: iframes en `components/Host/{ReactHost,SideEventHost,SaveTheDateHost}.jsx` (URL `VITE_IATTEND_EVENTS_URL` o `https://www.iattend.events`), con protocolo `postMessage` HOST_*/REMOTE_* (detalle en el área Invitación). También consume la API de traducción de iattend-events (`src/helpers/services/translationApi.js:4-35`, `/api/translation/*` con Bearer).
- **Servicios externos llamados desde el navegador**: Supabase · Spotify Web API (token *client credentials* desde el navegador, `src/helpers/services/spotify.js:11-24`) · Google Maps/Places/Geocoding (llaves fijas en `src/modules/SideEvents/AddressAutocomplete.jsx:3`, `src/helpers/assets/functions.js:216`, `src/components/Invitation/StaticMap.jsx:8,32`) · Google Fonts (`index.html`, `helpers/services/loadFonts.js`) · CDN de SheetJS (instalación) · OpenWeatherMap (`src/services/apiWeather.js:7`, en código muerto). Stripe, WhatsApp/Meta, Apple Wallet y Anthropic/OpenAI **solo** a través del backend: el front redirige a la `url` de Checkout que regresa el backend y no importa ningún SDK de esos servicios (`openai` está en `package.json` sin uso).

### 5.2 Índices generados (Supabase)

#### Índice generado: tablas de Supabase tocadas con la anon key / sesión del usuario

Generado con un script que busca `.from('<tabla>')` y la primera operación en las 5 líneas siguientes (`?` = la operación no está en esas líneas: se encadena más abajo o se arma en una variable). Llamadas con nombre de tabla en variable no aparecen. [Confirmado en código]

| Tabla | select | insert | update | upsert | delete | ? | Ejemplos (archivo:línea) |
|---|---|---|---|---|---|---|---|
| `app_settings` | 1 | 0 | 0 | 0 | 0 | 0 | `src/hooks/useAppSetting.js:14` |
| `colaboradores_interesados` | 1 | 0 | 1 | 0 | 0 | 0 | `src/pages/Admin/sections/InteresadosSection.jsx:33`, `src/pages/Admin/sections/InteresadosSection.jsx:57` |
| `editor_assets` | 1 | 0 | 0 | 0 | 0 | 0 | `src/modules/Invitation/Build/PageSections/useEditorCatalog.js:39` |
| `editor_categories` | 1 | 0 | 0 | 0 | 0 | 0 | `src/modules/Invitation/Build/PageSections/useEditorCatalog.js:38` |
| `event_feedback` | 2 | 0 | 0 | 1 | 0 | 0 | `src/components/FeedbackPrompt/useFeedbackTrigger.js:43`, `src/pages/Admin/feedbackAdminApi.js:5`, `src/components/FeedbackPrompt/useFeedbackTrigger.js:70` |
| `event_photos` | 2 | 0 | 0 | 0 | 0 | 0 | `src/components/PhotoWall/PhotoWall.jsx:44`, `src/pages/Dashboard/DashboardPage.jsx:129` |
| `fonts` | 3 | 0 | 0 | 0 | 0 | 0 | `src/context/FontsContext.jsx:16`, `src/helpers/services/loadFonts.js:82`, `src/pages/Admin/FontLabPage.jsx:77` |
| `forms` | 1 | 1 | 1 | 0 | 0 | 0 | `src/modules/SideEvents/Formularios/useFormularios.js:31`, `src/modules/SideEvents/Formularios/useFormularios.js:49`, `src/modules/SideEvents/Formularios/useFormularios.js:62` |
| `gift_brands` | 1 | 0 | 0 | 0 | 0 | 0 | `src/hooks/useGiftBrands.js:17` |
| `guests` | 11 | 1 | 6 | 0 | 0 | 0 | `src/components/PlannerDashboard/plannerData.js:23`, `src/modules/GuestManagement/GuestsOverview/MesasWidget.jsx:47`, `src/modules/GuestManagement/GuestsPage.jsx:668` (+15) |
| `invitation_message_dispatches` | 3 | 0 | 0 | 0 | 0 | 0 | `src/context/DashboardRealtimeContext.jsx:81`, `src/modules/SideEvents/SideEvents.jsx:1979`, `src/pages/Admin/BuzonDrawer.jsx:104` |
| `invitation_reminder_dispatches` | 1 | 0 | 0 | 0 | 0 | 0 | `src/modules/GuestManagement/Reminders/RemindersPanel.jsx:133` |
| `invitation_send_batch_items` | 1 | 0 | 0 | 0 | 0 | 0 | `src/modules/GuestManagement/Reminders/sendFailures.js:29` |
| `invitation_send_batches` | 4 | 0 | 0 | 0 | 0 | 0 | `src/modules/GuestManagement/GuestsPage.jsx:1348`, `src/modules/GuestManagement/GuestsPage.jsx:1369`, `src/modules/SideEvents/SideEvents.jsx:2924` (+1) |
| `invitation_translations` | 1 | 0 | 0 | 2 | 0 | 0 | `src/modules/Invitation/Build/PageSections/BuildPage.jsx:562`, `src/modules/Invitation/Build/PageSections/BuildPage.jsx:745`, `src/modules/Invitation/Build/PageSections/BuildPage.jsx:587` |
| `invitation_versions` | 3 | 0 | 0 | 0 | 0 | 0 | `src/components/FeedbackPrompt/useFeedbackTrigger.js:42`, `src/modules/Invitation/Build/PageSections/BuildPage.jsx:665`, `src/pages/Dashboard/DashboardPage.jsx:122` |
| `invitations` | 44 | 0 | 12 | 0 | 0 | 0 | `src/components/ChatContainer/ChatContainer.jsx:76`, `src/components/Create/GuestsCRUD.jsx:151`, `src/components/Create/GuestsCRUD.jsx:169` (+53) |
| `layout_elements` | 1 | 1 | 1 | 0 | 1 | 0 | `src/modules/GuestManagement/Tables/TablesPage.jsx:555`, `src/modules/GuestManagement/Tables/TablesPage.jsx:575`, `src/modules/GuestManagement/Tables/TablesPage.jsx:597` (+1) |
| `onboarding_slides` | 1 | 0 | 0 | 0 | 0 | 0 | `src/pages/PreviewMood/onboardingSlides.js:102` |
| `planner_agenda_events` | 1 | 1 | 0 | 0 | 0 | 0 | `src/components/PlannerDashboard/usePlannerNotes.js:40`, `src/components/PlannerDashboard/usePlannerNotes.js:86` |
| `planner_notes` | 1 | 1 | 1 | 0 | 0 | 0 | `src/components/PlannerDashboard/usePlannerNotes.js:39`, `src/components/PlannerDashboard/usePlannerNotes.js:61`, `src/components/PlannerDashboard/usePlannerNotes.js:76` |
| `pops_suscripciones` | 3 | 0 | 0 | 0 | 0 | 0 | `src/pages/Admin/sections/UsuariosSection.jsx:254`, `src/pages/Board/PopsApp/suscripcionPlus.js:29`, `src/pages/Board/PopsApp/usePlanPops.js:39` |
| `profiles` | 6 | 0 | 0 | 0 | 0 | 0 | `src/components/Auth/Login.jsx:160`, `src/helpers/invitation/popEvents.js:39`, `src/modules/Header/SupportTicketModal.jsx:46` (+3) |
| `reminder_templates` | 1 | 0 | 0 | 0 | 0 | 0 | `src/modules/GuestManagement/Reminders/RemindersPanel.jsx:114` |
| `save_the_date_reactions` | 1 | 0 | 0 | 0 | 0 | 0 | `src/modules/SaveTheDate/SaveTheDatePage.jsx:245` |
| `save_the_dates` | 5 | 0 | 1 | 2 | 0 | 0 | `src/helpers/services/saveTheDateDraft.js:159`, `src/helpers/services/uploadImage.jsx:189`, `src/modules/SaveTheDate/SaveTheDatePage.jsx:335` (+5) |
| `side_event_acceso` | 1 | 0 | 0 | 1 | 0 | 0 | `src/modules/SideEvents/SideEvents.jsx:2364`, `src/modules/SideEvents/SideEvents.jsx:2371` |
| `side_events` | 18 | 2 | 6 | 0 | 0 | 0 | `src/components/PlannerDashboard/plannerData.js:33`, `src/context/DashboardRealtimeContext.jsx:48`, `src/helpers/invitation/popEvents.js:17` (+23) |
| `side_events_guests` | 4 | 2 | 2 | 0 | 1 | 0 | `src/modules/SideEvents/SideEvents.jsx:2015`, `src/modules/SideEvents/SideEvents.jsx:2732`, `src/modules/SideEvents/SideEvents.jsx:2191` (+6) |
| `tables` | 7 | 3 | 6 | 0 | 1 | 0 | `src/components/PlannerDashboard/plannerData.js:28`, `src/modules/GuestManagement/GuestsOverview/MesasWidget.jsx:43`, `src/modules/GuestManagement/GuestsPage.jsx:747` (+14) |
| `textures` | 4 | 1 | 1 | 0 | 0 | 0 | `src/context/TexturesContext.jsx:16`, `src/pages/Admin/TextureLabPage.jsx:87`, `src/pages/Admin/TextureLabPage.jsx:164` (+3) |
| `whatsapp_incoming_messages` | 0 | 0 | 1 | 0 | 0 | 0 | `src/modules/GuestManagement/WhatsappMessages/WhatsappMessages.jsx:33` |

#### Índice generado: RPCs

| RPC | Llamadas (archivo:línea) |
|---|---|
| `consume_side_event_credits` | `src/modules/SideEvents/SideEvents.jsx:939` |
| `get_confirmed_guests_count_by_user` | `src/modules/Header/Header.jsx:76` |
| `get_conversations_by_invitation` | `src/modules/Header/Header.jsx:429` |
| `get_conversations_v2` | `src/pages/Admin/AdminLayout.jsx:285` |
| `get_latest_invitation_dispatches` | `src/modules/GuestManagement/GuestsPage.jsx:1260`, `src/modules/SaveTheDate/SaveTheDatePage.jsx:287`, `src/modules/SideEvents/SideEvents.jsx:1991` |
| `get_total_invitations_by_user` | `src/components/UserPopUp/UserPopUp.jsx:35`, `src/modules/Header/Header.jsx:75` |
| `invitation_storage_usage` | `src/helpers/services/storageQuota.js:48` |
| `is_admin` | `src/components/Create/NewInvitationDrawer.jsx:50` |
| `pop_storage_usage` | `src/helpers/services/storageQuota.js:38`, `src/pages/Board/PopsApp/usePlanPops.js:57` |
| `publish_invitation` | `src/modules/Invitation/Build/PageSections/BuildPage.jsx:763` |
| `side_event_lector` | `src/pages/Scanner/ScannerPage.jsx:183` |

#### Índice generado: buckets de Storage

| Bucket | Llamadas | Ejemplos |
|---|---|---|
| `assets` | 15 | `src/helpers/services/uploadImage.jsx:82`, `src/helpers/services/uploadImage.jsx:91`, `src/helpers/services/uploadImage.jsx:256` (+12) |
| `pop-material` | 1 | `src/modules/SideEvents/Acceso/materialApi.js:30` |
| `user_images` | 28 | `src/helpers/services/uploadAudio.js:16`, `src/helpers/services/uploadAudio.js:25`, `src/helpers/services/uploadImage.jsx:50` (+25) |


### 5.3 Área: Núcleo, componentes compartidos y páginas sueltas

#### D.1 Endpoints del backend (`VITE_API_URL`)

| Método | Ruta | Archivo:línea | Para qué | Auth |
|---|---|---|---|---|
| POST | `/api/auth/ensure-account` | context/SessionBridge.jsx:34; helpers/services/saveTheDateDraft.js:132 | completar perfil/evento tras OAuth o STD | **sin header** (manda userId/email en body) [Confirmado en código] |
| POST | `/api/auth/create-user` | components/Auth/Login.jsx:242; pages/PreviewMood/AuthModal.jsx:58 | registro | sin auth [Confirmado en código] |
| POST | `/api/auth/create-user` | components/Auth/CreateUser.jsx:56 | alta desde Admin con `Role` | `Authorization: Bearer` [Confirmado en código ·:51-54] |
| GET | `/api/plans` | hooks/usePlans.js:19; pages/PreviewMood/PublishModal.jsx:85 | catálogo de planes | sin auth [Confirmado en código] |
| GET | `/api/payment/prices` | components/Payment/functions.js:5 | precios Stripe | sin auth [Confirmado en código] |
| POST | `/api/payment/create-checkout` | Payment/functions.js:49 (`handleCheckout`), :72 (Pop créditos, `sideEventId`); pages/Dashboard/Upsell/useMejorarPlan.js:29 | Checkout Session plan/créditos/upgrade | `supabaseAuthHeaders()` [Confirmado en código] |
| POST | `/api/payment/create-checkout-invitation` | Payment/functions.js:85 | comprar invitación nueva | `supabaseAuthHeaders()` [Confirmado en código] |
| POST | `/api/payment/create-checkout-plan` | Payment/functions.js:104 | — | Bearer; **función sin uso** [Confirmado en código] |
| POST | `/api/payment/create-checkout-gift` | Payment/functions.js:130 | regalo | Bearer; **función sin uso** [Confirmado en código] |
| POST | `/api/payment/create-checkout-preview` | pages/PreviewMood/PublishModal.jsx:111 | checkout desde /preview (`priceId`, `lookupKey`, success/cancel URLs) | `supabaseAuthHeaders()` [Confirmado en código] |
| POST | `/api/invitation/create-free` | Payment/functions.js:119; saveTheDateDraft.js:184 | invitación free | `supabaseAuthHeaders()` en ambos [Confirmado en código ·functions.js:123; saveTheDateDraft.js:188] |
| PATCH | `/api/invitation/save-preview/:id` | pages/PreviewMood/PreviewMoodPage.jsx:154 | guardar preview | Bearer (`supabaseAuthHeaders`) [Confirmado en código] |
| POST | `/api/invitation/create-from-preview` | pages/PreviewMood/PreviewMoodPage.jsx:172 | crear invitación desde preview | Bearer [Confirmado en código] |
| POST | `/api/storage/temp-sweep` | saveTheDateDraft.js:76 | limpiar temporales STD | sin auth [Confirmado en código] |
| POST | `/api/storage/adopt-temp` | saveTheDateDraft.js:94 | mover archivos temp a la invitación | sin auth [Confirmado en código] |
| (POST) | `/api/storage/upgrade`, `/api/storage/pop-upgrade` | solo mencionados en el comentario de helpers/services/storageQuota.js:7,11 | la llamada real vive fuera de mi área (UploadsPanel) [Inferido] | — |
| GET | `/api/photos/likes/event/:eventId` | components/PhotoWall/PhotoWall.jsx:78 | likes | sin auth [Confirmado en código] |
| DELETE | `/api/photos/:id` | components/PhotoWall/PhotoWall.jsx:127 | borrar foto | `supabaseAuthHeaders()` [Confirmado en código ·:129] |
| GET | `/api/ai/credits/packages/list` | pages/Lia/Lia.jsx:313 | paquetes de créditos IA | sin auth [Confirmado en código] |
| POST | `/api/ai/credits/purchase` | Lia.jsx:335 | canjear créditos I attend por IA | `liaHeaders()` (Bearer) [Confirmado en código] |
| GET | `/api/ai/credits/:id` | Lia.jsx:475 | saldo IA | Bearer [Confirmado en código] |
| POST | `/api/ai/greeting` | Lia.jsx:519 | saludo (+ `lang`) | Bearer [Confirmado en código] |
| POST | `/api/ai/chat` | Lia.jsx:581 | chat SSE (`stream:true`, `lang`) | Bearer [Confirmado en código] |
| POST | `/api/ai/chat/approve`, `/reject`, `/action-feedback`, `/feedback` | Lia.jsx:684,717,723,749,765,774 | acciones pendientes y feedback | Bearer [Confirmado en código] |
| GET | `/api/lector/pop/:id` | pages/Scanner/ScannerPage.jsx:130 | lista del Pop | header `x-clave-lector` [Confirmado en código] |
| POST | `/api/lector/pop/:id/llegadas` | ScannerPage.jsx:145 | registrar llegadas Pop | `x-clave-lector` [Confirmado en código] |
| POST | `/api/wallet/bienvenida` | ScannerPage.jsx:203 | notificación Apple Wallet al llegar | **sin auth** [Confirmado en código] |

Otros hosts:
- `GET/POST ${VITE_IATTEND_EVENTS_URL||https://www.iattend.events}/api/translation/languages` y `/api/translation/invitation` (Bearer) [Confirmado en código ·translationApi.js:4,16,23].
- `customHook.js:8` `https://i-attend-22z4h.ondigitalocean.app/api` (backend viejo) usado por `useInvitation`, que solo importan archivos muertos/legacy (`ConfirmDrawer`, `DiscoverPage`, `InvitationPage`) [Confirmado en código].
- `services/apiLogin.js` (`/auth/new-user`, `/auth/`) y `apiInvitation.js` (`/inv`, `/inv/user/:id`, `/guests/`, `/inv/dominios`, header `token`) — sin consumidores vivos [Confirmado en código].

#### D.2 Supabase

**Tablas** (anon key / sesión del usuario):

| Tabla | Operación | Archivo:línea |
|---|---|---|
| `profiles` | select (full_name, role, user_email) | Auth/Login.jsx:160; PreviewMood/AuthModal.jsx:34; helpers/invitation/popEvents.js:39 (role, active) |
| `invitations` | select | ChatContainer.jsx:76 (plan); Dashboard/DashboardPage.jsx:99,187; PhotoWallPage.jsx:21; Lia.jsx:322 (credits); PreviewMoodPage.jsx:119; PublishModal.jsx:26; useOnboardingDemoData.jsx:38,95; Scanner/ScannerPage.jsx:114 (id,name,user_email de **todas**), :190; LinkTree.jsx:28 (`mongo_id`); storageQuota.js:49; uploadImage.jsx:187; saveTheDateDraft.js:149 |
| `invitations` | update | saveTheDateDraft.js:216-217 (`event_date`) [Confirmado en código] |
| `invitation_versions` | select (count) | DashboardPage.jsx:122; FeedbackPrompt/useFeedbackTrigger.js:42 |
| `event_feedback` | select / **upsert** | useFeedbackTrigger.js:43, :69-73 |
| `event_photos` | select + Realtime | DashboardPage.jsx:129; PhotoWall.jsx:44 |
| `save_the_dates` | select / update | DashboardPage.jsx:141; uploadImage.jsx:189; saveTheDateDraft.js:159,205 |
| `side_events` | select | DashboardRealtimeContext.jsx:48; DashboardPage.jsx:149; popEvents.js:17; storageQuota.js:39; uploadImage.jsx:180,188; ScannerPage.jsx:115 (Pops), :184 (respaldo de RPC) |
| `guests` | select | DashboardPage.jsx:157 (`*`); ScannerPage.jsx:155-160 (`from(guestTable)`) |
| `guests` | **update** (state, arrived_at) | ScannerPage.jsx:219, :239 (solo invitación; Pops van por backend) |
| `side_events_guests` | select/update solo si `esPop`… pero en Pop la ruta va por backend; el `from(guestTable)` con esPop no se ejecuta salvo canal Realtime `scanner_pop_*` que no se abre en Pop (el efecto retorna antes) [Confirmado en código ·ScannerPage.jsx:245-258] |
| `invitation_message_dispatches` | select | DashboardRealtimeContext.jsx:81 |
| `tables` | select | ScannerPage.jsx:173 |
| `textures` | select | TexturesContext.jsx:16 |
| `fonts` | select | FontsContext.jsx:16; helpers/services/loadFonts.js:82 |
| `app_settings` | select | hooks/useAppSetting.js:14 |
| `gift_brands` | select | hooks/useGiftBrands.js:17 |
| `onboarding_slides` | select | PreviewMood/onboardingSlides.js:102 |

**RPCs:** `side_event_lector` (ScannerPage.jsx:183, respaldo PGRST202), `pop_storage_usage` (storageQuota.js:38), `invitation_storage_usage` (storageQuota.js:48), `get_total_invitations_by_user` (UserPopUp.jsx:35 — componente muerto) [Confirmado en código].

**Storage:** bucket `user_images` (upload/list/remove/getPublicUrl: uploadImage.jsx:50,62,100,126,208,241,367,380,390,410,509,524,607; uploadAudio.js:16,25); bucket `assets` (texturas, logos de marcas, fotos de onboarding, carpetas `Covers`/`Quote`/`Dresscode`: uploadImage.jsx:82,91,256-306,438-477); bucket `landing` y `land_page`/`assets/Covers` como URLs públicas fijas (Login.jsx:14-15, DashboardPage.jsx:31,34, OnboardingWizard.jsx:461-473,823-825, featureSlides.js, adsSlides.js) [Confirmado en código]. URL del proyecto Supabase hardcodeada en 11 archivos (p. ej. uploadImage.jsx:143) en vez de `VITE_SUPABASE_URL` [Confirmado en código].

**Realtime:**

| Canal | Tipo | Tablas | Archivo |
|---|---|---|---|
| `dashboard_rt_{id}` o `dashboard_rt_flash-{pop}` | postgres_changes `*` | guests, invitation_message_dispatches, whatsapp_incoming_messages, whatsapp_freetext_dispatches, side_events_guests, side_events, invitations, save_the_date_reactions | DashboardRealtimeContext.jsx:10-20,96-107 (sin filtro por fila: filtra en cliente) |
| `event_photos_{eventId}` | postgres_changes INSERT con filtro `event_id=eq.` | event_photos | PhotoWall.jsx:54-58 |
| `scanner_guests_{id}` (`scanner_pop_{id}` declarado pero inalcanzable) | postgres_changes `*` con filtro | guests | ScannerPage.jsx:263-266 |

#### D.3 Servicios externos

- **Stripe**: solo vía backend (`window.location.href = data.url`) [Confirmado en código ·functions.js:61].
- **Spotify**: `accounts.spotify.com/api/token` (client credentials con **client secret en el navegador**) y `api.spotify.com/v1/search` [Confirmado en código ·spotify.js:11-31].
- **OpenWeather**: `api.openweathermap.org/data/2.5/forecast` con appid hardcodeado [Confirmado en código ·apiWeather.js:7; customHook.js:6].
- **Google Static Maps**: key hardcodeada [Confirmado en código ·helpers/assets/functions.js:216-222] (solo la usa `components/Invitation/Steps.jsx`).
- **Google Fonts**: CSS dinámico (loadFonts.js:46) + `<link>` en index.html:35,40 [Confirmado en código].
- **Google / Apple OAuth** vía Supabase (`signInWithOAuth`) [Confirmado en código ·Login.jsx:187-199].
- **WebGPU** (`navigator.gpu`) para el orbe AISiri [Confirmado en código ·AISiri.jsx:56-58].
- **iattend.events**: iframes del onboarding/STD (OnboardingWizard.jsx:1026-1063), API de traducción, links públicos (`urlSide`, DashboardPage.jsx:422 usa `https://iattend.events/${type}/${slug}`), `preconnect` en index.html:6-7 [Confirmado en código].
- **wa.me** (helpers/contact.js:14-15), Instagram (LinkTree.jsx:110) [Confirmado en código].
- **SheetJS CDN** como dependencia `xlsx` (package.json) [Confirmado en código].
- **OpenAI/Anthropic**: nada en el front; el paquete `openai` no se importa [Confirmado en código].

---

### 5.4 Área: Board (/invitations), app de Pops, planner, precios y checkout

#### D.1 Endpoints del backend
| Método | Ruta | Archivo:línea | Para qué | Auth |
|---|---|---|---|---|
| GET | `/api/planner/beneficios` | `plannerEventApi.js:9` (InvitationsPage:88, PlannerEventDrawer:127,200) | eventos gratis, descuento, `free_flash_events` | `supabaseAuthHeaders()` |
| POST | `/api/planner/eventos` | `plannerEventApi.js:13` (Drawer:273) | evento gratis / sin costo (Admin) | idem |
| POST | `/api/planner/eventos/checkout` | `plannerEventApi.js:17` (Drawer:276) | Checkout Session de evento de boda | idem |
| POST | `/api/planner/eventos/:invitationId/cliente` | `plannerEventApi.js:40` (PlannerSendDrawer:76) | asignar cliente a evento "por enviar" | idem |
| POST | `/api/planner/pop` | `plannerEventApi.js:25` (MakeAPop:134, PopsApp:179, PlannerPopFlow:102) | crear Pop (`destino` mio/ahora/despues, `prueba`) | idem |
| GET | `/api/planner/pop/correo-preview?correo=` | `plannerEventApi.js:29` (MakeAPop:65) | HTML del correo de acceso | idem |
| POST | `/api/planner/pop/:id/cliente` | `plannerEventApi.js:35` (PlannerSendDrawer:75; también `src/modules/SideEvents/EnviarPop.jsx:37`) | mandar Pop por enviar | idem |
| GET | `/api/planner/pop/precio` | `plannerEventApi.js:22` | **sin uso** | idem |
| POST | `/api/planner/pop/checkout` | `plannerEventApi.js:32` | **sin uso** (los Pops ya no se pagan) | idem |
| POST | `/api/pops/suscripcion/checkout` | `suscripcionPlus.js:51` | Checkout de Pops+ | idem |
| POST | `/api/pops/suscripcion/portal` | `suscripcionPlus.js:51` (PopsApp:144) | portal de facturación | idem |
| GET | `/api/pops/suscripcion/pagos` | `PopsAppPagos.jsx:39` | plan, tarjeta, facturas | idem |
| POST | `/api/side-events/:id/archivar` | `PopsAppMisPops.jsx:193` | archivar / desarchivar | idem |
| POST | `/api/support/tickets` | `PlannerFeedback.jsx:114` | sugerencia (`topic:'improvement'`) | idem |
| POST | `/api/payment/create-checkout-preview` | `CheckoutPage.jsx:152` | compra de plan de boda | idem + `userId`/`userEmail` en el body |
| GET | `/api/comprar/:clave` | `ComprarPage.jsx:25` | Checkout Session por link propio | ninguna |
| (indirecto) GET `/api/plans` | vía `usePlans` (`src/hooks/usePlans.js`, fuera del área) | catálogo de planes | — |
| (indirecto) | `checkUrlDisponible` (`src/modules/Sales/salesApi.js`) | URL disponible | — |

No hay llamadas a `/api/payment/*` en el área aparte de `create-checkout-preview` **[Confirmado en código]**.

#### D.2 Supabase
| Recurso | Operación | Archivo:línea |
|---|---|---|
| `invitations` | select `*` por `user_id` / `planner_id` | `InvitationsPage.jsx:327-330` |
| `invitations` | select `data` de la demo `PREVIEW_ID` | `CheckoutPage.jsx:41-45` |
| `side_events` | select (Pops sin invitación) | `src/helpers/invitation/popEvents.js:17` (vía InvitationsPage:336) |
| `side_events` | select `id, invitation_id, name, body->>hour` | `plannerData.js:32-36` |
| `profiles` | select `role, active` | `popEvents.js:39` · select `role` en `suscripcionPlus.js:28` |
| `side_events_guests` | select `side_events_id, state` | `popsDatos.js:23-27` · select `side_events_id` con `state='rechazado'` en `PopsAppMisPops.jsx:76-81` |
| `pops_suscripciones` | select (lectura de la propia fila) | `usePlanPops.js:39-42`, `suscripcionPlus.js:29` |
| `guests` | select `invitation_id, state, table, special_needs` | `plannerData.js:22-26` |
| `tables` | select `invitation_id, size` | `plannerData.js:27-31` |
| `planner_notes` | select / insert / update `done` | `usePlannerNotes.js:39,61,76` |
| `planner_agenda_events` | select / insert | `usePlannerNotes.js:40,86` |
| RPC `pop_storage_usage(p_side_event_id)` | — | `usePlanPops.js:57` |
| Storage bucket `user_images` | `list` recursivo de `flash-<id>` | `useDesgloseEspacio.js:19,32,59` |
| Storage bucket `landing` (URL pública fija) | video | `CheckoutPage.jsx:23` |
| Realtime | **ninguno en el área** | — |

#### D.3 Servicios externos
- **Stripe:** Checkout y portal siempre vía backend. Payment Links `buy.stripe.com/*`, imágenes `files.stripe.com/links/*` y `prod_*`/`price_*` hardcodeados en `catalogoPrecios.js:17-118`.
- **iattend.events:** links públicos `https://www.iattend.events/<label>/<name>` (`InvitationsPage.jsx:23,239,444`). Pops con `POP_PUBLIC_URL` (`:238`).
- **Supabase Storage público** (videos de checkout, `jblcqcxckefmydvtrxbi.supabase.co`, `CheckoutPage.jsx:23-24`).
- **View Transitions API** (animación de Nuevo Pop, `usePopsTema`).

---

### 5.5 Área: Editor de side events y Pops (modules/SideEvents)

#### D.1 Endpoints del backend (todos con `supabaseAuthHeaders()` salvo que se diga otra cosa)
| Método | Ruta | Archivo:línea | Para qué |
|---|---|---|---|
| POST | `/api/side-events/:id/guardar` | `guardarSideEvent.js:18` | Guardar `name`, `url_image`, `body` (402 `POPS_PLUS`) |
| GET | `/api/side-events/:id/plan` | `SideEvents.jsx:442` | Plan Free / Plus y prueba |
| POST | `/api/guests/import/eventos` | `SideEvents.jsx:481` | Otros eventos con invitados ("De otro evento") |
| POST | `/api/whats` | `SideEvents.jsx:2131` | Invitación individual |
| POST | `/api/whats/bulk` | `SideEvents.jsx:1004` | Envío masivo (apagado) |
| POST | `/api/whats/reminders` | `SideEvents.jsx:750` | Recordatorio individual |
| POST | `/api/whats/reminders/bulk` | `SideEvents.jsx:1038` | Lote de recordatorios de un Pop |
| POST | `/api/whats/conversaciones` | `useBuzonPop.js:15,30` | Buzón del Pop |
| POST | `/api/whats/conversaciones/leidos` | `useBuzonPop.js:61` | Marcar como leído |
| GET | `/api/side-events/:id/registro-respuestas` | `Formularios/useFormularios.js:79` | Respuestas del formulario |
| GET | `/api/side-events/:id/chat-moderacion` | `Workspace/useMensajesChat.js:21` | Mensajes para moderar |
| DELETE | `/api/side-events/:id/chat/:msgId` | `Workspace/InteractionMenu.jsx:68` | Borrar mensaje |
| POST | `/api/side-events/:id/chat/:msgId/restaurar` | `Workspace/InteractionMenu.jsx:86` | Deshacer el borrado |
| POST | `/api/storage/pop-material/subida` | `Acceso/materialApi.js:27` | Firmar la subida de material |
| POST | `/api/storage/pop-material/borrar` | `Acceso/materialApi.js:43` | Borrar material |
| POST | `/api/planner/pop/:id/cliente` | vía `asignarClientePop` (`EnviarPop.jsx:5`) | Enviar Pop a un cliente **[Inferido]** (la ruta solo aparece en el comentario) |
| (Stripe) | `handleCheckout(id, PRICE_IDS.SIDE_EVENT)` / `irAStripePlus('checkout')` | `SideEvents.jsx:4920,5007,3425` | Comprar side event suelto / Pops+ |

No hay headers `token` ni `x-codigo-invitado` en esta área **[Confirmado en código]**.

#### D.2 Supabase
| Recurso | Operación | Archivo:línea |
|---|---|---|
| `side_events` | select * (listado o Pop) | `SideEvents.jsx:2161` |
| `side_events` | select credits | `:2214` |
| `side_events` | insert (side event de boda) | `:2243` |
| `side_events` | update rsvp_deadline | `:644` |
| `side_events` | update type | `:2812` |
| `side_events` | update acceso (respaldo) | `:2374` |
| `side_events` | select body,name (antes de guardar) / name,body,url_image (traer remoto) | `:2403`, `:3354` |
| `side_events` | update credits (respaldo del Pop) | `:955-975`, `:2742-2785` |
| `side_events` | count de Pops propios | `:3477` |
| `side_events` | update name/url_image/body (respaldo de /guardar) | `guardarSideEvent.js:27` |
| `side_events` | update legacy_link_enabled | `Workspace/LinkPanel.jsx:55` |
| `side_events` | select con `body->form->>formId` | `Formularios/useFormularios.js:36` |
| `side_events` | select * | `Formularios/RespuestasTab.jsx:73` |
| `side_event_acceso` | select data / upsert | `SideEvents.jsx:2364`, `:2371` |
| `side_events_guests` | select * eq side_events_id | `:2485` |
| `side_events_guests` | select side_events_id,state (resumen) | `:2191` |
| `side_events_guests` | update state | `:2015` |
| `side_events_guests` | insert líderes / acompañantes, update has_companion | `:2691`, `:2720`, `:2732` |
| `guests` | select eq invitation_id | `:2506` |
| `invitations` | select credits,plan,side_events_included,name,label,phone_number,owners | `:2221` |
| `invitations` | update credits (side events de boda) | `:955-975`, `:2742-2785` vía `creditsTable` |
| `invitation_message_dispatches` | select (Pop) | `:1979` |
| `invitation_send_batches` | select (lote activo / polling) | `:2924`, `:2944` |
| `forms` | select / insert / update | `useFormularios.js:31,49,62` |
| `profiles` | select role,active | indirecto: `helpers/invitation/popEvents.js:39` |
| RPC `consume_side_event_credits` | — | `SideEvents.jsx:939` |
| RPC `get_latest_invitation_dispatches` | — | `SideEvents.jsx:1991` |
| Storage `user_images` | list + remove de imágenes viejas del link (`flash-<id>`) | `SideEvents.jsx:2337`, `:2349` |
| Storage `user_images` | subidas (vía helpers `uploadImagesSupabase`, `subirSticker`, `subirLogoPatrocinador`, `uploadSongAudio`) | `SideEvents.jsx:2321`, `:3760` |
| Storage `pop-material` | `uploadToSignedUrl` | `Acceso/materialApi.js:30` |
| Realtime canal `pop_presencia_<id>` | presence + broadcast `c` / `guardado` | `Presencia/usePresenciaPop.js:84-111` |
| Realtime canal `side_form_<id>` | broadcast `cambio` | `Formularios/useFormularios.js:90` |
| Realtime canal `side_chat_<id>` | broadcast `cambio` | `Workspace/useMensajesChat.js:30` |
| Realtime vía `useDashboardRealtime().subscribe` | `side_events_guests`, `invitation_message_dispatches` (`SideEvents.jsx:2997-3015`), `side_events` (`:3401`), `whatsapp_incoming_messages`, `whatsapp_freetext_dispatches` (`useBuzonPop.js` ~`:51-52`) | — |
| `supabase.auth.getSession()` | sesión | `SideEvents.jsx:3454`, `:3474` |

#### D.3 Servicios externos
- WhatsApp / Meta: el payload de la plantilla se arma en el front y lo manda el backend (`/api/whats*`) **[Confirmado en código]**.
- Google Maps Places: script `maps.googleapis.com/maps/api/js?key=…&libraries=places` (`AddressAutocomplete.jsx:17`) **[Confirmado en código]**.
- Spotify: `searchSpotifyTracks` (`CancionPop.jsx:6`) **[Confirmado en código]**.
- Stripe: indirecto por `handleCheckout` / `irAStripePlus` **[Confirmado en código]**.
- iframe a iattend.events: `SideEventHost` en `SideWorkspace.jsx:6` y `Movil/EditorMovil.jsx:8`. En `SideEvents.jsx:38` está importado sin uso **[Confirmado en código]**.
- html2canvas (`componerPortada.jsx:2`), QRCode de antd (`CompartirPop.jsx:3`), `xlsx` (`SideEvents.jsx:1`) **[Confirmado en código]**.

### 5.6 Área: Invitación, editor compartido, Save the Date y hosts

#### D.1 Endpoints del backend (`${import.meta.env.VITE_API_URL}`)

| Método + ruta | Archivo:línea | Para qué | Auth |
|---|---|---|---|
| PATCH `/api/invitation/update-data` | `BuildPage.jsx:756-760` | "Escribir" (admin): guarda `data` sin versión | `supabaseAuthHeaders()` (Bearer) |
| POST `/api/wallet/actualizar` | `BuildPage.jsx:771` | Refrescar pases Wallet tras publicar (`{ kind:'invitacion', eventoId }`) | **Ninguna** [Confirmado en código] |
| POST `/api/ai/pdf-info` | `Pdf/leerDatosPdf.js:25-29` | Lia extrae datos del PDF (`{ invitation_id, texto, paginas≤6 }`, timeout 90 s) | `supabaseAuthHeaders()` |
| POST `/api/ai/write` | `AiTextPanel.jsx:44-48`, `LiaRewrite.jsx:31-42` | Generar / reescribir textos | `liaHeaders()` (Bearer, `src/pages/Lia/liaApi.js:5-11`) |
| GET `/api/storage/package` | `UploadsPanel.jsx:127` | Paquetes de espacio (invitación y Pop) | Ninguna |
| POST `/api/storage/upgrade` | `UploadsPanel.jsx:147` | Comprar espacio de invitación con créditos | `liaHeaders()` |
| POST `/api/storage/pop-upgrade` | `UploadsPanel.jsx:146` | Comprar espacio de Pop | `liaHeaders()` |
| DELETE `/api/save-the-date/:id/reactions/:reactionId` | `SaveTheDatePage.jsx:261-264` | Borrar mensaje de un invitado | `liaHeaders()` |
| (helper usado por StD) POST `/api/storage/temp-sweep`, `/api/storage/adopt-temp`, `/api/auth/ensure-account`, `/api/invitation/create-free` | `src/helpers/services/saveTheDateDraft.js:76,94,132,184` | Demo del Save the Date | fuera de área, no revisado a fondo [Sin confirmar] |

Llamadas a **iattend-events** (no al backend) [Confirmado en código]:
| GET `${VITE_IATTEND_EVENTS_URL}/api/translation/languages` | `helpers/services/translationApi.js:16-19` | Idiomas DeepL | ninguna |
| POST `${VITE_IATTEND_EVENTS_URL}/api/translation/invitation` | `translationApi.js:21-35`, usada en `BuildPage.jsx:501,542` | Traducir invitación; 402 → `NO_CREDITS` | Bearer de Supabase |

#### D.2 Supabase

Tablas:
| Tabla | Operación | Archivo:línea |
|---|---|---|
| `invitations` | select `data, id, plan` | `BuildPage.jsx:838-842` |
| `invitations` | select `data` (copyFrom) | `BuildPage.jsx:915-919` |
| `invitations` | **update `data`** (persistGenerals, fuera del RPC) | `BuildPage.jsx:487-490` |
| `invitations` | select `url_image` | `LinkPanelInvitacion.jsx:50` |
| `invitations` | select `data` (¿PDF publicado en uso?) | `Pdf/pdfsSubidos.js:94` |
| `invitations` | select `data, event_date, plan, rsvp_deadline`; update `rsvp_deadline` | `SaveTheDatePage.jsx:320-324`, `:1247-1250` |
| `invitation_versions` | select `id` limit 1 (tour; solo con flag) | `BuildPage.jsx:664-668` |
| `invitation_translations` | select / **upsert** `onConflict invitation_id,lang` | `BuildPage.jsx:561-569`, `:586-590`, `:744-746` |
| `editor_categories`, `editor_assets` | select | `useEditorCatalog.js:38-39` |
| `save_the_dates` | select, **upsert** (crear), **update** `cover, event_date` | `SaveTheDatePage.jsx:334-338`, `:348-355`, `:552-555` |
| `save_the_date_reactions` | select | `SaveTheDatePage.jsx:244-249` |
| `guests` | select `*`; **update** `state/last_action/...` | `SaveTheDatePage.jsx:274-277`, `:1042-1047` |

RPCs: `publish_invitation(p_invitation_id, p_data)` (`BuildPage.jsx:763-766`); `get_latest_invitation_dispatches(p_invitation_id)` (`SaveTheDatePage.jsx:286-287`).

Storage (bucket `user_images`):
- PDF: `user_images/<invitationId>/pdf/<huella SHA-256>/` con tramos `v2-<marca>-…webp` + `-hd`, `original.pdf`, ficha `pdf-v2.json` (o `pdf.json` de la conversión 1). Upload `upsert: false`, `cacheControl 31536000` (`convertirPdf.js:155-160`, `:179`, `:266-305`); list/download/remove (`pdfsSubidos.js:21-104`); cupo `ensureQuota` (`convertirPdf.js:36`).
- Subidos: list/getPublicUrl/remove (`UploadsPanel.jsx:44-48`, `:212`).

Realtime: no abre canales propios. `SaveTheDatePage` usa `useDashboardRealtime().subscribe` para `save_the_date_reactions`, `guests`, `invitation_message_dispatches` (`SaveTheDatePage.jsx:239`, `:295-317`), `optional: demo`.

#### D.3 Protocolo postMessage con iattend-events

Hosts:
| Host | URL del iframe | Payload de `HOST_PROPS` | Filtro de mensajes |
|---|---|---|---|
| `ReactHost` (invitación) | `${EVENTS_URL}/host/` (`ReactHost.jsx:106-108`) | `{ invitationConfig, textureOverride, fontOverride, lang, editMode, selectedSection, textBar, editMovil, vistaConfirmada, plan, dibujo, completa, muestrario, sentAt, reason }` (`:126-147`) | **solo `ev.origin`** (`:163`) |
| `SideEventHost` | `/side-event-host` (`SideEventHost.jsx:36`) | `{ sideEventCondif (typo contractual), sentAt, reason }` (`:63-74`) | origin + `ev.source === iframe` (`:84-90`) |
| `SaveTheDateHost` | `/save-the-date-host` (`SaveTheDateHost.jsx:27`) | `{ saveTheDateConfig, sentAt, reason }` (`:46-55`) | **solo `ev.origin`** (`:62`) |

`ALLOWED_ORIGINS` (los tres): `https://www.iattend.events`, `https://iattend.events`, `http://localhost:3000`, origin de `VITE_IATTEND_EVENTS_URL` (`ReactHost.jsx:10-15`).

Vite → pieza (ReactHost) [Confirmado en código]: `HOST_PROPS`, `HOST_SCROLL_TO {section}` (`:152-160`), `HOST_LAYER_HOVER` / `HOST_LAYER_DROP` / `HOST_LAYER_ADD` (arrastre de paneles, `:237-265`), `HOST_DIBUJO_TRAZO {pts, pincel}` (`:267-275`), `HOST_LAYER_SELECT` (`:278`), `HOST_DESELECT` (`:292-295`).

Pieza → vite (ReactHost) [Confirmado en código, `:162-228`]: `REMOTE_READY`, `REMOTE_REQUEST_LATEST`, `REMOTE_SCROLL_SECTION {section}`, `REMOTE_SELECT_SECTION {section, field?}` (incl. `"pdf"` y `"estilo-pdf"`, `EditorWorkspace.jsx:242-253`), `REMOTE_ESTILO_SLOT {seccion, slot}`, `REMOTE_POINTER_DOWN`, `REMOTE_CLEAR_FIELD`, `REMOTE_FIELD_TOOL {field, rect, section}`, `REMOTE_TEXT_FOCUS {rect, fontSize}`, `REMOTE_TEXT_FIELD {path, kind}`, `REMOTE_LAYER_SELECT {section,id}`, `REMOTE_ELEMENT_KEY {action}`, `REMOTE_PASTE_IMAGE {file}`, `REMOTE_HEIGHT {height}`, `REMOTE_DIBUJO {cambios, tipo, id, section}`, `REMOTE_FIELD_CHANGE {path, value}`.
Varios se reemiten como CustomEvents de `window`: `iattend-text-focus`, `iattend-text-field`, `iattend-layer-selection`, `iattend-element-key`, `iattend-layer-paste`; y vite→host: `iattend-layer-hover/drop/add`, `iattend-host-dibujo`, `iattend-host-layer-select`, `iattend-abrir-dibujo` (`EditorWorkspace.jsx:312-321`).
SaveTheDateHost solo escucha `REMOTE_READY`, `REMOTE_REQUEST_LATEST`, `REMOTE_HEIGHT` (`SaveTheDateHost.jsx:63-71`).

#### D.4 Formato de `invitations.data` que escribe el editor

[Confirmado en código salvo indicación]
- Al cargar se agrega espejo `dev` = `prod` en `cover.image`, `quote.image`, `dresscode`, `gallery` (`BuildPage.jsx:859-888`); al guardar `withProdShape` pone `prod = dev` y `dev: null` (`:51-63`).
- Módulos: `generals` (`colors`, `fonts`, `texture`, `separator`, `positions`, `event`, `eventName`, `languages`, `disabledLanguages`), `cover` (`title.text.value`, `date`, `image`, `song`), `greeting`, `people` (Personas; el editor la llama `family`, `EditCanvas.jsx:79-80`), `quote`, `itinerary.object[]` (con `principal`), `dresscode` (`colors`, `description`), `gifts`, `destinations`, `notices`, `gallery`; cada módulo con `active`, `inverted`, `dynamic_background`, `dynamic_separator` (`components/BuildMenu/BuildMenu.jsx:14-18`, `EditorWorkspace.jsx:396-432`).
- `decorations.<sección>[]` elementos sueltos (`EditorWorkspace.jsx:118-160`), `decorations.pdf` (botones/zonas, `useSubirPdf.jsx:20-28`).
- `text_styles[path]` (`textStyle.js:33-57`), `linkImage`, `wallet { enabled, title, image, momentos[], zona }`.
- PDF: `formato` (`'pdf'` / `'iattend'`), `pdf { pages[{url,w,h,pagina,hd}], paginas, source, fileName, uploadedAt, carpeta, links? }` (`pdfInvitacion.js:5-12`), `pdfInfo { familia, regalos, hospedaje, avisos, frase }` (`reglasInfoEventoPdf.js:8-14`), `estiloPdf` (`estiloPdf.js:11`).

#### D.5 Servicios externos
- iattend.events (iframes y API de traducción) — arriba.
- Spotify: búsqueda de canciones con client credentials **desde el navegador** (`src/helpers/services/spotify.js:11-30`), usada por `SongBar.jsx`, `BuildGenerals.jsx`, `SaveTheDatePage.jsx:17`.
- pdf.js (`pdfjs-dist`, import dinámico + worker `?url`, `convertirPdf.js:50-62`) — bundle propio, sin CDN.
- Google Maps / Nominatim solo en archivos muertos (`StaticMap.jsx:8,32`, `MapComponent.jsx:12`).
- `vector.js:123` hace `fetch` de SVGs del catálogo y los sanea (`PELIGROSOS`, `:73`).

---

### 5.7 Área: Invitados, mesas, WhatsApp, ventas, prospectos, header

#### D1. Endpoints del backend (`${VITE_API_URL}`)
| Método | Ruta | Archivo:línea | Para qué | Auth |
|---|---|---|---|---|
| POST | `/api/whats` | `GuestsPage.jsx:982-986` | Envío individual de invitación (plantilla `invitation_retry`) | `supabaseAuthHeaders()` |
| POST | `/api/whats/reminders` | `GuestsPage.jsx:1183-1187` | Recordatorio individual (plantilla `reminder`) | `supabaseAuthHeaders()` |
| POST | `/api/whats/bulk` | `GuestsPage.jsx:1600-1604` | Lote de invitaciones (apagado por flag) | `supabaseAuthHeaders()` |
| POST | `/api/whats/reminders/bulk` | `GuestsPage.jsx:1647-1651` | Lote de recordatorios del banco | `supabaseAuthHeaders()` |
| POST | `/api/whats/freetext` | `OpenChat.jsx:115-119` | Responder en el buzón | `supabaseAuthHeaders()` |
| GET | `/api/whats/media/:media_id` | `OpenChat.jsx:16-17` | Descargar media entrante (img/href) | ninguna (URL directa) |
| POST | `/api/guests/import/eventos` | `GuestsPage.jsx:143`, `GuestsImportPage.jsx:31` | Otros eventos del organizador | `supabaseAuthHeaders()` |
| POST | `/api/guests/import/existentes` | `ImportarInvitados.jsx:95` | Invitados ya presentes (duplicados) | idem |
| POST | `/api/guests/import/map` | `ImportarInvitados.jsx:200` | IA mapea columnas | idem |
| POST | `/api/guests/import/desde-evento` | `ImportarInvitados.jsx:140` | Traer invitados de otro evento | idem |
| POST | `/api/guests/import/confirm` | `ImportarInvitados.jsx:460` | Guardar importación | idem |
| POST | `/api/support/tickets` | `RemindersPanel.jsx:340`, `SupportTicketModal.jsx:102` | Solicitar recordatorio / ticket de soporte | `supabaseAuthHeaders()` / Bearer opcional |
| PATCH | `/api/invitations/:id/acceso` | `Header.jsx:334-338` | Público/privado | `supabaseAuthHeaders()` |
| PATCH | `/api/invitation/update-fields` | `Header.jsx:404` | Guardar info pendiente (name/label/phone/owners) | `supabaseAuthHeaders()` |
| POST | `/api/vendedores/login` | `salesApi.js:37-38` | Login de vendedor | pública |
| GET | `/api/vendedores/me/resumen`, `/me/ventas` | `salesApi.js:40-44` | Panel del vendedor | `vendor-token` |
| GET | `/api/ventas/check-url` | `salesApi.js:46-47` | Slug libre | ninguna |
| GET | `/api/ventas/check-cliente`, `/api/ventas/clientes` | `salesApi.js:49-53` | Cliente existente / autocomplete | `vendor-token` |
| POST | `/api/ventas` | `salesApi.js:55-56` | Crear venta (normal o `enviar_despues`) | `vendor-token` |
| POST | `/api/ventas/:id/enviar` | `salesApi.js:59-60` | Completar venta por enviar | `vendor-token` |
| POST/GET | `/api/pagos` | `salesApi.js:62-66` | Registrar / listar abonos | `vendor-token` |
| POST | `/api/pagos/:id/comprobante` | `salesApi.js:68-74` | Subir comprobante | `vendor-token` |
| GET | `/api/configuracion-pagos` | `salesApi.js:76-77` | CLABE y links de Stripe | `vendor-token` |
| GET/PATCH/POST | `/api/prospectos…` (6 rutas, ver C11) | `prospectosApi.js:12-41` | Tablero de prospectos | `Authorization: Bearer` |
| GET | `/api/admin/vendedores` | `pages/Admin/salesAdminApi.js:29` (desde `ProspectosPage.jsx:32`) | Vendedores para asignar | Bearer |

`/api/whats/conversaciones/leidos` aparece solo en un comentario (`WhatsappMessages.jsx:10-11`); la llamada vive en SideEvents (fuera de esta área).

#### D2. Supabase — tablas
| Tabla | Operación | Dónde |
|---|---|---|
| `guests` | select | `GuestsPage.jsx:668,702`, `TablesPage.jsx:635,1252`, `MesasWidget.jsx:47`, `PassesPill.jsx:35`, `Header.jsx:436` |
| `guests` | update (state/envío) | `GuestsPage.jsx:840,856` |
| `guests` | update (table/seat) | `asientos.js:56,69`, `TablesPage.jsx:1266` |
| `guests` / `side_events_guests` | insert/update/delete | `GuestsCRUD.jsx:233,278,326,374,415,429,436,479` |
| `invitations` | select | `GuestsPage.jsx:687,719,1011,1545`, `Header.jsx:297,356,919`, `MobileActionsFab.jsx:33`, `PassesPill.jsx:34`, `Onboarding.jsx:94`, `SupportTicketModal.jsx:38`, `ImportarInvitados.jsx:93,465`, `GuestsCRUD.jsx:151,169`, `NewInvitationDrawer.jsx:100` |
| `invitations` | update `type` | `GuestsPage.jsx:578` |
| `invitations` | update `tickets` | `GuestsPage.jsx:624` (detrás de flag), `PassesPill.jsx:57`, `Onboarding.jsx:132` |
| `invitations` | update `credits` | `GuestsPage.jsx:1039,1557` |
| `invitations` | update `rsvp_deadline` | `GuestsPage.jsx:1073` |
| `invitations` | update `tags` | `ImportarInvitados.jsx:466`, `GuestsCRUD.jsx:183` |
| `tables` | select/insert/update/delete | `TablesPage.jsx:380,427,505,519,617,912,960,1278`, `Onboarding.jsx:198`, `TablesList.jsx:139,162`, `DynamicTable.jsx:178`, `useTableHistory.js:55`, `MesasWidget.jsx:43`, `GuestsPage.jsx:747` |
| `layout_elements` | select/insert/update/delete | `TablesPage.jsx:555,575,597,604` |
| `invitation_send_batches` | select (polling) | `GuestsPage.jsx:1348,1369` |
| `invitation_send_batch_items` | select `error_detail` | `Reminders/sendFailures.js:29` |
| `reminder_templates` | select | `RemindersPanel.jsx:114` |
| `invitation_reminder_dispatches` | select | `RemindersPanel.jsx:133` |
| `whatsapp_incoming_messages` | update `read` | `WhatsappMessages.jsx:33` |
| `profiles` | select `full_name, user_email` | `SupportTicketModal.jsx:46` |

RPCs: `get_latest_invitation_dispatches` (`GuestsPage.jsx:1260`), `get_conversations_by_invitation` (`Header.jsx:429`), `get_total_invitations_by_user`, `get_confirmed_guests_count_by_user` (`Header.jsx:75-76`). `is_admin` solo comentado (`NewInvitationDrawer.jsx:50`).

Storage: bucket `user_images` (getPublicUrl + upload `upsert:false` de los JPG del encabezado) (`primerCuadro.js:76,80`).

Realtime: no hay canales propios en el área; todo pasa por `useDashboardRealtime().subscribe` (canal `dashboard_rt_<id>`, `postgres_changes` sin filtro de fila, `src/context/DashboardRealtimeContext.jsx:95-106`). Tablas escuchadas desde el área: `guests`, `invitation_message_dispatches` (`GuestsPage.jsx:1280-1293`), `whatsapp_incoming_messages`, `whatsapp_freetext_dispatches`, `guests` (`Header.jsx:562-564`), `invitations` (`MobileActionsFab.jsx:43`, `PassesPill.jsx:47`).

#### D3. Servicios externos
- WhatsApp Cloud API (Meta): solo vía backend; el front arma el payload Graph (`messaging_product`, `template`) en `GuestsPage.jsx:924-976,1131-1180,1505-1530`. Códigos de error de Meta en `sendFailures.js:13-14`.
- Stripe: solo links de `configuracion_pagos` (vendedores) y `handleCheckoutInvitation` (NewInvitationDrawer); nada directo.
- iattend.events: links de invitado `https://www.iattend.events/<label>/<name>?password=` (`GuestsPage.jsx:1784`), botón de plantillas (`reminderVariables.js:100`), iframe de WhenToSend (`WhenToSend.jsx:16-18`), `baseProd` en Header (`Header.jsx:28`).
- iattend.site: link al lector `https://www.iattend.site/scanner?id=` (`GuestsPage.jsx:2902-2916`).
- SheetJS (paquete desde `cdn.sheetjs.com`, `package.json:44`); `exceljs` + `file-saver` (`exportarInvitados.js:11,150`).
- wa.me (`OpenChat.jsx:194`), Instagram/mailto (footer).

---

### 5.8 Área: Admin (/admin, labs, guards)

#### D.1 Endpoints del backend (`${import.meta.env.VITE_API_URL}`)

Auth: casi todos los `*AdminApi.js` definen su propio `authHeaders()` = `Authorization: Bearer <supabase access_token>` (p. ej. `catalogoAdminApi.js:6-10`); `reminderTemplatesAdminApi.js:2` y `EventosSection.jsx:9,218,237` usan `supabaseAuthHeaders()` de `src/lib/authHeaders` [Confirmado en código]. Todos con Bearer salvo los marcados.

| Método | Ruta | Archivo:línea | Quién lo usa / para qué |
|---|---|---|---|
| GET | `/api/admin/invitaciones` (params limit/offset/tipo) | `catalogoAdminApi.js:12-15` | Laboratorio › Catálogo |
| GET | `/api/admin/invitaciones/:id/data` | `catalogoAdminApi.js:17-20` | Catálogo (preview) |
| PATCH | `/api/admin/invitaciones/:id/planner` `{planner_id}` | `catalogoAdminApi.js:23-30` | Eventos: asignar/quitar planner |
| PATCH | `/api/admin/invitaciones/:id` (columnas cambiadas + `perfil.full_name`) | `catalogoAdminApi.js:34-37` | `EditarInvitacion.jsx:162` |
| POST | `/api/admin/pops/:id/creditos` `{delta}` | `catalogoAdminApi.js:40-43` | Eventos: recarga de créditos de Pop (`EventosSection.jsx:156`) |
| PATCH | `/api/invitation/update-credits` `{id, credits}` (ruta no-admin; comentario: "el backend la deja pasar solo a admins") | `catalogoAdminApi.js:46-53` | Eventos: recarga de créditos (`EventosSection.jsx:159`) |
| GET | `/api/admin/lia/datos?tablas=…` | `catalogoAdminApi.js:58-65` | AnaliticaLia (`:71`), AnaliticaPromedio (`:140`) |
| GET | `/api/admin/storage` | `catalogoAdminApi.js:68-72` | AnaliticaStorage (`:64`) |
| GET | `/api/admin/editor-catalog` | `editorCatalogAdminApi.js:16` | EditorCatalogLab |
| POST/PATCH/DELETE | `/api/admin/editor-catalog/categories[/:id]`, `POST …/categories/reorder` | `editorCatalogAdminApi.js:18-21` | EditorCatalogLab |
| POST (multipart)/PATCH/DELETE | `/api/admin/editor-catalog/assets[/:id]`, `POST …/assets/reorder` | `editorCatalogAdminApi.js:24-37` | EditorCatalogLab |
| GET | `/api/admin/editor-catalog/assets/:id/usage` | `editorCatalogAdminApi.js:36` | **sin uso** (ver G) |
| GET / PATCH | `/api/admin/settings`, `/api/admin/settings/:key` | `editorCatalogAdminApi.js:40-41` | EditorCatalogLab (app_settings) |
| GET / POST / PATCH | `/api/admin/fonts`, `/api/admin/fonts/:id` | `fontsAdminApi.js:12-25` | LaboratorioSection, FontLabPage |
| GET | `/api/admin/fonts/google-search` | `fontsAdminApi.js:27-35` | FontLabPage (`browseGoogleFonts`); `searchGoogleFonts` sin uso |
| GET / PUT | `/api/admin/gastos-fijos` (anio, mes) | `gastosFijosApi.js:50-58` | MetaDelMes, HoySection |
| GET/POST/PATCH/DELETE | `/api/admin/gift-brands[/:id]` | `giftBrandsAdminApi.js:12-30` | GiftBrandLabPage, LaboratorioSection |
| GET/POST/PATCH/DELETE + POST reorder | `/api/admin/onboarding-slides[/:id]`, `/reorder` | `onboardingAdminApi.js:12-35` | OnboardingSection |
| GET / PATCH | `/api/admin/plans`, `/api/admin/plans/:id` | `plansAdminApi.js:12-20` | PlanesSection |
| GET | `/api/payment/prices` (sin auth) | `src/components/Payment/functions.js:4-9` (importado en `PlanesSection.jsx:5`) | Planes: precios de Stripe |
| GET/POST/PATCH/DELETE + POST reorder | `/api/admin/reminder-templates[/:id]`, `/reorder` | `reminderTemplatesAdminApi.js:8-21` | RecordatoriosSection |
| GET / PATCH / POST | `/api/admin/ventas`, `/api/admin/ventas/:venta_id` | `salesAdminApi.js:12-20,47-50` | IngresosSection, HoySection, AnaliticaPromedio, (SalesAdminPage muerto) |
| GET | `/api/admin/pagos` | `salesAdminApi.js:22-25` | **sin uso** |
| GET / POST / PATCH | `/api/admin/vendedores[/:id]` | `salesAdminApi.js:27-40` | VendedoresSection, IngresosSection; `fetchAdminVendedores` también en `src/modules/Prospectos/ProspectosPage.jsx:6,32` |
| GET | `/api/admin/invitaciones-disponibles?q=` | `salesAdminApi.js:42-45` | IngresosSection (venta manual) |
| POST | `/api/pagos` | `salesAdminApi.js:52-55` | registrar abono |
| POST (multipart `archivo`) | `/api/pagos/:pago_id/comprobante` | `salesAdminApi.js:57-62` | comprobante |
| GET | `/api/admin/stripe/resumen` (solo dueño según comentario) | `stripeAdminApi.js:12-16` | StripeSection, HoySection (solo si `puedeAbrirVentas`) |
| GET / PATCH | `/api/admin/support-tickets[/:id]` | `supportTicketsAdminApi.js:12-20` | AdminLayout (`:272`), NotificacionesSection (`:43`) |
| PATCH | `/api/admin/usuarios/:userId` (full_name, role) | `usuariosAdminApi.js:13-16` | UsuariosSection (`:98`) |
| GET | `/api/admin/usuarios/proveedores` | `usuariosAdminApi.js:19-22` | UsuariosSection, AnaliticaPromedio |
| GET | `/api/admin/planners/beneficios` | `usuariosAdminApi.js:26-29` | UsuariosSection, VendedoresSection |
| PUT | `/api/admin/planners/:userId/beneficios` | `usuariosAdminApi.js:31-34` | UsuariosSection (`:102`), VendedoresSection (`:111`) |
| POST | `/api/admin/planners` | `usuariosAdminApi.js:38-41` | NuevoPlanner (`:52`) |
| POST | `/api/admin/usuarios/:userId/pops-prueba` `{activar, dias}` | `usuariosAdminApi.js:46-49` | UsuariosSection (`:420`) |
| PATCH | `/api/invitation/add-owner` `{id, name}` | `sections/EventosSection.jsx:215-219` | agregar nombre a `owners` |
| PATCH | `/api/invitation/remove-owner` `{id, index}` | `sections/EventosSection.jsx:234-238` | quitar de `owners` |
| POST | `/api/auth/create-user` (Bearer) | `src/components/Auth/CreateUser.jsx:52-65` (montado en `AdminLayout.jsx:500`) | Nuevo usuario / Nueva cuenta |
| POST | `/api/whats/freetext`; GET `/api/whats/media/:id` | `src/modules/GuestManagement/WhatsappMessages/OpenChat/OpenChat.jsx:17,116` (montado en `BuzonDrawer.jsx:178`) | contestar en Buzón |
| — | `NewInvitationDrawer` (`src/components/Create/`) | `AdminLayout.jsx:13,809` | "Agregar evento"; endpoints fuera del área [Sin confirmar] |

#### D.2 Supabase (cliente `src/lib/supabase.js`; con sesión corre como `authenticated`, sujeto a RLS)

**Lecturas directas**

| Tabla / RPC | Operación | Archivo:línea | Uso |
|---|---|---|---|
| `profiles` | `select *` (todos) | `AdminLayout.jsx:251` | base de Usuarios, filtro de pruebas, pickers |
| `invitations` | `select *` (todas, con `data` completo) | `AdminLayout.jsx:261` | base de Eventos/Analítica/Hoy |
| RPC `get_conversations_v2` | rpc | `AdminLayout.jsx:285` | Buzón |
| `invitation_message_dispatches` | select `id, side_event_id` `.in(id)` | `BuzonDrawer.jsx:103-106` | nombrar conversaciones de side/Pop |
| `side_events` | select `id, name, invitation_id` `.in(id)` | `BuzonDrawer.jsx:111-114` | idem |
| `save_the_dates` | select `id, invitation_id, created_at` | `sections/HoyActividad.jsx:143-146` | Hoy |
| `side_events` | select Pops (`invitation_id is null`) | `sections/HoyActividad.jsx:168-172` | Hoy |
| `guests`,`tables`,`side_events`,`save_the_dates`,`event_photos` | `count exact, head:true` por invitación | `sections/EventosSection.jsx:41-47,330-336` | radiografía de un evento |
| `side_events` (`id,name,user_id,user_email,planner_id,invitation_id,credits,created_at,public_code,body->hour,body->dates`) | `traerTodo` | `sections/useSideEventsAdmin.js:53-66` | Eventos (con respaldo sin `public_code`, 42703) |
| `side_events_guests` (`id,side_events_id`) | `traerTodoEnParalelo` (+ HEAD count) | `sections/useSideEventsAdmin.js:76` | conteo por side event |
| `pops_suscripciones` | select `user_id, plan, status, current_period_end, stripe_subscription_id` | `sections/UsuariosSection.jsx:254-259` | plan de Pops de clientes |
| `side_events` (`id,user_id,invitation_id`) | `traerTodo` | `sections/UsuariosSection.jsx:260` | Wedding vs Pops |
| `colaboradores_interesados` | `select *` | `sections/InteresadosSection.jsx:32-35` | Solicitudes |
| `event_feedback` (+ embed `invitations(label,name)`) | select `status='submitted'` | `feedbackAdminApi.js:4-8` | Reviews |
| `textures` | `select *` | `sections/LaboratorioSection.jsx:119-127`; `TextureLabPage.jsx:87,164` | Lab |
| `invitations` (`data, id` de `LAB_INVITATION_ID`) | select | `TextureLabPage.jsx:52`, `FontLabPage.jsx:47` | preview de labs |
| `fonts` (`family`, `active=true`) | select | `FontLabPage.jsx:77` | marcar instaladas |

**Analítica** (todas vía `traerTodo`, `analiticaDatos.js:16-33`; tabla completa paginada) [Confirmado en código]:

| Etapa | Tablas | Archivo:línea |
|---|---|---|
| envios (Resumen) | `guests`, `invitation_message_dispatches`, `invitation_reminder_dispatches`, `side_events`, `side_events_guests` | `AnaliticaResumen.jsx:131-135` |
| eventos (Invitaciones) | `invitation_message_dispatches`, `invitation_reminder_dispatches` | `AnaliticaInvitaciones.jsx:125-126` |
| historial (Envíos) | `invitation_message_dispatches`, `invitation_reminder_dispatches`, `guests`, `side_events`, `side_events_guests` | `AnaliticaEnvios.jsx:270-278` |
| respuestas | `guests` (incl. `name,state,last_action_by,reminder_count`), `invitation_message_dispatches` | `AnaliticaRespuestas.jsx:73-74` |
| modulos | `tables`, `guests`, `side_events` | `AnaliticaModulos.jsx:65-67` |
| nuevas | `save_the_dates`, `event_photos` (orden `uploaded_at`) | `AnaliticaFuncionesNuevas.jsx:66-67` |
| lia | backend `/api/admin/lia/datos` (`ai_conversations`, `ai_agent_logs`) | `AnaliticaLia.jsx:8,71` |
| promedio (Perfil) | `guests`, `invitation_message_dispatches`, `tables`, `side_events` + backend Lia, ventas y proveedores | `AnaliticaPromedio.jsx:136-142` |
| storage | backend `/api/admin/storage` (comentario: `public.admin_storage_stats`) | `AnaliticaStorage.jsx:5-6,64` |

**Escrituras directas desde el navegador** [Confirmado en código]:

| Tabla / bucket | Operación | Archivo:línea |
|---|---|---|
| `side_events` | INSERT (side event vacío para una invitación; `date: new Date().toISOString()`) | `sections/EventosSection.jsx:247-283` |
| `colaboradores_interesados` | UPDATE `contactado` / `acepto` / `fecha_contacto` | `sections/InteresadosSection.jsx:56-59` |
| `textures` | INSERT / UPDATE (`name, opacity, blend`) | `TextureLabPage.jsx:164-176,204-206` |
| Storage `assets` | upload `Textures/…` (`uploadTextureImage`), remove | `src/helpers/services/uploadImage.jsx:69-84`; `TextureLabPage.jsx:109,130,190` |
| Storage `assets` | upload `GiftBrands/…` (`uploadGiftBrandLogo`) | `uploadImage.jsx:~435-439`; `GiftBrandLabPage.jsx:137` |
| Storage `assets` | upload `Onboarding/…` (`uploadOnboardingPhoto`) | `uploadImage.jsx:~465-478`; `OnboardingSection.jsx:11` |

**Realtime** [Confirmado en código]: canal `upload_dynamic_admin`, `postgres_changes` `*` en `whatsapp_freetext_dispatches` y `whatsapp_incoming_messages` → recarga `get_conversations_v2` y `message.info('Nuevo mensaje')` (`AdminLayout.jsx:309-338`). No usa `DashboardRealtimeContext` (correcto: está fuera de `/dashboard/*`).

#### D.3 Servicios externos

| Servicio | Uso | Archivo:línea |
|---|---|---|
| open.er-api.com | tipo de cambio USD→MXN, sin llave; respaldo 17.12 (2026-09-15) | `tipoDeCambio.js:16-21,29` |
| Google Fonts CSS | preview de fonts | `LaboratorioSection.jsx:46`, `FontLabPage.jsx:118` |
| Stripe Dashboard | links "abrir en Stripe" | `StripeSection.jsx:16` |
| WhatsApp (wa.me) | links a teléfono del dueño / interesado | `EventosSection.jsx:507`, `InteresadosSection.jsx:119` |
| iattend.events | link público de invitación `/${label}/${name}` (ruta legada redirigida por vercel), STD `/save-the-date/` | `EventosSection.jsx:409`, `CatalogoInvitaciones.jsx:41`, `OnboardingSection.jsx:32` |
| `urlSide()` (código público de side/Pop) | link público de side events | `EventosSecundarios.jsx:1,77` |
| www.iattend.site (hardcode, no `window.location.origin`) | abrir dashboard/editor de un evento | `EventosSection.jsx:399,416`, `EventosSecundarios.jsx:81,91`, `AnaliticaStorage.jsx:80-81`, `NotificacionesSection.jsx:26` |
| Supabase Storage URL fija (`jblcqcxckefmydvtrxbi`) | imagen por defecto de slide | `OnboardingSection.jsx:554` |
| Embeds de prueba (Spotify, YouTube, Maps, Instagram) | banco de iframes | `TestsDeIframe.jsx:41-44` |
| Landing `https://iattend.site` + rutas `/about/*` | editor de descripciones de planes | `DescriptionEditor.jsx:18-25` |

---

## 6. Variables de entorno

Lista completa a partir de `grep import.meta.env` en `src/`, `scripts/` y `vite.config.js` (nunca se citan valores). Los archivos `.env` y `.env.local` existen localmente con estas mismas llaves. No hay `.env.example`. [Confirmado en código]

| Variable | Usos | Para qué | Dónde |
|---|---|---|---|
| `VITE_API_URL` | 80 | Base del backend (`iattend--backend`); se le concatena `/api/...` | por todo `src/` |
| `VITE_SUPABASE_URL` | 2 | URL del proyecto de Supabase | `src/lib/supabase.js:7`, + 1 |
| `VITE_SUPABASE_ANON_KEY` | 1 | Anon key del cliente Supabase | `src/lib/supabase.js:8` |
| `VITE_IATTEND_EVENTS_URL` | 6 | Origen de iattend-events para iframes, links de respuestas y API de traducción; respaldo `https://www.iattend.events` | `src/components/Host/ReactHost.jsx:7`, `SideEventHost.jsx:4`, `SaveTheDateHost.jsx:4`, `src/components/WhenToSend/WhenToSend.jsx:16`, `src/modules/SideEvents/Formularios/RespuestasTab.jsx:70`, `src/helpers/services/translationApi.js:4` |
| `VITE_SPOTIFY_CLIENT_ID` | 1 | Búsqueda de canciones | `src/helpers/services/spotify.js:11` |
| `VITE_SPOTIFY_CLIENT_SECRET` | 1 | **Secreto usado en el navegador** para pedir el token de Spotify: queda en el bundle | `src/helpers/services/spotify.js:12` |
| `import.meta.env.DEV` | 4 | Ruta `/login-pops-preview` y ayudas de desarrollo | `src/router/AppRouter.jsx:93` y otros |

Llaves fijas en el código (no son variables de entorno, pero deberían serlo o vivir en el backend): Google Maps en 3 archivos (ver 5.1) y OpenWeatherMap en `src/services/apiWeather.js:7`. [Confirmado en código]

## 7. Design system

Vista consolidada del recorrido transversal (tokens, paleta, tipografías, radios, sombras, breakpoints, librerías, componentes reutilizables y desfase con la skill `.claude/skills/iattend-design-system/`). [Confirmado en código salvo nota]

### 7.1 Sistemas de tokens que conviven (12+ prefijos)

| Prefijo | Definido en | # tokens def. | # usos `var()` | Alcance |
|---|---|---|---|---|
| `--brand-*`, `--light-purple-*`, `--mid-blue-*`, `--dark-blue-*`, `--light-green-*`, `--success/danger/warning/info-*`, `--text-color*`, `--gray-*`, `--sc-*`, `--ft-*`, `--borders`, `--font-family` | `src/styles/index.css:99-595` | ~335 (escalas 50-900 + alfas -80/-60/-40/-20) | brand 311, text 289, ft 169, light 167, borders 134, gray 89, sc 78, dark 49, mid 19 | Global legacy "producto" |
| `--pops-*` | `src/styles/index.css:104-147` | 38 | 235 | Sección Pops |
| `--biz-*` | `src/styles/index.css:149-157` | 9 | 106 | Pops estilo Business / Collage azul |
| `--craft-*` | `src/styles/index.css:159-182` | 24 (incl. texturas/gradientes) | 125 | Pops estilo Craft |
| `--ac-*` | `src/pages/Admin/admin-tokens.css:28-117` | 56 | **1 350** | Panel /admin |
| `--ed-*` | `src/modules/SideEvents/popsEditorTema.css:14-228` | 62 | 501 | Editor de Pops por estilo |
| `--gx-*` | `src/modules/GuestManagement/guests-redesign.css:16-27` (+ remapeo en popsEditorTema.css:229) | 12 | 120 | Gestión de invitados |
| `--pi-*` | `src/pages/Board/PopsInicio.module.css` | 76 | 92 | Inicio de Pops (por `data-tema`) |
| `--pd-*` | `src/components/PlannerDashboard/PlannerDashboard.module.css` | 25 | 89 | Dashboard planner |
| `--pa-*`, `--pm-*`, `--dash-*`, `--fn-*`, `--pt-*`, `--s-*`, `--lia-*`, `--pp-*` | PopsApp, TablePanel, dashboard.css, Funciones, PatrocinadoresPanel, SalesUi, Lia/Importar, PlanPricing | 4-19 c/u | 17-67 c/u | Locales a una pantalla |
| `--bloque-*`, `--boton-*`, `--etiqueta-*`, `--hoja-*` | generados en JS por `variablesDeEstilo` (`modules/SideEvents/estilosBloque.js`) | dinámicos | 66+ | Estilo de bloques de un Pop |

**[Confirmado en código]** No hay un único sistema: cada rediseño trajo su propio prefijo y sus propios valores (p. ej. el navy del admin `--ac-ink: #1C3249` vs el navy de Pops+ `--biz-navy: #0B1F3A` vs `--mid-blue-500: #16323d`).

### 7.2 Paleta real (conteo de hex en `src/**/*.{css,jsx,js}`)

**1 679 hex distintos de 6 dígitos** **[Confirmado en código]**. Top (case-insensitive):

| Hex | Usos | Archivos | Comentario |
|---|---|---|---|
| `#fff` / `#ffffff` | 727 / 702 | — | |
| `#fdfdfd` | 365 | **1** (`src/components/Helpers/Underline.jsx`) | SVG embebido; ruido |
| `#0b1f3a` | 283 | 41 | navy Business/Pops+ (`--biz-navy`), ya es el navy más usado |
| `#29262d` | 245 | — | `--text-color` |
| `#1c3249` | 148 | 45 | navy de marca (manual) / `--ac-ink` |
| `#787878` | 141 | — | `--gray-color` |
| `#cdf22b` | 138 | 38 | lima Business (`--biz-lima`) |
| `#16323d` | 131 | 46 | `--mid-blue-500` (navy "producto") |
| `#f5f3f2` | 106 | 46 | `--sc-color` / `--pops-superficie` |
| `#ebebeb` | 96 | — | `--borders` |
| `#6d3cfa` | 84 | 32 | `--purple-color` |
| `#0c171b` | 82 | 24 | `--dark-blue-500` |
| `#eeeadf` | 76 | 31 | crema de marca |
| `#111111`/`#111` | 64/23 | — | `--pops-tinta` |
| `#d1bedd` | 53 | 29 | lila de marca |
| `#aac187` | 51 | — | `--light-green-500` (¡es el hover del botón primario antd!) |
| `#d2bfdd` | 37 | 17 | lila "producto" (`--light-purple-500`) |

**Tonos casi iguales para lo mismo [Confirmado en código]:**
- **Navys / azul oscuro (≥7):** `#1c3249` (148), `#16323d` (131), `#0b1f3a` (283), `#0c171b` (82), `#1d3246` (35, solo `pages/Dashboard/Upsell/Upsell.module.css`), `#1c2a44` (`--pops-navy`, 3 archivos), `#1d3246`; + `--ac-ink-hover #2A4763`, `--ac-rail-*` (5 variantes).
- **Lilas (4):** `#d1bedd` (53), `#d2bfdd` (37), `#b5a5cc` (antd `colorPrimary` global, `src/context/AntdProvider.jsx:44` + `BuildItinerary.jsx`), `--ac-lilac-2 #B09BC2`.
- **Morados de acento (4):** `#6d3cfa` (84, `--purple-color`), `#5a2ee0` (28) ≈ `--gx-accent #5B2EE0` (guests-redesign.css:20), `#6E3DFA` (antd Notification `colorInfo`/`colorSuccess`, AntdProvider.jsx:121).
- **Cremas / superficies cálidas (6+):** `#eeeadf` (76), `#efeadf` (29), `#f5f3f2` (106), `#f3f2ee` (51, `--craft-papel`), `#f1efea` (16), `#eceae6` (19), `--gx-beige #FAF9F7`.
- **Negros (12+):** `#000`, `#111111`, `#1b1b1b` (30), `#17161b` (26, `--gx-ink`), `#070707` (26), `#1f1f1f`, `#171717`, `#161616`, `#141414`, `#0c0c0c`, `#090909`, `#1d1d1f`, `#121212`, `#1a1a1a`, `#1d1d1b` (`--craft-tinta`).
- **Grises de borde (6+):** `#ebebeb` (96), `#e8e8e8`, `#f0f0f0`, `#d9d9d9`, `#f1f1f1`, `--gx-border #E9E6E1`, `--ac-line*` (6 tokens casi iguales: `#DDE3E9`, `#E8ECF0`, `#E3E8ED`×2, `#D3DAE2`×2).
- **Semánticos duplicados:** éxito `--success-color-500 #43B75D` vs `--green-color #37C25C`; error `--error-color #D32F2F` vs `--danger-color-500 #EE443F` vs `--red-color #EC6A5B`; info `--info-color-500 #0095FF` vs `--blue-color #008DFF`; `--orange-color` y `--yellow-color` son el mismo `#E6961F` (`src/styles/index.css`).
- **Limas (3):** `#cdf22b` (`--biz-lima`, 138), `#c8f560` (`--pops-lima` = `--craft-lima`, 18), `#9dbb12` (28).

**Tokens usados pero no definidos [Confirmado en código]** (resuelven a vacío): `--aceent-color` (typo, `src/styles/invitations/my-guests.css:699`), `--ft-color--ft-color` (typo, `src/styles/invitations/new-guest.css:165`), `--general-borders` (`src/styles/index.css:566`), `--icon-color` (`src/modules/GuestManagement/Tables/dynamic-table.css:90`), `--ac-font-mono` (usado con fallback en `src/pages/Admin/sections/EditarInvitacion.module.css:48,143,218`, no está en admin-tokens.css). Los `--secondary-color-*`, `--border-color`, `--danger-color`, `--text-color-300/400`, `--brand-color-400/700` solo aparecen en bloques comentados de `AntdProvider.jsx:51-102`.

### 7.3 Tema de Ant Design (`src/context/AntdProvider.jsx`) [Confirmado en código]

- `token.colorPrimary: '#B5A5CC'` (l.44) — lila que **no** coincide con ningún token de `index.css` ni con la skill.
- `Button`: `borderRadius: 8`, `colorPrimary #d2bfdd`, `colorPrimaryHover #aac187` (verde), `colorPrimaryActive #16323d`, `fontSize 12` (l.58-63).
- `Input`/`Select`: borde `var(--borders)`, primario `#d2bfdd`; `Select.borderRadius 99` (l.81-104).
- `Modal.borderRadiusLG 36`; `Segmented` radios 99; `Tabs` primario `#16323d`, `itemColor #ABB5B9`; `Notification` radio 24 con `colorSuccess/Info #6E3DFA` y `colorError #787878` (error en gris); `Spin`/`Steps` `var(--brand-color-500)`.
- ~50 líneas de configuración comentada (l.19-37, 51-102) con tokens que ya no existen.
- `fontFamily` **no** se define en el tema: antd usa su pila por defecto salvo donde el CSS fuerza `var(--font-family)`.
- `StyleProvider` sin `hashPriority`; `src/styles/antd.css:13` usa un selector con hash de antd (`.css-dev-only-do-not-override-m4timi`) → frágil, solo aplica en dev.

### 7.4 Tipografías: cargadas vs usadas [Confirmado en código]

Cargadas desde Google Fonts (`index.html:35` y `:40`): Plus Jakarta Sans, Work Sans, JetBrains Mono, Young Serif, Manrope, Poppins (400-900), Inter, Playfair Display (ital 600), DM Serif Display, Abril Fatface, Patrick Hand.
Self-hosted (`src/styles/index.css:5-90`, archivos en `public/assets/fonts/`): Denver-Serial (3 @font-face, 2 archivos BoldItalic distintos para el mismo peso/estilo: l.14 y l.62), Luxora Grotesk (Light/Medium/Bold), Windsor, Michigan Signature, Europa Grotesk, Europa Grotesk SH (mismo archivo), Chiro.

| Fuente | Declaraciones `font-family` en CSS | Comentario |
|---|---|---|
| Poppins (literal + `var(--font-family)` = 'Poppins', `index.css:101`) | 287 + 170 | Fuente de interfaz real |
| Luxora Grotesk | 119 (+4 en JSX) | |
| Patrick Hand | 112 | Craft / Collage azul / Pops |
| Young Serif | 47 | |
| Windsor | 39 | |
| JetBrains Mono | 28 | |
| Denver-Serial | 28 | |
| Work Sans | 14 | |
| Plus Jakarta Sans | 9 | |
| Manrope | 6 | |
| DM Serif Display | 5 | |
| Michigan Signature | 3 | |
| Inter | 2 (TablePanel.module.css) | carga 3 pesos para un componente |
| Playfair Display / Abril Fatface | 1 / 1 | solo `components/PopsLogo/PopsLogo.module.css:42,59` |
| **Europa Grotesk / Europa Grotesk SH / Chiro** | 0 (solo su @font-face) | **@font-face sin uso** |
| **Outfit** | 1 (`components/Plans/plans.css:24`, código muerto) + fallback JS `GreetingStylePicker.jsx:47` | **no se carga** |
| **IBM Plex Mono** | 1 (`modules/Invitation/Pdf/EstiloAvanzado.module.css:413`) | **no se carga** (cae a JetBrains Mono) |

Pilas por prefijo: `--ac-font-ui: 'Poppins', 'Plus Jakarta Sans'`, `--ac-font-display: 'Denver-Serial'`, `--ac-font-brand: 'Windsor'`, `--ac-font-body: 'Luxora Grotesk'`, `--ac-font-script: 'Michigan Signature'` (`admin-tokens.css:101-105`).

### 7.5 Radios, sombras, espaciado, z-index [Confirmado en código]

- **border-radius** (top): `99px` 673, `12px` 255, `50%` 244, `16px` 184, `14px` 172, `999px` 160, `8px` 151, `10px` 147, `0` 123, `24px` 98, `20px` 94, `18px` 83, `6px` 79 … + `9/22/28/32/2/3/4/5/7/11/13px`. Dos "pill" (`99px` y `999px`) para lo mismo. Ningún token de radio global (solo `--bloque-radio`, `--ed-*`).
- **box-shadow**: 957 declaraciones; top: `none` 44, `var(--ac-shadow-card)` 31, `0px 0px 12px rgba(0,0,0,.2)` 25 (la de la skill), `0px 0px 8px rgba(0,0,0,.2)` 15, `0 1px 4px rgba(12,23,27,.08)` 13 … muy dispersas. Tokens de sombra solo en admin (`--ac-shadow-*`, 5) y craft (`--craft-sombra-papel`).
- **gap/padding**: 8px 757, 12px 635, 10px 563, 6px 549, 4px 352, 14px 304, 2px 260, 16px 257, 18px 152, 24px 144 → escala de facto de 2 px, sin tokens.
- **z-index**: valores 1-3, 5, 10, 20, 30, 99, 999, 1100, 1300, 9999 + los de CLAUDE.md (996, 999, 1150, 1200, 1240, 1250) sin una escala centralizada.

### 7.6 Breakpoints [Confirmado en código]

38 valores distintos en `@media` CSS. Más usados: `max-width:750px` (43), `900px` (21), `1100px` (18), `720px` (11), `min-width:768px` (8), `min-width:751px` (8), `600px` (8), `1180px` (8), `640px` (7), `1240px` (7), `767px` (5), `1080px` (5), `1000px` (5) … En JS (`innerWidth`/`matchMedia`): 750 (16), 720 (5), 767 (2), 768, 480, 420, 1024; además `Grid.useBreakpoint()` de antd (`md` = 768, p. ej. `src/router/AppRouter.jsx:9-10`).
Corte "celular" distinto por pantalla: editor invitación 750, editor side event / Pop 720, dashboard 767, Pop invitado 600, antd md 768.

### 7.7 Librerías UI (archivos que importan) [Confirmado en código]

| Lib | Archivos | Nota |
|---|---|---|
| `antd` | 216 | Más usados: Button, Input, Tooltip, Select, Dropdown, Popover, Modal, Grid, Drawer, Switch, Segmented |
| `lucide-react` | 252 | Tamaño real: `size={14}` 335, 16 297, 18 230, 15 127, 13 126, 12 76, **20 solo 62** |
| `react-icons` | 35 | código viejo (lista en G.3) |
| `@ant-design/icons` | 0 | |
| `@dnd-kit/*` | 15 | ver H |
| `react-chartjs-2`/`chart.js` | ≥6 (GuestsPage + Admin) | |
| `html2canvas` | 5 | componerPortada, PortadaEnVivo, VistaLinkWhatsApp, SideEvents, QRHandler |
| `exceljs` + `file-saver` | 1 (`modules/GuestManagement/exportarInvitados.js`) | |
| `pdfjs-dist` | 1 (`modules/Invitation/Pdf/convertirPdf.js`) | |
| `marked` | 1 (`pages/Funciones/FuncionesPage.jsx`) | |
| `react-resizable` | 1 (`modules/Invitation/Build/PageSections/BuildContent.jsx`) | |
| `leaflet` | 1 (`components/Invitation/MapComponent.jsx`, **muerto**) | |
| `openai` | **0** | dependencia sin uso |
| `xlsx` (CDN SheetJS 0.20.3) | 9 | |

### 7.8 Componentes reutilizables y dónde viven [Confirmado en código] (importadores = archivos que lo importan)

| Componente | Archivo | Importadores |
|---|---|---|
| `Deslizador` (slider propio; reemplaza Slider de antd) | `src/modules/Editor/Deslizador.jsx` | 18 (no queda ningún `Slider` de antd) |
| `LiveSlider` | `src/modules/Invitation/Build/PageSections/barControls.jsx:14` | 10 |
| `ColoresIOS` | `src/modules/Editor/ColoresIOS.jsx` | 6 |
| `ColorPopover` | `src/modules/Editor/ColorPopover.jsx` | 2 |
| `ColorChooser` | `src/modules/Invitation/Build/PageSections/ColorChooser.jsx` | 1 |
| `SelectorColor` | `src/modules/SideEvents/SelectorColor.jsx` | 2 |
| `ElementBar` / `TextBar` | `src/modules/Invitation/Build/PageSections/` | 23 / 4 |
| `EditorShell` / `LayersPanel` | `src/modules/Editor/` | 2 / 3 |
| `InsigniaPlus` | `src/modules/SideEvents/PlanPops/InsigniaPlus.jsx` | 16 |
| `MarcaPlus` | `src/pages/Board/PopsApp/PopsPlus/PopsPlus.jsx:28` | 3 |
| `HojaPops` | `src/pages/Board/PopsApp/HojaPops.jsx` | 4 |
| `BottomSheet` | `src/components/BottomSheet/BottomSheet.jsx` | 3 |
| `PopSticker` / `PopsLogo` / `TableroAzul` | `src/components/…` | 3 / 6 / 4 |
| `IslaLia` (+ `avisoIsla`) | `src/components/IslaLia/` | 2 |
| `EstadoGuardado` | `src/modules/SideEvents/EstadoGuardado.jsx` | 3 |
| `CompartirContenido` | `src/modules/SideEvents/CompartirPop.jsx:33` | 2 |
| `AdminTopbar` (`EnTopbarFiltros`, `Segmentado`…) / `AdminModal` | `src/pages/Admin/` | 10 / 6 |
| `GuestsCRUD` | `src/components/Create/GuestsCRUD.jsx` | 3 |
| `CustomLink` | `src/components/CustomLink/CustomLink.jsx` | 2 |
| **`CustomButton`** | `src/components/CustomButton/CustomButton.jsx` | **0 (muerto)** |
| **`UserPopUp`** | `src/components/UserPopUp/UserPopUp.jsx` | **0 (muerto)** |

### 7.9 Inconsistencias vs la skill `.claude/skills/iattend-design-system/`

| Skill dice | Código dice |
|---|---|
| Botones radio `12px` (`SKILL.md` "Radios", `references/components.md:15,30`) | antd `Button.borderRadius: 8` (`AntdProvider.jsx:58`); en CSS 99/999px dominan |
| CTA primario lila `#d2bfdd` (`references/colors.md:26`) | antd token global `#B5A5CC` (`AntdProvider.jsx:44`); hover del botón primario verde `#aac187` (`:62`) |
| Navy marca `#1c3249`, navy producto `#16323d`/`#0c171b` (`colors.md:9,25-27`) | El navy más usado hoy es `#0b1f3a` (283 usos, `--biz-navy`) que la skill no menciona; además `#1d3246`, `#1c2a44` |
| Éxito `#43B75D`, error `#D32F2F`, info `#0095FF` | coexisten `#37C25C`, `#EE443F`, `#EC6A5B`, `#008DFF`; Notification de antd usa `#6E3DFA` para éxito/info y `#787878` para error (`AntdProvider.jsx:120-122`) |
| Lucide 20px estándar (también CLAUDE.md:10) | 20px es el 7º tamaño (62 usos); 14/16/18 dominan |
| Tipografías: Poppins, Denver-Serial, Windsor, Luxora Grotesk, Michigan Signature | Se cargan y usan además Patrick Hand (112), Young Serif (47), JetBrains Mono (28), Work Sans, Plus Jakarta Sans, Manrope, DM Serif Display, Inter, Playfair, Abril Fatface — la skill no las documenta |
| Sombra tarjeta `0 0 12px rgba(0,0,0,.2)` | Solo 25 de 957 sombras; admin usa `0 0 12px rgba(12,23,27,.07)` (`admin-tokens.css:109`) |
| Dos capas (marca / producto) | En la práctica hay ≥5 sistemas visuales: producto legacy, admin (`--ac-*`), Pops pop/business/craft/azul (`--pops/--biz/--craft/--pi`), editor de Pops (`--ed-*`), gestión de invitados (`--gx-*`, Plus Jakarta/Work Sans) — la skill no cubre Pops ni el editor |
| "Extraído el 8 jul 2026" (`SKILL.md`, notas de captura) | La mayoría de pantallas nuevas (Pops, editor, admin) son posteriores |

---

## 8. Código muerto / candidato a eliminar

### 8.1 Vista general (lo más grande primero) [Confirmado en código salvo nota]

| Candidato | Tamaño aprox. | Evidencia |
|---|---|---|
| Secciones Pops anteriores: `PopsSection`, `PopsInicio`, `PopsInicioAzul`, `PopsAzul`, `PopsBusiness`, `PopsCraft`, `PopsHero`, `StickerInicio`, `popsTemporada`, `PopsVideo` | ~10 mil líneas JSX+CSS | nunca se montan con `TEMA_POPS_FIJO = 'azul'`; siguen en el bundle porque `PlannerPopFlow`/`PlannerEventDrawer` importan `StickerFlotante` de `PopsSection.jsx` |
| Editor "story" del celular dentro de `SideEvents.jsx` (+ `StickersPop.jsx`, `ListaInvitadosPop.jsx`) | ~850 líneas | `SideEvents.jsx:3843-4407`, `:5277-5556`; inalcanzable con `EDITOR_MOVIL_NUEVO = true` |
| `modules/GuestManagement/insertguests.js` | 2 371 líneas | sin importadores; **contiene nombres y teléfonos de invitados de una invitación real**, versionados en git |
| Render viejo de la invitación: `modules/Invitation/InvitationSections/**`, casi todo `components/Invitation/*` (Card, Steps, Weather, ConfirmDrawer, MapComponent, StaticMap…), `pages/Extras/{InvitationPage,DiscoverPage,ShareGuests}`, `QRHandler`, `hooks/customHook.js`, `services/apiWeather.js`, `styles/modules/*.css` | varios miles | cadena sin importadores; `InvitationPage.jsx` está 100 % comentado; `Itinerary.jsx:2` importa una ruta que no existe |
| `components/Helpers/Underline.jsx` | 1 076 líneas | sin importadores |
| `pages/Admin/SalesAdminPage.jsx` + CSS | 779 líneas | sin importadores |
| `pages/Admin/AdminPanel.css` | 302 líneas | importado, pero ninguna de sus 26 clases se usa |
| `services/apiLogin.js`, `services/apiInvitation.js` | — | sin importadores (patrón `operation` legacy) |
| `components/{CustomButton,UserPopUp,Plans,AdsCarousel(componente)}`, `FeedbackBanner`, `FeedbackButton`, `GiftDrawer` (montado, nunca se abre) | — | sin importadores / inalcanzable |
| Helpers sin uso: `app-features.js`, `messages.js`, `variables.js`, `transformInvitation.js`, casi todo `newInvitation.jsx` | — | detalle área núcleo |
| Funciones sin uso: `handleCheckoutPlan`, `handleCheckoutGift` (`components/Payment/functions.js:97,128`), `checkoutPop`, `fetchPrecioPop`, `fetchAdminPagosPendientes`, `fetchEditorAssetUsage`, `searchGoogleFonts`, `buildBankMessage` | — | sin llamadas |
| Modos de `PlannerEventDrawer` `pop-compra` / `pop-cliente` | — | ya no se alcanzan |
| Dependencias: `openai` (0 imports), `leaflet` (solo `MapComponent`, muerto), `@testing-library/user-event` (0), `react-resizable` (solo su CSS en `BuildContent.jsx`) | — | `package.json` |
| Fuentes `@font-face` sin uso: Europa Grotesk, Europa Grotesk SH, Chiro | — | `src/styles/index.css` |
| RPC `get_font_usage` definida en `supabase-fonts-usage-rpc.sql` | — | nunca se llama desde `src/` |
| Rutas sin navegación interna: `/dashboard/success`, `/features`, `/linktree`, `/luma` | — | nada navega a ellas desde la app [Inferido: pueden tener links externos] |

**No borrar todavía (parece muerto pero no lo es):** el editor viejo de la invitación (`BuildMenu`/`Build*.jsx`/`BuildContent`) sigue en uso en `/preview` (`pages/PreviewMood/PreviewMoodPage.jsx:9-11`) y en los labs del admin (`FontLabPage`, `CatalogoInvitaciones`). [Confirmado en código]

### 8.2 Área: Núcleo, componentes compartidos y páginas sueltas

Evidencia: búsqueda de `from '…/<nombre>'` en `src` sin resultados fuera del propio archivo.

| Archivo / símbolo | Líneas | Evidencia |
|---|---|---|
| `src/pages/Extras/InvitationPage.jsx` | 369 | sin importadores ni ruta [Confirmado en código] |
| `src/pages/Extras/DiscoverPage.jsx` | 652 | sin importadores ni ruta [Confirmado en código] |
| `src/pages/Extras/ShareGuests.jsx` | 151 | sin importadores ni ruta [Confirmado en código] (arrastra QRHandler) |
| `src/components/QRHandler/QRHandler.jsx` + css | 520 | único importador: ShareGuests (muerto) [Confirmado en código] |
| `src/components/Helpers/Underline.jsx` | 1076 | sin importadores [Confirmado en código] |
| `src/components/Plans/Plans.jsx` + css | 221 | sin importadores [Confirmado en código] |
| `src/components/UserPopUp/UserPopUp.jsx` + css | 152 | sin importadores (usa RPC `get_total_invitations_by_user`) [Confirmado en código] |
| `src/components/CustomButton/CustomButton.jsx` + css | 52 | sin importadores [Confirmado en código] |
| `src/components/AdsCarousel/AdsCarousel.jsx` + ads-carousel.css | 51 | sin importadores; `adsSlides.js` sí lo usa PlannerExplore [Confirmado en código] |
| `src/components/FeedbackPrompt/FeedbackBanner.jsx`, `FeedbackButton.jsx` (+ FeedbackBanner.module.css) | 56 | sin importadores [Confirmado en código] |
| `src/components/Gift/GiftDrawer.jsx` | 232 | montado en InvitationsPage.jsx:400 pero `setGiftVisible(true)` nunca se llama; su botón no tiene onClick (:222) [Confirmado en código] |
| `src/services/apiLogin.js` | 44 | sin importadores [Confirmado en código] |
| `src/services/apiInvitation.js` | 97 | solo InvitationPage (muerta) [Confirmado en código] |
| `src/hooks/customHook.js` → `useInvitation` | — | solo ConfirmDrawer/DiscoverPage/InvitationPage (muertos o legacy) [Confirmado en código]; `useWeather` + `services/apiWeather.js` solo vía cadena Weather→Steps→Card→InvitationSections/Itinerary, probablemente muerta [Inferido] |
| `src/helpers/assets/app-features.js` | 272 | sin importadores (FeaturesPage usa i18n) [Confirmado en código] |
| `src/helpers/services/messages.js` | 198 | solo referencias comentadas en BuildGreeting/BuildQuote [Confirmado en código] |
| `src/helpers/services/variables.js` | 110 | sin importadores [Confirmado en código] |
| `src/helpers/invitation/transformInvitation.js` | 492 | sin importadores [Confirmado en código] |
| `src/helpers/invitation/newInvitation.jsx`: `inv_types`, `design_types`, `inv_planes`, `handleTemplates` (~560 l) | — | solo `toFirstString` se importa [Confirmado en código] |
| `helpers/assets/functions.js`: `tokenExpires`, `formatDateShorter` | — | 0 usos [Confirmado en código] |
| `helpers/assets/eventDateTime.js`: `inicioDe` | — | 0 usos fuera del archivo [Confirmado en código] |
| `helpers/services/uploadImage.jsx`: `aligerarSticker` exportado | — | 0 usos externos (se usa internamente) [Inferido] |
| `Payment/functions.js`: `handleCheckoutPlan`, `handleCheckoutGift` | — | 0 usos [Confirmado en código] |
| `PRICE_IDS.CREDITS_3`, `PLAN_PAPERLESS/LITE/PRO`, `SIDE_EVENT_ALT` | — | solo se usan dentro del mapa PRODUCTS [Confirmado en código] |
| `context/types.js` + `authReducer.js`: PALETTE/THEME/FONT/COVER/DATE/invitationID; `set_invitation_id` despacha `types.userID`, que el reducer no maneja | — | AuthProvider.jsx:54-61 vs authReducer.js [Confirmado en código] |
| Ruta `/dashboard/success` (`Success`) | — | nadie navega ahí [Inferido] |
| Rutas `/features`, `/linktree`, `/luma` | — | sin enlaces internos (pueden usarse desde fuera) [Inferido] |
| Código comentado grande | — | Login.jsx:46-96 (stickers), AntdProvider.jsx (bloques modal/drawer comentados), index.html:17-33,48-57 (restos de CRA), `<style>` fuera de `<html>` index.html:62+ [Confirmado en código] |
| `processInvitation` duplicado | — | PreviewMoodPage.jsx:28 y useOnboardingDemoData.jsx:9 [Confirmado en código] |

**Dependencias de `package.json`:**

| Paquete | ¿Se importa en src? | Nota |
|---|---|---|
| `openai` ^5.1.0 | **No** (0 archivos) [Confirmado en código] | eliminar |
| `@testing-library/user-event` ^13.5.0 | **No** [Confirmado en código] | no hay tests |
| `react-resizable` ^3.0.5 | Solo su CSS (`BuildContent.jsx:5`), ningún componente `Resizable` [Confirmado en código] | candidato |
| `leaflet` ^1.9.4 | Solo `components/Invitation/MapComponent.jsx:2-3`, que **nadie importa** [Confirmado en código] | candidato |
| `add-to-calendar-button` ^2.6.18 | 0 import directo (peer de la versión react) [Confirmado en código] | |
| `add-to-calendar-button-react` | `Admin/sections/ConfirmarPrueba.jsx:29` (vivo vía CapaInvitacion); en ConfirmDrawer está comentado [Confirmado en código] | |
| `file-saver` | `GuestManagement/exportarInvitados.js:11` [Confirmado en código] | vivo |
| `html2canvas` | `SideEvents/componerPortada.jsx:2` [Confirmado en código] | vivo |
| `marked` | `Funciones/FuncionesPage.jsx:4` [Confirmado en código] | vivo |
| `aos` | `components/Invitation/Logos.jsx:2` (vivo) + InvitationSections/* [Confirmado en código] | vivo |
| `exceljs` | import dinámico en exportarInvitados.js:150 + scripts/plantilla-invitados.mjs [Confirmado en código] | vivo |
| `@dnd-kit/*` | 12–15 archivos (Prospectos, Formularios, StickersPop, …) [Confirmado en código] | vivo |
| `pdfjs-dist` | `Invitation/Pdf/convertirPdf.js` [Confirmado en código] | vivo |
| `chart.js`/`react-chartjs-2`, `html5-qrcode`, `canvas-confetti`, `browser-image-compression`, `xlsx` (CDN 0.20.3), `react-icons`, `dayjs`, `lucide-react` | sí [Confirmado en código] | vivos |

Versiones clave: React ^19.2.0, Vite ^7.3.1, antd ^6.3.0, react-router-dom ^6.14.2, @supabase/supabase-js ^2.57.4, i18next ^26.0.8, react-i18next ^17.0.6, axios ^1.6.8 [Confirmado en código ·package.json].

---

### 8.3 Área: Board (/invitations), app de Pops, planner, precios y checkout

**Por `TEMA_POPS_FIJO = 'azul'`** (`usePopsTema.js:30` + `PlannerLayout.jsx:606` devuelve antes):
| Archivo / bloque | Evidencia |
|---|---|
| `PopsSection.jsx` (componente `PopsSection`) + `.module.css` (1011) | Solo se monta en `popsSeccion` (`PlannerLayout.jsx:460-485`), que solo se llama en `contenido` con `enPops` (`:528`), código inalcanzable. **Excepción:** el export `StickerFlotante` (`PopsSection.jsx:103`) sí lo usan `PlannerPopFlow.jsx:7` y `PlannerEventDrawer.jsx:4`, y por eso todo el árbol muerto (PopsAzul/Business/Craft/Hero/TemaSwitch) entra al bundle. Conviene mover `StickerFlotante` a otro archivo |
| `PopsInicio.jsx` (+1104 css), `PopsInicioAzul.jsx` (+1095 css) | Solo en `popsInicio()` (`PlannerLayout.jsx:490-521`), inalcanzable |
| `PopsAzul.jsx`, `PopsBusiness.jsx`, `PopsCraft.jsx`, `PopsHero.jsx` (+ ~3000 líneas de css) | Solo los importa `PopsSection` / entre ellos |
| `StickerInicio.jsx`, `popsTemporada.js` | Solo PopsInicio / PopsInicioAzul |
| `src/assets/pops-stickers/biz/*` | Solo `PopsHero.jsx` |
| `src/assets/pops-azul/inicio-season-3.webp` | Solo `PopsInicioAzul.jsx` |
| `PopsVideo.jsx` (+css) | Solo `PlannerLayout.jsx:479` dentro de `popsSeccion` |
| Ramas de `PlannerLayout` para Pops: `regalos` de Pop (`:417,429-453`), menú `pops_gratis`/`estilo` (`:379-393`), pestañas y "+" de Pops en celular (`:645-658` con `enPops`), clases `sidebarPop/Biz/Craft`, `movilPop/Biz/Craft/Azul`, `varsCraft`/textura Papel (`:316-320`), `PopsTemaSwitch` en el layout (`:519,676`) | Detrás de `enPops`, que ya devolvió en `:606` |
| `PlannerFeedback` variantes `pop`/`azul`/`craft` | Solo se piden en la barra lateral (`PlannerLayout.jsx:827`) con `modoPops`, inalcanzable |
| `PopsTemaSwitch` | En `/invitations` está muerto; **vivo** en el editor (`SideEvents.jsx:80`) |

**Por otras flags / props:**
- `PopsAppIdeas.jsx` (+295 css): `MOSTRAR_IDEAS=false` (`PopsApp.jsx:55,535`).
- Botón de tema en PopsApp: `MOSTRAR_TEMA=false` (`PopsApp.jsx:60,341`); el estado `tema` siempre vale `'light'`.
- `modoPruebaPop`: `MODO_PRUEBA_POP=false` (`modoPruebaPop.js:6`). La rama `prueba` de MakeAPop y PlannerPopFlow queda inerte.
- `PlannerEventDrawer` modos `pop-compra` y `pop-cliente`: inalcanzables (ver C.8).
- Props sin leer: `onCrear`, `onEnviarPop` hacia PopsApp (`PlannerLayout.jsx:627-628`); `onComprarPop`/`onPopParaCliente` en InvitationsPage solo alimentan esas ramas muertas (`InvitationsPage.jsx:435-436`).
- `gratisPop = 0` constante (`PlannerLayout.jsx:128`): todo lo que depende de él está muerto.
- `fetchPrecioPop`, `checkoutPop` (`plannerEventApi.js:21-22,31-32`): sin importadores (grep vacío).
- `NewInvitationDrawer` y `GiftDrawer` en InvitationsPage: nunca se abren (`InvitationsPage.jsx:380,398,400`).
- `filasClientes` en `PopsAppMisPops.jsx:203` solo se usa para `ejemplosBloqueados` (`:434`, tarjeta Free): vivo, pero duplica lógica de `filasCli` **[Confirmado en código]**.
- Constantes exportadas sin uso fuera de su archivo: `DIAS_VISTA_PRUEBA`, `esAdminLocal` (internas a `vistaPlanAdmin.js`).

---

### 8.4 Área: Editor de side events y Pops (modules/SideEvents)

| Qué | Evidencia |
|---|---|
| Rama story del celular (`SideEvents.jsx:5277-5556`) | Inalcanzable: `:5214` hace `return` antes con `EDITOR_MOVIL_NUEVO = true` (`:117`) **[Confirmado en código]** |
| `panelBackground…panelStickers`, `PANELS`, `SECTIONS` (`:3843-4407`, ~560 líneas) | Solo se usan en `PANELS[...]` (`:5549`) y `SECTIONS` (`:5278`, `:5293`), dentro de la rama muerta **[Confirmado en código]** |
| `StickersPop.jsx` (259), `ListaInvitadosPop.jsx` (203) + sus CSS | Único importador: `SideEvents.jsx:51,53`; solo se usan en código muerto (`:4356`, `:5504`) **[Confirmado en código]** |
| `SideEventsTour.jsx` | Se monta con `open={TOUR_SIDE_ACTIVO && …}` y `TOUR_SIDE_ACTIVO = false` **[Confirmado en código]** |
| Envío masivo (`onBulkSend`, `renderBulkCheck`, `renderBulkActionsBar`, estado `sendMode` / `bulkSelected`) | `SHOW_BULK_SEND = false` (`:141`) **[Confirmado en código]** |
| `PopsTemaSwitch` en el editor | `SELECTOR_ESTILO_EDITOR = false` (`:109`, `:5647`) **[Confirmado en código]** |
| Imports sin uso en `SideEvents.jsx` | `SideEventHost` (`:38`), `FaCheck`, `FaCoins`, `FaPaperPlane` (`:19`), `FiArrowUpRight` (`:62`): solo aparecen en su import **[Confirmado en código]** |
| Código comentado | `onSaveNewTickets` y `removeGuest` (`SideEvents.jsx:2873-2905`) **[Confirmado en código]** |
| Clases `story*` en `SideEventEditor.module.css` | Solo las usa la rama muerta **[Inferido]** |
| `consumirCreditosPop` / respaldo de select + update | Comentado como "null = el RPC aún no existe" (`:935-947`); se puede quitar si la RPC ya está en prod **[Sin confirmar]** |
| Respaldo de UPDATE directo en `guardarCamposSideEvent` y respaldo de la columna `acceso` | Los propios comentarios piden quitarlos tras las migraciones (`guardarSideEvent.js:10-12`, `SideEvents.jsx:2358-2362`) **[Confirmado en código]** |

Ningún archivo del área tiene 0 importadores (script de análisis de imports) **[Confirmado en código]**.

### 8.5 Área: Invitación, editor compartido, Save the Date y hosts

| Elemento | Evidencia |
|---|---|
| `src/modules/Invitation/InvitationSections/**` (Cover, DressCode, Family, Gallery, Generals, Greeting, Itinerary, Notices, Quote, TableGifts, Destinations/*, index.js) | Solo los importan `InvitationSections/index.js` (que nadie importa) y `src/pages/Extras/InvitationPage.jsx`, que está **100 % comentado** (310 líneas `//`, sin imports ni exports activos). Además importan módulos inexistentes (`../../helpers/functions`, `../../helpers/textures`, p. ej. `InvitationSections/Cover.jsx:3`, `components/Invitation/Card.jsx:4,8`): romperían el build si se importaran. [Confirmado en código] |
| `src/components/Invitation/{ConfirmDrawer, Card, Steps, Weather, SpotifyWidget, CountDown, GalleryItems}.jsx` | Cadena que solo cuelga de InvitationSections / InvitationPage comentada [Confirmado en código] |
| `src/components/Invitation/MapComponent.jsx`, `StaticMap.jsx` | 0 importadores [Confirmado en código]. `StaticMap.jsx:8,32` trae una **API key de Google Maps hardcodeada** (`AIza… (llave redactada)…`) |
| `src/components/Invitation/Separadores.jsx` | Archivo vacío (0 bytes), 0 importadores |
| `src/modules/Invitation/Build/PageSections/ColorPanel.jsx` (+ `.module.css`) | 0 importadores; solo un comentario en `ElementBar.jsx:18` |
| `src/modules/Invitation/Build/BuildSections/TypographyPanel.jsx` | 0 importadores |
| `src/pages/Extras/InvitationPage.jsx` (fuera de área) | Todo comentado |
| Editor viejo `ButtonsMenu`, `PageSections/BuildMenu`, `BuildSections/Build*.jsx`, `components/BuildMenu`, `ModuleOrder` | **No muertos**: apagados en `/dashboard/build` por `EDITOR_MOVIL_INVITACION = true`, pero vivos en `/preview` (`PreviewMoodPage.jsx:9-11`) y `FontLabPage.jsx:10-12`. `ModuleOrder` solo se pinta sin panel Capas (`EditCanvas.jsx:468`), o sea en el flujo legacy |
| `BuildTour` + efecto que lee `invitation_versions` | Apagado por `TOUR_INVITACION_ACTIVO = false` (`BuildPage.jsx:22`) |
| UI de traducciones en el editor | Solo en `BuildContent.jsx:170` (legacy). Las funciones `addLanguage`, `toggleLanguageEnabled`, `retranslate`, `persistGenerals` de BuildPage no tienen disparador en el flujo activo [Confirmado en código] |
| `BuildPage.jsx` restos | `buttons[].position/index` (posiciones fijas de scroll), `coverUpdated` (nunca se pone en true en el flujo activo [Inferido]), efecto `handleTexture` no-op (`:978-992`), `console.log(data)` (`:846`), código comentado (`:841`, `:865`, `:968-970`) |
| `deviceSizes.js` / `DevicePreview` | Vivos (EditorShell / BuildContent) |

---

### 8.6 Área: Invitados, mesas, WhatsApp, ventas, prospectos, header

| Qué | Evidencia |
|---|---|
| `src/modules/GuestManagement/insertguests.js` (2371 líneas): array `guestsList` con datos de invitados (nombres, teléfonos `+52…`, códigos) de la invitación `f282bb98-…` y un `insertGuests` comentado | Nadie lo importa (`grep -rln insertguests src` → vacío). Además expone PII en el bundle si algún día se importa; está en git. |
| Import sin uso `WhatsappMessages` en GuestsPage | `GuestsPage.jsx:41` es la única aparición |
| Imports sin uso en GuestsPage: `FaPlus, FaRegCopy, AiOutlineClockCircle, FiArrowUpRight, IoTicket, RiArrowRightDoubleLine, GoChevronDown, BsArrowReturnRight, LuSettings2, AArrowUp, CirclePlus, CircleUserRound, MailWarning, MessageCircle, PlusCircle, Tag, TextAlignJustify` | una sola aparición cada uno en `GuestsPage.jsx:8-30` |
| Imports sin uso en Header: `ArrowLeft, BadgeHelp, Check, Clipboard, ClipboardCheck, FolderHeart, FolderOpen, LogOut, Plus, SendHorizontal, Shield, ShieldCheck, TriangleAlert, Upload, Share` | una sola aparición en `Header.jsx` |
| Imports sin uso en TablesPage: `InputNumber, Select, BsArrowsMove, TbLocation, LuShuffle, RiDeleteBack2Line, ChevronDown, Circle, List, MoveHorizontal, MoveVertical, PartyPopper, RectangleHorizontal, Square` | una sola aparición en `TablesPage.jsx:3-36` |
| `buildBankMessage` | definido en `Sales/paymentUtils.js:1-2`, sin usos |
| Envío masivo (botón, modo selección, `onBulkSend`, `onReserveCredits` para lote, checkbox) | `SHOW_BULK_SEND = false` (`GuestsPage.jsx:62`) |
| Editor de pases y pastel en el menú ⋯ (`onHandleTickets`, `chartData`, `Pie`, `ChartJS.register`) | `SHOW_TICKETS_CONTROL = false`, `SHOW_TICKETS_DISTRIBUTION = false` (`GuestsPage.jsx:66,72,2935-2970`); `react-chartjs-2` solo se usa ahí en esta área |
| Isla de alineación del mapa | `SHOW_ALIGN_ISLAND = false` (`TablesPage.jsx:47,1947`) |
| Comentarios residuales de la tabla vieja (`columns/openColumns/handleMessageStatus`) | `GuestsPage.jsx:124,306,331,1413-1416` — el código ya no existe, solo comentarios |
| Bloque comentado `is_admin` | `NewInvitationDrawer.jsx:50-55` |
| URL de localhost comentada | `GuestsPage.jsx:984` |
| `onSendReminder` / plantilla `reminder` por `/api/whats/reminders` | **No muerto**: sigue activo en el botón "Recordar" (`GuestsPage.jsx:1927-1948`), en paralelo al panel de lote — duplicación de rutas de envío |

---

### 8.7 Área: Admin (/admin, labs, guards)

| Elemento | Evidencia |
|---|---|
| `src/pages/Admin/SalesAdminPage.jsx` (779 líneas) + `SalesAdminPage.module.css` | ningún `import … SalesAdminPage` en `src/` (solo comentario en `VendedoresSection.jsx:4`) [Confirmado en código]. Duplica `METODOS_PAGO` y lógica de Ingresos. |
| `src/pages/Admin/AdminPanel.css` (302 líneas, importado en `AdminPage.jsx:1`) | las 26 clases que define (`admin-panel-*`, `admin-table-*`, `admin-card-invitation`, `owner_item`, `col_adm`, …) tienen 0 referencias en `.js/.jsx` [Confirmado en código]. Incluye reglas `.admin-panel-menu.ant-menu` (`:57-70`) inertes. Se carga en cada visita a `/admin`. |
| `salesAdminApi.fetchAdminPagosPendientes` (`/api/admin/pagos`) | sin importadores [Confirmado en código] |
| `editorCatalogAdminApi.fetchEditorAssetUsage` | sin importadores [Confirmado en código] |
| `fontsAdminApi.searchGoogleFonts` | sin importadores (se usa `browseGoogleFonts`) [Confirmado en código] |
| `EventosSection` `TABS` local + `tabLocal` | la pestaña siempre llega por prop desde la topbar (`AdminLayout.jsx:597`); el fallback `tabLocal='calendario'` y `TABS` (`EventosSection.jsx:30-35,83-84`) solo sirven si se monta fuera del layout [Inferido] |
| `analiticaCalculos.UMBRAL_COMPRA_CREDITOS` / estimación de compras | el comentario dice "Hoy no se muestra en la UI" (`analiticaCalculos.js:195-198`) [Confirmado en código] |
| Comentarios/títulos con "Pops gratis" en Usuarios | `UsuariosSection.jsx:252` ("los clientes, Pops gratis") y `:348` (title "Editar nombre, rol y Pops gratis") cuando el editor ya no tiene ese campo (`:68-70`) [Confirmado en código] |
| Subtítulo de Planners "1 Pop gratis" | `AdminLayout.jsx:409`, `NuevoPlanner.jsx:12` — depende de si el backend aún da Pop gratis [Sin confirmar] |
| Hint "⌘K" del buscador | sin atajo implementado (`AdminLayout.jsx:716`) [Confirmado en código] |

---

### 8.8 Área: Design system y documentación (transversal)

#### G.1 Cadena muerta "invitación vieja en vite" [Confirmado en código]
Nadie importa `src/modules/Invitation/InvitationSections/` (grep `InvitationSections` fuera de su carpeta = 0). `Itinerary.jsx:2` importa `'../../components/invitation/Card'`, ruta que **no existe** (resolvería a `src/modules/components/…`): si alguien lo importara, rompería el build.
Arrastra como muertos: `src/components/Invitation/{Card,Steps,Weather,CountDown,GalleryItems,SpotifyWidget,StaticMap,MapComponent,ConfirmDrawer}.jsx`, `src/pages/Extras/{InvitationPage,DiscoverPage,ShareGuests}.jsx` (0 importadores), `src/hooks/customHook.js` (solo lo importa Weather.jsx:10), `src/services/apiWeather.js` (solo Weather.jsx:2), `src/styles/modules/*.css` (7 hojas, solo las importa InvitationSections), `src/styles/invitations/confirm-drawer.css` (solo ConfirmDrawer). Consecuencia: `leaflet` queda sin uso vivo y `add-to-calendar-button` solo vive por `pages/Admin/sections/ConfirmarPrueba.jsx`.

#### G.2 Otros sin importadores [Confirmado en código]
- `src/services/apiLogin.js`, `src/services/apiInvitation.js` — 0 imports (solo un comentario en `InvitationPage.jsx:17`).
- `src/components/CustomButton/` (+ `custom-button.css`), `src/components/UserPopUp/` (+ `user-popup.css`), `src/components/Plans/Plans.jsx` (+ `plans.css`, con la fuente `Outfit` no cargada).
- `src/pages/Admin/SalesAdminPage.jsx` (+ `.module.css`) — 0 importadores; solo se menciona en comentarios (`sections/VendedoresSection.jsx:4`, `ventasCalculos.js:4`).
- Dependencia `openai` (`package.json`) — 0 imports en `src/` y `scripts/`.
- @font-face sin uso: Europa Grotesk, Europa Grotesk SH, Chiro (`src/styles/index.css:69-90`) y un segundo Denver-Serial BoldItalic duplicado (`:61-67`).
- `src/styles/index.js:7` y `:23` — imports comentados (`cta-components.css` no existe).
- ~50 líneas comentadas en `AntdProvider.jsx`; bloque de Google Translate comentado en `index.html`.

#### G.3 Flags apagados (para el mapa general) [Confirmado en código]
`SELECTOR_ESTILO_EDITOR = false` (`src/modules/SideEvents/SideEvents.jsx:109`), `TOUR_SIDE_ACTIVO = false` (`:121`), `SHOW_BULK_SEND = false` (`SideEvents.jsx:141`, `GuestsPage.jsx:62`), `SHOW_TICKETS_DISTRIBUTION/CONTROL = false` (`GuestsPage.jsx:66,72`), `SHOW_ALIGN_ISLAND = false` (`Tables/TablesPage.jsx:47`), `TOUR_INVITACION_ACTIVO = false` (`BuildPage.jsx:22`), `MOSTRAR_IDEAS = false` / `MOSTRAR_TEMA = false` (`PopsApp.jsx:55,60`), `MODO_PRUEBA_POP = false` (`PlannerEvent/modoPruebaPop.js:6`). Encendidos: `EDITOR_MOVIL_NUEVO = true` (`SideEvents.jsx:117`), `EDITOR_MOVIL_INVITACION = true` (`BuildPage.jsx:18`), `SHOW_LIA = true` (`GuestsOverview.jsx:19`). `TEMA_POPS_FIJO = 'azul'` (`pages/Board/usePopsTema.js:30`).

`react-icons` (35 archivos, legacy): QRHandler, Plans, CreateUser, AdvisorButton, CreditController, Credits, UserPopUp, GiftDrawer, NotificationCard, Invitation/{Card,Steps,Weather}, NewInvitationDrawer, CalculateTier, HowToDrawer, HelpDrawer, ProspectoDetailDrawer, **SideEvents.jsx**, TablesPage, OpenChat, **GuestsPage.jsx**, SaveTheDatePage, UsuariosSection, ConfirmarPrueba, FeatruesPage, OnboardingWizard, Extras/*, LinkTree, LegalPage, helpers/invitation/{newInvitation,invitation-types}, helpers/services/menuIcons.js.

---

## 9. Contradicciones con la documentación

### 9.1 Vista general: las contradicciones de mayor impacto [Confirmado en código]

| # | Doc dice | Código dice |
|---|---|---|
| 1 | `CLAUDE.md`: "El sistema de traducciones… **no vive en este repo**… no llama a DeepL ni lee esas tablas" | `BuildPage.jsx:561-569,586,744` hace select/upsert a `invitation_translations` y llama `/api/translation/*` de iattend-events (`helpers/services/translationApi.js:16-35`) |
| 2 | `CLAUDE.md` (Pop en línea): lo privado va en la **columna** `side_events.acceso` | Va en la **tabla** `side_event_acceso`; la columna es solo respaldo si la tabla no existe (`SideEvents.jsx:2358-2378`) |
| 3 | `CLAUDE.md`: `@dnd-kit` solo se usa en `BuildDestinations.jsx` | Se importa en 15 archivos (patrocinadores, catálogo del admin, capas, etc.) |
| 4 | `CLAUDE.md`: Supabase se llama directo desde "~20 componentes" | ~99 archivos |
| 5 | `CLAUDE.md` tabla de rutas | Faltan `/dashboard/guests/import`, `/dashboard/savethedate`, `/save-the-date`, `/onboarding-preview`, `/sales` (sin fila propia), `/tablero`, `/admin/texture-lab`, `/admin/font-lab`, `/admin/gift-brand-lab`, `/login-pops-preview` |
| 6 | `CLAUDE.md` variables de entorno (5) | Falta `VITE_IATTEND_EVENTS_URL` (6 usos) |
| 7 | `CLAUDE.md`: tipografías "Plus Jakarta Sans, Work Sans y JetBrains Mono" | `index.html` carga 11 familias de Google + 7 self-hosted |
| 8 | `CLAUDE.md`: `/locales/{es,json}.json` | `src/locales/es.json` y `en.json` |
| 9 | `CLAUDE.md`: Admin con `HerramientasSection`, `ColaboradoresLeads`, `SalesAdminPage` "vivo" | Los dos primeros no existen; `SalesAdminPage` no se importa |
| 10 | `CLAUDE.md`: `PRICE_IDS` en `Payment/functions.js` como "single source of truth" | También hay price ids fijos en `pages/PreviewMood/PublishModal.jsx:78` y `pages/Precios/catalogoPrecios.js`; `CheckoutPage` manda `priceId` además de `lookupKey` |
| 11 | `CLAUDE.md`: Pops "Collage azul" (`PopsInicioAzul`, `PopsAzul`, `PopsBusiness` en celular) y modo `pop-cliente` activos | Ninguno se monta: todo el espacio Pops es `PopsApp` |
| 12 | `CLAUDE.md`: un Pop no tiene Excel (`sinExcel`) | Un Pop Pops+ sí lo tiene (`SideEvents.jsx:1639-1640`); `sinExcel` nunca se pasa |
| 13 | `CLAUDE.md`: el editor del celular de side events "sigue con el editor story" | `EDITOR_MOVIL_NUEVO = true`: la story es inalcanzable |
| 14 | `CLAUDE.md`: el editor de Pops cambia de estilo con `PopsTemaSwitch` en la barra | `SELECTOR_ESTILO_EDITOR = false` (`SideEvents.jsx:109`) |
| 15 | `CLAUDE.md` (Hosts por iframe): aceptar solo `ev.source === iframe.contentWindow` | Solo `SideEventHost` lo revisa; `ReactHost` y `SaveTheDateHost` filtran por origen, y `localhost:3000` es origen permitido también en producción |
| 16 | `CLAUDE.md`: publicar la invitación va siempre por `publish_invitation` | `persistGenerals` hace UPDATE directo de `invitations.data` (`BuildPage.jsx:487`) y "Escribir" de Administración usa `PATCH /api/invitation/update-data` sin versión |
| 17 | `CLAUDE.md`: "Pops ilimitados, Admin ya no tiene campos de Pops gratis" | `VendedoresSection` sigue asignando `planner_benefits.free_flash_events`; `NuevoPlanner` y textos de Planners dicen "1 Pop gratis" |
| 18 | `CLAUDE.md`: Payment/functions.js usa `react-icons` | No los importa |
| 19 | `CLAUDE.md`: Photo Wall usa el bucket `event-photos` | Este repo no toca ese bucket (usa `public_url` de `event_photos`) |
| 20 | `README.md` | Plantilla de Vite sin información del proyecto |
| 21 | `AGENTS.md` | Copia vieja de `CLAUDE.md` que apunta a `.Codex/skills` |
| 22 | `docs/admin-panel-navegacion.md`, `docs/ventas.md` (`/admin/sales`), `docs/side-events.md`, `docs/guest-management.md`, `docs/pops-producto.md` y `docs/funciones/07-pops.md` (Pops a $549, Pops gratis) | Obsoletos frente al código actual (detalle por área) |

### 9.2 Área: Núcleo, componentes compartidos y páginas sueltas

- Doc lista rutas sin `/dashboard/guests/import`, `/dashboard/savethedate`, `/save-the-date`, `/onboarding-preview`, `/sales`, `/tablero`, `/admin/texture-lab`, `/admin/font-lab`, `/admin/gift-brand-lab`, `/login-pops-preview` (`CLAUDE.md` tabla de rutas) — código las tiene (`AppRouter.jsx:75,77,95,97,99,112-140`).
- Doc: guard de `/admin` es AdminHOC (`CLAUDE.md`) — también existe `RequireSalesOrAdmin` para `/tablero` no documentado (`router/RequireSalesOrAdmin.jsx:4`).
- Doc: providers "Lia, Auth, Antd" en IAttend (`CLAUDE.md`) — código también monta `SessionBridge`, `TexturesProvider` y `FontsProvider` (`IAttend.jsx:12-21`); `FontsContext.jsx` y `SessionBridge.jsx` no aparecen en la estructura.
- Doc: "`@dnd-kit` … el único uso real hoy es BuildDestinations.jsx" (`CLAUDE.md`) — se importa en 12–15 archivos (Prospectos, Formularios/PreguntasTab, StickersPop, PatrocinadoresPanel, …).
- Doc: "`leaflet` — mapas (ubicación del evento)" (`CLAUDE.md`) — su único consumidor `MapComponent.jsx` no lo importa nadie.
- Doc: "`react-icons` aparece en código más antiguo (ej. `Payment/functions.js`)" (`CLAUDE.md`) — `Payment/functions.js` no importa react-icons (sí `CreateUser.jsx`, `AdvisorButton`, `QRHandler`, `Plans`…).
- Doc: "`/locales/{es,json}.json`" (`CLAUDE.md`) — son `es.json` y `en.json`.
- Doc: variables de entorno = 5 (`CLAUDE.md`) — falta `VITE_IATTEND_EVENTS_URL` (translationApi.js:4, Host/*).
- Doc: tipografías en index.html = Plus Jakarta Sans, Work Sans, JetBrains Mono (`CLAUDE.md`) — también Young Serif, Manrope, Poppins, Inter, Playfair Display, DM Serif Display, Abril Fatface, Patrick Hand (`index.html:35,40`), más las de `fonts` vía `initGoogleFonts` (main.jsx:9).
- Doc: "Supabase se llama directo desde ~20 componentes" (`CLAUDE.md`) — 99 archivos importan `lib/supabase`.
- Doc: `PRICE_IDS` "single source of truth" en functions.js (`CLAUDE.md`) — hay price ids hardcodeados también en `PreviewMood/PublishModal.jsx:78` (`price_1TlC4R…` = UPGRADE_TO_PRO) y en `Precios/catalogoPrecios.js`.
- Doc: "Paperless → Lite / PRO … en `null` el comparador deja el botón apagado ('Muy pronto')" (`CLAUDE.md`) — hoy ambos están asignados (`functions.js:161-162`), así que esa rama no se da.
- Doc: `customHook.js` "hook legacy de fetch (weather API)" (`CLAUDE.md`) — también exporta `useInvitation` contra `https://i-attend-22z4h.ondigitalocean.app/api` (customHook.js:8,33-55).
- Doc: services legacy "sin usar de forma consistente — candidato a limpieza" (`CLAUDE.md`) — `apiLogin.js` sin consumidores; `apiInvitation.js` solo en InvitationPage (muerta): ambos muertos.
- Doc: "El sistema de traducciones … no vive en este repo … no llama a DeepL ni lee esas tablas" (`CLAUDE.md`) — correcto que no llama a DeepL, pero el front sí consume la API de traducción de iattend-events (`translationApi.js:15-24`, `fetchDeepLLanguages`/`translateInvitation`).
- Doc: Lia — `AbortController` "a los 60 s" (`CLAUDE.md`) — confirmado `TIMEOUT_MS = 60 * 1000` (Lia.jsx:18). Sin contradicción.
- Doc: auth legacy usa header `token` de localStorage (`CLAUDE.md`) — nada escribe `localStorage.token` hoy (solo lecturas en apiInvitation.js:21-…).
- Doc: `AuthProvider` "sesión (localStorage: session/user/logged)" (`CLAUDE.md`) — `login()` solo escribe `session` (AuthProvider.jsx:31-37); `user` y `logged` se leen (:8,12) pero nunca se escriben.
- Doc: comentario de `storageQuota.js:10` dice Pop ampliable a "15 y 30 MB" — CLAUDE.md dice "20 y 30 MB" [Sin confirmar: el valor real está en UploadsPanel/backend, fuera de mi área].
- Doc: reviews "'Ahora no' … no implementado en el frontend" (`CLAUDE.md`) — confirmado: `useFeedbackTrigger.js:18` lee `skipped`/`skipped_at` pero nada lo escribe.
- Doc: "Hosts … SideEventHost tomaba ese origen … `localhost:3001`" — fuera de mi área.

---

### 9.3 Área: Board (/invitations), app de Pops, planner, precios y checkout

1. CLAUDE.md dice que Clientes / Mis Pops del celular "siguen con `PopsBusiness`" (sección "Pops · Collage azul") — en el código, el celular también usa `PopsApp` (`PlannerLayout.jsx:606` va antes del `if (celular)` en `:640`). `PopsBusiness` está muerto.
2. CLAUDE.md dice "Inicio = `PopsInicioAzul.jsx` … 'Míralo en 1 minuto' abre el video ahí mismo" y "Clientes / Mis Pops en escritorio = `PopsAzul.jsx`" — en el código las páginas son `PopsAppInicio` / `PopsAppMisPops` (`PopsApp.jsx:495-531`); PopsInicioAzul y PopsAzul no se montan.
3. CLAUDE.md, sección "Sección Pops de /invitations" (barra `sidebarPop`, `PopsSection`, `PopsTemaSwitch`, Business/Craft con `PopsHero`) — todo inalcanzable con `TEMA_POPS_FIJO='azul'` (`usePopsTema.js:30`).
4. CLAUDE.md dice que "Send a Pop" de Clientes abre `PlannerEventDrawer modo='pop-cliente'` → `PlannerPopFlow destinoInicial` — en el código abre `MakeAPop` en el paso `'mail'` (`PopsApp.jsx:150,525,542-550`). `onEnviarPop` de PlannerLayout no se lee. El mismo CLAUDE.md dice más adelante "'Send a Pop' de Clientes abre directo esa ventana": se contradice a sí mismo.
5. CLAUDE.md, en la parte de "Pops · Collage azul", dice que Mis Pops filtra "Todos / Activos / Borradores", y lo mismo `docs/pops-producto.md` §4 — en el código los filtros son `activos | borradores | archivo` (`PopsAppMisPops.jsx:60`).
6. `docs/pops-producto.md` §3 y `docs/funciones/07-pops.md` (líneas 15-35, 117-131) dicen que un Pop cuesta $549, que se paga en `PlannerPopFlow` ("Usar un Pop gratis" / "Pagar este Pop") y que solo se crean con Pops gratis o pagando — en el código no hay pago: `PlannerPopFlow` solo llama `crearPopGratis` (`PlannerPopFlow.jsx:95-102`), `checkoutPop`/`fetchPrecioPop` no tienen uso y `gratisPop=0` (`PlannerLayout.jsx:126-128`).
7. `docs/pops-producto.md` §3 dice "los paquetes se suman como Pops gratis en Admin" — el front ya no consume Pops gratis (`PlannerLayout.jsx:128`), pero el catálogo los sigue vendiendo (`catalogoPrecios.js:50-60`).
8. CLAUDE.md (meses sin intereses) y `docs/meses-sin-intereses.md:50` dicen que el front manda `lookupKey`, nunca el price — `CheckoutPage` manda **`priceId` y `lookupKey`** (`CheckoutPage.jsx:145-156`). En la práctica a meses sí va el lookupKey, pero el price siempre viaja.
9. Comentario de cabecera de `PlannerLayout.jsx:28-30` ("/invitations de un planner (exclusivo de ese rol; el resto usa la página de siempre)") y `:50-56` (Pops = PopsSection) — `InvitationsPage` lo usa para todos (`InvitationsPage.jsx:417-418`) y Pops = PopsApp. El comentario quedó viejo.
10. CLAUDE.md dice que el menú del avatar de PopsApp incluye "Mi cuenta" — solo enseña "account_soon" (`PopsApp.jsx:338`).
11. CLAUDE.md dice "medidor de uso solo en Free" — `ChipPlan` se pinta siempre (`PopsApp.jsx:397,472`) y cambia de forma con Plus (sección "Pops+ en la App"). La primera frase quedó vieja.
12. CLAUDE.md dice que un cliente con Pops gratis ve "Tienes gratis" y entra a Pops — `gratisPop` vale siempre 0, así que un cliente sin Pops queda forzado a Weddings (`PlannerLayout.jsx:128,140`).
13. `docs/editor-pops-planes-paso0.md:79,89` dice que borrar o archivar "no existe" y que borrador se calcula en `PopsAzul.jsx` — archivar ya existe (`PopsAppMisPops.jsx:193`) y borrador está en `PopsAppMisPops.jsx:130-141`.

---

### 9.4 Área: Editor de side events y Pops (modules/SideEvents)

- Doc: el acceso privado está en la "**columna `side_events.acceso`**" (`CLAUDE.md`, viñeta "Pop en línea"; también `acceso.js:9`). Código: la fuente es la **tabla `side_event_acceso`** y la columna solo es respaldo (`SideEvents.jsx:2358-2378`, `:3112-3122`). `docs/editor-pops-planes-paso0.md:18` sí lo dice bien.
- Doc: "El celular sigue con el editor 'story' de `SideEvents.jsx` (`PANELS` + `BottomSheet`)" (`CLAUDE.md`, viñeta "Un solo editor…"; `docs/editor-side-events-workspace.md:6-7`; comentario de `SideWorkspace.jsx:51`). Código: el celular usa `EditorMovil` (`SideEvents.jsx:5214`) y la rama story no se alcanza.
- Doc: "Importar con Lia (Excel)… un Pop no lo tiene (`sinExcel`…)" (`CLAUDE.md`, viñeta "Importar invitados desde Excel"). Código: `SideEvents` nunca pasa `sinExcel`; un Pop Plus sí importa Excel (`SideEvents.jsx:1636-1641`, `:5258`). La otra viñeta de CLAUDE.md ("en un Pop Plus el Excel con Lia sí funciona") coincide con el código, así que CLAUDE.md se contradice a sí mismo.
- Doc: el estilo del editor de Pops "se cambia ahí mismo con `PopsTemaSwitch enLinea` en la barra de arriba" (`CLAUDE.md`, "Editor de Pops en el estilo elegido"). Código: oculto (`SELECTOR_ESTILO_EDITOR = false`, `:109`, `:5647`).
- Doc: Pops+ en Free = "estilos de bloque fuera de los 3 primeros, Mis PNG, Fijar mensaje, el + de la portada, formularios >2 preguntas…". Código: además cuenta "más de 10 imágenes/stickers" (`planPops.js:13`, `:30-32`) e "imagen del link propia" (`:55-57`).
- Doc: "Guardar… `saveSideEvent` y `updateURLimage` ya no hacen UPDATE directo". Código: es cierto para `name/url_image/body` (con respaldo 404), pero siguen los UPDATE directos de `type`, `rsvp_deadline`, `legacy_link_enabled`, `credits` y `acceso`, el upsert de `side_event_acceso` y el insert de `side_events` (ver D.2).
- Comentario en código: "los envíos por WhatsApp todavía no están disponibles para Pop" (`SideEvents.jsx:398-399`). Código: los envíos del Pop están implementados (`:2050-2135`, `:1032`).
- Comentario en código: "por ahora sin herramientas" (`SideEvents.jsx:5216`). `EditorMovil` tiene paneles y barras completos (`Movil/EditorMovil.jsx:2-29`). CLAUDE.md repite "Por ahora sin herramientas de edición" en "Editor del celular nuevo", lo que contradice su propia descripción de drawers y barras.
- Doc: Realtime de `side_events` "hoy no emite eventos" (`CLAUDE.md`, "Presencia"). Código: se suscribe igual (`:3398-3406`). Si emite o no, depende de la base **[Sin confirmar]**.
- `docs/side-events.md` describe Tabs y columnas con sort; ya avisa que está desactualizado. Código: tarjetas y escalera de pasos + `TablaInvitados`.

### 9.5 Área: Invitación, editor compartido, Save the Date y hosts

- Doc dice "El sistema de traducciones … **no vive en este repo** … Este repo no llama a DeepL ni lee esas tablas" (`CLAUDE.md`, gotcha de traducciones; `docs/traducciones-i18n.md:11`) — código: `BuildPage.jsx` lee y hace **upsert** directo a `invitation_translations` (`:561-569`, `:586-590`, `:744-746`) y llama a la API de traducción de iattend-events (`translationApi.js:16-35`). No llama a DeepL directo ni toca `copy_bundles`/`copy_translations` (grep sin resultados) [Confirmado en código].
- Doc lista props de `LanguageSelector` como parte del editor (`docs/traducciones-i18n.md:37`) — código: solo se monta en `BuildContent` (legacy); el editor activo no tiene selector de idioma (`BuildPage.jsx:1036-1068` no pasa `languagePicker` ni `onAddLanguage`).
- Doc: publicar va por `publish_invitation`, "no por un UPDATE directo a `invitations.data`" (`CLAUDE.md`; `docs/historial-versiones.md:17-26`) — código: `persistGenerals` hace UPDATE directo de `data` completa (`BuildPage.jsx:487-490`), y el modo "Escribir" de admin usa `PATCH /api/invitation/update-data` sin versión (`:756`).
- `docs/historial-versiones.md:39` cita `BuildPage.jsx:591` para el RPC — hoy está en `BuildPage.jsx:763`.
- Doc: hosts deben aceptar solo `ev.source === iframeRef.current.contentWindow` (`CLAUDE.md`, gotcha "Hosts de vista previa por iframe") — código: solo `SideEventHost.jsx:90` lo hace; `ReactHost.jsx:163` y `SaveTheDateHost.jsx:62` filtran solo por origin.
- Doc: "Editor de escritorio … ya no hay `ButtonsMenu` ni `BuildMenu`" (`CLAUDE.md`) — correcto en escritorio, pero siguen importados en `BuildPage.jsx:9-11` (fallback) y vivos en `/preview`.
- Comentario interno contradictorio: `EditorWorkspace.jsx:49-50` dice "En celular sigue el editor de antes (BuildMenu + BuildContent)"; las líneas `:51-53` y `BuildPage.jsx:1072` muestran que el celular usa `EditorWorkspace movil`.
- Variables de entorno (`CLAUDE.md`) no listan `VITE_IATTEND_EVENTS_URL`, que usan los tres hosts y `translationApi.js:4`.
- Tabla de rutas (`CLAUDE.md`) omite `/dashboard/savethedate` y `/save-the-date` (`AppRouter.jsx:77`, `:99`).
- Riel agrupado: `CLAUDE.md` dice Gestión = (Imagen del link, Pase digital) — código: Gestión = `info` (solo PDF), `link`, `wallet` (`EditorWorkspace.jsx:84-88`) (menor; el doc lo describe en otra viñeta).
- `docs/invitacion-pdf.md:29` describe archivos `p01-1.webp` + `pdf.json`; la misma doc (`:23`) y el código (`convertirPdf.js:45`, `pdfsSubidos.js:16-18`) usan conversión 2 con `v2-<marca>-…` y `pdf-v2.json` (inconsistencia interna del doc).
- `docs/traducciones-i18n.md` y los helpers asumen `itinerary.items` / `family.personas`; el dato real es `itinerary.object` / `people.personas` (ver C).

---

### 9.6 Área: Invitados, mesas, WhatsApp, ventas, prospectos, header

1. Doc dice "`@dnd-kit/*`… el único uso real hoy es en `BuildDestinations.jsx`" (`CLAUDE.md`, Stack) y `docs/prospectos-tablero.md:44-48` dice que ProspectosBoard + BuildDestinations son los únicos — código: también lo usan `src/modules/SideEvents/StickersPop.jsx`, `ItinerarioPop.jsx`, `Formularios/PreguntasTab.jsx`, `Acceso/AccesoPanel.jsx`, `Workspace/PatrocinadoresPanel.jsx`, `Workspace/SideLayers.jsx`, `Invitation/Pdf/PdfLayers.jsx`, `PageSections/ModuleLayers.jsx`, `ModuleOrder.jsx` (grep `@dnd-kit`).
2. Doc dice "Importar con Lia (Excel) es solo PRO… un Pop no lo tiene (`sinExcel`, ni en el menú '•••')" (`CLAUDE.md`, Importar invitados) — código: el Pop monta `GuestAddTiles` **sin** `sinExcel`, con `plan={popFree ? 'free' : 'pro'}` y `bloqueoPlus={popFree}` (`src/modules/SideEvents/SideEvents.jsx:1639-1640`): un Pop+ sí tiene Excel (lo que coincide con otro párrafo de CLAUDE.md, "en un Pop Plus el Excel con Lia sí funciona"; CLAUDE.md se contradice a sí mismo).
3. Doc dice que `GuestsCRUD` lo usan "invitados de la boda, side events / Pop, Save the Date e importación" (`CLAUDE.md`, Panel de agregar / editar invitado) — código: el importador no lo usa; consumidores reales `GuestsPage`, `SideEvents`, `SaveTheDatePage` (grep `GuestsCRUD`).
4. Doc dice que `SupportTicketModal` manda el correo con `POST /api/mail/send-mail` (`docs/rediseno-gestion-invitados.md:216-222`) — código: `POST /api/support/tickets` (`SupportTicketModal.jsx:102`). CLAUDE.md sí está al día.
5. Doc dice que el sistema de columnas se eliminó incluyendo `handleMessageStatus` y `renderReminderButton` (`docs/rediseno-gestion-invitados.md:103-105`) — código: correcto que no existen, pero quedan comentarios que los citan (`GuestsPage.jsx:124,306,1416`).
6. Doc lista los endpoints de ventas sin `POST /api/ventas/:id/enviar`, ni `enviar_despues`, `precio_personalizado`, `por_enviar` (`docs/ventas.md:72-85,96`) — código: existen (`salesApi.js:59-60`, `VendorNewSale.jsx:223,235,247`, `VendorPanel.jsx:90`).
7. Doc: "No volver a hardcodear '300 créditos' / precios; lo incluido vive en la tabla `plans`" (`CLAUDE.md`, gotchas de planes) — código: `/sales` tiene `DEFAULT_PRICE = { PRO: 3999, Lite: 2899 }` hardcodeado y solo ofrece PRO / Lite (`VendorNewSale.jsx:24,571`).
8. Doc: el envío "individual, lote y reenvío" usa `invitation_retry`; "ya no se usan `invitation_v2` / `invitation_deadline`" (`CLAUDE.md`) — código: correcto para invitación, pero el recordatorio individual sigue mandando la plantilla `reminder` por `POST /api/whats/reminders`, ruta distinta a la del panel (`GuestsPage.jsx:1121-1187`). `docs/recordatorios.md` solo documenta el lote (`:15`).
9. Doc: Recordatorios "se abre desde el botón Recordatorios del header, sin paso propio en la escalera" (`CLAUDE.md`) — código: coincide (no está en `STEP_DEFS`), pero también se abre desde la barra de selección (`sendSelectionAsReminder`, `GuestsPage.jsx:1680-1686`) y es un tab `recordatorios` de `Tabs` (`:3301`).
10. Doc: lista de env vars (`CLAUDE.md`) no incluye `VITE_IATTEND_EVENTS_URL` (`WhenToSend.jsx:16`).
11. Doc: el "Panel de mesa" con vista vertical (400 px) / horizontal (760 px) recordada en `iattend_panel_mesa_vista` (`CLAUDE.md`) — código: coincide; el valor por omisión sin nada guardado es horizontal (`TablePanel.jsx:58`) [detalle no documentado].
12. Doc: "Dentro de `/dashboard/*`, suscribirse vía `useDashboardRealtime().subscribe`" (`CLAUDE.md`) — código: el área lo respeta; el mapa de mesas no se suscribe a nada (edición en dos pestañas no se refleja) — no es contradicción, es hueco.
13. Doc: header — "candado de acceso sale en PRO y Paperless, contador de pases en Lite y PRO" (`CLAUDE.md`) — código coincide (`Header.jsx:262-268`), **pero** GuestsPage tiene su propio público/privado en el menú ⋯ que escribe `invitations.type` directo con anon key (`GuestsPage.jsx:575-590`), justo lo que Header evita porque "con la anon key… no se guardaba" (`Header.jsx:327-330`).
14. `docs/seating-chart-v2.md:25,71` menciona RPCs `get_guests_without_table` / `get_tables_occupancy` / `assign_guest_table` y "RPC de asignación en lote pendiente" — código: ninguna RPC de mesas se llama desde el front; todo son UPDATE por fila (`asientos.js:54`, `useTableHistory.js:53` "no hay RPC de escritura en lote").

---

### 9.7 Área: Admin (/admin, labs, guards)

- CLAUDE.md (Estructura) dice que el contenido de Admin vive en `sections/` "EventosSection, UsuariosSection, VentasSection, HerramientasSection, ColaboradoresLeads" — `HerramientasSection.jsx` y `ColaboradoresLeads.jsx` **no existen**; hoy son `LaboratorioSection.jsx` e `InteresadosSection.jsx` (`AdminLayout.jsx:20,28`) [Confirmado en código].
- CLAUDE.md: "`Admin/SalesAdminPage.jsx` ← panel de ventas/vendedores dentro de Admin" — está muerto; Ventas = `VentasSection` → `IngresosSection`/`StripeSection`/`PreciosSection`, Vendedores = `VendedoresSection` (`AdminLayout.jsx:549-564`) [Confirmado en código].
- CLAUDE.md: "`Admin/AdminPage.jsx + AdminLayout.jsx` ← shell" — correcto, pero AdminPage solo importa un CSS muerto (`AdminPage.jsx:1`) [Confirmado en código].
- CLAUDE.md (gotcha Pops gratis de clientes): "Admin → Usuarios › Clientes asigna Pops gratis a cualquier cliente (columna 'Pops gratis' y campo en su editor)" — el código dice "Ya no hay Pops gratis" y Clientes tiene columnas Tipo/Eventos/Plan/Pops+ prueba (`UsuariosSection.jsx:68-70,169-171`). El propio CLAUDE.md luego dice "Admin ya no tiene columnas ni campos de Pops gratis" (contradicción interna) — y **Vendedores sí** sigue asignando Pops gratis (`VendedoresSection.jsx:11-14,87,108-115`) [Confirmado en código].
- CLAUDE.md: "Usuarios (una ruta por rol: clientes, planners, vendedores, admin, mkt, test)" y "Solo el dueño: Ventas, Usuarios › Vendedores, Buzón › Reviews, Configuración › Planes y el recuadro 'Saldo en Stripe' de Hoy" — coincide (`AdminLayout.jsx:43-47`, `HoySection.jsx:94-95`) [Confirmado en código]. Matiz no documentado: Hoy muestra ingresos, meta y saldo por cobrar a **cualquier** admin (`HoySection.jsx:123-128,331-353`), y Analítica › Perfil lee `/api/admin/ventas` (`AnaliticaPromedio.jsx:141`) [Confirmado en código].
- CLAUDE.md: "en el backend `validarDuenio` cierra `/api/admin/stripe/resumen` y `/api/admin/plans`" — el front solo lo comenta para stripe (`stripeAdminApi.js:12`); `plansAdminApi.js` no dice nada [Sin confirmar].
- CLAUDE.md: "Analítica… Hoy, Ventas y cada pestaña de Analítica son una sola pantalla sin scroll (~718–756 px)" — no verificable sin render [Sin confirmar].
- CLAUDE.md (tabla de rutas): `/admin` "protegido por AdminHOC" — correcto; las rutas `/admin/texture-lab`, `/admin/font-lab`, `/admin/gift-brand-lab` y `/tablero` no aparecen en la tabla de rutas de CLAUDE.md (`AppRouter.jsx:114-140`) [Confirmado en código].
- CLAUDE.md: "No volver a hardcodear '300 créditos'" — `analiticaCalculos.js:182-185` mantiene `CREDITOS_INCLUIDOS_PRO = 300` como respaldo cuando falta `credits_included` (documentado en el comentario) [Confirmado en código].
- `docs/admin-panel-navegacion.md` (entera): describe sidebar de 4 secciones (Eventos/Usuarios/Ventas/Herramientas), campana en barra superior, `HerramientasSection`, `ColaboradoresLeads`, `SalesAdminPage` con props `forcedView`/`hideToggle` — todo obsoleto; hoy: rail 4 grupos + Configuración, Buzón como ruta, SUBTABS en topbar (`AdminLayout.jsx:55-146`) [Confirmado en código].
- `docs/ventas.md:14,110` dice que el dashboard admin de ventas está en `/admin/sales` con `SalesAdminPage` — no hay ruta `/admin/sales` (`AppRouter.jsx:105-140`); es `/admin?tab=ventas` [Confirmado en código]. `docs/ventas.md:115,191` sitúa comisiones y la regla de Paulina en `SalesAdminPage.jsx`; hoy viven en `ventasCalculos.js:30-35` (`VENDEDOR_ESPECIAL_ID`) [Confirmado en código].
- `docs/catalogo-invitaciones.md:17,29,76` dice `?tab=herramientas` y `HerramientasSection.jsx` registra el subtab — hoy `LaboratorioSection.jsx:14,240,521` (el link legado sigue funcionando por `RUTAS_LEGADAS`) [Confirmado en código].
- `docs/labs-texturas-fuentes.md:30,70` ubica los labs en "sección Herramientas" — hoy "Laboratorio" [Confirmado en código].
- `docs/reviews-feedback.md:88` dice sección "Feedback" en el sidebar "entre Ventas y Herramientas" — hoy es Buzón › Reviews, solo dueño (`AdminLayout.jsx:44,579-580`) [Confirmado en código].
- `PlanesSection.jsx:12-13` dice que la tarjeta de pricing es "/about/pricing en iattend-next" y `:22` + `DescriptionEditor.jsx:25` usan `https://iattend.site` como landing; el brief dice landing = iattend-next en iattend.mx y iattend.site = este dashboard [Sin confirmar, inconsistencia de dominio].

---

### 9.8 Área: Design system y documentación (transversal)

#### H.1 `CLAUDE.md` — Stack técnico
- Doc dice "Tipografías cargadas en `index.html`: Plus Jakarta Sans, Work Sans y JetBrains Mono" (`CLAUDE.md:9`) — código carga 11 familias de Google + 7 self-hosted (`index.html:35,40`; `src/styles/index.css:5-90`). **[Confirmado en código]**
- Doc dice `react-icons` aparece "ej. `Payment/functions.js`" (`CLAUDE.md:10`) — `src/components/Payment/functions.js` no importa react-icons (solo axios y authHeaders, l.1-2). **[Confirmado en código]**
- Doc dice Lucide "20px estándar" (`CLAUDE.md:10`) — 20px es minoritario (62 de ~1 300 `size=`). **[Confirmado en código]**
- Doc dice `@dnd-kit`: "el único uso real hoy es en `BuildDestinations.jsx`" (`CLAUDE.md:14`) — se usa en 15 archivos: ProspectosBoard, StickersPop, ItinerarioPop, Acceso/AccesoPanel, PatrocinadoresPanel, SideLayers, Formularios/PreguntasTab, Pdf/PdfLayers, ModuleLayers, ModuleOrder, SortableThumbs, BuildDestinations, ModuleStyle, Editor/LayersPanel, EditorCatalogLab. (El propio CLAUDE.md:217 ya dice que PatrocinadoresPanel usa @dnd-kit.) **[Confirmado en código]**
- Doc dice `chart.js` "gráficas del dashboard" (`CLAUDE.md:15`) — se usa en `GuestsPage.jsx` y en Admin (`adminCharts.js`, Analítica*, `SalesAdminPage.jsx` muerto), no en `DashboardPage`. **[Confirmado en código]** (que DashboardPage no lo use: [Inferido], grep sin resultado)
- Doc dice `leaflet` — mapas de ubicación (`CLAUDE.md:20`) — único importador `components/Invitation/MapComponent.jsx`, sin importadores. **[Confirmado en código]**
- Doc no lista dependencias reales: `exceljs`, `file-saver`, `pdfjs-dist`, `marked`, `html2canvas`, `react-resizable` (sí se mencionan sueltas en gotchas, salvo `file-saver` y `react-resizable`); y no dice que `openai` está en package.json sin uso. **[Confirmado en código]**
- Doc dice "solo `@types/react`" (`CLAUDE.md:8`) — también `@types/react-dom` (`package.json` devDependencies). Menor. **[Confirmado en código]**
- Doc dice `npm run build` es solo build — el script es `vite build && node scripts/og-pages.mjs` (`package.json` scripts); `scripts/og-pages.mjs` no está documentado. **[Confirmado en código]**

#### H.2 `CLAUDE.md` — Estructura de carpetas
- Doc dice `/locales/{es,json}.json` (`CLAUDE.md:93`) — son `src/locales/es.json` y `src/locales/en.json` (5 204 líneas c/u). Typo. **[Confirmado en código]**
- Doc dice `/hooks/customHook.js ← hook legacy de fetch (weather API)` (`CLAUDE.md:92`) — existe pero solo lo usa la cadena muerta (G.1); `src/hooks/` también tiene `usePlans.js`, `useAppSetting.js`, `useGiftBrands.js`, no listados. **[Confirmado en código]**
- Doc dice `Admin/SalesAdminPage.jsx ← panel de ventas/vendedores dentro de Admin` (`CLAUDE.md:63`) — 0 importadores; lo reemplazaron `sections/VendedoresSection.jsx`, `VentasSection.jsx`, `ventasCalculos.js`. **[Confirmado en código]**
- Doc dice "contenido real vive en Admin/sections/ (EventosSection, UsuariosSection, VentasSection, HerramientasSection, ColaboradoresLeads)" (`CLAUDE.md:61`) — `HerramientasSection.jsx` y `ColaboradoresLeads.jsx` no existen; hay ~35 secciones (Hoy, Analítica*, Laboratorio, Planes, Precios, Recordatorios, Stripe, Onboarding, Notificaciones, Interesados, Ingresos, Vendedores…) en `src/pages/Admin/sections/`. **[Confirmado en código]**
- Contextos: doc lista Lia/App-Auth/Antd/DashboardRealtime/Textures/VendorSession (`CLAUDE.md:103`) — faltan `FontsProvider` (`src/context/FontsContext.jsx`) y `SessionBridge` (`src/context/SessionBridge.jsx`), montados en `src/IAttend.jsx:15-19`. **[Confirmado en código]**
- Faltan carpetas reales en el árbol: `src/modules/{Editor,Prospectos,SaveTheDate}`, `src/pages/{PlannerEvent,Precios,Funciones,Success,FeatruesPage.jsx}`, `src/router/RequireSalesOrAdmin.jsx`, `src/lib/authHeaders.js`, `src/helpers/roles.js`, y en `/components`: AISiri, BottomSheet, FeedbackPrompt, IslaLia, LanguageSelector, MobileFields, PinCodeInput, PlannerDashboard, PopSticker, PopsLogo, PopsOnboarding, TableroAzul, WhenToSend. Y lista como vivos `CustomButton/`, `UserPopUp/`, `Plans/` (muertos). **[Confirmado en código]**
- Doc dice `TexturesContext ← consumido por el Texture Lab y el builder` (`CLAUDE.md:49`) — `useTextures` lo usan ToolPanels, ModuleBar, ModuleStyle, BuildGenerals y `pages/Board/PlannerLayout.jsx` (craft); TextureLabPage lee la tabla directo (`from('textures')`). Matiz. **[Confirmado en código]**

#### H.3 `CLAUDE.md` — Rutas
Tabla (`CLAUDE.md:112-133`) vs `src/router/AppRouter.jsx`:

| Ruta en código | Línea | En la tabla de CLAUDE.md |
|---|---|---|
| `/dashboard/guests/import` → `GuestsImportPage` | 75 | No (solo mencionada en l.256) |
| `/dashboard/savethedate` → `SaveTheDatePage` | 77 | **No** |
| `/save-the-date` → `SaveTheDatePage demo` (+ rewrite a `save-the-date.html` en vercel.json y OG en scripts/og-pages.mjs) | 99 | **No** |
| `/onboarding-preview` → `OnboardingPreviewPage` | 95 | **No** |
| `/login-pops-preview` (solo `import.meta.env.DEV`) | 97 | No (mencionada en l.272) |
| `/sales` → `SalesApp` (sin guard en el router; sesión de vendedor propia) | 112 | No (mencionada l.193/263) |
| `/tablero` → `ProspectosPage` con `RequireSalesOrAdmin` | 114-119 | **No** |
| `/admin/texture-lab` → `TextureLabPage` (AdminHOC) | 121-126 | **No** |
| `/admin/font-lab` → `FontLabPage` (AdminHOC) | 128-133 | **No** |
| `/admin/gift-brand-lab` → `GiftBrandLabPage` (AdminHOC) | 135-140 | **No** |

Sí coinciden: `/`, `/invitations`, `/scanner`, `/dashboard`, `/dashboard/{build,guests,side,photowall,success}`, `/features`, `/login`, `/crear-pop`, `/linktree`, `/legal`, `/funciones(/:tema)`, `/luma` (sigue, l.92 → `Lia`), `/preview`, `/checkout`, `RUTA_CATALOGO` = `'/precios/n26b3coei7jj2yc0'` (`src/pages/Precios/catalogoPrecios.js:15`), `/comprar/:clave`, `/admin`, `/*`. **[Confirmado en código]**
Guard: `AdminHOC` solo lee `localStorage.session.user.role === 'Administration'` (`src/router/AdminHOC.jsx:5-10`) → check de rol solo en cliente (ver I).

#### H.4 `CLAUDE.md` — Variables de entorno
- Falta `VITE_IATTEND_EVENTS_URL` (`CLAUDE.md:159-164`) — usada en `src/components/Host/ReactHost.jsx:7`, `SaveTheDateHost.jsx:4`, `SideEventHost.jsx:4` (fallback `https://www.iattend.events`). **[Confirmado en código]**
- `import.meta.env.DEV` también se usa (rutas dev, 4 lugares). **[Confirmado en código]**
- Uso real: `VITE_API_URL` 80 refs, `VITE_SUPABASE_URL` 2, `VITE_SUPABASE_ANON_KEY` 1, `VITE_SPOTIFY_CLIENT_ID`/`SECRET` 1 c/u (`src/helpers/services/spotify.js:11-12`). **[Confirmado en código]**

#### H.5 `CLAUDE.md` — Gotchas y Pendientes
- "Supabase se llama directo desde ~20 componentes" (`CLAUDE.md:168`) — **98 archivos** importan `lib/supabase`. **[Confirmado en código]**
- "`src/services/apiWeather.js` tiene una API key… queda expuesta en el bundle" (`CLAUDE.md:175`, `:279`) — la llave sigue en `src/services/apiWeather.js:7`, pero el archivo solo es alcanzable desde código muerto (G.1); el build local (`dist/`, 2 dic) no contiene `openweathermap`. Sigue en el repo/historial git, no en el bundle. **[Confirmado en código]** (bundle verificado solo en el `dist/` local)
- "`apiInvitation.js` y `apiLogin.js`… sin usar de forma consistente" (`CLAUDE.md:170`, `:280`) — no se usan en absoluto (0 imports). **[Confirmado en código]**
- "TODO en `RegalaIAttend.jsx:129`" (`CLAUDE.md:278`) — sigue en la línea 129. **[Confirmado en código]** (correcto)
- "Sin suite de tests" (`CLAUDE.md:282`) — correcto, no hay script `test`. **[Confirmado en código]**
- "Editor de Pops en el estilo elegido… el estilo se cambia ahí mismo con `PopsTemaSwitch enLinea` en la barra de arriba" (`CLAUDE.md:261`) — `SELECTOR_ESTILO_EDITOR = false` lo oculta (`src/modules/SideEvents/SideEvents.jsx:107-109`, "oculto por ahora"). **[Confirmado en código]**
- "No volver a usar el `Slider` de antd" (CLAUDE.md, Sliders) — se cumple: los tres `<Slider>` restantes son alias de `Deslizador` (`QRHandler.jsx:2`, `MobileFields.jsx:3`, `BuildMenu.jsx:4`). **[Confirmado en código]** (correcto)
- Reviews "Ahora no… nada escribe esos campos" (`CLAUDE.md:283`) — correcto para escritura; `useFeedbackTrigger.js:18` sí **lee** `status === 'skipped'`/`skipped_at`. Matiz. **[Confirmado en código]**
- ESLint (`CLAUDE.md:107`) y puerto 3000 strictPort — correctos (`eslint.config.js:26-29`, `vite.config.js:22-23`). **[Confirmado en código]**
- `vercel.json` redirects (`CLAUDE.md:31`) — correcto; además hay rewrite `/save-the-date → /save-the-date.html` no mencionado. **[Confirmado en código]**

#### H.6 Markdown de la raíz

| Archivo | Último commit | Estado | Contradicciones |
|---|---|---|---|
| `README.md` | 2026-02-11 | **Obsoleto** (plantilla de Vite) | Dice "React Compiler is enabled" — `vite.config.js:20` solo usa `react()` sin babel-plugin-react-compiler [Inferido]; no describe I attend |
| `AGENTS.md` | 2026-08-02 | **Obsoleto** (copia vieja de CLAUDE.md) | Ruta de la skill `.Codex/skills/…` (no existe; es `.claude/skills/`); dice `@dnd-kit` = "drag & drop de mesas/asientos" (las mesas no lo usan); menciona `pages/Luma/` (no existe); tabla de rutas aún más corta (sin `/crear-pop`, `/funciones`, `/comprar`, precios…); mismas env vars sin `VITE_IATTEND_EVENTS_URL` |
| `PRICING_LIA_ACTIVA.md` | 2026-08-24 | **Propuesta no implementada** | "Lia Activa" ($4,999 / add-on $1,299, créditos ilimitados) — 0 coincidencias de `lia activa`/`liaActiva`/`lia_activa` en `src/` |
| `RECORDATORIOS_FASE1_CIERRE.md` | 2026-08-22 | **Histórico / parcialmente superado** | Describe recordatorio individual `POST /api/whats/reminders`; hoy existe además el lote `POST /api/whats/reminders/bulk` (`GuestsPage.jsx:1648`, `SideEvents.jsx:1038`) y el banco `reminder_templates` (ver `docs/recordatorios.md`). El individual sigue en `GuestsPage.jsx:1184`, `SideEvents.jsx:750` |
| `RESUMEN_SESION_2026-08-19.md` | 2026-08-22 | **Histórico** (bitácora de sesión) | Nada que mantener; mover a docs/historico o borrar |

#### H.7 `supabase-*.sql` de la raíz (migraciones sueltas, fuera de `iattend--backend/migrations`)

| Archivo | Qué hace | ¿Sigue aplicando en el código? |
|---|---|---|
| `supabase-event-feedback-migration.sql` (08-14) | Crea `event_feedback` + RLS **anon select/insert/update `using (true)`** + `grant select on invitation_versions` (l.92) | Sí: `components/FeedbackPrompt/useFeedbackTrigger.js`, `pages/Admin/feedbackAdminApi.js`. Riesgo: update anónimo sin restricción (l.69-73) [Confirmado en código ·en el SQL; estado real en la base: S] |
| `supabase-fonts-migration.sql` + `supabase-fonts-patch-source-and-seed.sql` (08-02) | Tabla `fonts` + seed | Sí: `context/FontsContext.jsx`, `pages/Admin/FontLabPage.jsx` |
| `supabase-fonts-usage-rpc.sql` (08-02) | RPC `get_font_usage()` con grant a anon | **No se llama** desde `src/` (0 resultados de `font_usage`) [Confirmado en código] |
| `supabase-seating-chart-v2-migration.sql` (08-27) | `tables` (columnas) + `layout_elements` con GRANT a anon | Sí: `modules/GuestManagement/Tables/TablesPage.jsx` |
| `supabase-storage-assets-policy.sql` (07-23) | Policies insert/update/delete en bucket `assets` para authenticated | Sí: `pages/Admin/TextureLabPage.jsx`, `helpers/services/uploadImage.jsx` |
| `supabase-textures-migration.sql` / `-fix-urls.sql` (07-23) | Tabla `textures` + seed + URLs | Sí: `context/TexturesContext.jsx`, `TextureLabPage.jsx`, `sections/LaboratorioSection.jsx` |

**[Inferido]** Son migraciones ya aplicadas una vez; conviene moverlas a `iattend--backend/migrations/` (donde viven todas las demás) para que no parezcan pendientes.

#### H.8 `docs/*.md` — vigencia (último commit + archivos citados que ya no existen)

| Doc | Último commit | Veredicto | Evidencia |
|---|---|---|---|
| `admin-panel-navegacion.md` | 07-26 | **Obsoleto** | Sidebar de 4 secciones con `HerramientasSection.jsx`/`ColaboradoresLeads.jsx` (no existen); el admin actual es el rail de CLAUDE.md "Admin Reorganización" |
| `ventas.md` | 07-22 | **Parcial/obsoleto** | Panel admin en `SalesAdminPage.jsx` (muerto); no cubre "Enviar después"/precio personalizado |
| `catalogo-invitaciones.md` | 09-03 | Parcial | Cita `sections/HerramientasSection.jsx` (no existe) |
| `guest-management.md` | 08-24 | **Superado** | Él mismo se marca "Parcialmente superado" (l.7); columnas eliminadas (ver `rediseno-gestion-invitados.md:104`) |
| `side-events.md` | 08-27 | **Obsoleto** | "Tabs por estado" de SideEvents; hoy Pasos/Compacta + workspace |
| `rediseno-side-events.md`, `rediseno-editor-side-events.md` | 09-12 / 09-14 | Histórico | Editor "story" del celular, hoy reemplazado (`EDITOR_MOVIL_NUEVO = true`) |
| `rediseno-gestion-invitados.md` | 08-24 | Vigente en lo esencial | Referencias existen |
| `editor-workspace.md`, `entorno-edicion.md` | 11-01 / 11-27 | Histórico por etapas (lo dicen ellos) | Citan `MediaPanel.jsx`, `MomentIconPanel.jsx`, `SectionsPanel.jsx`, `src/styles/modules.css` (no existen en este repo) |
| `labs-texturas-fuentes.md` | 08-24 | Parcial | Cita `src/helpers/services/textures.js` (no existe) |
| `seating-chart-v2.md` | 09-12 | Parcial | Cita `AlignMenu.jsx` (no existe; `SHOW_ALIGN_ISLAND = false`) |
| `editor-movil-invitacion.md` | 11-01 | Vigente salvo ref | Cita `styles/modules.css` (no existe) |
| `historial-versiones.md`, `reviews-feedback.md`, `timezones-wall-clock.md`, `traducciones-i18n.md`, `mapa-mesas-fix.md`, `prospectos-tablero.md`, `dashboard-movil.md`, `builder-piezas-menores.md` | 08-24…10-10 | Vigentes (todas sus refs existen) | — |
| `auditoria-rls-supabase.md` | 11-01 | Diagnóstico (no aplicado, fecha 10-15) | Revisar contra estado actual de RLS |
| `sistema-diseno-editor.md`, `invitacion-pdf.md`, `save-the-date.md`, `dibujar-invitacion.md`, `editor-movil-pop.md`, `editor-side-events-workspace.md`, `meses-sin-intereses.md`, `recordatorios.md`, `pops-producto.md`, `editor-pops-planes-paso0.md` | 11-01…12-01 | **Vigentes** | Refs faltantes solo son de `iattend--backend` |
| `docs/funciones/01…12 + README` | — | Vigentes (fuente de `/funciones`) | — |

---

## 10. Pendientes y riesgos

### 10.1 Vista general priorizada

**Críticos (seguridad / datos)**

1. **Lector `/scanner`**: lista **todas** las invitaciones con `id, name, user_email` y todos los Pops con la anon key (`src/pages/Scanner/ScannerPage.jsx:114-115`). La "clave" de una invitación son los 4 primeros caracteres de su id (`:299`), que esa misma consulta devuelve. Con `?id=` en la URL carga invitados y mesas sin pedir clave (`:244-262`) y marca llegadas escribiendo `guests` directo (`:219,239`). [Confirmado en código; qué deja pasar RLS: Sin confirmar]
2. **Secretos en el bundle**: `VITE_SPOTIFY_CLIENT_SECRET` (`src/helpers/services/spotify.js:12`) y llaves de Google Maps fijas (`src/modules/SideEvents/AddressAutocomplete.jsx:3`, `src/helpers/assets/functions.js:216`, `src/components/Invitation/StaticMap.jsx:8,32`). La de OpenWeather (`src/services/apiWeather.js:7`) está en el repo, pero en código muerto. [Confirmado en código; si las llaves de Google tienen restricción por dominio: Sin confirmar]
3. **Datos personales versionados**: `src/modules/GuestManagement/insertguests.js` trae nombres y teléfonos de invitados reales; `TEST_EMAILS` y el correo del dueño (`CORREO_DEL_DUENIO`) viajan en el bundle. [Confirmado en código]
4. **Créditos y campos de pago escritos desde el navegador**: el front lee `invitations.credits`, resta y escribe el resultado (`modules/GuestManagement/GuestsPage.jsx:1008-1050,1543-1566`; también en side events de boda y en Pops si falta la RPC `consume_side_event_credits`). Hay riesgo de carrera entre pestañas y de que un usuario edite sus propios créditos si RLS lo permite. [Confirmado en código / RLS: Sin confirmar]
5. **Guards solo en el cliente**: `AdminHOC`, `RequireSalesOrAdmin`, "solo el dueño" (`pages/Admin/AdminLayout.jsx:40,178`) y "Ver como" leen `localStorage`. `/dashboard/*` no tiene guard. Varias rutas `/api/admin/*` (ventas, vendedores, gastos fijos, pagos) no muestran un cierre por dueño del lado del backend. [Confirmado en código / backend: Sin confirmar]
6. **Lecturas masivas con la anon key**: el admin trae `profiles select *` e `invitations select *` completos; el Header y `NewInvitationDrawer` bajan todos los `invitations.name` para validar URLs (`modules/Header/Header.jsx:356,919`); `SupportTicketModal` lee `profiles`. [Confirmado en código]
7. **Sesión**: no hay `supabase.auth.signOut()` en todo `src/` (logout = `localStorage.clear()`, `src/context/AuthProvider.jsx:50`), y `init` lee claves (`logged`, `user`) que nadie escribe (`:8-12` vs `:31-37`). Por eso `SessionBridge` llama `POST /api/auth/ensure-account`, sin token, en cada arranque. [Confirmado en código]
8. **`event_feedback`** tiene una policy anon `update using (true)` en `supabase-event-feedback-migration.sql`. [Confirmado en el SQL del repo; si sigue así en producción: Sin confirmar]

**Altos (correctitud)**

9. Las traducciones no preservan itinerario ni familia: los helpers leen `itinerary.items` y `family.personas`, pero el dato real es `itinerary.object` y `people.personas` (`BuildPage.jsx:72-76,104-128`). [Confirmado en código]
10. Escrituras de `invitations.data` fuera de `publish_invitation`: `persistGenerals` y el PATCH de Administración, sin versión ni refresco de Wallet. [Confirmado en código]
11. Si `GET /api/side-events/:id/plan` falla, el editor trata el Pop como Plus; el backend sí rechaza al guardar (402). [Confirmado en código]
12. Probable bug en el flujo de Pops sin cuenta: `gratisPop` vale siempre 0, así que una cuenta de cliente nueva sin Pops queda en Weddings. Las acciones `guardar-pop`/`plus`/`crear` de `/crear-pop` y de la landing solo las procesa `PopsApp`, que entonces no se monta. [Inferido; falta probarlo en el navegador]
13. `useCuentaPlus` no revisa el vencimiento de la prueba y `usePlanPops` sí: una prueba vencida podría contar como Pops+ en `PlannerPopFlow`. [Inferido]
14. Borrar una mesa no limpia `guests.seat`; el número de mesa nueva se calcula en el cliente; el mapa de mesas no tiene Realtime. [Confirmado en código]
15. "Marcar leído" del buzón filtra solo por `from_phone`, no por invitación; los códigos de invitado se generan con `Math.random` en el cliente. [Confirmado en código]
16. `/sales` usa precios fijos `DEFAULT_PRICE = { PRO: 3999, Lite: 2899 }` (`modules/Sales/VendorNewSale.jsx:24`), en contra de la regla de leerlos de la tabla `plans`. [Confirmado en código]

**Mantenimiento**

17. Archivos gigantes: `SideEvents.jsx` (5 775 líneas, un componente con 4 ramas de render), `GuestsPage.jsx` (3 588), `SaveTheDatePage.jsx` (2 600), `TablesPage.jsx` (2 385). [Confirmado en código]
18. Sin suite de tests ni script `test`; varias reglas de react-hooks apagadas en ESLint. [Confirmado en código]
19. Muchas copias "gemelas" con iattend-events y el backend (tarjetasSide, fotosPortada, estilosBloque, patrocinadores, acceso, planPops, roles, textoElemento, pdfInvitacion…) sin un paquete compartido: cualquier cambio exige tocar 2–3 repos. [Confirmado en código: los comentarios de cada archivo citan su gemela]
20. Design system fragmentado (sección 7) y ~2 260 `style={{}}` inline. [Confirmado en código]
21. TODO explícito: `src/components/RegalaIAttend/RegalaIAttend.jsx:129` ("enviar regalo"). Funciones a medias: "Ahora no" de reviews, traducciones, Ideas, regalo. [Confirmado en código]

### 10.2 Área: Núcleo, componentes compartidos y páginas sueltas

#### TODO/FIXME
- `src/components/RegalaIAttend/RegalaIAttend.jsx:129` — `/* TODO: enviar regalo */` (botón sin acción) [Confirmado en código]. El equivalente `handleCheckoutGift` existe sin uso (functions.js:128).
- `src/components/Gift/GiftDrawer.jsx:222` — botón "Enviar" sin `onClick` (no marcado como TODO) [Confirmado en código].
- Único TODO/FIXME/HACK en el área (grep) [Confirmado en código].

#### Seguridad
1. **Spotify client secret en el bundle**: `VITE_SPOTIFY_CLIENT_SECRET` se usa en el navegador para client credentials (spotify.js:12,17) → cualquiera puede extraerlo. Mover el token al backend [Confirmado en código].
2. **API key de OpenWeather hardcodeada** (apiWeather.js:7) [Confirmado en código]; el consumidor probablemente ya no se renderiza [Inferido].
3. **API key de Google Maps hardcodeada** (helpers/assets/functions.js:216) — no documentada en CLAUDE.md [Confirmado en código].
4. **Guards de rol solo en cliente**: `AdminHOC` y `RequireSalesOrAdmin` leen `localStorage.session.user.role` (AdminHOC.jsx:6-10; RequireSalesOrAdmin.jsx:8-12). Editar localStorage abre la UI de `/admin`, labs y `/tablero`; la protección real depende de RLS y de `/api/admin/*` [Confirmado en código ·guard; I protección]. Hay 16 lecturas directas de `localStorage.session` y 14 comparaciones `role === 'Administration'` en src [Confirmado en código].
5. **`/dashboard/*` sin guard de ruta**: cualquiera con un `?id=` llega a las pantallas; todo queda en RLS (AppRouter.jsx:19-23) [Confirmado en código].
6. **Lector de pases (invitación)**: (a) `fetchEvents` lista **todas** las invitaciones con `id, name, user_email` con la anon key (ScannerPage.jsx:114) — si RLS lo permite, expone correos de clientes [Confirmado en código ·consulta; S alcance según RLS]; (b) la clave es los primeros 4 caracteres del uuid (ScannerPage.jsx:299) y solo se valida en `handleLogin`: con un link `/scanner?id=<uuid>` el efecto carga invitados y permite marcar llegadas sin pedir clave (ScannerPage.jsx:244-262) [Confirmado en código]; (c) escribe `guests.state/arrived_at` directo con la anon key (ScannerPage.jsx:219,239) [Confirmado en código]; (d) `BANNED_EMAILS` hardcodeados (:14) [Confirmado en código]; (e) `POST /api/wallet/bienvenida` sin auth (:203) [Confirmado en código].
7. **`POST /api/auth/ensure-account` sin token**: manda `userId`/`email` en el body (SessionBridge.jsx:34-38; saveTheDateDraft.js:132) — depende de que el backend valide [Sin confirmar].
8. **Logout sin `supabase.auth.signOut()`**: solo `localStorage.clear()` (AuthProvider.jsx:50); el refresh token no se revoca y el cliente en memoria conserva la sesión hasta recargar [Confirmado en código ·/ I].
9. **`event_feedback` upsert** y **`invitations.update(event_date)`/`save_the_dates`** directo desde el front con la sesión (useFeedbackTrigger.js:69; saveTheDateDraft.js:205-217) — dependen de RLS [Confirmado en código].
10. Paquete **`openai`** en dependencias sin uso — riesgo de que alguien lo use en el front con llave expuesta; eliminar [Confirmado en código].
11. `FuncionesPage` pinta HTML de `marked` con `dangerouslySetInnerHTML` (FuncionesPage.jsx:145); la fuente es el repo, riesgo bajo [C/I].
12. Subidas al bucket `assets` (texturas, marcas, onboarding) directo desde el navegador (uploadImage.jsx:82,438,468) — protección solo por políticas de Storage [C/I].

#### Bugs / comportamiento
- `logged`/`user` en `AppProvider.init` nunca se escriben → `logged=false` al recargar; `SessionBridge` llama `ensure-account` en **cada** arranque con sesión de Supabase (SessionBridge.jsx:27) [C/I].
- Idioma de la app no se puede cambiar desde la UI (i18n.js:11 y ningún writer de `lang`) [Confirmado en código].
- `set_invitation_id` despacha `types.userID`, que el reducer no maneja (AuthProvider.jsx:56; authReducer.js) [Confirmado en código].
- DashboardRealtime escucha 8 tablas completas sin filtro de fila (`postgres_changes` sin `filter`) y filtra en el cliente; además `console.log` por cada evento (DashboardRealtimeContext.jsx:98-110) → carga y ruido [Confirmado en código].
- `PhotoWall` solo escucha `INSERT`: borrados desde otra sesión no se reflejan en vivo (PhotoWall.jsx:58) [Confirmado en código].
- `DashboardPage.jsx:422` arma el link público con la ruta legacy `iattend.events/${type}/${slug}` [Confirmado en código].
- `LinkTree` depende de `invitations.mongo_id` con ids de Mongo viejos (LinkTree.jsx:18-31) [Confirmado en código].
- `index.html` con `lang="en"`, comentarios de CRA y un `<style>` fuera de `<html>` (index.html:2,17-33,62) [Confirmado en código].

#### Mantenimiento
- Archivos gigantes: `OnboardingWizard.jsx` 1379 l, `Underline.jsx` 1076 l (muerto), `Lia.jsx` 1023 l, `DashboardPage.jsx` 759 l, `ScannerPage.jsx` 677 l, `uploadImage.jsx` 612 l, `newInvitation.jsx` 570 l (casi todo muerto) [Confirmado en código].
- URL del proyecto Supabase hardcodeada en 11 archivos [Confirmado en código].
- Price ids duplicados entre `functions.js`, `PublishModal.jsx:78` y `catalogoPrecios.js` [Confirmado en código].
- Scanner sin i18n (textos en español fijos) mientras el resto usa `react-i18next` [Confirmado en código].
- Locales: 79 namespaces, 4733 claves en es y en, **paridad total** (0 faltantes en cualquier lado) [Confirmado en código].
- ESLint no atrapa deps de efectos (`exhaustive-deps` off) — varios efectos dependen de esto (p. ej. SessionBridge.jsx:65, ScannerPage.jsx:281) [Confirmado en código].

### 10.3 Área: Board (/invitations), app de Pops, planner, precios y checkout

**TODO/FIXME:** no hay en el área. Hay `console.log` sueltos en `InvitationsPage.jsx:299,317`.

**Bugs probables:**
- [Inferido, fuerte] Las acciones de entrada (`guardar-pop`, `plus`, `crear`) se pierden con una cuenta de cliente nueva sin Pops: queda forzada a Weddings y PopsApp no se monta (`PlannerLayout.jsx:139-160,606`, `PopsApp.jsx:159-192`). El flujo `/crear-pop` → crear cuenta → "Guardar" depende de esto.
- [Confirmado en código] `useCuentaPlus` no revisa `current_period_end` (`suscripcionPlus.js:31`); `usePlanPops` sí (`usePlanPops.js:67-68`). Una prueba vencida que siga en `trialing` contaría como Plus en `PlannerPopFlow`.
- [Confirmado en código] Ningún cliente puede llegar a "Comprar Pop" / "Pops gratis"; el modal `PopsOnboarding` ("Send a Pop") abre el flujo viejo `PlannerPopFlow`, que es otro flujo distinto de `MakeAPop`.

**Seguridad:**
- Rol leído del cliente: `isPlanner` (`InvitationsPage.jsx:53`), `esAdmin` (`PlannerLayout.jsx:109`, `PopsApp.jsx:74`, `PlannerEventDrawer.jsx:264`), Plus para Administration (`usePlanPops.js:69`), "Ver como" (`vistaPlanAdmin.js:17-30`), modo prueba (`modoPruebaPop.js:8-9`). Todo sale de `localStorage.session`. Afecta solo a la UI siempre que el backend y la RLS validen **[Sin confirmar]**.
- `CheckoutPage` manda `userId`/`userEmail` desde localStorage en el body (`CheckoutPage.jsx:153-154`). Si el backend confía en el body en vez de la sesión, alguien podría comprar a nombre de otra cuenta **[Sin confirmar]**.
- Lecturas directas con la sesión del usuario a `side_events_guests`, `pops_suscripciones`, `guests`, `tables`, `planner_notes`, `profiles`: dependen por completo de la RLS.
- `RUTA_CATALOGO` "secreta" viaja en el bundle (`catalogoPrecios.js:13-15`). IDs de Stripe y Payment Links públicos (es esperado, pero queda expuesto).
- La URL del proyecto Supabase y el id de la invitación demo están hardcodeados (`CheckoutPage.jsx:19,23`).
- Iframe del correo con `sandbox='allow-same-origin'` y HTML del backend (`MakeAPop.jsx:284-295`): sin scripts, riesgo bajo.

**Mantenimiento:**
- Unas ~10,000 líneas (jsx + css) de las generaciones viejas de Pops siguen en el bundle por un solo export (`StickerFlotante`).
- `PlannerLayout.jsx` (871 líneas) mezcla la lógica viva de Weddings con ramas muertas de Pops. Su CSS tiene 1963 líneas.
- Archivos CSS muy grandes: `PopsAppMisPops.module.css` (2055), `PopsAppInicio.module.css` (1930), `PopsApp.module.css` (1385).
- Regla de Plus duplicada en 3 lugares que no coinciden: `usePlanPops`, `useCuentaPlus` y el editor (`SideEvents.jsx`, vía `GET /plan`).
- El catálogo de precios es una foto a mano de Stripe: cualquier cambio en Stripe hay que copiarlo a mano.
- Hay dos flujos para crear un Pop (`MakeAPop` y `PlannerPopFlow`) con reglas y textos distintos.
- `PlannerEventDrawer` todavía tiene la tarjeta "Pop" con el badge de Pops gratis (`:153`).
- `CheckoutPage` repite la misma URL de video dos veces (`:22-25`).
- `useDesgloseEspacio` lista Storage recursivamente desde el navegador, hasta 1000 objetos por carpeta y 4 niveles (`:20,31`): con muchos archivos el conteo queda corto y la carga pesa.

### 10.4 Área: Editor de side events y Pops (modules/SideEvents)

- TODO/FIXME: ninguno real en el área (las dos coincidencias son la palabra "TODO/TODOS" en español, `componerPortada.jsx:10`, `SideEvents.jsx:274`) **[Confirmado en código]**.
- **Llave de Google Maps escrita en el código** (`AddressAutocomplete.jsx:3`), expuesta en el bundle. CLAUDE.md no la menciona en gotchas **[Confirmado en código]**.
- **Créditos manipulables desde el cliente**: en side events de boda, `onUpdateCredits` / `onReserveCredits` hacen select y luego `update({credits})` sobre `invitations` con la anon key (`SideEvents.jsx:950-975`, `:2741-2785`). Hay condición de carrera y, según RLS, alguien podría ponerse cualquier saldo. En un Pop pasa lo mismo si falta la RPC **[Confirmado en código]** (el impacto depende de RLS **[Sin confirmar]**).
- Otras escrituras directas con la anon key que dependen de RLS: `side_events_guests` (insert y update de `state`), `side_events.type`, `rsvp_deadline`, `legacy_link_enabled` (su comentario dice "no se deshace", pero solo lo impide RLS o un trigger **[Sin confirmar]**), `side_event_acceso` y `forms` **[Confirmado en código]**.
- El guard de Pops en el cliente (`puedeGestionarPop`) lee `profiles.role`. Su comentario dice que la protección real es RLS (`SideEvents.jsx:2170-2171`) **[Confirmado en código]**.
- Si `GET /plan` falla, el Pop queda como Plus (`:446`). El backend sigue validando al guardar (402) **[Confirmado en código]**.
- `/crear-pop` sin sesión: lo que se sube va a `flash-prueba` y puede fallar por RLS (lo dice CLAUDE.md; el código no lo maneja aparte) **[Sin confirmar]**.
- Mantenimiento: `SideEvents.jsx` tiene 5 775 líneas en un solo componente, con ~850 líneas muertas. Hay `useState` declarados a mitad del render (p. ej. `:2804`, `:3451`, `:3465`), que funcionan porque los `return` tempranos van al final, pero son frágiles. `dayjs.locale('es')` se ejecuta en cada render (`:2239`). `SideCanvas.jsx` tiene 1 848 líneas. Las constantes `DEFAULT_SOMBRA_TITULO`, `VELO_INICIAL` y `DEFAULT_SOMBRA_DETALLES` están en `SideEvents.jsx:176-182`, `Workspace/SideBars.jsx:29-31` y `Workspace/SidePanels.jsx:27`. Muchas reglas tienen gemela en iattend-events o el backend (`planPops`, `tarjetasSide`, `fotosPortada`, `estilosBloque`, `acceso`, `patrocinadores`, `datosAsistentes`, `ItinerarioWidget`, `EfectosCapa`) y hay que sincronizarlas a mano **[Confirmado en código]**.
- Respaldos temporales pendientes de quitar: UPDATE directo en `guardarSideEvent.js:26-27` (tras `2026-11-23d`), columna `acceso` (`SideEvents.jsx:2373-2375`) y select + update de créditos (`:955+`) **[Confirmado en código]**.

### 10.5 Área: Invitación, editor compartido, Save the Date y hosts

TODO/FIXME/HACK: ninguno en el área (grep sin resultados).

Seguridad:
- **API key de Google Maps hardcodeada** en `src/components/Invitation/StaticMap.jsx:8,32` (archivo muerto pero commiteado; la key está en el historial de git). [Confirmado en código]
- **Spotify client secret en el bundle** (`helpers/services/spotify.js:12`), usado por SongBar / Save the Date. [Confirmado en código]
- `ReactHost` / `SaveTheDateHost` sin chequeo de `ev.source`: con varias instancias de `ReactHost` montadas a la vez (lienzo `EditCanvas`, "Ver en vivo", muestrario `MuestrarioCanvas`), cada mensaje de un iframe lo procesan todos los listeners; `REMOTE_FIELD_CHANGE` / `REMOTE_DIBUJO` de cualquier frame con origin permitido escribe en la invitación [Inferido].
- `http://localhost:3000` está en `ALLOWED_ORIGINS` también en producción, y es el mismo puerto del dev server de vite (strictPort 3000): en desarrollo los mensajes de la propia ventana del editor (extensiones) pasan el filtro de ReactHost [Inferido].
- `POST /api/wallet/actualizar` sin auth (`BuildPage.jsx:771`) — cualquiera puede disparar refrescos de pases de una invitación si el backend no valida [Sin confirmar en backend].
- Rol admin decidido en el cliente con `localStorage.session.user.role` (`BuildPage.jsx:341`, `:1106`; `Header.jsx:589`) para elegir "Escribir" (sin versión) vs "Publicar"; el backend debe validar `update-data` [Sin confirmar].
- Escrituras directas con la sesión/anon desde el front: `invitations.data` (`BuildPage.jsx:487`), `invitation_translations` upsert, `save_the_dates` upsert/update, `guests` update, `invitations.rsvp_deadline` — dependen de RLS. `docs/save-the-date.md:41` afirma policies abiertas a anon en `save_the_dates` (SELECT/INSERT/UPDATE) [Sin confirmar en la base].
- `/dashboard/build` sin guard de ruta; `?copyFrom=<id>` lee `data` de cualquier invitación que RLS deje ver [Inferido].

Bugs / mantenimiento:
- Traducciones: `extractTextFields` / `mergeSourceIntoTranslation` usan `itinerary.items` y `family.personas` (no existen) → al publicar con idiomas, el texto traducido del itinerario y de Personas se reemplaza por el español sin aviso, y su cambio no dispara el modal de "Textos modificados" (`BuildPage.jsx:72-76`, `:104-128`, `:722-749`) [Inferido a partir del código Confirmado].
- `persistGenerals` publica el `copy` completo (incluye cambios no publicados) sin pasar por el RPC [Confirmado en código].
- `/preview` monta `BuildContent` sin `minimalControls` y sin `onAddLanguage` → pinta `LanguageSelector` sin handlers (`PreviewMoodPage.jsx:9`) [Sin confirmar en ejecución].
- Archivos gigantes: `SaveTheDatePage.jsx` (2600), `BuildGenerals.jsx` (1282), `BuildItinerary.jsx` (1222), `BuildPage.jsx` (1172), `EditorWorkspace.jsx` (922), `Editor/EditorShell.jsx` (736).
- Duplicación: tres hosts casi iguales (`ReactHost`, `SideEventHost`, `SaveTheDateHost`) con políticas de seguridad distintas; dos editores coexistiendo (nuevo + legacy por `/preview`); reglas gemelas en iattend-events (`pdfInvitacion`, `estiloPdf`, `botonesPdf`, `reglasMomentosPase`/zonas, `textoElemento`, `dibujoData`) que hay que mantener a mano.
- `BuildPage.jsx:846` `console.log(data)` imprime la invitación completa en consola.

### 10.6 Área: Invitados, mesas, WhatsApp, ventas, prospectos, header

#### TODO / FIXME
- Ningún `TODO/FIXME/HACK` real en el área (los "TODO" que aparecen son palabras: `seatingGeometry.js:1`, `GuestsPage.jsx:1415`, `VendorPayment.jsx:12` "METODOS"). [Confirmado en código]
- Lia en Seguimiento sin acción real (`LiaPlanModal.jsx:7-14`).

#### Seguridad
1. **Créditos de WhatsApp descontados en el navegador** con read-modify-write sobre `invitations.credits` usando la anon key (`GuestsPage.jsx:1008-1050`, `:1543-1566`). Implica que el usuario (dueño, por RLS) puede escribir `credits` directo y que hay carrera entre pestañas/envíos. Si el backend también descuenta, doble cobro [Sin confirmar qué hace el backend]. El lote reserva antes del worker y el backend reembolsa — lógica partida en dos lados.
2. **Enumeración de URLs**: `select('name')` de **todas** las invitaciones con anon key para validar disponibilidad (`Header.jsx:356,919`, `NewInvitationDrawer.jsx:98-110`). Existe `GET /api/ventas/check-url` que hace lo mismo en el backend (`salesApi.js:46-47`).
3. `profiles.full_name/user_email` leídos con anon key por `user_id` (`SupportTicketModal.jsx:44-48`) — depende de RLS de `profiles` [Sin confirmar].
4. Marcar leído en el buzón actualiza `whatsapp_incoming_messages` **solo por `from_phone`**, sin filtrar invitación (`WhatsappMessages.jsx:31-36`): si un teléfono escribe a dos eventos, se marcan todas; además el alcance real depende de RLS.
5. Códigos de acceso de invitados (`password`) generados con `Math.random` en el cliente (`GuestsCRUD.jsx:208`, `functions.js:194-204`); son la llave del link `?password=`.
6. Guards solo de cliente: `/tablero` lee el rol de `localStorage` (`RequireSalesOrAdmin.jsx:7-13`); `/sales` valida solo el `exp` del JWT en el cliente (`salesApi.js:22-30`) — el backend debe revalidar (`vendor-token`) [Inferido]. `/dashboard/*` no tiene guard de sesión.
7. RPCs del `HeaderBuild` con `p_user_id` tomado de `localStorage` (`Header.jsx:75-76`): si son `SECURITY DEFINER` sin chequear `auth.uid()`, cualquiera podría pedir los conteos de otro usuario [Sin confirmar].
8. Escrituras directas con anon key a `guests`, `side_events_guests`, `tables`, `layout_elements`, `invitations.type/tickets/tags/rsvp_deadline/credits` — todo cuelga de RLS. Cambiar policies rompe estas pantallas (CLAUDE.md ya lo advierte de forma general).
9. `insertguests.js` contiene nombres y teléfonos de invitados reales (o realistas) versionados en git (`insertguests.js:1-20`).
10. `GET /api/whats/media/:media_id` se usa como URL sin auth (`OpenChat.jsx:16-17`): si el backend no exige auth, cualquiera con el id descarga la media [Sin confirmar].
11. Realtime del dashboard escucha `postgres_changes` de tablas completas y filtra en el cliente (`DashboardRealtimeContext.jsx:95-106`, `GuestsPage.jsx:1281-1291`); la exposición la limita RLS.

#### Mantenimiento
- Archivos gigantes: `GuestsPage.jsx` 3588 líneas (envíos, créditos, recordatorios, vistas, tour, isla), `TablesPage.jsx` 2385, `guests-redesign.css` 1910, `Header.jsx` 1136 (HeaderBuild + HeaderDashboard en un archivo, `Header.jsx:44,213`).
- Duplicación de payloads de plantilla: `invitation_retry` armado dos veces (`GuestsPage.jsx:924-976` y `:1505-1530`); popups de idioma duplicados (`renderSendLanguagePopup` / `renderReminderLanguagePopup`, `:868-904,1206-1233`).
- Dos caminos de recordatorio (individual `/api/whats/reminders` con plantilla `reminder` fija vs panel `/api/whats/reminders/bulk` con banco) con reglas distintas (el individual no consulta `invitation_reminder_dispatches`).
- Dos implementaciones de público/privado (GuestsPage directo vs Header por backend).
- Dos "vendedores" distintos: `/sales` (tabla de vendedores + JWT propio) y `/tablero` (usuarios `role='sales'` con sesión Supabase) — fácil de confundir.
- Seating: `addTable` calcula `number` leyendo la última mesa en el cliente (carrera si dos pestañas crean a la vez) (`TablesPage.jsx:370-405`); Onboarding usa `number: '0'` (string) para la pista y `addDanceFloor` número consecutivo (`Onboarding.jsx:187`, `TablesPage.jsx:519-528`) — inconsistencia de tipos/numeración. Borrar mesa no limpia `guests.seat` (`TablesPage.jsx:1264-1268`). Sin Realtime en el mapa.
- `DynamicTable` guarda `x,y` al soltar sin revisar el modo demo (los demás caminos usan `demoActiveRef`, `TablesPage.jsx:957`) [Inferido: posible escritura de mesas demo; las demo no existen en BD, así que el UPDATE no afectaría filas].
- Importación: tags nuevas con read-modify-write de `invitations.tags` tras el confirm (`ImportarInvitados.jsx:462-467`), igual que GuestsCRUD (`:165-193`) — carrera posible.
- `console.log` de depuración en flujo de producción (p. ej. `GuestsPage.jsx:1284`, `DashboardRealtimeContext.jsx:98,108`).
- Polling de 2.5 s del lote en lugar de Realtime (`GuestsPage.jsx:1363-1379`).

### 10.7 Área: Admin (/admin, labs, guards)

#### TODO / FIXME
- No hay `TODO/FIXME/HACK` en el área (grep; la única coincidencia es la palabra "TODOS" en `AnaliticaLia.jsx:135`) [Confirmado en código].

#### Seguridad
1. **Guards solo en cliente con localStorage**: `AdminHOC` y `RequireSalesOrAdmin` confían en `localStorage.session.user.role` (`AdminHOC.jsx:7-12`, `RequireSalesOrAdmin.jsx:7-14`). Cualquiera puede editar localStorage y ver el shell; la protección real depende del backend (Bearer validado, `validar-admin` según `docs/ventas.md:55` [Sin confirmar]) y de RLS para las lecturas directas [Inferido].
2. **"Solo el dueño" por correo en localStorage**: `esDuenio` compara `session.user.email` de localStorage (`AdminLayout.jsx:178-179`). Solo es un filtro de UI; un admin que edite su localStorage ve Ventas/Vendedores/Reviews/Planes. Lo que impide los datos es el backend, que según el front solo cierra `/api/admin/stripe/resumen` (`stripeAdminApi.js:12`). `/api/admin/ventas`, `/vendedores`, `/gastos-fijos`, `/api/pagos` y `event_feedback` (lectura directa Supabase) no tienen cierre de dueño visible → cualquier admin puede leerlos (y Hoy ya le enseña ingresos) [Inferido].
3. **Lecturas masivas con el cliente Supabase**: `profiles select *` y `invitations select *` (con `data` completo) de toda la base (`AdminLayout.jsx:251,261`), más tablas enteras en Analítica (`guests` con nombres, dispatches, etc.). Funcionan solo si RLS permite a un `Administration` leer todo; si RLS es permisiva para `anon`/`authenticated` en general, cualquier usuario logueado podría hacer lo mismo desde la consola [Inferido]. `docs/auditoria-rls-supabase.md:162-191` propone `es_admin()` basado en la base, no en localStorage [Confirmado en código ·de la doc / S de su aplicación].
4. **Escrituras directas del navegador** en `side_events` (INSERT), `textures` (INSERT/UPDATE), `colaboradores_interesados` (UPDATE) y Storage `assets` (upload/remove) (ver D.2). Requieren policies que permitan esas escrituras; si las policies no exigen admin, un usuario cualquiera podría crear texturas o editar leads [Inferido].
5. **`event_feedback`**: `docs/reviews-feedback.md:65` dice RLS permisiva (select para `anon`) → las reviews (pantalla "solo dueño") serían legibles con la anon key por cualquiera [Inferido].
6. **Contraseña en pantalla**: tras "Nuevo usuario" se muestra y copia `usuarioCreado.pass` (`AdminLayout.jsx:796-799`); NuevoPlanner también enseña la contraseña si no se manda correo (`NuevoPlanner.jsx:72-79`) [Confirmado en código]. Aceptable para un panel interno, pero queda en memoria/portapapeles.
7. **`TEST_EMAILS` con correos personales hardcodeados** en el bundle (`adminConstants.js:4-14`) y `CORREO_DEL_DUENIO` (`AdminLayout.jsx:40`) [Confirmado en código]. Exposición de PII en el JS público.
8. **IDs fijos en el bundle**: `LAB_INVITATION_ID` (`TextureLabPage.jsx:14`, `FontLabPage.jsx:16`), `VENDEDOR_ESPECIAL_ID` (`ventasCalculos.js:35`), invitación y password de invitado de `test-1` en comentario (`datosTest1.js:4-6`) [Confirmado en código].

#### Correctitud / mantenimiento
- `insertSideEvent` crea el side event directo en Supabase con un body mínimo y `date: new Date().toISOString()` (`EventosSection.jsx:247-283`): no pasa por el backend nuevo de guardado (`/api/side-events/:id/guardar`), no setea `public_code` explícito (depende de default de la base [Sin confirmar]) ni refresca la lista de side events tras crear [Confirmado en código].
- Comisiones calculadas en el front con un vendedor hardcodeado (`ventasCalculos.js:30-35`) [Confirmado en código].
- `tipoDeCambio.js:21` respaldo fijo de 2026-09-15 [Confirmado en código].
- Links a `https://www.iattend.site` hardcodeados en 4 archivos (ver D.3): en local/preview abren producción [Confirmado en código].
- Archivos grandes: `IngresosSection.jsx` 1133, `AnaliticaEnvios.jsx` 968, `EventosSection.jsx` 850, `AnaliticaResumen.jsx` 832, `AdminLayout.jsx` 814, `SalesAdminPage.jsx` 779 (muerto) [Confirmado en código].
- Duplicación: `authHeaders()` copiado en 11 `*AdminApi.js` en vez de usar `supabaseAuthHeaders()` (que ya usan `reminderTemplatesAdminApi.js` y `EventosSection.jsx`) [Confirmado en código].
- Dos convenciones de subpestaña en la URL: `sub` (layout) y `subtab` (Laboratorio, `LaboratorioSection.jsx:69,84`); los labs vuelven con `tab=herramientas` legado [Confirmado en código].
- Labs (Texture/Font/Catálogo/Tests) previsualizan con `BuildContent` y builders viejos (`BuildCover`, `BuildGenerals`, `BuildQuote`) del editor anterior, no con la pieza real de iattend-events (`FontLabPage.jsx:9-12`, `TextureLabPage.jsx:10`, `TestsDeIframe.jsx:21`) — riesgo de que la preview no refleje la invitación real [Inferido].
- `CapaInvitacion.jsx` es réplica manual de `InvitationControlBar`/`SongPlayer` de iattend-events: hay que sincronizar a mano (`CapaInvitacion.jsx:9-13`) [Confirmado en código].
- Canal Realtime con nombre fijo `upload_dynamic_admin` sin filtro: cualquier mensaje de WhatsApp de toda la plataforma relanza `get_conversations_v2` completo (`AdminLayout.jsx:312-332`) [Confirmado en código].

### 10.8 Área: Design system y documentación (transversal)

**Seguridad**
- `VITE_SPOTIFY_CLIENT_SECRET` se usa en el navegador para el flujo client-credentials (`src/helpers/services/spotify.js:11-18`): el secreto queda en el bundle. CLAUDE.md lo lista como env var sin advertirlo. **[Confirmado en código]**
- API key de OpenWeatherMap hardcodeada en `src/services/apiWeather.js:7` (en git; fuera del bundle porque el código es muerto). **[Confirmado en código]**
- `AdminHOC` valida rol solo con `localStorage` (`src/router/AdminHOC.jsx:5`) — la protección real debe estar en backend/RLS. **[Confirmado en código]**
- `event_feedback` con policy anon `update using (true)` en el SQL de la raíz (`supabase-event-feedback-migration.sql:69-73`). **[Confirmado en código ·SQL / S base]**
- `--craft-textura-papel` y `supabase-textures-fix-urls.sql` llevan la URL del proyecto Supabase hardcodeada (`src/styles/index.css` `--craft-textura-papel`). Bajo riesgo (bucket público). **[Confirmado en código]**

**Mantenimiento / design system**
- 1 679 hex distintos, 38 breakpoints, 957 sombras, 2 260 estilos inline, 12+ prefijos de tokens: no hay fuente única de tokens; los tokens globales (`index.css`) tienen ~335 variables con escalas que casi no se usan (`--mid-blue-*` 19 usos, `--dark-blue-*` 49).
- Tokens rotos/typos: `--aceent-color`, `--ft-color--ft-color`, `--general-borders`, `--icon-color`, `--ac-font-mono` (F.2).
- Fuentes cargadas sin uso o casi (Inter para 1 componente; Playfair/Abril para el logo) y fuentes usadas sin cargar (Outfit, IBM Plex Mono) (F.4).
- Selector con hash de antd en `src/styles/antd.css:13` (solo funciona en dev).
- `preview-mood.css` de 4 916 líneas global; CLAUDE.md ya documenta un incidente por reglas `.ant-modal-*` sin scope en esa hoja.
- La skill de design system está desfasada respecto a Pops / admin / editor (F.9) y CLAUDE.md:117-118 remite a ella como fuente.
- CLAUDE.md tiene líneas de hasta ~10 000 caracteres (l.271, 262, 274, 212): difícil de mantener; varias afirmaciones de cabecera (Stack, Estructura, Rutas, Env) quedaron atrás mientras los gotchas sí se actualizan.
- TODO: `src/components/RegalaIAttend/RegalaIAttend.jsx:129` (`/* TODO: enviar regalo */`). **[Confirmado en código]**
