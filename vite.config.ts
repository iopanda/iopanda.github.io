import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// 站点部署在用户级 Pages 根路径（https://iopanda.github.io/），因此 base 用 '/'。
// 如果将来换到子路径部署，只需要改这一处。
export default defineConfig({
  base: '/',
  plugins: [react()],
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
  },
});
