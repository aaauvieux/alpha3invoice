# Alpha3Invoice — Especificación funcional

> Fuente única para reescribir la aplicación en Next.js.
> Generado por análisis estático del código Flutter exportado de FlutterFlow. **No se ha ejecutado la app ni se ha consultado la base de datos real.**
> Fecha del análisis: 2026-11-29.

---

## 0. Alcance, fuentes y convenciones

| Concepto | Valor |
|---|---|
| Código analizado | `lib/` — 294 archivos `.dart`, ~132.400 líneas |
| Configuración | `pubspec.yaml`, `assets/environment_values/environment.json`, `lib/main.dart`, `lib/index.dart` |
| Documentación previa | `docs/Alpha3Invoice_Traspaso_Sesion.pdf` (30-abr-2026) — describe el MVP, VERI*Factu, QR, series y un workflow **n8n** |
| Duplicado | `docs/alpha3_invoice/alpha3_invoice/` es una copia de `lib/` **sin diferencias** (`diff -rq` vacío). No se analiza por separado. `docs/alpha3_invoice.zip` (41 MB) no se abrió. |
| Esquema de BD | **No está en el repo** (no hay SQL, migraciones, RLS ni definiciones de RPC). Los tipos de la §4 son inferidos de las clases `*Row` generadas por FlutterFlow y de los usos en código. Marcado como *NO VERIFICABLE EN REPO* donde aplica. |
| Edge Functions / n8n | Sólo se conoce el nombre y la URL de una Edge Function invocada desde la app. El código del workflow n8n **no está en el repo**. |

**Convenciones**
- Rutas relativas a la raíz del proyecto. `Lnn` = número de línea.
- Claves y tokens enmascarados: sólo se muestran los **4 primeros caracteres** (`eyJh…`, `AIza…`, `K839…`).
- Los nombres de pantalla siguen el nombre de la clase `*Widget`; el nombre de carpeta indica la ubicación en `lib/pages/`.
- Las pantallas con sufijo `Copy`, `Copy2`, `Copy3`, `CopyCopy` son **variantes duplicadas** de otra pantalla (diferencias de 300 a 8.400 líneas según el par). Ver §9.

---

## 1. Visión general

- **Producto:** sistema de facturación y gestión de proyectos para autónomos y empresas de servicios en España. Incluye presupuestos, albaranes, facturas, cobros, gastos (con lectura por IA), clientes periódicos, proyectos con tareas e informes, y cumplimiento VERI*Factu (hash SHA-256 encadenado, XML, QR).
- **Idioma de la UI:** español. El locale declarado de la app es `en` (`lib/main.dart` L109).
- **Título de la app:** "Alpha3Invoice - Control Total de tu Facturación" (`lib/main.dart` L102).
- **Versión:** `1.0.0+1` (`pubspec.yaml` L18).
- **Identificador de sistema VERI*Factu:** `A3` (ver §7).
- **Stack actual:** Flutter (exportado de FlutterFlow), `go_router` 12.1.3, `supabase_flutter` 2.9.0, `pdf` 3.8.1, `printing` 5.10.3, `google_generative_ai` 0.4.7, `file_picker` 10.1.9, `qr_flutter` 4.1.0 (declarado, no usado).
- **Plataforma:** móvil (`android/`, `ios/`) y web (`web/`). No hay carpetas de escritorio.

---

## 2. Pantallas y navegación

### 2.1 Rutas (65 nombradas + la ruta raíz)

Definidas en `lib/flutter_flow/nav/nav.dart` (L92–L776). Todas usan `builder` sin guarda de autenticación (ver §2.3).

| # | Ruta (`path`) | Nombre (`routeName`) | Archivo | Propósito | Parámetros de ruta (tipo) |
|---|---|---|---|---|---|
| 0 | `/` | `_initialize` | nav.dart L93 | Entrada: `HomeCompany` si hay sesión; si no, `Login`. | — |
| 1 | `/login` | `Login` | pages/users/login | Inicio de sesión email/contraseña y recuperación de contraseña. | — |
| 2 | `/createUser` | `CreateUser` | pages/users/create_user | Registro con email y contraseña (repetida). | — |
| 3 | `/homaCompany` | `HomeCompany` | pages/home/home_company | Router post-login: decide si crear empresa, entrar al dashboard o denegar acceso. Carga datos de empresa en `FFAppState`. | — |
| 4 | `/createCompany` | `CreateCompany` | pages/company/create_company | Alta de empresa o solicitud de unirse a una empresa ya existente (por NIF). | — |
| 5 | `/updateCompany` | `UpdateCompany` | pages/company/update_company | Editar datos de la empresa, logo, IRPF, tipo. | — |
| 6 | `/Clients` | `Clients` | pages/clients/clients | Listado de clientes; alta/baja de cliente periódico. | — |
| 7 | `/createClient` | `CreateClient` | pages/clients/create_client | Alta de cliente. | — |
| 8 | `/updateClient` | `UpdateClient` | pages/clients/update_client | Editar cliente. | nameParam, addressParam, cityParam, zipCodeParam, provinceParam, countryParam, phoneParam, mailParam, idFiscalParam (String); idParam (int); bankCountParam, typeParam (String) |
| 9 | `/Products` | `Products` | pages/products/products | Listado de productos. | — |
| 10 | `/createProduct` | `CreateProduct` | pages/products/create_product | Alta de producto. | — |
| 11 | `/UpdateProduct` | `UpdateProduct` | pages/products/update_product | Editar producto. | descripParam, captionParam, providerParam, categoryParam, imageParam (String); stkminParam, priceParam, ivaParam, discountParam (double); statusParam (bool); idProductParam (int) |
| 12 | `/Providers` | `Providers` | pages/providers/providers | Listado de proveedores. | — |
| 13 | `/createProvider` | `CreateProvider` | pages/providers/create_provider | Alta de proveedor. | — |
| 14 | `/updateProvider` | `UpdateProvider` | pages/providers/update_provider | Editar proveedor. | nameParam, addressParam, cityParam, zipCodeParam, provinceParam, countryParam, phoneParam, mailParam, idFiscalParam (String); idParam (int) |
| 15 | `/createCategory` | `CreateCategory` | pages/category/create_category | Alta de categoría. | — |
| 16 | `/Category` | `Category` | pages/category/category | Listado de categorías. | — |
| 17 | `/UpdateCategory` | `UpdateCategory` | pages/category/update_category | Editar categoría. | nameParam (String); idCategory (int) |
| 18 | `/homeSales` | `HomeSales` | pages/home/home_sales | Menú de ventas: presupuestos, cliente periódico, albarán, factura, cobro. | — |
| 19 | `/clientMonth` | `ClientMonth` | pages/clients/client_month | Cliente periódico: activar/pausar, periodicidad, productos recurrentes. Usa **stream** de `client_month`. | — |
| 20 | `/invoiceMonth` | `InvoiceMonth` | pages/invoices/invoice_month | Facturación periódica por "concepto" vía RPC `generate_client_invoices`. **Sin navegación entrante en el código.** | — |
| 21 | `/receiptClient` | `receiptClient` | pages/invoices/receipt_client | Registrar cobro (documento `Rec`, importe negativo). Enlace `mailto:` de soporte. | — |
| 22 | `/statementClient` | `statementClient` | pages/invoices/statement_client | Selección de cliente y rango de fechas para extracto. | — |
| 23 | `/statementClientView` | `statementClientView` | pages/invoices/statement_client_view | Extracto de un cliente: saldo inicial, facturas, cobros, saldo final. | fromDate, untilDate (DateTime); idClient (int); balanceInit, balanceFinal (double); clientName (String) |
| 24 | `/balanceAllClientView` | `balanceAllClientView` | pages/invoices/balance_all_client_view | Saldos de todos los clientes (lee `balance_all_clients1`). | — |
| 25 | `/companySetupImageInvoice` | `companySetupImageInvoice` | pages/company/company_setup_image_invoice | Configurar cabecera, pie y logos de documentos (subida a Storage). | — |
| 26 | `/invoiceMonthCopy` | `InvoiceMonthCopy` | pages/invoices/invoice_month_copy | Variante **cliente a cliente** de facturación periódica (crea `Fac`, detalles y totales en el cliente). Contiene botones de prueba `Prueba` y `API`. | — |
| 27 | `/currencySymbol` | `CurrencySymbol` | pages/company/currency_symbol | Símbolo de moneda de la empresa. | — |
| 28 | `/clientsListMonth` | `ClientsListMonth` | pages/clients/clients_list_month | Listado de clientes para dar de alta en periódico. **Sin navegación entrante.** | — |
| 29 | `/menuCompany` | `MenuCompany` | pages/home/menu_company | Menú de configuración de empresa. | — |
| 30 | `/setupCompany` | `SetupCompany` | pages/company/setup_company | Configuración inicial de empresa (p. ej. `ptovta_period`). Va a `HomePage`. | — |
| 31 | `/invoiceOne` | `InvoiceOne` | pages/invoices/invoice_one | **Crear y emitir factura** (`Fac`): asistente de 2 pasos, VERI*Factu, PDF. | — |
| 32 | `/invoiceOneCopy` | `InvoiceOneCopy` | pages/invoices/invoice_one_copy | Variante de factura **sin** VERI*Factu ni sincronización. **Sin navegación entrante.** | — |
| 33 | `/homeSpending` | `HomeSpending` | pages/home/home_spending | Menú de gastos. Carga el prompt `Gastos` de `ai_prompt`. | — |
| 34 | `/convertirFacturaCamera` | `convertirFacturaCamera` | pages/expenses/convertir_factura_camera | Captura de comprobante con cámara. *(no revisado en detalle)* **Sin navegación entrante.** | — |
| 35 | `/opcionesLecturaComprobante` | `opcionesLecturaComprobante` | pages/expenses/opciones_lectura_comprobante | Elegir cámara o archivo; extrae datos con Gemini (ver §8). | — |
| 36 | `/convertirFacturaDocumento` | `convertirFacturaDocumento` | pages/expenses/convertir_factura_documento | Conversión de documento a gasto. *(no revisado en detalle)* **Sin navegación entrante.** | — |
| 37 | `/companySetupImageCopy` | `companySetupImageCopy` | pages/company/company_setup_image_copy | Cabecera/pie para otros documentos. | headerImage, footerImage (String) |
| 38 | `/companySetupImageInvoiceCopy` | `companySetupImageInvoiceCopy` | pages/company/company_setup_image_invoice_copy | Variante de la anterior. **Sin navegación entrante.** | headerImage, footerImage (String) |
| 39 | `/BudgetOne` | `BudgetOne` | pages/invoices/budget_one | Crear presupuesto (`Pre`). | — |
| 40 | `/createProject` | `CreateProject` | pages/projects/create_project | Alta de proyecto (cliente opcional). | idClientParam (int) |
| 41 | `/Projects` | `Projects` | pages/projects/projects | Listado de proyectos, filtrable por cliente. | idClientParam (int) |
| 42 | `/UpdateProject` | `UpdateProject` | pages/projects/update_project | Editar proyecto. | idProjectParam, idClientParam (int); nameClientParam, nameProjectParam, descriptionProjectParam (String) |
| 43 | `/DeliveryNoteOne` | `DeliveryNoteOne` | pages/invoices/delivery_note_one | Crear albarán (`Alb`). | — |
| 44 | `/deliveryNoteValued` | `DeliveryNoteValued` | pages/company/delivery_note_valued | Configuración: albarán valorado (flag `delivery_note_valued`). | — |
| 45 | `/ProjectsDashBoard` | `ProjectsDashBoard` | pages/projects/projects_dash_board | Panel de proyectos (filtrable por cliente). | idClientParam (int) |
| 46 | `/ProjectsDashBoardCopyCopy` | `ProjectsDashBoardCopyCopy` | pages/projects/projects_dash_board_copy_copy | Variante del panel. | idClientParam (int) |
| 47 | `/projectNameColumn` | `ProjectNameColumn` | pages/company/project_name_column | Configurar nombres y colores de las 6 columnas de estado de proyectos. | — |
| 48 | `/projectView` | `ProjectView` | pages/projects/project_view | Detalle de proyecto: tareas, presupuestos, albaranes, facturas, gastos. | idProjectParam (int); nameProjectParam, descripProjectParam, statusParam, namaClientParam (String); idClientParam (int); taskTotalParam, taskCompletedParam (int) |
| 49 | `/projectTasks` | `ProjectTasks` | pages/projects/project_tasks | Tareas del proyecto: alta, borrado, reordenar. | idProjectParam (int); nameProjectParam, descripProjectParam, statusParam, namaClientParam (String); idClientParam (int) |
| 50 | `/InvoiceView` | `InvoiceView` | pages/invoices/invoice_view | Visor del PDF de una factura por URL. | urlInvoiceParam (String) |
| 51 | `/InvoiceViewCopy` | `InvoiceViewCopy` | pages/invoices/invoice_view_copy | Vista detallada de factura por id (cabecera, productos, importes). | idInvoiceParam (int) |
| 52 | `/companyTaxAdvisor` | `CompanyTaxAdvisor` | pages/company/company_tax_advisor | Autorizar asesor fiscal (guarda NIF del asesor en `company.tax_advisor`). | — |
| 53 | `/expenses` | `Expenses` | pages/expenses/expenses | Alta manual de gasto con desglose de IVA por tipo. | — |
| 54 | `/confirmExpenses` | `ConfirmExpenses` | pages/expenses/confirm_expenses | Confirmar gasto (manual u OCR) con control de totales. | numberParam, nameParam, nifParam, fechaParam, subtotalParam, totalParam (String); idProviderParam (int); tablaIVAs (TypeIVAsStruct list) |
| 55 | `/CreateProviderExpenses` | `CreateProviderExpenses` | pages/providers/create_provider_expenses | Alta de proveedor desde el flujo de gastos. | nameParam, nifParam (String) |
| 56 | `/listBudget` | `listBudget` | pages/invoices/list_budget | Listado de presupuestos por fechas y cliente. | — |
| 57 | `/listBudgetView` | `listBudgetView` | pages/invoices/list_budget_view | Detalle de presupuesto y aprobación/desaprobación. | fromDate, untilDate (DateTime); idClient (int); clientName (String) |
| 58 | `/homePage` | `HomePage` | pages/home/home_page | **Dashboard principal**: menú a clientes, productos, proveedores, categorías, empresa, proyectos; KPIs; cerrar sesión. | — |
| 59 | `/homePageCopy` | `HomePageCopy` | pages/home/home_page_copy | Variante del dashboard con KPIs de presupuestos y facturas. | — |
| 60 | `/homePageCopy2` | `HomePageCopy2` | pages/home/home_page_copy2 | Variante del dashboard. | — |
| 61 | `/homePageCopy3` | `HomePageCopy3` | pages/home/home_page_copy3 | Variante del dashboard con enlaces a informes y proyectos. | — |
| 62 | `/homeReports` | `HomeReports` | pages/home/home_reports | Informes: saldos, presupuestos, extractos. | — |
| 63 | `/compayConfigMail` | `compayConfigMail` | pages/company/compay_config_mail | Configuración SMTP de la empresa (host, puerto, usuario, contraseña). | — |
| 64 | `/test` | `test` | test/test_widget.dart | Pantalla de plantilla de FlutterFlow. Sin lógica de negocio. | — |
| 65 | `/obtenerXMLHacienda` | `ObtenerXMLHacienda` | obtener_x_m_l_hacienda | Genera y muestra el XML de alta del sistema con datos fijos (§8, §9). | — |

**Componentes no rutados** (`lib/pages/component/`): `brand`, `client_period` (selector de periodicidad), `count`, `count2`, `create_ok`, `update_ok`, `delete`, `delete_ok` (diálogos de confirmación), `discount` (descuento), `pide_observacion`, `pide_project`, `pide_status_project` (diálogos de entrada), `product_month` (añadir producto a cliente periódico), `prosoft_spain`, `tools`. Se usan como diálogos/bottom sheets. *(No revisados uno a uno.)*

### 2.2 Mapa de navegación (según código)

