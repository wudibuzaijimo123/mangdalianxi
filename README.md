# 无字母盲打键盘 · 抖音兴趣卡版（26 键 / 9 键）

> 同一款「无字母盲打键盘」的**抖音兴趣卡（Taro 小程序）**实现。
> 网页版（GitHub Pages）仍在 `main` 分支：<https://wudibuzaijimo123.github.io/mangdalianxi/>
> 本分支 `interest-card` 只放兴趣卡工程，不影响网页版发布。

## 这是什么

一个竖屏盲打练习小游戏，以抖音兴趣卡形态发布：

| 形态 | 说明 |
| --- | --- |
| **卡面（opencard，沉浸式作品卡）** | 刷到就能直接玩：无字母等比立体键帽、26 键 / 9 键切换、命中/偏一键/偏远反馈、主题与音效；底部金色按钮「进入完整游戏」拉起落地页。 |
| **落地页（src，完整游戏）** | 单机 15 词挑战、5 大词库、3 套主题、3 种机械轴音效、个人成绩榜。 |

## 特性

- **无字母盲打**：键帽不印字母，只保留 F/J（26 键）与 5（9 键）定位凸起。
- **真实键盘比例**（唯一缩放单位 `unit`，只做整体等比缩放，永不变形）：
  - 26 键：整盘宽 `11.53u`，键宽 `1u`、键高 `1.28u`、列距 `0.17u`、行距 `0.28u`，标准三排错位 + 左 Shift + 右下退格。
  - 9 键：整盘宽 `4.74u`，键高 `0.58u`、列距 `0.10u`、行距 `0.11u`，左侧三点导航轨 + 中央 3×3 + 右侧退格轨。
- **盲打判定**：`perfect` 命中 / `near` 偏一键（绿框标出正确键）/ `miss` 偏远（连击清零），全部基于键盘坐标距离计算。
- **计分**（对齐网页版规则）：`perfect = 100 + min(连击 - 1, 10) × 10`（单键最高 +200），`near = +40`，`miss = 0`；命中时键帽上方飘 `+分数`。
- **手感优化（游戏内 View 原生渲染，非 Canvas）**：
  - `touchstart` 即时结算，键帽 `hoverClass` 原生按压态（`hoverStartTime=0` / `hoverStayTime=60`）；
  - `KeyCap` / `SlotCell` `memo` 化，连按只重渲染受影响的节点；
  - 多键并发高亮（`flashMap`），不会互相覆盖；
  - **键缝吸附**：按在键缝/键缘按坐标吸附最近键，消除死区；
  - **滑动纠错**：按下 150ms 内滑到相邻键自动撤销改判（命中不可撤销、双指并发不干预、滑到退格只撤销不额外退格）；
  - `click` 兜底（200ms 防重守卫）：`touchstart` 极端情况被吞时仍可救回。
- **纯单机**：本版本已移除双人实时 PK 与全部联网通信（平台审核判定在线真人互动属 UGC，兴趣卡暂不支持），只保留单机 15 词挑战与本机成绩记录。
- **音效与震动**：麻将音 / 青轴脆响 / 茶轴轻敲三套机械轴预制音效（MP3，`Taro.createInnerAudioContext` 音频池复用，另有退格 / 整词完成 / 通关提示音）；震动默认关闭，可在游戏内用滑块调节强度。

## 目录结构

```
.
├── opencard/                  # 卡面（沉浸式作品卡）
│   ├── src/pages/index/       # 卡面页面（键盘、判定、预览玩法）
│   ├── src/data/blind-engine.ts   # 卡面判定/计分引擎
│   └── src/hooks/useImmersiveSafeArea.ts
├── src/                       # 落地页（完整游戏）
│   ├── components/NativePlayStage.tsx  # 核心舞台：等比键盘 / 判定 / 键缝吸附 / 滑动纠错
│   ├── pages/index/index.tsx           # 单机舞台 · 成绩榜
│   └── lib/
│       └── blind-data.ts      # 词库、主题、音效、判定与计分规则
├── feed/                      # 兴趣卡 feed 配置
├── server/ closed-domain-server/  # 平台模板自带 NestJS 服务（成绩榜本地存储，不依赖后端）
├── DESIGN.md                  # 设计稿（视觉、布局、素材、验收交接）
└── package.json               # pnpm + Taro 4 + vibecoding CLI
```

