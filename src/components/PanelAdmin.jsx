import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import {
  Package,
  Image as ImageIcon,
  Calendar,
  ShoppingBag,
  Plus,
  Trash2,
  Edit2,
  Camera,
  Star,
  Eye,
  EyeOff,
  Check,
  X,
  ArrowLeft,
  RefreshCw,
} from 'lucide-react'

const CATEGORIAS = [
  'RELOJES',
  'CADENAS-COLLARES',
  'ARETES',
  'PULSERAS',
  'ANILLOS',
  'LLAVEROS',
  'PINES',
]
const MOSTRAR_CALENDARIO = false


const UBICACIONES_BANNER = [
  { id: 'HERO', label: 'Portada Principal (Hero)' },
  { id: 'ACORDEON', label: 'Acordeón Categorías (01-05)' },
  { id: 'COLECCION', label: 'Bloque Editorial / Colección' },
  { id: 'POPUP', label: 'Imagen Pop-up Bienvenida' },
]

// Comprime imágenes en el navegador antes de subirlas a Supabase Storage (máx 900px para alta nitidez en catálogo)
async function subirFotoStorage(file, prefijo = 'web') {
  const bitmap = await createImageBitmap(file)
  const canvas = document.createElement('canvas')
  const maxWidth = 900
  const scale = maxWidth / bitmap.width
  canvas.width = bitmap.width > maxWidth ? maxWidth : bitmap.width
  canvas.height = bitmap.width > maxWidth ? bitmap.height * scale : bitmap.height

  const ctx = canvas.getContext('2d')
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)

  const blob = await new Promise((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', 0.82)
  )
  const fileName = `${prefijo}_${crypto.randomUUID()}.jpg`

  const { error } = await supabase.storage
    .from('productos')
    .upload(fileName, blob, { contentType: 'image/jpeg' })

  if (error) throw error
  const { data } = supabase.storage.from('productos').getPublicUrl(fileName)
  return data.publicUrl
}

