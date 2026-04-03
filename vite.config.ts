import path from "path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  server: {
    port: 3000,
    host: "0.0.0.0",
    fs: {
      // Allow serving files from node_modules for emoji images
      allow: ['.', 'node_modules/emoji-datasource-apple'],
    },
    proxy: {
      "/api": {
        target: "http://localhost:3001",
        changeOrigin: true,
      },
      "/socket.io": {
        target: "http://localhost:3001",
        ws: true,
        changeOrigin: true,
      },
      "/uploads": {
        target: "http://localhost:3001",
        changeOrigin: true,
      },
    },
  },
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
    },
  },
  build: {
    // Target modern browsers with ES2020 support
    target: 'ES2020',
    minify: 'terser',
    terserOptions: {
      compress: {
        drop_console: true,
        drop_debugger: true,
      },
      mangle: true,
      format: {
        comments: false,
      },
    },
    // Code splitting for better caching and parallel loading
    rollupOptions: {
      output: {
        manualChunks: (id) => {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('react') || id.includes('scheduler')) return 'vendor-react';
          if (id.includes('@radix-ui')) return 'vendor-ui';
          if (id.includes('@stream-io/video-react-sdk')) return 'vendor-stream';
          if (id.includes('socket.io-client') || id.includes('framer-motion') || id.includes('react-markdown')) {
            return 'vendor-misc';
          }
          return undefined;
        },
        // Hash chunk names for cache busting
        chunkFileNames: (chunkInfo) => {
          const facadeModuleId = chunkInfo.facadeModuleId
            ? chunkInfo.facadeModuleId.split(/[\\/]/).pop()?.split('.')[0]
            : 'chunk';
          return `chunks/[hash]-${facadeModuleId}.js`;
        },
        entryFileNames: '[name]-[hash].js',
        assetFileNames: (assetInfo) => {
          const info = assetInfo.name.split('.');
          const ext = info[info.length - 1];
          if (/png|jpe?g|gif|svg|webp/.test(ext)) {
            return `assets/images/[hash][extname]`;
          }
          if (/ttf|otf|woff2?/.test(ext)) {
            return `assets/fonts/[hash][extname]`;
          }
          if (ext === 'css') {
            return `assets/css/[hash][extname]`;
          }
          return `assets/[hash][extname]`;
        },
      },
    },
    // Chunk size warnings and limits
    chunkSizeWarningLimit: 500,
    reportCompressedSize: true,
    sourcemap: false,
    // Increase chunk size limit for better performance
    outDir: 'dist',
    assetsDir: 'assets',
  },
  // Performance optimizations
  optimizeDeps: {
    include: [
      'react',
      'react-dom',
      '@radix-ui/react-avatar',
      '@radix-ui/react-dialog',
      'socket.io-client',
      'framer-motion',
    ],
    exclude: ['emoji-datasource-apple'],
  },
});
