# Personalizaciones por empresa (tenant) en la app legacy

Análisis de solo lectura del export de FlutterFlow en `apps/mobile/lib/`. Documenta cada ajuste por empresa que usa la app actual, dónde se edita, dónde se consume y cómo se dibuja en los PDF, para replicarlo en la web.

Rutas relativas a `apps/mobile/lib/`. `Lnn` = número de línea. Los PDF se generan con el paquete `pdf` de Dart; no cargan fuentes propias.

---

## 1. Columnas de `company` usadas para marca y configuración

Resumen rápido:

| Columna `company` | Editada en | Consumida en | Estado real |
|---|---|---|---|
| `logo_company` | `create_company`, `update_company` | PDF factura, presupuesto, albarán, recibo | Activa |
| `image_invoice` | `company_setup_image_invoice` (fondo factura), `company_setup_image_copy` (cabecera) | PDF factura (fondo), recibo (franja de cabecera) | Activa |
| `image_budget` | `company_setup_image_invoice` (fondo presupuesto) | PDF presupuesto (fondo) | Activa |
| `image_delivery_note` | `company_setup_image_invoice` (fondo albarán) | PDF albarán (fondo) | Activa |
| `image_report` | `company_setup_image_invoice` (fondo informes) | **Ningún PDF** (no existe PDF de informes) | Sin uso |
| `footer_invoice` | `company_setup_image_copy` (pie) | Recibo: parámetro, pero el dibujo está comentado | Sin efecto visible |
| `color_invoice` | No se edita | **Nunca leída** (solo existe el campo en el modelo) | Sin uso |
| `currency_symbol` | `currency_symbol` | Todos los PDF con importes | Activa, con valores literales |
| `delivery_note_valued` | `delivery_note_valued` | Albarán (ocultar precios) | Activa |
| `ptovta_period` | `setup_company` | **No se usa** (la facturación periódica usa 6 fijo) | Sin efecto |
| `tax_advisor` | `company_tax_advisor` | **Nunca leída** | Sin uso |
| `smtp_host`, `smtp_port`, `smtp_user`, `smtp_password` | `compay_config_mail` | **Nunca usadas para enviar** | Sin efecto |
| `type_company` | `create_company`, `update_company` | Reglas de IRPF | Activa |
| `irpf` | `create_company`, `update_company` (desde tabla `irpf`) | Factura (IRPF por defecto y en PDF) | Activa |
| `number_employees` | `create_company`, `update_company` | **Nunca leída** | Sin uso |
| `verifactu_num_instalacion` | Fuera de la app (no hay pantalla) | `process_verifactu_invoice` | Activa (VERI*Factu) |
| `type_user` | Fuera de la app | Control de acceso al entrar (`home_company`) | Activa |

### 1.1 Logo (`logo_company`)

- **Edición:**
  - `pages/company/create_company/create_company_widget.dart` L162–L165: selector con carpeta `images`, `maxWidth 1000`, `maxHeight 1200`, `imageQuality 100`.
  - `pages/company/update_company/update_company_widget.dart` L193–L196: mismos parámetros.
  - Obligatorio al crear (`create_company_widget.dart` L~2300–2310, diálogo "Debe ingresar un Logo").
- **Carga en estado:** `pages/home/home_company/home_company_widget.dart` L~58–75 → `FFAppState().logoCompanyGlobal`.
- **Consumo en PDF:** parámetro `logoCompanyParam` descargado con `http.get`:
  - Factura: `custom_code/actions/generate_invoice_p_d_f.dart` L137–L147. Imagen **50×50 pt**, `BoxFit.contain`, alineada a la derecha, encima del bloque de emisor.
  - Presupuesto: `generate_budget_p_d_f.dart` L88–L90 y L130–L133 (50×50, contain).
  - Albarán: `generate_delivery_note_p_d_f.dart` L83–L85 y L116–L119 (50×50, contain).
  - Recibo: `generate_receipt_p_d_f.dart` L72–L74 y L139–L146. Imagen **50×50 pt**, a la izquierda, con 10 pt de separación del texto.

### 1.2 Fondos de documento (`image_invoice`, `image_budget`, `image_delivery_note`, `image_report`)

