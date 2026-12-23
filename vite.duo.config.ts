import { defineConfig } from 'vite'

/** Builds only the connection trial, to be uploaded together with the relay. */
export default defineConfig({
  base: './',
  build: { outDir: 'relay/site', emptyOutDir: true, rollupOptions: { input: 'duo.html' } },
})