## 本地开发

要求：Node 18+、pnpm 10、`interest-card-cli`（抖音兴趣卡命令行）。

```bash
pnpm install

pnpm dev          # 本地开发（H5 预览 + 服务）
pnpm build        # 构建 Taro 目标产物
pnpm build:tt     # 构建抖音小程序产物（dist-tt）
pnpm lint         # ESLint 校验
pnpm verify       # 平台校验（合规 lint + 构建 + 包体）
```

> 注意：本项目通过 `interest-card-cli` 与云端沙箱双向同步，普通改动请用 `pnpm dev` 在本地调试，
> 不要把 `node_modules/`、`dist*`、`.tmp/` 等产物提交进仓库。

## 同步与发布（interest-card-cli）

```bash
interest-card-cli status --json       # 查看同步状态
interest-card-cli push --json         # 本地推送至云端沙箱
interest-card-cli verify --json       # 平台合规校验
interest-card-cli preview --no-vconsole --json   # 生成真机预览信息（cardId + 过期时间）
interest-card-cli publish submit --json          # 提交发布
interest-card-cli review status --json           # 查看审核/发布状态
```

## 版本说明：双人 PK 已移除

- V1.0.0 首次提交被审核驳回，原因「平台暂不支持涉及 UGC 服务内容」，触发点为在线双人实时 PK（真人联机 + 房号 + 自建 WebSocket 中继）。
- 本版（`mangda-interest-card-solo`）已删除：`src/lib/pk-realtime.ts`、`src/lib/play-canvas.ts`、落地页 PK 大厅与分享邀请、舞台 PK 入口/进度条/倒计时/结算对比、卡面与发布物料的 PK 文案。
- 带双人 PK 的最后一版完整工程单独留存于本地 `mangda-interest-card-with-pk`（含 26/9 键优化与全部手感改进）；中继服务端归档在 `E://抖音游戏//.workbuddy//archive//mangda-pk-relay-server`。

## 性能与平台限制说明

- 抖音小程序是**双线程架构**：触摸事件需跨桥进 JS 处理，再跨桥回渲染层，单次往返约 60~120ms，这是架构固有开销；网页版单线程同步改 DOM 更快，两者差距无法完全消除。目前的做法是「判定不迟到、画面晚 1~2 帧、加容错兜底」。
- 卡面（作品卡）被平台 lint 约束为**仅允许 `click` 交互**（`postCard/click-only`，避免与宿主手势冲突），因此卡面触感上限略低于游戏内；游戏内不受此限制，保留 `touchstart`。
- 成绩榜仅存本机 `Taro.setStorageSync`，不上传云端、不做公域排行。

## 设计文档与变更记录

- 视觉 / 布局 / 素材 / 验收：见 [`DESIGN.md`](./DESIGN.md)
- 主要迭代（2027-01）：
  - 卡面预览响应：移除 350ms 防重节流，恢复逐次点击即时结算，新增键缝点击吸附；
  - 键盘布局：按参考图收窄留白、等比放大（26 键 11.53u / 9 键 4.74u 比例未改）；
  - 游戏内手感：`touchstart` 即时 + `hoverClass` 原生按压态 + `memo` + 键缝吸附 + 滑动纠错 + `click` 兜底；
  - 计分飘字、默认关闭震动；
  - 按审核要求移除双人实时 PK（UGC 限制），发布单机版。

## 备注

- 本仓库为抖音兴趣卡工程，含平台脚手架（Taro 4、`@open-dy/vibecoding-sdk-taro`、feed 配置、服务端模板），本地个性化目录（`.workbuddy/`、`.dycard/`、`.tmp/`、`.agents/` 等）已在本地排除，不入库。
- 网页版（Canvas 2D 实现，含 GitHub Pages）请看 `main` 分支；两个分支代码独立，互不影响。
