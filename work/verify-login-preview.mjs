import { build } from 'vite';
import react from '@vitejs/plugin-react';
await build({
  configFile: false, plugins: [react()],
  build: { write: false, rollupOptions: { input: 'work/login-preview.html' } },
});
