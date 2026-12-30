import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Emailed sign-in links lead back to this address, so it has to stay the same.
  server: { port: 5199, strictPort: true },
})
