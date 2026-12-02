#!/usr/bin/env node
// Keeps the project inside its three non-goals:
//   1. No heavy 3D or WebGL: no 3D/WebGL library in any package.json, and no
//      code that asks a canvas for a WebGL context.
//   2. No long cutscenes or voice acting: no audio files at all (every sound
//      is made in code), and no splash or intro that plays longer than the cap
//      before the person can act.
//   3. No more than four monster types (until the whole loop works).
//
// To break a limit on purpose, change it in LIMITS below, in the same commit
// that needs it, so it is a decision and not an accident.
//
// Run from anywhere:  node scripts/check-scope.mjs [repo-root]
// Exit 0: inside scope. Exit 1: something is out of scope (each problem is listed).

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs"
import { dirname, join, relative, resolve } from "node:path"
import { fileURLToPath } from "node:url"

// ---- The limits. Change these deliberately. ----------------------------------
export const LIMITS = {
  /** The most monster types Study Dungeon may have. */
  maxMonsterTypes: 4,
  /** The longest a splash or intro may play by itself, in milliseconds. */
  maxSplashMs: 2500,
  /** Audio files allowed in the repo. Zero: every sound is made in code. */
  maxAudioFiles: 0,
}

/** Package names (or prefixes ending in "/") that mean 3D or WebGL. */
export const HEAVY_3D_PACKAGES = [
  "three",
  "@react-three/",
  "babylonjs",
  "@babylonjs/",
  "pixi.js",
  "@pixi/",
  "playcanvas",
  "phaser",
  "aframe",
  "regl",
  "ogl",
  "twgl.js",
  "@luma.gl/",
  "deck.gl",
  "@deck.gl/",
]

const AUDIO = /\.(mp3|ogg|oga|wav|m4a|aac|flac|opus|weba|mid|midi)$/i
const CODE = /\.(ts|tsx|js|jsx|mjs|cjs|html|vue|svelte)$/i
const SKIP_DIRS = new Set(["node_modules", ".git", "dist", "build", ".wrangler", ".turbo", "coverage"])
const WEBGL = /getContext\(\s*["'`](?:experimental-)?webgl2?["'`]|\bWebGL2?RenderingContext\b/

/** Every file under dir, skipping dependency and build folders. */
function* walk(dir) {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue
    const path = join(dir, name)
    const stat = statSync(path)
    if (stat.isDirectory()) yield* walk(path)
    else if (stat.isFile()) yield path
  }
}

export function isHeavy3d(name) {
  return HEAVY_3D_PACKAGES.some((p) => (p.endsWith("/") ? name.startsWith(p) : name === p))
}

/** Problems for one package.json text. */
export function heavyDeps(json) {
  const pkg = JSON.parse(json)
  const names = ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies"].flatMap((k) =>
    Object.keys(pkg[k] ?? {}),
  )
  return names.filter(isHeavy3d)
}

/** The setTimeout delays written as numbers or as named constants in a file. */
export function splashDelays(source) {
  const constants = new Map()
  for (const m of source.matchAll(/\bconst\s+([A-Z_][A-Z0-9_]*)\s*=\s*([\d_]+)\b/g)) {
    constants.set(m[1], Number(m[2].replace(/_/g, "")))
  }
  const delays = []
  for (const m of source.matchAll(/setTimeout\([\s\S]*?,\s*([\w_]+)\s*\)/g)) {
    const raw = m[1]
    const value = /^[\d_]+$/.test(raw) ? Number(raw.replace(/_/g, "")) : constants.get(raw)
    if (value !== undefined) delays.push({ raw, value })
  }
  return delays
}

/** How many monster types creatures.ts declares (the CreatureKind union). */
export function monsterTypes(source) {
  const union = /export\s+type\s+CreatureKind\s*=\s*([^\n]+)/.exec(source)
  if (union === null) return null
  return (union[1].match(/"[^"]+"/g) ?? []).length
}

export function checkScope(root) {
  const problems = []
  const files = [...walk(root)]
  const rel = (p) => relative(root, p)
  const self = fileURLToPath(import.meta.url)

  // 1. Heavy 3D or WebGL.
  for (const file of files.filter((f) => f.endsWith("package.json"))) {
    for (const name of heavyDeps(readFileSync(file, "utf8"))) {
      problems.push(`3D/WebGL: ${rel(file)} depends on "${name}".`)
    }
  }
  for (const file of files.filter((f) => CODE.test(f) && resolve(f) !== resolve(self))) {
    if (WEBGL.test(readFileSync(file, "utf8"))) problems.push(`3D/WebGL: ${rel(file)} uses a WebGL context.`)
  }

  // 2. Long cutscenes or voice.
  const audio = files.filter((f) => AUDIO.test(f))
  if (audio.length > LIMITS.maxAudioFiles) {
    for (const file of audio) problems.push(`Audio: ${rel(file)} is an audio file (sound is made in code; limit ${LIMITS.maxAudioFiles}).`)
  }
  const splashes = files.filter((f) => /\/apps\/[^/]+\/src\/.*(Splash|Intro|Cutscene)[^/]*\.tsx?$/.test(f) && !/\.test\./.test(f))
  for (const file of splashes) {
    for (const { raw, value } of splashDelays(readFileSync(file, "utf8"))) {
      if (value > LIMITS.maxSplashMs) {
        problems.push(`Cutscene: ${rel(file)} waits ${value} ms (${raw}); the cap is ${LIMITS.maxSplashMs} ms.`)
      }
    }
  }

  // 3. Monster types.
  const creatures = join(root, "apps/study-dungeon/src/creatures.ts")
  if (!existsSync(creatures)) {
    problems.push("Monsters: apps/study-dungeon/src/creatures.ts not found, so the count cannot be checked.")
  } else {
    const count = monsterTypes(readFileSync(creatures, "utf8"))
    if (count === null) problems.push("Monsters: no `export type CreatureKind = ...` in creatures.ts.")
    else if (count > LIMITS.maxMonsterTypes) {
      problems.push(`Monsters: ${count} monster types in creatures.ts; the limit is ${LIMITS.maxMonsterTypes}.`)
    }
  }

  return { problems, checked: { files: files.length, splashes: splashes.map(rel) } }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve(process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), ".."))
  const { problems, checked } = checkScope(root)
  if (problems.length === 0) {
    console.log(
      `In scope: no 3D/WebGL, no audio files, splashes within ${LIMITS.maxSplashMs} ms (${checked.splashes.length} checked), at most ${LIMITS.maxMonsterTypes} monster types.`,
    )
    process.exit(0)
  }
  console.error("Out of scope:")
  for (const p of problems) console.error(`  error: ${p}`)
  console.error("If this is on purpose, change LIMITS at the top of scripts/check-scope.mjs.")
  process.exit(1)
}
