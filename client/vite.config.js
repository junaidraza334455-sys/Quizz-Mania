import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  // --- ADD THIS DEFINE BLOCK ---
  define: {
    // By default, Vite doesn't define 'global', but socket.io needs it.
    // This tells Vite: "Whenever you see 'global', treat it as 'window'".
    global: 'window',
  },
  // -----------------------------
  server: {
    host: true,
    port: 5173
  }
})
