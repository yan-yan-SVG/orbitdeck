# OrbitDeck · 开发者项目指挥中心

> 专为「同时推进多个项目」的程序设计。所有在做的事、做到哪一步、卡在哪里，一个窗口看完。

![OrbitDeck 总览](docs/images/overview-dashboard-hero.png)

**OrbitDeck** 是一款基于 **Electron 33 + React 18 + TypeScript 5 + Vite 6 + Tailwind CSS 3** 构建的桌面端项目管理工具，专为同时推进多个项目的独立开发者设计。

| 关键特性 | 说明 |
| :--- | :--- |
| 🗂 **统一项目库** | 六种状态、四级优先级、标签 / 技术栈 / 工时 / 截止日期 / 本地路径 / 仓库地址，一站式管理 |
| 🎯 **今日聚焦** | 自动聚合到期、逾期、进行中的任务，配合内置番茄钟，明确「今天该干什么」 |
| 📊 **3D 数据洞察** | 项目城市、立体排期、技术栈图谱、任务依赖星图，用空间视角回答列表答不了的问题 |
| ⌨️ **全键盘操作** | 命令面板（`Ctrl+K`）、快速记录（`Ctrl+Shift+A`）、`g` 序列导航，全程无需鼠标 |
| 🔒 **本地优先** | 数据 100% 存在本机 JSON 文件，不上传任何服务器；原子写入 + 自动备份 + 损坏自动恢复 |
| 🪟 **桌面集成** | 系统托盘常驻、任务栏进度条与角标、系统通知、开机自启、Windows 11 云母材质 |

---

## 📑 目录

