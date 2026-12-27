// Edit this file to change skills, certifications and projects.
const O = 'Octaura', D = 'DASH Financial Technologies', S = 'Scoutfy';

export const skills = [
  ['Languages', [
    ['Python', [[D, 'Built and maintained the automation frameworks']]],
    ['TypeScript', [[O, 'Built the end-to-end testing framework']]],
    ['JavaScript'], ['Java'], ['C++'], ['SQL']]],
  ['Testing and automation', [
    ['Playwright', [[O, 'Raised end-to-end coverage by 35%']]],
    ['PyTest', [[O, 'Validated the FIX engine end to end']]],
    ['Selenium', [[S, 'Extracted data at scale']]],
    ['Cucumber'], ['Postman'], ['Artillery'], ['Zephyr'], ['TestRail']]],
  ['CI/CD, cloud and infrastructure', [
    ['GitHub Actions', [[O, 'Put automated tests in the release pipeline']]],
    ['Docker', [[O, 'Ran tests in the release pipeline'], [D, 'Made test environments reproducible']]],
    ['Octopus Cloud', [[D, 'Added quality checks to deployments']]],
    ['AWS', [[O, 'Validated deployment readiness']]],
    ['AWS EC2'], ['AWS S3'], ['GCP']]],
  ['Observability and diagnostics', [
    ['Grafana', [[O, 'Monitored systems and investigated failures']]],
    ['Elasticsearch', [[D, 'Analyzed logs and triaged failures']]],
    ['Wireshark'], ['Redis']]],
  ['Protocols and security', [
    ['FIX Protocol', [[O, 'Led validation of the FIX engine'], [D, 'Built test harnesses for FIX sessions']]],
    ['Swagger'], ['Burp Suite'], ['Nmap'], ['SQLMap'], ['PuTTY']]],
  ['Operating systems', [['Ubuntu'], ['Debian'], ['Kali Linux'], ['macOS'], ['Windows']]],
];

const claude = (id) => `https://academy.claude.com/verify/${id}`;
const coursera = (path) => `https://www.coursera.org/account/accomplishments/${path}`;
export const certifications = [
  { name: 'Claude Code 101', issuer: 'Anthropic, Claude Academy', date: 'Dec 2026', url: claude('ab821e4e30f387d285fe8f8e9697c380') },
  { name: 'Claude 101', issuer: 'Anthropic, Claude Academy', date: 'Dec 2026', url: claude('228729172aad5dcce92f72031fe151ab') },
  { name: 'AI Fluency: Framework and Foundations', issuer: 'Anthropic, Claude Academy', date: 'Dec 2026', url: claude('77bc35b0e65921a2973b9b64daf3f6da') },
  { name: 'Ethical Hacking Foundations', issuer: 'Packt', date: 'Jan 2025', url: coursera('verify/IU9HFK4Q0Q5U') },
  { name: 'Using Python to Interact with the Operating System', issuer: 'Google', date: 'Sep 2023', url: coursera('certificate/NPVQ8JVGL4JH') },
  { name: 'Crash Course on Python', issuer: 'Google', date: 'Jun 2023', url: coursera('certificate/HY6EZEDWHSXR') },
  { name: 'Introduction to Git and GitHub', issuer: 'Google' },
  { name: 'Troubleshooting and Debugging Techniques', issuer: 'Google' },
  { name: 'Building the Classic Snake Game with Python', issuer: 'LinkedIn Learning', date: 'Nov 2021' },
  // The old lynda.com credential pages for the next two now return 404, so they have no link.
  { name: 'Python Automation and Testing', issuer: 'LinkedIn', date: 'Jun 2020' },
  { name: 'Building a Personal Portfolio with Django', issuer: 'LinkedIn' },
];

// Add projects as { name, summary, url } and they appear in the Projects section.
export const projects = [];

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
export const render = {
  skills: () => skills.map(([group, items]) => `
    <div class="skill-group"><h3>${esc(group)}</h3><ul>${items.map(([n]) =>
      `<li><button type="button" class="skill" aria-pressed="false" data-skill="${esc(n)}">${esc(n)}</button></li>`).join('')}</ul></div>`).join(''),
  certs: () => certifications.map((c) => {
    const inner = `<span class="cert-issuer">${esc(c.issuer)}</span><h3>${esc(c.name)}</h3>
      <span class="cert-foot"><span>${c.date ? esc(c.date) : ''}</span>${c.url ? '<span class="cert-go">View credential</span>' : ''}</span>`;
    return `<li>${c.url ? `<a class="cert" href="${c.url}" target="_blank" rel="noopener">${inner}</a>` : `<div class="cert">${inner}</div>`}</li>`;
  }).join(''),
  projects: () => projects.length
    ? `<ul class="projects">${projects.map((p) => `<li><h3><a href="${esc(p.url)}">${esc(p.name)}</a></h3><p>${esc(p.summary)}</p></li>`).join('')}</ul>`
    : `<div class="progress">
      <svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true">
        <circle cx="32" cy="32" r="27" class="ring"/><circle cx="32" cy="32" r="27" class="arc"/>
        <path class="mark" fill-rule="evenodd" d="M19 14h26v4h-2v31H21V18h-2zM25.500 49h4.500V36q0-3-2.250-5-2.250 2-2.250 5zM34 49h4.500V36q0-3-2.250-5-2.250 2-2.250 5z"/>
      </svg>
      <p>In progress</p>
    </div>`,
};
