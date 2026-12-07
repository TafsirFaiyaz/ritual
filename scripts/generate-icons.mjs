import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'
import pngToIco from 'png-to-ico'

const root = process.cwd()
const buildDir = join(root, 'build')
const svg = readFileSync(join(buildDir, 'icon.svg'))
const icoSizes = [16, 24, 32, 48, 64, 128, 256]

mkdirSync(buildDir, { recursive: true })

const icoBuffers = await Promise.all(
  icoSizes.map((size) => sharp(svg).resize(size, size).png().toBuffer())
)
const ico = await pngToIco(icoBuffers)
writeFileSync(join(buildDir, 'icon.ico'), ico)

await sharp(svg).resize(1024, 1024).png().toFile(join(buildDir, 'icon.png'))
await sharp(svg).resize(64, 64).png().toFile(join(buildDir, 'tray.png'))

console.log('Ritual icons written to build/icon.ico, build/icon.png and build/tray.png')
