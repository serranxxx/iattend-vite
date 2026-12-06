import { Navigate } from 'react-router-dom'
import { useSesionVerificada } from './useSesionVerificada'

const ALLOWED_ROLES = ['Administration', 'sales']

// /tablero: ventas o Administración, con el rol de la sesión de Supabase y de
// `profiles` (no de localStorage).
export const RequireSalesOrAdmin = ({ children }) => {
    const { estado, role } = useSesionVerificada()
    if (estado === 'cargando') return null
    return estado === 'ok' && ALLOWED_ROLES.includes(role)
        ? children
        : <Navigate to="/" replace />
}
