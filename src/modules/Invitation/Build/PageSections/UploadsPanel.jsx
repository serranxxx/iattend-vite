import { useEffect, useRef, useState } from 'react'
import { usePopFree } from '../../../SideEvents/PlanPops/planPopsUI'
import { InsigniaPlus } from '../../../SideEvents/PlanPops/InsigniaPlus'
import { useTranslation } from 'react-i18next'
import { Popover, Segmented, message } from 'antd'
import axios from 'axios'
import { ClipboardPaste, CloudUpload, LoaderCircle, Trash2, X } from 'lucide-react'
import { supabase } from '../../../../lib/supabase'
import { deleteImageFromSupabase, deleteVideoFromSupabase, subirSticker, subirVector, uploadEventVideo, uploadImagesSupabase } from '../../../../helpers/services/uploadImage'
import { startLayerDrag, stickerItem, tocarParaAgregar, uploadStickers } from './layerItems'
import { useEditorCatalog } from './useEditorCatalog'
import { MB, getStorageQuota, quotaTargetOfFolder } from '../../../../helpers/services/storageQuota'
import { liaHeaders } from '../../../../pages/Lia/liaApi'
import { useLia } from '../../../../context/LiaContext'
import base from './ToolPanels.module.css'
import styles from './UploadsPanel.module.css'

// Panel Subidos (handoff "Panel lateral" 4.4): las fotos, PNG y videos de
// esta invitación en una sola cuadrícula. Reúne lo que antes eran Stickers e
// Imágenes → Mis imágenes. Viven en el bucket `user_images`:
//   fotos  → {id}/            (las mismas de "Mis imágenes")
//   videos → {id}/video/
//   PNG    → inv-{id}/        (los stickers subidos)
// Subir: PNG va a stickers, otras imágenes a fotos, videos a video/ (máx.
// 10 s). A la invitación se agregan ARRASTRANDO (fotos y PNG como sticker);
// los videos se usan desde "Cambiar fondo" de la portada. Eliminar pasa por
// los helpers de siempre, que no borran lo que la invitación está usando.

// Espacio extra: 10 → 30 MB por 100 créditos (el backend es la fuente:
// GET /api/storage/package; esto es solo el texto mientras carga).
const EXTRA = { base_mb: 25, extra_mb: 30, cost: 25, mb_cost: 5, levels: [30, 50, 100] }
const POP_EXTRA = { base_mb: 10, mb_cost: 5, levels: [20, 30] }
const esVideo = (name) => /\.(mp4|webm|mov|m4v)$/i.test(name)
const esAudio = (name) => /\.(mp3|wav|m4a|aac|ogg)$/i.test(name)
// PNG (o WebP / GIF con transparencia): lo que va encima de la pieza.
const esPng = (name) => /\.(png|webp|gif)$/i.test(name)
// Vector (SVG): como un PNG, pero en la pieza se le cambia el color (va como
// ícono pintado con mask-image, igual que los de la categoría Vectores de
// Elementos). Vive en la misma carpeta que los PNG.
const esVector = (name) => /\.svg$/i.test(name)
const vectorItem = (url) => ({ kind: 'icon', src: url, tint: true, vector: true, w: 20, ar: 1, rot: 0, opacity: 1 })

const listar = async (carpeta) => {
    const { data, error } = await supabase.storage.from('user_images').list(carpeta, { limit: 200, sortBy: { column: 'created_at', order: 'desc' } })
    if (error) { console.error(error); return [] }
    return (data ?? []).filter((f) => f.id !== null).map((f) => {
        const path = `${carpeta}/${f.name}`
        return { path, name: f.name, size: f.metadata?.size ?? 0, url: supabase.storage.from('user_images').getPublicUrl(path).data.publicUrl }
    })
}

const mb = (bytes) => (bytes >= 1024 * 1024 * 100 ? Math.round(bytes / 1024 / 1024) : (bytes / 1024 / 1024).toFixed(1))