- [一、快速开始](#一快速开始)
  - [1.1 环境准备](#11-环境准备)
  - [1.2 依赖安装](#12-依赖安装)
  - [1.3 配置文件说明](#13-配置文件说明)
  - [1.4 启动命令速查](#14-启动命令速查)
  - [1.5 开发模式与生产构建](#15-开发模式与生产构建)
  - [1.6 本地访问地址](#16-本地访问地址)
  - [1.7 常见启动报错与解决方法](#17-常见启动报错与解决方法)
- [二、目录结构说明](#二目录结构说明)
- [三、系统架构](#三系统架构)
  - [3.1 总体架构图](#31-总体架构图)
  - [3.2 进程职责划分](#32-进程职责划分)
  - [3.3 核心数据流](#33-核心数据流)
- [四、数据模型与 E-R 图](#四数据模型与-e-r-图)
  - [4.1 E-R 图](#41-e-r-图)
  - [4.2 实体字段说明表](#42-实体字段说明表)
  - [4.3 枚举值字典](#43-枚举值字典)
- [五、核心业务流程图](#五核心业务流程图)
  - [5.1 应用启动与数据恢复流程](#51-应用启动与数据恢复流程)
  - [5.2 项目状态机](#52-项目状态机)
  - [5.3 任务进度自动推导流程](#53-任务进度自动推导流程)
  - [5.4 数据持久化时序](#54-数据持久化时序)
  - [5.5 番茄钟时序](#55-番茄钟时序)
  - [5.6 任务依赖图构建流程](#56-任务依赖图构建流程)
- [六、逐模块功能与实现](#六逐模块功能与实现)
  - [6.1 主进程层（electron/）](#61-主进程层electron)
  - [6.2 数据层（src/lib/）](#62-数据层srclib)
  - [6.3 应用外壳（src/App.tsx）](#63-应用外壳srcapptsx)
  - [6.4 页面层（src/pages/）](#64-页面层srcpages)
  - [6.5 可视化组件（src/components/）](#65-可视化组件srccomponents)
  - [6.6 通用交互组件（src/components/）](#66-通用交互组件srccomponents)
  - [6.7 UI 基础库](#67-ui-基础库)
- [七、界面图鉴](#七界面图鉴)
  - [7.1 总览仪表盘](#71-总览仪表盘)
  - [7.2 全部项目](#72-全部项目)
  - [7.3 项目详情抽屉](#73-项目详情抽屉)
  - [7.4 新建 / 编辑项目弹窗](#74-新建--编辑项目弹窗)
  - [7.5 状态筛选](#75-状态筛选)
  - [7.6 今日聚焦与番茄钟](#76-今日聚焦与番茄钟)
  - [7.7 命令面板](#77-命令面板)
  - [7.8 归档区](#78-归档区)
  - [7.9 设置](#79-设置)
  - [7.10 演示视频](#710-演示视频)
- [八、API 接口文档](#八api-接口文档)
  - [8.1 preload 桥接 API 总览](#81-preload-桥接-api-总览)
  - [8.2 数据接口 db.*](#82-数据接口-db)
  - [8.3 应用接口 app.*](#83-应用接口-app)
  - [8.4 文件接口 file.* 与 files.*](#84-文件接口-file-与-files)
  - [8.5 窗口接口 win.*](#85-窗口接口-win)
  - [8.6 番茄钟接口 pomodoro.*](#86-番茄钟接口-pomodoro)
  - [8.7 事件订阅 events.*](#87-事件订阅-events)
  - [8.8 导入导出文件格式](#88-导入导出文件格式)
- [九、快捷键速查](#九快捷键速查)
  - [9.1 应用内快捷键](#91-应用内快捷键)
  - [9.2 `g` 序列导航](#92-g-序列导航)
  - [9.3 局部快捷键](#93-局部快捷键)
- [十、数据存放与备份恢复](#十数据存放与备份恢复)
  - [10.1 数据目录结构](#101-数据目录结构)
  - [10.2 目录定位优先级](#102-目录定位优先级)
  - [10.3 首次启动的数据迁移](#103-首次启动的数据迁移)
  - [10.4 数据保护机制](#104-数据保护机制)
  - [10.5 备份策略](#105-备份策略)
  - [10.6 排查数据问题](#106-排查数据问题)
- [十一、测试与验证](#十一测试与验证)
  - [11.1 运行测试](#111-运行测试)
  - [11.2 存储恢复测试](#112-存储恢复测试scriptstest-store-recoveryjs)
  - [11.3 数据定位测试](#113-数据定位测试scriptstest-data-locationjs)
  - [11.4 类型检查](#114-类型检查)
  - [11.5 手工验证清单](#115-手工验证清单)
  - [11.6 打包产物校验](#116-打包产物校验scriptsverify-distjs)
- [十二、打包与部署](#十二打包与部署)
  - [12.1 生成安装包](#121-生成安装包)
  - [12.2 安装包配置](#122-安装包配置)
  - [12.3 卸载清理](#123-卸载清理buildinstallernsh)
  - [12.4 数据目录与安装目录的关系](#124-数据目录与安装目录的关系)
  - [12.5 部署检查清单](#125-部署检查清单)
- [十三、常见问题 FAQ](#十三常见问题-faq)
- [十四、代码现状备注](#十四代码现状备注)

---

## 一、快速开始

### 1.1 环境准备

| 项目 | 要求 | 说明 |
| :--- | :--- | :--- |
| **操作系统** | Windows 10 / 11 | 深度集成托盘、任务栏角标、Mica 材质等功能；其他平台可运行但会回退 |
| **Node.js** | **≥ 18.0.0**，推荐 **20 LTS / 22 LTS** | Vite 6 与 Electron 33 的最低要求；本项目实测 Node v22.22.2 |
| **npm** | ≥ 9 | 随 Node 附带即可 |
| **磁盘空间** | ≥ 500 MB | 依赖约 300 MB + 打包产物约 150 MB |
| **网络** | 首次 `npm install` 需要 | 依赖 Electron 二进制包；后续构建可离线 |

> [!TIP]
> 检查环境是否就绪：
> ```bash
> node -v   # 期望 v18.x 及以上
> npm -v
> ```

### 1.2 依赖安装

在项目根目录（即 `OrbitDeck/`）执行：

```bash
cd D:\dbsx\OrbitDeck
npm install
```

**安装过程会发生什么：**

1. 安装 `dependencies`（仅 `three@0.170.0`）与全部 `devDependencies`。
2. `electron` 的 postinstall 脚本会从 GitHub Release 下载 **Electron 33.2.1 的 Windows x64 发行包**（约 100 MB），解压到 `node_modules/electron/dist`。
3. 安装完成后，`node_modules/electron/dist/electron.exe` 应当存在。

> [!WARNING]
> **国内网络下载 Electron 失败**（`ETIMEDOUT` / `ETIMODTIMEDOUT` / `Invoke-WebRequest : 请求超时`）时，改用国内镜像：
> ```bash
> # CMD
> set ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/
> npm install
>
> # PowerShell
> $env:ELECTRON_MIRROR="https://npmmirror.com/mirrors/electron/"
> npm install
> ```
> 只改这一个环境变量即可，无需 `.npmrc` 持久化。

> [!NOTE]
> **零原生依赖**：项目刻意不使用 `better-sqlite3` 这类需要编译的模块，全部数据以 JSON 存储，因此不需要 Visual Studio Build Tools，跨机器构建不会因编译环境失败。

### 1.3 配置文件说明

项目共有 6 个配置文件，全部位于仓库根目录：

#### `package.json` —— 项目元信息与脚本

| 字段 | 值 / 说明 |
| :--- | :--- |
| `name` / `productName` | `orbitdeck` / `OrbitDeck` |
| `version` | `1.5.3` |
| `main` | `electron/main.js` —— Electron 主进程入口 |
| `description` | 开发者项目指挥中心 |
| `author` / `license` | `yyq` / `MIT` |
| `scripts` | 见 [1.4 启动命令速查](#14-启动命令速查) |
| `dependencies` | 仅 `three@0.170.0`（`ProjectCore` 3D 轨道场景使用） |
| `devDependencies` | `electron@^33.2.1`、`electron-builder@^25.1.8`、`vite@^6.0.7`、`react@^18.3.1`、`typescript@^5.7.2`、`tailwindcss@^3.4.17` 等 |
| `build.appId` | `com.orbitdeck.desktop` —— 同时用作 Windows 通知身份（AppUserModelID） |
| `build.electronDist` | `node_modules/electron/dist` —— **指向本地发行包**，避免打包时联网下载并规避缓存损坏 |
| `build.files` | 仅打包 `dist/**`、`electron/**`、`build/tray-*.png`、`build/icon.ico`、`package.json` |
| `build.win.target` | `nsis` + `x64` |
| `build.nsis` | 非一键安装、允许改安装目录、创建桌面与开始菜单快捷方式 |
| `build.directories.output` | `release` —— 打包产物目录 |

#### `vite.config.ts` —— 前端构建配置

```ts
export default defineConfig({
  base: './',                          // 相对路径，打包后用 file:// 加载也能正常工作
  plugins: [react()],
  resolve: {
    alias: { '@': resolve(__dirname, 'src') }   // @/ 指向 src/
  },
  server: {
    port: 5273,                        // 开发服务器端口
    strictPort: true                   // 端口被占用时直接报错，而不是静默换端口
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    chunkSizeWarningLimit: 2000
  }
})
```

> [!IMPORTANT]
> `strictPort: true` 意味着 **5273 端口被占用时 Vite 会直接启动失败**，而不是自动切换到 5274。这一点在排查「启动报错」时非常关键，详见 [1.7](#17-常见启动报错与解决方法)。

#### `tsconfig.json` —— TypeScript 配置

- `target: ES2020`，`jsx: "react-jsx"`（新 JSX 转换，无需 `import React`）
- `strict: true` —— 全量类型检查
- `paths: { "@/*": ["src/*"] }` —— 与 Vite 的 alias 对应
- `noEmit: true` —— 只做类型检查，编译交给 Vite（esbuild）
- `include: ["src"]` —— 只检查 `src/`，不检查 `electron/`（主进程是纯 JS）

#### `tailwind.config.js` —— 样式系统

- `darkMode: 'class'` —— 通过 `<html class="dark">` 切换明暗主题
- `content: ['./index.html', './src/**/*.{ts,tsx}']` —— Tailwind 扫描范围
- **中性色阶 `ink` 全部改用 OKLCH**（`oklch(98.5% 0.003 275)` …），与 `src/index.css` 和 Canvas 画布着色同源 —— 避免同一个灰在 UI 与 3D 画布上出现细微色偏
- 字体栈：`Inter var` → `Inter` → `-apple-system` → `Segoe UI` → `Microsoft YaHei UI` → `PingFang SC` → `Noto Sans SC`

#### `postcss.config.mjs` —— CSS 处理管线

```js
export default {
  plugins: {
    tailwindcss: {},
    autoprefixer: {}
  }
}
```

#### `index.html` —— 渲染进程入口

```html
<html lang="zh-CN" class="dark">
  <meta
    http-equiv="Content-Security-Policy"
    content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' http://localhost:5273 ws://localhost:5273"
  />
```

> [!NOTE]
> CSP 的 `connect-src` 白名单里包含 `http://localhost:5273` 与 `ws://localhost:5273`（Vite HMR 的 WebSocket）。**生产构建后这两个地址不会被使用**，但保留它们是为了让开发期 HMR 不被拦截。

### 1.4 启动命令速查

| 命令 | 作用 | 何时使用 |
| :--- | :--- | :--- |
| `npm run dev` | 启动 **Vite 开发服务器**（仅浏览器，不含 Electron） | 单独调 UI 样式时最快 |
| `npm run electron:dev` | **Electron + Vite 双进程**联调（推荐开发姿势） | 日常改代码 |
| `npm run electron:start` | 启动 Electron 加载**已构建**的 `dist/` | 验证生产构建结果 |
| `npm run build` | 仅构建渲染层到 `dist/` | 提交前构建 |
| `npm run preview` | 预览 `dist/` 静态产物（浏览器） | 检查打包产物 |
| `npm run dist` | 构建 + 打包 NSIS 安装程序 + **自动校验产物** | 出安装包 |
| `npm run pack:dir` | 仅解包目录（不生成安装包） | 快速验证打包 |
| `npm test` | 运行存储恢复与数据定位测试 | 改动 `electron/` 后必跑 |

#### 推荐开发流程（两条终端）

```bash
# 终端 1：启动 Vite 开发服务器（保持运行）
npm run dev

# 终端 2：启动 Electron 并连接开发服务器
npm run electron:dev
```

`electron:dev` 内部通过 `cross-env` 设置 `DEV_SERVER=http://localhost:5273`，主进程据此决定加载 URL 还是本地文件：

```js
// electron/main.js
const isDev = !!process.env.DEV_SERVER
const DEV_SERVER_URL = process.env.DEV_SERVER || 'http://localhost:5273'

if (isDev) {
  mainWindow.loadURL(DEV_SERVER_URL)
} else {
  mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
}
```

> [!TIP]
> 想要 **一条命令搞定**，直接跑 `npm run electron:dev` 即可 —— 但请确保 5273 端口空闲，或先单独启动 `npm run dev`。

### 1.5 开发模式与生产构建

两种模式的差异集中在 `electron/main.js` 的 `isDev` 分支上：

| 对比项 | 开发模式（`electron:dev`） | 生产构建（`npm run build` + `npm run electron:start`） |
| :--- | :--- | :--- |
| 加载方式 | `loadURL('http://localhost:5273')` | `loadFile('dist/index.html')` |
| 热更新 | ✅ Vite HMR，改代码即时刷新 | ❌ 需重新 `npm run build` |
| 渲染层调试 | DevTools 直接指向 Vite 源 | 需 `npm run preview` 配合 |
| `base` 路径 | `/`（开发服务器根） | `./`（相对，`file://` 协议下必需） |
| 打包 | 不适用 | `npm run dist` |

> [!IMPORTANT]
> **`npm run electron:start` 前必须先执行 `npm run build`**，否则 `dist/index.html` 不存在，窗口会白屏或报 `ERR_FILE_NOT_FOUND`。
> ```bash
> npm run build && npm run electron:start
> ```

### 1.6 本地访问地址

| 场景 | 地址 | 说明 |
| :--- | :--- | :--- |
| **Vite 开发服务器** | `http://localhost:5273` | 仅渲染层，**无 Electron API**（`window.api` 为 `undefined`） |
| **Vite HMR WebSocket** | `ws://localhost:5273` | 热更新通道，已加入 CSP 白名单 |
| **Electron 应用窗口** | 无 URL | 开发期指向 `localhost:5273`，生产期指向 `file:///.../dist/index.html` |
| **数据文件目录** | `D:\OrbitDeckData\` | 安装在 D 盘时的默认数据目录，见[第十章](#十数据存放与备份恢复) |
| **诊断日志** | `D:\OrbitDeckData\diagnostics.log` | 记录每次启动的数据路径与迁移过程 |

> [!NOTE]
> `npm run dev` 单独在浏览器打开时，因为没有 preload 注入的 `window.api`，应用会退化运行：数据不落盘、部分桌面集成功能不可用。**开发时请始终使用 `npm run electron:dev`。**

### 1.7 常见启动报错与解决方法

<details>
<summary><b>❌ <code>Port 5273 is already in use</code> —— 端口被占用</b></summary>

**原因**：`vite.config.ts` 设置了 `strictPort: true`，端口被占用时直接终止而不是自动换端口。

**排查与解决**：

```bash
# Windows 查看占用 5273 的进程
netstat -ano | findstr :5273
tasklist | findstr <PID>

# 结束占用进程
taskkill /PID <PID> /F
```

**或**修改端口（记得同步改 `index.html` 的 CSP `connect-src` 与 `package.json` 的 `electron:dev` 脚本）：
```ts
// vite.config.ts
server: { port: 5274, strictPort: true }
```
</details>

<details>
<summary><b>❌ <code>npm run electron:start</code> 打开后白屏</b></summary>

**原因**：`dist/` 目录不存在或构建产物不完整。主进程加载的是 `dist/index.html`。

**解决**：
```bash
npm run build
npm run electron:start
```
若仍白屏，打开 DevTools（`Ctrl+Shift+I`）看 Console 报错。
</details>

<details>
<summary><b>❌ <code>Invalid file descriptor to ICU data received</code></b></summary>

**原因**：Electron 发行包解压不完整 —— 本地 `%LOCALAPPDATA%\electron\Cache\electron-v*-win32-x64.zip` 下载被截断或损坏。7za 会「部分解压成功」且不报错，产物缺少 `icudtl.dat` 等关键文件，应用一装即崩。

**解决**（此问题已被 `scripts/verify-dist.js` 自动化拦截）：
```bash
# 删除损坏的缓存后重装
rmdir /s /q "%LOCALAPPDATA%\electron\Cache"
npm install
# 或直接复用本地发行包（项目默认就是这种配置）
```
</details>

<details>
<summary><b>❌ <code>npm run dist</code> 报「打包产物不完整（缺失 N 项）」</b></summary>

**原因**：这是 `scripts/verify-dist.js` 的主动拦截，提示 Electron 运行时文件缺失。

**解决**：
```bash
rmdir /s /q "%LOCALAPPDATA%\electron\Cache"
npm install
npm run dist
```
`build.electronDist` 已指向 `node_modules/electron/dist`，正常情况下不再触发下载。
</details>

<details>
<summary><b>❌ <code>npm install</code> 时 Electron 下载超时 / ETIMEDOUT</b></summary>

**解决**：设置国内镜像，见 [1.2 依赖安装](#12-依赖安装)。
</details>

<details>
<summary><b>❌ 应用启动后数据区是空的，提示「恢复 N 个项目」</b></summary>

**原因**：这是**保护机制**而非 bug —— 主数据文件读取失败时，界面会检测磁盘上是否还有非空快照（主文件 / 恢复快照 / 备份），有则显示恢复入口，绝不用空状态覆盖。

**解决**：
1. 点界面上的「恢复数据」按钮，从快照或备份自动恢复；
2. 或查看 `D:\OrbitDeckData\diagnostics.log`，确认实际读取的是哪个路径；
3. 也可从托盘右键菜单「从磁盘重新载入数据」。
</details>

<details>
<summary><b>❌ 窗口背景全黑（开启了 Mica 但系统是 Win10）</b></summary>

**原因**：`setBackgroundMaterial('mica')` 在 Win10 上是静默 no-op，但 `setBackgroundColor('#00000000')` 会真实生效 —— 窗口变纯黑。

**解决**：项目已内置防护，主进程 `isMicaSupported()` 会自行判版本，Win10 返回 `false` 并强制回退。同时设置页的「云母」选项在 Win10 上会被禁用：
```js
// electron/main.js
function isMicaSupported() {
  if (process.platform !== 'win32') return false
  const [major = 0, , build = 0] = String(process.getSystemVersion())
    .split('.').map((n) => parseInt(n, 10) || 0)
  return major > 10 || (major === 10 && build >= 22000)
}
```
</details>

<details>
<summary><b>❌ 全局快捷键 <code>Ctrl+Shift+A</code> 无效</b></summary>

**原因**：`globalShortcut.register()` 返回 `false`，通常是被其他软件占用。

**解决**：
1. 在「设置 → 桌面集成 → 全局快捷键」中关闭再开启（会重试注册）；
2. 检查其他软件（如输入法、截图工具）是否占用了 `Ctrl+Shift+A`；
3. 注册失败时应用会自动回滚开关状态并弹出警告提示。
</details>

<details>
<summary><b>❌ 数据写入失败 / 目录无权限</b></summary>

**原因**：默认数据目录位于**安装盘根目录**（如 `D:\OrbitDeckData`）。若安装到无写权限的位置（如 `C:\Program Files\`），写入会失败。

**解决**：用环境变量指定一个可写目录：
```bash
set ORBITDECK_DATA_DIR=D:\MyOrbitDeckData
```
或在「设置 → 数据管理 → 打开数据目录」确认实际路径。
</details>

<details>
<summary><b>❌ <code>npm run build</code> 报 TS 类型错误</b></summary>

**原因**：`vite build` 本身不做类型检查（esbuild 只转译），但 `tsc` 会。

**解决**：
```bash
npx tsc --noEmit          # 单独做类型检查
```
</details>

---

## 二、目录结构说明

```
OrbitDeck/
├── electron/                     # ===== Electron 主进程（Node.js 环境）=====
│   ├── main.js                   # 窗口/托盘/菜单/IPC 注册/生命周期/桌面集成
│   ├── preload.js                # contextBridge 安全桥接，暴露 window.api
│   ├── store.js                  # Store 类：JSON 原子写 + 自动备份 + 损坏恢复
│   ├── data-location.js          # 数据目录定位与旧数据迁移
│   └── migrate-user-data.js      # 旧版 userData 目录迁移兼容
│
├── src/                          # ===== 渲染进程（Chromium 环境）=====
│   ├── main.tsx                  # React 挂载入口
│   ├── App.tsx                   # 应用外壳：路由、快捷键、命令、导入导出、全局副作用
│   ├── types.ts                  # 全部数据模型 + 状态/优先级/主题色元数据表
│   ├── index.css                 # 设计令牌：OKLCH 语义变量、明暗主题、组件基类、动效
│   ├── vite-env.d.ts             # Vite 类型声明
│   ├── assets/
│   │   └── brand-icon.png        # 界面内 Logo（与桌面图标同源）
│   ├── lib/
│   │   ├── store.ts              # reducer：所有状态变更与业务规则（唯一写入口）
│   │   ├── selectors.ts          # 派生数据：统计、燃尽、速度、时间线、导入导出
│   │   ├── graph.ts              # 图谱数据派生：建节点/边、环检测、拓扑分层
│   │   ├── color.ts              # 颜色工具：色相计算、对比度、画布着色
│   │   └── utils.ts              # 日期、格式化、ID 生成、CSV 转义
│   ├── pages/                    # ===== 页面层（5 个路由页面）=====
│   │   ├── Dashboard.tsx         # 总览仪表盘
│   │   ├── Projects.tsx          # 全部项目（网格/列表/看板/时间线 四视图）
│   │   ├── Focus.tsx             # 今日聚焦 + 归档区（双导出）
│   │   ├── Insights.tsx          # 数据洞察（5 个 Tab）
│   │   └── Settings.tsx          # 设置
│   └── components/               # ===== 组件层 =====
│       ├── ProjectCore.tsx       # Three.js 3D 轨道场景（唯一使用 three.js 的地方）
│       ├── IsoCity.tsx           # 等距项目城市（Canvas 2D）
│       ├── IsoActivity.tsx       # 时间热力立方体阵列（Canvas 2D）
│       ├── IsoGantt.tsx          # 立体排期（Canvas 2D）
│       ├── TechGraph.tsx         # 力导向星图（Canvas 2D）
│       ├── ProjectDrawer.tsx     # 项目详情抽屉（概览/任务/动态/资料）
│       ├── ProjectForm.tsx       # 项目表单弹窗（基本信息/进度与标签/链接与路径）
│       ├── ProjectViews.tsx      # 视图切换控件（Segmented）
│       ├── ProjectForm 相关组件
│       ├── CommandPalette.tsx    # 命令面板
│       ├── QuickAdd.tsx          # 快速记录浮层
│       ├── Pomodoro.tsx          # 番茄钟
│       ├── Sidebar.tsx           # 左侧导航
│       ├── TitleBar.tsx          # 自定义标题栏
│       ├── TodayReport.tsx       # 今日战报
│       ├── Flip.tsx              # FLIP 共享元素转场
│       ├── Motion.tsx            # 动效基元
│       ├── ui.tsx                # UI 原语：Button/Modal/Dropdown/Segmented/Tooltip 等
│       └── icons.tsx             # 内联 SVG 图标集
│
├── scripts/                      # ===== 自动化脚本 =====
│   ├── test-store-recovery.js    # 存储恢复测试（7 个场景）
│   ├── test-data-location.js     # 数据目录定位与迁移测试
│   └── verify-dist.js            # 打包产物完整性校验（15 个关键文件 + 图标资源）
│
├── build/                        # ===== 图标与安装器资源（打包进 asar）=====
│   ├── icon.ico / icon.png / icon.svg / icon-1024.png
│   ├── tray-16/20/24/32/48/64.png      # 浅色主题托盘剪影
│   ├── tray-dark-16/20/24/32/48/64.png # 深色主题托盘剪影
│   └── installer.nsh             # NSIS 自定义卸载钩子
│
├── docs/                         # ===== 文档资源（不参与构建与打包）=====
│   ├── images/                   # 24 张界面截图
│   └── media/                    # 演示视频
│
├── public/favicon.png            # 网站图标
├── index.html                    # 渲染进程 HTML 入口（含 CSP）
├── package.json                  # 依赖与脚本
├── package-lock.json             # 依赖锁定
├── vite.config.ts                # Vite 构建配置
├── tsconfig.json                 # TypeScript 配置
├── tailwind.config.js            # Tailwind 主题
├── postcss.config.mjs            # PostCSS 管线
└── gen-seed.js                   # 演示数据生成脚本（产出 shots/seed.json）
```

> [!NOTE]
> `build.files` 白名单只包含 `dist/**`、`electron/**`、`build/tray-*.png`、`build/icon.ico`、`package.json`，因此 **`docs/`、`scripts/`、`src/` 都不会进入安装包**，文档体积不影响分发。

---

## 三、系统架构

### 3.1 总体架构图

```mermaid
graph TB
    subgraph USER["用户交互层"]
        Mouse["鼠标 / 触摸"]
        Keys["键盘快捷键"]
        Tray["系统托盘菜单"]
        WinMenu["应用菜单栏"]
    end

    subgraph MAIN["Electron 主进程 (Node.js)"]
        direction TB
        MW["main.js<br/>窗口生命周期 / 托盘 / 菜单 / IPC 注册"]
        MS["store.js<br/>Store 类<br/>原子写 · 备份 · 恢复"]
        MD["data-location.js<br/>数据目录定位与迁移"]
        MU["migrate-user-data.js<br/>旧 userData 迁移"]
    end

    subgraph BRIDGE["安全桥接 (contextIsolation + sandbox)"]
        PRE["preload.js<br/>contextBridge.exposeInMainWorld('api')"]
    end

    subgraph RENDER["渲染进程 (Chromium + React 18)"]
        direction TB
        APP["App.tsx<br/>路由 · 快捷键 · 命令 · 导入导出"]
        RED["store.ts reducer<br/>唯一状态写入口"]
        SEL["selectors.ts<br/>派生数据 · 统计 · 燃尽 · 速度"]
        UTIL["utils.ts / color.ts / graph.ts"]
        PAGES["pages/*<br/>Dashboard · Projects · Focus · Insights · Settings"]
        COMPS["components/*<br/>3D 可视化 · 抽屉 · 表单 · 面板"]
        subgraph CANVAS["渲染后端"]
            THREE["ProjectCore<br/>Three.js WebGL"]
            C2D["IsoCity / IsoActivity / IsoGantt / TechGraph<br/>Canvas 2D"]
        end
    end

    subgraph FS["文件系统"]
        DATA["orbitdeck-data.json<br/>主数据"]
        REC["orbitdeck-recovery.json<br/>非空恢复快照"]
        BK["backups/*.json<br/>自动备份 (保留 30 份)"]
        DIAG["diagnostics.log<br/>启动诊断"]
    end

    Mouse --> APP
    Keys --> APP
    Tray --> MW
    WinMenu --> MW

    APP <-->|"window.api.*"| PRE
    PRE <-->|"ipcRenderer.invoke"| MW
    MW --> MS
    MW --> MD
    MW --> MU
    APP --> RED
    RED --> SEL
    SEL --> UTIL
    APP --> PAGES
    PAGES --> COMPS
    COMPS --> CANVAS
    MS --> DATA
    MS --> REC
    MS --> BK
    MD --> DATA
    MD --> DIAG

    style MAIN fill:#1f2937,stroke:#6366f1,color:#e5e7eb
    style BRIDGE fill:#312e81,stroke:#818cf8,color:#e0e7ff
    style RENDER fill:#134e4a,stroke:#2dd4bf,color:#ccfbf1
    style FS fill:#3f3f46,stroke:#a1a1aa,color:#e4e4e7
    style CANVAS fill:#4c1d95,stroke:#a78bfa,color:#ede9fe
```

### 3.2 进程职责划分

| 层 | 文件 | 职责 | 关键约束 |
| :--- | :--- | :--- | :--- |
| **主进程** | `electron/main.js` | 创建窗口、托盘、菜单、注册 IPC、处理生命周期、桌面集成（全局快捷键 / 开机自启 / 协议注册 / 跳转列表 / Mica） | 拥有 Node 权限 |
| **主进程** | `electron/store.js` | 数据的唯一持久化出口：读、原子写、备份轮转、损坏恢复 | `SCHEMA_VERSION = 2` |
| **主进程** | `electron/data-location.js` | 决定数据落在哪个目录，首次启动时从旧位置迁入最新非空数据 | 旧文件只读保留，不删除 |
| **桥接层** | `electron/preload.js` | 通过 `contextBridge` 把主进程能力以白名单形式暴露给渲染层 | `contextIsolation: true` + `sandbox: true` + `nodeIntegration: false` |
| **渲染层** | `src/App.tsx` | 持有唯一 `AppState`、路由、全局快捷键、命令面板、导入导出、主题副作用 | 唯一 `useReducer` |
| **渲染层** | `src/lib/store.ts` | `reducer` 处理所有 action，是**唯一**的状态写入口 | 所有变更自动留痕日志 |
| **渲染层** | `src/lib/selectors.ts` | 从 `AppState` 派生统计、燃尽、速度、健康度、时间线、导出内容 | 纯函数，无副作用 |
| **渲染层** | `src/pages/*` | 纯展示 + 回调注入，不直接 `dispatch` | 页面间状态由 App 提升 |

> [!IMPORTANT]
> **安全模型**：`contextIsolation: true` + `sandbox: true` + `nodeIntegration: false` 三重防护，渲染层无法直接访问 `fs` / `path`，所有文件操作必须经过 `window.api` 白名单。

### 3.3 核心数据流

```mermaid
flowchart LR
    A["用户操作<br/>点击 / 快捷键 / 拖拽"] --> B["页面组件<br/>props 回调"]
    B --> C["App.tsx<br/>dispatch action"]
    C --> D["reducer<br/>src/lib/store.ts"]
    D --> E["新的 AppState"]
    E --> F["useMemo 派生<br/>selectors.ts"]
    F --> G["界面重新渲染"]
    E -.->|"防抖 260ms"| H["window.api.db.save"]
    H --> I["主进程 Store.save<br/>串行化写入队列"]
    I --> J["flush()<br/>写 tmp → rename 原子替换"]
    J --> K["orbitdeck-data.json"]
    I --> L["writeRecovery()<br/>非空快照（≥60s 间隔）"]
    L --> M["orbitdeck-recovery.json"]
    I --> N["backup()<br/>每 6 小时，保留 30 份"]
    N --> O["backups/orbitdeck-*.json"]

    style D fill:#4c1d95,stroke:#a78bfa,color:#ede9fe
    style J fill:#134e4a,stroke:#2dd4bf,color:#ccfbf1
    style K fill:#3f3f46,stroke:#a1a1aa,color:#e4e4e7
```

**关键机制说明：**

| 机制 | 实现位置 | 说明 |
| :--- | :--- | :--- |
| **防抖保存** | `App.tsx` state 变化的 `useEffect` | 260ms 防抖，避免拖进度条时高频写盘 |
| **原子写入** | `store.js` `flush()` | 先写 `xxx.tmp`，再 `rename` 替换，杜绝半截文件 |
| **串行队列** | `store.js` `save()` | `writeQueue = writeQueue.then(...)`，防止并发写互相覆盖 |
| **恢复快照** | `store.js` `writeRecovery()` | 只在有非空项目时写；两次写入间隔 ≥ 60 秒 |
| **写入保护** | `store.js` `flush()` 开头 | `loadError` 非空时**拒绝写回**，保护损坏现场 |
| **自动备份** | `main.js` 定时器 | 启动时（距上次 > 4h）+ 每 6 小时一次，轮转保留 30 份 |

---

## 四、数据模型与 E-R 图

### 4.1 E-R 图

```mermaid
erDiagram
    APP_STATE ||--o{ PROJECT : "包含"
    APP_STATE ||--o{ TASK : "包含"
    APP_STATE ||--o{ LOG_ENTRY : "包含"
    APP_STATE ||--|| SETTINGS : "全局配置"
    APP_STATE ||--o| POMODORO_STATE : "番茄钟运行时"

    PROJECT ||--o{ TASK : "拥有任务"
    PROJECT ||--o{ LOG_ENTRY : "产生动态"
    PROJECT ||--o{ PROJECT_LINK : "附加链接"
    PROJECT }o--o{ TAG : "打标签"

    TASK ||--o{ SUBTASK : "拆分子任务"
    TASK }o--o{ TASK : "前置依赖 dependsOn"

    PROJECT {
        string id PK "prj_ 前缀，uid() 生成"
        string name "项目名称"
        string summary "一句话简介"
        string description "详细描述"
        string status "planning|active|paused|blocked|done|archived"
        string priority "low|medium|high|urgent"
        string color "项目标识色 #RRGGBB"
        number progress "0-100 进度百分比"
        string tags "标签数组"
        string stack "技术栈数组"
        string path "本地项目路径"
        string repoUrl "代码仓库地址"
        string demoUrl "演示/线上地址"
        date startDate "开始日期 可空"
        date dueDate "截止日期 可空"
        date completedAt "完成时间 可空"
        boolean starred "是否收藏"
        boolean pinned "是否置顶"
        boolean archived "是否归档"
        number order "自定义排序序号"
        number estimateHours "预估工时"
        number loggedHours "已投入工时"
        datetime createdAt "创建时间 ISO8601"
        datetime updatedAt "最后更新时间 ISO8601"
    }

    TASK {
        string id PK "tsk_ 前缀"
        string projectId FK "所属项目 id"
        string title "任务标题"
        string description "任务描述"
        string status "todo|doing|review|done"
        string priority "low|medium|high|urgent"
        string tags "标签数组"
        date dueDate "截止日期 可空"
        number estimateHours "预估工时"
        number loggedHours "实际投入"
        number order "项目内排序"
        string subtasks "内嵌子任务数组"
        string dependsOn "前置任务 id 数组"
        datetime createdAt "创建时间"
        datetime updatedAt "更新时间"
        datetime completedAt "完成时间 可空"
    }

    SUBTASK {
        string id PK "sub_ 前缀"
        string title "子任务标题"
        boolean done "是否完成"
    }

    LOG_ENTRY {
        string id PK "log_ 前缀"
        string projectId FK "关联项目 id"
        string kind "created|status|progress|note|task|milestone|link|archived|imported"
        string text "动态正文"
        string from "变更前值 可选"
        string to "变更后值 可选"
        number value "数值型变更 可选"
        datetime at "发生时间"
    }

    PROJECT_LINK {
        string id PK "lnk_ 前缀"
        string label "链接显示名"
        string url "链接地址"
    }

    SETTINGS {
        string theme "dark|light"
        string accent "8 种预设强调色名"
        string accentCustom "自定义强调色 HEX"
        string view "grid|list|board|timeline"
        string density "compact|comfortable|spacious"
        number firstDayOfWeek "每周起始日 0-6"
        object pomodoro "番茄钟四参数"
        boolean autoBackup "是否自动备份"
        datetime lastBackupAt "上次备份时间 可空"
        boolean notifications "是否通知"
        boolean globalQuickAdd "全局快捷键开关"
        boolean launchAtLogin "开机自启开关"
        string windowMaterial "default|mica"
    }

    POMODORO_STATE {
        string mode "work|short|long"
        number secondsLeft "剩余秒数"
        number round "当前轮次"
        boolean running "是否运行中"
        datetime endAt "结束时间戳 可空"
    }

    TAG {
        string name PK "标签名"
    }
```

> [!NOTE]
> **所有实体都是同一个 `AppState` 对象内的字段**，不存在多表 JOIN。E-R 图描述的是**逻辑关系**，物理存储是单个 JSON 文件（`orbitdeck-data.json`）。这样做的收益是：导入导出、备份、迁移都只是复制一个文件，不需要处理数据库一致性。

### 4.2 实体字段说明表

#### `PROJECT`（项目）—— `src/types.ts`

| 字段 | 类型 | 必填 | 默认值 | 说明 |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `string` | ✅ | `uid('prj')` | 主键，格式 `prj_<base36时间><随机>` |
| `name` | `string` | ✅ | `'未命名项目'` | 项目名称 |
| `summary` | `string` | — | `''` | 一句话简介，用于搜索与导出 |
| `description` | `string` | — | `''` | 详细描述（Markdown 纯文本） |
| `status` | `ProjectStatus` | ✅ | `'planning'` | 见 [4.3 枚举字典](#43-枚举值字典) |
| `priority` | `Priority` | ✅ | `'medium'` | 紧急度，决定排序与视觉权重 |
| `color` | `string` | ✅ | `'#6366f1'` | 标识色，`^#[0-9a-fA-F]{6}$` 校验，不合法回退默认色 |
| `progress` | `number` | ✅ | `0` | 0–100，整数，被 `clamp()` 钳制 |
| `tags` | `string[]` | — | `[]` | 标签，来自 `DEFAULT_TAGS` 或自定义 |
| `stack` | `string[]` | — | `[]` | 技术栈，来自 `STACK_PRESETS`（28 个预设） |
| `links` | `ProjectLink[]` | — | `[]` | 自定义链接，见下方 `PROJECT_LINK` |
| `path` | `string` | — | `''` | 本地项目目录，可一键在资源管理器打开 |
| `repoUrl` | `string` | — | `''` | 代码仓库地址 |
| `demoUrl` | `string` | — | `''` | 演示 / 线上地址 |
| `startDate` | `string \| null` | — | 今天 | 开始日期 `YYYY-MM-DD` |
| `dueDate` | `string \| null` | — | `null` | 截止日期，参与健康度判定 |
| `completedAt` | `string \| null` | — | `null` | 完成时间，置为 `done` 时自动写入 |
| `starred` | `boolean` | ✅ | `false` | 收藏，排序时优先于普通项目 |
| `pinned` | `boolean` | ✅ | `false` | 置顶，排序时**最高优先级** |
| `archived` | `boolean` | ✅ | `false` | 归档，移出主视图进入归档区 |
| `order` | `number` | ✅ | `Date.now()` | 手动排序序号 |
| `estimateHours` | `number` | ✅ | `0` | 预估工时（小时） |
| `loggedHours` | `number` | ✅ | `0` | 已投入工时（小时） |
| `createdAt` | `string` | ✅ | `nowISO()` | 创建时间 ISO8601 |
| `updatedAt` | `string` | ✅ | `nowISO()` | 最后更新时间，**停滞检测的依据** |

#### `TASK`（任务）—— `src/types.ts`

| 字段 | 类型 | 必填 | 默认值 | 说明 |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `string` | ✅ | `uid('tsk')` | 主键 |
| `projectId` | `string` | ✅ | — | 外键 → `PROJECT.id`，**删除项目时级联删除** |
| `title` | `string` | ✅ | `'新任务'` | 任务标题 |
| `description` | `string` | — | `''` | 详细描述 |
| `status` | `TaskStatus` | ✅ | `'todo'` | `todo` / `doing` / `review` / `done` |
| `priority` | `Priority` | ✅ | `'medium'` | 同项目优先级字典 |
| `tags` | `string[]` | — | `[]` | 任务级标签 |
| `dueDate` | `string \| null` | — | `null` | 截止日期，参与「今日聚焦」判定 |
| `estimateHours` | `number` | ✅ | `0` | 预估工时，燃尽图权重来源之一 |
| `loggedHours` | `number` | ✅ | `0` | 实际投入，迭代速度的工时统计来源 |
| `order` | `number` | ✅ | `Date.now()` | 项目内排序 |
| `subtasks` | `SubTask[]` | — | `[]` | 子任务数组，**完成度向上影响项目进度** |
| `dependsOn` | `string[]` | — | `[]` | 前置依赖任务 id；规范化时去重 + 去自引用 |
| `createdAt` / `updatedAt` / `completedAt` | `string` | ✅ | `nowISO()` | 三个时间戳；`completedAt` 在状态变为 `done` 时自动写入，离开 `done` 时清空 |

#### `LOG_ENTRY`（动态日志）—— `src/types.ts`

| 字段 | 类型 | 必填 | 说明 |
| :--- | :--- | :---: | :--- |
| `id` | `string` | ✅ | 主键 `log_` 前缀 |
| `projectId` | `string` | ✅ | 外键 → `PROJECT.id`；删除项目时级联删除 |
| `kind` | `LogKind` | ✅ | 9 种动态类型，见 [4.3](#43-枚举值字典) |
| `text` | `string` | ✅ | 动态正文，如「进度 20% → 45%」 |
| `from` / `to` | `string?` | — | 变更前后值，用于状态/进度类动态 |
| `value` | `number?` | — | 数值型变更（进度百分比、任务增减数） |
| `at` | `string` | ✅ | 发生时间 ISO8601 |

> [!NOTE]
> 日志总数上限 `MAX_LOGS = 3000`，超出后从尾部丢弃最旧的记录（`src/lib/store.ts`）。

#### `SETTINGS`（全局配置）—— `src/types.ts`

| 字段 | 类型 | 默认值 | 说明 |
| :--- | :--- | :--- | :--- |
| `theme` | `'dark' \| 'light'` | `'dark'` | 主题，切换 `<html>` 的 `dark` class |
| `accent` | `AccentName` | `'indigo'` | 8 种预设强调色之一 |
| `accentCustom` | `string` | `'#6366f1'` | 自定义强调色 HEX |
| `view` | `ViewMode` | `'grid'` | 项目页默认视图 |
| `density` | `'compact' \| 'comfortable' \| 'spacious'` | `'comfortable'` | 信息密度 |
| `firstDayOfWeek` | `number` | `1` | 每周起始日（1 = 周一） |
| `pomodoro` | `{work, shortBreak, longBreak, rounds}` | `{25,5,15,4}` | 番茄钟四参数（分钟） |
| `autoBackup` | `boolean` | `true` | 自动备份开关 |
| `lastBackupAt` | `string \| null` | `null` | 上次备份时间 |
| `notifications` | `boolean` | `true` | 系统通知开关 |
| `globalQuickAdd` | `boolean` | `false` | 全局快捷键 `Ctrl+Shift+A` 开关 |
| `launchAtLogin` | `boolean` | `false` | 开机自启开关 |
| `windowMaterial` | `'default' \| 'mica'` | `'default'` | 窗口材质，Win11 才支持 mica |

#### `SUBTASK` / `PROJECT_LINK` / `POMODORO_STATE`

| 实体 | 字段 | 说明 |
| :--- | :--- | :--- |
| `SUBTASK` | `id` / `title` / `done` | 内嵌在 `Task.subtasks`，**不单独存储**，完成度按比例折算进项目进度 |
| `PROJECT_LINK` | `id` / `label` / `url` | 内嵌在 `Project.links`，可自定义任意数量的附加链接 |
| `POMODORO_STATE` | `mode` / `secondsLeft` / `round` / `running` / `endAt` | 番茄钟运行时状态，持久化到 `AppState.pomodoroState`（类型为 `unknown`，主进程不解析） |

### 4.3 枚举值字典

#### `ProjectStatus`（项目状态）

| 值 | 中文标签 | Tailwind 类 | 原始色值 | 含义 |
| :--- | :--- | :--- | :--- | :--- |
| `planning` | 规划中 | `bg-info` | `var(--info)` | 想法阶段，尚未动手 |
| `active` | 进行中 | `bg-[var(--success)]` | `var(--success)` | 当前正在推进 |
| `paused` | 已暂停 | `bg-[var(--warning)]` | `var(--warning)` | 主动搁置 |
| `blocked` | 已阻塞 | `bg-[var(--danger)]` | `var(--danger)` | 被外部因素卡住 |
| `done` | 已完成 | `bg-[var(--accent)]` | `#8b5cf6` | 已交付 |
| `archived` | 已归档 | `bg-ink-400` | `var(--text-3)` | 移出主视图 |

> [!NOTE]
> `done` 固定用紫色 `#8b5cf6` 而非语义四色 —— 语义色（danger/warning/success/info）里没有紫色位，而紫色已在看板、进度环等多处承载「已完成」的心智。

#### `TaskStatus`（任务状态）

| 值 | 中文标签 | 原始色值 |
| :--- | :--- | :--- |
| `todo` | 待开始 | `var(--text-3)` |
| `doing` | 进行中 | `var(--accent)` |
| `review` | 待验收 | `var(--warning)` |
| `done` | 已完成 | `var(--success)` |

#### `Priority`（优先级）

| 值 | 中文标签 | 排序权重 | 强度条 | 原始色值 |
| :--- | :--- | :---: | :---: | :--- |
| `urgent` | 紧急 | 0 | ████ (4) | `var(--danger)` |
| `high` | 高 | 1 | ███ (3) | `var(--attention)` |
| `medium` | 中 | 2 | ██ (2) | `var(--warning)` |
| `low` | 低 | 3 | █ (1) | `var(--text-3)` |

#### `LogKind`（动态类型）

`created` 创建 · `status` 状态变更 · `progress` 进度变更 · `note` 手记 · `task` 任务变更 · `milestone` 里程碑 · `link` 链接 · `archived` 归档 · `imported` 导入

#### `AccentName`（8 种强调色）

| 名称 | 中文 | HEX |
| :--- | :--- | :--- |
| `indigo` | 靛蓝 | `#6366f1` |
| `violet` | 紫罗兰 | `#8b5cf6` |
| `fuchsia` | 品红 | `#d946ef` |
| `rose` | 玫瑰 | `#f43f5e` |
| `amber` | 琥珀 | `#f59e0b` |
| `emerald` | 翡翠 | `#10b981` |
| `sky` | 天青 | `#0ea5e9` |
| `cyan` | 青碧 | `#06b6d4` |

#### `PROJECT_COLORS`（12 色项目标识色板）

设计原则（`src/types.ts` 注释原文）：**明度分层**（不是 12 个同等亮度的色相堆叠）、**色相分组**（蓝紫 → 青 → 琥珀 → 品红 → 绿，冷暖交替）、**与主题呼应**（主色偏品牌靛蓝）。

`#818cf8` `#22d3ee` `#fbbf24` `#f472b6` `#34d399` `#a78bfa` `#38bdf8` `#fb923c` `#4ade80` `#e879f9` `#2dd4bf` `#94a3b8`

---

## 五、核心业务流程图

### 5.1 应用启动与数据恢复流程

```mermaid
flowchart TD
    Start(["启动 OrbitDeck"]) --> Lock{"申请单实例锁<br/>requestSingleInstanceLock"}
    Lock -->|"失败"| Quit["app.quit() 退出"]
    Lock -->|"成功"| Ready["app.whenReady()"]

    Ready --> Migrate["migrateLegacyUserData<br/>迁移旧版 userData 目录"]
    Migrate --> Prepare["prepareDataDir<br/>定位并创建数据目录"]
    Prepare --> Resolve{"数据目录解析规则"}
    Resolve -->|"ORBITDECK_DATA_DIR 环境变量"| R1["使用指定目录"]
    Resolve -->|"非 C 盘安装"| R2["安装盘根目录\\OrbitDeckData"]
    Resolve -->|"C 盘安装"| R3["文档\\OrbitDeck数据"]
    R1 --> Migrate2
    R2 --> Migrate2
    R3 --> Migrate2

    Migrate2{"存在 .orbitdeck-initialized<br/>标记文件？"} -->|"否 且主数据为空"| Scan["扫描候选数据源<br/>旧 AppData / 恢复快照 / 文档备份 / 旧备份"]
    Scan --> Pick{"找到非空数据？"}
    Pick -->|"是"| Copy["原子复制最新的一份到主数据<br/>旧文件只读保留"]
    Pick -->|"否"| Skip["保持空状态"]
    Migrate2 -->|"是"| Skip
    Copy --> Store["new Store(dataFile)"]
    Skip --> Store

    Store --> Load{"读取主文件"}
    Load -->|"成功"| Normal["migrate 规范化<br/>补全缺失字段"]
    Load -->|"失败"| Archive["archiveBroken<br/>归档为 corrupt-时间戳.json"]
    Archive --> Recovery{"恢复快照非空？"}
    Recovery -->|"是"| FromRec["从恢复快照载入<br/>并 flush 写回"]
    Recovery -->|"否"| Backup{"备份中存在非空数据？"}
    Backup -->|"是"| FromBk["从备份载入<br/>并 flush 写回"]
    Backup -->|"否"| Protect["保护模式<br/>loadError 置位<br/>拒绝写回主文件"]
    Normal --> Backup2
    FromRec --> Backup2
    FromBk --> Backup2
    Protect --> Health

    Backup2["兜底备份检查<br/>距上次 > 4 小时则备份"] --> Health["registerIpc + buildMenu"]
    Health --> Desktop["Windows 桌面集成<br/>AppUserModelID / 跳转列表 / 协议注册"]
    Desktop --> Win["createWindow 创建窗口"]
    Win --> Tray["createTray 创建托盘"]
    Tray --> Restore["恢复桌面集成设置<br/>全局快捷键 / Mica"]
    Restore --> Power["powerMonitor 监听锁屏与休眠"]
    Power --> Done(["就绪"])

    Protect --> Health
    style Copy fill:#134e4a,stroke:#2dd4bf,color:#ccfbf1
    style Protect fill:#7f1d1d,stroke:#ef4444,color:#fee2e2
    style Normal fill:#312e81,stroke:#818cf8,color:#e0e7ff
```

> [!IMPORTANT]
> **保护模式是刻意设计**：当主数据无法读取且没有任何可恢复副本时，`store.loadError` 会被置位，此时 `flush()` 直接返回 `false` —— **绝不会用空状态覆盖掉可能还在别处的数据**。界面会进入恢复入口，让用户主动选择。

### 5.2 项目状态机

```mermaid
stateDiagram-v2
    [*] --> planning : 创建项目 newProject()

    planning --> active : 状态变更<br/>PROJECT_STATUS
    planning --> archived : 归档
    planning --> done : 进度达 100%

    active --> paused : 主动暂停
    active --> blocked : 被阻塞
    active --> done : 进度达 100%<br/>或状态直设
    active --> planning : 回退

    paused --> active : 恢复推进
    paused --> archived : 归档

    blocked --> active : 阻塞解除
    blocked --> archived : 归档

    done --> active : 重新打开<br/>completedAt 清空
    done --> archived : 归档

    archived --> planning : 恢复归档<br/>PROJECT_UPDATE archived=false

    note right of done
        置为 done 时：
        · progress 自动 = 100
        · completedAt = nowISO()
        · 写入 status 类型动态日志
    end note

    note right of archived
        archived 是独立布尔字段，
        与 status 正交存在。
        归档后从主视图消失，
        进入「归档区」页面。
    end note
```

**状态变更的副作用（`src/lib/store.ts` `PROJECT_STATUS`）：**

```ts
case 'PROJECT_STATUS': {
  const prev = state.projects.find((p) => p.id === action.id)
  if (!prev || prev.status === action.status) return state
  const patch: Partial<Project> = { status: action.status }
  if (action.status === 'done') {
    patch.progress = 100                                    // 完成即 100%
    patch.completedAt = nowISO()                            // 记录完成时间
  }
  if (prev.status === 'done' && action.status !== 'done') {
    patch.completedAt = null                                // 离开完成态则清空时间
  }
  return {
    ...state,
    projects: state.projects.map((p) => (p.id === action.id ? touch(p, patch) : p)),
    logs: [
      newLog(action.id, 'status', `状态 ${label(prev.status)} → ${label(action.status)}`, {
        from: prev.status,
        to: action.status
      }),
      ...state.logs
    ]
  }
}
```

### 5.3 任务进度自动推导流程

```mermaid
flowchart TD
    Trigger["TASK_UPDATE<br/>修改了 status 或 subtasks"] --> Collect["收集同项目所有任务<br/>projTasks"]
    Collect --> Filter{"relevant 过滤<br/>status !== 'done' 或 有 completedAt"}
    Filter -->|"无相关任务"| Null["derivedProgress 返回 null<br/>保持原进度不变"]
    Filter -->|"有"| Loop["遍历每个任务"]

    Loop --> HasSub{"该任务有子任务？"}
    HasSub -->|"是"| Unit["unit = 子任务总数<br/>doneUnit = 已完成子任务数"]
    HasSub -->|"否"| Unit2["unit = 1<br/>doneUnit = status==='done' ? 1 : 0"]

    Unit --> Sum["total += unit<br/>done += doneUnit"]
    Unit2 --> Sum
    Sum --> More{"还有任务？"}
    More -->|"是"| Loop
    More -->|"否"| Calc["progress = clamp(done / total × 100)"]

    Calc --> Diff{"与项目当前进度不同？"}
    Diff -->|"相同"| Noop["不改动"]
    Diff -->|"不同"| Update["touch 项目：progress = 新值"]
    Update --> Reaches{"新进度 ≥ 100？"}
    Reaches -->|"是"| AutoDone["status = 'done'<br/>completedAt = nowISO()"]
    Reaches -->|"否"| Done["完成"]

    AutoDone --> Done
    Null --> Done
    Noop --> Done
    Done(["项目进度更新完毕"])

    style Update fill:#312e81,stroke:#818cf8,color:#e0e7ff
    style AutoDone fill:#134e4a,stroke:#2dd4bf,color:#ccfbf1
```

**核心实现（`src/lib/store.ts` `derivedProgress`）：**

```ts
/** 项目进度：由已完成任务占比 + 子任务占比推导（用户可手动覆盖） */
export function derivedProgress(tasks: Task[]): number | null {
  const relevant = tasks.filter((t) => t.status !== 'done' || t.completedAt)
  if (!relevant.length) return null
  let total = 0
  let done = 0
  for (const t of relevant) {
    const subs = t.subtasks || []
    const unit = subs.length ? subs.length : 1
    const doneUnit = subs.length ? subs.filter((s) => s.done).length : t.status === 'done' ? 1 : 0
    total += unit
    done += doneUnit
  }
  return clamp((done / total) * 100)
}
```

> [!NOTE]
> **子任务权重更高**：有 3 个子任务的任务占 3 个权重单位（而不是 1 个），所以一个拆得细的任务对项目进度的影响更大。这符合直觉 —— 拆得细说明这件事更复杂。

> [!IMPORTANT]
> **单向推导，不会回退**：项目一旦因为任务全部完成而变成 `done`，之后再去改动某个任务，项目**不会退回 `active`**（代码里 `reachesDone && p.status !== 'done'` 做了保护）。这是刻意为之 —— 避免用户取消勾选一个子任务就让已交付的项目「复活」。

### 5.4 数据持久化时序

```mermaid
sequenceDiagram
    participant U as 用户
    participant UI as 页面组件
    participant App as App.tsx
    participant Red as reducer
    participant Pre as preload.js
    participant Main as main.js
    participant Store as Store (store.js)
    participant FS as 文件系统

    U->>UI: 勾选任务 / 拖动进度条
    UI->>App: onTaskToggle(id) / onProgress(id, v)
    App->>Red: dispatch({type:'TASK_UPDATE', ...})
    Red->>Red: 更新任务 + 推导项目进度
    Red->>Red: 追加 status / progress 类型日志
    Red-->>App: 新 AppState
    App-->>UI: 重新渲染

    Note over App,FS: state 变化触发防抖保存（260ms）
    App->>Pre: window.api.db.save(state)
    Pre->>Main: ipcRenderer.invoke('db:save', state)
    Main->>Store: store.save(state)
    Store->>Store: writeQueue = writeQueue.then(...)
    Store->>FS: writeFileSync(tmp)
    Store->>FS: renameSync(tmp → orbitdeck-data.json)
    Store->>FS: writeRecovery()<br/>非空快照，间隔 ≥60s
    Store-->>Main: true
    Main-->>Pre: true
    Pre-->>App: true

    Note over Store,FS: 每 6 小时 / 启动时（距上次>4h）
    Store->>FS: writeFileSync(backups/orbitdeck-时间戳.json)
    Store->>Store: pruneBackups(30) 保留最近 30 份
```

**原子写入实现（`src/../electron/store.js` `flush()`）：**

```js
/** 同步原子写：先写临时文件再 rename，避免半截文件 */
flush() {
  if (this.loadError) {
    console.error('[store] flush blocked because data was not loaded cleanly')
    return false
  }
  this.state.updatedAt = new Date().toISOString()
  const json = JSON.stringify(this.state, null, 2)
  try {
    fs.mkdirSync(this.dirname(), { recursive: true })
    fs.writeFileSync(this.tmp, json, 'utf8')
    fs.renameSync(this.tmp, this.file)      // ← 原子替换
    this.writeRecovery(false)
    return true
  } catch (err) {
    console.error('[store] flush failed:', err.message)
    return false
  }
}
```

> [!NOTE]
> `fs.renameSync` 在同一文件系统内是原子操作 —— 要么完整替换，要么完全不动。因此即使写到一半断电，主数据文件也不会变成半截 JSON。

### 5.5 番茄钟时序

```mermaid
sequenceDiagram
    participant U as 用户
    participant P as Pomodoro.tsx
    participant App as App.tsx
    participant Pre as preload.js
    participant Main as main.js
    participant NT as 系统通知

    U->>P: 点击「开始」
    P->>App: onChange({mode, secondsLeft, running:true, endAt})
    App->>App: dispatch POMODORO
    App->>Pre: window.api.pomodoro.schedule({at: endAt, title, body})
    Pre->>Main: ipcRenderer.invoke('pomodoro:schedule', payload)
    Main->>Main: setTimeout(delay)<br/>校验：delay < -1000ms 或 > 12h 则拒绝
    Main-->>Pre: true

    Note over Main: 计时在主进程，窗口最小化也能准点提醒

    alt 计时到点
        Main->>NT: new Notification({title, body}).show()
        NT-->>U: 系统级弹窗提醒
    else 用户锁屏或休眠
        Main->>Main: powerMonitor 'lock-screen' / 'suspend'
        Main->>Pre: webContents.send('power:pause')
        Pre->>App: onPowerPause → 暂停渲染层 tick
    end

    U->>P: 手动取消
    P->>Pre: window.api.pomodoro.cancel()
    Pre->>Main: ipcRenderer.invoke('pomodoro:cancel')
    Main->>Main: clearTimeout(pomodoroTimer)
```

> [!IMPORTANT]
> **为什么定时器放在主进程？** 渲染进程在窗口最小化时会被 Chromium 节流，定时器可能停摆。主进程的 `setTimeout` 不受影响，因此番茄钟到点提醒是准点的。同时 `BrowserWindow` 的 `backgroundThrottling: false` 也保证渲染层 tick 继续跑。

### 5.6 任务依赖图构建流程

```mermaid
flowchart TD
    Input["state.tasks 全部任务"] --> Build["构建节点集合<br/>node = {id, title, status, projectId}"]
    Build --> Edges["构建边集合<br/>edge = {from: dependsOn, to: taskId}"]
    Edges --> Clean["清洗：去重 + 去自引用<br/>normalizeTask 已保证"]

    Clean --> Detect{"存在循环依赖？"}
    Detect -->|"是"| Cycle["标记环内节点<br/>渲染时红环警示"]
    Detect -->|"否"| NoCycle["无环"]

    Cycle --> Topo
    NoCycle --> Topo["拓扑分层<br/>按依赖深度分层"]

    Topo --> Layout["力导向布局 layout()<br/>TechGraph.tsx 私有函数"]
    Layout --> Iter["迭代收敛<br/>斥力 + 弹簧 + 向心力"]
    Iter --> Canvas["Canvas 2D 绘制<br/>节点 + 边 + 标签"]

    Canvas --> Hover{"用户交互"}
    Hover -->|"悬停节点"| Tip["显示节点详情浮层"]
    Hover -->|"拖拽"| Drag["节点跟随鼠标<br/>固定该节点位置"]
    Hover -->|"滚轮"| Zoom["缩放画布"]
    Hover -->|"点击"| Select["回调 onSelect(projectId)<br/>打开项目详情"]

    style Cycle fill:#7f1d1d,stroke:#ef4444,color:#fee2e2
    style Layout fill:#312e81,stroke:#818cf8,color:#e0e7ff
```

> [!NOTE]
> **依赖数据来自 `Task.dependsOn`** —— 数组元素是**前置任务 id**。含义是「本任务开始前必须先完成的其他任务」。规范化时（`normalizeTask`）会自动去重并剔除自引用，避免自环导致星图渲染死循环。

---

## 六、逐模块功能与实现

> 本章所有代码片段均取自仓库真实文件，标注了文件路径与行号区间。

### 6.1 主进程层（`electron/`）

#### 6.1.1 `electron/main.js`（917 行）—— 应用外壳的主控

**职责**：窗口生命周期、系统托盘、应用菜单、IPC 注册、桌面集成（全局快捷键 / 开机自启 / 协议注册 / 跳转列表 / Mica 材质）、单实例锁、自动备份定时器。

**窗口创建 `createWindow()`**：

```js
// electron/main.js:64-90
function createWindow() {
  const saved = readWindowState()

  mainWindow = new BrowserWindow({
    width: saved.width || 1440,
    height: saved.height || 900,
    x: saved.x,
    y: saved.y,
    minWidth: 1080,
    minHeight: 680,
    show: false,                       // 先隐藏，ready-to-show 时再显示，避免白屏闪烁
    frame: false,                      // 无边框窗口，配合自定义 TitleBar
    backgroundColor: '#0b0d12',
    title: 'OrbitDeck',
    icon: path.join(__dirname, '..', 'build', 'icon.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,                   // preload 只用 contextBridge / ipcRenderer / webUtils，可开沙箱
      spellcheck: false,
      // 窗口隐藏时不做计时器节流：番茄钟后台计时要继续跑
      backgroundThrottling: false
    }
  })
```

**关键设计点：**

| 机制 | 实现 | 为什么 |
| :--- | :--- | :--- |
| **关闭不退出** | `mainWindow.on('close')` 中 `event.preventDefault()` + `hide()` | 应用常驻托盘，随时可被全局快捷键唤起 |
| **窗口位置记忆** | `resize`/`move`/`maximize` 事件 → 400ms 防抖 → 写入 `userData/window-state.json` | 下次启动恢复上次位置 |
| **外部链接外跳** | `setWindowOpenHandler` → `shell.openExternal(url)` | 仓库地址、演示地址用系统浏览器打开，不在应用内导航 |
| **导航限制** | `will-navigate` 中只允许 `DEV_SERVER_URL` 与 `file://` | 防止渲染层被劫持跳转到外部站点 |
| **单实例** | `app.requestSingleInstanceLock()` | 第二次启动时聚焦已有窗口并 `reloadStoreFromDisk()` |

**托盘与菜单**：

```js
// electron/main.js:239-264 托盘右键菜单
tray.setContextMenu(
  Menu.buildFromTemplate([
    { label: '打开 OrbitDeck', click: () => showMainWindow() },
    { label: '从磁盘重新载入数据', click: () => { showMainWindow(); reloadStoreFromDisk() } },
    { type: 'separator' },
    { label: '新建项目', click: () => sendToRenderer('menu:action', 'new-project') },
    { label: '快速记录', click: () => { showMainWindow(); sendToRenderer('menu:action', 'quick-add') } },
    { label: '今日聚焦', click: () => sendToRenderer('menu:action', 'focus') },
    { type: 'separator' },
    { label: '立即备份数据', click: () => { const f = store.backup(); ... } },
    { type: 'separator' },
    { label: '退出', click: () => { isQuitting = true; app.quit() } }
  ])
)
```

托盘图标支持**多分辨率**（16/20/24/32）与**深浅色自动切换**（`tray.png` / `tray-dark.png`），系统主题切换时通过 `nativeTheme.on('updated')` 实时换图。

**桌面集成的四个能力：**

```js
// electron/main.js:370-389  全局快捷键
function applyGlobalQuickAdd(enabled) {
  try {
    if (enabled) {
      if (quickAddShortcutOn) return true
      const ok = globalShortcut.register('CommandOrControl+Shift+A', () => {
        showMainWindow()
        sendToRenderer('menu:action', 'quick-add')
      })
      quickAddShortcutOn = ok
      return ok                              // ← 返回 false 时渲染层会回滚开关并 toast 警告
    }
    if (quickAddShortcutOn) {
      globalShortcut.unregister('CommandOrControl+Shift+A')
      quickAddShortcutOn = false
    }
    return true
  } catch (_) {
    return false
  }
}
```

```js
// electron/main.js:397-407  Windows 11 云母材质能力探测
function isMicaSupported() {
  if (process.platform !== 'win32') return false
  try {
    const [major = 0, , build = 0] = String(process.getSystemVersion())
      .split('.')
      .map((n) => parseInt(n, 10) || 0)
    return major > 10 || (major === 10 && build >= 22000)
  } catch (_) {
    return false
  }
}
```

> [!NOTE]
> **必须自己判版本的原因**（源码注释原文）：Win10 上 `setBackgroundMaterial("mica")` 是静默 no-op，但 `setBackgroundColor("#00000000")` 会真实生效 —— 窗口变纯黑，比不开还糟。所以要在动手之前就拒绝。

其余桌面集成能力：

| 能力 | 实现 | 说明 |
| :--- | :--- | :--- |
| **开机自启** | `app.setLoginItemSettings({ openAtLogin, args: ['--hidden'] })` | `--hidden` 让它静默启动到托盘 |
| **深链协议** | `app.setAsDefaultProtocolClient('orbitdeck')` | 支持 `orbitdeck://?title=xxx` 直接唤起快速记录 |
| **跳转列表** | `app.setUserTasks([...])` | 任务栏图标右键 → 新建项目 / 今日聚焦 / 快速记录 |
| **通知身份** | `app.setAppUserModelId('com.orbitdeck.desktop')` | Windows 通知正确显示应用名 |

#### 6.1.2 `electron/store.js`（481 行）—— 数据持久化与恢复

**核心类 `Store`**，负责全部磁盘 I/O。

| 方法 | 签名 | 返回 | 说明 |
| :--- | :--- | :--- | :--- |
| `load()` | `load(): AppState` | 加载后的状态 | 四级降级：主文件 → 恢复快照 → 备份 → 保护模式 |
| `flush()` | `flush(): boolean` | 是否成功 | 原子写：tmp → rename；`loadError` 时拒绝写回 |
| `save(patch)` | `save(patch: Partial<AppState> \| (s) => AppState): Promise<void>` | 写入队列 Promise | 串行化，避免并发覆盖 |
| `backup()` | `backup(): string \| null` | 备份文件路径 | 写入 `backups/orbitdeck-<时间戳>.json` |
| `health()` | `health(): HealthReport` | 健康报告 | 探测主文件 / 恢复快照 / 最新非空备份 |
| `restoreBestSnapshot()` | `restoreBestSnapshot(): AppState \| null` | 恢复后的状态 | 显式恢复：主文件 → 快照 → 备份 |
| `replaceAll(state)` | `replaceAll(state: any): AppState` | 规范化后的状态 | 整体替换（导入覆盖模式用） |
| `migrate(data)` | `migrate(data: any): AppState` | 规范化后的状态 | 补全所有缺失字段，升级 `schemaVersion` |

**四级降级加载（`load()`）：**

```js
// electron/store.js:180-228
load() {
  this.loadError = null
  const hadMain = fs.existsSync(this.file)

  // 1. 尝试读取主文件。读取失败时不再立刻用空状态覆盖，而是先重试并寻找恢复副本。
  if (hadMain) {
    const read = readJsonWithRetry(this.file)
    if (read.ok) {
      try {
        this.state = this.migrate(read.state)
        this.writeRecovery(true)
        return this.state
      } catch (err) {
        this.loadError = `主数据解析失败：${err.message}`
        this.archiveBroken()
      }
    } else {
      this.loadError = `主数据读取失败：${read.error.message}`
      this.archiveBroken()
    }
  }

  // 2. 恢复快照优先于轮转备份：它只在存在有效项目时写入，不会被空状态覆盖。
  if (this.restoreFromRecovery()) {
    this.loadError = null
    console.error('[store] 已从恢复快照载入数据')
    this.flush()
    return this.state
  }

  // 3. 从备份恢复；主文件存在但损坏时，绝不接受空备份冒充成功载入。
  if (this.restoreFromBackup({ allowEmpty: !hadMain })) {
    this.loadError = null
    console.error('[store] 已从备份恢复数据')
    this.flush()
    return this.state
  }

  if (hadMain) {
    this.state = defaultState()
    console.error('[store] 主数据无法读取且没有可用恢复副本；已暂停写回主文件')
    return this.state                                    // ← 保护模式
  }

  // 4. 真正的新安装才初始化空数据。
  this.state = defaultState()
  this.flush()
  return this.state
}
```

**数据规范化 `normalizeProject` / `normalizeTask`：**

```js
// electron/store.js:73-107（节选）
function normalizeProject(p, index = 0) {
  const src = p && typeof p === 'object' ? p : {}
  const now = new Date().toISOString()
  return {
    id: typeof src.id === 'string' && src.id ? src.id : genId('prj'),
    name: String(src.name || '未命名项目'),
    status: PROJECT_STATUSES.has(src.status) ? src.status : 'planning',
    priority: PRIORITIES.has(src.priority) ? src.priority : 'medium',
    color: /^#[0-9a-fA-F]{6}$/.test(src.color) ? src.color : '#6366f1',
    progress: Number.isFinite(src.progress) ? Math.min(100, Math.max(0, Math.round(src.progress))) : 0,
    tags: Array.isArray(src.tags) ? src.tags.filter((t) => typeof t === 'string') : [],
    order: Number.isFinite(src.order) ? src.order : index,
    // ...
  }
}
```

```js
// electron/store.js:129-133  依赖去重 + 去自引用
// 依赖：本任务开始前必须先完成的其他任务 id。
// 规范化时去重 + 去自引用（自己依赖自己是环，会让星图渲染死循环）
dependsOn: Array.isArray(src.dependsOn)
  ? [...new Set(src.dependsOn.filter((x) => typeof x === 'string' && x && x !== src.id))]
  : [],
```

> [!IMPORTANT]
> 规范化是**数据安全网**。即使 JSON 被手工改坏、字段类型不对、缺字段，导入后也会被补全成合法结构，绝不会让渲染层因 `undefined` 崩溃。

**`SCHEMA_VERSION = 2`** —— v2 的变化是 `Task` 新增 `dependsOn` 字段，`normalizeTask` 会给旧数据补空数组。

#### 6.1.3 `electron/data-location.js`（284 行）—— 数据目录定位

**目录解析规则 `resolveDataDir()`：**

```js
// electron/data-location.js:124-140
/**
 * 用户数据默认放在安装盘根目录的 OrbitDeckData（例如 D:/OrbitDeckData）。
 * 该目录不属于 AppData，不受 MSIX / 安全软件对 %APPDATA% 的隔离影响。
 * C 盘安装时退回到"文档\OrbitDeck数据"，避免写入 Program Files。
 */
function resolveDataDir({ userDataDir, exePath, documentsDir, env = process.env }) {
  const override = env && env.ORBITDECK_DATA_DIR
  if (override && override.trim()) return path.resolve(override.trim())

  const exeRoot = path.parse(path.resolve(exePath || process.execPath)).root
  const drive = exeRoot.replace(/[\\/]+$/, '')
  if (drive && drive.toLowerCase() !== 'c:') return path.join(exeRoot, 'OrbitDeckData')
  if (documentsDir) return path.join(documentsDir, 'OrbitDeck数据')

  const fallbackRoot = path.parse(path.resolve(userDataDir)).root
  return path.join(fallbackRoot, 'OrbitDeckData')
}
```

| 条件 | 结果目录 |
| :--- | :--- |
| 设置了 `ORBITDECK_DATA_DIR` | 该环境变量指定的路径（`path.resolve` 规范化） |
| 安装在非 C 盘 | `D:/OrbitDeckData`（安装盘根目录） |
| 安装在 C 盘 | `C:/Users/<用户名>/Documents/OrbitDeck数据` |
| 以上都不可用 | 退回根目录 + `OrbitDeckData` |

**首次迁移逻辑 `prepareDataDir()`：**

```js
// electron/data-location.js:172-192
// 数据目录首次建立时才迁移。初始化标记存在后，即使用户主动清空或删除了
// 主数据，也不再把旧 AppData 中的数据"复活"回来。
const shouldMigrate = !initialized && (!before.exists || before.empty)
const candidates = shouldMigrate
  ? [
      readStateSummary(legacyFile),        // 旧 AppData 主数据
      readStateSummary(legacyRecovery),    // 旧 AppData 恢复快照
      readStateSummary(recoveryFile),      // 新目录恢复快照
      ...(documentsBackups ? jsonFiles(documentsBackups).map(readStateSummary) : []),
      ...jsonFiles(dataBackups).map(readStateSummary),
      ...jsonFiles(legacyBackups).map(readStateSummary)
    ]
    .filter((info) => info.exists && !info.empty && !info.error)
    .sort((a, b) => candidateTime(b) - candidateTime(a))   // 按时间倒序，最新优先
  : []

if (candidates.length) {
  copyStateFile(candidates[0].file, dataFile)   // 原子复制
  migratedFrom = candidates[0].file
  action = 'migrated'
}
```

**诊断日志 `appendDiagnostics()`** —— 每次启动都往 `diagnostics.log` 追加一行 JSON，记录数据目录、迁移来源、三个文件的状态快照、Windows 环境变量等，超过 2 MB 时自动轮转为 `diagnostics.old.log`。

#### 6.1.4 `electron/preload.js`（73 行）—— 安全桥接

```js
// electron/preload.js:17-26
contextBridge.exposeInMainWorld('api', {
  db: {
    get: () => ipcRenderer.invoke('db:get'),
    reload: () => ipcRenderer.invoke('db:reload'),
    health: () => ipcRenderer.invoke('db:health'),
    restore: () => ipcRenderer.invoke('db:restore'),
    save: (patch) => ipcRenderer.invoke('db:save', patch),
    replace: (state) => ipcRenderer.invoke('db:replace', state),
    backup: () => ipcRenderer.invoke('db:backup')
  },
  // ...
})
```

**设计要点：**

- 渲染层**永远拿不到 `ipcRenderer` 本体**，只能调用白名单里的方法；
- `on(channel, handler)` 封装了事件订阅，返回取消订阅函数，组件卸载时调用即可清理；
- `files.pathFor(file)` 使用 `webUtils.getPathForFile` —— Electron 32+ 取拖放文件真实路径的唯一方式（`File.path` 已移除）；
- `platform: process.platform` 直接暴露，方便渲染层做平台分支。

---

### 6.2 数据层（`src/lib/`）

#### 6.2.1 `src/lib/store.ts`（415 行）—— reducer 与业务规则

**`Action` 联合类型（21 个）：**

| 分类 | Action | 作用 |
| :--- | :--- | :--- |
| **初始化** | `HYDRATE` | 用完整状态覆盖（导入、恢复、重置） |
| **项目** | `PROJECT_CREATE` / `PROJECT_UPDATE` / `PROJECT_DELETE` / `PROJECT_DUPLICATE` / `PROJECT_STATUS` / `PROJECT_PROGRESS` / `PROJECTS_REORDER` | 项目的增删改查、状态流转、进度、排序 |
| **任务** | `TASK_CREATE` / `TASK_UPDATE` / `TASK_DELETE` / `TASK_STATUS` / `TASKS_REORDER` | 任务的增删改查与排序 |
| **日志/标签** | `LOG_ADD` / `TAGS_ADD` / `TAGS_MERGE` / `TAGS_DELETE` / `UNPIN_LOGS` | 动态记录与标签管理 |
| **设置** | `SETTINGS` / `POMODORO` | 全局配置与番茄钟状态 |

**工厂函数：**

```ts
// src/lib/store.ts:44-74
export function newProject(partial: Partial<Project> = {}): Project {
  const now = nowISO()
  return {
    id: uid('prj'),
    name: '未命名项目',
    status: 'planning',
    priority: 'medium',
    color: '#6366f1',
    progress: 0,
    tags: [], stack: [], links: [],
    path: '', repoUrl: '', demoUrl: '',
    startDate: now.slice(0, 10),
    dueDate: null, completedAt: null,
    starred: false, pinned: false, archived: false,
    order: Date.now(),
    estimateHours: 0, loggedHours: 0,
    createdAt: now, updatedAt: now,
    ...partial                                    // ← partial 最后展开，允许覆盖任意字段
  }
}
```

**`HYDRATE` 的浅合并保护：**

```ts
// src/lib/store.ts:138-146
case 'HYDRATE': {
  // settings 做浅合并：老版本数据缺少新字段（如 globalQuickAdd）时补默认值
  const base = emptyState()
  return {
    ...base,
    ...action.state,
    settings: { ...base.settings, ...(action.state.settings || {}) }
  }
}
```

**`PROJECT_DELETE` 的级联删除：**

```ts
// src/lib/store.ts:185-194
case 'PROJECT_DELETE': {
  const p = state.projects.find((x) => x.id === action.id)
  if (!p) return state
  return {
    ...state,
    projects: state.projects.filter((x) => x.id !== action.id),
    tasks: state.tasks.filter((t) => t.projectId !== action.id),      // ← 级联删任务
    logs: state.logs.filter((l) => l.projectId !== action.id)         // ← 级联删日志
  }
}
```

**`PROJECT_DUPLICATE` 的复位逻辑：**

```ts
// src/lib/store.ts:196-216
case 'PROJECT_DUPLICATE': {
  const src = state.projects.find((p) => p.id === action.id)
  if (!src) return state
  const copy: Project = {
    ...src,
    id: action.newId,
    name: `${src.name} 副本`,
    starred: false, pinned: false,        // ← 副本不继承收藏与置顶
    status: 'planning',
    progress: 0,                          // ← 进度归零
    order: Date.now(),
    createdAt: nowISO(), updatedAt: nowISO()
  }
  return {
    ...state,
    projects: [copy, ...state.projects],
    logs: [newLog(copy.id, 'created', `复制自「${src.name}」`), ...state.logs]
  }
}
```

**标签合并 `TAGS_MERGE`** 会同时把新标签补进所有**已有标签**的项目与任务：

```ts
// src/lib/store.ts:366-377
case 'TAGS_MERGE': {
  const incoming = action.tags.map((t) => t.trim()).filter(Boolean)
  if (!incoming.length) return state
  const merged = Array.from(new Set([...state.tags, ...incoming]))
  const projects = state.projects.map((p) =>
    p.tags.length ? { ...p, tags: Array.from(new Set([...p.tags, ...incoming])) } : p
  )
  const tasks = state.tasks.map((t) =>
    t.tags.length ? { ...t, tags: Array.from(new Set([...t.tags, ...incoming])) } : t
  )
  return { ...state, tags: merged, projects, tasks }
}
```

> [!NOTE]
> 判定是 `p.tags.length ? ... : p` —— **只给已经打过标签的项目补标签**，避免给所有项目批量打上新标签。

#### 6.2.2 `src/lib/selectors.ts`（613 行）—— 派生数据

**导出的派生函数一览：**

| 函数 | 签名 | 返回 | 用途 |
| :--- | :--- | :--- | :--- |
| `visibleProjects` | `(state, {includeArchived}) => Project[]` | 排序后的项目列表 | 排序规则：**置顶 → 收藏 → order 升序** |
| `tasksOf` | `(state, projectId) => Task[]` | 按 `order` 排序的任务 | 项目内任务列表 |
| `activeTasks` | `(state, projectId) => Task[]` | 未完成任务 | 抽屉里的待办区 |
| `computeStats` | `(state) => Stats` | **23 个统计字段** | 所有页面的指标来源 |
| `todayTasks` | `(state) => Task[]` | 今日任务 | 「今日聚焦」清单 |
| `overdueTasks` | `(state) => Task[]` | 逾期任务 | 红色警示区 |
| `taskWeight` | `(t) => number` | 0–1 权重 | 燃尽图的工作量折算 |
| `burndown` | `(state, days=14) => BurndownResult` | 燃尽曲线 | 实际 vs 理想 |
| `velocity` | `(state, weeks=6) => VelocityResult` | 周产出趋势 | 迭代速度柱状图 |
| `stalledProjects` | `(state, thresholdDays=14) => Project[]` | 停滞项目 | 停滞预警（按 `updatedAt` 倒序） |
| `projectHealth` | `(p) => {level, text, tone}` | 健康度诊断 | 详情页顶部结论 |
| `buildTimeline` | `(state, rangeDays=120) => {items, start, end}` | 时间线区间 | 甘特图 |
| `toMarkdown` | `(state) => string` | Markdown 报告 | 导出 |
| `tasksToCSV` / `projectsToCSV` | `(state) => string` | CSV 文本 | 导出（Excel 可直接打开） |
| `validateImport` | `(raw) => {ok, state?, error?, mode?}` | 导入校验结果 | 导入前的合法性检查 |
| `PRIORITY_ORDER` | `Record<Priority, number>` | 排序权重常量 | `{urgent:0, high:1, medium:2, low:3}` |

**`computeStats` 返回的 `Stats` 接口（23 个字段）：**

```ts
// src/lib/selectors.ts:27-50
export interface Stats {
  total: number              // 项目总数
  archived: number           // 已归档数
  byStatus: Record<ProjectStatus, number>   // 各状态计数
  starred: number
  pinned: number
  activeCount: number        // 进行中（未归档）
  doneCount: number          // 已完成（未归档）
  avgProgress: number        // 平均进度（未归档项目）
  taskTotal: number
  taskDone: number
  taskOverdue: number
  taskDueToday: number
  taskDoing: number
  overdueProjects: number    // 逾期项目数
  dueSoonProjects: number    // 临近截止项目数
  totalEstimate: number      // 总预估工时
  totalLogged: number        // 总已投入工时
  completionRate: number     // 任务完成率 %
  velocity7: number          // 近 7 日完成数
  velocity30: number         // 近 30 日完成数
  streak: number             // 连续推进天数
  busiestDay: { day: string; count: number }   // 近 14 日最活跃的一天
}
```

**`todayTasks` 的收录规则（`src/lib/selectors.ts:157-175`）：**

```ts
export function todayTasks(state: AppState): Task[] {
  const today = todayKey()
  return state.tasks
    .filter((t) => {
      if (t.status === 'done') return false
      const proj = state.projects.find((p) => p.id === t.projectId)
      if (!proj || proj.archived) return false      // 归档项目的任务不进今日清单
      if (!t.dueDate) return t.status === 'doing'   // 无截止日期 → 只收「进行中」
      return t.dueDate.slice(0, 10) <= addDays(today, 2)   // 有截止日期 → 收今天及未来 2 天内
    })
    .sort((a, b) => {
      const pa = { urgent: 0, high: 1, medium: 2, low: 3 }[a.priority]   // 优先级优先
      const pb = { urgent: 0, high: 1, medium: 2, low: 3 }[b.priority]
      if (pa !== pb) return pa - pb
      const da = a.dueDate || '9999'                                      // 其次按截止日期
      const db = b.dueDate || '9999'
      return da < db ? -1 : da > db ? 1 : 0
    })
}
```

**燃尽图 `burndown()` 的判定逻辑：**

```ts
// src/lib/selectors.ts:281-308（节选）
// 预测完成日：按近 7 天平均日完成量推算
const recentDays = points.slice(-7)
const recentRate = recentDays.reduce((s, p, idx, arr) => {
  const prev = idx === 0 ? 0 : arr[idx - 1].actual
  return s + (p.actual - prev)
}, 0) / Math.max(1, recentDays.length)

const remainingNow = points.length ? points[points.length - 1].remaining : 0
let projectedFinish: string | null = null
if (remainingNow <= 0) {
  projectedFinish = today
} else if (recentRate > 0.01) {
  const daysLeft = Math.ceil(remainingNow / recentRate)
  projectedFinish = addDays(today, daysLeft)
}

// 是否跟上节奏：实际完成度不应落后理想线超过 15%
const last = points[points.length - 1]
const onTrack = last ? last.actual >= last.ideal * 0.85 : true
```

**健康度诊断 `projectHealth()`：**

```ts
// src/lib/selectors.ts:397-409
export function projectHealth(p: Project): { level: 'good' | 'warn' | 'risk'; text: string; tone: string } {
  const h = dueHealth(p.dueDate, p.status)
  if (h === 'overdue') return { level: 'risk', text: '已逾期', tone: 'var(--danger)' }
  if (h === 'today') return { level: 'warn', text: '今天到期', tone: 'var(--warning)' }
  if (p.status === 'blocked') return { level: 'risk', text: '被阻塞', tone: 'var(--danger)' }
  if (p.status === 'paused') return { level: 'warn', text: '已暂停', tone: 'var(--warning)' }
  if (h === 'soon') return { level: 'warn', text: '临近截止', tone: 'var(--warning)' }
  if (p.status === 'active' && p.progress < 10 && daysSince(p.createdAt) > 14) {
    return { level: 'warn', text: '停滞超 2 周', tone: 'var(--warning)' }
  }
  if (p.status === 'active') return { level: 'good', text: '推进中', tone: 'var(--success)' }
  return { level: 'good', text: STATUS_META[p.status].label, tone: 'var(--text-3)' }
}
```

> [!NOTE]
> `dueHealth()` 的分级（`src/lib/utils.ts:63-73`）：`overdue`（已过期）→ `today`（今天）→ `soon`（3 天内）→ `normal` → `none` / `done`。

#### 6.2.3 `src/lib/graph.ts`（401 行）—— 图谱数据派生

| 导出 | 签名 | 说明 |
| :--- | :--- | :--- |
| `GraphNode` | `interface` | `{id, kind: 'project'\|'task'\|'stack'\|'tag', label, color, weight, group, meta?}` |
| `GraphEdge` | `interface` | `{source, target, kind?, weight?}` |
| `DependencyCycle` | `interface` | 循环依赖的节点列表 |
| `GraphResult` | `interface` | `{nodes, edges, cycles, layers}` |
| `findCycles` | `(tasks: Task[]) => DependencyCycle[]` | 环检测 |
| `blockedByDeps` | `(tasks: Task[]) => {...}` | 哪些任务被未完成的前置阻塞 |
| `buildTechGraph` | `(state) => GraphResult` | 技术栈 / 标签图谱 |
| `buildTaskGraph` | `(state, projectId?) => GraphResult & {...}` | 任务依赖图谱 |
| `schedulePressure` | `(state, days=14) => Map<string, number>` | 排期压力分布 |
| `projectSpan` | `(p: Project) => {start, days}` | 项目跨度 |

**文件头注释解释了为什么独立成文件：**

```ts
// src/lib/graph.ts:3-12
/**
 * 依赖图谱 —— 派生计算
 *
 * 独立成文件是因为这块有两个非平凡的正确性要求：
 * 1. **环检测**。用户可以手动设依赖，A 依赖 B、B 又依赖 A 会形成环。
 *    力导向布局遇到环不会死循环，但分层布局会无限递归 —— 且环本身是
 *    需要告诉用户的数据缺陷（"这两个任务互相等待，永远做不完"）。
 * 2. **孤儿与悬空引用**。dependsOn 指向已删除的任务、或跨项目依赖，
 *    都必须在图里显式处理，否则渲染时节点对不上边。
 */
```

#### 6.2.4 `src/lib/color.ts`（318 行）—— 颜色工具

一套完整的 **OKLCH ↔ sRGB** 转换与主题适配工具，用于让 UI 里的颜色与 Canvas 画布上的颜色完全一致。

| 函数 | 签名 | 说明 |
| :--- | :--- | :--- |
| `rgbToOklab` / `oklabToRgb` | `(RGB) => OKLab` / `(OKLab) => RGB` | 色彩空间互转 |
| `oklabToOklch` / `oklchToOklab` | 同上 | OKLab ↔ OKLCH |
| `rgbToOklch` | `(rgb) => OKLCH` | 一步转换 |
| `oklchCss` | `(lch, alpha=1) => string` | 生成 CSS 颜色字符串 |
| `hexToRgb` / `rgbToHex` | 同上 | HEX 互转 |
| `parseColor` | `(input, fallback=[99,102,241]) => RGB` | 宽容解析（非法输入回退） |
| `shadeOk` | `(rgb, amount) => RGB` | **在 OKLab 空间调整明度**（比 HSL 更均匀） |
| `shade` | `(rgb, amount) => string` | 同上，返回 HEX |
| `rgba` | `(rgb, a) => string` | 带透明度 |
| `adaptForTheme` | `(rgb, dark) => RGB` | 按深/浅主题调整对比度 |
| `buildAccentTokens` | `(baseRgb, dark) => AccentTokens` | 生成强调色的全套 token（base/soft/fg/border…） |
| `contrastRatio` | `(a, b) => number` | WCAG 对比度 |
| `ensureContrast` | `(fg, bg, minRatio=4.5) => RGB` | 自动提亮/压暗直到达到对比度要求 |
| `roundTripError` | `() => number` | 自检：转换往返误差 |

#### 6.2.5 `src/lib/utils.ts`（166 行）—— 通用工具

| 函数 | 说明 |
| :--- | :--- |
| `uid(prefix)` | 生成 `前缀_时间戳base36 + 随机6位` |
| `nowISO()` | 当前时间的 ISO8601 字符串 |
| `todayKey(d?)` | `YYYY-MM-DD` 日期键 |
| `parseDate(value)` | 安全解析，非法返回 `null` |
| `daysBetween(from, to)` | 按**日历日**取整的差值 |
| `relativeTime(iso)` | 「刚刚 / N 分钟前 / 昨天 / N 周前 / N 个月前」 |
| `formatDate(iso, withTime?)` | `2026/10/23` 或 `2026/10/23 14:30` |
| `dueHealth(due, status?)` | `overdue \| today \| soon \| normal \| done \| none` |
| `dueText(due, status?)` | 「已逾期 3 天」「今天截止」「还剩 5 天」 |
| `clamp(n, min=0, max=100)` | 整数钳制 |
| `slugify(s)` / `truncate(s, n)` | 字符串处理 |
| `lastNDays(n)` | 最近 n 天的日期键数组（含今天） |
| `weekdayLabel(key)` | 「一」「二」… |
| `deepClone(v)` | JSON 深拷贝 |
| `emptyState()` | 全新初始状态（含全部默认设置） |
| `toCSV(rows)` | CSV 转义（含逗号/引号/换行的字段自动加引号） |

---

### 6.3 应用外壳（`src/App.tsx`）

> 1733 行。持有唯一 `AppState`、路由、全局快捷键、命令面板、导入导出与全局副作用。

**路由机制**：`useState<RouteName>('dashboard')` + **纯 if-else 渲染链**（不使用 react-router）。

```tsx
// src/App.tsx:76-80
/* 项目列表筛选状态：提升到 App 层，保证切换视图（网格/列表/看板/时间线）时筛选保持。
   参考 GitHub Projects 的统一数据模型：一份数据，多种视图，配置一次到处生效。 */
const [projQuery, setProjQuery] = useState('')
const [projStatus, setProjStatus] = useState<ProjectStatus | 'all' | 'starred'>('all')
const [projTags, setProjTags] = useState<string[]>([])
```

**`RouteName` 的 7 个取值**（定义于 `src/components/Sidebar.tsx`）：
`dashboard` 总览 · `projects` 全部项目 · `focus` 今日聚焦 · `insights` 数据洞察 · `timeline` 时间线 · `archive` 归档 · `settings` 设置

**页面切换时重播进场动画**：

```tsx
// src/App.tsx:1200-1211（节选）
useLayoutEffect(() => {
  const el = rootRef.current
  if (!el) return
  el.classList.remove('page-enter')
  void el.offsetWidth        // ← 强制 reflow，让动画能重新触发
  el.classList.add('page-enter')
}, [route])
```

**全局快捷键（`src/App.tsx:645-736`）：**

| 快捷键 | 行为 | 代码位置 |
| :--- | :--- | :--- |
| `Ctrl+K` | 打开命令面板 | `setPaletteOpen(true)` |
| `Ctrl+Shift+A` | 打开快速记录 | `setQuickAddOpen(true)` |
| `Ctrl+N` | 新建项目 | `createProject()` |
| `Ctrl+B` | 立即备份 | `backup()` |
| `Ctrl+F` | 跳到项目页并聚焦搜索框 | `setRoute('projects')` + 80ms 后 `el?.focus()` |
| `Ctrl+1~5` | 总览 / 全部项目 / 今日聚焦 / 数据洞察 / 时间线 | `setRoute(map[e.key])` |
| `Esc` | 关闭抽屉 / 编辑态 / 命令面板 | 按优先级判断 |
| `/` | 打开命令面板（非输入框内） | `setPaletteOpen(true)` |
| `g` + `d/p/f/i/t/a/s` | 序列导航（900ms 窗口内） | `window.__lastG` 记录时间戳 |
| `n` | 新建项目（非输入框内） | `createProject()` |
| `?` | 打开快捷键说明 | `setShortcutsOpen(true)` |

**输入框检测**（避免在输入文字时触发快捷键）：

```tsx
// src/App.tsx:647-650
const onKey = (e: KeyboardEvent) => {
  const inField =
    (e.target as HTMLElement)?.tagName === 'INPUT' ||
    (e.target as HTMLElement)?.tagName === 'TEXTAREA' ||
    (e.target as HTMLElement)?.isContentEditable
```

**主题切换副作用：**

```tsx
// src/App.tsx:635-641（节选）
useEffect(() => {
  const root = document.documentElement
  root.classList.toggle('dark', state.settings.theme === 'dark')
  root.classList.toggle('light', state.settings.theme === 'light')
  // 用 OKLCH 重算强调色 token，保证深浅主题下都协调
  const base = parseColor(state.settings.accentCustom || ACCENTS[state.settings.accent]?.hex || '#6366f1')
  const tokens = buildAccentTokens(base, state.settings.theme === 'dark')
  // ...写入 CSS 变量
}, [state.settings.theme, state.projects])
```

**导入导出：**

```tsx
// src/App.tsx:471-487
const exportData = async (kind: 'json' | 'markdown' | 'csv-tasks' | 'csv-projects') => {
  const stamp = new Date().toISOString().slice(0, 10)
  const map = {
    json:         { name: `OrbitDeck-备份-${stamp}.json`,    content: JSON.stringify(state, null, 2), ext: 'json' },
    markdown:     { name: `OrbitDeck-项目总览-${stamp}.md`,   content: toMarkdown(state),                      ext: 'md' },
    'csv-tasks':  { name: `OrbitDeck-任务-${stamp}.csv`,      content: tasksToCSV(state),                       ext: 'csv' },
    'csv-projects': { name: `OrbitDeck-项目-${stamp}.csv`,    content: projectsToCSV(state),                    ext: 'csv' }
  } as const
  const cfg = map[kind]
  const path = await window.api?.file.saveText({
    defaultName: cfg.name,
    content: cfg.content,
    filters: [{ name: cfg.ext.toUpperCase(), extensions: [cfg.ext] }]
  })
  if (path) toast('success', `已导出到 ${path.split(/[\\/]/).pop()}`)
}
```

**合并导入的增量逻辑：**

```tsx
// src/App.tsx:503-516
const applyImport = (mode: 'replace' | 'merge') => {
  if (!pendingImport) return
  if (mode === 'replace') {
    dispatch({ type: 'HYDRATE', state: { ...pendingImport.state, settings: state.settings } })
    toast('success', '数据已覆盖导入')
  } else {
    const newProjects = pendingImport.state.projects
    const existingIds = new Set(state.projects.map((p) => p.id))
    const fresh = newProjects.filter((p) => !existingIds.has(p.id))   // ← 按 id 去重
    fresh.forEach((p) => dispatch({ type: 'PROJECT_CREATE', project: p }))
    dispatch({ type: 'TAGS_MERGE', tags: pendingImport.state.tags })
    toast('success', `已合并 ${fresh.length} 个新项目`)
  }
  setPendingImport(null)
}
```

**命令面板命令组装（`src/App.tsx:1023+`）** 共 40 条，分 6 组：

| 分组 | 条数 | 内容 |
| :--- | :---: | :--- |
| **导航** | 7 | 前往总览 / 全部项目 / 今日聚焦 / 数据洞察 / 时间线 / 归档区 / 设置 |
| **操作** | 9 | 新建项目、快速记录任务、新建任务、立即备份、导入、导出 JSON / Markdown / 任务 CSV、切换主题 |
| **视图** | 4 | 网格 / 列表 / 看板 / 时间线视图 |
| **外观** | 9 | 切换深浅主题 + 8 种强调色 |
| **项目** | ≤30 | 按项目名搜索前 30 个未归档项目，附带状态与进度提示 |
| **帮助** | 1 | 查看快捷键 |

---

### 6.4 页面层（`src/pages/`）

#### 6.4.1 `Dashboard.tsx`（1140 行）—— 总览仪表盘

**页面用途**：回答「我现在整体在干什么、哪些需要立刻处理」。

**内部区块（自上而下）：**

| 区块 | 内容 |
| :--- | :--- |
| `core-hero` | 项目总数巨幅标题 + `ProjectCore` 3D 轨道场景 + 四格指标（进行中项目 / 平均进度 / 今日待办 / 近 7 日完成） |
| `focus-panel` | 今日聚焦：今日待办前 8 条，每条带序号、项目色标签、优先级徽标 |
| `status-panel` | 状态分布：`DonutChart` 环形图 + 各状态占比条 |
| `observatory-panel` | 推进全景：可切换 **时间热力（`IsoActivity`）/ 项目城市（`IsoCity`）** + 右侧 `ProjectPulse` / `CityWatch` |
| `rhythm-panel` | 今日战报（`TodayReport`）+ 迭代速度（`VelocityChart`）双列 |
| `stalled-band` | 停滞预警条：列出停滞项目名，按钮直接打开第一个 |
| `priorities-panel` | 重点推进：按优先级 + 进度排序的 top 5 项目 |
| `side-stack` | 近 14 日双柱状图（动态 vs 完成）+ 最近 7 条动态 |

**Props 契约：**

| Prop | 类型 | 说明 |
| :--- | :--- | :--- |
| `state` | `AppState` | 全局状态 |
| `recoverable` | `{kind, projects, tasks, logs} \| null` | 磁盘可恢复数据的探测结果 |
| `onRecover` | `() => void` | 触发恢复 |
| `onOpenProject` | `(id: string) => void` | 打开项目详情抽屉 |
| `onNewProject` | `() => void` | 新建项目 |
| `onTaskToggle` | `(taskId: string) => void` | 切换任务完成态 |
| `onTaskUpdate` | `(id, patch) => void` | 更新任务 |
| `onNavigateProjects` | `() => void` | 跳转到项目页 |
| `onViewAllFocus` | `() => void` | 跳转今日聚焦 |

**动态生成的 Hero 文案：**

```tsx
// src/pages/Dashboard.tsx:542-552
const heroSummary = overdue.length
  ? `今天有 ${todayOpen} 项待办，其中 ${overdue.length} 项已经逾期。先解开最紧的那个结。`
  : todayOpen > 0
    ? `今天有 ${todayOpen} 项待办，项目仍在自己的轨道上。`
    : '今天没有待办，适合整理方向，或者开始一个新的项目。'
```

**自动化测试钩子（走事件而非 prop，避免污染组件签名）：**

```tsx
// src/pages/Dashboard.tsx:554-560
// 自动化测试钩子：window.__ISO_VIEW__('city') 通过事件总线切视图。
// 走事件而非直接改 state，是为了不把测试专用 prop 泄进组件签名。
useEffect(() => {
  const on = (e: Event) => setIsoView((e as CustomEvent<'time' | 'city'>).detail)
  window.addEventListener('orbitdeck:iso-view', on)
  return () => window.removeEventListener('orbitdeck:iso-view', on)
}, [])
```

**环图 hover 交互：**

```tsx
// src/pages/Dashboard.tsx:119-144（节选）
{data.map((d, i) => {
  const len = (d.value / total) * c
  return (
    <circle
      key={d.label}
      cx={size / 2} cy={size / 2} r={r}
      fill="none"
      stroke={d.color}
      strokeWidth={hover === i ? thickness + 4 : thickness}
      strokeDasharray={`${len} ${c - len}`}
      strokeDashoffset={-offset}
      style={{ transition: 'stroke-width .2s, opacity .2s', opacity: hover === null || hover === i ? 1 : 0.35 }}
      onMouseEnter={() => setHover(i)}
      onMouseLeave={() => setHover(null)}
    />
  )
})}
```

#### 6.4.2 `Projects.tsx`（675 行）—— 全部项目

**页面用途**：全量项目的检索与**多视图浏览**入口。同一份数据支持 4 种视图，**切换视图时筛选条件不丢**。

**核心过滤 + 排序链：**

```tsx
// src/pages/Projects.tsx:74-96
const filtered = useMemo(() => {
  let list = visibleProjects(state, { includeArchived: false })
  const q = query.trim().toLowerCase()
  if (q) {
    list = list.filter((p) =>
      [p.name, p.summary, p.description, ...p.tags, ...p.stack]
        .join(' ')
        .toLowerCase()
        .includes(q)
    )
  }
  if (statusFilter === 'starred') list = list.filter((p) => p.starred)
  else if (statusFilter !== 'all') list = list.filter((p) => p.status === statusFilter)
  if (tagFilter.length) list = list.filter((p) => tagFilter.every((t) => p.tags.includes(t)))
  // ↑ 标签是 AND 语义：必须同时包含所有选中的标签

  const sorted = [...list]
  switch (sortKey) {
    case 'updated':   sorted.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)); break
    case 'progress':  sorted.sort((a, b) => b.progress - a.progress); break
    // ...
  }
  return sorted
}, [state, query, statusFilter, tagFilter, sortKey])
```

**四种视图：**

| 视图 | 实现 | 特点 |
| :--- | :--- | :--- |
| **网格** | `grid-cols-[repeat(auto-fill,minmax(330px,1fr))]` + `<ProjectCard>` | 悬停可拖进度条 |
| **列表** | `<table>` + `<ProjectRow>` | 紧凑表格，列：项目 / 状态 / 优先级 / 进度 / 截止 / 技术栈 |
| **看板** | `<BoardView>` | 5 列（planning/active/paused/blocked/done），卡片含进度条 + 前 3 条未完成任务 |
| **时间线** | `<TimelineView>` | 横向甘特条，按真实日期比例排布 |

**看板视图的 FLIP 转场记录：**

```tsx
// src/pages/Projects.tsx:431-439
<div
  key={p.id}
  className="panel card-hover p-3 cursor-pointer"
  onClick={(e) => {
    // 记录卡片位置供 FLIP 共享元素转场使用（抽屉标题会从卡片位置飞入）
    rememberCardOrigin(p.id, e.currentTarget as HTMLElement)
    onOpen(p.id)
  }}
>
```

**时间线的标签溢出处理：**

```tsx
// src/pages/Projects.tsx:611-618
const progress = Math.max(0, Math.min(100, item.progress))
const barPx = (chartW * width) / 100
const labelOutside = chartW > 0 && barPx < 52       // 条子太短 → 标签移到外面
const outsideLeft = labelOutside && left + width > 86 // 且快超出右边界 → 标签放左侧
```

**看板列定义（复用全局色表，避免两处各自维护漂移）：**

```tsx
// src/pages/Projects.tsx:401-403
const columns: ProjectStatus[] = ['planning', 'active', 'paused', 'blocked', 'done']
// 状态色统一取全局 STATUS_TONE —— 与 Dashboard 圆环同源
const colors = STATUS_TONE
```

#### 6.4.3 `Focus.tsx`（334 行）—— 今日聚焦 + 归档区

**该文件导出两个页面组件：`FocusPage` 与 `ArchivePage`。**

**`FocusPage` 区块：**

| 区块 | 内容 |
| :--- | :--- |
| 概览条 | `ProgressRing`（平均进度）+ 四个 `MiniStat`（今日待办 / 进行中 / 已逾期 / 近 7 日完成） |
| 逾期提醒 | 红色 danger 边框面板，列出前 5 条逾期任务 + 逾期天数 |
| 今日清单 | `Segmented` 切换「按状态 / 按项目」两种分组 |
| 番茄钟侧栏 | 固定 290px 宽右栏，渲染 App 传入的 `pomodoro` 节点 |

**双分组派生：**

```tsx
// src/pages/Focus.tsx:34-48
const byStatus: Record<string, Task[]> = useMemo(() => {
  const g: Record<string, Task[]> = { doing: [], review: [], todo: [] }
  for (const t of today) g[t.status]?.push(t)
  return g
}, [today])

const byProject = useMemo(() => {
  const m = new Map<string, Task[]>()
  for (const t of today) {
    const arr = m.get(t.projectId) || []
    arr.push(t)
    m.set(t.projectId, arr)
  }
  return Array.from(m.entries())
}, [today])
```

**`ArchivePage` 的双区块拆分：**

```tsx
// src/pages/Focus.tsx:229-230
const archived  = state.projects.filter((p) => p.archived)
const completed = state.projects.filter((p) => !p.archived && p.status === 'done')
```

**归档卡操作按钮阻止冒泡：**

```tsx
// src/pages/Focus.tsx:310-331
<button
  className="btn !h-6 !px-2 !text-[10.5px] btn-outline"
  onClick={(e) => {
    e.stopPropagation()          // ← 防止触发卡片整体的 onOpen
    onRestore(project.id)
  }}
>
  <Icon.Rotate size={11} />
  恢复
</button>
```

#### 6.4.4 `Insights.tsx`（380 行）—— 数据洞察

**页面用途**：把散落在各页面的派生数据**集中到一页**，并遵循「**先给结论再看图**」的设计原则。

**文件头注释说明了设计动机：**

```tsx
// src/pages/Insights.tsx:10-22（节选）
// 此前燃尽在项目抽屉、速度在仪表盘、停滞提醒在仪表盘、健康度在项目抽屉，
// 四个视角回答四个问题但没地方一次看完；现在集中呈现，
// 并且先给结论再看图 —— 结论区永远在最上面。
```

**五个 Tab：**

| Tab | 内容 | 关键组件 |
| :--- | :--- | :--- |
| `overview` | 2×2 网格：燃尽曲线、迭代速度、停滞项目列表、健康度异常列表 | `BurndownChart`、`VelocityChart` |
| `city` | 项目城市 3D 视图 | `<IsoCity height={460} onSelect={onOpenProject} />` |
| `gantt` | 立体排期 | `<IsoGantt height={340} onSelect={onOpenProject} />` |
| `tech` | 技术栈图谱 | `<TechGraph height={440} mode="tech" onSelect={onOpenProject} />` |
| `deps` | 任务依赖星图 + 提示条 | `<TechGraph height={420} mode="deps" onSelect={onOpenProject} />` |

**风险项目派生：**

```tsx
// src/pages/Insights.tsx:39-47
const risk = useMemo(
  () =>
    state.projects
      .filter((p) => !p.archived && p.status !== 'done')
      .map((p) => ({ p, h: projectHealth(p) }))
      .filter((x) => x.h.level !== 'good')
      .sort((a, b) => (a.h.level === 'risk' ? -1 : 1)),   // risk 排在 warn 前面
  [state.projects, state.tasks]
)
```

**任务依赖 Tab 的说明文案：**

```tsx
// src/pages/Insights.tsx:258-261
<p className="text-[10.5px] t-mute mb-3">
  从左到右是依赖顺序。红环 = 被未完成任务阻塞；出现循环依赖说明这组任务永远做不完。
</p>
```

#### 6.4.5 `Settings.tsx`（395 行）—— 设置

**六个分组区块：**

| Section | 行内容 |
| :--- | :--- |
| **外观** | 主题模式、强调色（8 色板 + 自定义取色器）、默认视图 |
| **番茄钟** | 专注时长、短休息、长休息、轮次数量 |
| **桌面集成** | 全局快捷键、开机自启、窗口材质（默认 / 云母） |
| **数据管理** | 自动备份、上次备份时间、立即备份、四种导出、导入、打开数据目录 |
| **维护** | 清空动态日志、重置所有数据（两个危险按钮 + 确认弹窗） |
| **关于** | Logo + 名称 + 版本号 + 快捷键按钮 + 四格环境信息 + 隐私说明 |

**云母不可用判定：**

```tsx
// src/pages/Settings.tsx:29-33
const s = state.settings
// 主进程按系统版本给出支持情况（Win10 为 false）；Web 预览无 appInfo，按「不干预」处理
const micaUnsupported = appInfo?.micaSupported === false
```

**数字输入的钳制：**

```tsx
// src/pages/Settings.tsx:360-386
function NumberInput({ value, onChange, suffix, min = 1, max = 180 }: {...}) {
  return (
    <input
      type="number"
      className="field !w-[74px] t-num text-center"
      value={value}
      min={min}
      max={max}
      onChange={(e) => onChange(Math.max(min, Math.min(max, Number(e.target.value) || min)))}
    />
  )
}
```

**双确认弹窗：**

```tsx
// src/pages/Settings.tsx:276-299
<Confirm
  open={confirmLogs}
  title="清空动态日志？"
  message={`将删除全部 ${state.logs.length} 条历史动态记录。项目、任务与进度均不受影响，此操作不可撤销。`}
  confirmText="清空"
  danger
  onCancel={() => setConfirmLogs(false)}
  onConfirm={() => { onClearLogs(); setConfirmLogs(false) }}
/>
```

---

### 6.5 可视化组件（`src/components/`）

> [!IMPORTANT]
> **三套渲染技术栈的分工**（这是理解本项目可视化代码的关键）：
>
> | 技术栈 | 使用者 | 为什么 |
> | :--- | :--- | :--- |
> | **Three.js (WebGL)** | `ProjectCore` | 需要真 3D 金属材质 + IBL 环境反射 + 射线拾取 |
> | **Canvas 2D** | `IsoCity` `IsoActivity` `IsoGantt` `TechGraph` | 源码注释原文：「只画几十个立方体，600KB 依赖不划算；Canvas 2D 完全可控，每一面的明暗都能精确调」 |
> | **DOM + CSS** | 其余全部 | 常规 UI |

#### 6.5.1 `ProjectCore.tsx`（670 行）—— Three.js 3D 轨道场景

**用途**：总览页顶部的 3D 轨道 —— 把「所有项目围绕一个核心运转」这件事变成视觉事实。节点在轨道上自转，**状态决定轨道半径、速度与倾角**。

**状态驱动的轨道参数表（`ProjectCore.tsx:26-33`）：**

```ts
const STATUS_ORBIT: Record<ProjectStatus, { radius: number; speed: number; tilt: number }> = {
  active:    { radius: 1.58, speed: 0.24,  tilt: -0.42 },
  planning:  { radius: 1.92, speed: 0.15,  tilt: 0.36 },
  blocked:   { radius: 2.2,  speed: 0.09,  tilt: 0.58 },
  paused:    { radius: 2.38, speed: 0.055, tilt: -0.5 },
  done:      { radius: 2.62, speed: 0.035, tilt: 0.22 },
  archived:  { radius: 2.75, speed: 0.025, tilt: -0.2 }
}
```

> [!NOTE]
> **语义映射**：`active` 轨道最靠内、转速最快 —— 正在推进的项目应该在视觉中心。`blocked` / `paused` 轨道靠外且慢 —— 停滞的项目退到边缘。`done` 转速最慢 —— 已经交付的不再消耗注意力。

**Props**：`{ projects: Project[]; onOpenProject?: (id: string) => void }` —— 注意传的是**项目数组**而非整个 `AppState`。

**逐帧动画（`ProjectCore.tsx:479-520`，节选）：**

```ts
const render = () => {
  if (disposed) return
  const delta = Math.min(clock.getDelta(), 0.05)
  const time = clock.elapsedTime

  // 指针视差：位置平滑插值，不跟手但有阻尼感
  pointerX += (targetPointerX - pointerX) * Math.min(1, delta * 4.5)
  pointerY += (targetPointerY - pointerY) * Math.min(1, delta * 4.5)
  userRotX += (targetRotX - userRotX) * Math.min(1, delta * 5)
  userRotY += (targetRotY - userRotY) * Math.min(1, delta * 5)

  system.rotation.x = userRotX - pointerY * 0.035
  system.rotation.y = userRotY + Math.sin(time * 0.14) * 0.05 + pointerX * 0.055
  core.rotation.y = time * 0.12

  for (const node of orbitNodes) {
    const angle = node.phase + time * node.speed
    node.mesh.position.x = Math.cos(angle) * node.radius
    node.mesh.position.z = Math.sin(angle) * node.radius
    node.mesh.position.y = node.y + Math.sin(angle * 1.55 + node.phase) * 0.11
    node.mesh.rotation.y = -angle + Math.PI / 2

    const isHovered = node.id === hovered
    const targetScale = node.baseScale * (isHovered ? 1.48 : 1)
    node.mesh.scale.x += (targetScale - node.mesh.scale.x) * Math.min(1, delta * 9)
    // ...emissiveIntensity 与 glow.opacity 同样做插值
  }

  renderer.render(scene, camera)
  frameId = requestAnimationFrame(render)
}
```

**离屏 / 隐藏自动暂停（`ProjectCore.tsx:526-550`）：**

```ts
const observer = new IntersectionObserver(
  ([entry]) => {
    inView = entry.isIntersecting
    if (inView && !document.hidden) start()
    else stop()
  },
  { threshold: 0.06 }
)
observer.observe(host)

const onVisibility = () => {
  if (document.hidden) stop()
  else if (inView) start()
}
document.addEventListener('visibilitychange', onVisibility)
```

**WebGL 降级（`ProjectCore.tsx:634-658`）** —— WebGL 不可用时渲染纯 CSS 静态轨道，节点仍是可点击按钮：

```tsx
<div className="project-core__fallback" aria-label="项目轨道静态视图">
  <div className="project-core__fallback-ring project-core__fallback-ring--a" />
  {/* ...b c 两环 + 中心核 */}
  {orderedProjects.map((project, index) => {
    const angle = (index / orderedProjects.length) * Math.PI * 2 - Math.PI / 2
    const radius = 34 + (index % 3) * 8
    return (
      <button
        key={project.id}
        type="button"
        className="project-core__fallback-node"
        title={`${project.name} · ${project.progress}%`}
        onClick={() => onOpenProject(project.id)}
        style={{ left: `${50 + Math.cos(angle) * radius}%`, top: `${50 + Math.sin(angle) * radius * 0.64}%`, background: project.color }}
      />
    )
  })}
</div>
```

> [!NOTE]
> **无障碍**：底部还提供了一份 `.sr-only` 的可访问项目列表，每个项目一个按钮，屏幕阅读器可读。

#### 6.5.2 `IsoCity.tsx`（1105 行）—— 等距项目城市

**用途**：把「我同时开着几个坑」变成可一眼判断的空间事实。

**视觉映射表（`IsoCity.tsx:12-21` 原文注释）：**

| 几何 | 语义 |
| :--- | :--- |
| 一栋楼 | 一个项目 |
| 一层楼 | 一个任务 |
| 楼高 | 加权完成度 |
| 楼层内凹槽深度 | 该任务的未完成程度 |
| 楼顶色 | 项目标识色 |
| 楼顶徽标 | 停滞 / 封顶 / 逾期 |

**排布策略**：按 `dueDate` 由近及远从前景排到后景（`IsoCity.tsx:84-91`），**临期项目天然落在视觉紧迫区**。

**等距投影（数学 3D→2D，非 WebGL）：**

```tsx
// src/components/IsoCity.tsx:398-407
const proj = (gx: number, gz: number, y: number) => {
  const dx = gx - cgx
  const dz = gz - cgz
  const rx = dx * cosT - dz * sinT
  const rz = dx * sinT + dz * cosT
  return {
    sx: ox + (rx - rz) * cell * COS,
    sy: oy + (rx + rz) * cell * SIN * FLAT - y
  }
}
```

其中 `COS = cos(π/6)`、`SIN = sin(π/6)` —— 标准 30° 等距轴。

**画家算法 + 深度雾效（`IsoCity.tsx:666-708`）：**

```tsx
/** 投影后的屏幕深度（rx+rz）：越大离观察者越近，画家算法与雾效共用 */
const depthOf = (b: Building) => {
  const dx = b.gx - cgx
  const dz = b.gz - cgz
  return dx * (cosT + sinT) + dz * (cosT - sinT)
}

// 画家算法：沿投影深度升序 = 由远及近，任意旋转角下遮挡都正确
const sorted = [...city].sort((a, b) => depthOf(a) - depthOf(b))

for (const b of sorted) {
  const depth = Math.max(0, Math.min(1, (depthOf(b) + depthSpan / 2) / depthSpan))
  const delay = depth * 0.34                       // 错峰生长：由远及近一波扫过
  const local = Math.max(0, Math.min(1, (eased - delay) / (1 - delay || 1)))
  const c1 = 1.1
  const c3 = c1 + 1
  const grow = 1 + c3 * Math.pow(local - 1, 3) + c1 * Math.pow(local - 1, 2)   // easeOutBack
  const fog = 0.84 + 0.16 * depth                  // 大气透视：远处略淡
  const dim = !hotId ? 1 : isHover ? 1 : 0.4       // 悬停时其余压暗
  drawBuilding(b, grow, isHover, fog * (0.5 + grow * 0.5) * dim * stallFade)
}
```

**楼层「凹槽深度」编码未完成度（`IsoCity.tsx:507-525`）：**

```tsx
let yCursor = 0
for (let i = 0; i < floors.length; i++) {
  const f = floors[i]
  const h = wSum > 0 ? (Math.max(0.16, taskWeight(f.task) * 0.3) / wSum) * total : 0
  const y0 = yCursor
  const y1 = yCursor + h * grow
  yCursor += h
  if (y1 - y0 < 0.4) continue

  // 该层的视觉明度：已完成最亮，未完成偏暗；阻塞的偏红
  let baseShade = -0.30 + 0.42 * f.fill
  if (f.isBlocked) baseShade -= 0.06
  if (f.status === 'done') baseShade = 0.2
  if (f.status === 'review') baseShade = 0.34

  const col = f.isBlocked ? shade([235, 110, 110], baseShade) : shade(rgb, baseShade)
```

**关键参数：**

| 参数 | 值 | 位置 |
| :--- | :--- | :--- |
| 网格形状 `aspect` | `3.4` | `:112` |
| `idealCols` | `round(sqrt(len × aspect))` | `:115` |
| 最高楼高比 `H_RATIO` | `3.6` | `:261` |
| 纵向压扁 `FLAT` | `max(0.42, min(0.58, availH/availW × 1.55))` | `:282` |
| 楼体高度预算 | `maxH × 0.78`（22% 留给地面与徽标） | `:391` |
| 生长动画 `DURATION` | `900ms` | `:782` |
| 超采样 `SS` | `1.75` | `:239` |
| 停滞阈值 | `14 天` | `:602` |
| 封顶判定 | `progress >= 0.995` | `:613` |
| 旋转灵敏度 | `dx × 0.0115` | `:925` |
| 缩放范围 | `0.7 ~ 1.9` | `:977` |

**相机手势（Pointer Events，零依赖，`IsoCity.tsx:907-941`）：**

```tsx
const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
  if (e.button !== 0) return
  cancelAnimationFrame(camAnimRef.current) // 相机正在吸附时按住：立即接管
  dragRef.current = { active: true, startX: e.clientX, startAngle: camRef.current.angle, moved: false }
  e.currentTarget.setPointerCapture(e.pointerId)
}

const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
  const d = dragRef.current
  if (!d?.active) return
  const dx = e.clientX - d.startX
  if (!d.moved && Math.abs(dx) > 4) {         // 4px 阈值：区分点击与拖拽
    d.moved = true
    setDragging(true)
    hoverRef.current = null
    setHovered(null)
  }
  if (!d.moved) return
  camRef.current = { ...camRef.current, angle: d.startAngle + dx * 0.0115 }
  scheduleRedraw()
}
```

**拾取机制**：不是 raycast，而是自建 `hitRef` 命中表 + 屏幕空间距离判定（`IsoCity.tsx:875-899`）—— 楼体是竖直的，所以命中区放宽到 `|sx - x| < hw × 1.15` 且 `y` 落在楼顶下方一段内。

#### 6.5.3 `IsoActivity.tsx`（1171 行）—— 时间热力立方体阵列

**用途**：回答「哪天做了多少」的**日粒度热力**。X 轴 = 日期（向右下延伸），Z 轴 = 项目（向左下延伸），柱高 = 当天完成数。

**双通道编码 —— 高度与颜色亮度同时映射完成量（`IsoActivity.tsx:62-64`）：**

```tsx
function heat(rgb: [number, number, number], t: number): number {
  return -0.12 + 0.6 * Math.max(0, Math.min(1, t))
}
```

> [!NOTE]
> 提亮幅度刻意封顶（最多 +0.48）—— 无脑加白会让颜色糊成一片、丢掉项目之间的区分度。

**柱高非线性映射（`IsoActivity.tsx:292-295`）：**

```tsx
// 柱高非线性映射：完成 1 件也要是个像样的棱柱（地板 cell*0.9），
// 完成最多的顶到 maxBarH，中间用 pow(0.6) 保留高低层次
const heightOf = (count: number) =>
  count > 0 ? Math.max(cell * 0.9, Math.pow(count / maxCount, 0.6) * maxBarH) : 0
```

**推进轨迹线（`IsoActivity.tsx:697-731`，画在画家算法循环内）：**

```tsx
for (const c of sorted) {
  const depth = Math.max(0, Math.min(1, (depthOf(c) + depthSpan / 2) / depthSpan))
  const delay = depth * 0.4                       // 错峰弹起
  const grow = easeOutBack(local)                // 末尾轻微回弹，"啵"地立起
  const fog = 0.82 + 0.18 * depth
  const dim = hotGz < 0 ? 1 : rowOn ? 1 : 0.45
  drawColumn(c, grow, isHover, fog * (0.5 + grow * 0.5) * dim, hv)

  // 轨迹线：连到上一天的柱顶，随生长动画一起长出来
  const topNow = project(c.gx, c.gz, heightOf(c.count) * grow)
  const pv = prevTop.get(c.gz)
  if (pv) {
    ctx.globalAlpha = (fog * (0.5 + grow * 0.5) * dim) * (c.count > 0 ? 0.95 : 0.4)
    ctx.strokeStyle = shade(rgb, heat(rgb, hv) + (isHover ? 0.16 : 0))
    ctx.lineWidth = isHover ? 2 : 1.3 + hv * 0.5
    ctx.beginPath()
    ctx.moveTo(pv.sx, pv.sy)
    ctx.lineTo(topNow.sx, topNow.sy)
    ctx.stroke()
  }
  prevTop.set(c.gz, { sx: topNow.sx, sy: topNow.sy })
}
```

> [!NOTE]
> 轨迹线必须在画家算法的**同一次循环里**画，才能被更近的柱子正确遮住。

**地面倒影（`IsoActivity.tsx:437-463`）：**

```tsx
/*
 * 3) 地面倒影：真正镜像柱体轮廓（跟着实际柱高走，不是固定长度的梯形），
 *    再用竖向渐变做渐隐 —— 廉价假反射最怕"倒影长度和柱子对不上"，
 *    一眼就假。镜像 + 渐隐才有"落在地面上"的真实感。
 */
if (!isDark && count > 0) {
  const refH = barH * 0.62 // 反射只保留 62%，符合物理（反射更暗更短）
  const fade = ctx.createLinearGradient(0, base.sy, 0, base.sy + refH)
  fade.addColorStop(0, rgba(rgb, 0.3 * alpha))
  fade.addColorStop(0.45, rgba(rgb, 0.11 * alpha))
  fade.addColorStop(1, rgba(rgb, 0))
  ctx.fillStyle = fade
  // 镜像左侧面
  ctx.beginPath()
  ctx.moveTo(base.sx - hw, base.sy)
  ctx.lineTo(base.sx, base.sy + hh)
  ctx.lineTo(base.sx, base.sy + hh + refH)
  ctx.lineTo(base.sx - hw, base.sy + refH)
  ctx.closePath()
  ctx.fill()
}
```

**「减弱动效」的正解（`IsoActivity.tsx:771-786`）—— 这段注释很重要：**

```tsx
/*
 * prefers-reduced-motion: 用户要的是「别动」，不是「别画」。
 * 之前这里没有分支，而 index.css 把所有动画时长压到 0.01ms ——
 * Canvas 绘制靠 rAF 推进，结果开了减弱动效的用户的 3D 区域**全白**。
 * 正确做法：直接落最终帧，把进度钉在 1，不排动画。
 */
const reduced =
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

if (reduced) {
  progressRef.current = 1
  settledRef.current = true
  render(1)
  return
}
```

**关键参数：** 最多 6 个项目（`.slice(0, 6)`）· `FLAT = 0.55` · `BAR_RATIO = 4.2` · `SS = 1.75` · `DURATION = 860ms` · 命中半径 30px · **只有 `count > 0` 的柱才可点击**。

#### 6.5.4 `IsoGantt.tsx`（678 行）—— 立体甘特

**用途**：普通甘特在项目一多就变成「色块汤」。立体甘特给每条**纵深**：靠近观手的排在前面，「这一片很挤」「这两条撞期了」变成一眼可见的空间事实。

> [!IMPORTANT]
> **刻意的取舍：只读，不拖拽**（`IsoGantt.tsx:16-22` 注释原文）。调研结论是 GitHub Projects 的 roadmap 视图虽支持拖拽改期，但用户反馈它 "not a Jira Advanced Roadmaps replacement"；拖拽要处理手势冲突、写回 JSON、撤销栈、边界吸附、鼠标与触摸双通道，一期先做只读 + hover 详情。

**投影函数（横向主体是时间轴，`IsoGantt.tsx:237-240`）：**

```tsx
const proj = (gx: number, gz: number, y: number, t: number) => ({
  sx: x0 + gx * cell * COS + t * axisW,
  sy: cy + gz * cell * SIN * FLAT - y
})
```

**双通道编码 —— 长度 = 工期，亮度 = 拥挤度（`IsoGantt.tsx:305-311`）：**

```tsx
/*
 * 双通道编码：长度 = 工期，颜色亮度 = 拥挤度。
 * 「撞期」这件事用长度表达不出来，但用「这条挤不挤」能表达。
 */
const press = b.pressure / maxPressure
const bright = b.item.status === 'done' ? 0.3 : -0.22 + 0.34 * press
```

**拥挤度小柱（`IsoGantt.tsx:413-418`）：**

```tsx
/* 拥挤度提示：条上方的小柱，越高越挤 */
if (b.pressure >= 2) {
  const ph = Math.min(cell * 0.9, 5 + press * cell * 0.7)
  ctx.fillStyle = rgba(danger, 0.32 + press * 0.4)
  ctx.fillRect(base.sx + len * 0.5 - 1.2, topY - ph - 2, 2.4, ph)
}
```

**状态纵深层号（`IsoGantt.tsx:46-54`）：**

```ts
const STATUS_LIFT: Record<ProjectStatus, number> = {
  active: 0, blocked: 0, planning: 1, paused: 2, done: 3, archived: 4
}
```

> [!NOTE]
> `active` 与 `blocked` 排最前 = 纵深靠前 = 更需要关注。`layerNames = ['进行中','规划中','已暂停','已完成','已归档']`。

**踩过的坑与正解（`IsoGantt.tsx:523-545`）—— 这段注释是 Canvas 组件的通用契约：**

```tsx
} else {
  /*
   * ★ 这里踩过一个真实的坑（IsoActivity 历史上也踩过同款）：
   *   尺寸变化会重跑 effect，而 `canvas.width = ...` 赋值**清空画布**。
   *   若此时动画尚未推进（progress=0）且未收敛（settled=false），
   *   `settledRef.current || p > 0` 为 false → 不重绘 → 整块空白。
   *
   *   实测症状：内容像素恒为 0，而 render 计数只有 1。
   *
   *   正确做法：尺寸变化时按「已收敛则用 1，否则用当前进度」重绘，
   *   并且**总是至少画一帧最终态**，绝不允许留下空画布。
   */
  const p = clamp01(progressRef.current)
  if (settledRef.current) {
    render(1)
  } else if (p > 0) {
    render(p)
  } else {
    // 动画还没起步：先落最终态，保证画面完整；动画会从 0 再播一遍
    render(1)
    progressRef.current = 0
  }
}
```

**关键参数：** `FLAT = 0.62` · `SPAN_Z = 5` · `cell = max(9, min(cellByH, 34))`（**由纵向决定**，注释记了一个真实坑：之前让 cell 随条数变化，导致 `SPAN_X·cell·COS` 吃掉整个宽度，所有条被推到画布右侧之外，**实测内容像素为 0**）· 时间轴 `axisW = max(120, availW - queueW)` · 刻度间隔 `span <= 30 ? 7 : span <= 90 ? 15 : 30` 天 · `DURATION = 820ms`。

#### 6.5.5 `TechGraph.tsx`（760 行）—— 力导向星图

**用途**：回答列表视图永远答不了的问题：「我同时维护三个项目，全都用 Electron + React + Tailwind，这三份重复学习成本值不值？要不要抽公共层？」

**两种模式：**

| 模式 | 内容 | 布局 |
| :--- | :--- | :--- |
| `mode = 'tech'` | 项目 / 技术栈 / 标签 三类节点 | 力导向布局，按类型聚类（项目内圈 `0.34`、技术栈中圈 `0.7`、标签外圈 `1`） |
| `mode = 'deps'` | 任务依赖分层图（横向 DAG） | 分层布局，高亮「被阻塞」与「循环依赖」 |

> [!NOTE]
> **边的粗细 = 该技术栈被几个项目共用**（`lineWidth = 0.7 + min(2.6, a.weight × 0.42)`）。≥3 个项目复用会提示「值得抽公共层」。

**力模型四力（`TechGraph.tsx:90-155`）：**

| 力 | 实现 | 系数 |
| :--- | :--- | :--- |
| 斥力 | 全体节点对，O(n²) | `repulse = 1500 + 900 × t`（随温度衰减） |
| 弹簧 | 相连节点 | `spring = 0.045 + 0.03 × t`，理想距离 `rest = 78 + (同环 ? 22 : 8)` |
| **向心力** | 拉向本 kind 的目标环 | `pull = 0.14 + 0.1 × t` —— **防毛球的关键** |
| 阻尼 | 速度衰减 | `n.vx *= 0.82` |

```tsx
for (let step = 0; step < steps; step++) {
  const t = 1 - step / steps // 温度：逐步降低，避免后期抖动
  const repulse = 1500 + 900 * t
  const spring = 0.045 + 0.03 * t

  // 斥力（O(n²)，节点数受限所以可接受；>400 需换 Barnes-Hut）
  for (let i = 0; i < nodes.length; i++) {
    const a = nodes[i]
    for (let j = i + 1; j < nodes.length; j++) {
      const b = nodes[j]
      let dx = b.x - a.x
      let dy = b.y - a.y
      let d2 = dx * dx + dy * dy
      if (d2 < 1) {
        // 完全重合时给一个确定性的微小偏移，避免除零
        dx = (seeded(i, 1) - 0.5) * 0.6
        dy = (seeded(j, 2) - 0.5) * 0.6
        d2 = dx * dx + dy * dy + 0.01
      }
      const d = Math.sqrt(d2)
      const f = repulse / d2
      a.vx -= (dx / d) * f
      a.vy -= (dy / d) * f
      b.vx += (dx / d) * f
      b.vy += (dy / d) * f
    }
  }

  // 向心力：把每类节点拉向自己的目标环。
  // 系数要够大 —— 否则弹簧+斥力把节点拉成一团小的，实测分布半径只有目标的 60%。
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i]
    const k = ringScale(n.ring)
    const tx = cx + Math.cos(n.angle) * rx * k
    const ty = cy + Math.sin(n.angle) * ry * k
    const pull = 0.14 + 0.1 * t
    n.vx += (tx - n.x) * pull
    n.vy += (ty - n.y) * pull

    // 阻尼（0.82 保留一点惯性，收敛更自然）
    n.vx *= 0.82
    n.vy *= 0.82
    n.x += n.vx
    n.y += n.vy
  }
}
```

**收敛判据**：固定步数迭代 —— `tech` 模式 **260 步**，`deps` 模式 180 步（`TechGraph.tsx:337`），靠**温度衰减** `t = 1 - step / steps` 让它稳定下来而不是永远抖动。迭代结束后做边界收敛（`pad = 26`）。

**目标位置是椭圆上的点（rx/ry 独立），不是圆（`TechGraph.tsx:244-260`）—— 注释即文档：**

```tsx
/*
 * ★ 尺度：实测直方图显示内容只占横向 30%~70%，中间挤成一小团。
 *
 * 算清楚才发现是死锁：
 *   宽约束 (1100/2-46)/0.62 = 813
 *   高约束 (440/2-30)/0.72  = 264   ← min 取到它
 * 所以横向永远只能用到 264/550 ≈ 48%，剩下的宽度全是浪费。
 *
 * 调参数解决不了 —— 圆环在 2.5:1 的面板里天然浪费横向空间。
 * 正确解法：**按面板比例把布局压成横向椭圆**。
 *   横向半径用宽约束，纵向半径用高约束，各自独立；
 *   向心力与边界收敛都按 rx/ry 分别计算。
 */
const RX = Math.max(70, Math.min(W / 2 - 44, 620))
const RY = Math.max(52, Math.min((H / 2 - 26) / 0.72, RX * 0.62))
const ringR = (r: number) => (r === 0 ? 0.34 : r === 1 ? 0.7 : 1)
```

**确定性初始布局**：`seeded(i, salt)` 伪随机（`TechGraph.tsx:55-58`），保证「每次打开不重排」—— 否则用户记住的「位置」会失效。

**deps 模式的拆列规则（`TechGraph.tsx:304-335`）：**

```tsx
/*
 * ★ 单层节点过密时必须拆列。
 * 实测：171 个任务全部无依赖 → 全落 layer 0 → stepY = usable/172 ≈ 2px，
 * 节点与标签完全叠成一条竖线，整张图不可读。
 * 规则：
 * · 行距 ≥30px（节点 + 下方标签不打架）→ 每列容量 maxPerCol
 * · 列宽 ≥100px（标签横排不互相压）→ 本层最多几列 maxCols
 */
const usable = H - 52
const maxPerCol = Math.max(4, Math.floor(usable / 30))
const spanMax = layersArr.length === 1 ? W - 60 : Math.max(60, stepX - 16)
const maxCols = Math.max(1, Math.floor(spanMax / 100))
```

**防「毛球」的三条铁律（`src/lib/graph.ts:177-182`）：**

1. 技术栈 / 标签节点只保留**出现次数 ≥ 2** 的（`minStackCount` 默认 2）—— 一条边只出现一次说明不了复用，只说明恰好用过；
2. 每个项目只连自己 **top-N**（`topNPerProject` 默认 5）技术栈，避免大项目霸屏；
3. 力导向按类型施加向心力。

#### 6.5.6 图谱数据派生层 `src/lib/graph.ts`（401 行）

**环检测 —— 迭代式 DFS 三色标记（`graph.ts:84-127`）：**

```ts
for (const t of tasks) {
  if (color.get(t.id) !== WHITE) continue

  // 迭代式 DFS（任务可能上千，递归有爆栈风险）
  const stack: { id: string; idx: number }[] = [{ id: t.id, idx: 0 }]
  const path: string[] = []
  color.set(t.id, GRAY)
  path.push(t.id)

  while (stack.length) {
    const top = stack[stack.length - 1]
    const deps = (byId.get(top.id)?.dependsOn || []).filter((d) => byId.has(d))

    if (top.idx < deps.length) {
      const next = deps[top.idx++]
      const c = color.get(next)
      if (c === WHITE) {
        color.set(next, GRAY)
        path.push(next)
        stack.push({ id: next, idx: 0 })
      } else if (c === GRAY) {
        // 回边：从 path 里 next 的位置切出环
        const start = path.indexOf(next)
        if (start >= 0) {
          const cyc = [...path.slice(start), next]
          // 规范化：按最小 id 旋转，让同一个环不因起点不同而重复计数
          const key = canonicalCycleKey(cyc)
          if (!seen.has(key)) {
            seen.add(key)
            cycles.push({
              path: cyc,
              labels: cyc.map((id) => byId.get(id)?.title || '未知任务')
            })
          }
        }
      }
    } else {
      color.set(top.id, BLACK)
      stack.pop()
      path.pop()
    }
  }
}
```

**阻塞分析（`graph.ts:147-167`）：**

```ts
export function blockedByDeps(tasks: Task[]): {
  blockedIds: Set<string>
  /** taskId → 未完成的前置任务（最多列 3 个用于展示） */
  waiting: Map<string, Task[]>
} {
  const byId = new Map(tasks.map((t) => [t.id, t]))
  const blockedIds = new Set<string>()
  const waiting = new Map<string, Task[]>()

  for (const t of tasks) {
    if (t.status === 'done') continue
    const blockers = (t.dependsOn || [])
      .map((id) => byId.get(id))
      .filter((d): d is Task => !!d && d.status !== 'done')
    if (blockers.length > 0) {
      blockedIds.add(t.id)
      waiting.set(t.id, blockers)
    }
  }
  return { blockedIds, waiting }
}
```

**Kahn 拓扑分层（`graph.ts:337-362`）：**

```ts
const layers = new Map<string, number>()
const indeg = new Map<string, number>()
for (const t of tasks) indeg.set(t.id, (depsOf.get(t.id) || []).length)

let frontier = tasks.filter((t) => (indeg.get(t.id) || 0) === 0).map((t) => t.id)
let layer = 0
const seenCount = new Set<string>()

while (frontier.length) {
  const next: string[] = []
  for (const id of frontier) {
    if (seenCount.has(id)) continue
    seenCount.add(id)
    layers.set(id, layer)
    for (const r of rdepsOf.get(id) || []) {
      const v = (indeg.get(r) || 0) - 1
      indeg.set(r, v)
      if (v === 0) next.push(r)
    }
  }
  frontier = next
  layer++
  if (layer > tasks.length) break // 兜底：理论上不会到这（环已被排除）
}
// 环内节点兜底放到最后一层，保证不被漏掉
for (const t of tasks) if (!layers.has(t.id)) layers.set(t.id, layer)
```

#### 6.5.7 四个 Canvas 组件的交互能力对比

| 能力 | `IsoCity` | `IsoActivity` | `IsoGantt` | `TechGraph` |
| :--- | :---: | :---: | :---: | :---: |
| 拖拽旋转 | ✅ 吸附 90° | ✅ 吸附 90° | ❌ 只读 | ❌ 无拖拽手势 |
| 滚轮缩放 | ✅ 0.7–1.9× | ✅ | ❌ | ✅ |
| 双击复位 | ✅ | ✅ | ❌ | ❌ |
| 悬停浮层 | ✅ 诊断结论 | ✅ 项目名 + 数量 | ✅ 工期 + 拥挤度 | ✅ 类型专属信息 |
| 点击下钻 | ✅ `onSelect` | ✅ 仅 `count > 0` 的柱 | ✅ | ✅ 仅带 `meta.projectId` 的节点 |
| 生长动画 | ✅ 900ms | ✅ 860ms | ✅ 820ms | ✅ 760ms |
| 减弱动效支持 | ✅ | ✅ | ✅ | ✅ |
| 离屏暂停 | ✅ | ✅ | ✅ | ✅ |

> [!NOTE]
> `TechGraph` **没有拖拽手势**，因此不需要 `IsoActivity` 那套 `suppressClick` 防误触机制（源码注释明确说明）。

---

### 6.6 通用交互组件（`src/components/`）

#### 6.6.1 `ProjectDrawer.tsx`（995 行）—— 项目详情抽屉

右侧滑出的详情面板，四个 Tab：**概览 / 任务 / 动态 / 资料**。承担项目级的一切操作。

**Props：**

```ts
{
  project: Project
  tasks: Task[]
  logs: LogEntry[]
  onClose: () => void
  onEdit: () => void
  onStatus: (s: Project['status']) => void
  onProgress: (v: number) => void
  onTaskCreate: (title: string) => void
  onTaskUpdate: (id: string, patch: Partial<Task>) => void
  onTaskDelete: (id: string) => void
  onNoteAdd: (text: string) => void
  onLogAdd: (text: string) => void
  onOpenPath: () => void
  onOpenExternal: (url: string) => void
}
```

**内部组件：** `ProjectDiagnosis`（健康度诊断）· `StatCard`（概览四宫格）· `QuickAction`（资料页的路径/仓库/演示行）· `Timeline`（动态时间线）· `TaskItem`（**任务行，也被 `Focus.tsx` / `Dashboard.tsx` / `Projects.tsx` 复用**）。

**健康度诊断打分（`ProjectDrawer.tsx:525-553`）：**

```tsx
const issues: { tone: string; text: string }[] = []

if (health.level === 'risk') issues.push({ tone: health.tone, text: health.text })
else if (health.level === 'warn') issues.push({ tone: health.tone, text: health.text })

if (total > 0 && done === 0 && doing > 0) {
  issues.push({ tone: 'var(--warning)', text: '任务在推进但一个都没完成，注意别只开坑不填' })
}
if (overdue > 0) {
  issues.push({ tone: 'var(--danger)', text: `${overdue} 个任务已逾期` })
}
if (idleDays >= 14 && project.status !== 'done') {
  issues.push({ tone: 'var(--warning)', text: `已 ${idleDays} 天没有任何进展，考虑继续或归档` })
}
if (total === 0 && project.status === 'active') {
  issues.push({ tone: 'var(--warning)', text: '进行中但还没有任何任务，先拆几个出来' })
}

// 综合评级：三档
const score = issues.filter((i) => i.tone === 'var(--danger)').length * 2 +
  issues.filter((i) => i.tone === 'var(--warning)').length
const level = score === 0 ? 'good' : score <= 1 ? 'warn' : 'risk'
```

**FLIP 转场接线（`ProjectDrawer.tsx:60-73`）：**

```tsx
/*
 * FLIP 共享元素转场：标题从被点击的卡片位置飞入。
 * 作用是保持空间连续感 —— 否则"卡片消失、抽屉出现"会让用户
 * 短暂怀疑抽屉里的项目是不是另一张卡点的。
 */
const flipTargetRef = useRef<HTMLHeadingElement>(null)
const [flipOrigin, setFlipOrigin] = useState<DOMRect | null>(null)

// 消费点击时记录的卡片位置（无记录时为 null，转场自动跳过）
useEffect(() => {
  setFlipOrigin(takeCardOrigin(project.id))
}, [project.id])

useFlipOnMount(flipTargetRef, flipOrigin, flipOrigin !== null)
```

#### 6.6.2 `ProjectForm.tsx`（504 行）—— 项目编辑表单

`Modal` 承载的项目设置弹窗，宽度 720，三 Tab：**基本信息 / 进度与标签 / 链接与路径**。新建与编辑共用（标题按 `project.name === '未命名项目'` 切换「新建项目」/「项目设置」）。

**Props：** `{ open, project, onClose, onSave: (patch) => void, onDelete?, onDuplicate?, onReveal? }`

**提交时的字段挑选与自动完成时间（`ProjectForm.tsx:67-89`）：**

```tsx
const submit = () => {
  onSave({
    name: draft.name.trim() || '未命名项目',
    summary: draft.summary.trim(),
    description: draft.description,
    status: draft.status,
    priority: draft.priority,
    color: draft.color,
    progress: draft.progress,
    tags: draft.tags,
    stack: draft.stack,
    links: draft.links,
    path: draft.path,
    repoUrl: draft.repoUrl.trim(),
    demoUrl: draft.demoUrl.trim(),
    startDate: draft.startDate,
    dueDate: draft.dueDate,
    estimateHours: Number(draft.estimateHours) || 0,
    loggedHours: Number(draft.loggedHours) || 0,
    completedAt: draft.status === 'done' ? draft.completedAt || new Date().toISOString() : null
  })
  onClose()
}
```

**优先级选择器的 color-mix 注入（`ProjectForm.tsx:222-229`）：**

```tsx
<button
  key={p}
  onClick={() => set('priority', p)}
  className="h-[36px] rounded-[10px] text-[11.5px] font-semibold transition-all border"
  style={{
    // bg/text 是 Tailwind class，拼进 style 无效 —— 用 META 的 color 原值
    background: draft.priority === p ? `color-mix(in srgb, ${PRIORITY_META[p].color} 14%, transparent)` : 'var(--bg-base)',
    borderColor: draft.priority === p ? `color-mix(in srgb, ${PRIORITY_META[p].color} 34%, transparent)` : 'var(--line)',
    color: draft.priority === p ? PRIORITY_META[p].color : 'var(--text-3)'
  }}
>
  {PRIORITY_META[p].label}
</button>
```

**表单细节：** 标识色 12 个 `PROJECT_COLORS` 色块（选中态用双层 `box-shadow` 环）· 技术栈 `STACK_PRESETS` 前 14 个快捷标签 · 标签 `DEFAULT_TAGS` + 已有标签合并去重 · 进度 range + number 双输入 + 5 个快捷档位（`0/25/50/75/100`）· 截止日期 `min={todayKey()}` · 路径输入用 `font-mono` 配 `onReveal` 按钮。

#### 6.6.3 `ProjectViews.tsx`（391 行）—— 项目展示原语

| 导出 | 位置 | 说明 |
| :--- | :--- | :--- |
| `StatusPill` | `:11` | 状态药丸：圆点 + 文字，`STATUS_META` 驱动配色，`size: 'sm' \| 'md'` |
| `PriorityBars` | `:27` | 优先级条：4 根递增高度的小条，填色数 = `PRIORITY_META.bars` |
| `ProgressBar` | `:47` | 进度条：`linear-gradient(90deg, color-mix(...), color)` + 辉光 `boxShadow` |
| `TagChip` | `:66` | 标签 chip：可选颜色 / 可选删除按钮 / 可点击 |
| `ProjectCard` | `:102` | 网格卡片：顶部色条 + 状态 + 进度环 + 下 3 个任务 + 技术栈标签 + **悬停浮现的进度滑块** |
| `ProjectRow` | `:300` | 列表行：`<tr>` 表格行，悬停高亮背景 |

#### 6.6.4 `CommandPalette.tsx`（215 行）—— 命令面板

`Ctrl+K` 唤起的模糊搜索浮层。搜索框 + 分组命令列表（导航 / 操作 / 视图 / 外观 / 项目 / 帮助），支持 `↑↓` 选择、`Enter` 执行、`Esc` 关闭。

**支持的操作：**

| 操作 | 结果 |
| :--- | :--- |
| 输入关键词 | 实时过滤命令（项目名、简介、标签、技术栈都进 `keywords`） |
| `↑` / `↓` | 移动选中项 |
| `Enter` | 执行选中命令 |
| `Esc` | 关闭面板 |
| 底部提示 | 显示「N 条命令」与按键说明 |

#### 6.6.5 `QuickAdd.tsx`（247 行）—— 全局快速记录浮层

**用途**：想法闪现的那一秒最宝贵，不该先切页面、选项目、点新建。

**Props：** `{ state, open, onClose, onCreate: (projectId, title, description?) => void }`

**交互：**

| 操作 | 结果 |
| :--- | :--- |
| 选项目 → 输标题 → 回车 | 任务已建好，**面板不关闭**（真实使用往往一次记 3–5 条） |
| `↑` / `↓` | 快速切换项目 |
| `Shift + Enter` | 写描述 |
| `Ctrl + Enter` | 记下并关闭 |
| 全局 `Ctrl+Shift+A` | 应用缩在后台时也能唤起窗口并直接打开快速记录 |

#### 6.6.6 `Pomodoro.tsx`（260 行）—— 番茄钟

**Props：** `{ state, cfg: {work, shortBreak, longBreak, rounds}, projects, onChange, onFocusStart }`

**三种模式：**

| 模式 | 默认时长 | 按钮配色 |
| :--- | :--- | :--- |
| `work` 专注 | 25 分钟 | 强调色 |
| `short` 短休 | 5 分钟 | 绿色 |
| `long` 长休 | 15 分钟 | 蓝色 |

计时结束由主进程准点弹系统通知（见 [5.5 番茄钟时序](#55-番茄钟时序)），轮次满 `cfg.rounds` 自动进长休。

#### 6.6.7 其他组件

| 组件 | 行数 | 说明 |
| :--- | :---: | :--- |
| `Sidebar.tsx` | 221 | 左侧导航。7 个路由入口 + 项目计数 + 底部连续推进天数 |
| `TitleBar.tsx` | 131 | 自绘标题栏（窗口 `frame: false`）。拖拽区域 + 最小化/最大化/关闭按钮，通过 `win.*` IPC 控制 |
| `TodayReport.tsx` | 116 | 今日战报：当日完成数、专注时长、当前在推进的项目 |
| `Motion.tsx` | 217 | 动效基元：`Stagger`（滚动触发的进场动画容器）、`RollNumber`（数值滚动）、`RollProgress`（数值 + 进度条联动） |
| `Flip.tsx` | 177 | FLIP 共享元素转场：`useFlipOnMount` —— First/Last/Invert/Play 四步实现「从卡片位置飞入抽屉标题」 |

**`Flip` 的四步机制：**

```tsx
// 概念说明
// First  : 记录元素初始位置（getBoundingClientRect）
// Last   : 元素已到达新位置后再取一次 rect
// Invert : 用 transform 把元素「拉回」起始位置
// Play   : 去掉 transform，配合 CSS transition 播放动画
```

### 6.7 UI 基础库

#### 6.7.1 `ui.tsx`（595 行）—— 可复用 UI 原语库

**10 个原语组件：**

| 组件 | 用途 |
| :--- | :--- |
| `Button` | 按钮（`variant`: primary / outline / ghost / danger） |
| `IconButton` | 纯图标按钮 |
| `Modal` | 模态框（`Modal` 家族） |
| `Confirm` | 二次确认弹窗（`{open, title, message, confirmText, danger, onConfirm, onCancel}`） |
| `Dropdown` | 下拉菜单（`{width, align, trigger, items}`） |
| `Segmented` | 分段控件（泛型 `T extends string`，`{value, options, onChange, size}`） |
| `Checkbox` | 复选框 |
| `Tooltip` | 悬浮提示 |
| `ProgressRing` | 进度圆环 |
| `Input` / `Textarea` / `Field` | 表单基础件 |

**设计 token 体系**（`src/index.css`）：OKLCH 语义变量 `--danger` / `--warning` / `--attention` / `--success` / `--info` + 中性色 `--text-1/2/3` + `--bg-base` / `--bg-panel` / `--line` + 强调色 `--accent` / `--accent-soft` / `--accent-fg` / `--accent-border` / `--accent-glow` / `--accent-deep`。深浅主题一套变量自动切换。

**运行时注入强调色 token（`src/App.tsx:205-212`）：**

```ts
const t = buildAccentTokens(parseColor(accentHex), dark)
root.style.setProperty('--accent', t.accent)
root.style.setProperty('--accent-soft', t.soft)
root.style.setProperty('--accent-fg', t.fg)
root.style.setProperty('--accent-border', t.border)
root.style.setProperty('--accent-glow', t.glow)
root.style.setProperty('--accent-deep', t.deep)
```

#### 6.7.2 `icons.tsx`（364 行）—— 内联 SVG 图标集

**方案**：全部图标为**手写内联 SVG**（`currentColor` 描边），不引入任何图标库依赖。

**共 58 个图标**，覆盖：导航（Dashboard / Layers / Target / Chart / Timeline / Archive / Settings）· 操作（Plus / Check / Trash / Save / Upload / Download / Edit / Copy / Rotate / Archive / Zap）· 状态（Clock / Alert / Star / Pin / Flag）· 媒体（Sun / Moon / Keyboard / Note）· 箭头与关闭（Chevron / X / ArrowRight）· 特殊变体（Brand 图标）。

---

## 七、界面图鉴

> 本章收录项目全部 **24 张界面截图** 与 **1 段演示视频**，按功能模块分类，图片路径相对本文档（`docs/images/`）。

### 7.1 总览仪表盘

**总览页首屏** —— 巨幅项目总数标题 + Three.js 3D 轨道场景 + 四格核心指标 + 状态分布环图。

![总览仪表盘首屏：巨幅标题、PROJECT CORE 3D 轨道、四项指标与状态分布环图](docs/images/overview-dashboard-hero.png)

*图 7-1　总览仪表盘首屏。左上为「11 个项目，正在你的视野里运转」巨幅标题与 PROJECT CORE 三维轨道场景，下方依次是进行中项目、专注成长、专注时长、近 7 日完成四项指标；右侧为状态分布环形图（计划中 2 / 进行中 2 / 已完成 7）。*

**推进全景 —— 3D 立体网格时间轴**

![推进全景：3D 立体网格时间轴与右侧项目待办跟踪榜](docs/images/insight-panorama-grid.png)

*图 7-2　「推进全景」区块。左侧是按周/日排列的彩色立方体网格（X 轴为日期、Z 轴为项目、柱高为当日完成量），右侧「项目跟踪」列出各项目的未完成任务数，下方接「今日战绩」与「迭代进度」柱状图。*

**推进全景 —— 悬停交互**

![3D 时间轴上弹出项目浮层卡片](docs/images/insight-panorama-hover.png)

*图 7-3　鼠标悬停在 3D 网格上时弹出的信息卡，显示项目名「个人博客系统」、状态、待办数与任务摘要，并提示「点击打开项目」。同一区块的悬停前后对比。*

### 7.2 全部项目

**网格视图（卡片）**

![全部项目卡片视图：12 个项目以进度环与待办条陈列](docs/images/projects-grid-view.png)

*图 7-4　全部项目页的网格视图。标题「项目索引」，顶部是搜索框、「筛选」「自定义」按钮与四宫格视图切换图标；右上角统计 12 全部项目 / 进行中 2 / 已逾期 0 / 规划中 3 / 已完成 7。每张卡片含项目名、状态标签、进度条、圆环百分比、待办事项与标签组。*

**列表视图**

![全部项目列表视图：状态、优先级、进度、标签一览成表](docs/images/projects-list-view.png)

*图 7-5　切换到表格视图，12 个项目以行呈现，列为「项目 / 状态 / 优先级 / 进度 / 标签」，每行含彩色状态点、进度条与百分比、标签胶囊及收藏星标。*

**看板视图**

![全部项目看板视图：五列状态分组堆叠呈现](docs/images/projects-board-view.png)

*图 7-6　看板视图按「规划中 3 / 进行中 2 / 已暂停 0 / 已阻塞 0 / 已完成 7」分列堆叠项目卡片，列底显示待办数量汇总。*

**时间线视图**

![全部项目时间线视图：项目按月份铺排在甘特式时间轴上](docs/images/projects-timeline-view.png)

*图 7-7　时间线视图。横轴为 9 月至次年 1 月，每个项目以一条带百分比圆点的横向进度条定位在时间轴上，底部有今日标记。*

### 7.3 项目详情抽屉

右侧滑出的项目详情面板，四个页签：**概览 / 任务 / 动态 / 资料**。

**概览页签**

![项目详情抽屉「概览」页：项目信息、进度与快速记录](docs/images/project-drawer-overview.png)

*图 7-8　抽屉「概览」页签（以「AI学习平台的鸿蒙项目」为例）。顶部为标题、进度条与 30% 进度环，下方是健康度评价卡、项目描述、开始日期 2026/10/16、截止日期、已投入工时、技术栈按钮与标签，底部为快速记录进度输入框。*

**任务页签**

![项目详情抽屉「任务」页：新增待办输入区与四种任务状态计数](docs/images/project-drawer-tasks.png)

*图 7-9　抽屉「任务」页签。上方为「添加任务，Enter 键提交、Shift+Enter 换行」的输入框，下方四个状态计数（待开始 1 / 进行中 0 / 待验收 0 / 已完成 0）以及任务项「按照文档继续开发」。*

**动态页签**

![项目详情抽屉「动态」页：完整操作流水与随手记一笔入口](docs/images/project-drawer-activity.png)

*图 7-10　抽屉「动态」页签。标题「完整动态记录 (4)」，右侧「记一笔」输入框，下方列出新建任务、进度 0%→30%、新增标签、创建项目四条历史动态。*

**资料页签**

![项目详情抽屉「资料」页：本地路径、代码仓库与线上地址入口](docs/images/project-drawer-resources.png)

*图 7-11　抽屉「资料」页签。三行信息：项目本地路径 `C:/Users/Administrator/Desktop/im`（打开文件夹）、代码仓库（暂无 / 打开）、演示与线上地址（暂无 / 打开）。*

### 7.4 新建 / 编辑项目弹窗

宽度 720 的项目设置弹窗，三个页签。

**基本信息页签**

![新建项目弹窗「基本信息」：状态、优先级、标记色与日期](docs/images/project-form-basic.png)

*图 7-12　新建项目弹窗「基本信息」页签。项目名称、一句话简介、六种状态多选、优先级（紧急/高/中/低）、12 色标记色、开始与截止日期选择器、详细描述文本域；底部为删除项目 / 创建副本 / 取消 / 保存。*

**进度与标签页签**

![新建项目弹窗「进度与标签」：进度快捷档、技术栈与标签选择](docs/images/project-form-progress-tags.png)

*图 7-13　新建项目弹窗「进度与标签」页签。进度滑块配 0/25%/50%/75%/100% 快捷档、预估与已投入工时、技术栈输入框（React、Vue、Next.js、TypeScript、Java、Spring Boot、Python、FastAPI、Flask、Go、Rust、Node.js、MySQL 等可点标签）、标签输入框（作品集、毕业设计、竞赛、考公、求职、商业化、团队协作、个人项目）。*

**链接与路径页签**

![新建项目弹窗「链接与路径」：本地路径、仓库与线上地址](docs/images/project-form-links-path.png)

*图 7-14　新建项目弹窗「链接与路径」页签。本地项目路径（默认 `D:/projects/my-app`）、仓库地址、演示与线上地址三个输入框，以及可重复添加的自定义链接区块。*

### 7.5 状态筛选

左侧按状态单选筛选，**筛选在所有视图间保持**。

**筛选「进行中」**

![按状态筛选为「进行中」，主区收敛为 2 张项目卡片](docs/images/filter-status-active.png)

*图 7-15　左侧「按状态」区域中「进行中」被高亮，主区只剩 2 张卡片（AI学习平台的鸿蒙项目 30%、YOLOV11的科研项目 25%），底部提示「共 2 个项目（已从 11 个中筛选）」并提供「清除筛选」。*

**筛选「规划中」**

![同一筛选面板切到「规划中」，结果换为另外 2 个项目](docs/images/filter-status-planning.png)

*图 7-16　同一页面把左侧高亮切换到「规划中」，主区变为「垃圾分类的GUI项目 0%」「Upage 100%」两张卡片，底部同样显示「共 2 个项目」与「清除筛选」。*

**筛选「已完成」**

![同一筛选面板切到「已完成」，铺开 7 张满进度卡片](docs/images/filter-status-done.png)

*图 7-17　同一页面把左侧高亮切换到「已完成」，主区铺开 7 张 100% 完成的卡片（个人简历网站、项目管理中心、YOLOV26的化学分割改进、数字资源管理平台、智控云平台、个人博客系统、红色资源管理平台），底部显示「共 7 个项目（已从 11 个中筛选）」。*

### 7.6 今日聚焦与番茄钟

同一页面的番茄钟三种模式，其余区域完全一致。

**专注模式（25 分钟）**

![今日聚焦页：待办统计与专注模式番茄钟并排待命](docs/images/focus-pomodoro-work.png)

*图 7-18　今日聚焦页。中间顶部是四项统计条（今日待办 0 / 进行中 0 / 已逾期 0 / 近 7 日完成 6）与「今天没有待办了」空状态卡片；右侧「番茄钟」面板处于专注模式，倒计时 25:00，滑块在 25 分钟档。*

**短休模式（5 分钟）**

![同页番茄钟切到短休模式，5 分钟计时与绿色按钮同步变化](docs/images/focus-pomodoro-short-break.png)

*图 7-19　与上图同一界面的第二种状态：番茄钟切到短休模式，倒计时 05:00，开始按钮变为绿色，滑块移到 5 分钟档。*

**长休模式（15 分钟）**

![同页番茄钟的长休模式，15 分钟倒计时与蓝色主按钮](docs/images/focus-pomodoro-long-break.png)

*图 7-20　同一界面的第三种状态：番茄钟处于长休模式，倒计时 15:00，按钮为蓝色，滑块在 15 分钟档。*

### 7.7 命令面板

![命令面板：搜索框下并列导航与动作两类共 40 条命令](docs/images/command-palette.png)

*图 7-21　`Ctrl+K` 弹出的命令面板浮层。顶部搜索框「搜索项目、跳转到页面、执行命令…」并带 Esc 提示；下方分「导航」（前往总览、全部项目、今日聚焦、数据洞察、时间线、归档、设置）与「动作」（新建项目、快速记录任务、新建任务、导出 JSON 备份、导出 Markdown 报告、导出任务 CSV）两组；底部提示 `↑↓` 选择、`Enter` 执行、`Esc` 关闭与「40 条命令」。*

### 7.8 归档区

![归档区：已归档项目集中管理，可一键恢复或删除](docs/images/archive-page.png)

*图 7-22　归档区页面。副标题说明已归档项目自动归入此处，分组标题「已归档 (7)」，网格排布 7 个已归档项目卡片，每张带完成标记、进度条 100%、「更新于 X 小时前」及「恢复」「删除」按钮。*

### 7.9 设置

**上半屏：外观 / 番茄钟 / 桌面集成**

![设置页上半部分：外观主题、番茄钟时长与桌面端开关](docs/images/settings-appearance-pomodoro.png)

*图 7-23　设置页上半部分。「外观」卡片含主题模式深色/浅色切换、强调色 10 色圆点、默认视图四选项；「番茄钟」卡片含专注 25 分钟 / 短休 5 分钟 / 长休 15 分钟 / 轮次阈值 4 次；「桌面端」卡片含全局快捷键 `Ctrl+Shift+A`、开机自启开关与窗口材质「默认 / 云雾」。*

**下半屏：数据管理 / 维护 / 关于**

![设置页下半部分：备份导出、数据维护与版本信息](docs/images/settings-data-maintenance-about.png)

*图 7-24　设置页下半部分。「数据管理」卡片含自动备份开关、上次备份时间与立即备份、导出 JSON / Markdown / CSV / 项目 CSV、从 JSON 备份导入、打开数据目录；「维护」卡片含清空项目日志与重置所有数据两个红色危险按钮；「关于」卡片显示 OrbitDeck v1.5.3、快捷键按钮与 Electron / Chrome / Node.js 版本信息。*

### 7.10 演示视频

<video controls width="100%" preload="none" poster="docs/images/overview-dashboard-hero.png">
  <source src="docs/media/orbitdeck-demo.mp4" type="video/mp4">
  你的浏览器不支持 video 标签，请直接打开 <a href="docs/media/orbitdeck-demo.mp4">docs/media/orbitdeck-demo.mp4</a>。
</video>

**图 7-25　OrbitDeck 完整功能演示录屏**（MP4 · 约 180 MB）

| 项目 | 说明 |
| :--- | :--- |
| **文件位置** | `docs/media/orbitdeck-demo.mp4` |
| **原始文件** | `屏幕录制 2026-10-23 141554.mp4`（与仓库根目录 `演示视频/` 下同名文件 MD5 一致） |
| **时长 / 大小** | 约 180 MB |
| **录制内容** | 从总览首屏开始，依次演示项目浏览、四种视图切换、详情抽屉四个页签、筛选、番茄钟、命令面板、归档区与设置页 |

> [!TIP]
> 视频体积较大（约 180 MB），建议**下载后本地播放**，而不是在浏览器中直接加载。
> ```bash
> # Windows
> start docs\media\orbitdeck-demo.mp4
> ```

---

## 八、API 接口文档

> OrbitDeck 是**纯本地桌面应用**，没有 HTTP REST API。所有跨进程通信通过 **Electron IPC** 完成，接口定义在 `electron/preload.js`，主进程实现在 `electron/main.js` 的 `registerIpc()` 中。

### 8.1 preload 桥接 API 总览

| 命名空间 | 接口数量 | 用途 |
| :--- | :---: | :--- |
| `window.api.db` | 7 | 数据读写、备份、恢复、健康检查 |
| `window.api.app` | 12 | 应用信息、路径打开、协议、桌面集成设置 |
| `window.api.file` | 2 | 文本导出与导入 |
| `window.api.files` | 1 | 拖放文件真实路径 |
| `window.api.win` | 8 | 窗口控制、进度条、角标 |
| `window.api.pomodoro` | 2 | 番茄钟定时与取消 |
| `window.api.events` | 6 | 主进程 → 渲染层事件订阅 |
| `window.api.platform` | — | 当前平台字符串（`process.platform`） |

### 8.2 数据接口 `db.*`

| 方法 | IPC Channel | 参数 | 返回值 | 说明 |
| :--- | :--- | :--- | :--- | :--- |
| `db.get()` | `db:get` | 无 | `AppState` | 读取当前内存中的完整状态 |
| `db.reload()` | `db:reload` | 无 | `AppState` | **强制从磁盘重新读取**，用于「从磁盘重新载入数据」 |
| `db.health()` | `db:health` | 无 | `{path, loadError, main, recovery, backup}` | 探测磁盘上是否还有可恢复的非空数据 |
| `db.restore()` | `db:restore` | 无 | `AppState` | 显式恢复：主文件 → 恢复快照 → 最近非空备份。无快照时抛错 |
| `db.save(patch)` | `db:save` | `Partial<AppState>` | `true` | 保存状态（内部串行化 + 原子写） |
| `db.replace(state)` | `db:replace` | `AppState` | `AppState` | **整体替换**（先 `migrate` 规范化再落盘） |
| `db.backup()` | `db:backup` | 无 | `string \| null` | 立即备份，返回备份文件路径；失败返回 `null` |

**`db.health()` 返回结构：**

```ts
{
  path: string                    // 主数据文件绝对路径
  loadError: string | null        // 非空表示主数据未能正常加载
  main: {
    file: string; exists: boolean; size: number; mtime: string | null
    projects: number; tasks: number; logs: number
    updatedAt: string | null; empty: boolean
  }
  recovery: SnapshotInfo | null  // 恢复快照摘要（非空才算）
  backup: SnapshotInfo | null    // 最新的非空备份摘要
}
```

> [!NOTE]
> `db:save` / `db:replace` / `db:backup` 在 `store.loadError` 非空时会**直接抛错**（`requireLoaded()`）—— 保护模式下不允许写入，避免覆盖损坏现场。

### 8.3 应用接口 `app.*`

| 方法 | IPC Channel | 参数 | 返回值 | 说明 |
| :--- | :--- | :--- | :--- | :--- |
| `app.info()` | `app:info` | 无 | `AppInfo` | 版本与运行环境信息，见下表 |
| `app.quit()` | `app:quit` | 无 | `true` | 完全退出应用（会先 `store.flush()`） |
| `app.openPath(p)` | `app:openPath` | `string` | `boolean` | 用系统默认程序打开路径（文件或目录），目录会自动创建 |
| `app.revealPath(p)` | `app:revealPath` | `string` | `boolean` | 在文件管理器中**定位**该文件 |
| `app.openExternal(url)` | `app:openExternal` | `string` | `boolean` | 用系统默认浏览器打开 http/https 链接 |
| `app.pickDirectory()` | `app:pickDirectory` | 无 | `string \| null` | 弹出目录选择框 |
| `app.notify(payload)` | `notify` | `{title, body}` | `boolean` | 发送系统通知 |
| `app.takePending()` | `app:takePending` | 无 | `PendingAction \| null` | 取出启动时携带的待办动作（深链 / 跳转列表） |
| `app.probe(paths)` | `fs:probe` | `string[]` | `{path, name, isDir}[]` | 批量探测路径是否存在（拖放文件夹时用） |
| `app.setGlobalQuickAdd(on)` | `app:setGlobalQuickAdd` | `boolean` | `boolean` | 注册/注销全局快捷键 `Ctrl+Shift+A`，返回是否成功 |
| `app.setLaunchAtLogin(on)` | `app:setLaunchAtLogin` | `boolean` | `boolean` | 设置开机自启（带 `--hidden` 参数静默启动） |
| `app.setWindowMaterial(on)` | `win:setMaterial` | `boolean` | `boolean` | 切换 Windows 11 云母材质，失败时自动回退 |

**`app.info()` 返回结构：**

| 字段 | 类型 | 示例 | 说明 |
| :--- | :--- | :--- | :--- |
| `version` | `string` | `'1.5.3'` | 应用版本 |
| `electron` | `string` | `'33.2.1'` | Electron 版本 |
| `node` | `string` | `'20.18.0'` | Node.js 版本 |
| `chrome` | `string` | `'130.0.6723.191'` | Chromium 版本 |
| `platform` | `string` | `'win32'` | 平台 |
| `osVersion` | `string` | `'10.0.26100'` | 系统版本 |
| `micaSupported` | `boolean` | `true` | 云母材质是否可用（Win11 build ≥ 22000） |
| `dataPath` | `string` | `'D://OrbitDeckData//orbitdeck-data.json'` | 主数据文件路径 |
| `dataDir` | `string` | `'D://OrbitDeckData'` | 数据目录 |
| `diagnosticsPath` | `string \| null` | `'D://OrbitDeckData//diagnostics.log'` | 诊断日志路径 |
| `dataMigration` | `{action, migratedFrom, recoverySource, error}` | — | 本次启动的数据迁移结果 |
| `userData` | `string` | `'C://Users//...//AppData//Roaming//OrbitDeck'` | Electron userData 目录 |

### 8.4 文件接口 `file.*` 与 `files.*`

| 方法 | IPC Channel | 参数 | 返回值 | 说明 |
| :--- | :--- | :--- | :--- | :--- |
| `file.saveText(payload)` | `file:saveText` | `{defaultName, content, filters}` | `string \| null` | 弹出保存对话框并写入内容 |
| `file.openText()` | `file:openText` | 无 | `{path, name, content} \| null` | 弹出打开对话框并读取文本 |
| `files.pathFor(file)` | —（直接调用） | `File` | `string` | 取拖放文件的真实路径 |

```ts
// file.saveText 的参数
{
  defaultName: string                    // 默认文件名
  content: string                        // 文件内容
  filters?: {name: string, extensions: string[]}[]
}
```

> [!IMPORTANT]
> `files.pathFor` 使用 `webUtils.getPathForFile` —— **Electron 32+ 取拖放文件真实路径的唯一方式**（旧的 `File.path` 已被移除）。

### 8.5 窗口接口 `win.*`

| 方法 | IPC Channel | 参数 | 返回值 | 说明 |
| :--- | :--- | :--- | :--- | :--- |
| `win.minimize()` | `win:minimize` | 无 | — | 最小化 |
| `win.maximize()` | `win:maximize` | 无 | `boolean` | 最大化/还原切换，返回切换后是否已最大化 |
| `win.close()` | `win:close` | 无 | — | 关闭（托盘模式下实际是隐藏） |
| `win.hide()` | `win:hide` | 无 | — | 直接隐藏到托盘（**send**，非 invoke） |
| `win.isMaximized()` | `win:isMaximized` | 无 | `boolean` | 当前是否最大化 |
| `win.action(a)` | `win:state` | `'minimize' \| 'maximize' \| 'close'` | — | 统一动作入口（**send**） |
| `win.progress(value, mode)` | `win:progress` | `number, 'normal'\|'none'\|'indeterminate'\|'error'\|'paused'` | `boolean` | 任务栏进度条，`value < 0` 表示清除 |
| `win.badge(dataUrl, desc)` | `win:badge` | `string \| null, string` | `boolean` | 任务栏覆盖图标（角标），传 `null` 清除 |

### 8.6 番茄钟接口 `pomodoro.*`

| 方法 | IPC Channel | 参数 | 返回值 | 说明 |
| :--- | :--- | :--- | :--- | :--- |
| `pomodoro.schedule(payload)` | `pomodoro:schedule` | `{at: number, title?: string, body?: string}` | `boolean` | 在主进程设定时器，到点弹系统通知 |
| `pomodoro.cancel()` | `pomodoro:cancel` | 无 | `boolean` | 取消待触发的提醒 |

> [!NOTE]
> `schedule` 会做两道校验：`delay < -1000ms`（状态陈旧）或 `delay > 12h`（异常）时返回 `false` 不设定时器。

### 8.7 事件订阅 `events.*`

主进程 → 渲染进程的单向通知。所有订阅函数返回**取消订阅函数**。

| 方法 | Channel | 载荷 | 触发时机 |
| :--- | :--- | :--- | :--- |
| `events.onMenuAction(cb)` | `menu:action` | `string` | 菜单/托盘动作：`'new-project'` `'new-task'` `'quick-add'` `'focus'` `'import'` `'export'` `'toggle-theme'` `'shortcuts'` `'about'` `'command-palette'` |
| `events.onNav(cb)` | `nav` | `RouteName` | 菜单「视图」跳转 |
| `events.onFilterStatus(cb)` | `filter:status` | `ProjectStatus \| 'all'` | 菜单「项目」筛选 |
| `events.onToast(cb)` | `toast` | `{type, text}` | 主进程发起的提示（如备份结果） |
| `events.onDataReload(cb)` | `data:reload` | 无 | 托盘「从磁盘重新载入数据」或二次启动 |
| `events.onPowerPause(cb)` | `power:pause` | 无 | 锁屏或休眠 |

### 8.8 导入导出文件格式

#### JSON 备份（`db.replace` / 导入）

```json
{
  "schemaVersion": 2,
  "settings": { "theme": "dark", "accent": "indigo", "pomodoro": { "work": 25 } },
  "projects": [ { "id": "prj_xxx", "name": "项目名", "status": "active" } ],
  "tasks": [ { "id": "tsk_xxx", "projectId": "prj_xxx", "status": "todo", "dependsOn": [] } ],
  "logs": [ { "id": "log_xxx", "projectId": "prj_xxx", "kind": "created" } ],
  "tags": ["作品集", "毕设"],
  "pomodoroState": null,
  "createdAt": "2026-10-01T08:00:00.000Z",
  "updatedAt": "2026-10-23T08:00:00.000Z"
}
```

**导入校验规则（`validateImport`，`src/lib/selectors.ts:568-599`）：**

| 检查项 | 失败提示 |
| :--- | :--- |
| JSON 可解析 | `不是合法的 JSON 文件` |
| 顶层是对象 | `文件结构不正确` |
| 含 `projects` 数组 | `缺少 projects 字段，可能不是 OrbitDeck 备份` |

**导入模式判定：** 文件含 `__orbitdeckMerge === true` 或 `__devdeckMerge === true` → **合并模式**；否则 → **覆盖模式**。

**合并模式规则：** 按项目 `id` 去重，只导入本地不存在的项目；标签走 `TAGS_MERGE` 合并；**不覆盖本地设置**。
**覆盖模式规则：** `HYDRATE` 整个状态，但**保留本地 `settings`**（`{ ...pendingImport.state, settings: state.settings }`）。

#### Markdown 项目总览（`toMarkdown`）

按状态分组（`active → blocked → planning → paused → done → archived`），每组内按进度降序，输出项目信息 + 任务清单（含子任务勾选框）+ 最近 6 条动态。

#### CSV 导出

| 类型 | 文件名 | 列 |
| :--- | :--- | :--- |
| 任务 CSV | `OrbitDeck-任务-YYYY-MM-DD.csv` | 项目、任务、状态、优先级、标签、截止日期、预估(h)、已投入(h)、子任务完成、创建时间、完成时间 |
| 项目 CSV | `OrbitDeck-项目-YYYY-MM-DD.csv` | 项目、状态、优先级、进度%、任务(完成/总)、技术栈、标签、本地路径、仓库、截止日期、创建时间、更新时间 |

> [!NOTE]
> CSV 转义由 `toCSV()` 统一处理：含 `,` `"` `\n` 的字段自动加引号并转义内部引号（`""`），Excel 可直接打开。

---

## 九、快捷键速查

### 9.1 应用内快捷键

| 快捷键 | 功能 | 作用域 |
| :--- | :--- | :--- |
| `Ctrl + K` | 命令面板 | 全局 |
| `Ctrl + Shift + A` | 快速记录任务 | 全局（也可在其他应用唤起） |
| `Ctrl + N` | 新建项目 | 全局 |
| `Ctrl + B` | 立即备份 | 全局 |
| `Ctrl + F` | 跳到项目页并聚焦搜索框 | 全局 |
| `Ctrl + 1` | 前往总览 | 全局 |
| `Ctrl + 2` | 前往全部项目 | 全局 |
| `Ctrl + 3` | 前往今日聚焦 | 全局 |
| `Ctrl + 4` | 前往数据洞察 | 全局 |
| `Ctrl + 5` | 前往时间线 | 全局 |
| `Ctrl + Shift + N` | 新建任务 | 应用菜单 |
| `/` | 打开命令面板 | 非输入框内 |
| `n` | 新建项目 | 非输入框内 |
| `?` | 显示快捷键面板 | 非输入框内 |
| `Esc` | 关闭当前面板（命令面板 → 抽屉 → 编辑态） | 全局 |

### 9.2 `g` 序列导航

在 **900ms 窗口内**连按两次：

| 序列 | 目标页面 |
| :--- | :--- |
| `g` `d` | 总览 |
| `g` `p` | 全部项目 |
| `g` `f` | 今日聚焦 |
| `g` `i` | 数据洞察 |
| `g` `t` | 时间线 |
| `g` `a` | 归档区 |
| `g` `s` | 设置 |

### 9.3 局部快捷键

| 位置 | 快捷键 | 功能 |
| :--- | :--- | :--- |
| 命令面板 | `↑` `↓` / `Enter` / `Esc` | 选择 / 执行 / 关闭 |
| 快速记录 | `↑` `↓` / `Enter` / `Shift+Enter` / `Ctrl+Enter` | 切项目 / 提交 / 换行 / 提交并关闭 |
| 任务输入框 | `Enter` / `Shift+Enter` | 提交 / 换行（中文输入法有专门防误触处理） |

---

## 十、数据存放与备份恢复

### 10.1 数据目录结构

数据使用**安装盘根目录**下的固定目录，不再依赖可能被 Windows 或应用容器隔离的 `%APPDATA%`：

```
D:/OrbitDeckData/                    ← 安装在 D 盘时（当前默认）
├── orbitdeck-data.json              ← 主数据文件
├── orbitdeck-recovery.json          ← 非空数据恢复快照（防止异常空状态覆盖）
├── diagnostics.log                  ← 每次启动的数据路径与迁移诊断
├── .orbitdeck-initialized           ← 首次初始化标记
├── corrupt-<时间戳>.json            ← 损坏文件的归档副本（仅在解析失败时产生）
└── backups\                         ← 自动备份（保留最近 30 份）
    ├── orbitdeck-2026-10-23T06-00-00-000Z.json
    └── ...
```

安装在 C 盘时使用 `C:/Users/<你的用户名>/Documents/OrbitDeck数据/`。

### 10.2 目录定位优先级

| 优先级 | 条件 | 结果 |
| :---: | :--- | :--- |
| 1 | 环境变量 `ORBITDECK_DATA_DIR` 已设置 | 该路径（`path.resolve` 规范化） |
| 2 | 安装在非 C 盘 | `<安装盘>\OrbitDeckData`（如 `D:/OrbitDeckData`） |
| 3 | 安装在 C 盘 | `<文档>\OrbitDeck数据` |
| 4 | 以上都不可用 | 退回根目录 + `OrbitDeckData` |

### 10.3 首次启动的数据迁移

首次启动 1.5.3 时，会按以下顺序扫描候选数据源，挑选**最新的一份非空数据**迁入固定目录：

1. 旧 AppData 主数据 `orbitdeck-data.json`
2. 旧 AppData 恢复快照 `orbitdeck-recovery.json`
3. 新目录恢复快照
4. `文档\OrbitDeck数据备份\*.json`
5. 新目录 `backups\*.json`
6. 旧 AppData `backups\*.json`

> [!IMPORTANT]
> - **旧文件只读保留，不会删除** —— 确认新版数据正常后再手动清理。
> - **初始化完成后不再自动迁入** —— 即使用户主动清空或删除主数据，也不会把旧数据「复活」回来。这由 `.orbitdeck-initialized` 标记文件控制。

### 10.4 数据保护机制

| 机制 | 触发条件 | 行为 |
| :--- | :--- | :--- |
| **原子写入** | 每次保存 | 先写 `.tmp` 再 `rename`，杜绝半截文件 |
| **串行队列** | 高频操作 | `writeQueue` 排队，防止并发写互相覆盖 |
| **写入保护** | `store.loadError` 非空 | `flush()` 直接返回 `false`，**拒绝写回主文件** |
| **损坏归档** | JSON 解析失败 | 复制为 `corrupt-<时间戳>.json`，保留现场 |
| **恢复快照** | 加载失败时 | 优先从恢复快照恢复（只在有非空项目时写入） |
| **备份兜底** | 快照也为空 | 从最近的非空备份恢复 |
| **健康检查** | 界面显示空状态时 | `db.health()` 探测磁盘，只要还有非空数据就显示「恢复 N 个项目」入口 |
| **防覆盖恢复** | 主文件存在但损坏 | 绝不用空备份冒充成功载入 |

### 10.5 备份策略

| 触发 | 频率 | 说明 |
| :--- | :--- | :--- |
| 自动备份 | 每 6 小时 | 主进程 `setInterval` 定时器 |
| 启动兜底 | 距上次 > 4 小时 | 应用启动时检查并补一次 |
| 手动备份 | `Ctrl+B` / 托盘菜单 / 设置页 | 立即生成一份带时间戳的备份 |
| 轮转 | 保留最近 **30** 份 | 超出后自动删除最旧的 |

### 10.6 排查数据问题

| 场景 | 操作 |
| :--- | :--- |
| 想知道实际读了哪个路径 | 查看 `D:/OrbitDeckData/diagnostics.log`（每次启动追加一行 JSON） |
| 应用显示空状态但数据还在 | 点界面上的「恢复数据」按钮，或托盘 →「从磁盘重新载入数据」 |
| 想彻底重来 | 设置 → 维护 → 重置所有数据（先备份） |
| 手动备份数据 | 复制整个 `D:/OrbitDeckData` 目录即可 |

---

## 十一、测试与验证

### 11.1 运行测试

```bash
cd D:/dbsx/OrbitDeck
npm test
```

等价于：

```bash
npm run test:store && npm run test:data
```

**实测输出：**

```
> orbitdeck@1.5.3 test
> npm run test:store && npm run test:data

> orbitdeck@1.5.3 test:store
> node scripts/test-store-recovery.js

[store] 已从备份恢复数据
[store] 已从恢复快照载入数据
[store] 主数据无法读取且没有可用恢复副本；已暂停写回主文件
store recovery tests passed

> orbitdeck@1.5.3 test:data
> node scripts/test-data-location.js

data location tests passed
```

### 11.2 存储恢复测试（`scripts/test-store-recovery.js`）

用 Node 内置 `assert` 编写，覆盖 **7 个场景**，全部在临时目录中运行并在结束时清理：

| # | 场景 | 验证内容 |
| :---: | :--- | :--- |
| 1 | **正常读取** | 读出 1 个项目、`loadError` 为 `null`、自动生成恢复快照 |
| 2 | **从备份恢复** | 主文件写成 `{broken` 损坏 → 从 `backups/` 中最新的非空备份恢复成功 |
| 3 | **从恢复快照恢复** | 主文件缺失 → 从 `orbitdeck-recovery.json` 恢复 |
| 4 | **空状态优先** | 主数据为空 + 恢复快照有数据 → **保持空状态**（不复活旧数据） |
| 5 | **显式恢复** | `health()` 正确报告三处状态，`restoreBestSnapshot()` 恢复成功且**重启后依然有效** |
| 6 | **从备份显式恢复** | 仅 `backups/` 有数据时也能恢复 |
| 7 | **主文件是目录** | `statSync` 失败 → `loadError` 被置位，**且不破坏现场**（目录仍在） |

**核心断言示例：**

```js
// scripts/test-store-recovery.js
{
  const dir = makeDir('backup')
  const file = path.join(dir, 'orbitdeck-data.json')
  fs.writeFileSync(file, '{broken', 'utf8')                      // 主文件损坏
  writeJson(path.join(dir, 'backups', 'orbitdeck-2026-01-02.json'), defaultState())
  writeJson(path.join(dir, 'backups', 'orbitdeck-2026-01-01.json'), withProject('backup'))
  const store = new Store(file)
  assert.equal(store.loadError, null)
  assert.equal(store.state.projects[0].name, 'backup')            // ← 从备份恢复
}
```

### 11.3 数据定位测试（`scripts/test-data-location.js`）

| # | 断言 | 期望值 |
| :---: | :--- | :--- |
| 1 | D 盘安装时的数据目录 | `D:/OrbitDeckData` |
| 2 | C 盘安装时的数据目录 | `C:/Users/tester/Documents/OrbitDeck数据` |
| 3 | `ORBITDECK_DATA_DIR` 覆盖 | 使用环境变量指定路径 |
| 4 | 首次启动的数据迁移 | 从候选源中迁入最新非空数据 |
| 5 | 初始化标记生效后不再迁移 | 保持空状态 |

### 11.4 类型检查

```bash
npx tsc --noEmit
```

> [!NOTE]
> `vite build` 只做转译（esbuild），**不做类型检查** —— 所以 CI 里应单独跑 `tsc --noEmit`。

### 11.5 手工验证清单

| # | 验证项 | 步骤 | 期望 |
| :---: | :--- | :--- | :--- |
| 1 | 启动 | `npm run dev` + `npm run electron:dev` | 窗口打开，无控制台报错 |
| 2 | 路由切换 | 点击左侧 7 个导航项 | 页面正常渲染，进场动画重播 |
| 3 | 筛选保持 | 在项目页设筛选 → 切到看板/列表/时间线 | 筛选条件保持不变 |
| 4 | 进度自动推导 | 新建项目 → 加 2 个任务 → 完成 1 个 | 项目进度自动变 50% |
| 5 | 数据持久化 | 改数据 → 等待 1 秒 → 手动重开应用 | 数据仍在 |
| 6 | 3D 交互 | 悬停/拖拽/滚轮/双击 `IsoCity` | 抬升、旋转、缩放、复位均正常 |
| 7 | 减弱动效 | 系统开启「减少动态效果」 | 3D 区域**仍有内容**（不白屏） |
| 8 | 托盘常驻 | 点窗口关闭按钮 | 应用仍在托盘，双击恢复 |
| 9 | 快捷键 | `Ctrl+K` / `Ctrl+Shift+A` / `g` `s` | 分别打开命令面板 / 快速记录 / 设置页 |
| 10 | 导出 | 设置 → 导出四种格式 | 四个文件都能生成且内容正确 |
| 11 | 导入 | 导入一个非法 JSON | 弹出「不是合法的 JSON 文件」 |
| 12 | 备份恢复 | 手动删掉主数据 → 重启 | 显示「恢复 N 个项目」入口，恢复成功 |

### 11.6 打包产物校验（`scripts/verify-dist.js`）

`npm run dist` 末尾会自动执行。逐项点名核对 Electron 运行时关键文件，缺一个就以退出码 1 终止：

**必需文件（15 项）：** `OrbitDeck.exe` · `icudtl.dat` · `resources.pak` · `chrome_100_percent.pak` · `chrome_200_percent.pak` · `snapshot_blob.bin` · `v8_context_snapshot.bin` · `ffmpeg.dll` · `libEGL.dll` · `libGLESv2.dll` · `d3dcompiler_47.dll` · `vk_swiftshader.dll` · `vulkan-1.dll` · `resources/app.asar`

**必需目录：** `locales`

**ASAR 内图标资源（9 项）：** `tray-16.png` · `tray-20.png` · `tray-24.png` · `tray-32.png` · `tray-dark-16.png` · `tray-dark-20.png` · `tray-dark-24.png` · `tray-dark-32.png` · `icon.ico`

> [!IMPORTANT]
> 这个脚本存在的意义（源码注释原文）：electron-builder 解压 Electron 发行包时，如果本地缓存的 zip 下载被截断/损坏，7za 会「部分解压成功」且不报任何错 —— 产物少了 `icudtl.dat` 等关键文件，应用一装即崩，而构建日志从头到尾全是绿的。**这个脚本把问题拦在发货之前。**

---

## 十二、打包与部署

### 12.1 生成安装包

```bash
cd D:/dbsx/OrbitDeck
npm run dist
```

**执行链路：**

```
npm run dist
  └─ npm run build                    → vite build → dist/
  └─ electron-builder --win --x64     → release/win-unpacked/ + release/*.exe
  └─ node scripts/verify-dist.js      → 产物完整性校验（缺一即失败）
```

**产物：**

| 路径 | 说明 |
| :--- | :--- |
| `release/OrbitDeck Setup 1.5.3.exe` | NSIS 安装程序（约 84 MB） |
| `release/win-unpacked/` | 解包目录，可直接运行 `OrbitDeck.exe` |
| `D:/OrbitDeck-Installer/OrbitDeck Setup 1.5.3.exe` | 已归档的安装包副本 |

### 12.2 安装包配置

| 配置项 | 值 | 效果 |
| :--- | :--- | :--- |
| `oneClick` | `false` | 显示安装向导而非一键静默安装 |
| `perMachine` | `false` | **按用户安装**，不写 `Program Files`，无需管理员权限 |
| `allowToChangeInstallationDirectory` | `true` | 允许用户自选安装目录 |
| `createDesktopShortcut` | `true` | 创建桌面快捷方式 |
| `createStartMenuShortcut` | `true` | 创建开始菜单快捷方式 |
| `shortcutName` | `OrbitDeck` | 快捷方式名称 |

### 12.3 卸载清理（`build/installer.nsh`）

```nsis
; electron-builder custom NSIS hook - auto-detected at build/installer.nsh
;
; Problem this fixes:
;   The uninstaller template calls `SetOutPath $INSTDIR` inside un.onInit,
;   which pins the uninstaller process working directory to the install
;   folder. Windows refuses to remove a directory that is the current
;   working directory of a live process, so `RMDir /r $INSTDIR` silently
;   fails and the user is left with an empty "OrbitDeck" folder after
;   uninstalling.
;
; Fix:
;   Move the working directory to %TEMP% right after the uninstaller starts.
;   The uninstall section can then delete $INSTDIR completely.
!macro customUnInit
  SetOutPath $TEMP
!macro endmacro
```

### 12.4 数据目录与安装目录的关系

> [!IMPORTANT]
> **数据目录独立于安装目录**。卸载应用**不会删除** `D:/OrbitDeckData/` —— 数据是你的，程序不是。重装后数据自动接上。

### 12.5 部署检查清单

- [ ] `npm test` 全部通过
- [ ] `npx tsc --noEmit` 无类型错误
- [ ] `npm run build` 成功产出 `dist/index.html`
- [ ] `npm run dist` 成功且 `verify-dist.js` 校验通过
- [ ] 在干净环境安装 `OrbitDeck Setup *.exe` 并能启动
- [ ] 启动后托盘图标出现，关闭窗口后进程仍在
- [ ] 新建项目 → 重启 → 数据仍在
- [ ] `Ctrl+K` / `Ctrl+Shift+A` / `Ctrl+B` 三个核心快捷键可用

---

## 十三、常见问题 FAQ

<details>
<summary><b>Q1　数据存在哪里？会被上传吗？</b></summary>

**A**：数据 100% 存在本机，默认在 `D:/OrbitDeckData/orbitdeck-data.json`。**不上传任何服务器**，应用也没有任何网络请求代码。唯一的出网行为是 Electron 的自动更新检查（可关闭）。

用环境变量 `ORBITDECK_DATA_DIR` 可指定任意可写目录。
</details>

<details>
<summary><b>Q2　换电脑怎么迁移数据？</b></summary>

**A**：三种方式任选：

1. **复制目录**：把整个 `D:/OrbitDeckData/` 拷到新电脑的对应位置；
2. **导出导入**：旧电脑「设置 → 数据管理 → 导出 JSON 备份」，新电脑「导入数据…」；
3. **直接拷主文件**：只拷 `orbitdeck-data.json` 即可（备份与恢复快照会自动重建）。
</details>

<details>
<summary><b>Q3　为什么关闭窗口后应用还在？</b></summary>

**A**：这是**有意设计**。应用常驻系统托盘，这样：
- 全局快捷键 `Ctrl+Shift+A` 随时能唤起快速记录；
- 番茄钟到点能弹系统通知；
- 随时能「从磁盘重新载入数据」。

真正退出的方式：**托盘图标右键 → 退出**，或用菜单栏「文件 → 退出」。
</details>

<details>
<summary><b>Q4　项目进度是手动还是自动？</b></summary>

**A**：**两者都有**。手动拖进度条会直接写值；但只要该项目下有任务，改动任务状态或子任务勾选时，项目进度会**自动重新推导**（子任务按比例加权），并覆盖手动值。

一个例外：项目一旦因为任务全部完成而变成「已完成」，之后取消勾选某个子任务，**项目不会退回「进行中」** —— 避免已交付的项目被意外「复活」。
</details>

<details>
<summary><b>Q5　「今日聚焦」里的任务是怎么选出来的？</b></summary>

**A**：规则在 `src/lib/selectors.ts` 的 `todayTasks()`：

- 已完成的任务不收；
- 已归档项目的任务不收；
- **没有截止日期**的任务：只收状态为「进行中」的；
- **有截止日期**的任务：收今天及未来 2 天内到期的；
- 排序：优先级（紧急→高→中→低）优先，其次按截止日期升序。
</details>

<details>
<summary><b>Q6　数据文件损坏了怎么办？</b></summary>

**A**：三层保障：

1. **不会主动损坏** —— 写入是原子的（先写临时文件再 rename），断电也不会留半截文件；
2. **真损坏了会自动恢复** —— 依次尝试恢复快照 → 最近的非空备份；
3. **都恢复不了也不覆盖** —— 进入保护模式，界面显示「恢复 N 个项目」入口，**拒绝写回**以保留现场。

损坏的原文件会被复制为 `corrupt-<时间戳>.json` 供事后分析。
</details>

<details>
<summary><b>Q7　能同时开两个 OrbitDeck 吗？</b></summary>

**A**：不能。主进程用 `app.requestSingleInstanceLock()` 申请单实例锁，第二次启动会**聚焦已有窗口**并强制从磁盘重新载入数据，而不是开新窗口。
</details>

<details>
<summary><b>Q8　Windows 10 能用 Mica 材质吗？</b></summary>

**A**：不能，但**不会出错**。主进程 `isMicaSupported()` 检测系统版本（要求 build ≥ 22000），Win10 返回 `false` 时设置页的「云母」选项会被禁用，且已生效的透明底会被收回 —— 不会出现黑窗口。
</details>

<details>
<summary><b>Q9　3D 区域在开启「减少动态效果」后是空白的？</b></summary>

**A**：**不会**。这是曾经修过的 bug：早期版本依赖 CSS 动画时长压缩来「关闭动画」，但 Canvas 靠 `requestAnimationFrame` 推进，结果整个区域白屏。现在 Canvas 组件会直接检测 `prefers-reduced-motion: reduce` 并**立即渲染最终帧**，只是不播生长动画。
</details>

<details>
<summary><b>Q10　「数据洞察」的技术栈图谱里，为什么有些技术栈节点不见了？</b></summary>

**A**：防「毛球」的三条规则之一 —— 技术栈/标签节点**只保留出现次数 ≥ 2** 的。一条边只出现一次说明不了复用，只说明恰好用过。同时每个项目只连自己 top-5 的技术栈，避免大项目霸屏。
</details>

<details>
<summary><b>Q11　任务依赖图里出现红环是什么意思？</b></summary>

**A**：红环 = 该任务被**未完成的前置任务**阻塞。如果界面提示出现循环依赖（任务 A 依赖 B、B 又依赖 A），说明这组任务永远做不完，需要手动解开一个依赖。
</details>

<details>
<summary><b>Q12　如何在后台快速记一条任务？</b></summary>

**A**：设置 → 桌面集成 → 打开「全局快捷键」，然后在**任何应用里**按 `Ctrl+Shift+A`，OrbitDeck 会自动唤起窗口并打开快速记录面板。
</details>

<details>
<summary><b>Q13　能否在多个项目间共享标签？</b></summary>

**A**：可以。在项目表单里输入新标签后，所有**已经打过标签**的项目和任务都会自动补上这个标签（已有标签的项目才会补，避免给所有项目批量打标）。
</details>

<details>
<summary><b>Q14　可以完全脱离数据目录运行吗？</b></summary>

**A**：可以，但会退化。`npm run dev` 只在浏览器里跑渲染层，此时 `window.api` 为 `undefined`：数据不落盘、桌面集成功能全部不可用。**开发时请始终用 `npm run electron:dev`。**
</details>

<details>
<summary><b>Q15　安装包大概多大？为什么？</b></summary>

**A**：约 **84 MB**。包含 Electron 33 运行时（约 80 MB）+ 应用代码 + 资源。因为项目**零原生依赖**（没有 better-sqlite3 之类需要编译的模块），不需要为不同机器编译原生二进制，所以**跨机器安装不会出问题**，体积换来的是启动速度与稳定性。
</details>

---

## 十四、代码现状备注

为避免后续维护时产生误解，这里记录几处**代码里真实存在但容易误读**的地方：

| # | 事实 | 说明 |
| :---: | :--- | :--- |
| 1 | `Dashboard.tsx` 中的 `BurndownChart` 与 `MetricCard` **定义了但未被渲染** | 真实的燃尽图在「数据洞察」页有独立实现。属于历史遗留 |
| 2 | `Dashboard` 的 `onTaskUpdate`、`Focus` 的 `onNewProject` **声明并传入但组件内未使用** | props 契约宽于实际使用 |
| 3 | `Projects` 的 `showFilters` / `draggingId` 两个 `useState` 未被使用 | **拖拽排序尚未实现**，目前用状态栏排序控件 |
| 4 | `Insights` 的「近 7 日完成」取的是 `vel.bars` 的**最后一周（即本周）** | 不是滚动 7 天 |
| 5 | `IsoCity` 的点击行为两处不同 | Dashboard 里跳转到项目列表页；Insights 里打开项目详情 |
| 6 | 自定义强调色只写 `accentCustom`，不写 `accent: 'custom'` | 与 Dashboard 的 `accentHex` 读取逻辑不联动 |
| 7 | `src/lib/graph.ts` 的 `schedulePressure` / `projectSpan` 目前**无调用方** | `IsoGantt` 用的是 `selectors.buildTimeline` + 自己的拥挤度逻辑 |
| 8 | `App.tsx` 的 `pendingNav` 被 set 但从未读取；`archiveProjects` 计算后未使用 | 未完成的功能接线 |

---

## 📄 结语

OrbitDeck 的一切设计都围绕一个想法：**让你在同时推进多个项目时，不需要靠记忆维持全局。**

- 数据在你自己的磁盘上，格式是纯 JSON，随时可以打开、可以备份、可以迁移；
- 每一次状态变更、进度调整、任务完成都自动留痕，三个月后还能查；
- 界面用空间（3D 城市、甘特、依赖星图）回答那些表格答不了的问题；
- 键盘能做完的事，不必去找鼠标。

**MIT License** · Made for developers who juggle too many projects
