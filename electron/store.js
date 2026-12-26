'use strict'

const fs = require('fs')
const path = require('path')

// v2: Task 新增 dependsOn（依赖关系），normalizeTask 会给旧数据补空数组
const SCHEMA_VERSION = 2

const PROJECT_STATUSES = new Set(['planning', 'active', 'paused', 'blocked', 'done', 'archived'])
const TASK_STATUSES = new Set(['todo', 'doing', 'review', 'done'])
const PRIORITIES = new Set(['low', 'medium', 'high', 'urgent'])
const LOG_KINDS = new Set([
  'created', 'status', 'progress', 'note', 'task', 'milestone', 'link', 'archived', 'imported'
])

function sleepSync(ms) {
  try {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
  } catch (_) {
    /* ignore */
  }
}

function readJsonWithRetry(file, attempts = 3) {
  let lastError = null
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      const raw = fs.readFileSync(file, 'utf8')
      if (!raw.trim()) throw new Error('empty data file')
      return { ok: true, state: JSON.parse(raw) }
    } catch (err) {
      lastError = err
      if (err && err.code === 'ENOENT') break
      if (attempt < attempts - 1) sleepSync(40 * (attempt + 1))
    }
  }
  return { ok: false, error: lastError || new Error('unknown data read error') }
}

function genId(prefix) {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
}

function isNonEmptyCounts(snapshot) {
  return !!snapshot && (snapshot.projects > 0 || snapshot.tasks > 0 || snapshot.logs > 0)
}

/** 只读检查一份快照，不迁移、不写回；用于恢复提示和健康检查。 */
function snapshotSummary(file) {
  const read = readJsonWithRetry(file, 2)
  if (!read.ok || !read.state || typeof read.state !== 'object') return null
  const state = read.state
  let mtime = null
  try {
    mtime = fs.statSync(file).mtime.toISOString()
  } catch (_) {
    /* ignore */
  }
  return {
    file,
    projects: Array.isArray(state.projects) ? state.projects.length : 0,
    tasks: Array.isArray(state.tasks) ? state.tasks.length : 0,
    logs: Array.isArray(state.logs) ? state.logs.length : 0,
    updatedAt: typeof state.updatedAt === 'string' ? state.updatedAt : null,
    mtime
  }
}

/**
 * 补全任意来源（含手工编辑、旧版本、导入）的项目字段。
 * 渲染层强依赖这些字段存在且类型正确，缺一个就会崩。
 */
function normalizeProject(p, index = 0) {
  const src = p && typeof p === 'object' ? p : {}
  const now = new Date().toISOString()
  return {
    id: typeof src.id === 'string' && src.id ? src.id : genId('prj'),
    name: String(src.name || '未命名项目'),
    summary: String(src.summary || ''),
    description: String(src.description || ''),
    status: PROJECT_STATUSES.has(src.status) ? src.status : 'planning',
    priority: PRIORITIES.has(src.priority) ? src.priority : 'medium',
    color: /^#[0-9a-fA-F]{6}$/.test(src.color) ? src.color : '#6366f1',
    progress: Number.isFinite(src.progress) ? Math.min(100, Math.max(0, Math.round(src.progress))) : 0,
    tags: Array.isArray(src.tags) ? src.tags.filter((t) => typeof t === 'string') : [],
    stack: Array.isArray(src.stack) ? src.stack.filter((s) => typeof s === 'string') : [],
    links: Array.isArray(src.links)
      ? src.links
          .filter((l) => l && typeof l === 'object')
          .map((l) => ({ id: l.id || genId('lnk'), label: String(l.label || '链接'), url: String(l.url || '') }))
      : [],
    path: String(src.path || ''),
    repoUrl: String(src.repoUrl || ''),
    demoUrl: String(src.demoUrl || ''),
    startDate: typeof src.startDate === 'string' ? src.startDate : null,
    dueDate: typeof src.dueDate === 'string' ? src.dueDate : null,
    completedAt: typeof src.completedAt === 'string' ? src.completedAt : null,
    starred: !!src.starred,
    pinned: !!src.pinned,
    archived: !!src.archived,
    order: Number.isFinite(src.order) ? src.order : index,
    estimateHours: Number.isFinite(src.estimateHours) ? src.estimateHours : 0,
    loggedHours: Number.isFinite(src.loggedHours) ? src.loggedHours : 0,
    createdAt: typeof src.createdAt === 'string' ? src.createdAt : now,
    updatedAt: typeof src.updatedAt === 'string' ? src.updatedAt : now
  }
}

