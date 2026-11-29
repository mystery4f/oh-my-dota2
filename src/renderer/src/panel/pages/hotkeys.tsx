import { useEffect, useState } from 'react'
import { errorMessage } from '@shared/errors'
import {
  HOTKEY_ACTIONS,
  captureKeyClash,
  chordFromKeyEvent,
  findHotkeyConflicts,
  formatAccelerator,
  normalizeHotkeyMap,
  type HotkeyActionId,
  type HotkeyMap,
  type HotkeyVerdict
} from '@shared/hotkeys'
import type { HotkeysResult } from '@shared/ipc'
import { formatEdgeClock, formatHeld, judgeHoldHealth, summarizeHoldEdges, type HoldSelfTest } from '@shared/hold-selftest'
import { Button } from '@/components/ui/button'
import { Group, Panel, Row, StatusPill } from '../components/primitives'
import { useSaveFlash, useSettings } from '../use-settings'

/**
 * 热键页：整张表一起改、一起存（注册也按整表重做）。
 * 录制 / 撞键拦存 / 被占用标注三件事与旧 HotkeyCard 完全一致，
 * 只是行排版换成 v2 的 Row。
 */

const VERDICT_TONE: Record<HotkeyVerdict, 'ready' | 'bad' | 'idle'> = {
  accepted: 'ready',
  rejected: 'bad',
  unbound: 'idle'
}

const VERDICT_TEXT: Record<HotkeyVerdict, string> = {
  accepted: '生效',
  rejected: '被占用',
  unbound: '未绑定'
}

