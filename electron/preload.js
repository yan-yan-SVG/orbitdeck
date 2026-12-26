'use strict'

const { contextBridge, ipcRenderer, webUtils } = require('electron')

const listeners = new Map()

function on(channel, handler) {
  const wrapped = (_e, payload) => handler(payload)
  ipcRenderer.on(channel, wrapped)
  listeners.set(handler, { channel, wrapped })
  return () => {
    ipcRenderer.off(channel, wrapped)
    listeners.delete(handler)
  }
}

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
  app: {
    info: () => ipcRenderer.invoke('app:info'),
    quit: () => ipcRenderer.invoke('app:quit'),
    openPath: (p) => ipcRenderer.invoke('app:openPath', p),
    revealPath: (p) => ipcRenderer.invoke('app:revealPath', p),
    openExternal: (url) => ipcRenderer.invoke('app:openExternal', url),
    pickDirectory: () => ipcRenderer.invoke('app:pickDirectory'),
    notify: (payload) => ipcRenderer.invoke('notify', payload),
    takePending: () => ipcRenderer.invoke('app:takePending'),
    probe: (paths) => ipcRenderer.invoke('fs:probe', paths),
    setGlobalQuickAdd: (enabled) => ipcRenderer.invoke('app:setGlobalQuickAdd', enabled),
    setLaunchAtLogin: (enabled) => ipcRenderer.invoke('app:setLaunchAtLogin', enabled),
    setWindowMaterial: (on) => ipcRenderer.invoke('win:setMaterial', on)
  },
  /* 拖放文件夹：webUtils.getPathForFile 是 Electron 32+ 取真实路径的唯一方式（File.path 已移除） */
  files: {
    pathFor: (file) => webUtils.getPathForFile(file)
  },
  /* 番茄钟：结束提醒由主进程定时，窗口最小化也能准点弹系统通知 */
  pomodoro: {
    schedule: (payload) => ipcRenderer.invoke('pomodoro:schedule', payload),
    cancel: () => ipcRenderer.invoke('pomodoro:cancel')
  },
  file: {
    saveText: (payload) => ipcRenderer.invoke('file:saveText', payload),
    openText: () => ipcRenderer.invoke('file:openText')
  },
  win: {
    minimize: () => ipcRenderer.invoke('win:minimize'),
    maximize: () => ipcRenderer.invoke('win:maximize'),
    close: () => ipcRenderer.invoke('win:close'),
    hide: () => ipcRenderer.send('win:hide'),
    isMaximized: () => ipcRenderer.invoke('win:isMaximized'),
    action: (a) => ipcRenderer.send('win:state', a),
    progress: (value, mode) => ipcRenderer.invoke('win:progress', { value, mode }),
    badge: (dataUrl, desc) => ipcRenderer.invoke('win:badge', { dataUrl, desc })
  },
  events: {
    onMenuAction: (cb) => on('menu:action', cb),
    onNav: (cb) => on('nav', cb),
    onFilterStatus: (cb) => on('filter:status', cb),
    onToast: (cb) => on('toast', cb),
    onDataReload: (cb) => on('data:reload', cb),
    onPowerPause: (cb) => on('power:pause', cb)
  },
  platform: process.platform
})
