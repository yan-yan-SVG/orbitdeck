'use strict'

const {
  app,
  ipcMain,
  shell,
  dialog,
  BrowserWindow,
  Menu,
  Tray,
  nativeImage,
  nativeTheme,
  Notification,
  globalShortcut,
  powerMonitor
} = require('electron')
const path = require('path')
const fs = require('fs')
const { Store } = require('./store')
const { migrateLegacyUserData } = require('./migrate-user-data')
const { prepareDataDir } = require('./data-location')

const isDev = !!process.env.DEV_SERVER
const DEV_SERVER_URL = process.env.DEV_SERVER || 'http://localhost:5273'

app.setName('OrbitDeck')

let mainWindow = null
let tray = null
let store = null
let dataLocation = null
let isQuitting = false
let startHidden = process.argv.includes('--hidden') // 开机自启时静默启动到托盘
let pendingAction = null // 跳转列表 / 深链带来的动作，等渲染进程就绪后取走
let quickAddShortcutOn = false
let pomodoroTimer = null

/* ---------------------------------------------------------------- 窗口 */

function attachTextContextMenu(win) {
  win.webContents.on('context-menu', (_event, params) => {
    const template = []
    if (params.isEditable) {
      template.push(
        { label: '撤销', role: 'undo', enabled: params.editFlags.canUndo },
        { label: '重做', role: 'redo', enabled: params.editFlags.canRedo },
        { type: 'separator' },
        { label: '剪切', role: 'cut', enabled: params.editFlags.canCut },
        { label: '复制', role: 'copy', enabled: params.editFlags.canCopy },
        { label: '粘贴', role: 'paste', enabled: params.editFlags.canPaste },
        { type: 'separator' },
        { label: '全选', role: 'selectAll' }
      )
    } else if (params.selectionText.trim()) {
      template.push(
        { label: '复制', role: 'copy', enabled: params.editFlags.canCopy },
        { label: '全选', role: 'selectAll' }
      )
    }
    if (template.length) Menu.buildFromTemplate(template).popup({ window: win })
  })
}

function createWindow() {
  const saved = readWindowState()

  mainWindow = new BrowserWindow({
    width: saved.width || 1440,
    height: saved.height || 900,
    x: saved.x,
    y: saved.y,
    minWidth: 1080,
    minHeight: 680,
    show: false,
    frame: false,
    backgroundColor: '#0b0d12',
    title: 'OrbitDeck',
    icon: path.join(__dirname, '..', 'build', 'icon.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      // preload 只用 contextBridge / ipcRenderer / webUtils，可以开沙箱
      sandbox: true,
      spellcheck: false,
      // 窗口隐藏时不做计时器节流：番茄钟后台计时要继续跑（或至少能按时补算），
      // 否则最小化期间计时停摆、到点不提醒。Canvas 有 settled 帧兜底，不受影响。
      backgroundThrottling: false
    }
  })

  mainWindow.once('ready-to-show', () => {
    if (!startHidden) {
      mainWindow.show()
      if (saved.maximized) mainWindow.maximize()
    }
  })

  if (isDev) {
    mainWindow.loadURL(DEV_SERVER_URL)
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
  }

  attachTextContextMenu(mainWindow)

  // 外部链接交给系统浏览器
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url)
    return { action: 'deny' }
  })

  mainWindow.webContents.on('will-navigate', (event, url) => {
    const allowed = isDev && url.startsWith(DEV_SERVER_URL)
    if (!allowed && !url.startsWith('file://')) event.preventDefault()
  })

  const persist = debounce(() => {
    if (!mainWindow || mainWindow.isDestroyed()) return
    const bounds = mainWindow.getNormalBounds()
    writeWindowState({ ...bounds, maximized: mainWindow.isMaximized() })
  }, 400)

  mainWindow.on('resize', persist)
  mainWindow.on('move', persist)
  mainWindow.on('maximize', persist)
  mainWindow.on('unmaximize', persist)

  mainWindow.on('close', (event) => {
    if (!isQuitting && tray) {
      event.preventDefault()
      mainWindow.hide()
    }
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

function readWindowState() {
  try {
    const file = path.join(app.getPath('userData'), 'window-state.json')
    if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch (_) {
    /* ignore */
  }
  return {}
}

function writeWindowState(state) {
  try {
    const file = path.join(app.getPath('userData'), 'window-state.json')
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, JSON.stringify(state), 'utf8')
  } catch (_) {
    /* ignore */
  }
}

function debounce(fn, ms) {
  let t = null
  return (...args) => {
    clearTimeout(t)
    t = setTimeout(() => fn(...args), ms)
  }
}

/* ---------------------------------------------------------------- 托盘 */

function trayIcon() {
  const size = 16
  const buf = Buffer.alloc(size * size * 4)
  // 简单绘制：圆角方块 + 中间高亮条，作为无图标资源时的兜底托盘图标
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4
      const inCorner =
        (x < 3 && y < 3) || (x > size - 4 && y < 3) ||
        (x < 3 && y > size - 4) || (x > size - 4 && y > size - 4)
      const bar = y >= 6 && y <= 9 && x >= 3 && x <= size - 4
      buf[i] = bar ? 235 : 99
      buf[i + 1] = bar ? 235 : 102
      buf[i + 2] = bar ? 255 : 241
      buf[i + 3] = inCorner ? 0 : 255
    }
  }
  return nativeImage.createFromBuffer(buf, { width: size, height: size })
}

