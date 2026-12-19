import { useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'

const COLECCIONES_DEFAULT = [
  { num: '01', titulo: 'LO + BUSCADO', cat: 'TODAS', img: 'https://images.unsplash.com/photo-1611591437281-460bfbe1220a?w=800&q=80' },
  { num: '02', titulo: 'CADENAS & COLLARES', cat: 'CADENAS-COLLARES', img: 'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=800&q=80' },
  { num: '03', titulo: 'ARETES', cat: 'ARETES', img: 'https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?w=800&q=80' },
  { num: '04', titulo: 'ANILLOS', cat: 'ANILLOS', img: 'https://images.unsplash.com/photo-1605100804763-247f67b3557e?w=800&q=80' },
  { num: '05', titulo: 'PINES & CHARMS', cat: 'PINES', img: 'https://images.unsplash.com/photo-1617038220319-276d3cfab638?w=800&q=80' },
]

export default function AcordeonCategorias({ banners, onSeleccionarCategoria }) {
  const [activa, setActiva] = useState(0)
  const items = banners?.length ? banners : COLECCIONES_DEFAULT

  return (
    <section className="px-4 py-12 max-w-5xl mx-auto">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.6 }}
        className="mb-6"
      >
        <p className="text-[10px] uppercase tracking-[0.28em] text-[#C5A059]">
          ¿Cuál es tu joya favorita?
        </p>
        <h2 className="font-serif-brand text-3xl sm:text-4xl text-[#4A315A] font-semibold mt-1">
          DESCÚBRELAS TODAS
        </h2>
      </motion.div>

      <div className="space-y-2">
        {items.map((item, idx) => {
          const abierta = activa === idx
          return (
            <motion.div
              key={item.id || item.num}
              layout
              onClick={() => (abierta ? onSeleccionarCategoria(item.categoria_destino || item.cat) : setActiva(idx))}
              className={`relative overflow-hidden cursor-pointer rounded-sm transition-all duration-500 ${
                abierta ? 'h-72 sm:h-96' : 'h-16 sm:h-20'
              }`}
            >
              <img
                src={item.imagen_url || item.img}
                alt={item.titulo}
                className="w-full h-full object-cover brightness-75 hover:scale-105 transition-transform duration-700"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#231F26]/80 via-[#4A315A]/20 to-transparent" />
              <div className="absolute bottom-4 inset-x-5 flex items-center justify-between text-white">
                <div className="flex items-baseline gap-3">
                  <span className="text-xs font-mono text-[#C5A059]">
                    {item.etiqueta || item.num}
                  </span>
                  <span className="text-sm sm:text-base tracking-[0.18em] font-medium uppercase">
                    {item.titulo}
                  </span>
                </div>
                <ArrowRight size={16} className="text-[#C5A059]" />
              </div>
            </motion.div>
          )
        })}
      </div>
    </section>
  )
}
