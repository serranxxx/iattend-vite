import axios from 'axios'
import { supabaseAuthHeaders } from '../../../lib/authHeaders'
import { textoDelPdf } from './convertirPdf'

/*
  Lia lee la invitación en PDF y devuelve sus datos (POST /api/ai/pdf-info,
  iattend--backend router/ai.pdf.route.js): el texto que se pudo leer del PDF
  + las URLs de sus primeras páginas (muchos PDF son solo imagen). Se usa al
  subir un PDF (useSubirPdf) y desde "Llenar con Lia desde mi PDF"
  (InfoEventoPdf). Lo que devuelve se aplica con aplicarDatosDelPdf
  (reglasInfoEventoPdf.js), que solo llena lo vacío.

  `file`: el PDF recién elegido (si no, se baja su original.pdf de la ficha).
*/
export const leerDatosPdf = async ({ invitationID, ficha, file = null }) => {
    let texto = ''
    try {
        const fuente = file || ficha?.source
        if (fuente) texto = await textoDelPdf(fuente)
    } catch (e) {
        // Sin texto, Lia lee las páginas como imagen.
        console.warn('No se leyó el texto del PDF:', e)
    }
    const paginas = (ficha?.pages ?? []).map((p) => p?.url).filter(Boolean).slice(0, 6)
    const { data } = await axios.post(
        `${import.meta.env.VITE_API_URL}/api/ai/pdf-info`,
        { invitation_id: invitationID, texto, paginas },
        { headers: await supabaseAuthHeaders(), timeout: 90000 },
    )
    if (!data?.success || !data.datos) throw new Error(data?.error || 'Lia no pudo leer el PDF')
    return data.datos
}
