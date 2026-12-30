// @ts-check
import process from 'node:process';
import { defineConfig } from '@rsbuild/core';
import { pluginReact } from '@rsbuild/plugin-react';

const api = `http://127.0.0.1:${process.env.POOL_DEV_API_PORT || '8190'}`;

// Docs: https://rsbuild.rs/config/
export default defineConfig({
  plugins: [pluginReact()],
  server: {
    host: '127.0.0.1',
    port: 3190,
    proxy: {
      '/api': api,
      '/admin': api,
    },
  },
  html: {
    favicon: './public/favicon.svg',
    title: 'PoolFinder — Find Swimming Pools Across the United States',
  },
});