export function HotkeysPage(): React.ReactElement {
  const [state, setState] = useState<HotkeysResult | null>(null)
  const [draft, setDraft] = useState<HotkeyMap>(() => normalizeHotkeyMap({}))
  const [capturing, setCapturing] = useState<HotkeyActionId | null>(null)
  const [pending, setPending] = useState('')
  const [error, setError] = useState<string | null>(null)
  // #95：按住检测的自检快照。只看不写——这一行必须能回答「按住到底还有没有在听」，
  // 所以它读主进程记下的真实边，而不是自己猜热键有没有生效。
  const [hold, setHold] = useState<HoldSelfTest | null>(null)
  useEffect(() => {
    let alive = true
    const tick = async (): Promise<void> => {
      try {
        const next = await window.api.holdSelfTest()
        if (alive) setHold(next)
      } catch {
        // 读不到自检不该让整页报错：面板本身就有一条「注册失败」的出口。
      }
    }
    void tick()
    const timer = setInterval(() => void tick(), 2000)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [])
  const [busy, setBusy] = useState(false)
  // 语音对讲怎么按不在这张表里（表只管键位），单独读写设置，保存即时生效。
  const { settings, update } = useSettings()
  const flash = useSaveFlash()

  useEffect(() => {
    void window.api.getHotkeys().then((next) => {
      setState(next)
      setDraft(mapFromState(next))
    })
  }, [])

  // 录制：监听一次全局按键。捕获阶段拦下，免得按键漏到面板其它控件上。
  useEffect(() => {
    if (!capturing) return
    const onKeyDown = (event: KeyboardEvent): void => {
      event.preventDefault()
      event.stopPropagation()
      if (event.key === 'Escape') {
        setCapturing(null)
        setPending('')
        return
      }
      const chord = chordFromKeyEvent({
        key: event.key,
        ctrlKey: event.ctrlKey,
        altKey: event.altKey,
        shiftKey: event.shiftKey,
        metaKey: event.metaKey
      })
      if (!chord.complete) {
        setPending(chord.pending)
        return
      }
      if (chord.problem === 'need-modifier') {
        setError(`${chord.accelerator} 会抢走游戏里打字，至少加 Ctrl/Alt/Shift/Win 之一`)
        return
      }
      setError(null)
      setDraft((prev) => ({ ...prev, [capturing]: chord.accelerator }))
      setCapturing(null)
      setPending('')
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [capturing])

  const conflicts = findHotkeyConflicts(draft)
  const conflictIds = new Set<HotkeyActionId>(conflicts.flatMap((item) => item.ids))
  const conflictKeys = [...new Set(conflicts.map((item) => item.accelerator))]
  const dirty =
    state !== null &&
    state.actions.some((item) => draft[item.id] !== state.actions.find((each) => each.id === item.id)?.accelerator)

  const save = async (): Promise<void> => {
    setBusy(true)
    setError(null)
    try {
      const next = await window.api.setHotkeys(draft)
      setState(next)
      if (next.error) setError(next.error)
      else setDraft(mapFromState(next))
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const holdView = hold ? judgeHoldHealth(hold) : null
  const holdEdges = hold ? summarizeHoldEdges(hold.edges) : null

  return (
    <Panel>
      <Group label="动作键位">
        {HOTKEY_ACTIONS.map((action) => {
          const accelerator = draft[action.id]
          const current = state?.actions.find((item) => item.id === action.id)
          const saved = current?.accelerator ?? ''
          const changed = accelerator !== saved
          const verdict: HotkeyVerdict | null = conflictIds.has(action.id)
            ? 'rejected'
            : changed
              ? null
              : (current?.verdict ?? 'unbound')
          const isCapturing = capturing === action.id
          return (
            <Row
              key={action.id}
              label={action.label}
              hint={action.hint}
            >
              <Button
                variant={isCapturing ? 'default' : 'outline'}
                size="sm"
                className="w-40 justify-center font-mono text-xs"
                onClick={() => {
                  setCapturing(isCapturing ? null : action.id)
                  setPending('')
                  setError(null)
                }}
              >
                {isCapturing ? (pending || '按下组合键…') : formatAccelerator(accelerator)}
              </Button>
              {/* 生效 / 未绑定不挂 Pill：十行都绿等于没信息，要看的只有撞键、被占用、未保存；没绑的键位框里已经写着。 */}
              {verdict === 'accepted' || verdict === 'unbound' ? null : (
                <StatusPill tone={verdict ? VERDICT_TONE[verdict] : 'idle'}>
                  {conflictIds.has(action.id) ? '撞键' : verdict ? VERDICT_TEXT[verdict] : '未保存'}
                </StatusPill>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setDraft((prev) => ({ ...prev, [action.id]: '' }))}
                title="这个动作不要全局热键（面板按钮仍然可用）"
              >
                不绑
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setDraft((prev) => ({ ...prev, [action.id]: action.defaultAccelerator }))}
              >
                默认
              </Button>
            </Row>
          )
        })}
      </Group>

      <Group label="语音对讲怎么按">
        <Row
          label="按住 / 敲一下"
          hint="按住：按住说完再松开，松开那一刻才触发识别与翻译；敲一下：按一下开始录，再按一下结束。按住模式支持 Alt/Shift 组合键。"
        >
          <Button
            variant={(settings?.voiceCaptureMode ?? 'hold') === 'hold' ? 'default' : 'outline'}
            size="sm"
            onClick={() => void flash.wrap(update({ voiceCaptureMode: 'hold' }))}
          >
            按住
          </Button>
          <Button
            variant={settings?.voiceCaptureMode === 'toggle' ? 'default' : 'outline'}
            size="sm"
            onClick={() => void flash.wrap(update({ voiceCaptureMode: 'toggle' }))}
          >
            敲一下
          </Button>
          {flash.flash ? <span className="text-xs text-muted-foreground">{flash.flash}</span> : null}
          {flash.error ? <span className="text-xs text-destructive">{flash.error}</span> : null}
        </Row>
        {holdView && holdEdges ? (
          <Row label="按住检测" stacked hint={holdView.hint}>
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill tone={holdView.tone}>{holdView.title}</StatusPill>
              {hold?.presence === 'off' ? null : (
                <span className="text-xs text-muted-foreground">
                  按下 {holdEdges.presses} · 松开 {holdEdges.releases}
                  {holdEdges.heldMs === null ? '' : ` · 上次按住 ${formatHeld(holdEdges.heldMs)}`}
                  {holdEdges.lastAt === null ? '' : ` · 最近 ${formatEdgeClock(holdEdges.lastAt)}`}
                </span>
              )}
              {hold && hold.attempts > 0 ? (
                <span className="text-xs text-amber-300">正在重开（第 {hold.attempts} 次）</span>
              ) : null}
            </div>
          </Row>
        ) : null}
        {captureKeyClash(settings?.hotkeys?.voiceCapture ?? '', settings?.ttsSpeakKey ?? '') ? (
          <Row label="键位冲突">
            <p className="text-xs text-destructive">
              录音键和说话键都是 {settings?.hotkeys?.voiceCapture}——替按说话键的播报会被当成你的输入，
              录进自己的播报再触发播报。改掉其中一处。
            </p>
          </Row>
        ) : null}
      </Group>

      <Group label="整表">
        <Row
          label="保存热键表"
          hint={
            conflictKeys.length > 0
              ? `两个动作不能用同一个键：${conflictKeys.join('、')}。改掉冲突的那一行再保存。`
              : '保存后立刻重新注册，不用重启；被占用的键会在那一行标红'
          }
        >
          <Button onClick={() => void save()} disabled={busy || conflictKeys.length > 0 || !dirty}>
            {busy ? '保存中…' : '保存'}
          </Button>
          {dirty ? <span className="text-xs text-muted-foreground">有未保存的改动</span> : null}
        </Row>
        {error ? (
          <Row label="错误">
            <p className="text-xs text-destructive">{error}</p>
          </Row>
        ) : null}
      </Group>
    </Panel>
  )
}

/** 主进程回的状态表 → 面板编辑用的整张表。 */
function mapFromState(state: HotkeysResult): HotkeyMap {
  return normalizeHotkeyMap(
    state.actions.reduce<Record<string, string>>((acc, item) => {
      acc[item.id] = item.accelerator
      return acc
    }, {})
  )
}
