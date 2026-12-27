import { defineConfig } from 'vite';
import { render } from './src/content.js';
import { headers, metaPolicy } from './security.js';

export default defineConfig({
  base: './',
  build: { chunkSizeWarningLimit: 800, assetsInlineLimit: 0, sourcemap: false },
  preview: { headers },
  plugins: [{
    name: 'portfolio-content',
    transformIndexHtml: (html) => html.replace(/<!--(skills|certs|projects)-->/g, (_, k) => render[k]()),
  }, {
    name: 'portfolio-security',
    apply: 'build',
    transformIndexHtml: (html) => html.replace('<meta charset="utf-8">', `<meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="${metaPolicy}">
  <meta name="referrer" content="no-referrer">`),
    generateBundle() {
      const lines = Object.entries(headers).map(([k, v]) => `  ${k}: ${v}`);
      this.emitFile({ type: 'asset', fileName: '_headers', source: `/*\n${lines.join('\n')}\n` });
    },
  }],
});