```
/ (_initialize)
├─ sin sesión ──────────────────────────► Login
└─ con sesión ──────────────────────────► HomeCompany (/homaCompany)
                                          ├─ companyExist = 0 ─► CreateCompany
                                          ├─ type_user no permitido ─► diálogo "Acceso denegado" ─► Login
                                          └─ OK ─► HomePage (/homePage)

Login ──(ingresar)──► HomeCompany           CreateUser ──(crear)──► Login
Login ──(olvido)───► resetPassword (email)

HomePage (dashboard)
├─ Clientes ───────────► Clients ──► CreateClient
├─ Productos ──────────► Products ──► CreateProduct / UpdateProduct
├─ Proveedores ────────► Providers ──► CreateProvider / UpdateProvider
├─ Categorías ─────────► Category ──► CreateCategory / UpdateCategory
├─ Empresa ────────────► UpdateCompany ; MenuCompany
│                          MenuCompany ─► CompanySetupImageInvoice, CompanyTaxAdvisor,
│                                         CompayConfigMail, CurrencySymbol,
│                                         DeliveryNoteValued, ProjectNameColumn
├─ Proyectos ──────────► ProjectsDashBoard ─► CreateProject, UpdateProject,
│                                              ProjectView, ProjectTasks
│                          ProjectView ─► InvoiceView (PDF)
├─ Ventas ─────────────► HomeSales
│                          ├─ BudgetOne (Pre)
│                          ├─ ClientMonth (periódicos)
│                          ├─ DeliveryNoteOne (Alb)
│                          ├─ InvoiceOne (Fac)
│                          └─ ReceiptClient (Rec)
├─ Gastos ─────────────► HomeSpending
│                          ├─ Expenses ─► Providers ; (confirmar) CreateProviderExpenses
│                          ├─ OpcionesLecturaComprobante ─► ConfirmExpenses
│                          └─ BudgetOne
├─ Informes ───────────► HomeReports
│                          ├─ BalanceAllClientView
│                          ├─ ListBudget ─► ListBudgetView
│                          └─ StatementClient ─► StatementClientView
└─ Cerrar sesión ──────► signOut ─► Login
```

Notas de navegación:
- `safePop()` vuelve a la pantalla anterior o a `/` si no hay historial. La mayoría de formularios vuelven al origen con `pop`.
- Los parámetros de ruta de tipo lista (`tablaIVAs`) y struct se pasan como objetos `extra`, no como URL. No son enlazables.
- En el flujo de factura, el producto se elige navegando a `Products` con `FFAppState().flagProduct = 'list'` (`lib/pages/invoices/invoice_one/invoice_one_widget.dart` L1288–1290).

### 2.3 Guardas de autenticación

- `GoRoute` soporta `requireAuth`, pero **ninguna ruta lo establece a `true`** (búsqueda en `nav.dart`: sólo aparece la definición, L925–L947). **Ninguna ruta está protegida a nivel de router.**
- La única barrera es `_initialize` (L94–L97) y el `refreshListenable` (L87) que reevalúa `loggedIn`.
- Una URL directa a `/Clients`, `/invoiceOne`, etc. se renderiza sin sesión. La protección real depende de **RLS** (ver §5.8).

### 2.4 Pantallas sin navegación entrante

Accesibles sólo por URL directa (o por código no detectado): `InvoiceMonth`, `InvoiceMonthCopy`*, `InvoiceOneCopy`, `InvoiceViewCopy`, `ConvertirFacturaCamera`, `ConvertirFacturaDocumento`, `ClientsListMonth`, `CompanySetupImageInvoiceCopy`, `ObtenerXMLHacienda`, `Test`.
*`InvoiceMonthCopy` sí tiene un botón que ejecuta lógica, pero ninguna pantalla la abre.

---

## 3. Flujos de usuario

### 3.1 Login
1. Usuario abre `/login`. Campos: Email, Password (`login_widget.dart` L164, L271).
2. Botón **Ingresar** → `authManager.signInWithEmail` → `supabase.auth.signInWithPassword` (`lib/auth/supabase_auth/email_auth.dart` L5–L9).
3. Si OK → `goNamedAuth(HomeCompany)`. Si falla, `SnackBar` con el error de Supabase.
4. **Olvido su contraseña?**: si el email está vacío → `SnackBar` "Email required!". Si no → `resetPasswordForEmail(email)` **sin `redirectTo`** (`supabase_auth_manager.dart` L85–L89).

### 3.2 Registro
1. `/createUser`: Email, Password, Reingresar Password.
2. Si las contraseñas no coinciden → `SnackBar` "Passwords don't match!" (`create_user_widget.dart` ~L460).
3. `emailCreateAccountFunc` → `auth.signUp`. Devuelve `null` si `lastSignInAt == null` (cuenta sin confirmar); en ese caso la pantalla **no muestra ningún mensaje** y termina (ver §10).
4. Si hay usuario → `pushNamedAuth(Login)`.
5. El registro **no crea empresa ni fila en `company_users`**. Eso ocurre en el primer login (§3.4).

### 3.3 Recuperación de contraseña
Ver §3.1 punto 4. El correo lo envía Supabase Auth con la plantilla y URL por defecto del proyecto (no hay `redirectTo`).

### 3.4 Entrada tras login (`HomeCompany`) — decisión de acceso
`lib/pages/home/home_company/home_company_widget.dart`, `initState` (L37–L260):
1. Espera 500 ms.
2. `actions.companyExist(currentUserEmail)` → consulta `company_users` por `user_mail` y devuelve el `company` de la **primera** fila o `0` (`lib/custom_code/actions/company_exist.dart` L8–L25). **No filtra por `confirm`.**
3. Si `idCompany != 0`:
   - Lee `company` por `id`.
   - Si `type_user` ∈ {`user`, `both`, `null`, `''`} → carga en `FFAppState` los datos de empresa (nombre, NIF, logo, dirección, pie, cabecera, tipo, IRPF, moneda, ciudad, CP, provincia, país, teléfono, mail y SMTP) y el `idUserGlobal` (`getUserIdByMail`). Lee `project_name_column` (colores y nombres de columnas) o usa valores por defecto (`Iniciado`, `Aprobado`, `En Ejecución`, `Facturado`, `Finalizado`, `Cancelado`). Fija `appBarBackground` (URL externa, L192) y navega a `HomePage`.
   - Si no → diálogo **"Acceso denegado"** y `goNamed(Login)`.
4. Si `idCompany == 0` → `pushNamed(CreateCompany)`.

### 3.5 Alta de empresa (`CreateCompany`) — `lib/pages/company/create_company/create_company_widget.dart`
Campos: Nombre/Razón social, N.I.F., Dirección, Ciudad, CP, Provincia, País, Teléfono, Mail, Cantidad de empleados, Tipo (`Empresa` | `Profesional`), IRPF (sólo si `Profesional`), Logo.

Botón de guardado (L~2056–2297):
1. `validarNIF(NIF)` → si no válido: "N.I.F. Invalido".
2. `getCompanyByIdFiscal(NIF)` (**sin filtro de empresa**, ver §10):
   - **Si la empresa ya existe**: diálogo "Quiere agregar el actual usuario a la Empresa?"
     - Sí → inserta `company_users {company, user_mail, confirm: false, id_user_auth}` → diálogo "Pendiente de Confirmación" → vuelve a `Login`. **No hay pantalla que confirme la solicitud.**
     - No → `idCompanyGlobal = 0` y sale.
   - **Si no existe**:
     - Si no hay logo → diálogo "Debe ingresar un Logo" (L~2300–2310).
     - Si el tipo no es `Profesional` → IRPF se fija a `0` (`create_company_widget.dart` L2171–2183).
     - Inserta `company {…, type_company, irpf}`.
     - Lee el id con `getCompanyByIdFiscal`, inserta `company_users {company, user_mail, confirm: true, type: 'creator', id_user_auth}`.
     - `getUserIdByMail`, inserta `project_name_column {id_company}` (con valores por defecto de columnas y colores).
     - Navega a `Login` (L2297).

### 3.6 Configuración de empresa
- `UpdateCompany` (L~2038–2397): edita los mismos campos, valida NIF, permite cambiar logo (`storageFolderPath: 'images'`, bucket `documents`) y tipo/IRPF.
- `CompanySetupImageInvoice` / `CompanySetupImageCopy` / `CompanySetupImageInvoiceCopy`: suben cabecera, pie, logo y fondos para documentos. Bucket `documents`.
- `CompayConfigMail`: formulario SMTP (host, puerto, usuario, contraseña) → `company.smtp_*` y `FFAppState` (`compay_config_mail_widget.dart` L684–L705).
- `CurrencySymbol`: símbolo de moneda → `company.currency_symbol`.
- `DeliveryNoteValued`: flag `company.delivery_note_valued`.
- `ProjectNameColumn`: nombres y colores de 6 columnas de estado (`project_name_column`, colores como int ARGB vía `colorToInt`).
- `CompanyTaxAdvisor`: NIF del asesor (validado con `validarNIF`) → `company.tax_advisor`. Botón **Autorizar**.

### 3.7 Alta de cliente — `lib/pages/clients/create_client/create_client_widget.dart`
Campos: Nombre/Razón social, N.I.F./N.I.E., Dirección, Ciudad, Código Postal, Provincia, País, Teléfono, Mail, IBAN, Tipo (`IVA Responsable` | `IVA No Responsable`).

Validaciones (`create_client_model.dart` L30–L160):
- Requeridos: nombre, dirección, ciudad, provincia, país, CP (≥4 caracteres), teléfono (≥9), mail (≥6). **El mail no tiene validación de formato.**
- NIF: sólo se valida con `validarNIF` si el país es `España` o `ESPAÑA` (`create_client_widget.dart` L~1843–1851).
- Duplicado: `getClientByIdFiscal(NIF)`; si existe, **no inserta** (`create_client_widget.dart` L~1878–1891).
- Inserta `clients {…, id_company, status: 'active'}`.

### 3.8 Cliente periódico — `ClientMonth`, `Clients`, `ClientsListMonth`
- En `Clients`, si `flagClient == 'clientMonth'`, al pulsar un cliente:
  - `getClientMonthById(id)`; si `0` → inserta `client_month {…, status: true, period: 'MENSUAL', date_perdiod: hoy}` (`clients_widget.dart` L626–L640).
- `ClientMonth` (`client_month_widget.dart`):
  - Stream en tiempo real de `client_month` por `id_company`, ordenado por `name_client` (L120–L126).
  - **Activar / Pausar**: `client_month.status` = `true` / `false` (L943–L981).
  - **Elimina Cliente**: borra `client_month` y sus `client_month_products` (L1045–L1054).
  - **Agrega Producto**: inserta `client_month_products {id_company, id_client, id_product, count, price, description}` (`product_month_widget.dart` L365).
  - Periodicidad (`client_period_widget.dart` L113–L118): `SEMANAL`, `MENSUAL`, `BIMESTRAL`, `TRIMESTRAL`, `ANUAL` → `client_month.period` y `date_perdiod`.

### 3.9 Alta de proveedor — `lib/pages/providers/create_provider/`
Mismos campos y validaciones que cliente (sin IBAN ni tipo IVA), NIF validado con `validarNIF`, duplicado por `getProviderByIdFiscal` (global). Inserta `providers {…, status}`.

### 3.10 Productos
- `CreateProduct` / `UpdateProduct`: Descripción, Unidad de medida, Precio, Descuento %, Stock mínimo, Selección de IVA (desde `type_iva`), Proveedor, Categoría, Imagen (bucket `documents`, carpeta `images`), Estado (switch → `products.status`).
- Campos de `products`: ver §4.
- Sin movimientos de stock: el campo `stock` de las líneas de factura se escribe siempre a `0` (ver §10).

### 3.11 Categorías
`CreateCategory` / `UpdateCategory` / `Category`: nombre y descripción → `categories {…, status: 'active'}` (`create_category_widget.dart` L352).

### 3.12 Proyectos y tareas
- `CreateProject`: nombre, descripción, cliente (opcional, "Sin Cliente") → `project {…, status: '1', idCompany, idClient, name_client}` (`create_project_widget.dart` L763, L805).
- `ProjectTasks`: alta de tarea `{title, description, id_project, id_company, done, order_index}` con `obtenerMaxOrderIndex` + 1; borrado; reordenar (`reordenarProjectTasks`: reescribe `order_index` de todas las tareas, L1–L63); tras cada cambio `contarTareasProyecto` recalcula `project.task_total` y `task_completed`.
- `ProjectView`: lista presupuestos, albaranes, facturas y gastos asociados por `id_project`.
- `ProjectsDashBoard`: tarjetas por estado usando `getProjectCountByStatus`.

### 3.13 Presupuesto (`Pre`) — `lib/pages/invoices/budget_one/budget_one_widget.dart`
1. Selección de cliente y productos (mismo asistente que factura).
2. Totales (§6.2).
3. Guardar: `getNumberInvoiceAction(company, 'Pre')` → inserta la cabecera en `budget` (`type: 'Pre'`, `number`, importes, `id_project`) y una fila en `budget_details` por línea. *(El detalle exacto de columnas no se ha revisado línea a línea.)*
4. `generateBudgetPDF` → bucket `documents`, ruta `budget/presupuesto_{company}_{type}_{number}_{ts}.pdf`.
5. `ListBudgetView`: botones **Apueba Presupuesto** / **Desapueba Presupuesto** → `budget.approved` = true/false y `approved_at` = ahora (`list_budget_view_widget.dart` L526–L588). El texto del botón contiene la errata "Apueba".

### 3.14 Albarán (`Alb`) — `lib/pages/invoices/delivery_note_one/`
Igual que presupuesto con `type: 'Alb'`, tabla `delivery_note` + `delivery_note_details`. PDF en `albaran/albaran_{company}_{type}_{number}_{ts}.pdf`.

### 3.15 Crear y emitir factura (`Fac`) — flujo principal
Archivo: `lib/pages/invoices/invoice_one/invoice_one_widget.dart` (≈4.150 líneas). Asistente de 2 páginas (`PageView`): **1) cliente**, **2) productos e importes**.

**Paso 1 — Cliente**
- Búsqueda/selección de cliente → `FFAppState().clientGlobal` (snapshot de nombre, dirección, ciudad, CP, provincia, país, teléfono, mail, NIF, id).

**Paso 2 — Productos**
- Botón de añadir: navega a `Products` en modo `list`. Al volver, cada producto se añade a `FFAppState().productListGlobal` con `productPrice` (precio tras descuento de producto), `productCount`, `productTax` (IVA %), `productDiscount`.
- Se recalculan en bucle `totalGlobal` (subtotal) e `ImportTaxGlobal` (IVA) y la tabla `tablaIVAs` por tipo (§6.2).
- Campos editables: Subtotal, Descuento %, Descuento importe, IVA importe, IRPF % (por defecto `company.irpf`), IRPF importe, Total.

**Paso 3 — Facturar** (botón `Facturar`, L~3560–3830). Secuencia real:
1. Validación: `clientGlobal.clientIdFiscal` no vacío (si no → diálogo "Cliente inexistente" y vuelve a página 0).
2. Validación: `totalTextController.text != '0'` (comparación de **texto**, prácticamente no bloquea; ver §10). Si hay productos vacíos → diálogo "Sin productos".
3. `getNumberInvoiceAction(idCompany, 'Fac')` → número correlativo por empresa y tipo (§6.1). Retorna `0` si hay error y **continúa**.
4. `InvoicesTable.insert` (L3587–3650): `company`, `type: 'Fac'`, `number`, `date: now`, snapshot de cliente (`client_name`, `client_adderess`, `client_city`, `client_zip_code`, `client_province`, `client_country`, `client_phone`, `client_mail`, `client_id_fiscal`, `client_id`), `subtotal`, `discount_porc`, `discount_amount`, `tax: 0.0`, `tax_amount`, `total`, `irpf`, `irpf_amount`, `id_project`, `balance = total`.
5. `getLastId('invoices')` → id del registro recién insertado (**máximo global de id, no filtrado por empresa**, L3676).
6. Bucle sobre `productListGlobal`: `InvoicdDetailsTable.insert` por línea (L3690–3745): `company`, `id_invoice`, `type: 'Fac'`, `number`, `date`, `id_product`, `product_description`, `product_price`, `product_count`, `id_client`, `stock: 0`, `tax`, `tax_import`, `id_project`. Pausa de 1 s por línea.
7. `processVerifactuInvoice(idInvoice)` (L3761) → XML VERI*Factu y hash (§7). Devuelve `"ERROR: …"` en vez de lanzar excepción.
8. `SyncInvoiceToExpenseCall(invoice_id)` (L3768) → Edge Function en **otro proyecto Supabase** (`oacsvqsibddortztgfic`) (§5.5).
9. `generateInvoicePDF(...)` (L3779) → PDF con QR, subida a Storage y escritura de `invoices.url` (§7.5).
10. `context.safePop()` → vuelve a la pantalla anterior.

