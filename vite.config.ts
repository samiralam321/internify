import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { localApi } from './dev/api-plugin.js'
import { offline } from './dev/offline-plugin.js'

export default defineConfig({
  plugins: [react(), tailwindcss(), localApi(), offline()],
  // Small fonts stay files: the security policy only allows fonts from this site.
  build: { assetsInlineLimit: 0 },
})
