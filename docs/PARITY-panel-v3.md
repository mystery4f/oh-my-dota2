---
created: 2026-11-29
updated: 2026-11-29
tags: [panel, prototype, parity]
---

# 原型 → 真面板对齐表（PARITY-panel-v3）

用途：真面板（`src/renderer/src/panel/pages/`，12 页）逐页向原型（`src/renderer/src/prototype/shell/pages/`）对齐。这张表先算差、再判、再按顺序改；**一页一个 commit**，每页改完把验收记回本表。

原型不是规格（`src/renderer/src/prototype/README.md`）：假数据、假反应、为看得见放大的绿行不许搬。本轮由 pm 亲手做，不派票、不等签字（老板 2026-11-29 指令）。

## 硬边界

- `node scripts/check-settings.mjs` 的字段数保持 71、死配置保持 0：不为对齐造设置，也不删。
- 判定逻辑不在页面里出现第二次：判据在 `src/shared/` 的纯缝，页面只渲染。本表每一行的「改」都受这条约束。
- 每页开工前先答：这页是**只改密度**（同样的信息换排法）还是**改形态**（页面骨架变了）。改形态的先把判断写清再动手。
- 原型会让用户更不明白的地方（两个问题压进一行、常驻的绿行、点了必成功的按钮），按原型的**意图**做，不照抄形式；判断写进本表，不写进对话。

## 口径

- 数字来自 `node scripts/parity-count.mjs --md`（只读）。Row = 源码里 `<Row` 出现次数；控件 = 交互组件标签出现次数（不含 `Pill` / `StatusPill` 这类状态标记）；原生 = `<input>` `<select>` `<textarea>` `<button>` 出现次数。
- 都是源码里的标签次数，不是渲染后的个数：写在 `map` 里的一个标签会渲染成 N 个。所以数字只比量级，逐条的差以截图为准。
- 截图：真面板 `http://localhost:5173/?s=<id>`（`npm run dev`），原型 `http://localhost:5199/src/prototype/preview.html?screen=<id>`（`npm run panel:preview`），同 1280 视口。截图放 `.tmp/shots/<page>-{real,proto}.png`，不入库；观察结论写进「每页验收记录」。

## 总表

