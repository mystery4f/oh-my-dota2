import React, { useCallback, useEffect, useState } from 'react'
import type { OverlayStatus } from '@shared/ipc'
import type { MatchSnapshot } from '@shared/match-snapshot'
import type { MatchTimelineView } from '@shared/match-timeline'
import type { MicHealthEvent } from '@shared/mic-health'
import type { SpeakerChannels } from '@shared/speaker-channel'
import { clockText } from '@shared/board-view'
import { UNBOUND_LABEL, formatAccelerator } from '@shared/hotkeys'
import {
  HELM_ACTION_BUSY,
  helmActions,
  helmChannelsView,
  helmHead,
  helmChainLine,
  helmListenLine,
  muteToggle,
  recentChatLines
} from '@shared/helm'
import type { VoiceChainLast } from '@shared/ipc'
import { Button } from '@/components/ui/button'
import { Group, Row, StatusPill } from '../components/primitives'
import { useSettings } from '../use-settings'

/** 时间线只画最新这几条：一局攒下来几十条，驾驶室是扫一眼的屏，不是流水账。 */
const TIMELINE_MAX = 6

/** 动作块与频道格子同一副边框：这一页只有这两种「可以点的块」。 */
const TILE_CLASS = 'min-w-0 rounded-md border px-3 py-2 text-left transition-colors'

/**
 * 驾驶室（#161 第一片 + #165 第二片）：抬头事实行、本局时间线、三个固定动作、频道格子、监听行、一句话链、最近几条。三个动作的键名写在动作块上，不再单列热键表。
 *
 * 只读真数据：`matchSnapshot()`、`speakerChannels()`、`captureStatus().gsi.lastAt`、`matchTimeline()`、
 * `overlayStatus()`、`settings`，录音真值来自浮层上报的 `onMicHealth`。
 *
 * 判定全在 `@shared/helm`：这里只渲染，不写「matchid 是不是 0」这类判断，也不硬编码任何快捷键。
 * 空态三句互不冒充：没快照 / 没帧 / 没事件；失败态（captureStatus 抛错）另给一句。
 */
