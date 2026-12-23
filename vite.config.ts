import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { localApi } from './dev/api-plugin.js'

export default defineConfig({
  plugins: [react(), tailwindcss(), localApi()],
})