function normalizeTask(t) {
  const src = t && typeof t === 'object' ? t : {}
  const now = new Date().toISOString()
  return {
    id: typeof src.id === 'string' && src.id ? src.id : genId('tsk'),
    projectId: typeof src.projectId === 'string' ? src.projectId : '',
    title: String(src.title || '新任务'),
    description: String(src.description || ''),
    status: TASK_STATUSES.has(src.status) ? src.status : 'todo',
    priority: PRIORITIES.has(src.priority) ? src.priority : 'medium',
    tags: Array.isArray(src.tags) ? src.tags.filter((x) => typeof x === 'string') : [],
    dueDate: typeof src.dueDate === 'string' ? src.dueDate : null,
    estimateHours: Number.isFinite(src.estimateHours) ? src.estimateHours : 0,
    loggedHours: Number.isFinite(src.loggedHours) ? src.loggedHours : 0,
    order: Number.isFinite(src.order) ? src.order : 0,
    subtasks: Array.isArray(src.subtasks)
      ? src.subtasks
          .filter((s) => s && typeof s === 'object')
          .map((s) => ({ id: s.id || genId('sub'), title: String(s.title || ''), done: !!s.done }))
      : [],
    // 依赖：本任务开始前必须先完成的其他任务 id。
    // 规范化时去重 + 去自引用（自己依赖自己是环，会让星图渲染死循环）
    dependsOn: Array.isArray(src.dependsOn)
      ? [...new Set(src.dependsOn.filter((x) => typeof x === 'string' && x && x !== src.id))]
      : [],
    createdAt: typeof src.createdAt === 'string' ? src.createdAt : now,
    updatedAt: typeof src.updatedAt === 'string' ? src.updatedAt : now,
    completedAt: typeof src.completedAt === 'string' ? src.completedAt : null
  }
}

function defaultState() {
  const now = new Date().toISOString()
  return {
    schemaVersion: SCHEMA_VERSION,
    settings: {
      theme: 'dark',
      accent: 'indigo',
      accentCustom: '#6366f1',
      view: 'grid',
      density: 'comfortable',
      firstDayOfWeek: 1,
      pomodoro: { work: 25, shortBreak: 5, longBreak: 15, rounds: 4 },
      autoBackup: true,
      lastBackupAt: null,
      notifications: true
    },
    projects: [],
    tasks: [],
    logs: [],
    tags: [],
    pomodoroState: null,
    createdAt: now,
    updatedAt: now
  }
}

