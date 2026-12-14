/*
  Pieza del editor de escritorio de un side event / Pop en PDF: las páginas a
  todo el ancho con scroll y la píldora Confirmar del dock flotando abajo, como
  la página del invitado (iattend-events). Es solo una vista: los botones de
  verdad, el pase, el formulario y la ubicación se ven en "Ver en vivo".
  Tocar el PDF abre Mi PDF; los botones, Información del evento.
*/

import s from './SidePdfCanvas.module.css'

export const SidePdfCanvas = ({ body, onEditarPdf, onEditarInfo }) => {
    const paginas = body?.pdf?.pages ?? []
    const color = body?.color || '#1F1E24'
    return (
        <div className={s.card} data-side-card>
            <div className={s.scroll} data-scroll-pieza onClick={onEditarPdf} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') onEditarPdf?.() }}>
                {paginas.map((p, i) => (
                    <img
                        key={`${p.url}-${i}`}
                        src={p.url}
                        srcSet={p.hd?.url ? `${p.url} ${p.w}w, ${p.hd.url} ${p.hd.w}w` : undefined}
                        sizes="357px"
                        width={p.w}
                        height={p.h}
                        alt=""
                        draggable={false}
                        className={s.pagina}
                        loading={i > 1 ? 'lazy' : undefined}
                    />
                ))}
            </div>
            {/* La página confirma con el dock de la invitación (píldora CONFIRMAR). */}
            <div className={s.botones} onClick={onEditarInfo}>
                <span className={s.boton} style={{ background: color }}>Confirmar</span>
            </div>
        </div>
    )
}

export default SidePdfCanvas
