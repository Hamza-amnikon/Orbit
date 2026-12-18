const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const lock = JSON.parse(fs.readFileSync(path.join(root, 'package-lock.json'), 'utf8'));
const canonical = value => JSON.stringify(Object.entries(value || {}).sort(([a], [b]) => a.localeCompare(b)));
for (const field of ['dependencies', 'devDependencies', 'optionalDependencies']) {
  if (canonical(manifest[field]) !== canonical(lock.packages?.['']?.[field])) {
    throw new Error('package.json and package-lock.json do not match: ' + field);
  }
}
const accepts = (rules, value) => !Array.isArray(rules) ||
  (!rules.includes('!' + value) && (!rules.some(rule => !rule.startsWith('!')) || rules.includes(value)));
let checked = 0;
for (const [location, entry] of Object.entries(lock.packages || {})) {
  if (!location) continue;
  const target = path.resolve(root, location);
  if (!target.startsWith(root + path.sep) || !location.startsWith('node_modules/')) {
    throw new Error('Unexpected dependency path in lock file: ' + location);
  }
  if ((!accepts(entry.os, process.platform) || !accepts(entry.cpu, process.arch)) && entry.optional) continue;
  if (entry.link) throw new Error('Linked dependencies need an explicit CI install: ' + location);
  const packageFile = path.join(target, 'package.json');
  if (!fs.existsSync(packageFile)) {
    if (entry.optional) continue;
    throw new Error('Locked dependency is missing: ' + location);
  }
  const installed = JSON.parse(fs.readFileSync(packageFile, 'utf8'));
  if (installed.version !== entry.version) throw new Error('Locked version differs: ' + location);
  checked++;
}
console.log('Verified ' + checked + ' installed dependency versions against package-lock.json.');

const crypto = require('node:crypto');
const stampPath = path.join(root, '.ci', 'dependencies-verified.json');
const fingerprint = {
  lockDigest: crypto.createHash('sha256').update(fs.readFileSync(path.join(root, 'package-lock.json'), 'utf8').replace(/\r\n/g, '\n').trim()).digest('base64'),
  platform: process.platform, arch: process.arch, nodeMajor: process.versions.node.split('.')[0]
};
if (process.argv.includes('--check-cache-stamp')) {
  if (!fs.existsSync(stampPath)) throw new Error('A clean install and successful build are required before cache reuse.');
  const saved = JSON.parse(fs.readFileSync(stampPath, 'utf8'));
  if (Object.keys(fingerprint).some(key => saved[key] !== fingerprint[key])) throw new Error('Dependency cache fingerprint changed; a clean install is required.');
}
if (process.argv.includes('--write-cache-stamp')) {
  fs.mkdirSync(path.dirname(stampPath), { recursive: true });
  fs.writeFileSync(stampPath, JSON.stringify(fingerprint) + '\n');
  console.log('Recorded dependency cache after the successful production build.');
}
