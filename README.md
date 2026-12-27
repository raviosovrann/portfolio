# Anvar Nosirov, portfolio

    npm install
    npm run dev      # local preview
    npm test         # FIX validator tests
    npm run build    # static site in dist/

- `index.html`: page text, experience and contact details
- `src/content.js`: skills, certifications and projects (add a project here and it appears on the page)
- `src/scene.js`: 3D bridge, gate and game
- `src/fix.js`: FIX message encoder and validator

`dist/` uses relative paths, so it can be hosted on any static host or in a subfolder.

## Security

`security.js` holds the content security policy and response headers. `npm run preview` serves the
build with them. Before each publish, run `npm ci && npm audit && npm test && npm run build`.

## Publishing

Every push to `main` is tested and built by `.github/workflows/site.yml`. It deploys to GitHub Pages
only while the repository is public and Pages is set to deploy from GitHub Actions. GitHub Pages
ignores `_headers`, so there the policy in `index.html` applies and the other headers do not.