No hay estado de **borrador**: la factura queda emitida en cuanto se pulsa **Facturar**. No hay transacción: si falla un paso, los anteriores quedan escritos (§10).

### 3.16 Facturación periódica (variantes)
**a) `InvoiceMonth`** (`invoice_month_widget.dart` L1345–L1370): el usuario escribe un **concepto** (p. ej. "Mayo 2026"). `getConceptInvoices(company, concepto)` comprueba si ya existe una factura con ese concepto; si no existe → `GenerateInvociesCall(company, ptovta: 6, concept)` → RPC `generate_client_invoices` en la BD (**lógica SQL no disponible**). Muestra la respuesta JSON en un diálogo.

**b) `InvoiceMonthCopy`** (`invoice_month_copy_widget.dart`): proceso **cliente a cliente**, sin RPC:
1. Lee `client_month` (`status = true`) y `client_month_products` (L77, L211).
2. Por cada cliente: `getNumberInvoiceAction(company, 'Fac')` → inserta `invoices {type:'Fac', client_id, …, subtotal:0, total:0}` → `getLastId`.
3. Inserta `invoicd_details` por producto del cliente.
4. Calcula `subtotal` = suma de productos y `tax_amount` = `subtotal × porcenIVAGral / 100` (**un único tipo de IVA para todas las líneas**, por defecto 21 %, `app_state.dart` L350). `total = subtotal + tax_amount`. IRPF no se aplica. **No se llama a VERI*Factu ni se genera PDF.**
5. Bucle principal con `while (counter <= length)` (L1162): **off-by-one** (ver §10).
6. Botón **Prueba** (L1566) ejecuta `GenerateInvociesCall(company, ptovta: 6)` **sin concepto** (≈L1629).
7. Botón **API** (L1683): *(no revisado en detalle)*.

### 3.17 Cobro (`Rec`) — `lib/pages/invoices/receipt_client/receipt_client_widget.dart`
1. Seleccionar cliente, fecha e importe (`textController1`). Si falta fecha → "Sin Fecha"; importe → "Sin importe".
2. `getNumberInvoiceAction(company, 'Rec')` → `invoices.insert({type:'Rec', number, client_id, client_*, subtotal: 0, discount_*: 0, tax: 0, tax_amount: 0, total: importe × -1})` (L1082–L1128). **No se escribe `balance`** (ver §10).
3. `getLastId('invoices')` → genera PDF de recibo `receipt/recibo_{company}_{type}_{number}_{ts}.pdf` con `generateReceiptPDF` (importe en letras con `numberToWords`).
4. Enlace de soporte: `mailto:prosoftspain@gmail.com` (L1159–L1161).

### 3.18 Extracto y saldos
- `StatementClient`: cliente y rango de fechas → `StatementClientView` con `fromDate`, `untilDate`, `idClient`, `balanceInit`, `balanceFinal`.
- `StatementClientView` (`statement_client_view_widget.dart`): saldo inicial = `getClientBalanceBeforeDate` / `getClientBalanceAtDate` (suma de `invoices.balance`). Filas: facturas (`balance = total`) y cobros; **Cobro de Factura** / **Cancelación de Cobro de Factura** (L651–L713).
- `BalanceAllClientView`: lee la vista `balance_all_clients1` (saldo por cliente).

### 3.19 Gastos manuales — `lib/pages/expenses/expenses/expenses_widget.dart`
1. Selección de proveedor (debe tener NIF).
2. Campos: Número, Fecha (`dd/MM/yyyy`), Subtotal, IVA por tipo (`type_iva`, tabla `tablaIVAs` con porcentaje, base e importe), IRPF % (`irpf`), IRPF importe, Total.
3. Validaciones: `findExpenseId(company, numero, provider)` = 0 (no duplicado); `esFechaValida`; número, subtotal y total no vacíos; **`subtotal + IVA + IRPF == total`** (comparación de doubles exacta; L~2640–2650).
4. Inserta `expenses {type:'Com', number, date, provider_* snapshot, provider_id, tax: IVA total, tax_amount: 0.0, irpf, irpf_amount, subtotal, total}` (L2609–2668).
5. Inserta `expenses_tax` por cada tipo de IVA: `{id_expenses, tax: %, tax_amount: importe, base, number, provider_id, type: 'Com'}` (L2690–2720).