Todos siguen el mismo patrón:

- **Edición:** `pages/company/company_setup_image_invoice/company_setup_image_invoice_widget.dart`:
  - Secciones: "Imagen para fondo de Factura" (L177), "…de Presupuesto" (L405), "…de Informes" (L633), "…de Albarán" (L861).
  - Selectores de medios: L241–L252 (Factura), L469–L480 (Presupuesto), L702–L706 (Informes), L926–L934 (Albarán).
  - Guardado en `company`: `image_invoice` L1139, `image_budget` L1159, `image_report` L1179, `image_delivery_note` L1199. Botón "Grabar" L1216.
- **Carga en estado:** `home_company_widget.dart` L70–L82:
  - `image_invoice` → `headerCompanyGlobal`
  - `image_budget` → `budgetCompanyGlobal`
  - `image_report` → `reportCompanyGlobal`
  - `image_delivery_note` → `deliveryNoteCompanyGlobal`
- **Consumo:**
  - Factura: `headerCompanyGlobal` → `headerImageParam` en `generate_invoice_p_d_f.dart` L116–L127. Se dibuja **a página completa** detrás de todo el contenido (`pw.Positioned.fill` + `BoxFit.cover`).
  - Presupuesto: `budgetCompanyGlobal` → `budgetImageParam` en `generate_budget_p_d_f.dart` L102–L111. Igual: página completa, `cover`.
  - Albarán: `deliveryNoteCompanyGlobal` → `deliveryNoteImageParam` en `generate_delivery_note_p_d_f.dart` L93–L102. Igual: página completa, `cover`.
  - Informes: **no hay consumidor**.

**Distinción importante:** en la factura, el fondo es una imagen a página completa con su propio diseño (cabecera, membrete, bandas). El recibo usa `image_invoice` como **franja** de cabecera (ver 1.3), no como fondo.

### 1.3 Cabecera y pie del recibo (`image_invoice`, `footer_invoice`)

- **Edición:** `pages/company/company_setup_image_copy/company_setup_image_copy_widget.dart`:
  - Carga L47–L48 (`headerCompanyGlobal`, `footerCompanyGlobal`).
  - Guardado L454–L456 en `image_invoice` y `footer_invoice` (campo `'footer_invoice'` en L446 de la consulta de guardado).
  - Botón "Grabar" L461.
- **Carga en estado:** `home_company_widget.dart` L70–L72.
- **Consumo en recibo** (`generate_receipt_p_d_f.dart`):
  - Cabecera: L116–L125. `pw.Image` con `width: PdfPageFormat.a4.availableWidth`, **altura 42.52 pt (1,5 cm)**, `BoxFit.cover`. Es una **franja** en la parte superior, no fondo completo.
  - Contenido: `pw.Padding(bottom: 42.52)` L111 reserva espacio "para el pie".
  - Pie: L236–L243 está **comentado**. El parámetro `footerImageParam` se recibe, se descarga (L88–L90), pero **no se dibuja**.
- **Consumo en otros documentos:** `footerCompanyGlobal` no se usa en factura, presupuesto ni albarán.

### 1.4 Color de marca (`color_invoice`)

- Columna definida en `backend/supabase/database/tables/company.dart` L59–L60.
- **No se escribe, no se lee y no se aplica a ningún PDF.** Todos los colores son fijos: texto negro, cabeceras de tabla y bordes `PdfColors.grey300` (p. ej. `generate_invoice_p_d_f.dart` L202 y L211).

### 1.5 Moneda (`currency_symbol`)

- **Edición:** `pages/company/currency_symbol/currency_symbol_widget.dart`:
  - Opciones: `options: ['EUR', 'u$s', '$']` con etiquetas `'Euro'`, `'Dolar - $'`, `'Peso Argentino - $'` (L140–L146).
  - Guardado `'currency_symbol'` L217–L218.
- **Carga en estado:** `home_company_widget.dart` (`currencySymbolGlobal`).
- **Consumo:** el valor se imprime **literal** delante del importe, con punto decimal:
  - Factura: `${currencySymbolParam} ${valor.toStringAsFixed(2)}` en L253–L257, L306, L331, L368.
  - Presupuesto: L236–L294.
  - Recibo: L223 (`'Total: ${currencySymbolParam} …'`).