export function HelmPage(): React.ReactElement {
  const [snapshot, setSnapshot] = useState<MatchSnapshot | null>(null)
  const [channels, setChannels] = useState<SpeakerChannels | null>(null)
  const [timeline, setTimeline] = useState<MatchTimelineView | null>(null)
  const [overlay, setOverlay] = useState<OverlayStatus | null>(null)
  const [lastAt, setLastAt] = useState<number | null>(null)
  const [captureError, setCaptureError] = useState<string | null>(null)
  const { settings, update } = useSettings()
  const [recording, setRecording] = useState(false)
  const [looking, setLooking] = useState(false)
  const [busyNote, setBusyNote] = useState<string | null>(null)
  const [lastLook, setLastLook] = useState<string | null>(null)
  const [chainLast, setChainLast] = useState<VoiceChainLast | null>(null)
  const [chainError, setChainError] = useState<string | null>(null)
  const [now, setNow] = useState(() => Date.now())

  const refresh = useCallback(async (): Promise<void> => {
    const [snap, spk, cap, line, ov] = await Promise.all([
      window.api.matchSnapshot().catch(() => null),
      window.api.speakerChannels().catch(() => null),
      window.api
        .captureStatus()
        .then((status) => ({ lastAt: status?.gsi?.lastAt ?? null, error: null as string | null }))
        .catch((err: unknown) => ({ lastAt: null, error: err instanceof Error ? err.message : String(err) })),
      window.api.matchTimeline().catch(() => null),
      window.api.overlayStatus().catch(() => null)
    ])
    setSnapshot(snap)
    setChannels(spk)
    setLastAt(cap.lastAt)
    setCaptureError(cap.error)
    setTimeline(line)
    setOverlay(ov)
    setNow(Date.now())
  }, [])

  useEffect(() => {
    void refresh()
    const timer = window.setInterval(() => void refresh(), 3000)
    return () => window.clearInterval(timer)
  }, [refresh])

  // 录音真值只来自浮层的采集上报（#96 那条），面板不自己猜。
  useEffect(() => window.api.onMicHealth((event: MicHealthEvent) => setRecording(event.recording)), [])
  // 一句话链：广播只负责「有新的一条了」，真正的归属（哪一局）只问读口。
  useEffect(() => {
    const read = (): void => {
      window.api
        .voiceChainLast()
        .then((last) => {
          setChainLast(last)
          setChainError(null)
        })
        .catch((err: unknown) => setChainError(err instanceof Error ? err.message : String(err)))
    }
    read()
    return window.api.onVoiceChainResult(read)
  }, [])

  const head = helmHead(snapshot, lastAt, now)
  const view = helmChannelsView(channels?.channels ?? [], settings?.ttsMuteHeroes ?? [])
  // 最近几条聊天：只读 `voice:speaker-channels` 的现成字段，不新开通道（#170 裁决 Q2）。
  const chat = recentChatLines(channels?.channels ?? [])
  const chain = helmChainLine({
    latest: chainLast === null ? null : { ...chainLast.summary, matchid: chainLast.matchid },
    snapshotMatchId: snapshot?.matchid ?? null,
    readError: chainError
  })
  const toggleMute = useCallback(
    (hero: string): void => {
      const result = muteToggle(settings?.ttsMuteHeroes ?? [], hero)
      // 没变（空名/本来就是那样）就不落盘：一次多余保存=主进程多一次归一化写盘。
      if (!result.changed) return
      void update({ ttsMuteHeroes: result.next })
    },
    [settings, update]
  )
  const listen = helmListenLine({
    gsiLastAt: captureError === null ? lastAt : null,
    now,
    captureError,
    snapshotMatchId: snapshot?.matchid ?? null,
    timeline
  })
  const actions =
    settings === null
      ? []
      : helmActions({
          hotkeys: settings.hotkeys,
          display: formatAccelerator,
          unboundLabel: UNBOUND_LABEL,
          overlayVisible: overlay?.visible === true,
          recording,
          looking,
          captureBusy: busyNote === HELM_ACTION_BUSY
        })

  const runAction = useCallback(
    async (id: 'voiceCapture' | 'visionAsk' | 'overlayPanel'): Promise<void> => {
      if (id === 'voiceCapture') {
        const result = await window.api.voiceCaptureToggle().catch(() => ({ sent: false }))
        setBusyNote(result.sent ? null : HELM_ACTION_BUSY)
        if (result.sent) window.setTimeout(() => setBusyNote(null), 600)
        return
      }
      if (id === 'overlayPanel') {
        await window.api.overlayPanelToggle().catch(() => null)
        setNow(Date.now())
        return
      }
      // 看一眼是花钱的调用：跑着的时候按钮禁用（纯缝按 looking 关），连点不会再来一次。
      setLooking(true)
      setLastLook('正在看…')
      try {
        const answer = await window.api.visionAsk()
        setLastLook(answer.ok ? answer.text : (answer.error ?? '没看成，原因不明'))
      } catch (err) {
        setLastLook(err instanceof Error ? err.message : String(err))
      } finally {
        setLooking(false)
        setNow(Date.now())
      }
    },
    []
  )

  /** 「办了」只改内存里的界面状态（按 matchid 清），回执就是新的整张时间线。 */
  const markDone = useCallback((id: string, done: boolean): void => {
    void window.api
      .matchTimelineDone(id, done)
      .then(setTimeline)
      .catch(() => null)
  }, [])

  return (
    <>
      <Group label="这一局">
        {head.empty ? (
          <Row label="连接" stacked>
            <span className="text-sm text-muted-foreground">{head.line}</span>
          </Row>
        ) : (
          <Row
            label="这一局"
            note={
              <div className="grid grid-cols-3 gap-x-4 gap-y-1 text-sm">
                {head.facts.map((one) => (
                  <span key={one.id} className="truncate" title={`${one.label} ${one.value}`}>
                    <span className="text-muted-foreground">{one.label} </span>
                    <span className={one.value === '—' ? 'text-muted-foreground' : ''}>{one.value}</span>
                  </span>
                ))}
              </div>
            }
          />
        )}
      </Group>

      {/* 时间线是这一局「发生过什么」：条目、顺序、已办都来自 @shared/match-timeline，这里只画最新几条。 */}
      <Group
        label="要办的"
        action={timeline === null ? undefined : <span className="text-[11px] text-muted-foreground">{timeline.line}</span>}
      >
        {timeline === null || timeline.entries.length === 0 ? (
          <Row label="时间线" stacked>
            <span className="text-sm text-muted-foreground">{timeline?.line ?? '正在读…'}</span>
          </Row>
        ) : (
          timeline.entries.slice(0, TIMELINE_MAX).map((entry) => (
            <Row key={entry.id} label={entry.text} hint={clockText(entry.gameTime)}>
              {entry.done ? (
                <Button size="sm" variant="ghost" title="再点一下撤销" onClick={() => markDone(entry.id, false)}>
                  ✓ 已办
                </Button>
              ) : (
                <Button size="sm" variant="outline" onClick={() => markDone(entry.id, true)}>
                  办了
                </Button>
              )}
            </Row>
          ))
        )}
      </Group>

      <Group label="动作">
        {actions.length === 0 ? (
          <Row label="动作" stacked>
            <span className="text-sm text-muted-foreground">设置还没读到</span>
          </Row>
        ) : (
          // 三个动作并排成三块：在局里要的是一眼找到，不是竖着滚三行。
          <div className="grid grid-cols-3 gap-2">
            {actions.map((one) => (
              <button
                key={one.id}
                type="button"
                disabled={!one.enabled}
                onClick={() => void runAction(one.id)}
                title={one.note || undefined}
                className={`${TILE_CLASS} ${one.enabled ? 'border-border hover:bg-muted/40' : 'cursor-not-allowed border-border opacity-60'}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-medium">{one.label}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">{one.key}</span>
                </div>
                {one.note === '' ? null : <div className="truncate text-xs text-muted-foreground">{one.note}</div>}
              </button>
            ))}
          </div>
        )}
        {lastLook === null ? null : (
          <Row label="看了一眼" stacked>
            <span className="block max-w-full truncate text-sm text-muted-foreground" title={lastLook}>
              {lastLook}
            </span>
          </Row>
        )}
      </Group>

      <Group label="谁在说话">
        {view.rows.length === 0 ? (
          <Row label="频道" stacked>
            <span className="text-sm text-muted-foreground">{view.line}</span>
          </Row>
        ) : (
          // 频道一人一格、点格子就是静音：格子上的「已静音 / 在读」是文字，不只靠颜色。
          <div className="grid grid-cols-5 gap-2">
            {view.rows.map((row) => (
              <button
                key={row.slot}
                type="button"
                disabled={!row.muteable}
                aria-pressed={row.muted}
                onClick={() => toggleMute(row.hero)}
                title={row.muteable ? undefined : view.note || undefined}
                className={`${TILE_CLASS} ${row.muted ? 'border-amber-500/60 bg-amber-500/10' : 'border-border'} ${row.muteable ? 'hover:bg-muted/40' : 'cursor-default opacity-70'}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-medium">{row.label}</span>
                  {row.muteable ? <StatusPill tone={row.muted ? 'idle' : 'ready'}>{row.muted ? '已静音' : '在读'}</StatusPill> : null}
                </div>
                <div className="truncate text-xs text-muted-foreground" title={row.lastText}>
                  {row.spoken > 0 ? row.lastText : `${row.spoken} 句`}
                </div>
              </button>
            ))}
          </div>
        )}
        {view.note === '' ? null : (
          <Row label="为什么没有开关" stacked>
            <span className="text-xs text-muted-foreground">{view.note}</span>
          </Row>
        )}
      </Group>

      {/* 监听行合成一条：左边是多久前来过帧，右边是最新一件事；原来两行各自把同一句写两遍。 */}
      <Group label="监听">
        <Row label="它在听什么">
          <StatusPill tone={listen.left.tone === 'ok' ? 'ready' : listen.left.tone === 'dim' ? 'idle' : 'warn'}>
            {listen.left.text}
          </StatusPill>
          <span className="max-w-[26rem] truncate text-sm text-muted-foreground" title={listen.right.text}>
            {listen.right.text}
          </span>
        </Row>
        {listen.crossMatch ? (
          <Row label="刚说了什么" stacked>
            <span className="text-xs text-amber-300">{listen.crossMatch}</span>
          </Row>
        ) : null}
      </Group>

      <Group label="一句话链">
        {chain.empty === null ? (
          <>
            <Row label="听到" note={chain.heard.text}>
              {chain.heard.tone === 'bad' ? <StatusPill tone="warn">没听清</StatusPill> : null}
            </Row>
            <Row label="说了" note={chain.said.text}>
              {chain.said.tone === 'bad' ? <StatusPill tone="warn">没有译文</StatusPill> : null}
            </Row>
            {chain.failure === null ? null : (
              <Row label="卡住" stacked>
                <span className="text-xs text-muted-foreground">{chain.failure}</span>
              </Row>
            )}
          </>
        ) : (
          <Row label="链" stacked>
            <span className="text-sm text-muted-foreground">{chain.empty}</span>
          </Row>
        )}
      </Group>

      <Group label="最近几条">
        {chat.line === '' ? null : (
          <Row label="聊天" stacked>
            <span className="text-xs text-muted-foreground">{chat.line}</span>
          </Row>
        )}
        {chat.rows.map((one) => (
          <Row key={one.slot} label={one.label}>
            {/* 字号只用 text-xs：面板不认浮层那张 px 表（#170 裁决 Q4）；截断不换行。 */}
            <span className="block max-w-[36rem] truncate text-xs text-muted-foreground" title={one.text}>
              {one.text}
            </span>
          </Row>
        ))}
      </Group>
    </>
  )
}