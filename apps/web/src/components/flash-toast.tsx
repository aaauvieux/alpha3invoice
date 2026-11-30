'use client'

import { useEffect } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { toast } from 'sonner'

type Tone = 'success' | 'warning' | 'error'

// Avisos tras una acción. Las acciones redirigen con ?flash=<código>; aquí se convierte en toast.
const FLASH_MESSAGES: Record<string, { tone: Tone; text: string }> = {
  'cliente-creado': { tone: 'success', text: 'Cliente creado correctamente.' },
  'cliente-guardado': { tone: 'success', text: 'Cambios guardados.' },
  'cliente-activado': { tone: 'success', text: 'Cliente activado.' },
  'cliente-desactivado': { tone: 'success', text: 'Cliente desactivado.' },
  'cliente-eliminado': { tone: 'success', text: 'Cliente eliminado.' },
  'cliente-estado-error': { tone: 'error', text: 'No se pudo cambiar el estado del cliente.' },
  'proveedor-creado': { tone: 'success', text: 'Proveedor creado correctamente.' },
  'proveedor-guardado': { tone: 'success', text: 'Cambios guardados.' },
  'proveedor-activado': { tone: 'success', text: 'Proveedor activado.' },
  'proveedor-desactivado': { tone: 'success', text: 'Proveedor desactivado.' },
  'proveedor-eliminado': { tone: 'success', text: 'Proveedor eliminado.' },
  'proveedor-estado-error': { tone: 'error', text: 'No se pudo cambiar el estado del proveedor.' },
  'gasto-creado': { tone: 'success', text: 'Gasto guardado como borrador. Revísalo y confírmalo cuando esté listo.' },
  'gasto-confirmado': { tone: 'success', text: 'Gasto confirmado.' },
  'gasto-reabierto': { tone: 'success', text: 'Gasto reabierto: ya puedes editarlo.' },
  'gasto-eliminado': { tone: 'success', text: 'Borrador eliminado.' },
  'pago-registrado': { tone: 'success', text: 'Pago registrado y repartido entre las facturas.' },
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
  'factura-creada-desde-albaranes': { tone: 'success', text: 'Factura creada con los albaranes seleccionados.' },
  'rectificativa-creada': { tone: 'success', text: 'Rectificativa creada como borrador.' },
  'rectificativa-creada-parcial': { tone: 'success', text: 'Rectificativa creada. Quita o ajusta las líneas que no cambian.' },
  'rectificativa-emitida': { tone: 'success', text: 'Rectificativa emitida.' },
  'rectificativa-emitida-pdf': { tone: 'warning', text: 'Rectificativa emitida. No se pudo preparar el PDF; ábrela de nuevo para generarlo.' },
  'rectificativa-eliminada': { tone: 'success', text: 'Borrador de rectificativa eliminado.' },
  'rectificativa-duplicada': { tone: 'success', text: 'Copia creada como borrador.' },
  'presupuesto-emitido': { tone: 'success', text: 'Presupuesto emitido.' },
  'presupuesto-emitido-pdf': { tone: 'warning', text: 'Presupuesto emitido. No se pudo preparar el PDF; ábrelo de nuevo para generarlo.' },
  'presupuesto-eliminado': { tone: 'success', text: 'Borrador de presupuesto eliminado.' },
  'presupuesto-duplicado': { tone: 'success', text: 'Copia creada como borrador.' },
  'presupuesto-guardado': { tone: 'success', text: 'Borrador guardado.' },
  'albaran-emitido': { tone: 'success', text: 'Albarán emitido.' },
  'albaran-emitido-pdf': { tone: 'warning', text: 'Albarán emitido. No se pudo preparar el PDF; ábrelo de nuevo para generarlo.' },
  'albaran-eliminado': { tone: 'success', text: 'Borrador de albarán eliminado.' },
  'albaran-duplicado': { tone: 'success', text: 'Copia creada como borrador.' },
  'documento-creado-desde-presupuesto': { tone: 'success', text: 'Documento creado desde el presupuesto.' },
  'rectificativa-guardada': { tone: 'success', text: 'Borrador de rectificativa guardado.' },
  'albaran-guardado': { tone: 'success', text: 'Borrador de albarán guardado.' },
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
