'use client'

import { useEffect } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { toast } from 'sonner'

type Tone = 'success' | 'warning' | 'error'

// Avisos tras una acción. Las acciones redirigen con ?flash=<código>; aquí se convierte en toast.
export const FLASH_MESSAGES: Record<string, { tone: Tone; text: string }> = {
  'cliente-creado': { tone: 'success', text: 'Cliente creado correctamente.' },
  'cliente-guardado': { tone: 'success', text: 'Cambios guardados.' },
  'cliente-activado': { tone: 'success', text: 'Cliente activado.' },
  'cliente-desactivado': { tone: 'success', text: 'Cliente desactivado.' },
  'cliente-eliminado': { tone: 'success', text: 'Cliente eliminado.' },
  'cliente-estado-error': { tone: 'error', text: 'No se pudo cambiar el estado del cliente.' },
  'producto-creado': { tone: 'success', text: 'Producto creado correctamente.' },
  'producto-guardado': { tone: 'success', text: 'Cambios guardados.' },
  'producto-activado': { tone: 'success', text: 'Producto activado.' },
  'producto-desactivado': { tone: 'success', text: 'Producto desactivado.' },
  'producto-eliminado': { tone: 'success', text: 'Producto eliminado.' },
  'producto-estado-error': { tone: 'error', text: 'No se pudo cambiar el estado del producto.' },
  'factura-emitida': { tone: 'success', text: 'Factura emitida.' },
  'factura-emitida-pdf': {
    tone: 'warning',
    text: 'Factura emitida. No se pudo preparar el PDF; ábrela de nuevo para generarlo.',
  },
  'factura-duplicada': { tone: 'success', text: 'Copia creada como borrador.' },
  'factura-eliminada': { tone: 'success', text: 'Borrador eliminado.' },
  'factura-guardada': { tone: 'success', text: 'Borrador guardado.' },
}

export function FlashToast() {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const code = params.get('flash')

  useEffect(() => {
    if (!code) return
    const message = FLASH_MESSAGES[code]
    if (message) toast[message.tone](message.text)

    // Se quita el código de la URL para que un recargo no repita el aviso.
    const next = new URLSearchParams(params.toString())
    next.delete('flash')
    const query = next.toString()
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false })
  }, [code, params, pathname, router])

  return null
}
