import { Navigate } from 'react-router-dom'
import { useSesionVerificada } from './useSesionVerificada'

// /dashboard/*: hace falta una sesión real de Supabase; sin ella, al login.
export const RequireSession = ({ children }) => {
    const { estado } = useSesionVerificada()
    if (estado === 'cargando') return null
    return estado === 'ok' ? children : <Navigate to="/login" replace />
}