### 3.20 Gastos por OCR / IA — `lib/pages/expenses/opciones_lectura_comprobante/`
1. El usuario elige **Cámara** (`captureAndConvertCamera`: foto, redimensionado a 1024 px de ancho, varias fotos apiladas, JPEG q=80, base64) o **Archivo** (`uploadAndConvertImage`: jpg, jpeg, png, pdf → data URI base64).
2. `callGeminiVision(imagen_base64, FFAppState().promptSpending)` → texto (se espera JSON). `promptSpending` = `ai_prompt.prompt_text` donde `prompt_name = 'Gastos'` (cargado en `home_page_widget.dart` L2323–2337 y `home_spending_widget.dart` L262–269).
3. `textoJsonToDatosFactura(texto)`: quita fences ```` ```json ````, decodifica y crea `DatosFacturaStruct` (§8.1). Devuelve struct vacío si falla.
4. `getProviderByIdFiscal(nifCuit)` → si existe, carga el proveedor en `FFAppState().providerGlobal`; si no → `CreateProviderExpenses` con nombre y NIF.
5. Navega a `ConfirmExpenses` con número, NIF, nombre, fecha, subtotal, total y `tablaIVAs`.
6. `ConfirmExpenses` aplica las mismas validaciones y el mismo insert que §3.19 (`expenses` con `tax_amount: 0.0`, L2648–2703) y `getLastId('expenses')`.
7. **No se guarda la imagen del comprobante** en Storage ni se escribe `expenses.url` (ver §10).

### 3.21 Panel de inicio (KPIs)
- `HomePageCopy*` / `HomeCompany`: contadores e importes con funciones de `lib/custom_code/actions/`: `getBudgetTotalCount`, `getBudgetTotalAmount`, `getBudgetApprovedCount`, `getBudgetApprovedAmount`, `getBudgetApprovalRate` (tabla `budget`, filtro `company` y `date` ≥ inicio del periodo; `approved = true` para aprobados), `getInvoicesPendingCount/Total` (facturas con `balance ≠ 0`), `getProjectCountByStatus(company, periodo, status)`.
- Periodos aceptados: `week|semana`, `month|mes`, `quarter|trimestre`, `semester|semestre`, `year|año|ano`. Cualquier otro → `0`.
- **Los KPIs de pendientes ignoran el periodo** (el filtro de fecha está comentado; ver §10).
- `CompanyOutstandingInvoices` (vista `company_outstanding_invoices`) se lee en `HomePage`.

### 3.22 Cierre trimestral de IVA — `calculateQuarterlyVAT`
Calcula IVA repercutido (suma `invoices.tax_amount` del trimestre en curso) menos IVA soportado (suma `expenses.tax_amount`). **No tiene llamadas desde ninguna página** (código muerto). Además, `expenses.tax_amount` es siempre `0.0` en ambos flujos de gasto (§10).

### 3.23 XML de alta del sistema (`ObtenerXMLHacienda`)
Un botón **Obtener XML** llama a `generateAltaSistemaXML('Z1488591J', 'Adrián Alberto Auvieux', 'Alpha3Invoice', '1.0.0', '1')` (`lib/obtener_x_m_l_hacienda/obtener_x_m_l_hacienda_widget.dart` L197–L206) y muestra el XML en un campo de texto. No se envía a la AEAT. Datos fijos (§9).

### 3.24 Otros
- **Test** (`/test`): plantilla vacía.
- **Confirmación de usuarios pendientes**: no existe pantalla (§10).
- **Envío de facturas por email**: no implementado (`generate_and_send_invoices.dart` está comentado; §8.4).

---

## 4. Modelo de datos

### 4.1 Tablas con clase `*Table`/`*Row` (31)

Fuente de columnas: `lib/backend/supabase/database/tables/*.dart`. Tipos inferidos de los getters (`int`, `String`, `double`, `bool`, `DateTime`). `?` = nullable. Las relaciones son **inferidas del uso**; no hay FKs en el repo.

Convención de lectura/escritura: **R** = leída por; **W** = escrita por (heurística de análisis estático; las pantallas son los archivos de `lib/pages/`).

---

**`company`** — empresa emisora (raíz del tenant)
- Columnas: `id` int, `name` String, `address` String, `city` String, `zip_code` String, `province` String, `country` String, `phone` String, `mail` String, `id_fiscal` String, `logo_company` String, `image_invoice` String, `image_budget` String, `image_delivery_note` String, `image_report` String, `color_invoice` String, `footer_invoice` String, `number_employees` int, `type_company` String (`Empresa`/`Profesional`), `type_user` String, `irpf` double, `currency_symbol` String, `delivery_note_valued` bool, `ptovta_period` int, `smtp_host`, `smtp_port` (String), `smtp_user`, `smtp_password` String, `tax_advisor` String, `verifactu_num_instalacion` String, `created_at` DateTime.
- Relaciones: padre de casi todas las tablas por `company`/`id_company`/`idCompany`.
- R: `home_company`, `menu_company`, `update_company`, `setup_company`, `company_tax_advisor`, `compay_config_mail`, `currency_symbol`. W: `create_company`, `update_company`, `setup_company`, `company_setup_image_*`, `compay_config_mail`, `currency_symbol`, `delivery_note_valued`, `company_tax_advisor`.

**`company_users`** — pertenencia usuario ↔ empresa
- Columnas: `id` int, `company` int, `user_mail` String, `id_user_auth` String, `type` String (`creator`), `confirm` bool, `created_at` DateTime.
- R: `home_company` (vía acción), `create_company`. W: `create_company`.
- **Vinculación por email (`user_mail`)** y también por `id_user_auth`.

**`clients`** — clientes
- Columnas: `id` int, `id_company` int, `name`, `address`, `city`, `zip_code`, `province`, `country`, `id_fiscal`, `mail`, `phone`, `bank_count` (IBAN), `type` (`IVA Responsable`/`IVA No Responsable`), `status` String (`active`), `created_at`.
- R: `clients`, `clients_list_month`, `create_project`. W: `create_client`, `update_client`, `clients` (vía `ClientMonth`).

**`client_month`** — cliente en facturación periódica
- Columnas: `id` int, `id_client` int, `id_company` int, `name_client`, `address_client`, `city_client`, `zip_code_client`, `province_client`, `country_client`, `phone_client`, `mail_client`, `id_fiscal_client` String, `status` bool, `period` String (`SEMANAL|MENSUAL|BIMESTRAL|TRIMESTRAL|ANUAL`), `date_perdiod` String (**errata**, ver §4.3), `created_at`.
- R: `client_month` (stream), `invoice_month`, `invoice_month_copy`, `clients`. W: `clients` (alta), `client_month` (estado/borrado), `client_period` (periodicidad).

**`client_month_products`** — productos recurrentes del cliente periódico
- Columnas: `id`, `id_client`, `id_company`, `id_product`, `count` int, `price` double, `description` String, `created_at`.
- R: `client_month`, `invoice_month_copy`, `product_month`. W: `product_month` (alta), `client_month` (borrado).

**`products`** — productos
- Columnas: `id`, `id_company`, `barcode` int, `caption` String (unidad de medida), `category` String, `description` String, `price` double, `discount` double, `iva` double (%), `stkmin` double, `status` bool, `provider` String, `image` String, `created_at`, `modified_at`.
- R: `products`, `invoice_month_copy`, `client_month`, `product_month`, `create_product`, `update_product`. W: `create_product`, `update_product`.

**`categories`** — categorías
- Columnas: `id`, `id_company`, `name` String, `status` String (`active`), `created_at`.
- R: `category`, `create_product`, `update_product`. W: `create_category`, `update_category`.

**`providers`** — proveedores
- Columnas: `id`, `id_company`, `name`, `address`, `city`, `zip_code`, `province`, `country`, `phone`, `mail`, `id_fiscal`, `status` String, `created_at`.
- R: `providers`, `create_client`, `update_client`, `create_company`, `create_product`, `opciones_lectura_comprobante`, `update_company`. W: `create_provider`, `create_provider_expenses`, `update_provider`.

**`type_iva`** — tipos de IVA (catálogo)
- Columnas: `id`, `porcent` double, `created_at`.
- R: `confirm_expenses`, `expenses`, `create_product`, `update_product`.

**`irpf`** — porcentajes de retención (catálogo)
- Columnas: `id`, `porcent` double, `created_at`.
- R: `create_company`, `update_company`, `expenses`, `confirm_expenses`.

**`budget`** — presupuestos (`type` = `Pre`)
- Columnas: `id`, `company` int, `type` String, `number` int, `date`, `concept` String, `client_id` int, `id_project` int, `observation` String, `subtotal`, `discount_porc`, `discount_amount`, `tax` double, `tax_amount`, `irpf` double, `irpf_amount`, `total` double, `approved` bool, `approved_at` DateTime, `created_at`.
- R: `budget_one`, `list_budget_view`, `project_view`, acciones `get_budget_*`. W: `budget_one` (alta), `list_budget_view` (aprobación).

**`budget_details`** — líneas de presupuesto
- Columnas: `id`, `id_budget` int, `company` int, `type` String, `number` int, `date`, `concept`, `id_client`, `id_product`, `id_project`, `product_description`, `product_observation`, `product_price` double, `product_count` int, `stock` int, `tax` double, `tax_import` double, `created_at`.
- R/W: `budget_one`.

**`delivery_note`** — albaranes (`type` = `Alb`)
- Columnas: igual que `budget` pero con `client_id`, sin `approved`.
- R: `project_view`. W: `delivery_note_one`.

**`delivery_note_details`** — líneas de albarán
- Columnas: idéntica a `budget_details` (incluye `id_budget` — **errata/copy-paste**, debería ser `id_delivery_note`).
- R/W: `delivery_note_one`.

**`invoices`** — facturas, cobros, rectificativas (tabla central)
- Columnas de negocio: `id` int, `company` int, `type` String (`Fac`, `Rec`), `number` int, `date` DateTime, `concept` String, `id_project` int, `client_id` int, `balance` double, `payments` double, `original_invoice_id` int, `is_cancellation` bool, `cancellation_reason` String, `created_at`.
- Snapshot de cliente: `client_name`, `client_adderess` (**errata**), `client_city`, `client_zip_code`, `client_province`, `client_country`, `client_phone`, `client_mail`, `client_id_fiscal` (String).
- Importes: `subtotal`, `discount_porc`, `discount_amount`, `tax` (double, siempre 0 desde la app), `tax_amount`, `total`, `irpf`, `irpf_amount`.
- VERI*Factu: `numero_registro` int, `descripcion_operacion`, `previous_hash`, `verifactu_hash`, `verifactu_qr_data`, `verifactu_signature`, `verifactu_status`, `verifactu_csv`, `verifactu_sent_at`, `verifactu_response`, `tipo_factura_verifactu`, `regimen_especial`, `medio_pago`, `operation_date`, `id_sistema_informatico`, `invoice_series`, `descripcion_operacion`. **Escritas por la app:** `numero_registro`, `descripcion_operacion`, `verifactu_hash`, `previous_hash`, `verifactu_xml` (**no existe en la clase Row**). El resto no se escribe nunca.
- Otros: `url` String (PDF público), `download_advisor` String, `downloaded_on` DateTime (no escritos por la app).
- R: `invoice_view_copy`, `project_view`, `receipt_client`, `statement_client_view`, `home_page` (vía acción), acciones de IVA/saldo. W: `invoice_one`, `invoice_one_copy`, `invoice_month_copy`, `receipt_client`; además `processVerifactuInvoice` (update) y `generateInvoicePDF` (`url`).

**`invoicd_details`** (sic — ver §4.3) — líneas de factura
- Columnas: `id`, `id_invoice` int, `company` int, `type` String, `number` int, `date`, `concept`, `id_client`, `id_product`, `id_project`, `product_description` String, `product_price` double, `product_count` int, `stock` int (siempre 0), `tax` double (%), `tax_import` double, `recargo_porc` double, `recargo_amount` double, `created_at`.
- R: `invoice_one`, `invoice_one_copy`, `invoice_month_copy`, `invoice_view_copy`; SQL crudo en `processVerifactuInvoice` y `generateInvoicePDF`. W: `invoice_one`, `invoice_one_copy`, `invoice_month_copy`.

**`expenses`** — gastos (`type` = `Com`)
- Columnas: `id`, `company` int, `type` String, `number` **double** (ver §4.3), `date`, `concept`, `id_project`, `provider_id` int, `provider_name`, `provider_adderess` (**errata**), `provider_city`, `provider_zip_code`, `provider_province`, `provider_country`, `provider_phone`, `provider_mail`, `provider_id_fiscal`, `subtotal`, `discount_porc`, `discount_amount`, `tax` double (**en la app contiene el importe total de IVA**), `tax_amount` double (**siempre 0**), `irpf` double, `irpf_amount` double, `total`, `url` String (**no escrito**), `download_advisor`, `downloaded_on` (**no escritos**), `created_at`.
- R: `expenses`, `find_expense_id` (SQL crudo), `calculate_quarterly_vat` (SQL crudo). W: `expenses`, `confirm_expenses`.

**`expenses_tax`** — desglose de IVA por gasto
- Columnas: `id`, `id_expenses` int, `company`, `type`, `number` int, `date`, `provider_id`, `tax` double (%), `tax_amount` double (importe), `base` double, `created_at`.
- R: `expenses`. W: `expenses`.

**`status_project`** — estados de proyecto (catálogo por empresa)
- Columnas: `id`, `id_company`, `name_status` String, `enabled` bool, `created_at`.
- R: `projects`, `pide_status_project`. W: `pide_status_project` (no detectado en detalle).

**`project`** — proyectos
- Columnas: `id`, `name` String, `description` String, `status` **String** (en la app se guarda `'1'`), `start_date`, `end_date` DateTime, `idClient` int, `idCompany` int, `name_client` String, `task_total` int, `task_completed` int, `created_at`, `updated_at`.
- Nota: nombres en **camelCase** (`idClient`, `idCompany`) a diferencia del resto (`snake_case`).
- R: `projects`, `projects_dash_board*`, `products` (vía lista), `pide_status_project`. W: `create_project`, `update_project`, `contar_tareas_proyecto` (SQL crudo).

**`project_tasks`** — tareas
- Columnas: `id`, `id_company`, `id_project`, `title` String, `description` String, `done` bool, `completed_at` DateTime, `order_index` int, `count` **String** (no se usa de forma clara), `created_at`.
- R: `project_tasks`, `project_view`. W: `project_tasks`, `reordenar_project_tasks`.

**`project_name_column`** — nombres y colores de columnas Kanban por empresa
- Columnas: `id`, `id_company`, `column1…column6` String, `color1…color6` int (ARGB), `created_at`.
- R: `home_company`, `project_name_column`. W: `create_company` (alta), `project_name_column`.

**`numbers`** — contadores de numeración por empresa y tipo
- Columnas: `id`, `company` int, `type` String (`Fac`, `Pre`, `Alb`, `Rec`), `number` int, `ptovta` int (**no usado**), `created_at`.
- Lectura/escritura **sólo** por SQL crudo en `get_number_invoice_action`.

**`number_verifactu`** — contador de registro VERI*Factu por empresa
- Columnas (clase Row): `id`, `company` int, `number` int, `type` String, `created_at`.
- Usado sólo en SQL crudo de `process_verifactu_invoice` que filtra por **`company_id`** (**inconsistente**, §4.3).

**`company_outstanding_invoices`** (vista) — `company` int, `invoice_count` int, `total_balance` double. R: `home_page`.

**`balance_all_clients1`** (vista) — `company` int, `balance` double, `max` String. R: `balance_all_client_view`.

**`balance_all_clients`** (vista) — `balance` double, `max` String. **Sin lectores.**

**`invoice_summary`** (vista) — `client_id` int, `number` int, `date`, `total` double, `total_sum_by_client` double, `type` String. **Sin lectores.**

**`invoices_with_tax_summary`** (vista) — columnas de factura + `invoice_tax`, `invoice_tax_amount`, `total_tax_import`, `invoice_id`, `invoice_created_at`. **Sin lectores.**

**`expenses_with_taxes`** (vista) — columnas de gasto + `tax_*`, `expense_*`. **Sin lectores.**

**`ai_prompt`** — prompts de IA
- Columnas: `id`, `prompt_name` String (`Gastos`), `prompt_text` String, `created_at`.
- R: `home_page`, `home_spending`. El texto del prompt **no está en el repo**.

### 4.2 Tablas referenciadas por SQL crudo (sin clase `*Table`)

| Tabla | Columnas usadas | Dónde | Observación |
|---|---|---|---|
| `customer` | `fiscal_id`, `name`, `id` | `process_verifactu_invoice.dart` L67–L73 | **No existe en el modelo**. Los clientes están en `clients` (`id_fiscal`). |
| `documents` | (bucket de Storage, no tabla) | ver §5.6 | — |
| `numbers` | `id`, `number`, `company`, `type` | `get_number_invoice_action.dart` | OK |
| `number_verifactu` | `number`, `company_id` | `process_verifactu_invoice.dart` L96–L116 | Columna `company_id` **no coincide** con `company`. |
| `invoices` | `id`, `company`, `number`, `created_at`, `tipo_factura_verifactu`, `client_id`, `total`, `tax_amount`, `verifactu_hash`, `date`, `balance` | acciones de cálculo y VERI*Factu | — |
| `company` | `fiscal_id`, `name`, `verifactu_num_instalacion` | `process_verifactu_invoice.dart` L44–L57 | `fiscal_id` **no coincide** con `id_fiscal`. |
| `expenses` | `tax_amount`, `date`, `company`, `number`, `provider_id` | acciones | — |
| `budget` | `total`, `approved`, `company`, `date` | `get_budget_*` | — |
| `project`, `project_tasks` | ver §3.12 | acciones de proyecto | — |
| `company_users` | `company`, `id`, `user_mail` | `company_exist`, `get_user_id_by_mail` | — |
| `clients` | `id`, `id_fiscal` | `get_client_by_id_fiscal` | **Sin filtro de empresa.** |
| `providers` | `id`, `id_fiscal` | `get_provider_by_id_fiscal` | **Sin filtro de empresa.** |
| `client_month` | `id`, `id_client` | `get_client_month_by_id` | — |

### 4.3 Inconsistencias y erratas detectadas

| # | Hallazgo | Dónde | Impacto |
|---|---|---|---|
| 1 | Nombre de tabla **`invoicd_details`** (errata de `invoice_details`). Se usa así en todo el código y en la clase `invoicd_details.dart`. | `database/tables/invoicd_details.dart` L5; usos en pages y `process_verifactu_invoice.dart` L82 | Debe conservarse o renombrarse con migración. Recomendado: renombrar en la BD y en la nueva app. |
| 2 | Columnas **`client_adderess`** y **`provider_adderess`** (errata de `address`). | `invoices.dart`, `expenses.dart` | Idem. |
| 3 | Columna **`date_perdiod`** (errata de `period_date`). | `client_month.dart` | Idem. |
| 4 | Nombre de la empresa en **`company`**: `company` (invoices, budget, numbers, expenses, company_users) vs **`id_company`** (clients, providers, products, categories, client_month*, project_tasks, project_name_column, status_project) vs **`idCompany`** (project). | Todas | Unificar a `company_id`. |
| 5 | **`number_verifactu`**: la clase define `company`; el SQL usa `company_id`. | Row vs `process_verifactu_invoice.dart` L99, L109, L116 | Probable error en runtime. |
| 6 | **`customer`** (VERI*Factu) frente a **`clients`**. | `process_verifactu_invoice.dart` L67 | Probable error en runtime. |
| 7 | **`fiscal_id`** (VERI*Factu) frente a **`id_fiscal`**. | `process_verifactu_invoice.dart` L46, L54, L73 | Probable error en runtime. |
| 8 | **`verifactu_xml`** se escribe pero no está en la clase `invoices`. | `process_verifactu_invoice.dart` L284 | Si la columna no existe, falla el `update` y no se guarda el hash. |
| 9 | Tipos inconsistentes de **`number`**: `invoices.number` int; `expenses.number` double; `expenses_tax.number` int. | `expenses.dart`, `invoices.dart` | Problemas de búsqueda (`findExpenseId` compara texto). |
| 10 | Tipos inconsistentes de **`status`**: `clients`/`categories`/`providers` String (`active`); `client_month`/`products` bool; `project` String (`'1'`) pero la consulta de conteo lo compara como **int**; `status_project.enabled` bool. | `getProjectCountByStatus` | Conteos de proyectos pueden devolver 0. |
| 11 | `project_tasks.count` es String sin uso claro. | `project_tasks.dart` | Campo sospechoso. |
| 12 | `delivery_note_details.id_budget` (copy-paste de `budget_details`). | `delivery_note_details.dart` | Relación incorrecta. |
| 13 | `budget_details` y `delivery_note_details` tienen columnas idénticas. | ambos | Duplicación; valorar tabla única de líneas de documento. |
| 14 | `products.barcode` es int: los códigos con ceros iniciales (EAN) se pierden. | `products.dart` | Usar String. |
| 15 | `invoices.tax` siempre 0.0 mientras `tax_amount` lleva el IVA. | `invoice_one_widget.dart` L3647 | Ambigüedad de campo. |
| 16 | `expenses.tax` lleva el importe de IVA y `expenses.tax_amount` siempre 0. Lo contrario de la semántica de facturas. | `confirm_expenses_widget.dart` L2700–2703; `expenses_widget.dart` L2668 | Causa el IVA soportado = 0 (§10). |
| 17 | Tipo de usuario en `company.type_user` (empresa) frente a `company_users.type` (`creator`). | `home_company_widget.dart` L57–L60; `create_company_widget.dart` L2274 | Modelo de roles confuso. |
| 18 | Prefijos de ruta con errata: `/homaCompany`. Nombres de ruta en mayúsculas y minúsculas mezclados. | `nav.dart` L~110 | Cambiar en la nueva app. |
| 19 | Vistas `*_with_*`, `invoice_summary`, `balance_all_clients` sin lectores. | `database/tables/` | Posibles restos; confirmar en BD. |
| 20 | Columnas de advisor (`download_advisor`, `downloaded_on`) no se escriben en ningún flujo del repo. | `invoices.dart`, `expenses.dart` | Puede escribirlas el asesor o n8n. Confirmar. |

---

## 5. Uso de Supabase

### 5.1 Autenticación
- **Método:** email + contraseña (`signInWithPassword`, `signUp`, `resetPasswordForEmail`, `signOut`, `updateEmail`, `updatePassword`, `delete`). No se encontraron flujos OAuth, OTP ni de teléfono en el código, aunque `pubspec.yaml` declara `sign_in_with_apple`.
- **Flujo OAuth/PKCE:** `AuthFlowType.implicit` (`lib/backend/supabase/supabase.dart` L17–L24).
- **Sesión:** `supabase_flutter` persiste la sesión. `jwtTokenStream` expone el token (`auth_util.dart` L26–L30).
- **Estado de usuario:** `alpha3InvoiceSupabaseUserStream()` → `AppStateNotifier.update` (`main.dart` L60–L67).
- **Verificación de email:** requerida por configuración de Supabase (no controlable desde el repo).

### 5.2 Cliente y claves
- Inicialización: `Supabase.initialize(url, anonKey, headers: {'X-Client-Info': 'flutterflow'})` (`lib/backend/supabase/supabase.dart` L10–L24).
- URL y clave leídas de `assets/environment_values/environment.json` (`apiurl` L2, `apikey` L3).
- Proyecto principal: ref `sikksbjhjfxvxyigaiia`.
- Segundo proyecto (Edge Function): ref `oacsvqsibddortztgfic`.

### 5.3 Consultas PostgREST (cliente `supabase_flutter`)
Las consultas con el cliente de Supabase **envían el JWT del usuario**, por lo que se aplican RLS. Lista por tabla en §4. Principales operaciones: `select`, `insert`, `update`, `delete`, `stream` (sólo `client_month`).

Filtros habituales: `.eq('company', id)`, `.eq('id_company', id)`, `.gte('date', …)`, `.lte('date', …)`, `.neq('balance', 0)`, `.order('id', ascending: false).limit(1)`.

### 5.4 RPC (REST directo, sin JWT de usuario)

| RPC | Parámetros | Llamada | Observaciones |
|---|---|---|---|
| `get_invoice_balance` | `start_date`, `end_date`, `client_param` | `api_calls.dart` L63–L141 (`GetInvoiceBalanceCall`) | **Sin llamadas desde la app.** Devuelve `invoice_date`, `type`, `number`, `total`, `saldo`. |
| `generate_client_invoices` | `company_param`, `ptovta_param`, `concept_param` | `api_calls.dart` L143–L175 (`GenerateInvociesCall`), usado en `invoice_month_widget.dart` L1362 y `invoice_month_copy_widget.dart` L1629 | Genera facturas en el servidor. Lógica no disponible. **Llamada con sólo la clave `anon` (ver §5.8).** |

Ambas llamadas usan `ApiManager` con cabecera `apikey` únicamente (`api_calls.dart` L44–L47, L80–L83, L160–L163). `currentJwtToken` (`auth_util.dart` L20) **nunca se adjunta**.

### 5.5 Edge Functions

| Función | Proyecto | URL | Llamada | Cabeceras | Payload |
|---|---|---|---|---|---|
| `sync-invoice-to-expense` | `oacsvqsibddortztgfic` | `https://oacsvqsibddortztgfic.supabase.co/functions/v1/sync-invoice-to-expense` | `SyncInvoiceToExpenseCall` (`api_calls.dart` L205–L234), desde `invoice_one_widget.dart` L3768 | `Authorization: Bearer eyJh…` (clave anon de ese proyecto, `api_calls.dart` L220), `Content-Type: application/json` | `{"invoice_id": <int>}` |

Propósito inferido: copiar la factura emitida a un registro de gasto en otro sistema (p. ej. del asesor). **Código de la función no disponible.**

### 5.6 Storage

- **Bucket público `documents`** (se usa `getPublicUrl`, no URLs firmadas).

| Ruta (objeto) | Generada en | Contenido |
|---|---|---|
| `invoices/factura_{company}_{type}_{number}_{ISO_ts_sanitizado}.pdf` | `generate_invoice_p_d_f.dart` L109–L110 | PDF factura |
| `invoices/factura_{type}_{number}_{ts}.pdf` | `generate_invoice_p_d_f_copy.dart` L414–L415 | PDF (variante sin uso) |
| `budget/presupuesto_{company}_{type}_{number}_{ts}.pdf` | `generate_budget_p_d_f.dart` L406–L407 | PDF presupuesto |
| `albaran/albaran_{company}_{type}_{number}_{ts}.pdf` | `generate_delivery_note_p_d_f.dart` L368–L369 | PDF albarán |
| `albaran/albaran_{type}_{number}_{ts}.pdf` | `generate_delivery_note_p_d_f2.dart` L406–L407 | PDF albarán (variante sin uso) |
| `receipt/recibo_{company}_{type}_{number}_{ISO_ts}.pdf` | `generate_receipt_p_d_f.dart` L255–L256 | PDF recibo |
| `images/{microsegundos}.{ext}` | `upload_data.dart` L333–L345 (FlutterFlow) | Logos, imágenes de producto, cabeceras |

- Subida de PDFs con `upsert: true`, `cacheControl: '3600'`.
- Imágenes: `uploadBinary` sin `upsert`, `contentType: null`.
- Borrado: `deleteSupabaseFileFromPublicUrl` (`storage.dart`).

### 5.7 Realtime

- **Stream de `client_month`** (`client_month_widget.dart` L120–L126): `SupaFlow.client.from('client_month').stream(primaryKey: ['id']).eqOrNull('id_company', …).order('name_client')`.
- **Canales** `conectar(table, action)` (`lib/custom_code/actions/conectar.dart` L17–L35): suscripción `postgres_changes` `*` a `public.<table>`, siempre con el **nombre de canal fijo `my_channel`**. Se usa en: `clients`, `clients_list_month`, `category`, `products`, `create_product`, `update_product`, `providers` (8 llamadas de `conectar`).
- **`desconectar(table)`** (`desconectar.dart` L17–L23): desuscribe el canal `public:<table>`, que **no coincide** con `my_channel` (ver §10).

### 5.8 RLS: supuestos y riesgos

**Supuestos implícitos en el código** (no verificables en el repo):
1. Las tablas tienen RLS activo que limita filas a las empresas del usuario, por `company_users.user_mail = auth.email()` o `id_user_auth = auth.uid()`.
2. Las vistas (`company_outstanding_invoices`, `balance_all_clients1`, etc.) respetan RLS (las vistas de Postgres ejecutan con permisos del dueño salvo `security_invoker`).
3. Las RPC `generate_client_invoices` y `get_invoice_balance` validan la empresa del usuario. **Hoy se llaman con la clave `anon`, sin JWT**: si no validan internamente, cualquier persona con la clave pública puede generar facturas para cualquier `company_param`.
4. La Edge Function valida que `invoice_id` pertenezca al usuario que la llama. **Hoy se llama con la clave anon.**

**Riesgos derivados**:
- Filtrado por `company` en el cliente (`.eq('company', …)`) no sustituye a RLS.
- Lookups **globales** por NIF (`getClientByIdFiscal`, `getProviderByIdFiscal`, `getCompanyByIdFiscal`) pueden exponer existencia y datos de otras empresas si RLS es permisivo para `select`.
- `companyExist` devuelve la **primera** empresa del usuario y no comprueba `confirm`.

---

## 6. Lógica de negocio

### 6.1 Numeración y series

**Series (tipos de documento)** — literales en el código:

| Código | Documento | Dónde se asigna |
|---|---|---|
| `Fac` | Factura | `invoice_one_widget.dart` L3583; `invoice_one_copy_widget.dart` L3607; `invoice_month_copy_widget.dart` L1190 |
| `Pre` | Presupuesto | `budget_one_widget.dart` L3573 |
| `Alb` | Albarán | `delivery_note_one_widget.dart` L3341 |
| `Rec` | Cobro / recibo | `receipt_client_widget.dart` L1084 |
| `Com` | Gasto de proveedor | `expenses_widget.dart` L2613; `confirm_expenses_widget.dart` L2652 (no usa numeración propia: el número lo da el proveedor) |

**Algoritmo** — `lib/custom_code/actions/get_number_invoice_action.dart` (L15–L63):
```
SELECT id, number FROM numbers WHERE company = ? AND type = ?
si no existe fila  → INSERT numbers(company, type, number=1) → devuelve 1
si existe          → nuevo = number + 1 → UPDATE numbers SET number = nuevo WHERE id = ? → devuelve nuevo
ante cualquier excepción → devuelve 0  (la factura se guarda con número 0)
```
- **No es atómica** (lectura y escritura separadas, sin transacción ni `UPDATE … RETURNING`). Dos emisiones simultáneas pueden obtener el mismo número.
- **No existe serie anual ni prefijo**: el número es un entero por (empresa, tipo). `invoices.invoice_series` existe pero no se escribe.
- **`numbers.ptovta`** no se usa en este flujo.
- La numeración se reinicia **nunca**: no hay reset anual.
- **`getLastId(table)`** (`get_last_id.dart` L1–L35) devuelve `max(id)` **global**, no por empresa. Se usa para obtener el id de la cabecera tras insertarla.

**Número de punto de venta (`ptovta`)**: la RPC de facturación periódica recibe `ptovta: 6` fijo en dos pantallas (`invoice_month_widget.dart` L1366; `invoice_month_copy_widget.dart` L1633). `company.ptovta_period` (configurable) **no se usa** en esa llamada.

### 6.2 Totales e impuestos (factura, presupuesto y albarán)

Recalculados en `invoice_one_widget.dart` L1270–L1345, L1900–L1960, L2000–L2095 y L2750–L2775.

**Línea**
- `precio_unitario = productPriceOriginal − productPriceOriginal × descuento_producto% / 100` (`invoice_one_widget.dart` L1501).
- `base_línea = precio_unitario × cantidad`
- `iva_línea = base_línea × tipo_iva% / 100` (`tipo_iva` = `products.iva`, elegido de `type_iva`).
- `tax_import` guardado en el detalle = `(precio_unitario / 100) × tipo_iva` (**no multiplica por cantidad**, §10).

**Cabecera**
- `subtotal = Σ base_línea` → `FFAppState().totalGlobal`
- `tax_amount = Σ iva_línea` → `FFAppState().ImportTaxGlobal`
- `tablaIVAs` agrupa por tipo de IVA: `{porcen, base: Σ base, import: Σ iva}` (`agregar_a_lista_i_v_as.dart` L1–L40). Se usa en el PDF (desglose).
- `discount_amount = −(subtotal × discount_porc / 100)`
- `irpf_amount = −(subtotal × irpf% / 100)`
- `total = subtotal + discount_amount + tax_amount + irpf_amount`

Ejemplo (IVA 21 %, sin descuento, IRPF 15 %):
```
Línea: 2 × 100,00 €, IVA 21 %  → base 200,00  iva 42,00
subtotal      = 200,00
tax_amount    =  42,00
irpf_amount   = −30,00   (200 × 15 %)
total         = 200 + 42 − 30 = 212,00
```

**Observaciones**
- El **descuento de cabecera no reduce la base de IVA**: el IVA se calcula sobre el importe bruto de líneas (**revisar con asesoría**, §10).
- Todos los importes se redondean con `toStringAsFixed(2)` sólo al mostrarse; los cálculos son en `double`.
- Los valores del IVA por defecto son `porcenIVAGral = 21.0` (`app_state.dart` L350), usado **sólo** en la facturación periódica cliente a cliente.

### 6.3 IRPF (retención)
- Sólo aplica si `company.type_company == 'Profesional'` (`create_company_widget.dart` L2178; `update_company_widget.dart` L2279). Si es `Empresa`, el IRPF se fuerza a `0`.
- Porcentaje elegido de la tabla `irpf` (ordenada por `porcent`) al crear la empresa; el valor se copia a `invoices.irpf` al facturar.
- La retención se resta del total (`irpf_amount` negativo).
- En gastos (`expenses`) el IRPF se resta de la suma de control: `subtotal + IVA + IRPF == total`.

### 6.4 Descuentos
- **Por línea**: `products.discount` (%) aplicado al precio unitario al añadir el producto (§6.2).
- **Sobre el total**: `Desc. %` de cabecera → `discount_porc`, `discount_amount` (§6.2).

### 6.5 Recargo de equivalencia
- Campos en `invoicd_details`: `recargo_porc`, `recargo_amount`.
- **No se rellenan en el flujo de creación de factura** (no hay referencias en `invoice_one`).
- Sólo se usan en el desglose VERI*Factu (§7.4) y el PDF lo menciona en la fórmula de recargo.

### 6.6 Facturación recurrente
Ver §3.16. Resumen:
- **Modelo:** `client_month` (cliente activo, periodicidad) + `client_month_products` (productos y cantidades).
- **Disparador:** manual (botón **Facturar**) por "concepto" (texto libre que actúa como clave de idempotencia por empresa).
- **Idempotencia:** `getConceptInvoices` evita repetir el mismo concepto (sólo en la variante RPC).
- **Periodicidad** (`SEMANAL|MENSUAL|BIMESTRAL|TRIMESTRAL|ANUAL`): se guarda pero **no interviene** en la generación cliente a cliente. Se usa sólo en la RPC (lógica no disponible).
- **Sin automatismo:** no hay cron ni Edge Function de programación en el repo. `pg_cron` no aparece.

### 6.7 Validaciones de negocio (resumen)

| Entidad | Regla | Dónde |
|---|---|---|
| NIF / CIF | Algoritmo de control (ver §10 por errores) | `validar_n_i_f.dart` |
| Empresa | NIF válido; logo obligatorio al crear; IRPF 0 si `Empresa`; no duplicar NIF (ofrece unirse) | `create_company_widget.dart` L2056–L2310 |
| Cliente | Requeridos: nombre, dirección, ciudad, provincia, país, CP ≥ 4, teléfono ≥ 9, mail ≥ 6; NIF válido si país España; no duplicar NIF (global) | `create_client_model.dart` L30–L160; `create_client_widget.dart` L1843–L1891 |
| Proveedor | NIF válido; no duplicar NIF (global) | `create_provider_*` |
| Factura | Cliente con NIF; ≥1 producto; (total ≠ '0' textual) | `invoice_one_widget.dart` L3560–L3830 |
| Gasto | Proveedor con NIF; fecha `dd/MM/yyyy` válida; número, subtotal y total no vacíos; `subtotal + IVA + IRPF == total`; no duplicar (`número + proveedor + empresa`) | `confirm_expenses_widget.dart` L2570–L2660 |
| Fecha de gasto | `esFechaValida` (día/mes/año reales) | `es_fecha_valida.dart` |
| Login | Email requerido para recuperar; contraseñas iguales al registrar | `login_widget.dart` L463; `create_user_widget.dart` L460 |

### 6.8 Estados

| Entidad | Estados | Dónde |
|---|---|---|
| Presupuesto | `approved` true/false + `approved_at` | `list_budget_view` |
| Factura | Sólo "emitida" (no hay borrador ni anulada en la app). `is_cancellation`, `original_invoice_id`, `cancellation_reason` **no se usan**. | — |
| Cliente periódico | `status` true (activo) / false (pausado) | `client_month_widget.dart` L943–L981 |
| Cliente / proveedor / categoría | `status` String `active` (no se cambia en la UI) | — |
| Producto | `status` bool (switch) | `create_product` L1512 |
| Proyecto | `status` String: `'1'` al crear; columnas configurables (`Iniciado`, `Aprobado`, `En Ejecución`, `Facturado`, `Finalizado`, `Cancelado`) | `create_project_widget.dart` L763; `home_company_widget.dart` L~180–L190 |
| Tarea | `done` bool, `completed_at` | `project_tasks` |
| Empresa del usuario | `confirm` true/false en `company_users` (**no se aplica**) | §10 |

---

## 7. VERI*Factu — `processVerifactuInvoice`

Archivo: `lib/custom_code/actions/process_verifactu_invoice.dart` (359 líneas). Firma: `Future<String> processVerifactuInvoice(int invoiceId)`.

### 7.1 Punto de llamada
- Sólo desde `invoice_one_widget.dart` L3761, **después** de insertar la cabecera y las líneas de la factura, y **antes** de generar el PDF.
- `invoice_one_copy` y `invoice_month_copy` **no** la llaman. Las facturas de periódicas quedan sin VERI*Factu.
- El valor devuelto se guarda en `_model.outVerifactuXML` y **no se muestra ni se envía** a ningún sitio.

### 7.2 Pasos del código (en orden)
1. Lee la factura: `invoices` `id, company, number, created_at, tipo_factura_verifactu, client_id, total, tax_amount` (L21–L26).
2. Lee la empresa: `company` `fiscal_id, name, verifactu_num_instalacion` (L44–L48).
3. Si hay `client_id > 0`, lee `customer` `fiscal_id, name` (L66–L70).
4. Lee las líneas: `invoicd_details` `tax, product_price, product_count, recargo_porc, recargo_amount, product_description` por `id_invoice` (L81–L85). Si no hay líneas → error.
5. **Número de registro**: lee `number_verifactu` por `company_id`; si existe → `número + 1` y `update`; si no → `insert` con 1 (L96–L117). **Se incrementa aquí, antes de validar el resto.**
6. `descripcion_operacion` = descripciones de las líneas unidas con `", "`; si vacío → `Servicios profesionales` (L122–L132).
7. **Hash anterior**: `invoices.verifactu_hash` de la última factura de la empresa con `id < invoiceId` (`order by id desc limit 1`) (L139–L150).
8. **Huella** (ver §7.3).
9. Desglose XML (`_generateDetallesDesglose`, L186, L299–L358).
10. Construcción del XML (L200–L274).
11. `update invoices` con `numero_registro`, `descripcion_operacion`, `verifactu_hash` (= huella), `previous_hash` (= hash anterior) y `verifactu_xml` (L279–L285).
12. Devuelve el XML. Cualquier excepción → devuelve `"ERROR: " + e` (L291–L293) **sin revertir** los pasos previos.

### 7.3 Huella SHA-256 — orden exacto de campos

Código (L167–L181):
```dart
String textoHash = '';
textoHash += nifEmisor;                       // IDEmisorFactura
textoHash += numeroSerie;                     // NumSerieFactura
textoHash += fechaExpedicionFormateada;       // FechaExpedicionFactura   (dd-MM-yyyy)
textoHash += tipoFactura;                     // TipoFactura
textoHash += cuotaTotal.toStringAsFixed(2);   // CuotaTotal
textoHash += importeTotal.toStringAsFixed(2); // ImporteTotal
textoHash += hashAnterior;                    // Huella (anterior)
textoHash += fechaHoraHusoGenRegistro;        // FechaHoraHusoGenRegistro (dd-MM-yyyy'T'HH:mm:ssXXX)
var bytes = utf8.encode(textoHash);
var digest = sha256.convert(bytes);
String huella = digest.toString().toUpperCase();
```

**Orden:** `IDEmisorFactura` → `NumSerieFactura` → `FechaExpedicionFactura` → `TipoFactura` → `CuotaTotal` → `ImporteTotal` → `Huella anterior` → `FechaHoraHusoGenRegistro`.

**Cadena final (sin separadores ni nombres de campo):**
```
<NIF_emisor><numero_factura><dd-MM-yyyy><F1><0.00><0.00><HUELLA_ANTERIOR><dd-MM-yyyyTHH:mm:ss+HH:MM>
```
Ejemplo con valores ficticios: `B12345678` + `7` + `29-11-2026` + `F1` + `42.00` + `242.00` + `` (vacío en la primera) + `29-11-2026T10:15:03+01:00`.

**Huella anterior** = `verifactu_hash` del registro previo; si no hay, cadena vacía.

**Diferencias con la especificación de la AEAT** (verificar contra la versión vigente; no se ha consultado la web en esta sesión):
- La especificación define la huella sobre la forma `NombreCampo=valor&…` (p. ej. `IDEmisorFactura=…&NumSerieFactura=…&…&Huella=…&FechaHoraHusoGenRegistro=…`). **El código omite nombres y separadores.**
- `FechaHoraHusoGenRegistro` debe ir en formato ISO 8601 / `xsd:dateTime` (`YYYY-MM-DDThh:mm:ss+hh:mm`). **El código usa `dd-MM-yyyy`.**
- `DateTime.now()` se usa para la marca de tiempo; la hora de generación no se persiste por separado.

### 7.4 XML generado

Envoltura SOAP (`soap:Envelope` / `soap:Body`) con `q1:SuministrarFacturacion` y espacio de nombres `…/tikeV1.0/cont/ws/SuministroInformacion.xsd`. Estructura (orden del código):

```xml
<?xml version="1.0" encoding="UTF-8"?>
<soap:Envelope …>
  <soap:Body>
    <q1:SuministrarFacturacion>
      <SuministroLRFacturasAlta>
        <Cabecera>
          <ObligadoEmision>
            <NIF>{nifEmisor}</NIF>
            <NombreRazon>{nombreEmisor}</NombreRazon>
          </ObligadoEmision>
          <Remision>
            <FechaHoraHusoGenRegistro>{fechaHoraHusoGenRegistro}</FechaHoraHusoGenRegistro>
            <SistemaInformatico>
              <NombreRazon>{nombreDesarrollador}</NombreRazon>
              <NIF>{nifDesarrollador}</NIF>
              <NombreSistemaInformatico>{nombreSistema}</NombreSistemaInformatico>
              <IdSistemaInformatico>{idSistema}</IdSistemaInformatico>
              <Version>{versionSistema}</Version>
              <NumeroInstalacion>{numeroInstalacion}</NumeroInstalacion>
            </SistemaInformatico>
          </Remision>
        </Cabecera>
        <RegistroFactura>
          <IDVersion>1.0</IDVersion>
          <IDFactura>
            <IDEmisorFactura>{nifEmisor}</IDEmisorFactura>
            <NumSerieFactura>{numeroSerie}</NumSerieFactura>
            <FechaExpedicionFactura>{dd-MM-yyyy}</FechaExpedicionFactura>
          </IDFactura>
          <NombreRazonEmisor>{nombreEmisor}</NombreRazonEmisor>
          [<Destinatarios><IDDestinatario><NIF/><NombreRazon/></IDDestinatario></Destinatarios>]  ← sólo si hay NIF del cliente
          <Desglose>
            [<DetalleDesglose> por tipo de IVA:
               <Impuesto>01</Impuesto>                    ← fijo
               <ClaveRegimen>01</ClaveRegimen>            ← fijo
               <CalificacionOperacion>S1</CalificacionOperacion>  ← fijo
               <TipoImpositivo>…</TipoImpositivo>
               <BaseImponibleOimporteNoSujeto>…</BaseImponibleOimporteNoSujeto>
               <CuotaRepercutida>…</CuotaRepercutida>
               [<TipoRecargoEquivalencia/><CuotaRecargoEquivalencia/>]  ← sólo si hay recargo
             </DetalleDesglose>]
          </Desglose>
          <CuotaTotal>{cuotaTotal:0.00}</CuotaTotal>
          <ImporteTotal>{importeTotal:0.00}</ImporteTotal>
          [<Encadenamiento><RegistroAnterior><Huella>{hashAnterior}</Huella></RegistroAnterior></Encadenamiento>]  ← sólo si hay anterior
          <TipoFactura>{F1}</TipoFactura>
          <DescripcionOperacion>{descripcion}</DescripcionOperacion>
          <Huella>{huella}</Huella>
          <FechaHoraHusoGenRegistro>{…}</FechaHoraHusoGenRegistro>
          <NumRegistroAcuerdoFacturacion>{numeroRegistro}</NumRegistroAcuerdoFacturacion>
        </RegistroFactura>
      </SuministroLRFacturasAlta>
    </q1:SuministrarFacturacion>
  </soap:Body>
</soap:Envelope>
```

**Notas del XML**
- **Sin escape XML**: nombres con `&`, `<` o comillas rompen el documento (§10).
- Desglose **sólo** `S1` (sujeta y no exenta). No hay casos de exención, inversión del sujeto, ni IVA 0 con otra calificación.
- Agrupación por `tipo_impositivo` (`Map<double, …>`); `recargoPorc` se toma de la **primera** línea de cada grupo.
- `NumRegistroAcuerdoFacturacion` se usa como **contador de registro**; su significado en la especificación es otro (revisar).
- Alta del sistema (`generate_alta_sistema_x_m_l.dart`) usa otro espacio de nombres (`…/tike/cont/…` sin `V1.0`): **inconsistente** con el de facturación.
- **No se envía** el XML a la AEAT: no hay llamada HTTP a `www2.agenciatributaria.gob.es` en el código. Los campos `verifactu_csv`, `verifactu_status`, `verifactu_sent_at`, `verifactu_response`, `verifactu_signature` nunca se escriben.

### 7.5 QR

- **No es un QR VERI*Factu.** El QR se genera en `generate_invoice_p_d_f.dart` L273–L275 con `Barcode.qrCode()` y `data: publicUrl`.
- `publicUrl` = URL pública del PDF en Storage: `https://sikksbjhjfxvxyigaiia.supabase.co/storage/v1/object/public/documents/invoices/factura_{company}_{type}_{number}_{ts}.pdf`.
- Un QR VERI*Factu debe apuntar a la URL de verificación de la AEAT con parámetros de NIF, número de serie, fecha, importe (la especificación fija el formato; verificar la versión vigente). **Pendiente de implementar.**
- Columna `verifactu_qr_data` existe pero no se escribe.

### 7.6 Qué se guarda y dónde

| Dato | Tabla.columna | Escrito por |
|---|---|---|
| Número de registro (`numero_registro`) | `invoices.numero_registro` | `processVerifactuInvoice` L280 |
| Contador de registros de la empresa | `number_verifactu.number` (filtrado por `company_id`, §4.3) | L109 / L116 |
| Descripción de la operación | `invoices.descripcion_operacion` | L281 |
| Huella (hash) | `invoices.verifactu_hash` | L282 |
| Huella anterior | `invoices.previous_hash` | L283 |
| XML completo | `invoices.verifactu_xml` (no está en la clase Row) | L284 |
| URL del PDF (contiene el QR) | `invoices.url` | `generate_invoice_p_d_f.dart` L426 |
| Marca de generación del registro (`FechaHoraHusoGenRegistro`) | **Sólo dentro del XML y de la huella**; no se guarda como columna | — |
| Respuesta de la AEAT, CSV, estado, firma, fecha de envío | `verifactu_response`, `verifactu_csv`, `verifactu_status`, `verifactu_signature`, `verifactu_sent_at` | **Nadie** |

### 7.7 Errores probables (leídos del código, no ejecutados)

1. **Línea 33:** `final String numeroSerie = invoiceResponse['number'] ?? '';` asigna un **`int`** a un `String`. En tiempo de ejecución produce `TypeError`; la función devuelve `"ERROR: …"` y **no escribe nada** en `invoices`. *Alta probabilidad de fallo en todas las facturas.*
2. **Línea 54 y 73:** `fiscal_id` no existe en `company` ni en `customer` (las columnas son `id_fiscal` y la tabla `clients`).
3. **Línea 67:** la tabla `customer` no existe en el modelo.
4. **Línea 99, 109, 116:** `number_verifactu.company_id` no coincide con `company`.
5. **Línea 284:** `verifactu_xml` puede no existir como columna; si falla el `update`, no se guarda hash ni número.
6. **Orden no transaccional:** el contador (`number_verifactu`) se incrementa en el paso 5; si falla después, el número de registro se "quema" y queda un hueco.
7. **Cadena rota:** el "anterior" es la última fila por `id` de la empresa, **incluidos cobros (`Rec`) y presupuestos**, que no tienen hash (`verifactu_hash` = null). En ese caso `hashAnterior = ''` y el encadenamiento se omite.
8. **Concurrencia:** dos facturas simultáneas pueden leer el mismo "anterior" y el mismo número de registro.
9. **Fecha:** `FechaExpedicionFactura` se toma de `created_at`, no de `date` (fecha de la factura).
10. **Huella no reproducible:** la marca `DateTime.now()` no se persiste, por lo que nadie puede recalcular la huella con los datos almacenados.

### 7.8 Alta del sistema informático
`generateAltaSistemaXML(nifDesarrollador, nombreDesarrollador, nombreSistema, versionSistema, numeroInstalacion)` (`generate_alta_sistema_x_m_l.dart` L1–L60) genera `sis:SuministroInformacion` con `TipoComunicacion A0`, `TipoUsoPosible R`, `TipoSistema T`, `IndicadorMultiplesOT S`, y `FechaHoraEnvio` = `DateTime.toIso8601String()`. Se invoca desde la pantalla de depuración `ObtenerXMLHacienda` con datos fijos (§9). **No se envía a la AEAT.**

---

## 8. Integraciones externas

### 8.1 Google Gemini (visión, lectura de comprobantes) — **activa**
- **Uso:** extracción de datos de facturas de proveedor (fecha, número, NIF, proveedor, neto, IVA por tipo, IRPF, total, cliente, concepto) a partir de foto o PDF.
- **Función:** `callGeminiVision(base64Image, prompt)` — `lib/custom_code/actions/call_gemini_vision.dart` L16–L79.
- **Endpoint:** `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-05-20:generateContent?key=AIza…` (`call_gemini_vision.dart` L25–L26).
- **Clave:** `AIza…` (**expuesta en el cliente**, `call_gemini_vision.dart` L25). El comentario del código dice "Deja la API Key como un string vacío. FlutterFlow la inyectará" — no es cierto en el código actual.
- **Entrada:** `data:<mime>;base64,<datos>` separado por `,`. Se envía `inlineData` con `mimeType` y `data`.
- **Salida:** `candidates[0].content.parts[0].text` (se espera JSON). Errores devueltos como texto `Error: <código>, <cuerpo>`.
- **Prompt:** `FFAppState().promptSpending`, que viene de `ai_prompt.prompt_text` con `prompt_name = 'Gastos'` (no está en el repo).
- **Parseo:** `textoJsonToDatosFactura` (`texto_json_to_datos_factura.dart` L1–L49) → `DatosFacturaStruct.fromMap` (`datos_factura_struct.dart` L160–L180). Claves esperadas: `fecha`, `nroFactura`, `nifCuit`, `nombreDelProveedor`, `total`, `neto`, `iva[]` (`porcen`, `import`, `base`), `cuotaDeducible`, `tipoDeRecargo`, `importeRecargo`, `irpf`, `importeIrpf`, `nombreDelCliente`, `nifCuitCliente`, `concepto`.
- **Modelo:** `gemini-2.5-flash-preview-05-20` (versión *preview* — riesgo de deprecación).

### 8.2 Google Gemini (cliente Dart `google_generative_ai`) — **no usada**
`lib/backend/gemini/gemini.dart`: `geminiGenerateText`, `geminiCountTokens`, `geminiTextFromImage`. Ninguna se llama desde la app.
- Clave `AIza…` en `gemini.dart` L8 (`_kGeminiApiKey`).
- Modelos: `gemini-1.5-pro` (L15, L35) y `gemini-1.5-flash` (L72).
- **Dos claves de Gemini distintas en el repo** (ver §9). Rotar ambas.

### 8.3 OCR.space — **no usada**
`OCRSpaceCall` (`api_calls.dart` L177–L203): `POST https://api.ocr.space/parse/image`, `language: "spa"`, `OCREngine: "2"`, `isTable: false`, `detectOrientation: true`, `apikey: K839…` (L187). **Ningún callsite.**

### 8.4 Email
- **SMTP por empresa:** columnas `company.smtp_host`, `smtp_port`, `smtp_user`, `smtp_password` (texto plano). Se cargan en `FFAppState` y se guardan en `SharedPreferences` con claves `ff_smtp*` (`app_state.dart` L157–L171, L574–L599).
- **Envío:** `generateAndSendInvoices` (`generate_and_send_invoices.dart`) está **completamente comentado** (`/* … */`) y no se llama. El paquete `flutter_email_sender` aparece sólo en ese código comentado.
- **Enlace de soporte:** `mailto:prosoftspain@gmail.com` (`receipt_client_widget.dart` L1159–L1161).
- **Conclusión:** en el repo **no hay envío de correo**. El workflow n8n (según la documentación de traspaso) envía facturas por Gmail; el código de ese workflow no está en el repo.

### 8.5 n8n (webhooks / automatizaciones)
- **No hay URLs de webhook ni llamadas a n8n en el código** (búsqueda de `n8n` y `webhook` en todo el proyecto: sin resultados).
- El documento de traspaso (`docs/Alpha3Invoice_Traspaso_Sesion.pdf`, §7) menciona un "Workflow n8n para generación automatizada de facturas, PDF, envío por Gmail y actualización de periodos de facturación recurrentes". Ese flujo probablemente actúa sobre las mismas tablas (`invoices`, `client_month`, `documents`). **Documentar el workflow antes de la reescritura.**

### 8.6 Edge Function `sync-invoice-to-expense` (otro proyecto)
Ver §5.5.

### 8.7 Otros recursos externos
- Fondo de cabecera de la app: `https://storage.googleapis.com/flutterflow-io-6f20.appspot.com/projects/alpha3-invoice-2nfoh3/assets/wy3yjuscq6ko/appBar_small.jpg` (`home_company_widget.dart` L192). **Recurso de FlutterFlow**, no controlado por el proyecto.
- Librerías de fuentes y tipografía de `google_fonts`.
- Enlaces `launchUrl` para `mailto`.

