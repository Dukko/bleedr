#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SEMVER_RE = /^(\d+)\.(\d+)\.(\d+)$/
const INT_RE = /^\d+$/

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8')
}

function write(rel, content) {
  fs.writeFileSync(path.join(ROOT, rel), content, 'utf8')
}

function fail(msg) {
  console.error(`error: ${msg}`)
  process.exit(1)
}

function parseSemver(v) {
  const m = String(v ?? '').trim().match(SEMVER_RE)
  if (!m) fail(`invalid SemVer version: "${v}" (expected X.Y.Z)`)
  return [Number(m[1]), Number(m[2]), Number(m[3])]
}

function parseBuild(b) {
  const s = String(b ?? '').trim()
  if (!INT_RE.test(s) || Number(s) < 1) {
    fail(`invalid build number: "${b}" (expected positive integer)`)
  }
  return Number(s)
}

function replaceExactly(content, regex, replacement, label, minCount = 1) {
  const flags = regex.flags.includes('g') ? regex.flags : `${regex.flags}g`
  const count = [...content.matchAll(new RegExp(regex.source, flags))].length
  if (count < minCount) {
    fail(`pattern not found (expected >=${minCount}, found ${count}) in ${label}`)
  }
  const next = content.replace(regex, replacement)
  return { next, count }
}

function inspectAll() {
  const pkg = JSON.parse(read('package.json'))
  const appJson = JSON.parse(read('app.json'))
  const cfPkg = JSON.parse(read('cloudflare/package.json'))
  const infoPlist = read('ios/Bleedr/Info.plist')
  const pbxproj = read('ios/Bleedr.xcodeproj/project.pbxproj')
  const workerJs = read('cloudflare/src/worker.js')
  const collectorMjs = read('collector/server.mjs')
  const versionBlood = read('src/version.blood')

  const plistShort = infoPlist.match(/<key>CFBundleShortVersionString<\/key>\s*<string>([^<]+)<\/string>/)?.[1] ?? null
  const plistBuild = infoPlist.match(/<key>CFBundleVersion<\/key>\s*<string>([^<]+)<\/string>/)?.[1] ?? null

  const pbxVersions = [...pbxproj.matchAll(/MARKETING_VERSION\s*=\s*([^;]+);/g)].map((m) => m[1].trim())
  const pbxBuilds = [...pbxproj.matchAll(/CURRENT_PROJECT_VERSION\s*=\s*([^;]+);/g)].map((m) => m[1].trim())

  const workerVer = workerJs.match(/serverInfo:\s*\{\s*name:\s*'bleedr-mcp',\s*version:\s*'([^']+)'\s*\}/)?.[1] ?? null
  const collectorVer = collectorMjs.match(/serverInfo:\s*\{\s*name:\s*'bleedr-mcp',\s*version:\s*'([^']+)'\s*\}/)?.[1] ?? null

  const bloodVer = versionBlood.match(/pub const APP_VERSION:\s*str\s*=\s*"([^"]+)"/)?.[1] ?? null
  const bloodBuild = versionBlood.match(/pub const APP_BUILD:\s*str\s*=\s*"([^"]+)"/)?.[1] ?? null

  return {
    version: pkg.version,
    build: String(appJson.expo?.ios?.buildNumber ?? ''),
    targets: [
      { file: 'package.json', versions: [pkg.version], builds: [] },
      { file: 'app.json', versions: [appJson.expo?.version ?? null], builds: [String(appJson.expo?.ios?.buildNumber ?? '')] },
      { file: 'ios/Bleedr/Info.plist', versions: [plistShort], builds: [plistBuild] },
      { file: 'ios/Bleedr.xcodeproj/project.pbxproj', versions: pbxVersions, builds: pbxBuilds },
      { file: 'cloudflare/package.json', versions: [cfPkg.version], builds: [] },
      { file: 'cloudflare/src/worker.js', versions: [workerVer], builds: [] },
      { file: 'collector/server.mjs', versions: [collectorVer], builds: [] },
      { file: 'src/version.blood', versions: [bloodVer], builds: [bloodBuild] },
    ],
  }
}

function cmdCheck() {
  const state = inspectAll()
  const expectedVer = state.version
  const expectedBuild = state.build
  let mismatches = 0

  for (const t of state.targets) {
    const verOk = t.versions.length > 0 && t.versions.every((v) => v === expectedVer)
    const buildOk = t.builds.length === 0 || t.builds.every((b) => b === expectedBuild)
    const verStr = t.versions.join(', ')
    const buildStr = t.builds.length > 0 ? ` (build ${t.builds.join(', ')})` : ''
    const ok = verOk && buildOk
    if (!ok) mismatches += 1
    console.log(`${ok ? 'OK  ' : 'DIFF'}  ${t.file.padEnd(40)} ${verStr}${buildStr}`)
  }

  if (mismatches > 0) {
    console.error(`\nversion drift detected: ${mismatches} target(s) do not match ${expectedVer} (build ${expectedBuild})`)
    process.exit(1)
  }
  console.log(`\nAll 8 version targets match ${expectedVer} (build ${expectedBuild})`)
}

