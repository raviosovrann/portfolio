// The single source for the site's security rules. The build writes them into
// index.html (works on any host) and dist/_headers (Cloudflare Pages, Netlify).
const policy = {
  'default-src': "'none'",
  'script-src': "'self'",
  'style-src': "'self'",
  'img-src': "'self' data:",
  'font-src': "'self'",
  'connect-src': "'self'",
  'base-uri': "'none'",
  'form-action': "'none'",
  'require-trusted-types-for': "'script'",
  'trusted-types': "'none'",
};
const join = (p) => Object.entries(p).map(([k, v]) => `${k} ${v}`).join('; ');

export const metaPolicy = join(policy);
export const headers = {
  // Browsers ignore frame-ancestors in a meta tag, so it is header only.
  'Content-Security-Policy': join({ ...policy, 'frame-ancestors': "'none'" }),
  'Strict-Transport-Security': 'max-age=31536000',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
};