---

## 9. Valores hardcodeados

### 9.1 Credenciales, claves y tokens (enmascarados)

| Valor | Archivo y línea | Tipo |
|---|---|---|
| Supabase URL proyecto principal `https://sikksbjhjfxvxyigaiia.supabase.co` | `assets/environment_values/environment.json` L2; `lib/backend/api_requests/api_calls.dart` L18, L78, L158 | Config |
| Supabase **anon key** (JWT) `eyJh…` | `assets/environment_values/environment.json` L3; `api_calls.dart` L21, L46, L82, L162 | Clave pública (anon) — duplicada en 5 lugares |
| Supabase **anon key** del proyecto `oacsvqsibddortztgfic` (Bearer) `eyJh…` | `api_calls.dart` L220 | Clave pública (anon) |
| Supabase URL proyecto 2 `https://oacsvqsibddortztgfic.supabase.co` | `api_calls.dart` L216 | Config |
| Gemini API key `AIza…` (variante A) | `lib/backend/gemini/gemini.dart` L8 | **Secreto** |
| Gemini API key `AIza…` (variante B) | `lib/custom_code/actions/call_gemini_vision.dart` L25 | **Secreto** (en uso) |
| OCR.space API key `K839…` | `lib/backend/api_requests/api_calls.dart` L187 | **Secreto** (no usada) |
| Contraseña SMTP | No hay literal. Se lee de `company.smtp_password` (texto plano en BD y `SharedPreferences`). | **Secreto** dinámico |