| 页 | 真面板（文件 · 行数 · Row/控件/原生） | 原型（文件 · 行数 · Row/控件/原生） | 差在哪 | 要不要改 | 密度 / 形态 |
| --- | --- | --- | --- | --- | --- |
| helm | `panel/pages/helm.tsx` · 320 · 17/1/1 | `prototype/shell/pages/helm.tsx` · 507 · 0/8/5 | 原型不用 Row：抬头条 + 时间线 + 频道块 + 动作块 + 用嘴改设置 + 说与听抽屉。抬头的比分 / 经济差 / 下一件事没有数据来源；抽屉 6 项是「对讲」页设置的复制品 | 改，只改有数据的部分：时间线画出来、频道与动作改成块、抬头只留真有的六项事实；不加抽屉、不加用嘴改设置 | **改形态** |
| overview | `panel/pages/overview.tsx` · 602 · 12/4/2 | `prototype/shell/pages/overview.tsx` · 261 · 7/5/0 | 原型「上手检查」「这台机器」一项一行；真面板各压成一条 stacked 行（#175 为守 12 行）。原型「异常」是 Banner + 一个按钮；真面板是 hint 没按钮。原型「代码适应」五行，后四项没有逐项来源 | 改：两组拆回一项一行（行数预算让位）；异常行挂头条已有的动作；代码适应保持一行 | 只改密度（异常挂按钮算一处小形态） |
| talk | `panel/pages/talk.tsx` · 1021 · 13/28/7 | `prototype/shell/pages/talk.tsx` · 295 · 17/16/0 | 原型 17 行摊开；#174 把 13 项收进「全部调整」抽屉（有意）。热词计数 `N/50` 真面板已有 | 不改 | — |
| read | `panel/pages/read.tsx` · 466 · 16/11/5 | `prototype/shell/pages/read.tsx` · 270 · 12/11/1 | 原型把语速 / 音色挪进驾驶室抽屉；真面板有语速 / 音高 / 试听三行。「刷屏怎么办」原型是 Chips，真面板是按钮。分句字数原型 20–120，真面板 10–60（真约束） | 改：刷屏积压改 Chips；其余不动（驾驶室不开抽屉，语速音高得有个家） | 只改密度 |
| overlay | `panel/pages/overlay.tsx` · 246 · 12/7/4 | `prototype/shell/pages/overlay.tsx` · 204 · 12/9/0 | 行数同。真面板多「副屏看板」（#124a）；「复位」并进窗口行的「还原」。原型「实时预览」一节要截屏，锁定态截不到 | 不改 | — |
| chatout | `panel/pages/chatout.tsx` · 294 · 8/1/5 | `prototype/shell/pages/chatout.tsx` · 188 · 7/6/1 | 原型短语一条一行带分组；真面板是分组摘要 + textarea（`quickPhraseGroups` #159 已删，分组数据缺；textarea 是 #156 的真约束）。「发一句」真面板读游戏聊天框里那句，是真链路 | 不改 | — |
| engine | `panel/pages/engine.tsx` · 615 · 14/19/1 | `prototype/shell/pages/engine.tsx` · 319 · 13/11/2 | 真面板「译文语言」一行两个方向（#120），原型一行 Chips 一个方向；真面板多「译文速度」（#172 真数据）与「高级 · N 项已改」；原型记账本 Table 四行是假数据 | 不改 | — |
| voice | `panel/pages/voice-train.tsx` · 468 · 14/5/5 | `prototype/shell/pages/voice.tsx` · 166 · 8/5/0 | 已判（#178 问答优先、#180 数据量独立成行）：有意。原型把数据量塞进「实验」行是老板点名的反例 | 不改 | — |
| packs | `panel/pages/packs.tsx` · 323 · 14/9/3 | `prototype/shell/pages/packs.tsx` · 410 · 12/10/2 | 真面板「保底参考」只在没种子时出现；原型常驻、有种子时显示「已写进库」。「拉最新清单」没有远端来源 | 改：保底参考常驻并显示状态；其余不动 | 只改密度 |
| asr | `panel/pages/asr-train.tsx` · 990 · 19/19/6 | `prototype/shell/pages/asr.tsx` · 463 · 28/14/1 | 形态不同：真面板左轨四步 + 六态头条（#173，有意），原型一列五张卡。原型多：还缺的依赖、数据体检、批次、预计耗时、训练记录、试听对比、最近导出、旧的微调模型、结局 / 指标 / 产物 | 不改形态；核三处密度（见下） | 只改密度 |
| hotkeys | `panel/pages/hotkeys.tsx` · 273 · 6/7/0 | `prototype/shell/pages/hotkeys.tsx` · 208 · 6/5/0 | 行数同。真面板每行多「不绑 / 默认」、就地录键；「键位冲突」「错误」只在真有事时出现，原型常驻「无冲突」 | 不改（常驻的「无冲突」是一条绿行） | — |
| about | `panel/pages/about.tsx` · 254 · 15/4/0 | `prototype/shell/pages/about.tsx` · 150 · 14/10/0 | 14 个标签逐一相同。真面板用 Group 分节、文本 + 状态 Pill；原型用 Pill / Table | 不改 | — |

原型独有、真面板没有对应页的三屏：`bare`（空态）、`board`（窗口本体在 `src/main/windows/board.ts` + `src/renderer/src/board/`，#124a 已落地）、`wire`（散在总览的上手检查 / 这台机器 / 异常里，是否独立成页是设计决定，不在本表）。

## 逐页差在哪

### helm

