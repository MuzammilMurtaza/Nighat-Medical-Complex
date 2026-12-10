import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [tailwindcss(), {
    name:'dashboard-compatible-urls',
    configureServer(server) {
      server.middlewares.use((req,res,next) => {
        if (/^\/(?:patient\/index\.html|admin\/(?:login|admin)\.html)(?:\?|$)/.test(req.url)) req.url='/index.html';
        next();
      });
    }
  }],
  server: {
    host: '127.0.0.1',
    port: 5005,
    strictPort: true,
    proxy: { '/api': { target: process.env.NMC_API_ORIGIN || 'http://127.0.0.1:5000', changeOrigin: true } }
  }
});