- **Resultado en pantalla:** `EUR 1234.50`, `$ 1234.50`, `u$s 1234.50`. No hay separador de miles ni símbolo `€`.

### 1.6 Albarán valorado (`delivery_note_valued`)

- **Edición:** `pages/company/delivery_note_valued/delivery_note_valued_widget.dart`:
  - Interruptor `Switch.adaptive` L157–L161.
  - Estado inicial L35 (`FFAppState().deliveryNoteValued`).
  - Guardado L190–L196.
- **Consumo:**
  - Pantalla de albarán: `pages/invoices/delivery_note_one/delivery_note_one_widget.dart` L1468, L1644, L1682, L2194.
  - Llamada al PDF: L3502 pasa `FFAppState().deliveryNoteValued` como `deliveryNoteValuedParam`.
  - PDF: `generate_delivery_note_p_d_f.dart` L174–L199. Con `false`, **se ocultan las columnas Precio y Total** de la tabla (`if (deliveryNoteValuedParam ?? true)`). El valor por defecto del parámetro es `true`.

### 1.7 Punto de venta (`ptovta_period`)

- **Edición:** `pages/company/setup_company/setup_company_widget.dart` L378–L382 (carga) y L547 (guardado de `ptovta_period`).
- **Consumo real:** ninguno. La facturación periódica llama a la RPC con `ptovta: 6` fijo en `pages/invoices/invoice_month/invoice_month_widget.dart` L1366 y en `invoice_month_copy_widget.dart` L1633. El número de serie en `numbers` no usa punto de venta.
- La tabla `numbers` sí tiene columna `ptovta` (`backend/supabase/database/tables/numbers.dart` L29–L30), pero el código de numeración no la lee (`custom_code/actions/get_number_invoice_action.dart`).

### 1.8 Asesor fiscal (`tax_advisor`)

- **Edición:** `pages/company/company_tax_advisor/company_tax_advisor_widget.dart` L538–L559 (validación con `validarNIF` y guardado). Botón "Autorizar" L598.
- **Consumo:** ninguno. No hay ningún código que lea la columna ni envíe datos al asesor.

### 1.9 Correo SMTP (`smtp_*`)

- **Edición:** `pages/company/compay_config_mail/compay_config_mail_widget.dart`: campos "SMTP Host", "SMTP Puerto", "SMTP Usuario", "SMTP Contraseña" (L161–L557). Guardado en `company` L699–L705 y en `FFAppState` L684–L693.
- **Carga:** `home_company_widget.dart` L100–L107.
- **Consumo:** no hay envío. `custom_code/actions/generate_and_send_invoices.dart` está comentado en su totalidad. La contraseña se guarda **en texto plano** en `company` y en `SharedPreferences` (`app_state.dart` L157–L171, L574–L599).

### 1.10 Tipo de empresa, IRPF y empleados

- **Tipo (`type_company`):** `create_company_widget.dart` L1771–L1775 (opciones `Empresa` / `Profesional`), L2121 y L2178 (regla IRPF), `update_company_widget.dart` L2041–L2042 y L2279.
- **IRPF (`irpf`):** tabla `irpf` ordenada por `porcent` (`create_company_widget.dart` L1846–L1848). Solo visible si el tipo es `Profesional`. Si es `Empresa`, se fuerza a 0 (L2178–L2183).
  - Factura: se carga como `irpfCompanyGlobal` (`app_state.dart` L383) y se usa como IRPF por defecto (`invoice_one_widget.dart` L55–L82). Se copia a `invoices.irpf` al facturar (L3660).
  - PDF: `IRPF (x.xx%):` con `CUR -x.xx` en `generate_invoice_p_d_f.dart` L350–L372.
- **Empleados (`number_employees`):** se escribe en alta y edición (`create_company_widget.dart` L2222, `update_company_widget.dart` L1667, L2318, L2363). Nunca se lee.

### 1.11 Datos fiscales y de contacto del emisor