/** 托盘图标资源目录（优先 asar 内 build/，再兜底 asar 外 resources/build） */
function trayAssetDirs() {
  return [path.join(__dirname, '..', 'build'), path.join(process.resourcesPath || '', 'build')]
}

/**
 * 托盘图标：随系统明暗主题选白色/黑色剪影，并挂上 1.25x/1.5x/2x 多分辨率表示，
 * 高分屏下依旧清晰，且与桌面快捷方式的应用图标保持同一视觉体系。
 */
function buildTrayImage() {
  const base = nativeTheme.shouldUseDarkColors ? 'tray' : 'tray-dark'
  for (const dir of trayAssetDirs()) {
    const first = path.join(dir, base + '-16.png')
    if (!fs.existsSync(first)) continue
    const img = nativeImage.createFromPath(first)
    if (img.isEmpty()) continue
    const extra = [
      [1.25, '20'],
      [1.5, '24'],
      [2, '32']
    ]
    for (const [scaleFactor, size] of extra) {
      const file = path.join(dir, base + '-' + size + '.png')
      if (!fs.existsSync(file)) continue
      try {
        img.addRepresentation({ scaleFactor, buffer: fs.readFileSync(file) })
      } catch (_) {
        /* ignore */
      }
    }
    return img
  }
  return null
}

function createTray() {
  try {
    tray = new Tray(buildTrayImage() || trayIcon())
    // 系统深浅色切换时，同步换用对应剪影
    nativeTheme.on('updated', () => {
      try {
        const next = buildTrayImage()
        if (next && tray) tray.setImage(next)
      } catch (_) {
        /* ignore */
      }
    })
    tray.setToolTip('OrbitDeck · 开发者项目指挥中心')
    tray.setContextMenu(
      Menu.buildFromTemplate([
        { label: '打开 OrbitDeck', click: () => showMainWindow() },
        { label: '从磁盘重新载入数据', click: () => { showMainWindow(); reloadStoreFromDisk() } },
        { type: 'separator' },
        { label: '新建项目', click: () => sendToRenderer('menu:action', 'new-project') },
        { label: '快速记录', click: () => { showMainWindow(); sendToRenderer('menu:action', 'quick-add') } },
        { label: '今日聚焦', click: () => sendToRenderer('menu:action', 'focus') },
        { type: 'separator' },
        {
          label: '立即备份数据',
          click: () => {
            const f = store.backup()
            if (f) sendToRenderer('toast', { type: 'success', text: `已备份到 ${path.basename(f)}` })
          }
        },
        { type: 'separator' },
        {
          label: '退出',
          click: () => {
            isQuitting = true
            app.quit()
          }
        }
      ])
    )
    tray.on('click', () => showMainWindow())
  } catch (err) {
    console.error('[tray]', err.message)
  }
}

