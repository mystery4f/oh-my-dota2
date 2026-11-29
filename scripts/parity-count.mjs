// 原型 → 真面板对齐（docs/PARITY-panel-v3.md）的计数脚本：从两边源码数出每页的 Row 与控件数，只读，不改任何文件。
// 口径：Row = `<Row` 出现次数；控件 = 交互组件标签出现次数（不含 Pill / StatusPill 这类状态标记）；
// 原生 = `<input` `<select` `<textarea` `<button` 出现次数。都是源码里的标签次数，不是渲染后的个数
//（写在 map 里的一个标签会渲染成 N 个），所以只用来比「量级」，逐条的差以截图为准。
import { readFileSync } from 'node:fs'

const real = 'src/renderer/src/panel/pages/'
const proto = 'src/renderer/src/prototype/shell/pages/'

const REAL_CTL = ['Toggle', 'Button', 'Input', 'Select', 'HotkeyBox', 'TextField', 'Checkbox', 'Record', 'TextArea', 'Textarea']
const PROTO_CTL = ['Toggle', 'Chips', 'SelectBox', 'SelectBoxInline', 'Slider', 'Btn', 'HotkeyBox', 'TextField', 'Checkbox', 'Select']
const CTLS = new Set([...REAL_CTL, ...PROTO_CTL])
const NATIVE = /<(input|select|textarea|button)\b/g

const count = (s) => {
  const tags = [...s.matchAll(/<([A-Z][A-Za-z0-9_]*)/g)].map((m) => m[1])
  const rows = tags.filter((t) => t === 'Row').length
  const ctl = tags.filter((t) => CTLS.has(t)).length
  const native = [...s.matchAll(NATIVE)].length
  return { rows, ctl, native }
}

const PAGES = [
  ['helm', 'helm.tsx', 'helm.tsx'],
  ['overview', 'overview.tsx', 'overview.tsx'],
  ['talk', 'talk.tsx', 'talk.tsx'],
  ['read', 'read.tsx', 'read.tsx'],
  ['overlay', 'overlay.tsx', 'overlay.tsx'],
  ['chatout', 'chatout.tsx', 'chatout.tsx'],
  ['engine', 'engine.tsx', 'engine.tsx'],
  ['voice', 'voice-train.tsx', 'voice.tsx'],
  ['packs', 'packs.tsx', 'packs.tsx'],
  ['asr', 'asr-train.tsx', 'asr.tsx'],
  ['hotkeys', 'hotkeys.tsx', 'hotkeys.tsx'],
  ['about', 'about.tsx', 'about.tsx'],
]

const fmt = (c) => `${c.rows} / ${c.ctl} / ${c.native}`
if (process.argv.includes('--md')) {
  console.log('| 页 | 真面板文件（行数） | 原型文件（行数） | 真面板 Row / 控件 / 原生 | 原型 Row / 控件 / 原生 |')
  console.log('| --- | --- | --- | --- | --- |')
  for (const [id, r, p] of PAGES) {
    const rs = readFileSync(real + r, 'utf8')
    const ps = readFileSync(proto + p, 'utf8')
    const rc = count(rs)
    const pc = count(ps)
    const lines = (s) => s.split('\n').length
    console.log(`| ${id} | \`panel/pages/${r}\`（${lines(rs)} 行） | \`prototype/shell/pages/${p}\`（${lines(ps)} 行） | ${fmt(rc)} | ${fmt(pc)} |`)
  }
} else if (process.argv.includes('--labels')) {
  for (const [id, r, p] of PAGES) {
    const rs = readFileSync(real + r, 'utf8')
    const ps = readFileSync(proto + p, 'utf8')
    const labels = (s) => [...s.matchAll(/<(?:Row|Group|Card|SectionTitle)\b[^>]*?label="([^"]+)"/gs)].map((m) => m[1])
    console.log(`# ${id}\nreal : ${labels(rs).join(' | ')}\nproto: ${labels(ps).join(' | ')}\n`)
  }
} else {
  for (const [id, r, p] of PAGES) {
    const rc = count(readFileSync(real + r, 'utf8'))
    const pc = count(readFileSync(proto + p, 'utf8'))
    console.log(id.padEnd(9), 'real', fmt(rc).padEnd(12), '| proto', fmt(pc))
  }
}
