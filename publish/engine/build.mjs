// Builds the npm package from the engine's own source in packages/engine/src,
// which stays unchanged (scripts/check-engine-unchanged.sh guards it).
// 1. tsc emits JavaScript and type declarations into dist/.
// 2. Relative imports get explicit extensions ("./engine" -> "./engine.js",
//    "./storage" -> "./storage/index.js"), so the package also runs in Node's
//    own ESM loader, not only in bundlers.
import { execFileSync } from "node:child_process"
import { existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const here = dirname(fileURLToPath(import.meta.url))
const dist = join(here, "dist")
const tsc = resolve(here, "../../packages/engine/node_modules/.bin/tsc")

rmSync(dist, { recursive: true, force: true })
execFileSync(tsc, ["-p", join(here, "tsconfig.build.json")], { stdio: "inherit" })

const files = (dir) => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f)
  return statSync(p).isDirectory() ? files(p) : [p]
})

const spec = /(\bfrom\s+|\bimport\s*\(\s*|\bimport\s+)(["'])(\.{1,2}\/[^"']*)\2/g
for (const file of files(dist).filter((f) => f.endsWith(".js") || f.endsWith(".d.ts"))) {
  const text = readFileSync(file, "utf8")
  const fixed = text.replace(spec, (match, lead, quote, path) => {
    if (/\.(js|mjs|cjs|json)$/.test(path)) return match
    const target = resolve(dirname(file), path)
    const withExt = existsSync(`${target}.js`) || existsSync(`${target}.d.ts`) ? `${path}.js` : `${path}/index.js`
    return `${lead}${quote}${withExt}${quote}`
  })
  if (fixed !== text) writeFileSync(file, fixed)
}
console.log(`built ${files(dist).length} files into dist/`)
