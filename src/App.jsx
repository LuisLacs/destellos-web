import { useEffect, useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { supabase } from './supabaseClient'
import PanelAdmin from './components/PanelAdmin'
import AcordeonCategorias from './components/AcordeonCategorias'
import ModalBienvenida from './components/ModalBienvenida'
import {
  ShoppingBag,
  X,
  Calendar,
  Sparkles,
  Plus,
  Minus,
  Copy,
  Check,
  Lock,
  Search,
  ZoomIn,
  Layers,
  User,
  LogOut,
  Shield,
  ArrowRight,
  Heart,
} from 'lucide-react'

const ADMIN_EMAILS = ['luislacsgamer@gmail.com', 'jazmincs.castro@gmail.com']
const MOSTRAR_CALENDARIO = false
const INSTAGRAM_HANDLE = '_destellos.mx'
const INSTAGRAM_DM_URL = `https://ig.me/m/${INSTAGRAM_HANDLE}`

const CATEGORIAS = [
  { id: 'TODAS', label: 'Todo' },
  { id: 'RELOJES', label: 'Relojes' },
  { id: 'CADENAS-COLLARES', label: 'Cadenas' },
  { id: 'ARETES', label: 'Aretes' },
  { id: 'PULSERAS', label: 'Pulseras' },
  { id: 'ANILLOS', label: 'Anillos' },
  { id: 'LLAVEROS', label: 'Straps / Llaveros' },
  { id: 'PINES', label: 'Pines' },
]

const WISHLIST_STORAGE_KEY = 'destellos_wishlist_v1'
const INTERES_STORAGE_KEY = 'destellos_interes_local_v1'

function leerWishlistLocal() {
  try {
    const raw = localStorage.getItem(WISHLIST_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export default function App() {
  // Vistas: 'inicio' | 'calendario' | 'admin'
  const [seccion, setSeccion] = useState('inicio')
  const [cargando, setCargando] = useState(true)

  // Auth y perfil de cliente en Supabase
  const [usuario, setUsuario] = useState(null)
  const [perfilCliente, setPerfilCliente] = useState(null)
  const [mostrarPopupBienvenida, setMostrarPopupBienvenida] = useState(false)

  // Datos de la tienda
  const [productos, setProductos] = useState([])
  const [banners, setBanners] = useState([])
  const [diasCalendario, setDiasCalendario] = useState([])

  // Wishlist y filtro de favoritos
  const [wishlist, setWishlist] = useState(() => leerWishlistLocal())
  const [soloFavoritos, setSoloFavoritos] = useState(false)
  const [wishlistAbierta, setWishlistAbierta] = useState(false)

  // Filtros del catálogo
  const [categoria, setCategoria] = useState('TODAS')
  const [tematica, setTematica] = useState('TODAS')
  const [busqueda, setBusqueda] = useState('')

  // Modales y bolsa de pedido
  const [productoModal, setProductoModal] = useState(null)
  const [diaModal, setDiaModal] = useState(null)
  const [bolsa, setBolsa] = useState([])
  const [bolsaAbierta, setBolsaAbierta] = useState(false)
  const [enviandoPedido, setEnviandoPedido] = useState(false)
  const [pedidoConfirmado, setPedidoConfirmado] = useState(null)
  const [copiado, setCopiado] = useState(false)

  const esAdmin = Boolean(
    usuario?.email &&
      ADMIN_EMAILS.map((e) => e.toLowerCase()).includes(usuario.email.toLowerCase())
  )

  // 1. Escuchar sesión de Google Auth y sincronizar perfil + wishlist en clientes_web
  useEffect(() => {
    let cancelado = false

    async function sincronizarPerfil(user) {
      if (!user) {
        if (!cancelado) setPerfilCliente(null)
        return
      }

      const { data: existente } = await supabase
        .from('clientes_web')
        .select('*')
        .eq('id', user.id)
        .maybeSingle()

      if (existente) {
        if (!cancelado) {
          setPerfilCliente(existente)
          const remota = Array.isArray(existente.wishlist) ? existente.wishlist : []
          const local = leerWishlistLocal()
          const fusionada = Array.from(new Set([...remota, ...local]))
          setWishlist(fusionada)
          localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(fusionada))
          if (fusionada.length !== remota.length) {
            await supabase
              .from('clientes_web')
              .update({ wishlist: fusionada })
              .eq('id', user.id)
          }
        }
        return
      }

      const local = leerWishlistLocal()
      const nuevo = {
        id: user.id,
        email: user.email,
        nombre: user.user_metadata?.full_name || user.email?.split('@')[0] || 'Cliente',
        avatar_url: user.user_metadata?.avatar_url || '',
        descuento_primera_compra_usado: false,
        codigo_bienvenida: 'DESTELLOS15',
        wishlist: local,
      }

      const { data: creado } = await supabase
        .from('clientes_web')
        .insert([nuevo])
        .select()
        .maybeSingle()

      if (!cancelado) setPerfilCliente(creado || nuevo)
    }

    supabase.auth.getSession().then(({ data }) => {
      const user = data.session?.user ?? null
      if (!cancelado) setUsuario(user)
      sincronizarPerfil(user)
    })

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user ?? null
      setUsuario(user)
      sincronizarPerfil(user)
    })

    return () => {
      cancelado = true
      sub.subscription.unsubscribe()
    }
  }, [])

  // 2. Cargar catálogo público, banners y calendario
  useEffect(() => {
    let cancelado = false
    async function cargarTienda() {
      const [resProd, resBan, resCal] = await Promise.all([
        supabase
          .from('productos')
          .select(
            'id, codigo, nombre_producto, categoria, tematica, cantidad, precio_publico, precio_anterior, imagen_url, es_bestseller, visible_catalogo'
          )
          .eq('visible_catalogo', true)
          .neq('categoria', 'REPOSTERÍA')
          .gt('cantidad', 0)
          .order('es_bestseller', { ascending: false })
          .order('nombre_producto', { ascending: true }),
        supabase
          .from('web_banners')
          .select('*')
          .eq('activo', true)
          .order('orden', { ascending: true }),
        MOSTRAR_CALENDARIO
          ? supabase
              .from('calendario_24_dias')
              .select('*')
              .eq('activo', true)
              .order('dia', { ascending: true })
          : Promise.resolve({ data: [], error: null }),
      ])

      if (cancelado) return
      if (!resProd.error) setProductos(resProd.data || [])
      if (!resBan.error) setBanners(resBan.data || [])
      if (!resCal.error) setDiasCalendario(resCal.data || [])
      setCargando(false)
    }
    cargarTienda()
    return () => {
      cancelado = true
    }
  }, [])

  // 3. Cerrar y bloquear el modal del 15% al iniciar sesión con Google
  useEffect(() => {
    if (!usuario) return
    setMostrarPopupBienvenida(false)
    localStorage.setItem('destellos_google_logueado', '1')
  }, [usuario])

  useEffect(() => {
    if (usuario || seccion === 'admin') {
      setMostrarPopupBienvenida(false)
      return
    }
    const yaLogueado = localStorage.getItem('destellos_google_logueado') === '1'
    const yaCerro = sessionStorage.getItem('destellos_popup_cerrado') === '1'
    if (yaLogueado || yaCerro) return

    const timer = setTimeout(() => {
      setMostrarPopupBienvenida(true)
    }, 4000)

    return () => clearTimeout(timer)
  }, [usuario, seccion])

  async function loginGoogle() {
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    })
  }

  async function cerrarSesion() {
    localStorage.removeItem('destellos_google_logueado')
    await supabase.auth.signOut()
    setSeccion('inicio')
  }

  function cerrarPopup() {
    sessionStorage.setItem('destellos_popup_cerrado', '1')
    setMostrarPopupBienvenida(false)
  }

  // 4. Rastreo ligero de interés al abrir un producto
  async function abrirProducto(prod) {
    setProductoModal(prod)

    try {
      const raw = localStorage.getItem(INTERES_STORAGE_KEY)
      const mapa = raw ? JSON.parse(raw) : {}
      mapa[prod.id] = (Number(mapa[prod.id]) || 0) + 1
      localStorage.setItem(INTERES_STORAGE_KEY, JSON.stringify(mapa))
    } catch {
      // Ignorar errores de storage
    }

    try {
      await supabase.rpc('incrementar_vista_producto', { p_id: prod.id })
    } catch {
      // Fallback silencioso si la RPC no está creada aún
    }
  }

  // 5. Toggle Wishlist
  async function toggleFavorito(prodId) {
    const existe = wishlist.includes(prodId)
    const siguiente = existe
      ? wishlist.filter((id) => id !== prodId)
      : [...wishlist, prodId]

    setWishlist(siguiente)
    localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(siguiente))

    if (usuario) {
      await supabase
        .from('clientes_web')
        .update({ wishlist: siguiente })
        .eq('id', usuario.id)
    }
  }

  const bannerHero = banners.find((b) => b.ubicacion === 'HERO')
  const bannersAcordeon = banners.filter((b) => b.ubicacion === 'ACORDEON')

  const tematicasPines = useMemo(
    () =>
      Array.from(
        new Set(
          productos
            .filter((p) => p.categoria === 'PINES' && p.tematica?.trim())
            .map((p) => p.tematica.trim().toUpperCase())
        )
      ).sort(),
    [productos]
  )

  const productosFiltrados = useMemo(() => {
    return productos.filter((p) => {
      if (soloFavoritos && !wishlist.includes(p.id)) return false
      const okCat = categoria === 'TODAS' || p.categoria === categoria
      const okTem =
        categoria !== 'PINES' ||
        tematica === 'TODAS' ||
        p.tematica?.toUpperCase() === tematica
      const q = busqueda.trim().toLowerCase()
      const okQ =
        !q ||
        p.nombre_producto?.toLowerCase().includes(q) ||
        p.tematica?.toLowerCase().includes(q) ||
        p.codigo?.toLowerCase().includes(q)
      return okCat && okTem && okQ
    })
  }, [productos, soloFavoritos, wishlist, categoria, tematica, busqueda])

  const productosFavoritos = useMemo(
    () => productos.filter((p) => wishlist.includes(p.id)),
    [productos, wishlist]
  )

  function irACategoria(cat) {
    setSoloFavoritos(false)
    setCategoria(cat || 'TODAS')
    setTematica('TODAS')
    setSeccion('inicio')
    setTimeout(() => {
      document.getElementById('catalogo-grid')?.scrollIntoView({ behavior: 'smooth' })
    }, 80)
  }

  function agregarABolsa(prod) {
    setBolsa((prev) => {
      const existe = prev.find((i) => i.id === prod.id)
      if (existe) {
        if (existe.qty >= prod.cantidad) return prev
        return prev.map((i) => (i.id === prod.id ? { ...i, qty: i.qty + 1 } : i))
      }
      return [...prev, { ...prod, qty: 1 }]
    })
  }

  function cambiarQty(id, delta, max) {
    setBolsa((prev) =>
      prev
        .map((i) => {
          if (i.id !== id) return i
          const next = i.qty + delta
          if (next > max) return i
          return next > 0 ? { ...i, qty: next } : null
        })
        .filter(Boolean)
    )
  }

  const subtotalBolsa = bolsa.reduce(
    (s, i) => s + Number(i.precio_publico) * i.qty,
    0
  )
  const totalPiezas = bolsa.reduce((s, i) => s + i.qty, 0)

  const aplicaBienvenida = Boolean(
    usuario && perfilCliente && !perfilCliente.descuento_primera_compra_usado
  )
  const descuentoBolsa = aplicaBienvenida ? subtotalBolsa * 0.15 : 0
  const totalFinal = Math.max(0, subtotalBolsa - descuentoBolsa)

  function construirTextoDM(itemsList, sub, desc, tot, conDescuento) {
    const lineas = itemsList.map(
      (i) => `• ${i.qty}x ${i.nombre_producto} ($${(Number(i.precio_publico) * i.qty).toFixed(0)})`
    )
    const lineaDesc = conDescuento
      ? `\nDescuento 1ra compra (15%): -$${desc.toFixed(2)}`
      : ''
    return `¡Hola Destellos! Quiero confirmar este pedido:\n\n${lineas.join('\n')}\n\nSubtotal: $${sub.toFixed(2)}${lineaDesc}\nTotal estimado: $${tot.toFixed(2)} MXN`
  }

  async function confirmarPedidoWeb() {
    if (bolsa.length === 0) return
    setEnviandoPedido(true)

    const textoDM = construirTextoDM(
      bolsa,
      subtotalBolsa,
      descuentoBolsa,
      totalFinal,
      aplicaBienvenida
    )

    try {
      const payloadPedido = {
        cliente_id: usuario?.id || null,
        cliente_nombre:
          perfilCliente?.nombre ||
          usuario?.user_metadata?.full_name ||
          'Cliente Invitado',
        cliente_email: usuario?.email || null,
        items: bolsa.map((i) => ({
          id: i.id,
          nombre_producto: i.nombre_producto,
          qty: i.qty,
          precio_unitario: Number(i.precio_publico),
          subtotal: Number(i.precio_publico) * i.qty,
        })),
        subtotal: subtotalBolsa,
        descuento_aplicado: descuentoBolsa,
        total: totalFinal,
        uso_descuento_bienvenida: aplicaBienvenida,
        estado: 'PENDIENTE_DM',
      }

      await supabase.from('pedidos_web').insert([payloadPedido])

      if (aplicaBienvenida && usuario) {
        await supabase
          .from('clientes_web')
          .update({ descuento_primera_compra_usado: true })
          .eq('id', usuario.id)
        setPerfilCliente((prev) =>
          prev ? { ...prev, descuento_primera_compra_usado: true } : prev
        )
      }

      await navigator.clipboard.writeText(textoDM)
      setCopiado(true)
      setPedidoConfirmado({ textoDM, total: totalFinal })
      setBolsa([])

      setTimeout(() => {
        window.location.href = INSTAGRAM_DM_URL
      }, 800)
    } catch (err) {
      console.error('Error registrando pedido:', err)
      await navigator.clipboard.writeText(textoDM)
      window.location.href = INSTAGRAM_DM_URL
    } finally {
      setEnviandoPedido(false)
    }
  }

  const hoyISO = new Date().toISOString().slice(0, 10)

  if (seccion === 'admin' && esAdmin) {
    return (
      <PanelAdmin
        usuarioEmail={usuario.email}
        onVolverTienda={() => setSeccion('inicio')}
      />
    )
  }

  return (
    <div className="min-h-[100dvh] bg-[#FCFAFD] text-[#231F26] pb-24">
      {/* Cinta superior */}
      <div className="bg-[#4A315A] text-[#F3EDF7] text-[10px] sm:text-xs tracking-[0.18em] uppercase text-center py-1.5 px-3">
        {aplicaBienvenida
          ? '15% OFF activo en tu primer pedido'
          : '15% OFF al registrarte con Google • Guasave, Sin.'}
      </div>

      {/* Header compacto sticky */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#C5A059]/25">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-2">
          <button
            onClick={() => {
              setSeccion('inicio')
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }}
            className="flex items-center gap-2.5 cursor-pointer"
          >
            <img
              src="/logo-destellos.png"
              alt="Destellos"
              className="w-9 h-9 rounded-full object-cover border border-[#C5A059]/50 bg-white shrink-0"
            />
            <div className="text-left leading-none">
              <span className="font-serif-brand text-2xl text-[#4A315A] font-semibold tracking-wide block">
                Destellos
              </span>
              <span className="text-[9px] uppercase tracking-[0.22em] text-[#C5A059]">
                @{INSTAGRAM_HANDLE}
              </span>
            </div>
          </button>

          <div className="flex items-center gap-1.5 sm:gap-2.5">
            {MOSTRAR_CALENDARIO && (
              <button
                onClick={() =>
                  setSeccion(seccion === 'calendario' ? 'inicio' : 'calendario')
                }
                className={`px-2.5 sm:px-3.5 py-1.5 rounded-full text-[11px] tracking-wider border flex items-center gap-1 cursor-pointer transition-colors ${
                  seccion === 'calendario'
                    ? 'bg-[#4A315A] text-white border-[#4A315A]'
                    : 'border-[#C5A059]/50 text-[#4A315A] bg-[#F3EDF7]/50'
                }`}
              >
                <Calendar size={12} />
                <span className="hidden xs:inline">24 Días</span>
              </button>
            )}

            {esAdmin && (
              <button
                onClick={() => setSeccion('admin')}
                className="px-2.5 py-1.5 rounded-full bg-[#C5A059]/15 border border-[#C5A059] text-[#4A315A] text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                title="Panel Admin"
              >
                <Shield size={12} />
                <span className="hidden sm:inline">Admin</span>
              </button>
            )}

            <button
              onClick={() => setWishlistAbierta(true)}
              className="relative p-2 text-[#4A315A] cursor-pointer"
              aria-label="Abrir wishlist"
            >
              <Heart
                size={18}
                strokeWidth={1.6}
                fill={wishlist.length > 0 ? '#C5A059' : 'none'}
                className={wishlist.length > 0 ? 'text-[#C5A059]' : ''}
              />
              {wishlist.length > 0 && (
                <span className="absolute top-0.5 right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#C5A059] text-white text-[9px] font-semibold flex items-center justify-center">
                  {wishlist.length}
                </span>
              )}
            </button>

            {usuario ? (
              <button
                onClick={cerrarSesion}
                className="p-2 text-[#4A315A]/70 hover:text-[#4A315A] cursor-pointer"
                title={`Cerrar sesión (${usuario.email})`}
              >
                <LogOut size={17} />
              </button>
            ) : (
              <button
                onClick={loginGoogle}
                className="p-2 text-[#4A315A] hover:opacity-75 cursor-pointer"
                title="Entrar con Google (15% OFF)"
              >
                <User size={18} strokeWidth={1.6} />
              </button>
            )}

            <button
              onClick={() => {
                setPedidoConfirmado(null)
                setBolsaAbierta(true)
              }}
              className="relative p-2 text-[#4A315A] cursor-pointer"
              aria-label="Abrir bolsa"
            >
              <ShoppingBag size={19} strokeWidth={1.6} />
              {totalPiezas > 0 && (
                <span className="absolute top-0.5 right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#4A315A] text-white text-[10px] font-medium flex items-center justify-center">
                  {totalPiezas}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {seccion === 'inicio' || !MOSTRAR_CALENDARIO ? (
        <>
          {/* HERO EDITORIAL FULL-BLEED */}
          <section className="relative h-[68vh] sm:h-[74vh] min-h-[420px] w-full overflow-hidden bg-[#4A315A]">
            <img
              src={
                bannerHero?.imagen_url ||
                'https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?w=1200&q=85'
              }
              alt={bannerHero?.titulo || 'Destellos Joyería'}
              className="w-full h-full object-cover brightness-75"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#231F26]/85 via-[#4A315A]/25 to-transparent" />
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7 }}
              className="absolute bottom-8 sm:bottom-12 inset-x-5 max-w-6xl mx-auto text-white"
            >
              <span className="inline-block px-3 py-1 bg-[#C5A059] text-[#231F26] text-[10px] font-semibold uppercase tracking-[0.2em] mb-3">
                {bannerHero?.etiqueta || 'Nueva Colección'}
              </span>
              <h1 className="font-serif-brand text-4xl sm:text-6xl font-medium leading-[1.05] max-w-xl">
                {bannerHero?.titulo || 'Detalles pensados para brillar contigo'}
              </h1>
              {bannerHero?.subtitulo && (
                <p className="text-sm text-white/85 mt-2 max-w-md">
                  {bannerHero.subtitulo}
                </p>
              )}
              <div className="flex flex-wrap gap-3 mt-5">
                <button
                  onClick={() =>
                    irACategoria(bannerHero?.categoria_destino || 'TODAS')
                  }
                  className="px-6 py-3 bg-white text-[#4A315A] text-xs uppercase tracking-[0.2em] font-semibold flex items-center gap-2 cursor-pointer"
                >
                  Ver catálogo <ArrowRight size={14} />
                </button>
              </div>
            </motion.div>
          </section>

          {/* ACORDEÓN INTERACTIVO */}
          <AcordeonCategorias
            banners={bannersAcordeon}
            onSeleccionarCategoria={irACategoria}
          />

          {/* CATÁLOGO PRINCIPAL */}
          <main
            id="catalogo-grid"
            className="max-w-6xl mx-auto px-3.5 sm:px-6 pt-4 pb-8"
          >
            <div className="flex items-end justify-between gap-3 mb-4">
              <div>
                <p className="text-[10px] uppercase tracking-[0.28em] text-[#C5A059]">
                  Catálogo en línea
                </p>
                <h2 className="font-serif-brand text-3xl text-[#4A315A]">
                  {soloFavoritos ? 'Mi Wishlist' : 'Piezas Disponibles'}
                </h2>
              </div>

              {wishlist.length > 0 && (
                <button
                  onClick={() => setSoloFavoritos((prev) => !prev)}
                  className={`px-3.5 py-1.5 rounded-full text-xs border flex items-center gap-1.5 cursor-pointer ${
                    soloFavoritos
                      ? 'bg-[#4A315A] text-white border-[#4A315A]'
                      : 'bg-white text-[#4A315A] border-[#C5A059]/40'
                  }`}
                >
                  <Heart size={13} fill={soloFavoritos ? 'currentColor' : 'none'} />
                  {soloFavoritos ? 'Ver todo' : `Favoritos (${wishlist.length})`}
                </button>
              )}
            </div>

            {/* Buscador */}
            <div className="relative mb-3">
              <Search
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#4A315A]/50"
              />
              <input
                type="text"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar aretes, cadenas, pines..."
                className="w-full pl-10 pr-9 py-2.5 bg-white border border-[#4A315A]/15 rounded-full text-sm focus:outline-none focus:border-[#C5A059]"
              />
              {busqueda && (
                <button
                  onClick={() => setBusqueda('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-[#4A315A] cursor-pointer"
                  aria-label="Limpiar búsqueda"
                >
                  <X size={15} />
                </button>
              )}
            </div>

            {/* Chips de categoría */}
            <div className="flex gap-2 overflow-x-auto pb-3">
              {CATEGORIAS.map((cat) => {
                const activa = categoria === cat.id
                return (
                  <button
                    key={cat.id}
                    onClick={() => {
                      setCategoria(cat.id)
                      setTematica('TODAS')
                    }}
                    className={`px-4 py-1.5 rounded-full text-xs whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      activa
                        ? 'bg-[#4A315A] text-white font-medium'
                        : 'bg-white text-[#4A315A]/80 border border-[#4A315A]/15 hover:border-[#C5A059]'
                    }`}
                  >
                    {cat.label}
                  </button>
                )
              })}
            </div>

            {/* Subfiltro temáticas en Pines */}
            {categoria === 'PINES' && tematicasPines.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-3">
                <Layers size={13} className="text-[#C5A059] shrink-0" />
                <button
                  onClick={() => setTematica('TODAS')}
                  className={`px-3 py-1 rounded-full text-[11px] shrink-0 border cursor-pointer ${
                    tematica === 'TODAS'
                      ? 'bg-[#C5A059] text-white border-[#C5A059]'
                      : 'bg-white text-[#4A315A] border-[#C5A059]/40'
                  }`}
                >
                  Todas
                </button>
                {tematicasPines.map((t) => (
                  <button
                    key={t}
                    onClick={() => setTematica(t)}
                    className={`px-3 py-1 rounded-full text-[11px] shrink-0 border cursor-pointer ${
                      tematica === t
                        ? 'bg-[#C5A059] text-white border-[#C5A059]'
                        : 'bg-white text-[#4A315A] border-[#C5A059]/40'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            )}

            {/* Grid 2 columnas en móvil */}
            {cargando ? (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 mt-2">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div
                    key={i}
                    className="aspect-[4/5] bg-[#F3EDF7] animate-pulse rounded-sm"
                  />
                ))}
              </div>
            ) : productosFiltrados.length === 0 ? (
              <p className="text-center text-sm text-gray-400 py-16">
                No encontramos piezas con ese filtro.
              </p>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-3.5 gap-y-6 mt-1">
                {productosFiltrados.map((prod, idx) => {
                  const enBolsa = bolsa.find((i) => i.id === prod.id)
                  const esFav = wishlist.includes(prod.id)
                  return (
                    <motion.article
                      key={prod.id}
                      initial={{ opacity: 0, y: 16 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 0.15 }}
                      transition={{
                        duration: 0.4,
                        delay: Math.min(idx % 4, 3) * 0.05,
                      }}
                      className="flex flex-col"
                    >
                      <div
                        onClick={() => abrirProducto(prod)}
                        className="relative aspect-[4/5] w-full bg-[#F3EDF7] overflow-hidden border border-[#C5A059]/20 cursor-pointer group"
                      >
                        {prod.imagen_url ? (
                          <img
                            src={prod.imagen_url}
                            alt={prod.nombre_producto}
                            loading="lazy"
                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center text-[#4A315A]/35">
                            <Sparkles size={26} strokeWidth={1.3} />
                            <span className="text-[10px] uppercase tracking-widest mt-1.5">
                              Destellos
                            </span>
                          </div>
                        )}

                        {prod.es_bestseller && (
                          <span className="absolute top-2 left-2 bg-white/95 text-[#4A315A] text-[9px] font-semibold uppercase tracking-[0.16em] px-2 py-0.5 border border-[#C5A059]/40">
                            Bestseller
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            toggleFavorito(prod.id)
                          }}
                          className="absolute top-2 right-2 w-8 h-8 rounded-full bg-white/90 text-[#4A315A] flex items-center justify-center shadow-xs cursor-pointer"
                          aria-label="Guardar en wishlist"
                        >
                          <Heart
                            size={15}
                            fill={esFav ? '#C5A059' : 'none'}
                            className={esFav ? 'text-[#C5A059]' : ''}
                          />
                        </button>

                        <span className="absolute bottom-2 right-2 w-8 h-8 rounded-full bg-white/90 text-[#4A315A] flex items-center justify-center shadow-xs">
                          <ZoomIn size={15} />
                        </span>
                      </div>

                      <div className="pt-2 flex-1 flex flex-col justify-between">
                        <div>
                          <p className="text-[10px] uppercase tracking-[0.14em] text-[#C5A059] truncate">
                            {prod.tematica || prod.categoria}
                          </p>
                          <h3 className="font-serif-brand text-lg leading-tight text-[#231F26] line-clamp-2">
                            {prod.nombre_producto}
                          </h3>
                        </div>

                        <div className="mt-2 flex items-center justify-between gap-2">
                          <div className="leading-tight">
                            <span className="text-sm font-semibold text-[#4A315A] block">
                              ${Number(prod.precio_publico).toFixed(0)}
                            </span>
                            {prod.precio_anterior &&
                              Number(prod.precio_anterior) >
                                Number(prod.precio_publico) && (
                                <span className="text-[11px] line-through text-gray-400">
                                  ${Number(prod.precio_anterior).toFixed(0)}
                                </span>
                              )}
                          </div>

                          {enBolsa ? (
                            <div className="flex items-center gap-1.5 border border-[#4A315A] rounded-full px-2 py-0.5 text-xs">
                              <button
                                onClick={() =>
                                  cambiarQty(prod.id, -1, prod.cantidad)
                                }
                                className="cursor-pointer"
                              >
                                <Minus size={11} />
                              </button>
                              <span className="font-semibold">{enBolsa.qty}</span>
                              <button
                                onClick={() =>
                                  cambiarQty(prod.id, 1, prod.cantidad)
                                }
                                className="cursor-pointer"
                              >
                                <Plus size={11} />
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => agregarABolsa(prod)}
                              className="px-3 py-1 rounded-full bg-[#4A315A] text-white text-[11px] tracking-wide cursor-pointer"
                            >
                              Pedir
                            </button>
                          )}
                        </div>
                      </div>
                    </motion.article>
                  )
                })}
              </div>
            )}
          </main>
        </>
      ) : (
        <main className="max-w-4xl mx-auto px-4 py-8">
          <div className="text-center mb-8">
            <p className="text-[10px] uppercase tracking-[0.28em] text-[#C5A059]">
              Dinámica de Temporada
            </p>
            <h1 className="font-serif-brand text-4xl text-[#4A315A] mt-1">
              24 Días de Destellos
            </h1>
          </div>
          <div className="grid grid-cols-4 sm:grid-cols-6 gap-2.5">
            {Array.from({ length: 24 }, (_, idx) => {
              const num = idx + 1
              const info = diasCalendario.find((d) => d.dia === num)
              const desbloqueado = info ? info.fecha_desbloqueo <= hoyISO : false
              return (
                <button
                  key={num}
                  onClick={() => desbloqueado && setDiaModal(info)}
                  className={`aspect-square flex flex-col items-center justify-center border rounded-lg ${
                    desbloqueado
                      ? 'bg-white border-[#C5A059] text-[#4A315A] cursor-pointer'
                      : 'bg-[#F3EDF7]/70 border-[#4A315A]/10 text-[#4A315A]/35 cursor-not-allowed'
                  }`}
                >
                  <span className="font-serif-brand text-2xl">{num}</span>
                  {!desbloqueado && <Lock size={11} className="mt-0.5 opacity-45" />}
                </button>
              )
            })}
          </div>
        </main>
      )}

      {/* Barra flotante inferior */}
      {totalPiezas > 0 && !bolsaAbierta && (
        <div className="fixed bottom-4 inset-x-4 max-w-md mx-auto z-30">
          <button
            onClick={() => {
              setPedidoConfirmado(null)
              setBolsaAbierta(true)
            }}
            className="w-full py-3.5 px-5 rounded-full bg-[#4A315A] text-white shadow-xl flex items-center justify-between text-xs uppercase tracking-[0.16em] cursor-pointer"
          >
            <span>
              Bolsa ({totalPiezas} {totalPiezas === 1 ? 'pieza' : 'piezas'})
            </span>
            <span className="font-semibold">${totalFinal.toFixed(2)} MXN →</span>
          </button>
        </div>
      )}

      {/* Modal Bienvenida 15% OFF */}
      <ModalBienvenida
        abierto={mostrarPopupBienvenida}
        onCerrar={cerrarPopup}
        onLoginGoogle={loginGoogle}
      />

      {/* Drawer Wishlist */}
      {wishlistAbierta && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex justify-end"
          onClick={() => setWishlistAbierta(false)}
        >
          <div
            className="bg-white w-full max-w-md h-full p-5 flex flex-col justify-between shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#C5A059]/30 pb-3">
              <h3 className="font-serif-brand text-2xl text-[#4A315A]">
                Mi Wishlist
              </h3>
              <button
                onClick={() => setWishlistAbierta(false)}
                className="text-gray-400 hover:text-[#4A315A] cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-3">
              {productosFavoritos.length === 0 ? (
                <p className="text-sm text-gray-400 text-center py-12">
                  Toca el corazón en cualquier pieza para guardarla aquí.
                </p>
              ) : (
                productosFavoritos.map((item) => (
                  <div
                    key={item.id}
                    className="flex gap-3 items-center border-b border-gray-100 pb-3"
                  >
                    <div className="w-14 h-18 bg-[#F3EDF7] shrink-0 overflow-hidden">
                      {item.imagen_url && (
                        <img
                          src={item.imagen_url}
                          alt={item.nombre_producto}
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-serif-brand text-lg leading-tight text-[#231F26] truncate">
                        {item.nombre_producto}
                      </p>
                      <p className="text-xs text-[#4A315A]">
                        ${Number(item.precio_publico).toFixed(2)} MXN
                      </p>
                      <div className="flex items-center gap-2 mt-1.5">
                        <button
                          onClick={() => {
                            agregarABolsa(item)
                            setWishlistAbierta(false)
                            setBolsaAbierta(true)
                          }}
                          className="px-3 py-1 rounded-full bg-[#4A315A] text-white text-[10px] uppercase tracking-wider cursor-pointer"
                        >
                          Agregar a bolsa
                        </button>
                        <button
                          onClick={() => toggleFavorito(item.id)}
                          className="text-[11px] text-gray-400 underline cursor-pointer"
                        >
                          Quitar
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Foto Ampliada */}
      <AnimatePresence>
        {productoModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/55 flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setProductoModal(null)}
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              className="bg-white w-full max-w-2xl rounded-t-2xl sm:rounded-none grid grid-cols-1 sm:grid-cols-2 overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="aspect-square sm:aspect-[4/5] bg-[#F3EDF7]">
                {productoModal.imagen_url && (
                  <img
                    src={productoModal.imagen_url}
                    alt={productoModal.nombre_producto}
                    className="w-full h-full object-cover"
                  />
                )}
              </div>
              <div className="p-6 flex flex-col justify-between">
                <div>
                  <div className="flex justify-between items-start">
                    <span className="text-[10px] uppercase tracking-[0.2em] text-[#C5A059]">
                      {productoModal.tematica || productoModal.categoria}
                    </span>
                    <button
                      onClick={() => setProductoModal(null)}
                      className="text-gray-400 hover:text-[#4A315A] cursor-pointer"
                    >
                      <X size={20} />
                    </button>
                  </div>
                  <h3 className="font-serif-brand text-3xl text-[#4A315A] mt-2">
                    {productoModal.nombre_producto}
                  </h3>
                  <div className="flex items-baseline gap-2.5 mt-2">
                    <p className="text-xl text-[#231F26] font-medium">
                      ${Number(productoModal.precio_publico).toFixed(2)} MXN
                    </p>
                    {productoModal.precio_anterior &&
                      Number(productoModal.precio_anterior) >
                        Number(productoModal.precio_publico) && (
                        <p className="text-sm line-through text-gray-400">
                          ${Number(productoModal.precio_anterior).toFixed(2)}
                        </p>
                      )}
                  </div>
                  <p className="text-xs text-gray-500 mt-3">
                    Disponibles: {productoModal.cantidad}
                  </p>
                </div>
                <div className="flex gap-2 mt-6">
                  <button
                    onClick={() => toggleFavorito(productoModal.id)}
                    className="px-4 py-3.5 border border-[#C5A059] text-[#4A315A] cursor-pointer"
                    aria-label="Favorito"
                  >
                    <Heart
                      size={18}
                      fill={
                        wishlist.includes(productoModal.id) ? '#C5A059' : 'none'
                      }
                      className={
                        wishlist.includes(productoModal.id) ? 'text-[#C5A059]' : ''
                      }
                    />
                  </button>
                  <button
                    onClick={() => {
                      agregarABolsa(productoModal)
                      setProductoModal(null)
                      setBolsaAbierta(true)
                    }}
                    className="flex-1 py-3.5 bg-[#4A315A] text-white text-xs uppercase tracking-[0.2em] cursor-pointer"
                  >
                    Agregar a mi pedido
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal Día del Calendario */}
      {diaModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setDiaModal(null)}
        >
          <div
            className="bg-white max-w-sm w-full p-7 text-center border border-[#C5A059] rounded-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-[10px] uppercase tracking-[0.28em] text-[#C5A059]">
              Día {diaModal.dia}
            </p>
            <h3 className="font-serif-brand text-3xl text-[#4A315A] mt-1">
              {diaModal.titulo}
            </h3>
            <p className="text-sm text-gray-600 mt-2">{diaModal.descripcion}</p>
            <button
              onClick={() => setDiaModal(null)}
              className="mt-5 w-full py-2.5 bg-[#4A315A] text-white text-xs uppercase tracking-[0.2em] rounded-full cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}

      {/* Drawer Bolsa de Pedido */}
      {bolsaAbierta && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex justify-end"
          onClick={() => setBolsaAbierta(false)}
        >
          <div
            className="bg-white w-full max-w-md h-full p-5 flex flex-col justify-between shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#C5A059]/30 pb-3">
              <h3 className="font-serif-brand text-2xl text-[#4A315A]">
                Tu Pedido
              </h3>
              <button
                onClick={() => setBolsaAbierta(false)}
                className="text-gray-400 hover:text-[#4A315A] cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            {pedidoConfirmado ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center space-y-4 py-8">
                <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center">
                  <Check size={24} />
                </div>
                <h4 className="font-serif-brand text-3xl text-[#4A315A]">
                  ¡Abriendo Instagram!
                </h4>
                <p className="text-xs text-gray-500 max-w-xs">
                  Copiamos tu pedido por{' '}
                  <strong>${pedidoConfirmado.total.toFixed(2)} MXN</strong>. Si no
                  se abrió el chat, toca el botón para pegar y enviar.
                </p>
                <a
                  href={INSTAGRAM_DM_URL}
                  className="w-full py-3.5 bg-[#4A315A] text-white text-xs uppercase tracking-[0.2em]"
                >
                  Ir a chat @{INSTAGRAM_HANDLE}
                </a>
                <button
                  onClick={() => {
                    setPedidoConfirmado(null)
                    setBolsaAbierta(false)
                  }}
                  className="text-xs text-gray-400 underline cursor-pointer"
                >
                  Seguir viendo el catálogo
                </button>
              </div>
            ) : (
              <>
                <div className="flex-1 overflow-y-auto py-4 space-y-3">
                  {bolsa.length === 0 ? (
                    <p className="text-sm text-gray-400 text-center py-12">
                      Tu bolsa está vacía.
                    </p>
                  ) : (
                    bolsa.map((item) => (
                      <div
                        key={item.id}
                        className="flex gap-3 items-center border-b border-gray-100 pb-3"
                      >
                        <div className="w-14 h-18 bg-[#F3EDF7] shrink-0 overflow-hidden">
                          {item.imagen_url && (
                            <img
                              src={item.imagen_url}
                              alt={item.nombre_producto}
                              className="w-full h-full object-cover"
                            />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-serif-brand text-lg leading-tight text-[#231F26] truncate">
                            {item.nombre_producto}
                          </p>
                          <p className="text-xs text-[#4A315A]">
                            ${Number(item.precio_publico).toFixed(2)} c/u
                          </p>
                          <div className="flex items-center gap-3 mt-1.5">
                            <button
                              onClick={() =>
                                cambiarQty(item.id, -1, item.cantidad)
                              }
                              className="p-1 border border-gray-200 cursor-pointer"
                            >
                              <Minus size={12} />
                            </button>
                            <span className="text-xs font-medium">{item.qty}</span>
                            <button
                              onClick={() =>
                                cambiarQty(item.id, 1, item.cantidad)
                              }
                              className="p-1 border border-gray-200 cursor-pointer"
                            >
                              <Plus size={12} />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {bolsa.length > 0 && (
                  <div className="border-t border-[#C5A059]/30 pt-4 space-y-2.5">
                    {!usuario && (
                      <button
                        onClick={loginGoogle}
                        className="w-full py-2 bg-[#F3EDF7] border border-[#C5A059]/40 text-[#4A315A] text-[11px] font-medium cursor-pointer"
                      >
                        Inicia sesión con Google para activar 15% OFF
                      </button>
                    )}

                    <div className="flex justify-between text-xs text-gray-500">
                      <span>Subtotal</span>
                      <span>${subtotalBolsa.toFixed(2)} MXN</span>
                    </div>

                    {aplicaBienvenida && (
                      <div className="flex justify-between text-xs text-emerald-700 font-medium">
                        <span>15% OFF 1ra Compra</span>
                        <span>-${descuentoBolsa.toFixed(2)} MXN</span>
                      </div>
                    )}

                    <div className="flex justify-between text-sm font-semibold text-[#4A315A] pt-1">
                      <span className="uppercase tracking-widest text-xs">
                        Total
                      </span>
                      <span>${totalFinal.toFixed(2)} MXN</span>
                    </div>

                    <button
                      onClick={confirmarPedidoWeb}
                      disabled={enviandoPedido}
                      className="w-full py-3.5 bg-[#4A315A] text-white text-xs uppercase tracking-[0.18em] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      {enviandoPedido ? (
                        'Registrando...'
                      ) : copiado ? (
                        <>
                          <Check size={14} /> Copiado • Abriendo DM
                        </>
                      ) : (
                        <>
                          <Copy size={14} /> Pedir por DM (copia lista)
                        </>
                      )}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
