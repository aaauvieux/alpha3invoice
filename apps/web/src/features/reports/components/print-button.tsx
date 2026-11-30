'use client'

import { Printer } from 'lucide-react'
import { Button } from '@/components/ui/button'

// Imprime el informe. Los filtros y botones llevan print:hidden para que el papel quede limpio.
export function PrintButton() {
  return (
    <Button variant="outline" onClick={() => window.print()} className="print:hidden">
      <Printer data-icon="inline-start" aria-hidden />
      Imprimir
    </Button>
  )
}
