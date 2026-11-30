// Coincidencia de proveedor por NIF dentro de la empresa. Pura: no crea proveedores automáticamente.

// NIF en forma comparable: sin espacios, guiones ni puntos, en mayúsculas.
export function normalizeNif(nif: string): string {
  return nif.replace(/[\s.-]/g, '').toUpperCase()
}

export function matchSupplierByNif(nif: string | null, suppliers: { id: string; nif: string | null }[]): string | null {
  if (!nif) return null
  const wanted = normalizeNif(nif)
  if (wanted === '') return null
  const match = suppliers.find((supplier) => supplier.nif !== null && normalizeNif(supplier.nif) === wanted)
  return match?.id ?? null
}