function showMainWindow() {
  if (!mainWindow) {
    createWindow()
    return
  }
  if (mainWindow.isMinimized()) mainWindow.restore()
  mainWindow.show()
  mainWindow.focus()
}

function sendToRenderer(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, payload)
  }
}

/**
 * 从磁盘重新载入，并让渲染层重新 hydrate。
 * 用户把窗口关到托盘后再次双击桌面图标时，旧实现只会显示旧窗口；
 * 如果旧窗口曾停在空状态，就会一直看起来“数据没了”。
 */
function reloadStoreFromDisk() {
  if (!store) return false
  try {
    store.load()
  } catch (err) {
    console.error('[store] reload failed:', err.message)
    return false
  }
  if (store.loadError) {
    sendToRenderer('toast', { type: 'error', text: `重新载入失败：${store.loadError}` })
    return false
  }
  const notify = () => sendToRenderer('data:reload')
  if (mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents.isLoading()) {
    mainWindow.webContents.once('did-finish-load', notify)
  } else {
    notify()
  }
  return true
}

/* ---------------------------------------------------------------- 桌面集成 */

/** 解析启动参数：orbitdeck:// 深链与 --task= 跳转列表任务 */
function parseActionArgv(argv) {
  if (!Array.isArray(argv)) return
  const deep = argv.find((a) => typeof a === 'string' && a.startsWith('orbitdeck://'))
  if (deep) {
    try {
      const u = new URL(deep)
      pendingAction = { type: 'quick-add', title: u.searchParams.get('title') || '' }
    } catch (_) {
      pendingAction = { type: 'quick-add' }
    }
    return
  }
  const task = argv.find((a) => typeof a === 'string' && a.startsWith('--task='))
  if (task) pendingAction = { type: task.slice('--task='.length) }
}

/** Jump List：任务栏图标右键的快捷任务 */
function buildUserTasks() {
  try {
    const icon = app.isPackaged ? process.execPath : path.join(__dirname, '..', 'build', 'icon.ico')
    const mk = (title, description, task) => ({
      program: process.execPath,
      args: '--task=' + task,
      iconPath: icon,
      iconIndex: 0,
      title,
      description
    })
    app.setUserTasks([
      mk('新建项目', '创建一个新项目', 'new-project'),
      mk('今日聚焦', '查看今天要做的事', 'focus'),
      mk('快速记录', '记下一条任务（全局快捷键 Ctrl+Shift+A）', 'quick-add')
    ])
  } catch (_) {
    /* 跳转列表是锦上添花，失败不影响主流程 */
  }
}

/** 注册 orbitdeck:// 协议：浏览器 / 终端一行命令把灵感丢进来 */
function registerAsDefaultProtocol() {
  try {
    if (process.defaultApp) {
      if (process.argv.length >= 2) {
        app.setAsDefaultProtocolClient('orbitdeck', process.execPath, [path.resolve(process.argv[1])])
      }
    } else {
      app.setAsDefaultProtocolClient('orbitdeck')
    }
  } catch (_) {
    /* ignore */
  }
}

