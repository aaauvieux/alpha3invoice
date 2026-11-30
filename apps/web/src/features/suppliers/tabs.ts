// Pestañas de la ficha de proveedor. "datos" es la predeterminada.
export const SUPPLIER_TABS = ['datos', 'gastos', 'pagos', 'cuenta'] as const
export type SupplierTab = (typeof SUPPLIER_TABS)[number]