- Columnas: `name`, `address`, `city`, `zip_code`, `province`, `country`, `id_fiscal`, `phone`, `mail`.
- Se cargan en `FFAppState` (`home_company_widget.dart` L~58–L69) y se imprimen en el bloque del emisor de cada PDF (factura `generate_invoice_p_d_f.dart` L171–L186: nombre en negrita 16 pt, NIF sin etiqueta, dirección, ciudad, CP, provincia, país).
- Teléfono y correo del emisor **no se imprimen** en ningún PDF.

### 1.12 Nombres y colores de columnas Kanban (`project_name_column`)

- Edición: `pages/company/project_name_column/project_name_column_widget.dart` (escritura en `project_name_column` L~1386–L1411 con `colorToInt`).
- Carga por defecto: `home_company_widget.dart` (bloque `else` con `Iniciado`, `Aprobado`, `En Ejecución`, `Facturado`, `Finalizado`, `Cancelado` y colores ARGB fijos).
- Consumo: pantallas de proyectos (`projects_dash_board`, `project_tasks`). *(Consumidores no verificados línea a línea.)*

---

## 2. Maquetación de cada PDF

### 2.1 Reglas comunes

- **Formato:** `PdfPageFormat.a4` (595,28 × 841,89 pt) en todos los documentos (`generate_invoice_p_d_f.dart` L116; `generate_budget_p_d_f.dart` L102; `generate_delivery_note_p_d_f.dart` L93; `generate_receipt_p_d_f.dart` L105).
- **Márgenes:** `margin: pw.EdgeInsets.zero` en factura, presupuesto y albarán (L117, L103, L94). Los márgenes se simulan con `pw.Padding`:
  - Factura: `EdgeInsets.only(top: 99.21, left: 36.85, right: 36.85, bottom: 56.7)` (L129–L133). Equivale a 3,5 cm arriba (para no tapar la cabecera del fondo), 1,3 cm a los lados y 2 cm abajo.
  - Presupuesto y albarán: mismo patrón en L115 y L106.
  - Recibo: `EdgeInsets.only(bottom: 42.52)` (L111), sin márgenes laterales.
- **Fuentes:** ninguna cargada. Se usa la **Helvetica** por defecto de la librería `pdf` (no hay `pw.Font` ni archivos `.ttf` en `custom_code/`). El tamaño base no se especifica; los títulos son 24 pt, los nombres del emisor 16 pt (factura) o 18 pt (recibo), y los totales finales 14 pt.
- **Colores:** texto negro. Cabeceras de tabla con fondo `PdfColors.grey300` y bordes `grey300`. **No hay color de marca.**
- **Formato numérico:** `toStringAsFixed(2)`: punto decimal, sin separador de miles, con prefijo de moneda literal.
- **Formato de fecha:** `formattedDate = invoiceData['date']` (L69/L70/L52 según el documento). **Se imprime el valor crudo de la base de datos**, que es una marca de tiempo completa, no `dd/MM/yyyy`.
- **Número:** `Número: $numberParam` (entero crudo, sin serie ni año).
- **Pie de página:** no hay `pw.Footer` ni numeración de páginas en ningún documento.
- **Impresión:** tras generar, cada PDF se muestra con `Printing.layoutPdf` (última línea de cada función). Es decir, la app abre el diálogo de impresión.

### 2.2 Factura (`generate_invoice_p_d_f.dart`)

Parámetros recibidos (L22–L41): `idCompanyParam`, `logoCompanyParam`, `nameCompanyParam`, `addressCompanyParam`, `idFiscalCompanyParam`, `typeParam` (`'Fac'`), `numberParam`, `headerImageParam` (fondo), `subtotalParam`, `porDiscParam`, `impDiscParam`, `porIVAParam`, `impIVAParam`, `totalParam`, `currencySymbolParam`, `irpfPorcenParam`, `irpfImporteParam`, `listaIVAsParam`, `cityParam`, `zipCodeParam`, `provinceParam`, `countryParam`.

Disposición, de arriba abajo (contenido sobre el fondo):

