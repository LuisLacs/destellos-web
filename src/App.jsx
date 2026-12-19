import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import PanelAdmin from './components/PanelAdmin'

const ADMIN_EMAILS = ['luislacsgamer@gmail.com'] // Agrega aquí el correo de Jazmín

export default function App() {
  const [usuario, setUsuario] = useState(null)
  const [cargando, setCargando] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setUsuario(data.session?.user ?? null)
      setCargando(false)
    })

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUsuario(session?.user ?? null)
    })

    return () => sub.subscription.unsubscribe()
  }, [])

  async function loginGoogle() {
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    })
  }

  if (cargando) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-gray-400">
        Cargando Destellos...
      </div>
    )
  }

  if (!usuario || !ADMIN_EMAILS.includes(usuario.email)) {
    return (
      <div className="min-h-screen bg-[#FCFAFD] flex items-center justify-center p-6">
        <div className="bg-white max-w-sm w-full p-8 text-center border border-[#C5A059]/40 shadow-sm space-y-4">
          <h1 className="font-serif-brand text-3xl text-[#4A315A]">Destellos</h1>
          <p className="text-xs text-gray-500">
            {usuario
              ? `La cuenta ${usuario.email} no tiene permisos de administrador.`
              : 'Inicia sesión con Google para administrar el catálogo y los banners.'}
          </p>
          <button
            onClick={loginGoogle}
            className="w-full py-3 bg-[#4A315A] text-white text-xs uppercase tracking-[0.2em] cursor-pointer"
          >
            Entrar con Google
          </button>
        </div>
      </div>
    )
  }

  return <PanelAdmin usuarioEmail={usuario.email} />
}
