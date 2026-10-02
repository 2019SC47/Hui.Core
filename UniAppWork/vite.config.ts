import { defineConfig, loadEnv } from 'vite';
import uni from '@dcloudio/vite-plugin-uni';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const coreOrigin = env.VITE_PROXY_TARGET || 'http://localhost:5000';
  return {
    plugins: [uni()],
    server: {
      port: 5175,
      strictPort: true,
      proxy: {
        '/api': { target: coreOrigin, changeOrigin: true },
        '/health': { target: coreOrigin, changeOrigin: true },
        '/hubs': { target: coreOrigin, changeOrigin: true, ws: true },
      },
    },
  };
});