/** 全局快速记录快捷键：注册 / 注销，返回是否成功 */
function applyGlobalQuickAdd(enabled) {
  try {
    if (enabled) {
      if (quickAddShortcutOn) return true
      const ok = globalShortcut.register('CommandOrControl+Shift+A', () => {
        showMainWindow()
        sendToRenderer('menu:action', 'quick-add')
      })
      quickAddShortcutOn = ok
      return ok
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

/**
 * 云母（Mica）只存在于 Windows 11（build 22000+）。
 * 为什么必须自己判版本：Win10 上 setBackgroundMaterial("mica") 是静默 no-op，
 * 但 setBackgroundColor("#00000000") 会真实生效 —— 窗口变纯黑，比不开还糟。
 * 所以在动手之前就拒绝，让渲染层拿到 false 走回退。
 */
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

/** Windows 11 云母材质：开关与 backgroundColor 必须一起切，否则纯色底会盖住材质 */
function applyWindowMaterial(on) {
  if (!mainWindow || mainWindow.isDestroyed() || process.platform !== 'win32') return false
  try {
    if (on && !isMicaSupported()) {
      // 不支持：把可能已生效的透明底收回，避免出现黑窗口
      mainWindow.setBackgroundMaterial('none')
      mainWindow.setBackgroundColor('#0b0d12')
      return false
    }
    if (on) {
      mainWindow.setBackgroundColor('#00000000')
      mainWindow.setBackgroundMaterial('mica')
    } else {
      mainWindow.setBackgroundMaterial('none')
      mainWindow.setBackgroundColor('#0b0d12')
    }
    return true
  } catch (_) {
    return false
  }
}

/* ---------------------------------------------------------------- IPC */

function registerIpc() {
  const requireLoaded = () => {
    if (store.loadError) throw new Error(store.loadError)
  }

  ipcMain.handle('db:get', () => {
    requireLoaded()
    return store.state
  })

  ipcMain.handle('db:reload', () => {
    store.load()
    requireLoaded()
    return store.state
  })

  ipcMain.handle('db:health', () => store.health())

  ipcMain.handle('db:restore', () => {
    const restored = store.restoreBestSnapshot()
    if (!restored) throw new Error('没有可恢复的数据快照')
    return restored
  })

  ipcMain.handle('db:save', (_e, patch) => {
    requireLoaded()
    store.save(patch)
    return true
  })

  ipcMain.handle('db:replace', (_e, state) => {
    requireLoaded()
    return store.replaceAll(state)
  })

  ipcMain.handle('db:backup', () => {
    requireLoaded()
    return store.backup()
  })

  ipcMain.handle('app:info', () => ({
    version: app.getVersion(),
    electron: process.versions.electron,
    node: process.versions.node,
    chrome: process.versions.chrome,
    platform: process.platform,
    osVersion: process.getSystemVersion(),
    // 设置页据此提前禁用「云母」选项：Win10 / 非 Windows 为 false
    micaSupported: isMicaSupported(),
    dataPath: store.file,
    dataDir: dataLocation ? dataLocation.dataDir : path.dirname(store.file),
    diagnosticsPath: dataLocation ? dataLocation.diagnosticsPath : null,
    dataMigration: dataLocation
      ? {
          action: dataLocation.action,
          migratedFrom: dataLocation.migratedFrom,
          recoverySource: dataLocation.recoverySource,
          error: dataLocation.error || null
        }
      : null,
    userData: app.getPath('userData')
  }))

  ipcMain.handle('app:openPath', (_e, target) => {
    if (!target) return false
    fs.mkdirSync(target, { recursive: true })
    shell.openPath(target)
    return true
  })

  ipcMain.handle('app:quit', () => {
    isQuitting = true
    app.quit()
    return true
  })

  ipcMain.handle('app:revealPath', (_e, target) => {
    if (!target) return false
    shell.showItemInFolder(target)
    return true
  })

  ipcMain.handle('app:openExternal', (_e, url) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url)
    return true
  })

  ipcMain.handle('app:pickDirectory', async () => {
    const res = await dialog.showOpenDialog(mainWindow, {
      properties: ['openDirectory', 'createDirectory'],
      title: '选择项目目录'
    })
    if (res.canceled || !res.filePaths.length) return null
    return res.filePaths[0]
  })

  // 导出：写入用户选择的位置
  ipcMain.handle('file:saveText', async (_e, { defaultName, content, filters }) => {
    const res = await dialog.showSaveDialog(mainWindow, {
      title: '导出',
      defaultPath: path.join(app.getPath('documents'), defaultName || 'orbitdeck-export.txt'),
      filters: filters || [{ name: '文本', extensions: ['txt', 'md', 'csv', 'json'] }]
    })
    if (res.canceled || !res.filePath) return null
    fs.writeFileSync(res.filePath, content, 'utf8')
    return res.filePath
  })

  // 导入：读取用户选择的文件
  ipcMain.handle('file:openText', async () => {
    const res = await dialog.showOpenDialog(mainWindow, {
      title: '导入',
      properties: ['openFile'],
      filters: [
        { name: 'OrbitDeck 备份', extensions: ['json'] },
        { name: '全部文件', extensions: ['*'] }
      ]
    })
    if (res.canceled || !res.filePaths.length) return null
    const file = res.filePaths[0]
    const content = fs.readFileSync(file, 'utf8')
    return { path: file, name: path.basename(file), content }
  })

  ipcMain.handle('notify', (_e, { title, body }) => {
    if (!Notification.isSupported()) return false
    new Notification({ title: title || 'OrbitDeck', body: body || '' }).show()
    return true
  })

  /* ---- 番茄钟：主进程准点定时（渲染进程被节流 / 窗口最小化也能准时提醒） ---- */

  ipcMain.handle('pomodoro:schedule', (_e, payload) => {
    try {
      if (pomodoroTimer) {
        clearTimeout(pomodoroTimer)
        pomodoroTimer = null
      }
      const at = Number(payload && payload.at) || 0
      const delay = at - Date.now()
      // 已经过去超过 1 秒说明状态陈旧（渲染层的 tick 会自行收敛），过远（>12h）视为异常
      if (delay < -1000 || delay > 12 * 3600 * 1000) return false
      const title = (payload && payload.title) || 'OrbitDeck 番茄钟'
      const body = (payload && payload.body) || ''
      pomodoroTimer = setTimeout(() => {
        pomodoroTimer = null
        try {
          if (Notification.isSupported()) new Notification({ title, body }).show()
        } catch (_) {
          /* ignore */
        }
      }, Math.max(0, delay))
      return true
    } catch (_) {
      return false
    }
  })

  ipcMain.handle('pomodoro:cancel', () => {
    if (pomodoroTimer) {
      clearTimeout(pomodoroTimer)
      pomodoroTimer = null
    }
    return true
  })

  /* ---- 桌面集成 ---- */

  ipcMain.handle('app:takePending', () => {
    const a = pendingAction
    pendingAction = null
    return a
  })

  ipcMain.handle('app:setGlobalQuickAdd', (_e, enabled) => applyGlobalQuickAdd(!!enabled))

  ipcMain.handle('app:setLaunchAtLogin', (_e, enabled) => {
    try {
      app.setLoginItemSettings({ openAtLogin: !!enabled, args: ['--hidden'] })
      return true
    } catch (_) {
      return false
    }
  })

  ipcMain.handle('fs:probe', (_e, paths) =>
    (Array.isArray(paths) ? paths : []).map((p) => {
      try {
        const st = fs.statSync(p)
        return { path: p, name: path.basename(p), isDir: st.isDirectory() }
      } catch (_) {
        return { path: p, name: path.basename(p), isDir: false }
      }
    })
  )

  ipcMain.handle('win:progress', (_e, payload) => {
    if (!mainWindow || mainWindow.isDestroyed()) return false
    const value = payload && typeof payload.value === 'number' ? payload.value : -1
    if (value < 0 || value === null) {
      mainWindow.setProgressBar(-1)
      return true
    }
    mainWindow.setProgressBar(Math.max(0, Math.min(1, value)), {
      mode: (payload && payload.mode) || 'normal'
    })
    return true
  })

  ipcMain.handle('win:badge', (_e, payload) => {
    if (!mainWindow || mainWindow.isDestroyed()) return false
    if (!payload || !payload.dataUrl) {
      mainWindow.setOverlayIcon(null, '')
      return true
    }
    try {
      const img = nativeImage.createFromDataURL(payload.dataUrl)
      mainWindow.setOverlayIcon(img, payload.desc || '')
    } catch (_) {
      /* ignore */
    }
    return true
  })

  ipcMain.handle('win:setMaterial', (_e, on) => applyWindowMaterial(!!on))

  ipcMain.handle('win:minimize', () => mainWindow && mainWindow.minimize())
  ipcMain.handle('win:maximize', () => {
    if (!mainWindow) return false
    if (mainWindow.isMaximized()) mainWindow.unmaximize()
    else mainWindow.maximize()
    return mainWindow.isMaximized()
  })
  ipcMain.handle('win:close', () => mainWindow && mainWindow.close())
  ipcMain.on('win:hide', () => mainWindow && mainWindow.hide())

  ipcMain.handle('win:isMaximized', () => (mainWindow ? mainWindow.isMaximized() : false))

  ipcMain.on('win:state', (_e, action) => {
    if (!mainWindow) return
    if (action === 'minimize') mainWindow.minimize()
    else if (action === 'maximize') mainWindow.isMaximized() ? mainWindow.unmaximize() : mainWindow.maximize()
    else if (action === 'close') mainWindow.close()
  })
}

/* ---------------------------------------------------------------- 菜单 */

function buildMenu() {
  const template = [
    {
      label: '文件',
      submenu: [
        {
          label: '新建项目',
          accelerator: 'CmdOrCtrl+N',
          click: () => sendToRenderer('menu:action', 'new-project')
        },
        {
          label: '新建任务',
          accelerator: 'CmdOrCtrl+Shift+N',
          click: () => sendToRenderer('menu:action', 'new-task')
        },
        { type: 'separator' },
        {
          label: '导入数据…',
          click: () => sendToRenderer('menu:action', 'import')
        },
        {
          label: '导出数据…',
          click: () => sendToRenderer('menu:action', 'export')
        },
        {
          label: '立即备份',
          accelerator: 'CmdOrCtrl+B',
          click: () => {
            const f = store.backup()
            sendToRenderer('toast', {
              type: f ? 'success' : 'error',
              text: f ? `已备份到 backups/${path.basename(f)}` : '备份失败'
            })
          }
        },
        {
          label: '从磁盘重新载入数据',
          click: () => reloadStoreFromDisk()
        },
        { type: 'separator' },
        {
          label: '在文件夹中显示数据',
          click: () => shell.openPath(path.dirname(store.file))
        },
        { type: 'separator' },
        { role: 'quit', label: '退出' }
      ]
    },
    {
      label: '编辑',
      submenu: [
        { role: 'undo', label: '撤销' },
        { role: 'redo', label: '重做' },
        { type: 'separator' },
        { role: 'cut', label: '剪切' },
        { role: 'copy', label: '复制' },
        { role: 'paste', label: '粘贴' },
        { role: 'selectAll', label: '全选' }
      ]
    },
    {
      label: '视图',
      submenu: [
        {
          label: '总览',
          accelerator: 'CmdOrCtrl+1',
          click: () => sendToRenderer('nav', 'dashboard')
        },
        {
          label: '全部项目',
          accelerator: 'CmdOrCtrl+2',
          click: () => sendToRenderer('nav', 'projects')
        },
        {
          label: '今日聚焦',
          accelerator: 'CmdOrCtrl+3',
          click: () => sendToRenderer('nav', 'focus')
        },
        {
          label: '时间线',
          accelerator: 'CmdOrCtrl+4',
          click: () => sendToRenderer('nav', 'timeline')
        },
        { type: 'separator' },
        {
          label: '命令面板',
          accelerator: 'CmdOrCtrl+K',
          click: () => sendToRenderer('menu:action', 'command-palette')
        },
        { type: 'separator' },
        { role: 'reload', label: '重新加载' },
        { role: 'toggleDevTools', label: '开发者工具' },
        { type: 'separator' },
        { role: 'resetZoom', label: '实际大小' },
        { role: 'zoomIn', label: '放大' },
        { role: 'zoomOut', label: '缩小' },
        { role: 'togglefullscreen', label: '全屏' }
      ]
    },
    {
      label: '项目',
      submenu: [
        { label: '全部', click: () => sendToRenderer('filter:status', 'all') },
        { label: '规划中', click: () => sendToRenderer('filter:status', 'planning') },
        { label: '进行中', click: () => sendToRenderer('filter:status', 'active') },
        { label: '已阻塞', click: () => sendToRenderer('filter:status', 'blocked') },
        { label: '已完成', click: () => sendToRenderer('filter:status', 'done') },
        { type: 'separator' },
        { label: '切换主题', click: () => sendToRenderer('menu:action', 'toggle-theme') }
      ]
    },
    {
      label: '帮助',
      submenu: [
        {
          label: '快捷键一览',
          click: () => sendToRenderer('menu:action', 'shortcuts')
        },
        {
          label: '关于 OrbitDeck',
          click: () => sendToRenderer('menu:action', 'about')
        }
      ]
    }
  ]
  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

/* ---------------------------------------------------------------- 生命周期 */

parseActionArgv(process.argv)

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', (_e, argv) => {
    parseActionArgv(argv)
    showMainWindow()
    reloadStoreFromDisk()
  })

  app.whenReady().then(() => {
    const userDataDir = app.getPath('userData')
    migrateLegacyUserData({
      appDataDir: app.getPath('appData'),
      newUserDataDir: userDataDir
    })

    // 主数据固定放在安装盘根目录（D:\OrbitDeckData），不再依赖会被 Windows
    // 或应用容器隔离的 %APPDATA%；首次启动会自动迁入最新的非空数据。
    try {
      dataLocation = prepareDataDir({
        userDataDir,
        exePath: process.execPath,
        documentsDir: app.getPath('documents'),
        version: app.getVersion(),
        argv: process.argv
      })
    } catch (err) {
      console.error('[data-location] fixed data directory unavailable:', err)
      dataLocation = {
        dataDir: userDataDir,
        file: path.join(userDataDir, 'orbitdeck-data.json'),
        action: 'legacy-fallback',
        migratedFrom: null,
        recoverySource: null,
        diagnosticsPath: null,
        error: err && err.message ? err.message : String(err)
      }
    }
    store = new Store(dataLocation.file)

    // 主进程兜底备份：每 6 小时一次 + 启动时（距上次超过 4 小时）
    const last = store.state.settings.lastBackupAt
    if (!store.loadError && store.state.settings.autoBackup) {
      const hours = last ? (Date.now() - new Date(last).getTime()) / 3600000 : 99
      if (hours > 4) store.backup()
    }
    setInterval(() => {
      if (store && !store.loadError && store.state.settings.autoBackup) store.backup()
    }, 6 * 3600 * 1000)

    registerIpc()
    buildMenu()

    // Windows 桌面集成：通知身份、跳转列表、协议注册
    if (process.platform === 'win32') {
      app.setAppUserModelId('com.orbitdeck.desktop')
      buildUserTasks()
      registerAsDefaultProtocol()
    }

    createWindow()
    createTray()

    // 恢复桌面集成设置
    try {
      applyGlobalQuickAdd(!!store.state.settings.globalQuickAdd)
      if (store.state.settings.windowMaterial === 'mica') applyWindowMaterial(true)
    } catch (_) {
      /* ignore */
    }

    // 锁屏 / 休眠 → 通知渲染层暂停番茄钟
    try {
      powerMonitor.on('lock-screen', () => sendToRenderer('power:pause'))
      powerMonitor.on('suspend', () => sendToRenderer('power:pause'))
    } catch (_) {
      /* ignore */
    }

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
      else showMainWindow()
    })
  })

  app.on('window-all-closed', () => {
    // 托盘常驻，不退出
  })

  app.on('before-quit', () => {
    isQuitting = true
    try {
      globalShortcut.unregisterAll()
    } catch (_) {
      /* ignore */
    }
    if (store) store.flush()
  })
}

process.on('uncaughtException', (err) => {
  console.error('[uncaught]', err)
})