function applyVersion(nextVersion, nextBuild, dryRun) {
  const updates = []

  // 1. package.json
  {
    const file = 'package.json'
    const src = read(file)
    const { next } = replaceExactly(
      src,
      /("version"\s*:\s*)"[^"]+"/,
      `$1"${nextVersion}"`,
      file
    )
    updates.push({ file, next })
  }

  // 2. app.json
  {
    const file = 'app.json'
    let src = read(file)
    src = replaceExactly(src, /("version"\s*:\s*)"[^"]+"/, `$1"${nextVersion}"`, `${file} (version)`).next
    src = replaceExactly(src, /("buildNumber"\s*:\s*)"[^"]+"/, `$1"${nextBuild}"`, `${file} (buildNumber)`).next
    updates.push({ file, next: src })
  }

  // 3. ios/Bleedr/Info.plist
  {
    const file = 'ios/Bleedr/Info.plist'
    let src = read(file)
    src = replaceExactly(
      src,
      /(<key>CFBundleShortVersionString<\/key>\s*<string>)[^<]+(<\/string>)/,
      `$1${nextVersion}$2`,
      `${file} (CFBundleShortVersionString)`
    ).next
    src = replaceExactly(
      src,
      /(<key>CFBundleVersion<\/key>\s*<string>)[^<]+(<\/string>)/,
      `$1${nextBuild}$2`,
      `${file} (CFBundleVersion)`
    ).next
    updates.push({ file, next: src })
  }

  // 4. ios/Bleedr.xcodeproj/project.pbxproj
  {
    const file = 'ios/Bleedr.xcodeproj/project.pbxproj'
    let src = read(file)
    src = replaceExactly(
      src,
      /(MARKETING_VERSION\s*=\s*)[^;]+(;)/g,
      `$1${nextVersion}$2`,
      `${file} (MARKETING_VERSION)`,
      2
    ).next
    src = replaceExactly(
      src,
      /(CURRENT_PROJECT_VERSION\s*=\s*)[^;]+(;)/g,
      `$1${nextBuild}$2`,
      `${file} (CURRENT_PROJECT_VERSION)`,
      2
    ).next
    updates.push({ file, next: src })
  }

  // 5. cloudflare/package.json
  {
    const file = 'cloudflare/package.json'
    const src = read(file)
    const { next } = replaceExactly(
      src,
      /("version"\s*:\s*)"[^"]+"/,
      `$1"${nextVersion}"`,
      file
    )
    updates.push({ file, next })
  }

  // 6. cloudflare/src/worker.js
  {
    const file = 'cloudflare/src/worker.js'
    const src = read(file)
    const { next } = replaceExactly(
      src,
      /(serverInfo:\s*\{\s*name:\s*'bleedr-mcp',\s*version:\s*')[^']+('\s*\})/,
      `$1${nextVersion}$2`,
      file
    )
    updates.push({ file, next })
  }

  // 7. collector/server.mjs
  {
    const file = 'collector/server.mjs'
    const src = read(file)
    const { next } = replaceExactly(
      src,
      /(serverInfo:\s*\{\s*name:\s*'bleedr-mcp',\s*version:\s*')[^']+('\s*\})/,
      `$1${nextVersion}$2`,
      file
    )
    updates.push({ file, next })
  }

  // 8. src/version.blood
  {
    const file = 'src/version.blood'
    let src = read(file)
    src = replaceExactly(
      src,
      /(pub const APP_VERSION:\s*str\s*=\s*")[^"]+(")/,
      `$1${nextVersion}$2`,
      `${file} (APP_VERSION)`
    ).next
    src = replaceExactly(
      src,
      /(pub const APP_BUILD:\s*str\s*=\s*")[^"]+(")/,
      `$1${nextBuild}$2`,
      `${file} (APP_BUILD)`
    ).next
    updates.push({ file, next: src })
  }

  for (const u of updates) {
    if (!dryRun) write(u.file, u.next)
    console.log(`${dryRun ? 'WOULD UPDATE' : 'UPDATED     '}  ${u.file}`)
  }
  console.log(`\n${dryRun ? 'Would bump' : 'Bumped'} all 8 targets to ${nextVersion} (build ${nextBuild})`)
}

function usage() {
  console.log(`Usage:
  node scripts/bump-version.mjs check
  node scripts/bump-version.mjs patch [--dry-run]
  node scripts/bump-version.mjs minor [--dry-run]
  node scripts/bump-version.mjs major [--dry-run]
  node scripts/bump-version.mjs build [--dry-run]
  node scripts/bump-version.mjs set <X.Y.Z> [build] [--dry-run]`)
}

const rawArgs = process.argv.slice(2)
const dryRun = rawArgs.includes('--dry-run')
const args = rawArgs.filter((a) => a !== '--dry-run')
const cmd = args[0]

if (!cmd || cmd === '-h' || cmd === '--help') {
  usage()
  process.exit(0)
}

if (cmd === 'check') {
  cmdCheck()
  process.exit(0)
}

const current = inspectAll()
const [maj, min, pat] = parseSemver(current.version)
const curBuild = parseBuild(current.build)

let nextVersion = current.version
let nextBuild = curBuild + 1

switch (cmd) {
  case 'patch':
    nextVersion = `${maj}.${min}.${pat + 1}`
    break
  case 'minor':
    nextVersion = `${maj}.${min + 1}.0`
    break
  case 'major':
    nextVersion = `${maj + 1}.0.0`
    break
  case 'build':
    nextVersion = current.version
    break
  case 'set':
    if (!args[1]) fail('set requires <X.Y.Z>')
    parseSemver(args[1])
    nextVersion = args[1].trim()
    nextBuild = args[2] ? parseBuild(args[2]) : curBuild + 1
    break
  default:
    usage()
    fail(`unknown command: ${cmd}`)
}

applyVersion(nextVersion, nextBuild, dryRun)
