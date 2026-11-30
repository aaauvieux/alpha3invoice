'use client'

import Link from 'next/link'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { DOC_TYPE_LABELS } from '../labels'
import { DOC_TYPES, type DocType } from '../template'

// Segundo nivel de Documentos: un disparador por tipo de documento, cada uno enlaza a ?tipo=.
export function DocTypeTabs({ current }: { current: DocType }) {
  return (
    <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <Tabs value={current}>
        <TabsList aria-label="Tipo de documento" className="min-w-max">
          {DOC_TYPES.map((type) => (
            <TabsTrigger key={type} value={type} asChild>
              <Link href={`/configuracion/documentos?tipo=${type}`} aria-current={type === current ? 'page' : undefined}>
                {DOC_TYPE_LABELS[type]}
              </Link>
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
    </div>
  )
}
