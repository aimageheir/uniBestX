import { resolve } from 'node:path';
import vue from '@vitejs/plugin-vue';
import { transformWithEsbuild } from 'vite';
import { defineConfig } from 'vitest/config';
import uniPagesRouteTablePlugin from './plugins/vite-plugin-uni-pages-route-table';

export default defineConfig({
  resolve: {
    alias: {
      '@': resolve(__dirname, '.'),
      '@img': resolve(__dirname, './static')
    },
    extensions: ['.mjs', '.js', '.ts', '.jsx', '.tsx', '.json', '.uts', '.uvue', '.vue']
  },
  plugins: [
    uniPagesRouteTablePlugin(),
    {
      name: 'third-party-uts-transform',
      enforce: 'pre',
      async transform(code, id) {
        if (id.endsWith('.uts') || id.includes('.uts?')) {
          // 在单测环境模拟 UNI-APP-X 预编译：移除 #ifndef UNI-APP-X 代码块，规避第三方库内变量重复定义
          const cleanedCode = code.replace(/\/\/\s*#ifndef\s+UNI-APP-X[\s\S]*?\/\/\s*#endif/g, '');
          const res = await transformWithEsbuild(cleanedCode, id, { loader: 'ts' });
          return {
            code: res.code,
            map: res.map as any
          };
        }
      }
    },
    vue({
      include: [/\.vue$/, /\.uvue$/],
      template: {
        compilerOptions: {
          // 声明 uni-app X 核心内置组件为自定义标签，避免 Vue 告警未知组件
          isCustomElement: tag => [
            'view',
            'text',
            'image',
            'scroll-view',
            'list-view',
            'list-item',
            'swiper',
            'swiper-item',
            'root-portal',
            'navigator',
            'rich-text',
            'cover-view',
            'cover-image'
          ].includes(tag)
        }
      }
    })
  ],
  test: {
    globals: true,
    environment: 'happy-dom',
    setupFiles: ['tests/setup.ts'],
    include: ['tests/**/*.{test,spec}.{ts,js,mjs}']
  }
});