### 9.2 Identidad fiscal y de desarrollador (datos fijos)

| Valor | Archivo y línea | Uso |
|---|---|---|
| NIF desarrollador `Z1488591J` | `lib/custom_code/actions/process_verifactu_invoice.dart` L194 | `SistemaInformatico/NIF` en XML de factura |
| Nombre desarrollador `Adrián Alberto Auvieux` | `process_verifactu_invoice.dart` L195 | `SistemaInformatico/NombreRazon` |
| NIF / nombre / versión / instalación en alta | `lib/obtener_x_m_l_hacienda/obtener_x_m_l_hacienda_widget.dart` L198–L204 (`'Z1488591J'`, `'Adrián Alberto Auvieux'`, `'Alpha3Invoice'`, `'1.0.0'`, `'1'`) | XML de alta |
| Identificador de sistema `A3` | `process_verifactu_invoice.dart` L191 | `IdSistemaInformatico` |
| Nombre de sistema `Alpha3Invoice` | `process_verifactu_invoice.dart` L192 | `NombreSistemaInformatico` |
| Versión `1.0.0` | `process_verifactu_invoice.dart` L193 | `Version` |
| Número de instalación `'1'` (en alta) | `obtener_x_m_l_hacienda_widget.dart` L203 | `NumeroInstalacion` |
| Email de soporte `prosoftspain@gmail.com` | `lib/pages/invoices/receipt_client/receipt_client_widget.dart` L1161 | `mailto:` |

### 9.3 Valores de negocio fijos

