# Sistema de diseño · Alpha3Invoice

Fuente de verdad visual de `apps/web`. Los valores de color están en `apps/web/src/app/globals.css`;
este documento los describe y registra su contraste medido (WCAG 2.x, texto normal = 4.5:1, componentes de interfaz = 3:1).

## 1. Marca

| Token | Valor | Uso |
|---|---|---|
| `brand` | `#0061EE` | Primario: botones, enlaces, estado activo, anillo de foco en claro |
| `brand-hover` | `#0053D1` | Hover del primario |
| `brand-cyan` | `#3CC7E9` | Inicio del degradado; anillo de foco en oscuro |
| `brand-sky` | `#34BAE9` | Degradado |
| `brand-mid` | `#2199EB` | Degradado |
| `navy` | `#010733` | Base oscura: sidebar (ambos temas), fondo en oscuro |
| `navy-2` | `#0B1442` | Tarjetas en oscuro |
| `navy-3` | `#16205A` | Superficies elevadas y secundarias en oscuro |
| `amber` | `#FFB020` | Acento cálido: pendiente de cobro (texto en claro usa `#B45309`) |

Degradado de marca (`bg-brand-gradient`):
`linear-gradient(90deg, #3CC7E9 0%, #34BAE9 20%, #2199EB 50%, #0061EE 100%)`.

Motivo `CircuitPattern` (`src/components/brand/circuit-pattern.tsx`): trazos y nodos en SVG con `currentColor`.
Se usa como decoración de cabeceras y paneles de marca con opacidad baja (`text-white/[0.08]`).
No se usa sobre contenido de datos ni detrás de texto de cuerpo.

Logotipos: `public/brand/logo.svg` (marca, degradado propio, se muestra como imagen),
`logotipo.svg` (navy, para fondos claros) y `logotipo-white.svg` (para fondos oscuros).

## 2. Tokens semánticos (shadcn)

| Token | Claro | Oscuro |
|---|---|---|
| background | `#FAFAFA` | `#010733` |
| foreground | `#18181B` | `#F1F5F9` |
| card | `#FFFFFF` | `#0B1442` |
| popover | `#FFFFFF` | `#0B1442` |
| primary | `#0061EE` | `#0061EE` |
| primary-foreground | `#FFFFFF` | `#FFFFFF` |
| secondary | `#F4F4F5` | `#16205A` |
| muted | `#F4F4F5` | `#16205A` |
| muted-foreground | `#52525B` | `#A7B4D6` |
| accent | `#E8F0FF` | `#16205A` |
| accent-foreground | `#003FA3` | `#F1F5F9` |
| destructive | `#C81E1E` | `#F87171` |
| border | `#E4E4E7` | `rgb(255 255 255 / 10%)` |
| input (borde de campo) | `#8A8A94` | `#5A6696` |
| ring | `#0061EE` | `#3CC7E9` |
| sidebar (ambos temas) | `#010733` | `#010733` |
| sidebar-foreground | `#E2E8F0` | `#E2E8F0` |

Los tokens viven en `:root` (claro) y en `.dark` (oscuro). Nunca se usan colores crudos en componentes
salvo en los estados de factura (ver sección 6).

## 3. Contraste medido (WCAG)

| Par | Ratio | Resultado |
|---|---|---|
| Claro · foreground `#18181B` sobre background `#FAFAFA` | 16.97 | AA texto |
| Claro · foreground sobre card `#FFFFFF` | 17.72 | AA texto |
| Claro · muted-foreground `#52525B` sobre background | 7.41 | AA texto |
| Claro · muted-foreground sobre card | 7.73 | AA texto |
| Claro · primary-foreground `#FFFFFF` sobre primary `#0061EE` | 5.32 | AA texto |
| Claro · brand `#0061EE` como texto sobre card | 5.32 | AA texto |
| Claro · accent-foreground `#003FA3` sobre accent `#E8F0FF` | 8.19 | AA texto |
| Claro · destructive `#C81E1E` sobre card | 5.74 | AA texto |
| Claro · amarillo texto `#B45309` sobre card | 5.02 | AA texto |
| Claro · borde de campo `#8A8A94` sobre card | 3.42 | AA componente |
| Claro · borde de campo `#D4D4D8` (descartado) | 1.48 | No cumple 3:1 |
| Sidebar · foreground `#E2E8F0` sobre navy | 15.78 | AA texto |
| Sidebar · muted `#94A3B8` sobre navy | 7.59 | AA texto |
| Sidebar · foco `#3CC7E9` sobre navy | 9.76 | AA componente |
| Oscuro · foreground `#F1F5F9` sobre background navy | 17.76 | AA texto |
| Oscuro · foreground sobre card `#0B1442` | 16.07 | AA texto |
| Oscuro · muted-foreground `#A7B4D6` sobre background | 9.40 | AA texto |
| Oscuro · muted-foreground sobre card | 8.50 | AA texto |
| Oscuro · muted-foreground sobre secondary `#16205A` | 7.31 | AA texto |
| Oscuro · primary-foreground sobre primary | 5.32 | AA texto |
| Oscuro · destructive `#F87171` sobre background | 7.03 | AA texto |
| Oscuro · borde de campo `#5A6696` sobre card | 3.16 | AA componente |
| Oscuro · foco `#3CC7E9` sobre background | 9.76 | AA componente |
| Oscuro · amber `#FFB020` sobre background | 10.64 | AA texto |

