# 无字母盲打键盘 · 26 键 & 9 键双模式（含双人实时 PK）

一款基于 Canvas 2D 构建的竖屏无字母盲打练习与双人实时 PK 网页游戏，支持手机触屏与电脑实体键盘跨端联机对战。

- **在线试玩（GitHub Pages）**：https://wudibuzaijimo123.github.io/mangdalianxi/

---

## 核心特性

### 1. 真实比例无字母机械键盘
- **双输入布局一键切换**：
  - **26 键 QWERTY**：标准三行错位等比键帽，保留 **F / J 定位凸起** 与右下退格键。
  - **9 键 T9 九宫格**：真实手机比例 3×3 无字母键帽，保留 **5 键中央定位凸起**、左侧导航轨与右侧退格键。
- **跨端流畅操作**：
  - 移动端支持双拇指多点触控快打与滑动容错；
  - 桌面端支持实体键盘直接盲打输入（26 键字母 / 9 键数字 + Backspace 退格）。

### 2. 视听与触感反馈
- **3 套配色主题**：`象牙白`（暖纸工作室风）、`星夜紫`、`冰川蓝`。
- **3 种机械轴体音效**：基于 Web Audio 低延迟合成的 `麻将音`、`青轴脆响`、`茶轴轻敲`。
- **可调震动滑块**：支持滑块无级调节触感强度（最左关闭，右滑开启并递增，取决于设备与浏览器振动 API 支持情况）。
- **多词库与段位结算**：内置 4 大常用词库，每轮 15 词实时统计准确率、用时、键速（KPS）与综合段位战绩卡。

### 3. 双人实时联机 PK（主备双节点自动切换）
- **4 位房间号秒速开房**：房主创建 4 位数字房号，好友输入同号即可同题同种子实时竞速，支持手机与电脑跨端同局 PK。
- **主备双中转自动容灾（Cloudflare 永久备用加速）**：
  - 默认优先连接低延迟主 WebSocket 中转节点；
  - 当主节点超时（约 2.6 秒）或不可达（例如主服务器到期停机）时，客户端在 **120ms** 内自动无缝切换至 **Cloudflare Workers + Durable Objects** 全球边缘备用节点，并在接下来的 **5 分钟**内记住故障状态，后续开房直连备用节点，无需等待；
  - 也支持在页面链接后附加 `?relay=cf` 参数直接走 Cloudflare 边缘节点。

---

## 项目结构

```text
.
├── index.html                 # 入口页面（响应式竖屏画布）
├── main.js                    # 主循环、视口适配、触控与实体键盘事件调度
├── blind-keyboard.js          # 盲打核心引擎（词库、26/9键坐标判定、计分与段位）
├── audio-bank.js              # 低延迟 Web Audio 机械轴音效引擎
├── pk-manager.js              # 双人 PK 房间状态机、心跳、倒计时与同步协议
├── pk-ui.js                   # PK 房间大厅、进度对战条与结算界面绘制
├── ws-relay.js                # 主备双节点 WebSocket 客户端与自动容灾切换
├── scenes/
│   ├── feed.js                # 主试玩与首页模式入口场景
│   └── detail.js              # 完整挑战与双人 PK 舞台场景
├── safe-layout.js             # 安全区与居中自适应布局工具
├── pointer-coordinates.js     # 画布指针坐标换算
├── cloud-progress.js          # 本地/云端成绩持久化封装
└── server/
    ├── server.mjs             # 零依赖轻量级 WebSocket 房间中转服务端（自托管参考）
    └── bench-1000.mjs         # 千人并发 WebSocket 压测脚本
```

---

## 本地运行与自托管

### 1. 本地预览前端
无需构建步骤，在项目根目录启动任意静态文件服务器即可：

```bash
# 方式一：Node
npx serve .

# 方式二：Python 3
python -m http.server 8080
```

浏览器访问 `http://localhost:8080` 即可体验单机与双人 PK。

### 2. 自托管中转节点（可选）
如需部署自己的 WebSocket 中转节点，可使用 `server/server.mjs`（Node.js 18+，零第三方依赖）：

```bash
PORT=8787 node server/server.mjs
```

如需替换默认主备节点地址，修改 `ws-relay.js` 中的 `DEFAULT_PK_WS_URL`（主节点）与 `BACKUP_PK_WS_URL`（备用节点）即可：

```js
export const DEFAULT_PK_WS_URL = 'wss://<your-primary-relay-host>/mangda-pk-ws';
export const BACKUP_PK_WS_URL = 'wss://<your-cloudflare-worker-host>/mangda-pk-ws';
```

---

## 隐私与数据说明

- 本项目为纯前端静态页面，单机模式的所有练习记录仅保存在浏览器本地（`localStorage`）。
- 双人 PK 房间仅实时转发匿名随机临时 ID、房间号与本局进度数据（完成词数、准确率、用时、得分），不收集或存储任何个人身份信息。
