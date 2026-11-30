// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { Amount, DataTable, SummaryGrid, type DataColumn, type DataRow } from './data-table'

afterEach(() => cleanup())

const columns: DataColumn[] = [
  { key: 'date', header: 'Fecha' },
  { key: 'total', header: 'Total', align: 'right' },
]

const rows: DataRow[] = [
  {
    id: 'a',
    href: '/facturas/a',
    primary: 'F2026-0001',
    cells: { date: '01/03/2026', total: <Amount value={121} /> },
    mobile: { subtitle: 'Acme', meta: '01/03/2026', amount: <Amount value={121} /> },
  },
  {
    id: 'b',
    primary: 'R2026-0001',
    cells: { date: '02/03/2026', total: <Amount value={-40.5} /> },
    mobile: { amount: <Amount value={-40.5} /> },
  },
]

const empty = <p>Sin datos todavía</p>

describe('DataTable: enlaces de fila', () => {
  it('la primera celda enlaza al destino de la fila (escritorio y móvil)', () => {
    render(<DataTable caption="Facturas" columns={columns} rows={rows} empty={empty} />)
    const links = screen.getAllByRole('link', { name: 'F2026-0001' })
    expect(links.length).toBe(2)
    for (const link of links) expect(link.getAttribute('href')).toBe('/facturas/a')
  })

  it('sin destino, el identificador es texto plano sin enlace', () => {
    render(<DataTable caption="Facturas" columns={columns} rows={rows} empty={empty} />)
    expect(screen.queryByRole('link', { name: 'R2026-0001' })).toBeNull()
    expect(screen.getAllByText('R2026-0001').length).toBeGreaterThan(0)
  })
})

describe('DataTable: importes', () => {
  it('los negativos van en rojo y los positivos no', () => {
    render(<DataTable caption="Facturas" columns={columns} rows={rows} empty={empty} />)
    const negatives = screen.getAllByText((_, el) => el?.textContent?.includes('40,50') ?? false, { selector: 'span.num' })
    expect(negatives.every((el) => el.className.includes('text-destructive'))).toBe(true)
    const positives = screen.getAllByText((_, el) => el?.textContent?.includes('121,00') ?? false, { selector: 'span.num' })
    expect(positives.every((el) => !el.className.includes('text-destructive'))).toBe(true)
  })
})

describe('DataTable: estados vacíos', () => {
  it('sin filas muestra el estado vacío y ninguna tabla', () => {
    render(<DataTable caption="Facturas" columns={columns} rows={[]} empty={empty} />)
    expect(screen.getByText('Sin datos todavía')).toBeTruthy()
    expect(screen.queryByRole('table')).toBeNull()
  })
})

describe('DataTable: escritorio y móvil', () => {
  it('la tabla se muestra desde md y la lista de tarjetas sólo por debajo', () => {
    const { container } = render(<DataTable caption="Facturas" columns={columns} rows={rows} empty={empty} />)
    const table = screen.getByRole('table')
    const desktop = table.closest('.hidden')
    expect(desktop?.className).toContain('md:block')
    const cards = screen.getByRole('list', { name: 'Facturas' })
    expect(cards.className).toContain('md:hidden')
    expect(within(cards).getAllByRole('listitem').length).toBe(2)
    expect(container.querySelectorAll('article').length).toBe(2)
  })

  it('el resumen aparece en escritorio y en móvil', () => {
    render(
      <DataTable
        caption="Facturas"
        columns={columns}
        rows={rows}
        empty={empty}
        summary={<SummaryGrid items={[{ label: 'Total', value: '81,00 €' }]} />}
      />
    )
    expect(screen.getAllByText('81,00 €').length).toBe(2)
  })
})

describe('SummaryGrid', () => {
  it('muestra etiqueta y valor', () => {
    render(<SummaryGrid items={[{ label: 'Base', value: '100,00 €' }]} />)
    expect(screen.getByText('Base')).toBeTruthy()
    expect(screen.getByText('100,00 €')).toBeTruthy()
  })
})
