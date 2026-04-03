import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, '.', '');
  return {
    plugins: [
      react(), 
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'masked-icon.svg'],
        manifest: {
          name: 'Voltim Logística',
          short_name: 'Voltim',
          description: 'Sistemas Inteligentes de Logística',
          theme_color: '#10b981',
          icons: [
            {
              src: 'https://storage.googleapis.com/app-studio-media-bucket/ais-dev-hqgm7cyjyiwl33hxudxz4k-288633989167/663d8036-7c97-4081-807d-3f0449575971.png',
              sizes: '192x192',
              type: 'image/png'
            },
            {
              src: 'https://storage.googleapis.com/app-studio-media-bucket/ais-dev-hqgm7cyjyiwl33hxudxz4k-288633989167/663d8036-7c97-4081-807d-3f0449575971.png',
              sizes: '512x512',
              type: 'image/png'
            }
          ]
        }
      })
    ],
    define: {
      'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY || ''),
      'process.env.SUPABASE_URL': JSON.stringify(env.SUPABASE_URL || ''),
      'process.env.SUPABASE_ANON_KEY': JSON.stringify(env.SUPABASE_ANON_KEY || ''),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    build: {
      chunkSizeWarningLimit: 2000,
      rollupOptions: {
        output: {
          manualChunks: {
            'vendor-react': ['react', 'react-dom'],
            'vendor-utils': ['lucide-react', 'motion', 'recharts', 'xlsx'],
            'vendor-genai': ['@google/genai'],
          }
        }
      }
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
    },
  };
});