- 真面板：组「这一局」（六项事实，`helmHead`）→「动作」（三个动作一行一个，键名 + 一句 note，`helmActions`）→「它在听什么 / 刚说了什么」→「一句话链」（听到 / 说了 / 卡住）→「谁在说话」（一行一个频道，勾选静音 + Pill）→「最近几条」→「按人静音」→「热键」（全表网格）。`matchTimeline()` 只喂给了 `helmListenLine`，**没有画成时间线**。
- 原型：抬头条（时间 · 比分 · 经济差 · 下一件事）→ 时间线（六条，每条一个「去办」按钮，点了变「已办」）→ 五个频道块（点了静音）→ 三个动作块（热键写死）→ 一句反馈 → 「用嘴改设置」输入框 → 「说与听」抽屉（讲话设备 / 识别引擎 / 方向 / 音色 / 语速 / 两个开关）。
- 判断：**改形态**，骨架换成「抬头 + 时间线 + 频道块 + 动作块」，判定仍全在 `@shared/helm`，`--helm-empty-probe` 钉住的常量与函数签名一个不动。不照抄的四处：比分 / 经济差 / 下一件事（`MatchSnapshot` 没有队伍比分、经济差、目标判定，写了就是猜）；时间线的「去办」（没有对应的游戏内动作通道，点了只能假装办了）；用嘴改设置（正则假反应，且要新通道）；说与听抽屉（六项全是「对讲」页的设置行，一个设置只有一个家）。热键网格：动作行已带键名，网格若只剩三个动作就删，若还有别的键（标记好坏、星标、原地直发）就留——开工时按 `helmHotkeyHints` 的实际条数定。

### overview

- 原型对的两处：「上手检查」「这台机器」一项一行，每行自己的证据、自己的动作；「异常」一条告警 = 一句话 + 一个能按的东西（v3 硬规则）。
- 真面板对的地方：头条「当前状态」带动作（#175）；每项状态来自 `judgeFirstRun` / `judgeEnv` 的证据，不是让用户自己拨「已做」；Steam 库「路径缺失」、「再测一次」这些失败态原型没画。
- 判断：两组拆回一项一行；「GSI 断流」行挂头条已有的那个动作（重启 Dota 只能是提示，按钮是「重新检查」，不新造动作）；「代码适应」保持一行 `patch.line`（allplayers / draft / minimap 逐项没有来源）。

### read

- 保留：语速 / 音高 / 试听（驾驶室不开抽屉，这三项是真设置）；「不念谁」的改名单按钮（不是所有人都用驾驶室）；分句字数 10–60（真约束）；句首 / 句尾模板是 Input（真设置 `ttsSpeakFrontTpl` / `ttsSpeakBackTpl`）。
- 改：「刷屏积压」从两个按钮改成 Chips（丢中间 / 全念），与原型「刷屏怎么办」同一件事同一种画法。

### packs

- 改：「保底参考」常驻，有种子时显示 Pill「已写进库」，按钮只在没种子时出现。一行回答一个问题，不靠消失表达状态。

### asr

- 形态不动：左轨四步 + 六态头条是有意的（#173）。
- 开工时核三处：「训练环境」行有没有把「还缺的依赖」说清（缺什么、装什么）；「预计耗时」有没有来源（没有就不写，不抄原型的小时数）；「最近训练」那行有没有说结局（`TrainRun.status` 已有，缺的只是人话映射——映射进 `src/shared/train/`，不进页面）。结局 / 指标 / 产物三行是数据缺（指标只在 `runs.metrics`，没有口径），不照抄。

## 改的顺序

只改密度的先做（便宜，顺手把截图流程跑顺），改形态的放最后：about → hotkeys → overlay → engine → packs → chatout → talk → read → voice → asr → overview → helm。

「不改」的页也要走一遍验收（截图 + diff 逐条 + typecheck/lint），记进下一节，没有 commit。

## 每页验收记录

每页三样：行数与控件的 diff（归零，或逐条写为什么不一样）；两张 1280 截图的观察；`npm run typecheck` / `npm run lint` 退出码。改过的页附 commit。

| 页 | diff | 截图观察 | typecheck / lint | commit |
| --- | --- | --- | --- | --- |
| （逐页填） | | | | |

## 刻意没有对齐

全部改完后定稿。按当前判断：talk、overlay、chatout、engine、voice、hotkeys、about 七页不改，理由见总表；helm 的比分 / 经济差 / 下一件事 / 去办 / 用嘴改设置 / 说与听抽屉、overview 的代码适应逐项、asr 的结局 / 指标 / 产物、chatout 的逐条短语，都是数据缺或假反应，不搬。