Regla de texto sobre amarillo: el amarillo `#FFB020` nunca lleva texto blanco; como fondo de badge se usa con texto navy.

## 4. Escala tipográfica

Fuente: **Geist** para toda la interfaz (`--font-sans`). **Geist Mono** para importes, números de documento,
NIF y fechas en tablas (clase `num`: monoespaciada y con cifras tabulares).

| Rol | Clases | Tamaño / interlineado |
|---|---|---|
| Display (cabecera del dashboard) | `text-3xl font-semibold tracking-tight` | 30 / 36 px |
| Título de página | `text-2xl font-semibold tracking-tight` | 24 / 32 px |
| Título de sección | `text-base font-semibold` | 16 / 24 px |
| Cuerpo | `text-sm` | 14 / 20 px |
| Auxiliar | `text-xs` | 12 / 16 px |
| Importe KPI | `text-3xl num font-semibold` | 30 / 36 px |
| Importe en tabla | `num text-sm` | 14 / 20 px, alineado a la derecha |

Los importes siempre se alinean a la derecha en tablas y KPI.

## 5. Radios, sombras, espaciado

- Radio base `--radius: 0.75rem` (12 px). Escala: `sm` 7.2 px, `md` 9.6 px, `lg` 12 px, `xl` 16.8 px.
- Controles (botones, campos, selectores): `rounded-lg`. Tarjetas: `rounded-xl`. Diálogos y hojas: `rounded-xl`.
- Sombras: tarjetas `shadow-sm`; popover, menús y diálogos `shadow-lg`. En claro las sombras son frías (tinte azulado), nunca negro puro.
- Espaciado en múltiplos de 4 px. Agrupación con `gap-*`, nunca `space-y-*`.
- Anchos: contenido máximo `max-w-6xl`. Desde 360 px: una columna, sidebar como cajón.

## 6. Estados de factura (badges)

| Estado | Clases de fondo / texto (claro / oscuro) |
|---|---|
| Borrador | `bg-slate-100 text-slate-700` / `bg-slate-400/15 text-slate-200` |
| Emitida | `bg-blue-50 text-blue-800` / `bg-brand/20 text-blue-200` |
| Cobrada | `bg-emerald-50 text-emerald-800` / `bg-emerald-400/15 text-emerald-200` |
| Pendiente | `bg-amber-50 text-amber-800` / `bg-amber-400/15 text-amber-200` |
| Rechazada / anulada | `bg-red-50 text-red-800` / `bg-red-400/15 text-red-200` (rechazada) · `bg-zinc-100 text-zinc-700` / `bg-slate-400/15 text-slate-200` (anulada) |

Los badges siempre llevan texto (no solo color).

## 7. Movimiento

- Cambios de color y fondo: 150 ms, `ease-out`.
- Sidebar (ancho): 200 ms.
- Diálogos y hojas: animación de entrada de `tw-animate-css` (150-200 ms).
- Sin animaciones decorativas en bucle. El degradado de marca es estático.
- `prefers-reduced-motion: reduce`: se eliminan transiciones de transformación y animaciones de entrada.

## 8. Modo oscuro

- Basado en clase: `<html class="dark">`, aplicada por un script inline antes del primer pintado.
- Por defecto sigue la preferencia del sistema. El usuario puede fijar claro u oscuro desde su menú; la elección se guarda en `localStorage` (`alpha3-theme`).
- Ambos temas se revisan antes de cerrar un cambio visual.

## 9. Foco y accesibilidad

- Foco visible en todos los elementos interactivos: anillo `ring-2` con color `ring` (azul en claro, cian en oscuro).
- Diálogos y hojas: título obligatorio (`DialogTitle`, `SheetTitle`), atrapan el foco y devuelven el foco al disparador.
- Tablas: cabecera fija y `scope="col"` en las celdas de cabecera.
- Tamaños de toque: mínimo 40 px en controles principales en móvil.