| Valor | Archivo y línea | Efecto |
|---|---|---|
| Punto de venta `ptovta: 6` | `lib/pages/invoices/invoice_month/invoice_month_widget.dart` L1366; `invoice_month_copy_widget.dart` L1633 | Facturación periódica |
| Tipo de factura VERI*Factu `'F1'` (por defecto) | `process_verifactu_invoice.dart` L36 | Todas las facturas |
| `Impuesto 01`, `ClaveRegimen 01`, `CalificacionOperacion S1` | `process_verifactu_invoice.dart` L339–L341 | Desglose |
| Descripción por defecto `Servicios profesionales` | `process_verifactu_invoice.dart` L131 | `DescripcionOperacion` |
| Tipo de documento `Fac`, `Pre`, `Alb`, `Rec`, `Com` | ver §6.1 | Numeración |
| IVA por defecto `21.0` | `lib/app_state.dart` L350 | Facturación periódica |
| Colores por defecto de columnas (ARGB int) `4281979584`, `4291456069`, `3642867766`, `4283188438`, `4292662073`, `4293347410` | `lib/pages/home/home_company/home_company_widget.dart` (bloque `outColor*a`) | Kanban |
| Nombres por defecto de columnas `Iniciado`, `Aprobado`, `En Ejecución`, `Facturado`, `Finalizado`, `Cancelado` | `home_company_widget.dart` (bloque `column*Text`) | Kanban |
| Periodicidad por defecto `MENSUAL` | `lib/pages/clients/clients/clients_widget.dart` (alta de `client_month`) | Cliente periódico |
| Estado de proyecto `'1'` | `lib/pages/projects/create_project/create_project_widget.dart` L763, L805 | Proyecto |
| Tipo de movimiento de gasto `Com` | `expenses_widget.dart` L2613, L2694; `confirm_expenses_widget.dart` L2652 | Gasto |
| Stock de línea `0` | `invoice_one_widget.dart` L3729; `budget_one`; `delivery_note_one`; `invoice_one_copy` | Líneas |
| Tipo de empresa `Empresa` / `Profesional` | `create_company_widget.dart` L1771–L1775, L2178; `update_company_widget.dart` L2041–L2042, L2279 | IRPF |
| Tipos de usuario permitidos `user`, `both`, `null`, `''` | `home_company_widget.dart` L57–L60 | Acceso |
| Tipos de cliente `IVA Responsable` / `IVA No Responsable` | `create_client_widget.dart` ~L1752 | Clientes |
| Países con validación de NIF `España`, `ESPAÑA` | `create_client_widget.dart` ~L1843 | Validación |
| Ruta de cabecera de app (URL externa) | `home_company_widget.dart` L192 | Fondo |
| Ancho de imagen en captura `1024` px, calidad JPEG `80` | `capture_and_convert_camera.dart` L40, L92 | OCR |
| Tipos de archivo admitidos `jpg, jpeg, png, pdf` | `upload_and_convert_image.dart` | OCR |
| Idioma `Locale('en', '')` | `lib/main.dart` L109 | i18n |
| Título `Alpha3Invoice - Control Total de tu Facturación` | `lib/main.dart` L102 | Título |
| Proyecto FlutterFlow `alpha3-invoice-2nfoh3` | `home_company_widget.dart` L192 (URL) | Recurso |

### 9.4 Otros

- `Adrián` aparece también en `lib/custom_code/actions/process_verifactu_invoice.dart` (L195) y `lib/obtener_x_m_l_hacienda/obtener_x_m_l_hacienda_widget.dart` (L200): datos personales en código fuente.
- Bucket `documents` escrito en ~12 lugares (sin constante). Ver §5.6.
- Nombre de tabla `invoicd_details` y columnas con errata (§4.3).
- Ruta `'/homaCompany'` (nav.dart).

---

## 10. Gaps, bugs y sospechas

Severidad: **CRÍTICO** = seguridad, pérdida de datos o incumplimiento legal; **ALTO** = funcionalidad incorrecta; **MEDIO** = mantenibilidad o UX; **BAJO** = cosmético. Todo hallazgo se basa en lectura de código; **ninguno ha sido reproducido**. Los marcados *(verificar)* dependen del esquema real de la BD.

### 10.1 CRÍTICO

| # | Hallazgo | Evidencia | Consecuencia |
|---|---|---|---|
| C1 | **RPC de facturación masiva llamadas con la clave anon, sin JWT.** `generate_client_invoices` y `get_invoice_balance` se invocan por REST con sólo `apikey`. `currentJwtToken` no se usa en ningún sitio. | `api_calls.dart` L44–L47, L80–L83, L160–L163; `auth_util.dart` L20 | Cualquiera con la clave anon (pública en el APK/web) puede generar facturas para cualquier empresa si la función no valida internamente. *(verificar)* |
| C2 | **Usuarios sin confirmar tienen acceso completo.** `companyExist` no filtra `company_users.confirm`. No existe pantalla para confirmar solicitudes. | `company_exist.dart` L8–L25; `home_company_widget.dart` L47–L75; `create_company_widget.dart` L2127–L2133 | Cualquier usuario que conozca el NIF de una empresa y la "solicite" entra a sus datos. |
| C3 | **Lookups por NIF sin filtro de empresa.** `getClientByIdFiscal`, `getProviderByIdFiscal`, `getCompanyByIdFiscal` consultan toda la tabla. | `get_client_by_id_fiscal.dart` L21–L23; `get_provider_by_id_fiscal.dart` L19–L21; `get_company_by_id_fiscal.dart` L19–L21 | (a) Un cliente nuevo cuyo NIF ya usa **otra empresa** es tratado como existente y no se inserta en la empresa actual (el flujo de alta no lo contempla; *verificar la rama de UI*); (b) se revela si existe una empresa con un NIF determinado. |
| C4 | **VERI*Factu no funciona en la práctica.** Ver §7.7: `int` asignado a `String` (L33), columnas inexistentes (`fiscal_id`, `customer`, `company_id`), `verifactu_xml` quizá inexistente. | `process_verifactu_invoice.dart` L33, L54, L67, L99, L284 | Facturas emitidas sin hash, sin número de registro ni XML. Incumplimiento de VERI*Factu (Reglamento 17/2024). |
| C5 | **La factura se emite aunque VERI*Factu falle.** El error se devuelve como texto y la UI continúa. | `processVerifactuInvoice` L291–L293; `invoice_one_widget.dart` L3761–L3780 | Facturas sin hash se entregan al cliente. |
| C6 | **Cadena de hash rota.** El "anterior" incluye cobros y presupuestos (sin hash). | `process_verifactu_invoice.dart` L139–L150 | Encadenamiento inválido. |
| C7 | **Facturas periódicas sin VERI*Factu ni PDF.** `invoice_month_copy` crea `Fac` sin pasar por `processVerifactuInvoice` ni generar PDF. | `invoice_month_copy_widget.dart` L1186–L1420 | Facturas emitidas sin registro. |
| C8 | **Claves de terceros en el cliente.** Dos claves de Gemini y una de OCR.space en código fuente. | §9.1 | Abuso de cuota y coste. |
| C9 | **Cobros no reducen el saldo.** El documento `Rec` se inserta con `total` negativo pero **sin `balance`**. Los saldos y pendientes (`balance`) no cambian. *(verificar si hay trigger en BD)* | `receipt_client_widget.dart` L1087–L1128; `get_invoices_pending_total.dart`; `get_client_balance_at_date.dart` | Saldos y pendientes incorrectos. |
| C10 | **Datos bancarios / fiscales sensibles sin protección.** SMTP en texto plano en BD y en `SharedPreferences`. PDFs de factura en bucket **público**. | `app_state.dart` L157–L171; `company.dart` L98–L108; `generate_invoice_p_d_f.dart` L113 | Exposición de credenciales SMTP y de facturas. |
| C11 | **Sin control de concurrencia en numeración.** Lectura y escritura separadas; `getNumberInvoiceAction` devuelve `0` en error y la factura se guarda con número 0. | `get_number_invoice_action.dart` L15–L63; `invoice_one_widget.dart` L3580–L3590 | Números duplicados, huecos o `0`. Incumplimiento de correlatividad de facturas. |
| C12 | **Ruta `/Clients` y resto sin guarda.** Ninguna ruta usa `requireAuth`. | `nav.dart` L925–L947 | Sin protección en el router (sólo RLS). |

### 10.2 ALTO

| # | Hallazgo | Evidencia |
|---|---|---|
| A1 | **IVA soportado siempre 0.** `expenses.tax_amount` = `0.0` en ambos flujos de gasto, y `calculateQuarterlyVAT` lo suma. Además la función **no tiene llamadas**. | `confirm_expenses_widget.dart` L2703; `expenses_widget.dart` L2668; `calculate_quarterly_v_a_t.dart` L53–L63 |
| A2 | **`getLastId('invoices')`** devuelve el `max(id)` global, no de la empresa. Con concurrencia puede asignar líneas a la factura equivocada. | `get_last_id.dart` L1–L35; `invoice_one_widget.dart` L3676 |
| A3 | **Facturación no transaccional.** Cabecera, líneas, VERI*Factu, sync y PDF son pasos independientes. Un fallo deja datos a medias. | `invoice_one_widget.dart` L3587–L3790 |
| A4 | **Cliente sin NIF** se puede facturar en otros flujos (sólo `invoice_one` exige NIF). *(verificar)* | `invoice_one_widget.dart` ~L3560 |
| A5 | **Validación de total con texto.** `totalTextController.text != '0'` compara con texto (`'0.00'` nunca es `'0'`). | `invoice_one_widget.dart` L3564, L2026 |
| A6 | **Comparación de doubles exacta** en gastos: `subtotal + IVA + IRPF == total` (puede fallar por redondeo). | `confirm_expenses_widget.dart` ~L2600–L2640 |
| A7 | **Pendientes sin periodo.** `getInvoicesPendingTotal` ignora `periodParam` (filtro comentado). `getInvoicesPendingCount` lo mismo. | `get_invoices_pending_total.dart` L51–L57 |
| A8 | **`getUserIdByMail` devuelve `89`** cuando no encuentra al usuario, y lo guarda como `idUserGlobal`. | `get_user_id_by_mail.dart` L47 |
| A9 | **`conectar` usa un único canal `my_channel`** para todas las tablas; `desconectar` cierra `public:<tabla>`, que no existe. Las suscripciones **no se cierran** (fugas y mensajes cruzados). | `conectar.dart` L23; `desconectar.dart` L20–L23 |
| A10 | **`generateAndSendInvoices` no hace nada** (todo comentado). El envío de facturas por email no está implementado en la app. | `generate_and_send_invoices.dart` |
| A11 | **Validación de NIF defectuosa.** (a) Las letras `K`, `L`, `M` no están en la regex de CIF (`[A-HJNP-SUVW]`), así que caen en la rama NIF y `int.parse` lanza excepción; (b) para CIF, las letras de control deben usarse para `N, P, Q, R, S, W` y el código usa números; (c) la rama `[KLMXYZ]` está dentro de la rama CIF y nunca se ejecuta para X/Y/Z; (d) `int.parse` sin validar dígitos lanza `FormatException` no capturada. | `validar_n_i_f.dart` L1–L80 |
| A12 | **XML sin escape.** Nombres con `&`, `<`, `>` o comillas rompen el XML de VERI*Factu y de alta. | `process_verifactu_invoice.dart` L200–L274; `generate_alta_sistema_x_m_l.dart` L26–L52 |
| A13 | **Recargo de equivalencia**: `recargoPorc` se toma de la primera línea de cada tipo de IVA; si hay varias líneas con distinto recargo, se pierde información. Además, el flujo de factura nunca lo rellena. | `process_verifactu_invoice.dart` L311–L323 |
| A14 | **`tax_import` por unidad**: `(precio/100) × IVA` no multiplica por cantidad. | `invoice_one_widget.dart` L3736–L3745 |
| A15 | **IVA sobre bruto**: el descuento de cabecera no reduce la base imponible del IVA. Revisar con asesoría. | `invoice_one_widget.dart` L2026–L2090 |
| A16 | **Facturación periódica (`invoice_month_copy`)**: bucle `while (counter <= length)` (off-by-one). En la última iteración `elementAtOrNull` devuelve `null` y el `!` provoca excepción. | `invoice_month_copy_widget.dart` L1162–L1170 |
| A17 | **IVA único** en facturación periódica: todas las líneas usan `porcenIVAGral` (21 %), ignorando el IVA de cada producto. | `invoice_month_copy_widget.dart` L1386–L1395 |
| A18 | **Botón de prueba en pantalla de producción**: `Prueba` ejecuta la RPC de facturación masiva sin concepto. | `invoice_month_copy_widget.dart` L1566, L1629–L1634 |
| A19 | **Pantalla de depuración en producción**: `ObtenerXMLHacienda` genera XML con datos fijos y está accesible por ruta. | `nav.dart` L775–L776 |
| A20 | **Usuarios pendientes sin salida**: no hay pantalla de aprobación ni forma de cambiar `confirm`. | §3.5 |
| A21 | **`stock` nunca se descuenta**; `stock` de cada línea es `0`. | `invoice_one_widget.dart` L3729 |
| A22 | **Facturas sin estado de borrador**: se emiten al pulsar Facturar. No hay anulación (`is_cancellation`, `original_invoice_id` sin uso) ni rectificativas (`R*`). | `invoice_one_widget.dart` L3587 |
| A23 | **Tipo de factura fijo `F1`**: no se gestionan simplificadas (`F2`), sustitutivas ni rectificativas. | `process_verifactu_invoice.dart` L36 |
| A24 | **Alta de empresa**: `FFAppState().idCompanyGlobal = _model.idCompanyByIdFiscal!` antes de insertar (valor 0 con `!`). | `create_company_widget.dart` ~L2200 |
| A25 | **Registro sin confirmación**: si el email no está confirmado, `emailCreateAccountFunc` devuelve `null` y la pantalla termina sin mensaje. | `email_auth.dart` L19–L26; `create_user_widget.dart` L470–L480 |
| A26 | **Paquetes no declarados**: `crypto`, `barcode`, `image` se importan sin figurar en `pubspec.yaml` (llegan por dependencias transitivas). `qr_flutter` se declara y no se usa. | `process_verifactu_invoice.dart` L13; `generate_invoice_p_d_f.dart` L19 |
| A27 | **Dependencias Git** sin versión publicada (`dropdown_button2`, `flutterflow_colorpicker`). | `pubspec.yaml` |
| A28 | **Locale `en`** con UI en español: fechas y textos de framework en inglés. | `main.dart` L109 |

### 10.3 MEDIO

| # | Hallazgo |
|---|---|
| M1 | **Duplicación masiva**: 8 pares de pantallas `X` / `X_copy` (diferencias de 313 a 8.405 líneas); 2 funciones PDF duplicadas (`generate_invoice_p_d_f_copy.dart`, `generate_delivery_note_p_d_f2.dart`). Ver tabla de §10.4. |
| M2 | **Código muerto**: `calculateQuarterlyVAT`, `generateAndSendInvoices`, `generateDeliveryNotePDF2`, `generateInvoicePDFCopy`, `getBudgetStats`, `parseStringToJson`, `GetInvoiceBalanceCall`, `OCRSpaceCall`, `geminiGenerateText`, `geminiCountTokens`, `geminiTextFromImage`, `SupabaseGroup.getinvoicebalanceCall`. |
| M3 | **Archivos de FlutterFlow** (`flutter_flow/*`, `*_model.dart` con `createModel`) acoplados al framework. |
| M4 | **Nombres en mezcla** de idiomas y estilos: `ImportTaxGlobal`, `Desc. %`, `flagClient`, `Apueba`, `Cerrar cesión` (debería ser "sesión"), `Ingrear`, `Reingresar Password`, `Razon Social` (sin tilde), `Sin archivo de Factura`. |
| M5 | **Textos incorrectos en botones**: `Elimina Cliente` (en `client_month`), `Eliminación de Proyecto` (en Productos), `Eliminación de cliente` (en Proveedores), `Actualiza Proyecto`, `Apueba Presupuesto`, `Desapueba Presupuesto`. |
| M6 | **Tests**: no hay tests unitarios ni de widgets; `test/` sólo contiene plantillas de FlutterFlow. |
| M7 | **Constantes de negocio dispersas** en pantallas (ver §9.3). |
| M8 | **Errores silenciados**: la mayoría de acciones devuelven `0`, `""`, `null` o `false` ante excepción, sin registro ni aviso al usuario. |
| M9 | **`print` en producción** (decenas de sitios). |
| M10 | **Claves de Supabase repetidas** en 5 lugares (`api_calls.dart`) además del entorno. |
| M11 | **Imágenes en base64 en memoria** (`upload_and_convert_image`, `capture_and_convert_camera`): riesgo de memoria en móviles con PDFs grandes. |
| M12 | **Descarga del PDF y `Printing.layoutPdf`** en la misma acción: el PDF se abre en el visor de impresión al generarse. |
| M13 | `project.status` String vs consulta int (§4.3). |
| M14 | `products.barcode` int (§4.3). |
| M15 | Campos `download_advisor`, `downloaded_on`, `url` de gasto: no se escriben; sin flujo de descarga por asesor en el repo. |