export default function PanelAdmin({ onVolverTienda, usuarioEmail }) {
  const [tab, setTab] = useState('productos') // 'productos' | 'banners' | 'calendario' | 'pedidos'
  const [cargando, setCargando] = useState(true)
  const [subiendo, setSubiendo] = useState(false)

  // Datos
  const [productos, setProductos] = useState([])
  const [banners, setBanners] = useState([])
  const [dias, setDias] = useState([])
  const [pedidos, setPedidos] = useState([])

  // Filtros Productos
  const [busqueda, setBusqueda] = useState('')
  const [catFiltro, setCatFiltro] = useState('TODAS')

  // Formulario Producto (Crear / Editar)
  const [editandoProdId, setEditandoProdId] = useState(null)
  const [formProd, setFormProd] = useState({
    codigo: '',
    nombre_producto: '',
    categoria: 'CADENAS-COLLARES',
    tematica: '',
    cantidad: 1,
    precio_publico: '',
    precio_anterior: '',
    imagen_url: '',
    es_bestseller: false,
    visible_catalogo: true,
  })

  // Formulario Banner
  const [formBanner, setFormBanner] = useState({
    ubicacion: 'HERO',
    orden: 1,
    etiqueta: '01',
    titulo: '',
    subtitulo: '',
    imagen_url: '',
    categoria_destino: 'TODAS',
  })

  // Formulario Día Calendario
  const [formDia, setFormDia] = useState({
    dia: 1,
    fecha_desbloqueo: '2026-12-01',
    titulo: '',
    tipo: 'PROMO',
    descripcion: '',
    codigo_promo: '',
  })

  async function cargarTodo() {
    setCargando(true)
    const [resProd, resBan, resCal, resPed] = await Promise.all([
      supabase
        .from('productos')
        .select('*')
        .neq('categoria', 'REPOSTERÍA')
        .order('created_at', { ascending: false }),
      supabase.from('web_banners').select('*').order('orden', { ascending: true }),
      supabase.from('calendario_24_dias').select('*').order('dia', { ascending: true }),
      supabase.from('pedidos_web').select('*').order('created_at', { ascending: false }),
    ])

    if (!resProd.error) setProductos(resProd.data || [])
    if (!resBan.error) setBanners(resBan.data || [])
    if (!resCal.error) setDias(resCal.data || [])
    if (!resPed.error) setPedidos(resPed.data || [])
    setCargando(false)
  }

  useEffect(() => {
    let cancelado = false
    async function init() {
      const [resProd, resBan, resCal, resPed] = await Promise.all([
        supabase
          .from('productos')
          .select('*')
          .neq('categoria', 'REPOSTERÍA')
          .order('created_at', { ascending: false }),
        supabase.from('web_banners').select('*').order('orden', { ascending: true }),
        supabase.from('calendario_24_dias').select('*').order('dia', { ascending: true }),
        supabase.from('pedidos_web').select('*').order('created_at', { ascending: false }),
      ])
      if (cancelado) return
      if (!resProd.error) setProductos(resProd.data || [])
      if (!resBan.error) setBanners(resBan.data || [])
      if (!resCal.error) setDias(resCal.data || [])
      if (!resPed.error) setPedidos(resPed.data || [])
      setCargando(false)
    }
    init()
    return () => {
      cancelado = true
    }
  }, [])

  // --- HANDLERS PRODUCTOS ---
  async function manejarFotoProducto(file) {
    if (!file) return
    setSubiendo(true)
    try {
      const url = await subirFotoStorage(file, 'prod')
      setFormProd((prev) => ({ ...prev, imagen_url: url }))
    } catch (err) {
      alert('Error subiendo imagen: ' + err.message)
    } finally {
      setSubiendo(false)
    }
  }

  function limpiarFormProd() {
    setEditandoProdId(null)
    setFormProd({
      codigo: '',
      nombre_producto: '',
      categoria: 'CADENAS-COLLARES',
      tematica: '',
      cantidad: 1,
      precio_publico: '',
      precio_anterior: '',
      imagen_url: '',
      es_bestseller: false,
      visible_catalogo: true,
    })
  }

  function cargarProductoEnForm(prod) {
    setEditandoProdId(prod.id)
    setFormProd({
      codigo: prod.codigo || '',
      nombre_producto: prod.nombre_producto || '',
      categoria: prod.categoria || 'CADENAS-COLLARES',
      tematica: prod.tematica || '',
      cantidad: prod.cantidad ?? 1,
      precio_publico: prod.precio_publico ?? '',
      precio_anterior: prod.precio_anterior ?? '',
      imagen_url: prod.imagen_url || '',
      es_bestseller: Boolean(prod.es_bestseller),
      visible_catalogo: prod.visible_catalogo !== false,
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function guardarProducto(e) {
    e.preventDefault()
    if (!formProd.nombre_producto || !formProd.precio_publico) {
      return alert('Completa al menos el nombre y el precio.')
    }

    const payload = {
      codigo: formProd.codigo.trim(),
      nombre_producto: formProd.nombre_producto.trim(),
      categoria: formProd.categoria,
      tematica: formProd.categoria === 'PINES' ? formProd.tematica.trim().toUpperCase() : '',
      cantidad: Number(formProd.cantidad) || 0,
      precio_publico: Number(formProd.precio_publico),
      precio_anterior: formProd.precio_anterior ? Number(formProd.precio_anterior) : null,
      imagen_url: formProd.imagen_url.trim(),
      es_bestseller: Boolean(formProd.es_bestseller),
      visible_catalogo: Boolean(formProd.visible_catalogo),
    }

    const { error } = editandoProdId
      ? await supabase.from('productos').update(payload).eq('id', editandoProdId)
      : await supabase.from('productos').insert([payload])

    if (error) {
      alert('Error al guardar producto: ' + error.message)
    } else {
      limpiarFormProd()
      cargarTodo()
    }
  }

  async function toggleCampoProducto(prod, campo) {
    const { error } = await supabase
      .from('productos')
      .update({ [campo]: !prod[campo] })
      .eq('id', prod.id)
    if (!error) cargarTodo()
  }

  async function eliminarProducto(prod) {
    if (!window.confirm(`¿Eliminar "${prod.nombre_producto}" permanentemente?`)) return
    const { error } = await supabase.from('productos').delete().eq('id', prod.id)
    if (!error) cargarTodo()
  }

  // --- HANDLERS BANNERS ---
  async function manejarFotoBanner(file) {
    if (!file) return
    setSubiendo(true)
    try {
      const url = await subirFotoStorage(file, 'banner')
      setFormBanner((prev) => ({ ...prev, imagen_url: url }))
    } catch (err) {
      alert('Error subiendo banner: ' + err.message)
    } finally {
      setSubiendo(false)
    }
  }

  async function guardarBanner(e) {
    e.preventDefault()
    if (!formBanner.titulo || !formBanner.imagen_url) {
      return alert('Agrega un título y una imagen para el banner.')
    }
    const { error } = await supabase.from('web_banners').insert([
      {
        ubicacion: formBanner.ubicacion,
        orden: Number(formBanner.orden) || 1,
        etiqueta: formBanner.etiqueta.trim(),
        titulo: formBanner.titulo.trim(),
        subtitulo: formBanner.subtitulo.trim(),
        imagen_url: formBanner.imagen_url.trim(),
        categoria_destino: formBanner.categoria_destino,
        activo: true,
      },
    ])
    if (error) {
      alert('Error guardando banner: ' + error.message)
    } else {
      setFormBanner({
        ubicacion: 'HERO',
        orden: banners.length + 1,
        etiqueta: '',
        titulo: '',
        subtitulo: '',
        imagen_url: '',
        categoria_destino: 'TODAS',
      })
      cargarTodo()
    }
  }

  async function eliminarBanner(id) {
    if (!window.confirm('¿Eliminar este banner?')) return
    await supabase.from('web_banners').delete().eq('id', id)
    cargarTodo()
  }

  // --- HANDLERS CALENDARIO 24 DÍAS ---
  async function guardarDiaCalendario(e) {
    e.preventDefault()
    if (!formDia.titulo || !formDia.descripcion) {
      return alert('Completa título y descripción del día.')
    }
    const { error } = await supabase.from('calendario_24_dias').upsert(
      [
        {
          dia: Number(formDia.dia),
          fecha_desbloqueo: formDia.fecha_desbloqueo,
          titulo: formDia.titulo.trim(),
          tipo: formDia.tipo,
          descripcion: formDia.descripcion.trim(),
          codigo_promo: formDia.codigo_promo.trim().toUpperCase(),
          activo: true,
        },
      ],
      { onConflict: 'dia' }
    )
    if (error) alert('Error guardando día: ' + error.message)
    else {
      alert(`Día ${formDia.dia} guardado correctamente.`)
      cargarTodo()
    }
  }

  // --- HANDLERS PEDIDOS WEB ---
  async function cambiarEstadoPedido(id, estado) {
    await supabase.from('pedidos_web').update({ estado }).eq('id', id)
    cargarTodo()
  }

  const productosFiltrados = productos.filter((p) => {
    const okCat = catFiltro === 'TODAS' || p.categoria === catFiltro
    const q = busqueda.trim().toLowerCase()
    const okQ =
      !q ||
      p.nombre_producto?.toLowerCase().includes(q) ||
      p.codigo?.toLowerCase().includes(q)
    return okCat && okQ
  })

  return (
    <div className="min-h-[100dvh] bg-[#FCFAFD] text-[#231F26] pb-16">
      {/* Header Admin */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#C5A059]/30 px-4 py-3">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {onVolverTienda && (
              <button
                onClick={onVolverTienda}
                className="p-2 rounded-full border border-[#4A315A]/20 text-[#4A315A] hover:bg-[#F3EDF7] cursor-pointer"
                title="Volver a la tienda"
              >
                <ArrowLeft size={16} />
              </button>
            )}
            <div>
              <h1 className="font-serif-brand text-2xl text-[#4A315A] font-semibold leading-none">
                Destellos Admin
              </h1>
              <span className="text-[11px] text-gray-400">{usuarioEmail}</span>
            </div>
          </div>

          <button
            onClick={cargarTodo}
            className="px-3 py-1.5 rounded-full border border-[#C5A059]/40 text-xs text-[#4A315A] flex items-center gap-1.5 cursor-pointer hover:bg-[#F3EDF7]"
          >
            <RefreshCw size={13} className={cargando ? 'animate-spin' : ''} />
            Actualizar
          </button>
        </div>

        {/* Pestañas */}
        <div className="max-w-6xl mx-auto flex gap-2 overflow-x-auto pt-3">
          {[
            { id: 'productos', label: `Productos (${productos.length})`, icon: Package },
            { id: 'banners', label: `Banners (${banners.length})`, icon: ImageIcon },
            { id: 'calendario', label: `24 Días (${dias.length})`, icon: Calendar },
            { id: 'pedidos', label: `Pedidos Web (${pedidos.length})`, icon: ShoppingBag },
          ].map((t) => {
            const Icon = t.icon
            const activo = tab === t.id
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`px-3.5 py-2 rounded-full text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  activo
                    ? 'bg-[#4A315A] text-white'
                    : 'bg-[#F3EDF7]/70 text-[#4A315A] hover:bg-[#F3EDF7]'
                }`}
              >
                <Icon size={14} /> {t.label}
              </button>
            )
          })}
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 pt-6">
        {/* ==================== TAB 1: PRODUCTOS ==================== */}
        {tab === 'productos' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Formulario Alta / Edición */}
            <form
              onSubmit={guardarProducto}
              className="lg:col-span-5 bg-white p-5 rounded-2xl border border-[#C5A059]/25 shadow-2xs space-y-3.5"
            >
              <div className="flex items-center justify-between border-b border-gray-100 pb-2.5">
                <h2 className="font-serif-brand text-2xl text-[#4A315A]">
                  {editandoProdId ? 'Editar Artículo' : 'Subir Nuevo Artículo'}
                </h2>
                {editandoProdId && (
                  <button
                    type="button"
                    onClick={limpiarFormProd}
                    className="text-xs text-gray-400 hover:text-red-500 flex items-center gap-1 cursor-pointer"
                  >
                    <X size={14} /> Cancelar
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-gray-500 block mb-1">
                    Categoría *
                  </label>
                  <select
                    value={formProd.categoria}
                    onChange={(e) => setFormProd({ ...formProd, categoria: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-white font-medium"
                  >
                    {CATEGORIAS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-gray-500 block mb-1">
                    Código (Opcional)
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. A-12"
                    value={formProd.codigo}
                    onChange={(e) => setFormProd({ ...formProd, codigo: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs"
                  />
                </div>
              </div>

              {formProd.categoria === 'PINES' && (
                <div>
                  <label className="text-[11px] font-semibold text-[#4A315A] block mb-1">
                    Temática del Pin
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. GATITOS, FLORES, HORA DE AVENTURA"
                    value={formProd.tematica}
                    onChange={(e) => setFormProd({ ...formProd, tematica: e.target.value })}
                    className="w-full px-3 py-2 border border-[#C5A059]/50 rounded-xl text-xs"
                  />
                </div>
              )}

              <div>
                <label className="text-[11px] font-semibold text-gray-500 block mb-1">
                  Nombre de la Pieza *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Arracadas doradas con perla"
                  value={formProd.nombre_producto}
                  onChange={(e) =>
                    setFormProd({ ...formProd, nombre_producto: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                />
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="text-[11px] font-semibold text-gray-500 block mb-1">
                    Stock *
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formProd.cantidad}
                    onChange={(e) => setFormProd({ ...formProd, cantidad: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm font-semibold"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-gray-500 block mb-1">
                    Precio ($) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="150"
                    value={formProd.precio_publico}
                    onChange={(e) =>
                      setFormProd({ ...formProd, precio_publico: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm font-bold text-[#4A315A]"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-gray-400 block mb-1">
                    Antes ($)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="Tachado"
                    value={formProd.precio_anterior}
                    onChange={(e) =>
                      setFormProd({ ...formProd, precio_anterior: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm text-gray-400"
                  />
                </div>
              </div>

              {/* Opciones rápidas */}
              <div className="flex items-center gap-4 pt-1 text-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formProd.es_bestseller}
                    onChange={(e) =>
                      setFormProd({ ...formProd, es_bestseller: e.target.checked })
                    }
                  />
                  <span>Etiqueta Bestseller</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formProd.visible_catalogo}
                    onChange={(e) =>
                      setFormProd({ ...formProd, visible_catalogo: e.target.checked })
                    }
                  />
                  <span>Visible en Web</span>
                </label>
              </div>

              {/* Subida de Fotografía */}
              <div className="pt-2 border-t border-gray-100 space-y-2">
                <label className="text-[11px] font-semibold text-gray-500 block">
                  Fotografía del Producto
                </label>
                <div className="flex gap-2">
                  <label className="flex-1 py-2 bg-[#4A315A] text-white rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer">
                    <Camera size={14} /> {subiendo ? 'Subiendo...' : 'Cámara'}
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="hidden"
                      onChange={(e) => manejarFotoProducto(e.target.files[0])}
                    />
                  </label>
                  <label className="flex-1 py-2 bg-[#F3EDF7] text-[#4A315A] rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer">
                    <ImageIcon size={14} /> {subiendo ? 'Subiendo...' : 'Galería'}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => manejarFotoProducto(e.target.files[0])}
                    />
                  </label>
                </div>
                <input
                  type="text"
                  placeholder="O pega URL de imagen..."
                  value={formProd.imagen_url}
                  onChange={(e) => setFormProd({ ...formProd, imagen_url: e.target.value })}
                  className="w-full px-3 py-1.5 border border-gray-200 rounded-xl text-xs"
                />
                {formProd.imagen_url && (
                  <img
                    src={formProd.imagen_url}
                    alt="Vista previa"
                    className="w-28 h-32 object-cover rounded-xl border border-[#C5A059]/30"
                  />
                )}
              </div>

              <button
                type="submit"
                disabled={subiendo}
                className="w-full py-3 bg-[#4A315A] text-white rounded-xl text-xs uppercase tracking-[0.18em] font-semibold cursor-pointer hover:opacity-90 disabled:opacity-50"
              >
                {editandoProdId ? 'Guardar Cambios' : 'Publicar en Catálogo'}
              </button>
            </form>

            {/* Listado de Productos */}
            <div className="lg:col-span-7 space-y-3">
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Buscar artículo..."
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  className="flex-1 px-3.5 py-2 bg-white border border-gray-200 rounded-xl text-sm"
                />
                <select
                  value={catFiltro}
                  onChange={(e) => setCatFiltro(e.target.value)}
                  className="px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-medium"
                >
                  <option value="TODAS">Todas</option>
                  {CATEGORIAS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2.5">
                {productosFiltrados.map((prod) => (
                  <div
                    key={prod.id}
                    className="bg-white p-3 rounded-2xl border border-gray-100 flex items-center gap-3 shadow-2xs"
                  >
                    <div className="w-14 h-16 rounded-lg bg-[#F3EDF7] overflow-hidden shrink-0">
                      {prod.imagen_url && (
                        <img
                          src={prod.imagen_url}
                          alt={prod.nombre_producto}
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className="text-[10px] uppercase tracking-wider text-[#C5A059]">
                        {prod.categoria} • Stock: {prod.cantidad}
                      </p>
                      <h3 className="font-medium text-sm text-[#231F26] truncate">
                        {prod.nombre_producto}
                      </h3>
                      <p className="text-xs font-semibold text-[#4A315A]">
                        ${Number(prod.precio_publico).toFixed(2)}
                        {prod.precio_anterior && (
                          <span className="ml-2 line-through text-gray-400 font-normal">
                            ${Number(prod.precio_anterior).toFixed(2)}
                          </span>
                        )}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => toggleCampoProducto(prod, 'es_bestseller')}
                        className={`p-2 rounded-lg cursor-pointer ${
                          prod.es_bestseller
                            ? 'text-[#C5A059] bg-amber-50'
                            : 'text-gray-300 hover:text-gray-500'
                        }`}
                        title="Marcar Bestseller"
                      >
                        <Star size={15} fill={prod.es_bestseller ? 'currentColor' : 'none'} />
                      </button>
                      <button
                        onClick={() => toggleCampoProducto(prod, 'visible_catalogo')}
                        className={`p-2 rounded-lg cursor-pointer ${
                          prod.visible_catalogo !== false
                            ? 'text-[#4A315A] bg-[#F3EDF7]'
                            : 'text-gray-300'
                        }`}
                        title="Mostrar u ocultar en web"
                      >
                        {prod.visible_catalogo !== false ? <Eye size={15} /> : <EyeOff size={15} />}
                      </button>
                      <button
                        onClick={() => cargarProductoEnForm(prod)}
                        className="p-2 text-gray-500 hover:text-[#4A315A] cursor-pointer"
                        title="Editar"
                      >
                        <Edit2 size={15} />
                      </button>
                      <button
                        onClick={() => eliminarProducto(prod)}
                        className="p-2 text-gray-400 hover:text-red-500 cursor-pointer"
                        title="Eliminar"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ==================== TAB 2: BANNERS EDITORIALES ==================== */}
        {tab === 'banners' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={guardarBanner}
              className="lg:col-span-5 bg-white p-5 rounded-2xl border border-[#C5A059]/25 space-y-3.5"
            >
              <h2 className="font-serif-brand text-2xl text-[#4A315A]">
                Nuevo Banner Editorial
              </h2>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-gray-500 block mb-1">
                    Ubicación
                  </label>
                  <select
                    value={formBanner.ubicacion}
                    onChange={(e) => setFormBanner({ ...formBanner, ubicacion: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-white"
                  >
                    {UBICACIONES_BANNER.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-gray-500 block mb-1">
                    Orden / Etiqueta
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. 01 o ÚLTIMOS DÍAS"
                    value={formBanner.etiqueta}
                    onChange={(e) => setFormBanner({ ...formBanner, etiqueta: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-gray-500 block mb-1">
                  Título Principal *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej. NUEVA COLECCIÓN DORADA"
                  value={formBanner.titulo}
                  onChange={(e) => setFormBanner({ ...formBanner, titulo: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-gray-500 block mb-1">
                  Subtítulo (Opcional)
                </label>
                <input
                  type="text"
                  placeholder="Ej. Piezas seleccionadas para brillar"
                  value={formBanner.subtitulo}
                  onChange={(e) => setFormBanner({ ...formBanner, subtitulo: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-gray-500 block mb-1">
                  Al tocar, filtrar categoría:
                </label>
                <select
                  value={formBanner.categoria_destino}
                  onChange={(e) =>
                    setFormBanner({ ...formBanner, categoria_destino: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-white"
                >
                  <option value="TODAS">Todo el catálogo</option>
                  {CATEGORIAS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label className="w-full py-2.5 bg-[#F3EDF7] text-[#4A315A] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer">
                  <ImageIcon size={14} /> {subiendo ? 'Subiendo...' : 'Subir Foto del Banner'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => manejarFotoBanner(e.target.files[0])}
                  />
                </label>
                {formBanner.imagen_url && (
                  <img
                    src={formBanner.imagen_url}
                    alt="Preview banner"
                    className="w-full h-32 object-cover rounded-xl"
                  />
                )}
              </div>

              <button
                type="submit"
                className="w-full py-3 bg-[#4A315A] text-white rounded-xl text-xs uppercase tracking-[0.18em] font-semibold cursor-pointer"
              >
                <Plus size={14} className="inline mr-1" /> Guardar Banner
              </button>
            </form>

            <div className="lg:col-span-7 space-y-3">
              {banners.map((b) => (
                <div
                  key={b.id}
                  className="bg-white p-3 rounded-2xl border border-gray-100 flex items-center gap-3"
                >
                  <img
                    src={b.imagen_url}
                    alt={b.titulo}
                    className="w-20 h-16 object-cover rounded-lg shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <span className="text-[10px] uppercase tracking-wider text-[#C5A059] font-semibold">
                      {b.ubicacion} {b.etiqueta ? `• ${b.etiqueta}` : ''}
                    </span>
                    <h4 className="font-semibold text-sm truncate">{b.titulo}</h4>
                    <p className="text-xs text-gray-400 truncate">Destino: {b.categoria_destino}</p>
                  </div>
                  <button
                    onClick={() => eliminarBanner(b.id)}
                    className="p-2 text-gray-400 hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ==================== TAB 3: CALENDARIO 24 DÍAS ==================== */}
        {tab === 'calendario' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={guardarDiaCalendario}
              className="lg:col-span-5 bg-white p-5 rounded-2xl border border-[#C5A059]/25 space-y-3"
            >
              <h2 className="font-serif-brand text-2xl text-[#4A315A]">
                Configurar Día (1 al 24)
              </h2>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-gray-500 block mb-1">
                    Número de Día
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="24"
                    value={formDia.dia}
                    onChange={(e) => setFormDia({ ...formDia, dia: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-gray-500 block mb-1">
                    Fecha Desbloqueo
                  </label>
                  <input
                    type="date"
                    value={formDia.fecha_desbloqueo}
                    onChange={(e) =>
                      setFormDia({ ...formDia, fecha_desbloqueo: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-gray-500 block mb-1">
                    Tipo
                  </label>
                  <select
                    value={formDia.tipo}
                    onChange={(e) => setFormDia({ ...formDia, tipo: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-white"
                  >
                    <option value="PROMO">PROMO</option>
                    <option value="DESCUENTO">DESCUENTO</option>
                    <option value="REGALO">REGALO</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-gray-500 block mb-1">
                    Código Promo
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. DESTELLOS15"
                    value={formDia.codigo_promo}
                    onChange={(e) => setFormDia({ ...formDia, codigo_promo: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs uppercase"
                  />
                </div>
              </div>
              <input
                type="text"
                required
                placeholder="Título (Ej. 2x$40 en Pines)"
                value={formDia.titulo}
                onChange={(e) => setFormDia({ ...formDia, titulo: e.target.value })}
                className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
              />
              <textarea
                required
                rows="3"
                placeholder="Descripción de la dinámica o condiciones..."
                value={formDia.descripcion}
                onChange={(e) => setFormDia({ ...formDia, descripcion: e.target.value })}
                className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs"
              />
              <button
                type="submit"
                className="w-full py-3 bg-[#4A315A] text-white rounded-xl text-xs uppercase tracking-[0.18em] font-semibold cursor-pointer"
              >
                Guardar Día {formDia.dia}
              </button>
            </form>

            <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {dias.map((d) => (
                <button
                  key={d.dia}
                  onClick={() => setFormDia(d)}
                  className="bg-white p-3 rounded-xl border border-gray-100 text-left hover:border-[#C5A059] cursor-pointer"
                >
                  <span className="text-[10px] font-bold text-[#C5A059]">
                    DÍA {d.dia} • {d.tipo}
                  </span>
                  <p className="font-semibold text-xs text-[#4A315A] truncate mt-0.5">
                    {d.titulo}
                  </p>
                  <span className="text-[10px] text-gray-400">{d.fecha_desbloqueo}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ==================== TAB 4: PEDIDOS WEB ==================== */}
        {tab === 'pedidos' && (
          <div className="space-y-3">
            {pedidos.length === 0 ? (
              <p className="text-center text-sm text-gray-400 py-12 bg-white rounded-2xl">
                Aún no hay pedidos registrados desde la web.
              </p>
            ) : (
              pedidos.map((ped) => (
                <div
                  key={ped.id}
                  className="bg-white p-4 rounded-2xl border border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-[#4A315A]">
                        {ped.cliente_nombre}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#F3EDF7] text-[#4A315A] font-semibold">
                        {ped.estado}
                      </span>
                      {ped.uso_descuento_bienvenida && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold">
                          15% 1ra Compra
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-500 mt-1">
                      {(ped.items || [])
                        .map((i) => `${i.qty}x ${i.nombre_producto}`)
                        .join(' • ')}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-base text-[#4A315A] mr-2">
                      ${Number(ped.total).toFixed(2)}
                    </span>
                    {ped.estado === 'PENDIENTE_DM' && (
                      <button
                        onClick={() => cambiarEstadoPedido(ped.id, 'CONFIRMADO')}
                        className="px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-medium flex items-center gap-1 cursor-pointer"
                      >
                        <Check size={13} /> Confirmar
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </main>
    </div>
  )
}
