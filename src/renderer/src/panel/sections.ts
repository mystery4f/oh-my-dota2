/**
 * 面板 v2 的分区表：侧边栏、路由、搜索索引都只认这一份。
 * 加一页 = 这里加一行 + panel-app.tsx 里加一个 case。
 */
export const SECTIONS = [
  { id: 'overview', title: '总览', hint: '四种链路的当前状态' },
  { id: 'helm', title: '驾驶室', hint: '一屏看现在该干什么：抬头事实 + 要办的事 + 三个动作 + 谁在说话' },
  { id: 'engine', title: '翻译引擎', hint: '模型服务与试验台' },
  { id: 'voice', title: '音色训练', hint: '两腿各自开训，跑完注册成音色包' },
  { id: 'packs', title: '音色包', hint: '装包、选音色、参考音频与本地服务，都在这' },
  { id: 'asr', title: '识别训练', hint: '录音、打包、微调、换模，一条链路' },
  { id: 'talk', title: '对讲', hint: '我说给别人听' },
  { id: 'chatout', title: '直发', hint: '打字发进聊天框' },
  { id: 'read', title: '朗读', hint: '我听别人说：把对局里新来的聊天念出来，打团时眼睛不用离开战场' },
  { id: 'overlay', title: '浮层', hint: '对局里贴在屏幕上的译文条：只改视觉，不影响翻译。锁定时几何冻住且点击穿透，想拖动先解锁' },
  { id: 'hotkeys', title: '热键', hint: '面板与动作键' },
  { id: 'about', title: '关于', hint: '版本与更新' }
] as const

export type SectionId = (typeof SECTIONS)[number]['id']

export const DEFAULT_SECTION: SectionId = 'overview'

/** 侧边栏分组：对局三页在前，系统三页在后，总览与关于各占一头。 */
export const SECTION_GROUPS: { label: string; ids: SectionId[] }[] = [
  { label: '对局', ids: ['helm', 'talk', 'chatout', 'read', 'overlay'] },
  { label: '系统', ids: ['engine', 'voice', 'packs', 'asr', 'hotkeys'] }
]

export function isSectionId(value: string | null): value is SectionId {
  return SECTIONS.some((s) => s.id === value)
}