### 10.4 Pares de duplicados (diferencias de líneas, `diff`)

| Original | Copia | Líneas de diferencia |
|---|---|---|
| `invoices/invoice_one/invoice_one_widget.dart` | `invoices/invoice_one_copy/invoice_one_copy_widget.dart` | 592 |
| `invoices/invoice_view/invoice_view_widget.dart` | `invoices/invoice_view_copy/invoice_view_copy_widget.dart` | 3.450 |
| `invoices/invoice_month/invoice_month_widget.dart` | `invoices/invoice_month_copy/invoice_month_copy_widget.dart` | 2.588 |
| `home/home_page/home_page_widget.dart` | `home/home_page_copy/home_page_copy_widget.dart` | 6.280 |
| `projects/projects_dash_board/…` | `projects/projects_dash_board_copy_copy/…` | 8.405 |
| `company/company_setup_image_invoice/…` | `company/company_setup_image_copy/…` | 1.544 |
| `custom_code/actions/generate_invoice_p_d_f.dart` | `…_copy.dart` | 313 |
| `custom_code/actions/generate_delivery_note_p_d_f.dart` | `…_p_d_f2.dart` | 381 |

Además: `home_page_copy2`, `home_page_copy3`, y la copia completa del proyecto en `docs/alpha3_invoice/alpha3_invoice/`.

### 10.5 BAJO
- Errata `invoicd_details` (tabla), `client_adderess`, `provider_adderess`, `date_perdiod` (§4.3).
- Ruta `/homaCompany`.
- Comentario de `call_gemini_vision.dart` L21 que contradice el código.
- Ejemplos de código comentado sin limpiar (`conectar.dart` L38–L77, `generate_and_send_invoices.dart`).
- Nombres de archivo `compay_config_mail` (sic), `expenses_with_taxes`.

### 10.6 Cosas que no se han encontrado en el repo (faltan)
- Esquema SQL, migraciones, políticas RLS, definición de las RPC, vistas y triggers.
- Código de la Edge Function `sync-invoice-to-expense`.
- Workflow n8n (facturas, PDF, Gmail, periodos recurrentes).
- Contenido de `ai_prompt` (prompt `Gastos`).
- Pantalla de confirmación de usuarios pendientes.
- Pantalla o flujo de anulación de facturas y rectificativas.
- Envío de facturas por correo desde la app.
- Llamadas a la AEAT (envío de registros, consulta de estado, QR de verificación).
- Gestión de stock.
- Tests.
- Configuración de `supabase/config.toml`, funciones de Storage, políticas de buckets.

---

## 11. Recomendaciones para la reescritura (resumen)

1. **Autenticación y tenant:** empresa vía `company_members` (id de usuario de Supabase Auth), con aprobación explícita; RLS en todas las tablas; ninguna RPC sin JWT.
2. **Numeración:** función SQL atómica `next_number(company, series, year)` con `UPDATE … RETURNING` o `SEQUENCE`; prohibido el valor `0`.
3. **Facturación:** operación única en transacción (cabecera + líneas + numeración + huella + registro de auditoría); estados `borrador → emitida → anulada/rectificada`.
4. **VERI*Factu:** reimplementar desde la especificación vigente de la AEAT (huella por campos con nombre, fecha ISO, escape XML, cadena por serie, registro de envío y respuesta, QR de verificación). Pruebas con el entorno de pruebas de la AEAT.
5. **Impuestos:** tipos de IVA por línea y por exención; IRPF por tipo de profesional; redondeo por línea.
6. **Gastos:** `tax_amount` coherente con `expenses_tax`; subir la imagen del comprobante a Storage privado; IA sólo desde el backend (Edge Function), con claves en secretos.
7. **Cobros:** actualizar `balance` (o derivarlo de un ledger de cobros) y cerrar facturas cobradas.
8. **Storage:** bucket privado con URLs firmadas.
9. **Correo:** envío desde backend con SMTP por empresa cifrado (o proveedor transaccional); no guardar contraseñas en texto plano.
10. **Realtime:** un canal por recurso; limpieza al desmontar.
11. **Unificar nomenclatura** (`company_id`, `snake_case`) y corregir erratas con migración controlada.
12. **Eliminar duplicados** `Copy` y funciones PDF repetidas.
13. **Documentar** el workflow n8n y la Edge Function antes de migrar.

---

## Anexo A — Acciones personalizadas (`lib/custom_code/actions/`, 47 archivos)

| Acción | Archivo | Función | Llamadores |
|---|---|---|---|
| `processVerifactuInvoice` | process_verifactu_invoice.dart | Huella, registro y XML VERI*Factu | `invoice_one` |
| `generateAltaSistemaXML` | generate_alta_sistema_x_m_l.dart | XML de alta del sistema | `ObtenerXMLHacienda` |
| `generateInvoicePDF` | generate_invoice_p_d_f.dart | PDF factura + QR (URL) + subida + `url` | `invoice_one`, `invoice_one_copy` |
| `generateInvoicePDFCopy` | generate_invoice_p_d_f_copy.dart | Variante del anterior, sin QR | **ninguno** |
| `generateBudgetPDF` | generate_budget_p_d_f.dart | PDF presupuesto | `budget_one` |
| `generateDeliveryNotePDF` | generate_delivery_note_p_d_f.dart | PDF albarán | `delivery_note_one` |
| `generateDeliveryNotePDF2` | generate_delivery_note_p_d_f2.dart | Variante del anterior | **ninguno** |
| `generateReceiptPDF` | generate_receipt_p_d_f.dart | PDF recibo (importe en letras) | `receipt_client` |
| `generateAndSendInvoices` | generate_and_send_invoices.dart | Envío de facturas por email (**comentado**) | **ninguno** |
| `numberToWords` | number_to_words.dart | Importe en letras | PDF recibo |
| `getNumberInvoiceAction` | get_number_invoice_action.dart | Numeración por (empresa, tipo) | 12 llamadas |
| `getLastId` | get_last_id.dart | `max(id)` de una tabla | 18 llamadas |
| `agregarAListaIVAs` | agregar_a_lista_i_v_as.dart | Acumula base e IVA por tipo | `invoice_one` |
| `calculateQuarterlyVAT` | calculate_quarterly_v_a_t.dart | IVA a pagar del trimestre | **ninguno** |
| `validarNIF` | validar_n_i_f.dart | Validación NIF/CIF | 16 llamadas |
| `companyExist` | company_exist.dart | Empresa del usuario por email | `home_company` |
| `getUserIdByMail` | get_user_id_by_mail.dart | Id de `company_users` por email (`89` si no) | 4 |
| `getCompanyByIdFiscal` | get_company_by_id_fiscal.dart | Id de empresa por NIF (global) | `create_company`, `update_company` |
| `getClientByIdFiscal` | get_client_by_id_fiscal.dart | Id de cliente por NIF (global) | `create_client` |
| `getProviderByIdFiscal` | get_provider_by_id_fiscal.dart | Id de proveedor por NIF (global) | varios |
| `getClientMonthById` | get_client_month_by_id.dart | Id de `client_month` | `clients` |
| `getConceptInvoices` | get_concept_invoices.dart | ¿Existe factura con ese concepto? | `invoice_month` |
| `getClientBalanceAtDate` | get_client_balance_at_date.dart | Suma de `balance` hasta fecha | `statement_client_view` |
| `getClientBalanceBeforeDate` | get_client_balance_before_date.dart | Idem, antes de fecha | `statement_client_view` |
| `getInvoicesPendingCount` | get_invoices_pending_count.dart | Nº facturas con saldo (ignora periodo) | `home_page_copy` |
| `getInvoicesPendingTotal` | get_invoices_pending_total.dart | Importe pendiente (ignora periodo) | `home_page_copy` |
| `getBudgetTotalCount` / `getBudgetTotalAmount` | get_budget_total_*.dart | KPIs presupuestos | dashboards |
| `getBudgetApprovedCount` / `getBudgetApprovedAmount` | get_budget_approved_*.dart | KPIs aprobados | dashboards |
| `getBudgetApprovalRate` | get_budget_approval_rate.dart | % aprobación | dashboards |
| `getBudgetStats` | get_budget_stats.dart | Estadísticas en JSON | **ninguno** |
| `getProjectCountByStatus` | get_project_count_by_status.dart | Nº proyectos por estado y periodo | dashboards |
| `contarTareasProyecto` | contar_tareas_proyecto.dart | Recalcula `task_total` / `task_completed` | `project_tasks` |
| `reordenarProjectTasks` | reordenar_project_tasks.dart | Reescribe `order_index` | `project_tasks` |
| `obtenerMaxOrderIndex` | obtener_max_order_index.dart | Máximo `order_index` | `project_tasks` |
| `findExpenseId` | find_expense_id.dart | ¿Gasto duplicado? (empresa, número, proveedor) | `expenses`, `confirm_expenses` |
| `esFechaValida` | es_fecha_valida.dart | Valida `dd/MM/yyyy` | gastos |
| `parseFechaDesdeTexto` | parse_fecha_desde_texto.dart | Parsea `dd/MM/yyyy` | gastos |
| `conectar` | conectar.dart | Suscripción realtime (canal `my_channel`) | 8 pantallas |
| `desconectar` | desconectar.dart | Cancela canal `public:<tabla>` (no coincide) | 8 pantallas |
| `colorToInt` / `intToColor` | color_to_int.dart / int_to_color.dart | Conversión de color ARGB | `project_name_column`, `home_company` |
| `captureAndConvertCamera` | capture_and_convert_camera.dart | Foto → JPEG base64 (1024 px, q=80) | `opciones_lectura_comprobante` |
| `uploadAndConvertImage` | upload_and_convert_image.dart | Archivo → data URI base64 | `opciones_lectura_comprobante` |
| `callGeminiVision` | call_gemini_vision.dart | Llamada a Gemini con imagen | `opciones_lectura_comprobante` |
| `textoJsonToDatosFactura` | texto_json_to_datos_factura.dart | JSON de IA → `DatosFacturaStruct` | `opciones_lectura_comprobante` |
| `parseStringToJson` | parse_string_to_json.dart | Parseo genérico de JSON | **ninguno** |

---

## Anexo B — Estructuras de datos (`lib/backend/schema/structs/`)

| Struct | Campos principales | Uso |
|---|---|---|
| `TypeIVAsStruct` | `porcen` (double), `import` (double), `base` (double) | Desglose de IVA por tipo |
| `DatosFacturaStruct` | `fecha`, `nroFactura`, `nifCuit`, `nombreDelProveedor`, `total`, `neto`, `iva[]`, `cuotaDeducible`, `tipoDeRecargo`, `importeRecargo`, `irpf`, `importeIrpf`, `nombreDelCliente`, `nifCuitCliente`, `concepto` | Resultado de IA |
| `DataFacturaToJsonStruct` | (similar a `DatosFactura`, `tipoDeIva`, `importeIva`, `tipoRetencionIrpf`, `importeDeIrpf`, `tipoDeIva2/3`, `importeIva2/3`) | Variante no usada en flujo principal |
| `ClientDTStruct` | `clientId`, `clientName`, `clientAddress`, `clientCity`, `clientZipCode`, `clientProvince`, `clientCountry`, `clientPhone`, `clientMail`, `clientIdFiscal` | Cliente en estado de sesión |
| `ProductDTStruct` | `productId`, `productDescription`, `productPrice`, `productPriceOriginal`, `productCount`, `productTax`, `productDiscount`, … | Línea de factura en estado de sesión |
| `ProviderDTStruct` | `providerId`, `providerName`, `providerAddress`, `providerCity`, `providerZipCode`, `providerProvince`, `providerCountry`, `providerPhone`, `providerMail`, `providerIdFiscal` | Proveedor en estado de sesión |
| `ProjectDTStruct` | Datos de proyecto | Estado |
| `ProjectColumnStruct` | `column1Text…column6Text`, `column1Color…column6Color` | Kanban |
| `BudgetStatsTypeStruct` | Estadísticas de presupuestos | Dashboard |
| `IVADataStruct` | Datos de IVA | Auxiliar |
| `TareasProyectoStruct` | Tareas de proyecto | Auxiliar |

---

## Anexo C — Estado de sesión (`FFAppState`, `lib/app_state.dart`)

Persistido en `SharedPreferences` (claves `ff_*`). Campos relevantes:

| Campo | Tipo | Default | Uso |
|---|---|---|---|
| `idCompanyGlobal` | int | 0 | Tenant activo |
| `nameCompanyGlobal`, `idFiscalCompanyGlobal`, `addressCompanyGlobal`, `cityCompanyGlobal`, `zipCodeCompanyGlobal`, `provinceCompanyGlobal`, `countryCompanyGlobal`, `phoneCompanyGlobal`, `mailCompanyGlobal` | String | `''` | Datos de empresa |
| `logoCompanyGlobal`, `headerCompanyGlobal`, `footerCompanyGlobal`, `budgetCompanyGlobal`, `reportCompanyGlobal`, `deliveryNoteCompanyGlobal`, `appBarBackground` | String | `''` | Imágenes |
| `typeCompanyGlobal` | String | `''` | `Empresa` / `Profesional` |
| `irpfCompanyGlobal` | double | 0.0 | IRPF % de la empresa |
| `currencySymbolGlobal` | String | `''` | Moneda |
| `idUserGlobal` | int | 0 | Id en `company_users` |
| `typeUserGlobal`, `nameUserGlobal`, `photoUserGlobal` | String | `''` | Usuario |
| `confirmUserGlobal` | bool | false | Confirmación (no usado en el flujo) |
| `clientGlobal` | `ClientDTStruct` | vacío | Cliente de la factura en curso |
| `productListGlobal` | List<`ProductDTStruct`> | `[]` | Líneas de la factura en curso |
| `totalGlobal` | double | 0.0 | Subtotal en curso |
| `ImportTaxGlobal` | double | 0.0 | IVA en curso |
| `discountGlobal` | double | 0.0 | Descuento de línea en curso |
| `porcenIVAGral` | double | 21.0 | IVA general (periódicas) |
| `idProjectGlobal` | int | 0 | Proyecto de la factura |
| `providerGlobal` | `ProviderDTStruct` | vacío | Proveedor en gasto |
| `projectColumn` | `ProjectColumnStruct` | vacío | Columnas Kanban |
| `promptSpending` | String | `''` | Prompt de gastos (`ai_prompt`) |
| `flagProduct`, `flagClient` | String | `''` | Modo de selección |
| `smtpHostCompanyGlobal`, `smtpPortCompanyGlobal`, `smtpUserCompanyGlobal`, `smtpPasswordCompanyGlobal` | String | `''` | SMTP (**en texto plano**) |
| `colorProject`, `colorStatistics`, `colorExpenses`, `colorSales`, `colorInformation` | Color | ints fijos | Tema de las tarjetas del dashboard |
