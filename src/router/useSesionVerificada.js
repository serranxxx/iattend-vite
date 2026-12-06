import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

// Sesión y rol verificados contra Supabase, no contra localStorage.
// `localStorage.session` lo escribe el navegador y cualquiera lo puede editar
// (poner role: 'Administration' a mano abría /admin); aquí el usuario sale de
// `supabase.auth.getUser()` —que valida el token con el servidor— y el rol de
// su fila en `profiles` (RLS: cada quien lee la suya).
//
// estado: 'cargando' | 'ok' | 'sin-sesion'
export const useSesionVerificada = () => {
    const [sesion, setSesion] = useState({ estado: 'cargando', user: null, role: null })

    useEffect(() => {
        let vivo = true
        ;(async () => {
            try {
                const { data: { user } } = await supabase.auth.getUser()
                if (!user) { if (vivo) setSesion({ estado: 'sin-sesion', user: null, role: null }); return }
                const { data: perfil } = await supabase
                    .from('profiles')
                    .select('role')
                    .eq('user_id', user.id)
                    .maybeSingle()
                if (vivo) setSesion({ estado: 'ok', user, role: perfil?.role ?? null })
            } catch {
                if (vivo) setSesion({ estado: 'sin-sesion', user: null, role: null })
            }
        })()
        return () => { vivo = false }
    }, [])

    return sesion
}
