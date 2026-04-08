import { defineConfig } from 'vite';
import { resolve } from 'path';

export default defineConfig({
  root: 'src',
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'src/index.html'),
        admin: resolve(__dirname, 'src/admin.html'),
        developer: resolve(__dirname, 'src/developer.html'),
        teacher: resolve(__dirname, 'src/teacher.html'),
        register: resolve(__dirname, 'src/register.html'),
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
      '/textbooks': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
      '/uploads': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
      '/recordings': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
      '/plans': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
});
