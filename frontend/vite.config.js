import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'

process.env.DO_NOT_TRACK = '1'
process.env.BASELINE_BROWSER_MAPPING_IGNORE_OLD_DATA = 'true'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
})
