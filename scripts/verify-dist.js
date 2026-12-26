/* ============================================================
   打包产物完整性校验（npm run dist 末尾自动执行）
   ------------------------------------------------------------
   背景：electron-builder 解压 Electron 发行包时，如果本地缓存
   %LOCALAPPDATA%\electron\Cache\electron-v*-win32-x64.zip 下载被截断/损坏，
   7za 会「部分解压成功」且不报任何错 —— 产物少了 icudtl.dat 等关键文件，
   应用一装即崩（Invalid file descriptor to ICU data received），
   而构建日志从头到尾全是绿的。这个脚本逐项点名核对，缺一个就退出码 1，
   把问题拦在发货之前。build.electronDist 指向本地 dist，正常不再触发下载。
   ============================================================ */
const fs = require('fs')
const path = require('path')

const ROOT = path.join(__dirname, '..')
const APP_DIR = path.join(ROOT, 'release', 'win-unpacked')
const RELEASE_DIR = path.join(ROOT, 'release')

// Electron 运行时缺一不可的根文件（对照 Electron 官方发行包）
const REQUIRED_FILES = [
  'OrbitDeck.exe',
  'icudtl.dat',
  'resources.pak',
  'chrome_100_percent.pak',
  'chrome_200_percent.pak',
  'snapshot_blob.bin',
  'v8_context_snapshot.bin',
  'ffmpeg.dll',
  'libEGL.dll',
  'libGLESv2.dll',
  'd3dcompiler_47.dll',
  'vk_swiftshader.dll',
  'vulkan-1.dll',
  path.join('resources', 'app.asar')
]
const REQUIRED_DIRS = ['locales']

let bad = 0
for (const f of REQUIRED_FILES) {
  const p = path.join(APP_DIR, f)
  if (!fs.existsSync(p) || !fs.statSync(p).isFile()) {
    console.error('✗ 缺少文件：' + path.relative(ROOT, p))
    bad++
  }
}
for (const d of REQUIRED_DIRS) {
  const p = path.join(APP_DIR, d)
  if (!fs.existsSync(p) || !fs.statSync(p).isDirectory()) {
    console.error('✗ 缺少目录：' + path.relative(ROOT, p))
    bad++
  }
}


// 应用图标 / 托盘图标必须随包进入 asar（缺了托盘会退化成内置兜底图形，与桌面图标不一致）
const ASAR_ICON_ASSETS = ['tray-16.png', 'tray-20.png', 'tray-24.png', 'tray-32.png', 'tray-dark-16.png', 'tray-dark-20.png', 'tray-dark-24.png', 'tray-dark-32.png', 'icon.ico']
{
  const asar = fs.readFileSync(path.join(APP_DIR, 'resources', 'app.asar'))
  for (const name of ASAR_ICON_ASSETS) {
    if (!asar.includes('"' + name + '"')) {
      console.error('✗ app.asar 缺少图标资源：' + name)
      bad++
    }
  }
}
if (bad > 0) {
  console.error('')
  console.error('打包产物不完整（缺失 ' + bad + ' 项）。最常见原因：Electron 下载缓存损坏，')
  console.error('删掉 %LOCALAPPDATA%\\electron\\Cache\\electron-v*-win32-x64.zip 后重跑 npm run dist。')
  process.exit(1)
}

const installers = fs
  .readdirSync(RELEASE_DIR)
  .filter((f) => /^OrbitDeck Setup .+\.exe$/.test(f))
  .map((f) => ({ f, t: fs.statSync(path.join(RELEASE_DIR, f)).mtimeMs }))
  .sort((a, b) => b.t - a.t)

if (installers.length === 0) {
  console.error('✗ 未找到安装程序（release/OrbitDeck Setup *.exe）')
  process.exit(1)
}

const size = fs.statSync(path.join(RELEASE_DIR, installers[0].f)).size
console.log('✓ 产物完整：' + REQUIRED_FILES.length + ' 个关键文件 + locales 目录 + 图标资源齐全')
console.log('✓ 安装程序：release/' + installers[0].f + '（' + (size / 1024 / 1024).toFixed(1) + ' MB）')
