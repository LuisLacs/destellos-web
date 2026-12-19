import { motion, AnimatePresence } from 'framer-motion'
import { X, Sparkles } from 'lucide-react'

export default function ModalBienvenida({ abierto, onCerrar, onLoginGoogle }) {
  return (
    <AnimatePresence>
      {abierto && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-5"
          onClick={onCerrar}
        >
          <motion.div
            initial={{ scale: 0.92, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.92, opacity: 0 }}
            transition={{ duration: 0.35 }}
            onClick={(e) => e.stopPropagation()}
            className="bg-white max-w-sm w-full overflow-hidden shadow-2xl border border-[#C5A059]/40"
          >
            <div className="relative h-48 bg-[#4A315A] flex flex-col items-center justify-center text-center p-6 text-white">
              <button
                onClick={onCerrar}
                className="absolute top-3 right-3 text-white/70 hover:text-white cursor-pointer"
              >
                <X size={20} />
              </button>
              <Sparkles size={28} className="text-[#C5A059] mb-2" strokeWidth={1.3} />
              <p className="text-[10px] uppercase tracking-[0.3em] text-[#C5A059]">
                Club Destellos
              </p>
              <h3 className="font-serif-brand text-3xl mt-1">
                15% de Descuento
              </h3>
              <p className="text-xs text-white/80 mt-1">
                En tu primer pedido por la página
              </p>
            </div>

            <div className="p-6 text-center space-y-4">
              <p className="text-xs text-gray-500 leading-relaxed">
                Regístrate en un toque con Google para activar automáticamente tu descuento de bienvenida y desbloquear los <strong>24 Días de Destellos</strong>.
              </p>
              <button
                onClick={onLoginGoogle}
                className="w-full py-3.5 bg-[#4A315A] text-white text-xs uppercase tracking-[0.18em] font-medium hover:opacity-90 transition-opacity cursor-pointer"
              >
                Continuar con Google
              </button>
              <button
                onClick={onCerrar}
                className="text-[11px] text-gray-400 underline cursor-pointer"
              >
                Seguir explorando sin descuento
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