// `mediaRequest` (lo abre un picker de la pieza o de una barra: portada,
// Fondo → Foto, momentos…): modo "elegir". Arriba el aviso con una X, la
// cuadrícula se filtra a lo que pide (imágenes o videos) y tocar un archivo
// lo aplica (`handleImage(url, 0, id)`) y suelta el pedido. Un switch
// Subidos / Ideas muestra también las fotos de i attend: todas las
// categorías, primero la de la sección que pidió (portada, cita, dresscode).
const REQUEST_SECTION = { cover: 'cover', 'side-events': 'cover', quote: 'quote', dresscode: 'dresscode' }

// Es el panel Subidos de todos los editores (invitación, side events y
// Pops; EditorShell). `folders` cambia de dónde lee y a dónde sube:
// por omisión los de una invitación ({id}, {id}/video, inv-{id}); un Pop
// pasa { root: 'flash-<id>', videos: 'flash-<id>/video', pngs: null } y sus
// PNG se reconocen por la extensión dentro de `root`. `inUse(url)`: no
// borrar un PNG que la pieza está usando. `onPaste`: botón "Pegar imagen
// copiada" (sin ⌘V en iPad). `draggable`: fotos y PNG se arrastran a la pieza.
// `onElegir(item, f)` (editor del celular): tocar una foto, PNG o vector lo
// agrega (sin arrastrar), con el mismo `item` que se soltaría en la pieza.
// `movil`: textos del celular (sin "arrastra" ni ⌘V), también al elegir.
export const UploadsPanel = ({ invitation, invitationID, mediaRequest, clearMedia, folders: foldersProp, inUse, onPaste, draggable = true, onElegir, movil = false }) => {
    const folders = foldersProp ?? { root: invitationID, videos: `${invitationID}/video`, pngs: `inv-${invitationID}` }
    // Límite de espacio: carpetas de una invitación o de un Pop (flash-<id>).
    const quotaTarget = quotaTargetOfFolder(folders.root)
    const quotaId = quotaTarget?.id ?? null
    const esPopQuota = quotaTarget?.tipo === 'pop'
    const { t } = useTranslation()
    const [filter, setFilter] = useState('all')
    const [source, setSource] = useState('uploads')
    const catalog = useEditorCatalog()
    const isVideoRequest = mediaRequest?.mediaType === 'video'
    // `mediaType: 'mixto'`: se puede elegir foto o video (portada de un Pop).
    const isMixto = mediaRequest?.mediaType === 'mixto'
    const sectionKey = REQUEST_SECTION[mediaRequest?.type]
    // Ideas: todas las categorías de fotos del catálogo, primero las de la
    // sección que pidió la imagen. Los subgrupos llevan el nombre de su padre.
    const ideaGroups = mediaRequest && !isVideoRequest
        ? catalog.photos
            .filter((c) => !c.parent_id)
            // Orden del catálogo: cada categoría seguida de sus subgrupos.
            .flatMap((root) => [root, ...catalog.photos.filter((c) => c.parent_id === root.id)].map((c) => ({
                ...c,
                label: c.parent_id ? `${root.name_es} · ${c.name_es}` : c.name_es,
                match: (c.section_key ?? root.section_key) === sectionKey,
            })))
            .filter((c) => c.assets.length)
            .sort((a, b) => Number(b.match) - Number(a.match))
        : []
    useEffect(() => { setSource('uploads') }, [mediaRequest?.n])
    const apply = (url) => {
        mediaRequest.handleImage?.(url, 0, mediaRequest.id)
        // `persistente` (la foto de una figura): se queda eligiendo; cada clic
        // cambia la foto hasta salir a otro ajuste o herramienta.
        if (!mediaRequest.persistente) clearMedia?.()
    }
    const [files, setFiles] = useState({ photos: [], pngs: [], vectors: [], videos: [] })
    const [loading, setLoading] = useState(true)
    const [uploading, setUploading] = useState(0)
    const [over, setOver] = useState(false)
    const inputRef = useRef(null)

    // Límite de "Subidos" (storageQuota.js): usado según Storage y límite de la invitación.
    const [quota, setQuota] = useState(null)
    const [pkg, setPkg] = useState(EXTRA)
    // Pops: niveles 15 / 30 MB a 5 créditos del Pop por MB (GET /api/storage/package → pop).
    const [popPkg, setPopPkg] = useState(POP_EXTRA)
    const [elegidoMb, setElegidoMb] = useState(null)
    const [buyOpen, setBuyOpen] = useState(false)
    // Dos pasos: la oferta y "¿Estás seguro?" antes de descontar créditos.
    const [confirming, setConfirming] = useState(false)
    useEffect(() => { if (!buyOpen) setConfirming(false) }, [buyOpen])
    // Burbuja "-100 créditos" y recarga del contador del header (CreditController).
    const { setCreditSuccess } = useLia()
    const [buying, setBuying] = useState(false)
    const cargarQuota = () => quotaTarget && getStorageQuota(quotaTarget).then(setQuota).catch(() => {})
    useEffect(() => {
        cargarQuota()
        axios.get(`${import.meta.env.VITE_API_URL}/api/storage/package`).then(({ data }) => {
            if (data?.package) setPkg(data.package)
            if (data?.pop) setPopPkg(data.pop)
        }).catch(() => {})
        const onChange = () => cargarQuota()
        // Una subida chocó con el límite: se ofrece ampliar.
        const onFull = (e) => { if (quotaId && (!e.detail?.invitationID || e.detail.invitationID === quotaId)) { cargarQuota(); setBuyOpen(true) } }
        window.addEventListener('iattend-storage-changed', onChange)
        window.addEventListener('iattend-storage-full', onFull)
        return () => {
            window.removeEventListener('iattend-storage-changed', onChange)
            window.removeEventListener('iattend-storage-full', onFull)
        }
    }, [quotaId])

    const comprar = async () => {
        setBuying(true)
        try {
            const { data } = esPopQuota
                ? await axios.post(`${import.meta.env.VITE_API_URL}/api/storage/pop-upgrade`, { side_event_id: quotaId, mb: opcion.mb }, { headers: await liaHeaders() })
                : await axios.post(`${import.meta.env.VITE_API_URL}/api/storage/upgrade`, { invitation_id: quotaId, mb: opcion.mb }, { headers: await liaHeaders() })
            if (data?.success) {
                message.success(t('build_editor.up_upgraded', { mb: data.storage_limit_mb }))
                setBuyOpen(false)
                setElegidoMb(null)
                cargarQuota()
                setCreditSuccess?.(data.cost ?? opcion.cost)
            }
        } catch (err) {
            const code = err?.response?.data?.code
            message.warning(code === 'NOT_ENOUGH_CREDITS' ? t(esPopQuota ? 'build_editor.up_no_credits_pop' : 'build_editor.up_no_credits') : err?.response?.data?.message || t('build_editor.up_upgrade_error'))
        } finally {
            setBuying(false)
        }
    }

    const cargar = async () => {
        if (!folders.root) return
        const [raiz, videos, pngs] = await Promise.all([listar(folders.root), listar(folders.videos), folders.pngs ? listar(folders.pngs) : []])
        const imagenes = raiz.filter((f) => !esVideo(f.name) && !esAudio(f.name))
        // Sin carpeta de PNG propia, los PNG y vectores son los de la raíz por
        // extensión.
        const sueltos = folders.pngs ? pngs : imagenes.filter((f) => esPng(f.name) || esVector(f.name))
        setFiles({
            photos: folders.pngs ? imagenes.filter((f) => !esVector(f.name)) : imagenes.filter((f) => !esPng(f.name) && !esVector(f.name)),
            videos: videos.filter((f) => esVideo(f.name)),
            pngs: sueltos.filter((f) => !esVector(f.name)),
            vectors: sueltos.filter((f) => esVector(f.name)),
        })
        setLoading(false)
        cargarQuota()
    }
    useEffect(() => { cargar() }, [folders.root])
    // Algo se subió o se borró desde otra pieza (⌘V, un picker).
    useEffect(() => {
        window.addEventListener('iattend-storage-changed', cargar)
        return () => window.removeEventListener('iattend-storage-changed', cargar)
    }, [folders.root])

    const subir = async (lista) => {
        const archivos = [...lista].filter((f) => f.type.startsWith('image/') || f.type.startsWith('video/'))
        if (!archivos.length) return
        setUploading(archivos.length)
        for (const file of archivos) {
            try {
                if (file.type.startsWith('video/')) await uploadEventVideo({ file, invitationID: folders.root, setVideos: () => {} })
                // SVG: tal cual, con los PNG (se pinta de cualquier color en la pieza).
                else if (file.type === 'image/svg+xml' || esVector(file.name)) await subirVector(file, folders.pngs ?? folders.root)
                // PNG: aligerado sin perder la transparencia (stickers).
                else if (file.type === 'image/png') await (folders.pngs ? uploadStickers([file], invitationID) : subirSticker(file, folders.root))
                else await uploadImagesSupabase({ file, invitationID: folders.root, setImages: () => {} })
            } catch (e) {
                console.error(e)
                message.error(t('build_editor.up_error', { name: file.name }))
            } finally {
                setUploading((n) => n - 1)
            }
        }
        cargar()
    }

    // PNG (sticker): no se borra si está puesto en la invitación.
    const borrarPng = async (f) => {
        const enUso = inUse ? inUse(f.url) : JSON.stringify(invitation?.decorations ?? {}).includes(f.url)
        if (enUso) { message.warning(t('build_editor.up_in_use')); return }
        const { error } = await supabase.storage.from('user_images').remove([f.path])
        if (error) { message.error(t('build_editor.up_delete_error')); return }
        cargar()
    }
    const borrar = (f, kind) => {
        if (kind === 'png' || kind === 'vector') return borrarPng(f)
        if (kind === 'video') return deleteVideoFromSupabase(f.path, folders.root, () => cargar())
        return deleteImageFromSupabase(f.path, folders.root, () => cargar())
    }

    // Pidiendo un archivo: solo lo que sirve (imágenes o videos).
    const show = mediaRequest ? (isVideoRequest ? 'videos' : filter === 'videos' && !isMixto ? 'all' : filter) : filter
    const items = [
        ...(show === 'all' || show === 'photos' ? files.photos.map((f) => ({ ...f, kind: 'photo' })) : []),
        ...(show === 'all' || show === 'png' ? files.pngs.map((f) => ({ ...f, kind: 'png' })) : []),
        // Los vectores no sirven de foto (fondo, portada…): no salen al elegir.
        ...(!mediaRequest && (show === 'all' || show === 'vectors') ? files.vectors.map((f) => ({ ...f, kind: 'vector' })) : []),
        ...(((!mediaRequest || isMixto) && (show === 'all' || show === 'videos')) || isVideoRequest ? files.videos.map((f) => ({ ...f, kind: 'video' })) : []),
    ]
    const used = quota?.used ?? [...files.photos, ...files.pngs, ...files.vectors, ...files.videos].reduce((n, f) => n + f.size, 0)
    const limitMb = quota?.limitMb ?? null
    const ratio = limitMb ? used / (limitMb * MB) : 0
    // Lo que se puede comprar desde el límite actual: cada nivel arriba del
    // suyo cobrando la diferencia (invitación 30 / 50 / 100 MB, Pop 20 / 30 MB).
    const niveles = (p) => p.levels?.filter((n) => n > limitMb).map((n) => ({ mb: n, cost: (n - limitMb) * p.mb_cost }))
    const opciones = limitMb == null ? []
        : esPopQuota
            ? niveles(popPkg)
            // Backend viejo (sin niveles): el paquete único a 30 MB.
            : niveles(pkg) ?? (limitMb < pkg.extra_mb ? [{ mb: pkg.extra_mb, cost: pkg.cost }] : [])
    const opcion = opciones.find((o) => o.mb === elegidoMb) ?? opciones[0]
    // Un Pop Free no tiene créditos: no se ofrece ampliar el espacio.
    const popFree = usePopFree()
    const canUpgrade = opciones.length > 0 && !(esPopQuota && popFree)
    const sufijo = esPopQuota ? '_pop' : ''

    return (
        <div className={styles.wrap}>
            {mediaRequest && (
                <div className={styles.request}>
                    <span>{t(isVideoRequest ? 'build_editor.media_choosing_video' : 'build_editor.media_choosing')}</span>
                    <button type="button" aria-label={t('build_editor.close')} onClick={clearMedia}><X size={14} /></button>
                </div>
            )}
            {ideaGroups.length > 0 && (
                <Segmented
                    block
                    shape="round"
                    value={source}
                    onChange={setSource}
                    options={[{ label: t('build_editor.tool_uploads'), value: 'uploads' }, { label: t('build_editor.up_ideas'), value: 'ideas' }]}
                />
            )}
            {source === 'ideas' && ideaGroups.length > 0 ? (
                <div className={styles.ideas}>
                    {ideaGroups.map((g) => (
                        <div key={g.id} className={styles.ideaGroup}>
                            <span className={styles.ideaTitle}>{g.label}</span>
                            <div className={styles.grid}>
                                {g.assets.map((a) => (
                                    <button key={a.id} type="button" className={styles.cell} data-pick onClick={() => apply(a.url)}>
                                        <img src={a.url} alt={a.name} loading="lazy" draggable={false} />
                                    </button>
                                ))}
                            </div>
                        </div>
                    ))}
                </div>
            ) : (
            <>
            {/* Zona de carga compacta */}
            <button
                type="button"
                className={styles.drop}
                data-over={over || undefined}
                onClick={() => inputRef.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setOver(true) }}
                onDragLeave={() => setOver(false)}
                onDrop={(e) => { e.preventDefault(); setOver(false); subir(e.dataTransfer.files) }}
            >
                <span className={styles.dropIcon}>{uploading ? <LoaderCircle size={18} className={styles.spin} /> : <CloudUpload size={18} />}</span>
                <span className={styles.dropText}>
                    <strong>{uploading ? t('build_editor.up_uploading', { n: uploading }) : t('build_editor.up_title')}</strong>
                    <span>{t(onElegir || movil ? 'build_editor.up_hint_mobile' : 'build_editor.up_hint')}</span>
                </span>
                <input ref={inputRef} type="file" multiple accept="image/*,video/*" hidden onChange={(e) => { subir(e.target.files); e.target.value = '' }} />
            </button>

            {/* iPad / teléfono: sin ⌘V, se pega con un botón que lee el portapapeles. */}
            {!mediaRequest && onPaste && (
                <button type="button" className={styles.paste} onClick={onPaste}>
                    <ClipboardPaste size={16} /> {t('side_events.stickers_paste_btn')}
                </button>
            )}

            {/* Filtros en pills, fijos arriba al hacer scroll (como Elementos). */}
            {!isVideoRequest && (
                <div className={styles.sticky}>
                    <div className={`${styles.chips} scroll-invitation`}>
                        {[
                            ['all', t('build_editor.up_all')],
                            ['photos', t('build_editor.up_photos')],
                            ['png', 'PNG'],
                            ...(mediaRequest ? [] : [['vectors', t('build_editor.up_vectors')]]),
                            ...(mediaRequest && !isMixto ? [] : [['videos', t('build_editor.up_videos')]]),
                        ].map(([key, label]) => (
                            <button key={key} type="button" className={styles.chip} data-on={show === key || undefined} onClick={() => setFilter(key)}>
                                {label}
                            </button>
                        ))}
                    </div>
                </div>
            )}

            {loading ? (
                <div className={styles.grid}>{Array.from({ length: 6 }).map((_, i) => <span key={i} className={styles.cell} data-loading />)}</div>
            ) : items.length ? (
                <div className={styles.grid}>
                    {items.map((f) => (
                        <div
                            key={f.path}
                            className={styles.cell}
                            data-kind={f.kind}
                            data-pick={mediaRequest ? true : undefined}
                            title={mediaRequest ? t('build_editor.up_pick') : f.kind === 'video' ? t('build_editor.up_video_hint') : f.name}
                            onClick={mediaRequest ? (e) => { if (!e.target.closest('button')) apply(f.url) } : undefined}
                            onPointerDown={mediaRequest || (!draggable && !onElegir) || f.kind === 'video' ? undefined : (e) => {
                                if (e.target.closest('button')) return
                                // Un vector entra como ícono que se pinta del color que se elija.
                                const item = f.kind === 'vector' ? vectorItem(f.url) : stickerItem(f.url)
                                if (onElegir) tocarParaAgregar(e, () => onElegir(item, f))
                                else startLayerDrag(e, item)
                            }}
                        >
                            {f.kind === 'video'
                                ? <video src={f.url} muted preload="metadata" />
                                : <img src={f.url} alt="" loading="lazy" draggable={false} />}
                            {f.kind !== 'photo' && <span className={styles.tag}>{f.kind === 'png' ? 'PNG' : f.kind === 'vector' ? 'SVG' : 'VIDEO'}</span>}
                            <button type="button" className={styles.delete} aria-label={t('build_editor.up_delete')} onClick={() => borrar(f, f.kind)}>
                                <Trash2 size={13} />
                            </button>
                        </div>
                    ))}
                </div>
            ) : (
                <span className={base.empty}>{t('build_editor.up_empty')}</span>
            )}

            </>
            )}

            {/* Medidor de "Subidos" (el Photo Wall no cuenta) y espacio extra */}
            <div className={styles.meter} data-level={ratio >= 1 ? 'full' : ratio >= 0.8 ? 'high' : undefined}>
                <div className={styles.meterBar}><span style={{ width: `${Math.min(100, ratio * 100)}%` }} /></div>
                <div className={styles.meterRow}>
                    <span>{limitMb ? t('build_editor.up_storage_of', { used: mb(used), limit: limitMb }) : t('build_editor.up_storage_used', { used: mb(used) })}</span>
                    {canUpgrade && (
                        <Popover
                            open={buyOpen}
                            onOpenChange={setBuyOpen}
                            trigger="click"
                            placement="topRight"
                            arrow={false}
                            content={(
                                <div className={styles.buy} data-text-bar>
                                    {!confirming ? (
                                        <>
                                            <strong>{t('build_editor.up_buy_title', { mb: opcion.mb })}</strong>
                                            {/* Elegir entre los niveles que quedan. */}
                                            {opciones.length > 1 && (
                                                <div className={styles.buyOpciones} role="radiogroup">
                                                    {opciones.map((o) => (
                                                        <button
                                                            key={o.mb}
                                                            type="button"
                                                            role="radio"
                                                            aria-checked={o.mb === opcion.mb}
                                                            data-on={o.mb === opcion.mb || undefined}
                                                            className={styles.buyOpcion}
                                                            onClick={() => setElegidoMb(o.mb)}
                                                        >
                                                            <strong>{o.mb} MB</strong>
                                                            <span>{t('build_editor.up_option_cost', { cost: o.cost })}</span>
                                                        </button>
                                                    ))}
                                                </div>
                                            )}
                                            <span>{t(`build_editor.up_buy_desc${sufijo}`, { from: limitMb, to: opcion.mb, cost: opcion.cost })}</span>
                                            <button type="button" className={styles.buyBtn} onClick={() => setConfirming(true)}>
                                                {t('build_editor.up_buy_cta', { cost: opcion.cost })}
                                            </button>
                                        </>
                                    ) : (
                                        <>
                                            <strong>{t('build_editor.up_confirm_title')}</strong>
                                            <span>{t(`build_editor.up_confirm_desc${sufijo}`, { cost: opcion.cost, from: limitMb, to: opcion.mb })}</span>
                                            <div className={styles.buyRow}>
                                                <button type="button" className={styles.cancelBtn} disabled={buying} onClick={() => setConfirming(false)}>
                                                    {t('build_editor.up_confirm_no')}
                                                </button>
                                                <button type="button" className={styles.buyBtn} disabled={buying} onClick={comprar}>
                                                    {buying ? <LoaderCircle size={15} className={styles.spin} /> : null}
                                                    {t('build_editor.up_confirm_yes')}
                                                </button>
                                            </div>
                                        </>
                                    )}
                                </div>
                            )}
                        >
                            <button type="button" className={styles.upgrade}>{t('build_editor.up_upgrade', { mb: opciones[0].mb })}</button>
                        </Popover>
                    )}
                </div>
                {/* El Photo Wall es de la boda: en un Pop no se menciona. */}
                {!esPopQuota && <span className={styles.meterNote}>{t('build_editor.up_storage_note')}</span>}
                {/* Pop Free: lo que da Pops Plus en espacio. */}
                {esPopQuota && popFree && (
                    <span className={styles.meterNote}>
                        <InsigniaPlus className={styles.meterInsignia} />
                        {t('pops_plus.storage_plus')}
                    </span>
                )}
            </div>
        </div>
    )
}
