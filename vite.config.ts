import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import postcss from 'postcss';
import {transform as transformCss} from 'lightningcss';
import {defineConfig, type Plugin} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

// Older Android WebView / Chrome (< 99) ignores CSS Cascade Layers (@layer) and oklch(),
// causing Tailwind v4 stylesheets to drop completely and render unstyled HTML.
function legacyCssCompat(): Plugin {
  return {
    name: 'legacy-css-compat',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      for (const asset of Object.values(bundle)) {
        if (asset.type !== 'asset' || !asset.fileName.endsWith('.css')) continue;
        const rawCss =
          typeof asset.source === 'string'
            ? asset.source
            : Buffer.from(asset.source).toString('utf8');

        // 1. Unwrap @layer blocks in-place so their cascade order (properties -> theme -> base -> components -> utilities) is preserved.
        const root = postcss.parse(rawCss);
        let unwrapped = true;
        let passes = 0;
        while (unwrapped && passes < 6) {
          unwrapped = false;
          passes++;
          root.walkAtRules('layer', (rule) => {
            if (!rule.nodes || rule.nodes.length === 0) {
              rule.remove();
            } else {
              rule.replaceWith(rule.nodes);
            }
            unwrapped = true;
          });
        }

        // 2. Also remove any bare `@layer base;` ordering statements that remain
        const flatCss = root.toString();

        // 3. Downlevel oklch() and modern syntax to Chrome 80+ compatible hex/rgb fallbacks.
        const transformed = transformCss({
          filename: asset.fileName,
          code: Buffer.from(flatCss, 'utf8'),
          minify: true,
          targets: {
            chrome: 80 << 16,
            android: 80 << 16,
          },
        });

        asset.source = Buffer.from(transformed.code).toString('utf8');
      }
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      legacyCssCompat(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'apple-touch-icon.png',
          'icon.svg',
          'osonai-avatar.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
        ],
        manifest: {
          id: '/',
          name: 'OsonAI - Artificial intelligence',
          short_name: 'OsonAI',
          description:
            "OsonAI — Universal sun'iy intellekt platformasi. ChatGPT va Claude-dan ustun imkoniyatlar: Gems, Projects, Live Code Canvas, Smart Prompt Enhancer, Multilingual Speech va Concept Mindmap.",
          theme_color: '#0f172a',
          background_color: '#0f172a',
          display: 'standalone',
          display_override: ['standalone', 'minimal-ui'],
          orientation: 'any',
          start_url: '/',
          scope: '/',
          lang: 'uz',
          dir: 'ltr',
          categories: ['productivity', 'education', 'utilities'],
          prefer_related_applications: false,
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          navigateFallbackDenylist: [/^\/api\//, /^\/live/, /^\/\.well-known\//],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    build: {
      target: ['es2019', 'chrome80'],
      cssTarget: 'chrome80',
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
