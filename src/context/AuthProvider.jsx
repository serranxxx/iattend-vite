import { appContext } from "./AuthContext"
import { authReducer } from "./authReducer"
import { types } from "./types"
import { useReducer } from "react"
import { supabase } from "../lib/supabase"

const init = () => {

    const isLogged = localStorage.getItem("logged")

    return {
        logged: isLogged ? true : false,
        user: JSON.parse(localStorage.getItem('user')),
        date: new Date(),
        // position: 'home'
        // user: (localStorage.getItem('user')),
    }
}

export const AppProvider = ({ children }) => {

    const [authState, dispatch] = useReducer(authReducer, {}, init)
    // const navigate = useNavigate()

    const login = (newUser = {}) => {

        const action = {
            type: types.LOGIN,
            payload: newUser
        }

        localStorage.setItem(
            "session",
            JSON.stringify({
              logged: true,
              user: newUser
            })
          );
          

        dispatch(action)

    }

    const logout = () => {

        const action = {
            type: types.LOGOUT,

        }
        // La app sale de inmediato; la sesión de Supabase se cierra en el
        // servidor (signOut revoca el refresh token de este dispositivo) y
        // después se limpia el resto. signOut necesita el token que está en
        // localStorage: por eso no se borra todo antes.
        localStorage.removeItem('logged')
        localStorage.removeItem('user')
        localStorage.removeItem('session')
        dispatch(action)
        supabase.auth.signOut({ scope: 'local' })
            .catch((error) => console.error('No se pudo cerrar la sesión de Supabase:', error))
            .finally(() => localStorage.clear())
    }

    const set_invitation_id = (invitaion_id = null) => {

        const action = {
            type: types.userID,
            payload: invitaion_id
        }
        dispatch(action)
    }





    return (
        <appContext.Provider value={{
            ...authState,
            login,
            logout,
            set_invitation_id

        }}>
            {children}
        </appContext.Provider>

    )
}