| Elemento | Posición y estilo | Referencia |
|---|---|---|
| Fondo `image_invoice` | A página completa, `Positioned.fill`, `BoxFit.cover`, sin opacidad | L122–L127 |
| Logo | Fila alineada a la derecha, 50×50 pt, `contain` | L137–L147 |
| Bloque "Cliente:" (izquierda) | Negrita en la etiqueta. Nombre, dirección, ciudad, CP, `N.I.F.: x` | L153–L168 |
| Bloque emisor (derecha) | Nombre en negrita 16 pt. Dirección, NIF (sin etiqueta), ciudad, CP, provincia, país | L171–L186 |
| Título | `Factura`, 24 pt, negrita | L189–L191 |
| Fecha y número | Fila con espacio entre ambos: `Fecha: <crudo>` y `Número: <n>` | L193–L199 |
| Tabla de líneas | Columnas Producto (flex 3), Cantidad (1), Precio (2), Total (2). Bordes grey300, cabecera gris, relleno 4 | L201–L262 |
| Importes de línea | `CUR precio.xx` y `CUR total.xx` | L253–L257 |
| QR | Contenedor 100×100 a la izquierda del bloque de totales. Contenido: la URL pública del PDF | L265–L282 |
| Totales | Tabla a la derecha. Subtotal (negrita), una fila `Base (CUR x)` y `IVA (x%):` por tipo, IRPF en negativo, Total en negrita 14 pt | L283–L400 |
| Pie | Ninguno | — |

Detalles de la tabla de desglose de IVA: la base por tipo va en negrita 8 pt (L331–L334); la cuota de IVA y el IRPF van en negrita tamaño por defecto.

Almacenamiento (L109–L113, L416–L431): nombre `invoices/factura_<empresa>_<tipo>_<número>_<timestamp>.pdf` en el bucket `documents`, con `upsert: true` y `cacheControl: 3600`. Se obtiene la URL pública, que se guarda en `invoices.url` y se usa como contenido del QR.

Variante `generate_invoice_p_d_f_copy.dart` (no llamada desde ninguna pantalla): sin QR (`Barcode` no aparece), con un `EdgeInsets.all(20)` extra.

### 2.3 Presupuesto (`generate_budget_p_d_f.dart`)

- Mismo esquema que la factura, con estas diferencias:
  - Fondo: `budgetImageParam` (= `budgetCompanyGlobal`), L102–L111.
  - Título `Presupuesto` (L172). Fecha y número en L179–L180.
  - Tabla de líneas en L185–L194. Subtotal en L261, IRPF en L331, Total en L354.
  - **Observación:** si `observParam` no está vacío, se imprime el bloque `Observación:` (L375–L390) con texto de 11 pt (L389).
  - **Sin QR.**
  - Nombre del archivo: `budget/presupuesto_<empresa>_<tipo>_<número>_<timestamp>.pdf` (L406–L407).

### 2.4 Albarán (`generate_delivery_note_p_d_f.dart`)

- Mismo esquema que el presupuesto, con:
  - Fondo: `deliveryNoteImageParam` (= `deliveryNoteCompanyGlobal`), L93–L102.
  - Título `Albarán` (L157). Fecha y número en L164–L165.
  - Tabla de líneas en L170–L181. Con `deliveryNoteValuedParam == false` se ocultan **las columnas Precio y Total** (L174–L199) y, por tanto, no se imprimen importes.
  - Subtotal en L253, IRPF en L310, Total en L327.
  - Observación: L345–L354 (texto 11 pt en L354).
  - Sin QR.
  - Nombre del archivo: `albaran/albaran_<empresa>_<tipo>_<número>_<timestamp>.pdf` (L368–L369).
- Variante `generate_delivery_note_p_d_f2.dart`: pequeñas diferencias de estilo (un `EdgeInsets.all(20)` extra y un texto de 14 pt más). No la llama ninguna pantalla.

### 2.5 Recibo (`generate_receipt_p_d_f.dart`)

Parámetros (L20–L31): `idCompanyParam`, `logoCompanyParam`, `nameCompanyParam`, `addressCompanyParam`, `idFiscalCompanyParam`, `typeParam` (`'Rec'`), `numberParam`, `headerImageParam`, `totalParam`, `concepParam`, `footerImageParam`, `currencySymbolParam`.

Disposición:

