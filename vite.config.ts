import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tsconfigPaths from "vite-tsconfig-paths";

// https://vite.dev/config/
export default defineConfig({
  build: {
    // Không phát .map ra production: sourcemap từng làm lộ toàn bộ mã nguồn
    // qua /assets/*.js.map. Debug production dùng log + Sentry thay vì map công khai.
    sourcemap: false,
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://localhost:5171',
        changeOrigin: true,
        secure: false,
      },
      '/swagger': {
        target: 'http://localhost:5171',
        changeOrigin: true,
        secure: false,
      },
    },
  },
  plugins: [
    react(),
    tsconfigPaths()
  ],
})
