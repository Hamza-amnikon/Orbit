const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const lock = JSON.parse(fs.readFileSync(path.join(root, 'package-lock.json'), 'utf8'));
const names = process.platform === 'win32' ? [
  '@rolldown/binding-win32-' + process.arch + '-msvc',
  '@oxlint/binding-win32-' + process.arch + '-msvc',
  'lightningcss-win32-' + process.arch + '-msvc'
] : [];
const invalid = names.filter(name => {
  if (!lock.packages['node_modules/' + name]) throw new Error('Native dependency is not locked: ' + name);
  return spawnSync(process.execPath, ['-e', 'require(process.argv[1])', name], { cwd: root, encoding: 'utf8' }).status !== 0;
});
if (process.argv.includes('--report')) console.log(JSON.stringify(invalid));
else if (invalid.length) { console.error('Native modules cannot load: ' + invalid.join(', ')); process.exitCode = 1; }
else console.log('Native build modules loaded successfully.');
