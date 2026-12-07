import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Chạy dev: Vite phục vụ giao diện ở cổng 5173 và chuyển /api sang máy chủ API ở cổng 4000,
// nên trình duyệt chỉ nói chuyện với một nguồn gốc (cookie đăng nhập và SSE chạy bình thường).
// WEB_PORT và API_URL chỉ để đổi cổng khi chạy nhiều bản cùng lúc.
export default defineConfig({
  plugins: [react()],
  server: {
    port: Number(process.env.WEB_PORT ?? 5173),
    proxy: { '/api': { target: process.env.API_URL ?? 'http://localhost:4000', changeOrigin: false } },
  },
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
})
