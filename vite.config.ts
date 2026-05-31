import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fsApiPlugin } from './src/services/vite-plugin'
import path from 'path'
import packageJson from './package.json'

export default defineConfig({
  plugins: [react(), fsApiPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(packageJson.version),
  },
  server: {
    port: 5173,
  },
})