| Elemento | Posición y estilo | Referencia |
|---|---|---|
| Cabecera (`image_invoice`) | Franja de **ancho completo × 42.52 pt**, `BoxFit.cover`. No es fondo de página | L116–L125 |
| Espacio | `SizedBox(height: 20)` | L126 |
| Logo | 50×50 pt, `contain`, a la izquierda, con 10 pt de separación del texto | L139–L146 |
| Bloque emisor y cliente | Dos columnas. Cliente en la columna de la izquierda | L159 y siguientes |
| Título | `Recibo`, 24 pt, negrita | L190–L193 |
| Fecha y número | `Fecha: <crudo>` (L199) y `Número: <n>` (L201) | L199–L201 |
| Concepto | Texto en cursiva: `Recibimos la suma de <importe en letras> en concepto de <concepto>`. Si no hay concepto, `Pago a cuenta` | L209 |
| Separador | `pw.Divider` y espacio de 20 pt | L213–L215 |
| Total | Alineado a la derecha, negrita: `Total: <CUR> <importe absoluto>.xx` | L223 |
| Pie (`footer_invoice`) | **Comentado.** Descargado pero no dibujado | L236–L243 |

- Importe en letras: `numberToWords` (`custom_code/actions/number_to_words.dart`, usada en L209).
- Almacenamiento: `receipt/recibo_<empresa>_<tipo>_<número>_<timestamp>.pdf` (L255–L256) en el bucket `documents`.

---

## 3. Subida de imágenes (fondos, logo, cabecera y pie)

### 3.1 Formatos admitidos

- Lista blanca: `flutter_flow/upload_data.dart` L14: `{'image/png', 'image/jpeg', 'video/mp4', 'image/gif'}`.
- Validación: `validateFileFormat` (`upload_data.dart` L231–L238) comprueba el MIME según la extensión. Si no cumple, muestra "Invalid file format".
- **Incoherencia:** GIF y MP4 se aceptan, pero `pw.MemoryImage` solo admite PNG y JPEG. Un GIF rompe la generación del PDF (no hay capturas de error en la app).
- Los selectores de fondos usan `MediaSource.photoGallery` (solo galería, sin cámara ni vídeo) y `multiImage: false`.

### 3.2 Dimensiones y calidad

| Imagen | Selector | `maxWidth` | `maxHeight` | `imageQuality` | Referencia |
|---|---|---|---|---|---|
| Fondo factura | `company_setup_image_invoice` | 2480 | 3508 | 100 | L241–L252 (`includeDimensions: true`) |
| Fondo presupuesto | `company_setup_image_invoice` | 2480 | 3508 | 100 | L469–L480 |
| Fondo informes | `company_setup_image_invoice` | — | — | 100 | L702–L706 |
| Fondo albarán | `company_setup_image_invoice` | 2480 | 3508 | 100 | L926–L934 |
| Logo (alta/edición) | `create_company`, `update_company` | 1000 | 1200 | 100 | `create_company` L162–L165, `update_company` L193–L196 |
| Iconos de configuración | varios | 500 | — | — | `setup_company` L149, `currency_symbol` L112, etc. |

- 2480 × 3508 px son las dimensiones de **A4 a 300 ppp**. Son las proporciones que espera la plantilla de fondo.
- Las dimensiones son **máximos**: la imagen se reduce proporcionalmente, sin recorte en origen.
- **Recorte:** el dibujo en PDF usa `BoxFit.cover` (factura, presupuesto, albarán y cabecera del recibo). Si la imagen no tiene la proporción A4, se **recorta** por los bordes para cubrir la página o la franja. No hay control de encuadre en la app.

### 3.3 Almacenamiento

- Bucket: `documents` (público, con `getPublicUrl`). Ruta: `images/<microsegundos>.<extensión>` (`flutter_flow/upload_data.dart` L333–L345).
- La URL pública se guarda en la columna de `company` correspondiente (p. ej. `image_invoice`).
- Al descargar, el PDF usa `http.get` sobre esa URL (sin caché).

---

## 4. Otros ajustes por empresa

