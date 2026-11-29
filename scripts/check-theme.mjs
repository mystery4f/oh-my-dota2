#!/usr/bin/env node
/**
 * 色板漂移检查：真面板的 CSS 变量必须还是原型定稿里那几个颜色。
 *
 * 为什么要有这个脚本：`docs/PARITY-panel-v3.md` 比的是行数和控件数，看不见颜色。
 * 2026-11-29 那一轮对齐，12 页的表全绿，面板却还是暖黑底 + 橙主色——原型是冷蓝黑 + 薄荷绿，
 * 差异是老板眼睛发现的。行数能数，颜色数不出来，那就要一条命令。
 *
 * 比的是「同一件事在两个文件里是不是同一个值」，不是审美：
 * - 原型的令牌表 `src/renderer/src/prototype/shell/tokens.ts` 是视觉定稿，值写死成 hex。
 * - 真面板的色板在 `src/renderer/src/styles.css` 的 `:root` 里，值是 HSL 三元组。
 * 这里把 HSL 换成 RGB，按通道比，容差 6——允许为对比度微调，不允许换一个颜色。
 *
 * 不比的：`warn` / `info`（原型只在原型里用，真面板靠页面里的字面 amber / 蓝，
 * 没有变量可对）；`line`（原型是半透明白，CSS 是实色 HSL，只能比个大概，比了会误报）。
 */
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const TOKENS = join(ROOT, 'src/renderer/src/prototype/shell/tokens.ts')
const STYLES = join(ROOT, 'src/renderer/src/styles.css')

/** 通道容差：为对比度微调留的余量，不是换色的许可。 */
const TOLERANCE = 6

/** 原型令牌 → CSS 变量。一个令牌对多个变量的，每个变量都比，因为「绿只表示一件事」靠它们一致。 */
const PAIRS = [
  { token: 'bg', vars: ['--background'], what: '页面底' },
  { token: 'card', vars: ['--card'], what: '卡片' },
  { token: 'text', vars: ['--foreground'], what: '正文' },
  { token: 'dim', vars: ['--muted-foreground'], what: '次级文字' },
  { token: 'accent', vars: ['--primary', '--accent', '--ring'], what: '选中 / 主操作 / 正常' },
  { token: 'danger', vars: ['--destructive'], what: '坏了' }
]

function hexToRgb(hex) {
  const n = hex.replace('#', '')
  return [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16))
}

function hslToRgb(hsl) {
  const [h, s, l] = hsl
    .replace(/%/g, '')
    .split(/\s+/)
    .filter(Boolean)
    .map(Number)
  const sat = s / 100
  const lig = l / 100
  const a = sat * Math.min(lig, 1 - lig)
  const f = (n) => {
    const k = (n + h / 30) % 12
    return Math.round(255 * (lig - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
  }
  return [f(0), f(8), f(4)]
}

const tokensSrc = readFileSync(TOKENS, 'utf8')
const tokens = new Map()
for (const m of tokensSrc.matchAll(/^\s{2}(\w+):\s*'(#[0-9a-fA-F]{6})'/gm)) {
  tokens.set(m[1], m[2].toLowerCase())
}

const stylesSrc = readFileSync(STYLES, 'utf8')
const rootBlock = stylesSrc.slice(stylesSrc.indexOf(':root {'), stylesSrc.indexOf('}', stylesSrc.indexOf(':root {')))
const vars = new Map()
for (const m of rootBlock.matchAll(/(--[\w-]+):\s*([0-9.]+)\s+([0-9.]+)%\s+([0-9.]+)%\s*;/g)) {
  vars.set(m[1], [m[2], m[3], m[4]].join(' '))
}

const rows = []
const problems = []

for (const pair of PAIRS) {
  const tokenHex = tokens.get(pair.token)
  if (!tokenHex) {
    problems.push(`tokens.ts 里找不到 \`${pair.token}\`：原型色板改了名字，这个脚本要跟着改`)
    continue
  }
  const want = hexToRgb(tokenHex)
  for (const name of pair.vars) {
    const hsl = vars.get(name)
    if (!hsl) {
      problems.push(`styles.css 里找不到 \`${name}\`：变量被改名或搬走，这个脚本要跟着改`)
      continue
    }
    const got = hslToRgb(hsl)
    const worst = Math.max(...want.map((v, i) => Math.abs(v - got[i])))
    const hex = `#${got.map((v) => v.toString(16).padStart(2, '0')).join('')}`
    rows.push({ what: pair.what, name, want: tokenHex, got: hex, worst, ok: worst <= TOLERANCE })
    if (worst > TOLERANCE) problems.push(`${name}：原型 ${tokenHex}，面板 ${hex}（差 ${worst}，容差 ${TOLERANCE}）`)
  }
}

const report = process.argv.includes('--report')
if (report) {
  console.log('| 含义 | 变量 | 原型 | 面板 | 最大通道差 |')
  console.log('| --- | --- | --- | --- | --- |')
  for (const r of rows) console.log(`| ${r.what} | \`${r.name}\` | ${r.want} | ${r.got} | ${r.worst} |`)
}

if (problems.length > 0) {
  console.error('色板漂移：面板的颜色与原型定稿（src/renderer/src/prototype/shell/tokens.ts）对不上')
  for (const line of problems) console.error(`  - ${line}`)
  console.error('要么改 src/renderer/src/styles.css 的变量，要么改本脚本的映射并写清为什么。')
  process.exit(1)
}

if (!report) console.log(`色板一致：${rows.length} 个变量对上原型的 ${PAIRS.length} 个令牌`)
