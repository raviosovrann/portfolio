# Anvar Nosirov, portfolio

**Live site: https://raviosovrann.github.io/portfolio/**

[![Site](https://github.com/raviosovrann/portfolio/actions/workflows/site.yml/badge.svg)](https://github.com/raviosovrann/portfolio/actions/workflows/site.yml)

An interactive 3D portfolio. Trade orders cross the Brooklyn Bridge toward Manhattan, which stands
for production, and a test gate in the bridge tower stops the bad ones.

## Things to try

- **Work the gate:** turn automation off and stop bad orders by hand for 40 seconds.
- **Test a message:** build, break or hand-edit a FIX order and see why it passes or fails.
- **Read the traffic:** select any order on the bridge to decode it, or drag to look around.
- **Light the skyline:** each skill lights a building.

The site works on phones and by keyboard. It starts still for visitors who prefer reduced motion,
and stays readable without 3D support.

## Built with

[Three.js](https://threejs.org), [Vite](https://vite.dev) and plain JavaScript, hosted on GitHub Pages.

## Updating the site

Every push to `main` is audited, tested, built and published by
[`site.yml`](.github/workflows/site.yml). If any step fails, the live site stays as it was.

To add a project, add an entry to `projects` in [`src/content.js`](src/content.js):

```js
export const projects = [
  { name: 'Project name', summary: 'What it does and why it matters.', url: 'https://github.com/...' },
];
```

| File | What it holds |
| --- | --- |
| [`index.html`](index.html) | Page text, experience and contact details |
| [`src/content.js`](src/content.js) | Skills, certifications and projects |
| [`src/scene.js`](src/scene.js) | 3D bridge, gate and game |
| [`src/main.js`](src/main.js) | Page interactions |
| [`src/fix.js`](src/fix.js) | FIX message encoder and validator |
| [`security.js`](security.js) | Content security policy and response headers |

## Local development

Needs Node.js 24, the version the site is built with.

```bash
npm ci
npm run dev      # preview while editing
npm test         # validator tests
npm run build    # production build in dist/
npm run preview  # serve that build with the security headers
```

## Security

The site is static files with no server code, database, cookies or third-party scripts. A strict
content security policy in the page allows only the site's own code to run. GitHub Pages ignores
custom headers, so the extra ones in `dist/_headers` take effect only on hosts that support that
file, such as Cloudflare Pages or Netlify.
