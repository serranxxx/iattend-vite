import { Navigate } from 'react-router-dom'
import { useSesionVerificada } from './useSesionVerificada'

// /admin y sus laboratorios: solo el rol Administration, leído de la sesión
// de Supabase y de `profiles` (no de localStorage).
export const AdminHOC = ({ children }) => {
    const { estado, role } = useSesionVerificada()
    if (estado === 'cargando') return null
    return estado === 'ok' && role === 'Administration'
        ? children
        : <Navigate to="/" replace />
}
