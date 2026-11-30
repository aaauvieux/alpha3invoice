import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

// Mismo alias que tsconfig ("@/*" -> src/*) para que los tests resuelvan los módulos de la app.
export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
