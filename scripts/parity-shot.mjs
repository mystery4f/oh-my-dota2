#!/usr/bin/env node
/**
 * 一侧一图：把原型页与真面板页各截一张，1280 宽、指定高度。
 *
 * 为什么要有这个脚本：`docs/PARITY-panel-v3.md` 的验收要求每页两张截图，
 * 而通过 MCP 一次一张、每张 35–75 秒（实测），12 页两侧 ≈ 24 次往返、十几分钟。
 * 换个方式：用本机已装好的 Edge / Chrome 无头模式跑 `--screenshot`，
 * 每张 6 秒上下，而且不需要给仓库添一个 playwright 依赖，也不用下载浏览器。
 *
 * 用法：
 *   npm run parity:shot -- packs                 # 两侧各一张
 *   npm run parity:shot -- packs helm --height=1200
 *   npm run parity:shot -- read --only=real      # 只截真面板
 *
 * 前提：`npm run panel:preview` 起着（5199）。真面板在 `npm run dev` 的 5173 里
 * 浏览器打开是全黑的——页面没有 window.api，什么也读不到，别拿那个地址截图。
 *
 * 输出：`.tmp/shots/<page>-<real|proto>.png`；`.tmp/` 不进仓库。
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { connect } from 'node:net'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const BROWSERS = [
  process.env.PARITY_BROWSER,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'
].filter(Boolean)

function flag(name, fallback) {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`))
  return hit ? hit.slice(name.length + 3) : fallback
}

const height = Number(flag('height', '1700'))
const only = flag('only', 'both')
const budget = flag('budget', '4000')
const outDir = resolve(ROOT, flag('out', '.tmp/shots'))
const base = flag('base', 'http://localhost:5199')
const pages = process.argv.slice(2).filter((a) => !a.startsWith('--'))

const browser = BROWSERS.find((p) => existsSync(p))
if (!browser) {
  console.error('找不到浏览器：Edge 与 Chrome 都没在默认路径上。用 PARITY_BROWSER=<exe 路径> 指定。')
  process.exit(1)
}

if (pages.length === 0) {
  console.error('用法：npm run parity:shot -- <page> [更多页…] [--height=1700] [--only=real|proto]')
  process.exit(1)
}

/** 只探一下端口通不通，不发 HTTP 请求：eslint 的 Node 环境没声明 fetch / AbortSignal。 */
function portOpen(url) {
  const { port, hostname } = new URL(url)
  return new Promise((done) => {
    const socket = connect({ host: hostname, port: Number(port) })
    socket.setTimeout(1500)
    socket.once('connect', () => {
      socket.destroy()
      done(true)
    })
    socket.once('timeout', () => {
      socket.destroy()
      done(false)
    })
    socket.once('error', () => done(false))
  })
}

if (!(await portOpen(base))) {
  console.error(`连不上 ${base}：先开另一个终端跑 npm run panel:preview`)
  process.exit(1)
}

mkdirSync(outDir, { recursive: true })

/** 两侧的地址不一样：真面板走 ?s=<section>，原型走 preview.html?screen=<id>；&n= 强制重载。 */
function urlOf(side, page, stamp) {
  return side === 'real'
    ? `${base}/?s=${page}&n=${stamp}`
    : `${base}/src/prototype/preview.html?screen=${page}&n=${stamp}`
}

const failures = []
for (const page of pages) {
  for (const side of only === 'both' ? ['proto', 'real'] : [only]) {
    const file = join(outDir, `${page}-${side}.png`)
    const started = Date.now()
    const run = spawnSync(
      browser,
      [
        '--headless=new',
        '--disable-gpu',
        '--hide-scrollbars',
        '--force-device-scale-factor=1',
        `--window-size=1280,${height}`,
        `--virtual-time-budget=${budget}`,
        `--screenshot=${file}`,
        urlOf(side, page, Date.now())
      ],
      { stdio: 'pipe', timeout: 60_000 }
    )
    const seconds = ((Date.now() - started) / 1000).toFixed(1)
    const bytes = existsSync(file) ? statSync(file).size : 0
    if (run.status !== 0 || bytes < 1024) {
      const why = run.error ? run.error.message : `exit ${run.status}，${bytes} 字节`
      failures.push(`${page}-${side}：${why}`)
      console.error(`✕ ${page.padEnd(10)} ${side.padEnd(5)} ${seconds}s  ${why}`)
      continue
    }
    console.log(`✓ ${page.padEnd(10)} ${side.padEnd(5)} ${seconds}s  ${(bytes / 1024).toFixed(0)} KB  ${file}`)
  }
}

if (failures.length > 0) {
  console.error(`\n${failures.length} 张没截成：`)
  for (const line of failures) console.error(`  - ${line}`)
  process.exit(1)
}