| Ajuste | Dónde | Uso | Observación |
|---|---|---|---|
| IVA por defecto | `app_state.dart` L350 (`porcenIVAGral = 21.0`) | Solo en facturación periódica cliente a cliente (`invoice_month_copy_widget.dart` L1395, L1403) | No se edita por empresa. Constante global. |
| Tipos de IVA | Tabla `type_iva` | Selector de producto y de gasto | Catálogo global, no por empresa. |
| Tipos de IRPF | Tabla `irpf` | Alta y edición de empresa | Catálogo global. |
| Numeración | Tabla `numbers` (empresa + tipo: `Fac`, `Pre`, `Alb`, `Rec`, `Com`) | `get_number_invoice_action.dart` | Un correlativo por empresa y tipo, sin año ni serie. |
| Textos fijos de documentos | Código | Títulos (`Factura`, `Presupuesto`, `Albarán`, `Recibo`), etiquetas (`Cliente:`, `N.I.F.:`, `Fecha:`, `Número:`) | No son configurables. |
| Texto por defecto de descripción VERI*Factu | `process_verifactu_invoice.dart` L131 | `Servicios profesionales` | Código fijo. |
| Identificadores de sistema VERI*Factu | `process_verifactu_invoice.dart` L191–L195 | `A3`, `Alpha3Invoice`, `1.0.0`, NIF del desarrollador | Código fijo. |
| Número de instalación VERI*Factu | `company.verifactu_num_instalacion` | XML de facturación (L57, L223) | Por empresa, sin pantalla de edición en la app. |
| Acceso por tipo de usuario | `company.type_user` | `home_company_widget.dart` L57–L60 (`user`, `both`, nulo o vacío permiten entrar) | Sin pantalla. |
| Nombres y colores de columnas Kanban | `project_name_column` | Proyectos | Por empresa, editable. |
| Imagen de fondo de la app | `FFAppState().appBarBackground` | Todas las pantallas (`appBarBackground`) | URL fija de FlutterFlow (`home_company_widget.dart` L192). No es por empresa. |
| Correo de soporte | `receipt_client_widget.dart` L1159–L1161 | Enlace `mailto:` | Fijo en código. |

---

## 5. Propuesta de equivalencia en la web

Cada ajuste legacy se propone como campo de la tabla `app.tenants` (que ya tiene `logo_path`, `brand_color`, `document_footer`, `default_irpf_rate`, `delivery_note_valued`, `legal_name`, `nif`, `address_line`, `postal_code`, `city`, `province`, `country`, `email`, `phone`, `currency`, `entity_type`, `tax_advisor_nif`, `verifactu_installation_number`, `trade_name`), o como una tabla auxiliar cuando hace falta.

