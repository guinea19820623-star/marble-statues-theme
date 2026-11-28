// Rebuilds every statue's three pictures and packs them into ../hooks.
// Needs the maps from maps.py in data/<name> (see tools/README.md); DATA_DIR overrides that folder.
// Usage: node tools/build.js
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process')
const statues = JSON.parse(fs.readFileSync(path.join(__dirname, 'statues.json'), 'utf8'))
const data = process.env.DATA_DIR || path.join(__dirname, '..', 'data'), out = path.join(__dirname, '..', 'out')
for (const [name, s] of Object.entries(statues)) {
  if (name.startsWith('_')) continue
  const env = { ...process.env, STATUE_MAP: path.join(data, name), STATUE_NAME: name }
  for (const [k, v] of Object.entries(s.env)) env[k] = String(v)
  const r = spawnSync(process.execPath, [path.join(__dirname, 'animate.js'), out], { env, stdio: 'inherit' })
  if (r.status !== 0) process.exit(r.status ?? 1)
}
require('./pack.js')
