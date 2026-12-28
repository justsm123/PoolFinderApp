// @ts-check
import { defineConfig } from '@rsbuild/core';
import { pluginReact } from '@rsbuild/plugin-react';

// Docs: https://rsbuild.rs/config/
export default defineConfig({
  plugins: [pluginReact()],
  server: {
    host: '127.0.0.1',
    port: 3190,
    proxy: {
      '/api': 'http://127.0.0.1:8190',
      '/admin': 'http://127.0.0.1:8190',
    },
  },
  html: {
    favicon: './public/favicon.svg',
    title: 'PoolFinder — Find Swimming Pools Across the United States',
  },
});
