// Compresses the tent models from the 3D artist into public/models.
// Usage: npm run models -- "<folder with the source .glb files>"
//
// The source files are about 10 MB each, almost all of it 2048 px PNG textures.
// WebP textures and meshopt geometry bring them down to a size a web page can load.
// Simplify, join and flatten stay off: the app finds the fabric, leg and mechanism
// nodes by name and draws the print through the fabric UVs, so both must survive.
import { spawnSync } from 'node:child_process'
import { statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const MODELS = {
  'Tent_5_5.glb': 'tent-5x5.glb',
  'Tent 6.5_6.5.glb': 'tent-6.5x6.5.glb',
  'Tent_8_8.glb': 'tent-8x8.glb',
}

const sourceDir = process.argv[2]
if (!sourceDir) {
  console.error('Pass the folder that holds the source .glb files.')
  process.exit(1)
}

const cli = fileURLToPath(new URL('../node_modules/@gltf-transform/cli/bin/cli.js', import.meta.url))
const outDir = fileURLToPath(new URL('../public/models/', import.meta.url))
const mb = (file) => (statSync(file).size / 1024 / 1024).toFixed(2)

for (const [source, target] of Object.entries(MODELS)) {
  const input = join(sourceDir, source)
  const output = join(outDir, target)
  const run = spawnSync(
    process.execPath,
    [
      cli, 'optimize', input, output,
      '--compress', 'meshopt',
      '--texture-compress', 'webp',
      '--simplify', 'false',
      '--join', 'false',
      '--flatten', 'false',
      '--instance', 'false',
      '--palette', 'false',
    ],
    { stdio: 'inherit' },
  )
  if (run.status !== 0) process.exit(run.status ?? 1)
  console.log(`${target}: ${mb(input)} MB -> ${mb(output)} MB`)
}
