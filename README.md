# Alpha3Invoice

Repositorio de Alpha3Invoice, un sistema de facturación y gestión de proyectos orientado a autónomos y empresas de servicios en España.

## Estructura

```
apps/
  web/      Aplicación Next.js (desarrollo activo)
  mobile/   Export de FlutterFlow (sólo referencia; no se mantiene aquí)
docs/       Especificación funcional y documentación de traspaso
```

### `apps/web/` — Next.js (desarrollo activo)

Versión web de la aplicación, con Next.js, TypeScript, Tailwind y Supabase (`@supabase/ssr`).

Para ejecutarla en local:

```bash
cd apps/web
npm install
cp .env.example .env.local   # y rellenar los valores
npm run dev
```

Variables de entorno requeridas (ver `apps/web/.env.example`):

- `NEXT_PUBLIC_SUPABASE_URL`: URL del proyecto de Supabase.
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: clave pública (publishable) del proyecto.

No commitear `.env.local` ni ningún archivo con valores reales.

### `apps/mobile/` — FlutterFlow export (sólo referencia)

Copia local del código exportado de FlutterFlow, usada como referencia para la reescritura. **No se mantiene en este repositorio**: la aplicación móvil de producción se gestiona en FlutterFlow. Esta carpeta está ignorada por git porque contiene claves de API embebidas que no deben versionarse.

### `docs/` — Documentación

- `FUNCTIONAL_SPEC.md`: especificación funcional completa de la aplicación actual, base para la reescritura.
- `Alpha3Invoice_Traspaso_Sesion.pdf`: documento de traspaso del proyecto.

## Notas

- `backup_*.sql` y `.env*` están ignorados por git.
