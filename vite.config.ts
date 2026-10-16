import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  /* SQLite's WASM build loads its .wasm file relative to its own module, which Vite's dependency
  pre-bundling would break. It is only used by Anki import/export, and loaded on demand. */
  optimizeDeps: {
    exclude: ["@sqlite.org/sqlite-wasm"],
  },
})
