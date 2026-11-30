import { redirect } from 'next/navigation'

// Índice de Configuración: por ahora lleva a Documentos. Cuando haya un resumen, sustituir por contenido.
export default function ConfiguracionPage() {
  redirect('/configuracion/documentos')
}