class Store {
  constructor(filePath) {
    this.file = filePath
    this.tmp = filePath + '.tmp'
    this.backupDir = path.join(path.dirname(filePath), 'backups')
    this.recoveryFile = path.join(path.dirname(filePath), 'orbitdeck-recovery.json')
    this.recoveryTmp = this.recoveryFile + '.tmp'
    this.lastRecoveryWrite = 0
    this.loadError = null
    this.state = defaultState()
    this.writeQueue = Promise.resolve()
    this.load()
  }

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
      return this.state
    }

    // 4. 真正的新安装才初始化空数据。
    this.state = defaultState()
    this.flush()
    return this.state
  }

  dirname() {
    return path.dirname(this.file)
  }

  archiveBroken() {
    try {
      const rawBroken = fs.readFileSync(this.file, 'utf8')
      if (!rawBroken) return
      const stamp = new Date().toISOString().replace(/[:.]/g, '-')
      fs.writeFileSync(path.join(this.dirname(), `corrupt-${stamp}.json`), rawBroken, 'utf8')
    } catch (_) {
      /* ignore */
    }
  }

  restoreFromRecovery() {
    if (!fs.existsSync(this.recoveryFile)) return false
    const read = readJsonWithRetry(this.recoveryFile)
    if (!read.ok) return false
    try {
      const next = this.migrate(read.state)
      if (next.projects.length === 0 && next.tasks.length === 0 && next.logs.length === 0) {
        return false
      }
      this.state = next
      return true
    } catch (_) {
      return false
    }
  }

  restoreFromBackup({ allowEmpty = true } = {}) {
    let firstValid = null
    try {
      if (!fs.existsSync(this.backupDir)) return false
      const files = fs
        .readdirSync(this.backupDir)
        .filter((f) => f.endsWith('.json'))
        .sort()
        .reverse()
      for (const f of files) {
        try {
          const raw = fs.readFileSync(path.join(this.backupDir, f), 'utf8')
          const next = this.migrate(JSON.parse(raw))
          if (!firstValid) firstValid = next
          if (next.projects.length > 0 || next.tasks.length > 0 || next.logs.length > 0) {
            this.state = next
            return true
          }
        } catch (_) {
          continue
        }
      }
      if (allowEmpty && firstValid) {
        this.state = firstValid
        return true
      }
    } catch (_) {
      /* ignore */
    }
    return false
  }

  migrate(data) {
    const base = defaultState()
    const src = data && typeof data === 'object' ? data : {}
    const next = {
      ...base,
      ...src,
      settings: {
        ...base.settings,
        ...(src.settings || {}),
        pomodoro: { ...base.settings.pomodoro, ...((src.settings || {}).pomodoro || {}) }
      },
      pomodoroState: src.pomodoroState || null
    }
    next.projects = (Array.isArray(src.projects) ? src.projects : []).map((p, i) =>
      normalizeProject(p, i)
    )
    next.tasks = (Array.isArray(src.tasks) ? src.tasks : []).map(normalizeTask)
    next.logs = (Array.isArray(src.logs) ? src.logs : []).map((l) => ({
      ...l,
      id: l && l.id ? l.id : genId('log'),
      projectId: (l && l.projectId) || '',
      kind: LOG_KINDS.has(l && l.kind) ? l.kind : 'note',
      text: String((l && l.text) || ''),
      at: (l && l.at) || new Date().toISOString()
    }))
    next.tags = Array.isArray(src.tags) ? src.tags.filter((t) => typeof t === 'string') : []
    next.schemaVersion = SCHEMA_VERSION
    return next
  }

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
      fs.renameSync(this.tmp, this.file)
      this.writeRecovery(false)
      return true
    } catch (err) {
      console.error('[store] flush failed:', err.message)
      return false
    }
  }

  writeRecovery(force) {
    if (this.state.projects.length === 0 && this.state.tasks.length === 0) return false
    if (!force && Date.now() - this.lastRecoveryWrite < 60_000) return false
    try {
      fs.mkdirSync(this.dirname(), { recursive: true })
      fs.writeFileSync(this.recoveryTmp, JSON.stringify(this.state, null, 2), 'utf8')
      fs.renameSync(this.recoveryTmp, this.recoveryFile)
      this.lastRecoveryWrite = Date.now()
      return true
    } catch (err) {
      console.error('[store] recovery snapshot failed:', err.message)
      return false
    }
  }

  /** 串行化写入，避免高频操作互相覆盖 */
  save(patch) {
    if (patch) {
      this.state = typeof patch === 'function' ? patch(this.state) : { ...this.state, ...patch }
    }
    this.writeQueue = this.writeQueue.then(() => {
      this.flush()
    })
    return this.writeQueue
  }

  backup() {
    try {
      fs.mkdirSync(this.backupDir, { recursive: true })
      const stamp = new Date().toISOString().replace(/[:.]/g, '-')
      const file = path.join(this.backupDir, `orbitdeck-${stamp}.json`)
      fs.writeFileSync(file, JSON.stringify(this.state, null, 2), 'utf8')
      this.state.settings.lastBackupAt = new Date().toISOString()
      this.flush()
      this.pruneBackups(30)
      return file
    } catch (err) {
      return null
    }
  }

  pruneBackups(keep) {
    try {
      if (!fs.existsSync(this.backupDir)) return
      const files = fs
        .readdirSync(this.backupDir)
        .filter((f) => f.endsWith('.json'))
        .sort()
      const excess = files.slice(0, Math.max(0, files.length - keep))
      excess.forEach((f) => {
        try {
          fs.unlinkSync(path.join(this.backupDir, f))
        } catch (_) {
          /* ignore */
        }
      })
    } catch (_) {
      /* ignore */
    }
  }

  /**
   * 磁盘上的可恢复来源。欢迎页出现空状态时会读这个结果：
   * 只要主文件 / 恢复快照 / 备份里还有非空数据，就不让用户误以为数据已经没了。
   */
  health() {
    let backup = null
    try {
      if (fs.existsSync(this.backupDir)) {
        const files = fs
          .readdirSync(this.backupDir)
          .filter((f) => f.endsWith('.json'))
          .sort()
          .reverse()
        for (const name of files) {
          const info = snapshotSummary(path.join(this.backupDir, name))
          if (isNonEmptyCounts(info)) {
            backup = info
            break
          }
        }
      }
    } catch (_) {
      /* ignore */
    }
    const main = snapshotSummary(this.file)
    const recovery = snapshotSummary(this.recoveryFile)
    return {
      path: this.file,
      loadError: this.loadError,
      main,
      recovery: isNonEmptyCounts(recovery) ? recovery : null,
      backup
    }
  }

  /**
   * 显式恢复：优先磁盘主文件，其次恢复快照，最后最近的非空备份。
   * 只由用户点击“恢复数据”触发，不在普通启动时擅自覆盖当前空状态。
   */
  restoreBestSnapshot() {
    const main = snapshotSummary(this.file)
    if (isNonEmptyCounts(main)) {
      this.loadError = null
      this.load()
      if (
        !this.loadError &&
        !(
          this.state.projects.length === 0 &&
          this.state.tasks.length === 0 &&
          this.state.logs.length === 0
        )
      ) {
        return this.state
      }
    }
    if (this.restoreFromRecovery()) {
      this.loadError = null
      this.flush()
      this.writeRecovery(true)
      return this.state
    }
    if (this.restoreFromBackup({ allowEmpty: false })) {
      this.loadError = null
      this.flush()
      this.writeRecovery(true)
      return this.state
    }
    return null
  }

  replaceAll(state) {
    this.state = this.migrate(state)
    this.flush()
    return this.state
  }
}

module.exports = { Store, defaultState, SCHEMA_VERSION, normalizeProject, normalizeTask }
