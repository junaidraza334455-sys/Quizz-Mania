import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: true, // Exposes the app to your LAN (Wi-Fi)
    port: 5173  // Keeps the port constant
  }
})