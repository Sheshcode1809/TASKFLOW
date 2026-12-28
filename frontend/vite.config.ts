import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

declare const process: { env: Record<string, string | undefined> }

export default defineConfig({
  plugins: [react()],
  server: { host: '0.0.0.0', fs: { allow: ['..'] }, proxy: { '/api': `http://127.0.0.1:${process.env.TASKFLOW_API_PORT || '8000'}` } },
})