| Ajuste legacy | Propuesta en la web | Tipo | Notas |
|---|---|---|---|
| `logo_company` | `tenants.logo_path` (ya existe) | Ruta de Storage o URL | Subir a bucket privado y dibujar con URL firmada. Máx. 1000×1200 px, PNG o JPEG. |
| `image_invoice` (fondo factura) | Nuevo `tenants.invoice_background_path` | Ruta de Storage | Fondo a página completa. Recomendado 2480×3508 px, PNG o JPEG. Añadir control de encuadre. |
| `image_invoice` (cabecera recibo) | Mismo fondo o `tenants.receipt_header_path` | Ruta de Storage | Franja de 42,5 pt. Decidir si se reutiliza el fondo de factura. |
| `image_budget` | `tenants.budget_background_path` | Ruta de Storage | Fondo de presupuesto, mismas reglas. |
| `image_delivery_note` | `tenants.delivery_note_background_path` | Ruta de Storage | Fondo de albarán, mismas reglas. |
| `image_report` | Descartado por ahora | — | No hay PDF de informes en la legacy. Reservar si se añade. |
| `footer_invoice` | `tenants.document_footer` (texto) | Texto | La legacy no dibuja el pie de imagen. Mejor texto legal configurable. |
| `color_invoice` | `tenants.brand_color` (ya existe) | Hex | En la legacy no se usa; en la web sí, con gris pizarra por defecto (ya implementado en `pdf/model.ts`). |
| `currency_symbol` (`EUR`, `u$s`, `$`) | `tenants.currency` (ya existe, ISO 4217) | Código ISO | Mostrar con formato `es-ES` (`1.234,50 €`). Mantener la opción de símbolo literal solo si se pide. |
| `delivery_note_valued` | `tenants.delivery_note_valued` (ya existe) | Booleano | Ocultar precio y total en el PDF del albarán cuando sea `false`. |
| `ptovta_period` | `tenants.sales_point` (nuevo) o tabla de series | Entero | La legacy no lo usa de verdad. Si se quiere series por punto de venta, modelarlo en `document_series`. |
| `tax_advisor` | `tenants.tax_advisor_nif` (ya existe) | NIF | Guardar y, si se quiere, mostrar en configuración. No hay consumidor en la legacy. |
| `smtp_*` | Tabla `tenant_mail_settings` (cifrada) o proveedor transaccional | Objeto | No guardar contraseñas en texto plano. La legacy no envía correo. |
| `type_company` (`Empresa`/`Profesional`) | `tenants.entity_type` (ya existe) | Enum | Ya implementado. |
| `irpf` | `tenants.default_irpf_rate` (ya existe) | Decimal | Ya implementado en la factura. |
| `number_employees` | `tenants.number_employees` (nuevo, opcional) | Entero | Sin uso en la legacy. Solo si se quiere para informes. |
| Tipo de usuario (`type_user`) | Tabla `tenant_members.role` (ya existe: `owner`, `admin`, `member`) | Enum | Sustituye al control de acceso de la legacy. |
| Punto de venta fijo `6` (periódicas) | Parámetro de la serie de facturación periódica | Serie | Eliminar el número fijo. |
| IVA por defecto 21 % (`porcenIVAGral`) | `tenants.default_vat_rate` (nuevo) | Decimal | En la legacy es una constante global; hacerlo configurable por empresa. |
| Numeración por (empresa, tipo) | `document_series` (ya existe) | Tabla | Ya implementado. Añadir año si se necesita reinicio anual. |
| Correo de soporte y app bar | No aplica | — | Fijos en la legacy; no son ajustes de empresa. |
| Kanban (`project_name_column`) | `tenants.project_status_labels` (JSON) o tabla de estados | JSON / tabla | Ya existe `project_statuses`; comprobar que cubre nombres y colores. |
| Identificadores VERI*Factu del sistema | Constantes de la aplicación | Constante | No son por empresa. Solo `verifactu_installation_number` es por empresa. |

### 5.1 Reglas de PDF que conviene replicar (o corregir)

1. **Fecha:** la legacy imprime la marca de tiempo cruda. En la web, usar `formatDateOnly` para fechas de día y `formatTimestamp` (Madrid) para instantes.
2. **Importes:** la legacy usa punto decimal y el símbolo literal. En la web, `Intl` `es-ES` con `€`. Decidir si se respeta el símbolo literal cuando `currency` no es `EUR`.
3. **Fondos:** la legacy los dibuja a página completa con `cover`. La web ya usa un modelo de PDF propio; falta el fondo, con control de encuadre y proporción A4 validada al subir.
4. **Logo:** 50×50 pt con `contain`, alineado a la derecha en factura, a la izquierda en recibo. Mantener una ubicación única en la web.
5. **Pie:** la legacy no tiene pie ni paginación. La web ya muestra `document_footer` y `Página X de Y`. Esto es una mejora, no una paridad.
6. **Albarán sin precios:** la legacy oculta precio y total cuando `delivery_note_valued` es `false`. Replicarlo en el modelo de PDF del albarán.
7. **GIF y MP4:** la legacy los acepta en la subida de imágenes de empresa, pero no pueden dibujarse en PDF. En la web, aceptar solo PNG y JPEG.
8. **Almacenamiento público:** la legacy guarda los PDF y las imágenes en un bucket público. En la web, bucket privado con URLs firmadas (ya implementado para PDF).
9. **Contraseña SMTP:** la legacy la guarda en texto plano. Cifrar o no almacenarla.

### 5.2 Verificaciones pendientes

- Confirmar en la base de datos real que `color_invoice`, `tax_advisor`, `number_employees` y `ptovta_period` no tienen triggers ni vistas que los usen.
- Confirmar que la URL del logo y de los fondos actuales apunta a objetos que todavía existen en el bucket `documents` antes de migrarlos.
- Validar con clientes reales cómo quieren ver el importe (símbolo literal o `€`), antes de cambiar el formato.
