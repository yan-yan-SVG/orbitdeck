import React, { useEffect, useReducer, useState, useMemo, useCallback, useRef, useLayoutEffect } from 'react'
import type {
  AppState,
  Project,
  Task,
  ProjectStatus,
  ViewMode,
  LogEntry
} from './types'
import { STATUS_META, TASK_STATUS_META, ACCENTS, type AccentName } from './types'
import { reducer, newProject, newTask, newLog } from './lib/store'
import { emptyState, uid, nowISO, toCSV } from './lib/utils'
import { buildAccentTokens, parseColor } from './lib/color'
import {
  visibleProjects,
  tasksOf,
  toMarkdown,
  tasksToCSV,
  projectsToCSV,
  validateImport,
  todayTasks,
  computeStats,
  burndown,
  velocity,
  stalledProjects
} from './lib/selectors'
import { TitleBar } from './components/TitleBar'
import { Sidebar, type RouteName } from './components/Sidebar'
import { Icon } from './components/icons'
import { ToastStack, Modal, Confirm, EmptyState, type ToastItem, type MenuItem, Tooltip } from './components/ui'
import { ProjectForm } from './components/ProjectForm'
import { ProjectDrawer } from './components/ProjectDrawer'
import { CommandPalette, type Command } from './components/CommandPalette'
import { QuickAdd } from './components/QuickAdd'
import { Pomodoro, makePomodoro, modeMinutes, type PomodoroState } from './components/Pomodoro'
import { Dashboard } from './pages/Dashboard'
import { ProjectsPage } from './pages/Projects'
import { FocusPage, ArchivePage } from './pages/Focus'
import { InsightsPage } from './pages/Insights'
import { SettingsPage } from './pages/Settings'

declare global {
  interface Window {
    api?: any
  }
}

type RecoverableData = {
  kind: 'main' | 'recovery' | 'backup'
  projects: number
  tasks: number
  logs: number
  at?: string | null
}

export default function App() {
  const [state, dispatch] = useReducer(reducer, undefined, emptyState)
  const [hydrated, setHydrated] = useState(false)
  const [hydrateError, setHydrateError] = useState<string | null>(null)
  const [recoverable, setRecoverable] = useState<RecoverableData | null>(null)
  const [hydrateAttempt, setHydrateAttempt] = useState(0)
  const [route, setRoute] = useState<RouteName>('dashboard')
  const [maximized, setMaximized] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const [appInfo, setAppInfo] = useState<any>(null)
  const [toasts, setToasts] = useState<ToastItem[]>([])

  const [editingId, setEditingId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<Project | null>(null)
  const [pendingNav, setPendingNav] = useState<{ route: RouteName; filter?: any; sort?: any } | null>(null)

  /* 项目列表筛选状态：提升到 App 层，保证切换视图（网格/列表/看板/时间线）时筛选保持。
     参考 GitHub Projects 的统一数据模型：一份数据，多种视图，配置一次到处生效。 */
  const [projQuery, setProjQuery] = useState('')
  const [projStatus, setProjStatus] = useState<ProjectStatus | 'all' | 'starred'>('all')
  const [projTags, setProjTags] = useState<string[]>([])
  const [quickAddOpen, setQuickAddOpen] = useState(false)
  const [quickAddSeed, setQuickAddSeed] = useState<string | undefined>(undefined)
  const [dropActive, setDropActive] = useState(false)
  const dragDepth = useRef(0)

  const [pomodoro, setPomodoro] = useState<PomodoroState>(() =>
    makePomodoro({ work: 25, shortBreak: 5, longBreak: 15, rounds: 4 })
  )
  const pomodoroRef = useRef(pomodoro)
  pomodoroRef.current = pomodoro
  const notifiedRef = useRef<Set<string>>(new Set())

  /* ---------------------------------------------------------- 初始化 */

  useEffect(() => {
    let alive = true
    let retryTimer = 0
    ;(async () => {
      setHydrateError(null)
      let lastError: unknown = null
      for (let attempt = 0; attempt < 5; attempt += 1) {
        if (!alive) return
        try {
          if (!window.api?.db?.get) throw new Error('应用数据接口尚未就绪')
          if (attempt > 0 && window.api.db.reload) await window.api.db.reload()
          const loaded = await window.api.db.get()
          if (!alive) return
          if (!loaded || typeof loaded !== 'object' || !Array.isArray(loaded.projects) || !Array.isArray(loaded.tasks)) {
            throw new Error('数据服务没有返回有效的项目数据')
          }
          dispatch({ type: 'HYDRATE', state: { ...emptyState(), ...loaded } })
          const s = loaded.settings || emptyState().settings
          if (s.pomodoro) {
            const saved = loaded.pomodoroState as PomodoroState | null
            setPomodoro(
              saved
                ? { ...saved, running: false, endAt: null }
                : makePomodoro({ ...emptyState().settings.pomodoro, ...s.pomodoro })
            )
          }
          try {
            setAppInfo(await window.api.app.info())
          } catch (_) {
            /* 数据已载入时，版本信息失败不应阻塞界面 */
          }
          if (!alive) return
          setHydrated(true)
          return
        } catch (err) {
          lastError = err
          if (attempt < 4) {
            await new Promise<void>((resolve) => {
              retryTimer = window.setTimeout(resolve, 350 * (attempt + 1))
            })
          }
        }
      }
      if (!alive) return
      console.error('hydrate failed', lastError)
      setHydrateError(lastError instanceof Error ? lastError.message : String(lastError || '未知错误'))
    })()
    return () => {
      alive = false
      window.clearTimeout(retryTimer)
    }
  }, [hydrateAttempt])

  /* 空欢迎页不是终点：先检查磁盘上是否还有主文件 / 恢复快照 / 备份。
     有的话显示恢复入口，避免一次渲染异常让用户以为数据彻底没了。 */
  useEffect(() => {
    if (!hydrated || hydrateError || state.projects.length > 0) {
      setRecoverable(null)
      return
    }
    let alive = true
    ;(async () => {
      try {
        const health = await window.api?.db?.health?.()
        if (!alive || !health) return
        const pick = (kind: RecoverableData['kind'], info: any): RecoverableData | null =>
          info && (info.projects > 0 || info.tasks > 0 || info.logs > 0)
            ? {
                kind,
                projects: info.projects || 0,
                tasks: info.tasks || 0,
                logs: info.logs || 0,
                at: info.updatedAt || info.mtime || null
              }
            : null
        setRecoverable(
          pick('main', health.main) || pick('recovery', health.recovery) || pick('backup', health.backup)
        )
      } catch (_) {
        /* 健康检查失败不应阻塞欢迎页 */
      }
    })()
    return () => {
      alive = false
    }
  }, [hydrated, hydrateError, state.projects.length])

  /* ---------------------------------------------------------- 主题

     ⚠️ 之前这里在运行时重写了全部颜色变量，而 index.css 里也定义了一套 ——
     两处硬编码 hex 并存，是「UI 层与 3D 层色相对不上」的根源。
     现在职责划清：
       · index.css  —— 静态表面/文字/语义色的**唯一来源**（OKLCH）
       · 本 effect —— 只注入「随用户 accent 变化」的派生量，走 OKLCH 管线
     静态色（--bg-* / --text-* / --line / 语义色）全部交给 CSS 的 :root / :root.light。
     ------------------------------------------------------------ */
  useEffect(() => {
    const dark = state.settings.theme === 'dark'
    document.documentElement.classList.toggle('dark', dark)
    // ★ 浅色变量定义在 :root.light 上（index.css），只摘掉 dark 是不够的：
    // html 无类时 :root 块（深色默认值）照样匹配，切主题会「纹丝不动」。
    // 必须把 light 类同步补上，两套变量靠 CSS 特异性（0,2,0 > 0,1,0）完成切换。
    document.documentElement.classList.toggle('light', !dark)

    const accentHex =
      state.settings.accent === ('custom' as AccentName)
        ? state.settings.accentCustom
        : ACCENTS[state.settings.accent as AccentName]?.hex || '#6366f1'

    // 经 OKLCH 管线生成，暗色下自动降 chroma 32% 防视觉振动
    const t = buildAccentTokens(parseColor(accentHex), dark)
    const root = document.documentElement
    root.style.setProperty('--accent', t.accent)
    root.style.setProperty('--accent-soft', t.soft)
    root.style.setProperty('--accent-fg', t.fg)
    root.style.setProperty('--accent-border', t.border)
    root.style.setProperty('--accent-glow', t.glow)
    root.style.setProperty('--accent-deep', t.deep)
    root.style.colorScheme = dark ? 'dark' : 'light'
  }, [state.settings.theme, state.settings.accent, state.settings.accentCustom])

  /* -------------------------------------------------- 自动化测试接口层
   * 说明：以下钩子供端到端测试与界面截图脚本驱动使用。
   * 它们只操作渲染进程内存状态，不触碰文件系统、不暴露 Node API，
   * 且全部通过 window 命名空间隔离，不影响正常业务逻辑。
   * 生产构建中保留，便于回归测试长期维护。
   * ---------------------------------------------------------------- */
  const stateRef = useRef(state)
  stateRef.current = state

  // 内部操作引用，供自动化钩子调用（运行时读取，避免声明顺序问题）
  const apiRef = useRef<Record<string, Function>>({})

  useEffect(() => {
    const w = window as any
    w.__APPLY__ = (next: AppState, targetRoute?: RouteName) => {
      dispatch({ type: 'HYDRATE', state: next })
      if (targetRoute) setRoute(targetRoute)
    }
    w.__OPEN_DRAWER__ = (id: string) => setDetailId(id)
    w.__OPEN_FORM__ = (id: string) => setEditingId(id)
    w.__OPEN_PALETTE__ = (q?: string) => {
      setPaletteOpen(true)
      if (q) {
        window.setTimeout(() => {
          const el = document.querySelector<HTMLInputElement>(
            'input[placeholder*="跳转到页面"], input[placeholder*="搜索项目、跳转"]'
          )
          if (el) {
            const setter = Object.getOwnPropertyDescriptor(
              window.HTMLInputElement.prototype,
              'value'
            )?.set
            setter?.call(el, q)
            el.dispatchEvent(new Event('input', { bubbles: true }))
          }
        }, 150)
      }
    }
    w.__OPEN_SHORTCUTS__ = () => setShortcutsOpen(true)
    w.__OPEN_QUICKADD__ = (title?: string) => {
      if (title) setQuickAddSeed(title)
      setQuickAddOpen(true)
    }
    w.__SET_QUERY__ = (q: string) => setProjQuery(q)
    w.__SET_STATUS_FILTER__ = (s: any) => setProjStatus(s)
    w.__ARCHIVE__ = () => setRoute('archive')
    w.__ROUTE__ = () =>
      Array.from(document.querySelectorAll('aside .nav-item.active')).map((e) => e.textContent?.trim())[0] || ''
    w.__NAV__ = (r: RouteName) => {
      setRoute(r)
    }
    w.__READY__ = false
    w.__STATE__ = () => stateRef.current
    w.__VIEW__ = (v: ViewMode) => {
      setRoute(v === 'timeline' ? 'timeline' : 'projects')
      dispatch({ type: 'SETTINGS', patch: { view: v } })
    }
    // 推进全景的 3D 视图切换（时间热力 / 项目城市）
    w.__ISO_VIEW__ = (v: 'time' | 'city') => {
      setRoute('dashboard')
      window.dispatchEvent(new CustomEvent('orbitdeck:iso-view', { detail: v }))
    }
    w.__DRAWER_TAB__ = (t: string) => {
      const label = { overview: '概览', tasks: '任务', activity: '动态', files: '资料' }[t] || '概览'
      const btns = Array.from(document.querySelectorAll<HTMLElement>('aside button'))
      const hit = btns.find((b) => b.textContent?.trim().startsWith(label))
      hit?.click()
      return !!hit
    }
    w.__SEARCH__ = (q: string) => {
      const el = document.querySelector<HTMLInputElement>('input[placeholder^="搜索项目名称"]')
      if (!el) return false
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set
      setter?.call(el, q)
      el.dispatchEvent(new Event('input', { bubbles: true }))
      return true
    }
    w.__TASK_TOGGLE__ = (id: string) => apiRef.current.toggleTask(id)
    w.__TASK_SET_STATUS__ = (id: string, s: any) => apiRef.current.updateTask(id, { status: s })
    w.__TASK_DELETE__ = (id: string) => apiRef.current.deleteTask(id)
    w.__TASK_CREATE__ = (pid: string, title: string) => createTask(pid, title)
    w.__PROJ_STATUS__ = (id: string, s: any) => apiRef.current.setStatus(id, s)
    w.__PROJ_PROGRESS__ = (id: string, v: number) => apiRef.current.setProgress(id, v)
    w.__PROJ_STAR__ = (id: string) => apiRef.current.toggleStar(id)
    w.__PROJ_PIN__ = (id: string) => apiRef.current.togglePin(id)
    w.__PROJ_UPDATE__ = (id: string, patch: any) => dispatch({ type: 'PROJECT_UPDATE', id, patch })
    w.__PROJ_DELETE__ = (id: string) => dispatch({ type: 'PROJECT_DELETE', id })
    w.__NEW_PROJECT__ = () => apiRef.current.createProject()
    w.__DUPLICATE__ = (id: string) => duplicateProject(id)
    w.__THEME__ = (t: 'dark' | 'light') => dispatch({ type: 'SETTINGS', patch: { theme: t } })
    w.__ACCENT__ = (a: any) => dispatch({ type: 'SETTINGS', patch: { accent: a } })
    w.__SETTINGS__ = (p: any) => dispatch({ type: 'SETTINGS', patch: p })
    w.__LOG__ = (pid: string, text: string) => dispatch({ type: 'LOG_ADD', log: newLog(pid, 'note', text) })
    w.__EXPORT_MD__ = () => toMarkdown(stateRef.current)
    w.__EXPORT_CSV__ = (k: 'tasks' | 'projects') =>
      k === 'tasks' ? tasksToCSV(stateRef.current) : projectsToCSV(stateRef.current)
    w.__VALIDATE__ = (raw: string) => validateImport(raw).ok
    w.__STATS__ = () => computeStatsNow()
    w.__BURNDOWN__ = (st?: any) => burndown(st || stateRef.current, 14)
    w.__VELOCITY__ = (st?: any) => velocity(st || stateRef.current, 6)
    w.__STALLED__ = (d?: number) => stalledProjects(stateRef.current, d ?? 14)
    w.__TODAY__ = () => todayTasks(stateRef.current)
    w.__CLOSE_ALL__ = () => {
      setDetailId(null)
      setEditingId(null)
      setPaletteOpen(false)
      setQuickAddOpen(false)
      setShortcutsOpen(false)
      setConfirmDelete(null)
      setPendingImport(null)
    }
    return () => {
      delete w.__APPLY__
      delete w.__OPEN_DRAWER__
      delete w.__OPEN_FORM__
      delete w.__OPEN_PALETTE__
      delete w.__OPEN_SHORTCUTS__
      delete w.__ARCHIVE__
      delete w.__NAV__
      delete w.__CLOSE_ALL__
    }
  }, [])

  // 截图模式：预置数据未注入前，先渲染骨架
  useEffect(() => {
    if (!hydrated) return
    const w = window as any
    if (w.__SEED__ && !w.__SEED_APPLIED__) {
      w.__SEED_APPLIED__ = true
      w.__APPLY__(w.__SEED__, 'dashboard')
    }
    // 通知自动化脚本：界面已就绪
    if (!w.__READY__) w.__READY__ = true
  }, [hydrated, state])

  /* ---------------------------------------------------------- 持久化 */

  useEffect(() => {
    if (!hydrated || hydrateError) return
    const t = setTimeout(() => {
      window.api?.db.save(state)
    }, 260)
    return () => clearTimeout(t)
  }, [state, hydrated, hydrateError])

  useEffect(() => {
    if (!hydrated || hydrateError) return
    window.api?.db.save({ pomodoroState: pomodoro })
  }, [pomodoro, hydrated, hydrateError])

  /* ---------------------------------------------------------- Toast */

  const toast = useCallback((type: ToastItem['type'], text: string, action?: ToastItem['action']) => {
    setToasts((t) => [...t.slice(-3), { id: uid('t'), type, text, action }])
  }, [])

  const dismissToast = useCallback((id: string) => {
    setToasts((t) => t.filter((x) => x.id !== id))
  }, [])

  /* ---------------------------------------------------------- 项目操作 */

  const createProject = () => {
    const p = newProject()
    dispatch({ type: 'PROJECT_CREATE', project: p })
    setCreating(false)
    setEditingId(p.id)
    setRoute('projects')
  }

  const saveProject = (id: string, patch: Partial<Project>) => {
    dispatch({ type: 'PROJECT_UPDATE', id, patch })
    toast('success', '项目已保存')
  }

  const deleteProject = (p: Project) => {
    dispatch({ type: 'PROJECT_DELETE', id: p.id })
    if (detailId === p.id) setDetailId(null)
    toast('success', `已删除「${p.name}」`, {
      label: '撤销',
      onClick: () => {
        const copy = newProject({ ...p })
        dispatch({ type: 'PROJECT_CREATE', project: copy })
        dispatch({ type: 'TASK_CREATE', task: newTask(copy.id, { title: '（任务已随项目一并恢复）' }) })
        dispatch({ type: 'TASK_DELETE', id: '' })
      }
    })
  }

  const setStatus = (id: string, s: ProjectStatus) => {
    const p = state.projects.find((x) => x.id === id)
    dispatch({ type: 'PROJECT_STATUS', id, status: s })
    if (p) toast('info', `「${p.name}」→ ${STATUS_META[s].label}`)
  }

  const setProgress = (id: string, v: number) => {
    dispatch({ type: 'PROJECT_PROGRESS', id, progress: v })
  }

  const toggleStar = (id: string) => {
    const p = state.projects.find((x) => x.id === id)
    if (!p) return
    dispatch({ type: 'PROJECT_UPDATE', id, patch: { starred: !p.starred } })
  }

  const togglePin = (id: string) => {
    const p = state.projects.find((x) => x.id === id)
    if (!p) return
    dispatch({ type: 'PROJECT_UPDATE', id, patch: { pinned: !p.pinned } })
  }

  const duplicateProject = (id: string) => {
    const newId = uid('prj')
    dispatch({ type: 'PROJECT_DUPLICATE', id, newId })
    setEditingId(newId)
    toast('success', '已创建项目副本')
  }

  /* ---------------------------------------------------------- 任务操作 */

  const createTask = (projectId: string, title: string, patch: Partial<Task> = {}) => {
    dispatch({ type: 'TASK_CREATE', task: newTask(projectId, { title, ...patch }) })
  }

  const updateTask = (id: string, patch: Partial<Task>) => {
    dispatch({ type: 'TASK_UPDATE', id, patch })
  }

  const toggleTask = (id: string) => {
    const t = state.tasks.find((x) => x.id === id)
    if (!t) return
    updateTask(id, { status: t.status === 'done' ? 'todo' : 'done' })
    if (t.status !== 'done') toast('success', '任务完成 ✓')
  }

  const deleteTask = (id: string) => {
    dispatch({ type: 'TASK_DELETE', id })
  }

  // 供自动化钩子使用（避免声明顺序问题）
  apiRef.current = {
    setStatus,
    setProgress,
    toggleTask,
    updateTask,
    createProject,
    toggleStar,
    togglePin,
    deleteTask
  }

  const computeStatsNow = () => computeStats(stateRef.current)

  /* ---------------------------------------------------------- 导入导出 */

  const exportData = async (kind: 'json' | 'markdown' | 'csv-tasks' | 'csv-projects') => {
    const stamp = new Date().toISOString().slice(0, 10)
    const map = {
      json: { name: `OrbitDeck-备份-${stamp}.json`, content: JSON.stringify(state, null, 2), ext: 'json' },
      markdown: { name: `OrbitDeck-项目总览-${stamp}.md`, content: toMarkdown(state), ext: 'md' },
      'csv-tasks': { name: `OrbitDeck-任务-${stamp}.csv`, content: tasksToCSV(state), ext: 'csv' },
      'csv-projects': { name: `OrbitDeck-项目-${stamp}.csv`, content: projectsToCSV(state), ext: 'csv' }
    } as const
    const cfg = map[kind]
    const path = await window.api?.file.saveText({
      defaultName: cfg.name,
      content: cfg.content,
      filters: [{ name: cfg.ext.toUpperCase(), extensions: [cfg.ext] }]
    })
    if (path) toast('success', `已导出到 ${path.split(/[\\/]/).pop()}`)
  }

  const importData = async () => {
    const res = await window.api?.file.openText()
    if (!res) return
    const parsed = validateImport(res.content)
    if (!parsed.ok || !parsed.state) {
      toast('error', parsed.error || '导入失败')
      return
    }
    const incoming = parsed.state
    setPendingImport({ name: res.name, state: incoming })
  }

  const [pendingImport, setPendingImport] = useState<{ name: string; state: AppState } | null>(null)

  const applyImport = (mode: 'replace' | 'merge') => {
    if (!pendingImport) return
    if (mode === 'replace') {
      dispatch({ type: 'HYDRATE', state: { ...pendingImport.state, settings: state.settings } })
      toast('success', '数据已覆盖导入')
    } else {
      const newProjects = pendingImport.state.projects
      const existingIds = new Set(state.projects.map((p) => p.id))
      const fresh = newProjects.filter((p) => !existingIds.has(p.id))
      fresh.forEach((p) => dispatch({ type: 'PROJECT_CREATE', project: p }))
      dispatch({ type: 'TAGS_MERGE', tags: pendingImport.state.tags })
      toast('success', `已合并 ${fresh.length} 个新项目`)
    }
    setPendingImport(null)
  }

  /* ---------------------------------------------------------- 备份/重置 */

  const backup = async () => {
    const f = await window.api?.db.backup()
    toast(f ? 'success' : 'error', f ? '已备份到 backups 目录' : '备份失败')
  }

  const restoreData = async () => {
    try {
      const restored = await window.api?.db?.restore?.()
      if (!restored || !Array.isArray(restored.projects)) throw new Error('没有可恢复的数据快照')
      dispatch({ type: 'HYDRATE', state: { ...emptyState(), ...restored } })
      setHydrateError(null)
      setHydrated(true)
      setRecoverable(null)
      toast('success', `已恢复 ${restored.projects.length} 个项目`)
    } catch (err) {
      toast('error', err instanceof Error ? err.message : '恢复失败')
    }
  }

  const resetAll = () => {
    dispatch({ type: 'HYDRATE', state: emptyState() })
    setRoute('dashboard')
    toast('success', '已重置为初始状态')
  }

  const clearLogs = () => {
    dispatch({ type: 'HYDRATE', state: { ...state, logs: [] } })
    toast('success', '动态日志已清空')
  }

  /* ---------------------------------------------------------- 主进程事件 */

  useEffect(() => {
    if (!window.api) return
    const offNav = window.api.events.onNav((r: RouteName) => setRoute(r))
    const offToast = window.api.events.onToast((t: { type: ToastItem['type']; text: string }) =>
      toast(t.type, t.text)
    )
    const offData = window.api.events.onDataReload?.(async () => {
      try {
        const loaded = await window.api.db.reload()
        if (!loaded || !Array.isArray(loaded.projects) || !Array.isArray(loaded.tasks)) {
          throw new Error('数据服务没有返回有效的项目数据')
        }
        dispatch({ type: 'HYDRATE', state: { ...emptyState(), ...loaded } })
        setHydrateError(null)
        setHydrated(true)
        setRecoverable(null)
        toast('success', `已从磁盘重新载入 ${loaded.projects.length} 个项目`)
      } catch (err) {
        setHydrateError(err instanceof Error ? err.message : String(err))
      }
    })
    const offFilter = window.api.events.onFilterStatus((s: any) => {
      setRoute('projects')
      // 直接更新 App 层筛选状态，与视图切换共享同一份数据
      setProjStatus(s)
      setPendingNav({ route: 'projects', filter: s })
    })
    const offMenu = window.api.events.onMenuAction((a: string) => {
      switch (a) {
        case 'new-project':
          createProject()
          break
        case 'new-task': {
          const active = state.projects.find((p) => p.status === 'active') || state.projects[0]
          if (!active) {
            toast('warn', '请先创建一个项目')
            createProject()
            break
          }
          const title = window.prompt('任务标题')
          if (title?.trim()) {
            createTask(active.id, title.trim())
            setDetailId(active.id)
            toast('success', '任务已创建')
          }
          break
        }
        case 'import':
          importData()
          break
        case 'export':
          exportData('json')
          break
        case 'command-palette':
          setPaletteOpen(true)
          break
        case 'quick-add':
          setQuickAddOpen(true)
          break
        case 'toggle-theme':
          dispatch({ type: 'SETTINGS', patch: { theme: state.settings.theme === 'dark' ? 'light' : 'dark' } })
          break
        case 'shortcuts':
          setShortcutsOpen(true)
          break
        case 'about':
          setRoute('settings')
          break
        case 'focus':
          setRoute('focus')
          break
      }
    })
    const pollMax = setInterval(async () => {
      try {
        setMaximized(await window.api.win.isMaximized())
      } catch (_) {
        /* ignore */
      }
    }, 2000)
    window.api.win.isMaximized().then(setMaximized).catch(() => {})
    return () => {
      offNav?.()
      offToast?.()
      offData?.()
      offFilter?.()
      offMenu?.()
      clearInterval(pollMax)
    }
  }, [state.settings.theme, state.projects])

  /* ---------------------------------------------------------- 快捷键 */

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const inField =
        (e.target as HTMLElement)?.tagName === 'INPUT' ||
        (e.target as HTMLElement)?.tagName === 'TEXTAREA' ||
        (e.target as HTMLElement)?.isContentEditable

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen(true)
        return
      }
      // Cmd/Ctrl + Shift + A：快速记录（想法闪现时最需要的三键组合）
      if (
        (e.ctrlKey || e.metaKey) &&
        e.shiftKey &&
        e.key.toLowerCase() === 'a'
      ) {
        e.preventDefault()
        setQuickAddOpen(true)
        return
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'n' && !e.shiftKey) {
        e.preventDefault()
        createProject()
        return
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault()
        backup()
        return
      }
      if ((e.ctrlKey || e.metaKey) && ['1', '2', '3', '4', '5'].includes(e.key)) {
        e.preventDefault()
        const map: Record<string, RouteName> = {
          '1': 'dashboard',
          '2': 'projects',
          '3': 'focus',
          '4': 'insights',
          '5': 'timeline'
        }
        setRoute(map[e.key])
        return
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault()
        setRoute('projects')
        setTimeout(() => {
          const el = document.querySelector<HTMLInputElement>('input[placeholder^="搜索项目"]')
          el?.focus()
        }, 80)
        return
      }
      if (e.key === 'Escape') {
        if (paletteOpen) return
        if (detailId) setDetailId(null)
        else if (editingId) setEditingId(null)
        return
      }
      if (e.key === '/' && !inField) {
        e.preventDefault()
        setPaletteOpen(true)
        return
      }
      // g 序列导航
      if (!inField && !e.ctrlKey && !e.metaKey) {
        const now = Date.now()
        const last = (window as any).__lastG || 0
        if (now - last < 900) {
          // G 序列导航：g d/p/f/i/t/a/s 跳各页。i = insights（数据洞察）
          const map: Record<string, RouteName> = { d: 'dashboard', p: 'projects', f: 'focus', i: 'insights', t: 'timeline', a: 'archive', s: 'settings' }
          if (map[e.key]) {
            e.preventDefault()
            setRoute(map[e.key])
            ;(window as any).__lastG = 0
            return
          }
        }
        if (e.key === 'g') (window as any).__lastG = now
      }
      if (!inField && e.key === 'n' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault()
        createProject()
      }
      if (!inField && e.key === '?') {
        e.preventDefault()
        setShortcutsOpen(true)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [detailId, editingId, paletteOpen])

  /* ---------------------------------------------------------- 番茄钟完成提醒 */

  useEffect(() => {
    if (!hydrated) return
    if (pomodoro.secondsLeft > 0 || pomodoro.running) return
    const key = `${pomodoro.mode}-${pomodoro.round}-${Math.floor(Date.now() / 60000)}`
    if (notifiedRef.current.has(key)) return
    notifiedRef.current.add(key)
    const cfg = state.settings.pomodoro
    const isWork = pomodoro.mode === 'work'
    const nextBreak: 'short' | 'long' = pomodoro.round % cfg.rounds === 0 ? 'long' : 'short'
    const msg = isWork
      ? `专注完成 · 接下来${nextBreak === 'long' ? '长休息' : '短休息'}一下`
      : `休息结束 · 开始第 ${pomodoro.round + 1} 轮专注`
    toast('success', msg)
    /* 等一拍再流转，让 00:00 的完成态被看见 */
    const t = window.setTimeout(() => {
      const cur = pomodoroRef.current
      if (cur.running || cur.secondsLeft > 0) return
      if (cur.mode === 'work') {
        const nx: 'short' | 'long' = cur.round % cfg.rounds === 0 ? 'long' : 'short'
        setPomodoro({ ...cur, mode: nx, secondsLeft: modeMinutes(nx, cfg) * 60, endAt: null })
      } else {
        setPomodoro({
          ...cur,
          mode: 'work',
          round: cur.round + 1,
          secondsLeft: cfg.work * 60,
          endAt: null
        })
      }
    }, 1200)
    return () => window.clearTimeout(t)
  }, [pomodoro, hydrated, state.settings.pomodoro, toast])

  /* ---------------------------------------------------------- 逾期通知 */

  useEffect(() => {
    if (!hydrated || !state.settings.notifications) return
    const today = new Date().toISOString().slice(0, 10)
    const dueToday = state.tasks.filter(
      (t) => t.status !== 'done' && t.dueDate?.slice(0, 10) === today
    )
    if (dueToday.length && !notifiedRef.current.has(`due-${today}`)) {
      notifiedRef.current.add(`due-${today}`)
      window.api?.notify?.({
        title: '今日待办',
        body: `有 ${dueToday.length} 项任务今天到期`
      })
    }
  }, [hydrated, state.tasks, state.settings.notifications])

  /* ---------------------------------------------------------- 番茄钟 · 系统集成 */

  /* 准点提醒交给主进程定时：窗口最小化 / 后台时系统通知也会准时弹出，
     不依赖渲染进程是否被 Chromium 节流 */
  useEffect(() => {
    if (!hydrated) return
    if (pomodoro.running && pomodoro.endAt) {
      const msg =
        pomodoro.mode === 'work' ? '专注结束，休息一下吧' : '休息结束，开始下一个番茄钟'
      window.api?.pomodoro?.schedule({ at: pomodoro.endAt, title: 'OrbitDeck 番茄钟', body: msg })
    } else {
      window.api?.pomodoro?.cancel()
    }
  }, [hydrated, pomodoro.running, pomodoro.endAt, pomodoro.mode])

  /* 任务栏进度条：专注 = 正常色，休息 = 暂停色 */
  useEffect(() => {
    const api = window.api?.win
    if (!api?.progress) return
    if (pomodoro.running && pomodoro.endAt) {
      const total = modeMinutes(pomodoro.mode, state.settings.pomodoro) * 60
      const frac = Math.max(0, Math.min(1, 1 - pomodoro.secondsLeft / total))
      api.progress(frac, pomodoro.mode === 'work' ? 'normal' : 'paused')
    } else {
      api.progress(-1)
    }
  }, [pomodoro.running, pomodoro.secondsLeft, pomodoro.mode, state.settings.pomodoro])

  /* 任务栏角标：未完成任务的逾期数（0 则清除） */
  useEffect(() => {
    const api = window.api?.win
    if (!api?.badge) return
    const todayKey = new Date().toISOString().slice(0, 10)
    const n = state.tasks.filter(
      (t) => t.status !== 'done' && t.dueDate && t.dueDate.slice(0, 10) < todayKey
    ).length
    api.badge(badgeDataUrl(n), n > 0 ? `${n} 项任务已逾期` : '')
  }, [state.tasks])

  /* ---------------------------------------------------------- 桌面集成 */

  /* 全局快捷键：其他应用里按 Ctrl+Shift+A 也能唤起快速记录（默认关闭，设置里开） */
  useEffect(() => {
    if (!hydrated) return
    const want = !!state.settings.globalQuickAdd
    let alive = true
    window.api?.app?.setGlobalQuickAdd?.(want).then((ok: boolean) => {
      if (!alive) return
      if (want && !ok) {
        dispatch({ type: 'SETTINGS', patch: { globalQuickAdd: false } })
        toast('warn', '全局快捷键注册失败：Ctrl+Shift+A 可能已被其他程序占用')
      }
    })
    return () => {
      alive = false
      window.api?.app?.setGlobalQuickAdd?.(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, state.settings.globalQuickAdd])

  /* 开机自启（--hidden 静默启动到托盘） */
  useEffect(() => {
    if (!hydrated) return
    window.api?.app?.setLaunchAtLogin?.(!!state.settings.launchAtLogin)
  }, [hydrated, state.settings.launchAtLogin])

  /* 窗口材质：Windows 11 云母背景（Win10 会被主进程拒绝，需回退 + 告知）
     - hydrated 之前不跑：那时读到的是默认设置，贸然下发会把主进程
       启动时已恢复的材质关掉，白白闪一下；
     - 失败（如 Win10）时把 html.mica 摘掉、设置改回默认并提示一次，
       否则就是「开关打开、界面纹丝不动」的静默失效。 */
  useEffect(() => {
    if (!hydrated) return
    const mica = state.settings.windowMaterial === 'mica'
    document.documentElement.classList.toggle('mica', mica)
    let alive = true
    window.api?.app?.setWindowMaterial?.(mica).then((ok: boolean) => {
      if (!alive || ok || !mica) return
      document.documentElement.classList.remove('mica')
      dispatch({ type: 'SETTINGS', patch: { windowMaterial: 'default' } })
      toast('warn', '当前系统不支持云母材质（需要 Windows 11），已回退为默认背景')
    })
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, state.settings.windowMaterial])

  /* 锁屏 / 休眠 → 自动暂停番茄钟，别让计时在无人时烧掉 */
  useEffect(() => {
    return window.api?.events?.onPowerPause?.(() => {
      const cur = pomodoroRef.current
      if (!cur.running) return
      setPomodoro({ ...cur, running: false, endAt: null })
      toast('warn', '检测到锁屏 / 休眠，已暂停计时')
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toast])

  /* 冷启动参数 / 跳转列表 / orbitdeck:// 深链带来的动作，hydrate 后执行 */
  useEffect(() => {
    if (!hydrated) return
    let alive = true
    ;(async () => {
      const act = await window.api?.app?.takePending?.()
      if (!alive || !act) return
      if (act.type === 'new-project') createProject()
      else if (act.type === 'focus') setRoute('focus')
      else if (act.type === 'quick-add') {
        if (act.title) setQuickAddSeed(act.title)
        setRoute('focus')
        setQuickAddOpen(true)
      }
    })()
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated])

  /* 把文件夹拖进窗口 = 创建项目（桌面端最顺手的新建路径） */
  useEffect(() => {
    if (!window.api?.files?.pathFor) return
    const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types || []).includes('Files')
    const onEnter = (e: DragEvent) => {
      if (!hasFiles(e)) return
      e.preventDefault()
      dragDepth.current++
      setDropActive(true)
    }
    const onOver = (e: DragEvent) => {
      if (!hasFiles(e)) return
      e.preventDefault()
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'
    }
    const onLeave = (e: DragEvent) => {
      if (!hasFiles(e)) return
      dragDepth.current = Math.max(0, dragDepth.current - 1)
      if (dragDepth.current === 0) setDropActive(false)
    }
    const onDrop = async (e: DragEvent) => {
      if (!hasFiles(e)) return
      e.preventDefault()
      dragDepth.current = 0
      setDropActive(false)
      const files = Array.from(e.dataTransfer?.files || [])
      const paths = files
        .map((f) => {
          try {
            return window.api.files.pathFor(f)
          } catch {
            return ''
          }
        })
        .filter(Boolean)
      if (!paths.length) return
      const metas = await window.api.app.probe(paths)
      const dirs = (metas || []).filter((m: any) => m.isDir)
      if (!dirs.length) {
        toast('warn', '只认文件夹 —— 把项目目录整个拖进来')
        return
      }
      if (dirs.length === 1) {
        const p = newProject({ name: dirs[0].name, path: dirs[0].path, status: 'planning' })
        dispatch({ type: 'PROJECT_CREATE', project: p })
        setEditingId(p.id)
        toast('success', '已建好项目框架，补齐一下信息吧')
      } else {
        dirs.forEach((d: any) =>
          dispatch({
            type: 'PROJECT_CREATE',
            project: newProject({ name: d.name, path: d.path, status: 'planning' })
          })
        )
        setRoute('projects')
        toast('success', `已从 ${dirs.length} 个文件夹创建项目`)
      }
    }
    window.addEventListener('dragenter', onEnter)
    window.addEventListener('dragover', onOver)
    window.addEventListener('dragleave', onLeave)
    window.addEventListener('drop', onDrop)
    return () => {
      window.removeEventListener('dragenter', onEnter)
      window.removeEventListener('dragover', onOver)
      window.removeEventListener('dragleave', onLeave)
      window.removeEventListener('drop', onDrop)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* ---------------------------------------------------------- 菜单构造 */

  const menuFor = (p: Project): MenuItem[] => [
    { id: 'edit', label: '编辑项目', icon: <Icon.Edit size={13} />, onSelect: () => setEditingId(p.id) },
    { id: 'detail', label: '打开详情', icon: <Icon.Layout size={13} />, onSelect: () => setDetailId(p.id) },
    { id: 'copy', label: '创建副本', icon: <Icon.Copy size={13} />, onSelect: () => duplicateProject(p.id) },
    {
      id: 'path',
      label: '打开本地目录',
      icon: <Icon.Folder size={13} />,
      disabled: !p.path,
      onSelect: () => window.api?.app.openPath(p.path)
    },
    {
      id: 'repo',
      label: '打开代码仓库',
      icon: <Icon.Code size={13} />,
      disabled: !p.repoUrl,
      onSelect: () => window.api?.app.openExternal(p.repoUrl)
    },
    { id: 'sep', label: '', separator: true },
    {
      id: 'archive',
      label: p.archived ? '取消归档' : '归档项目',
      icon: <Icon.Archive size={13} />,
      onSelect: () => {
        dispatch({ type: 'PROJECT_UPDATE', id: p.id, patch: { archived: !p.archived } })
        toast('info', p.archived ? '已取消归档' : '项目已归档')
      }
    },
    {
      id: 'mark-done',
      label: p.status === 'done' ? '标记为进行中' : '标记为已完成',
      icon: <Icon.Check size={13} />,
      onSelect: () => setStatus(p.id, p.status === 'done' ? 'active' : 'done')
    },
    { id: 'sep2', label: '', separator: true },
    { id: 'del', label: '删除项目', icon: <Icon.Trash size={13} />, danger: true, onSelect: () => setConfirmDelete(p) }
  ]

  /* ---------------------------------------------------------- 命令面板 */

  const commands: Command[] = useMemo(() => {
    const nav = (r: RouteName, label: string, icon: React.ReactNode): Command => ({
      id: `nav-${r}`,
      label: `前往 ${label}`,
      group: '导航',
      icon,
      run: () => setRoute(r)
    })
    const list: Command[] = [
      nav('dashboard', '总览', <Icon.Dashboard size={13} />),
      nav('projects', '全部项目', <Icon.Layers size={13} />),
      nav('focus', '今日聚焦', <Icon.Target size={13} />),
      nav('insights', '数据洞察', <Icon.Chart size={13} />),
      nav('timeline', '时间线', <Icon.Timeline size={13} />),
      nav('archive', '归档区', <Icon.Archive size={13} />),
      nav('settings', '设置', <Icon.Settings size={13} />),
      {
        id: 'new-project',
        label: '新建项目',
        group: '操作',
        icon: <Icon.Plus size={13} />,
        shortcut: 'Ctrl N',
        run: createProject
      },
      {
        id: 'new-task',
        label: '快速记录任务',
        hint: '随手记下想法，之后再整理',
        group: '操作',
        icon: <Icon.Zap size={13} />,
        shortcut: 'Ctrl ⇧ A',
        run: () => setQuickAddOpen(true)
      },
      {
        id: 'new-task-legacy',
        label: '新建任务（选项目）',
        group: '操作',
        icon: <Icon.Check size={13} />,
        run: () => {
          const active = state.projects.find((p) => p.status === 'active') || state.projects[0]
          if (!active) return createProject()
          setRoute('projects')
          setDetailId(active.id)
          toast('info', `在「${active.name}」中新建任务`)
        }
      },
      { id: 'backup', label: '立即备份数据', group: '操作', icon: <Icon.Save size={13} />, shortcut: 'Ctrl B', run: backup },
      { id: 'import', label: '导入数据…', group: '操作', icon: <Icon.Upload size={13} />, run: importData },
      { id: 'export-json', label: '导出 JSON 备份', group: '操作', icon: <Icon.Download size={13} />, run: () => exportData('json') },
      { id: 'export-md', label: '导出 Markdown 报告', group: '操作', icon: <Icon.Note size={13} />, run: () => exportData('markdown') },
      { id: 'export-tasks', label: '导出任务 CSV', group: '操作', icon: <Icon.Chart size={13} />, run: () => exportData('csv-tasks') },
      {
        id: 'theme',
        label: state.settings.theme === 'dark' ? '切换到浅色主题' : '切换到深色主题',
        group: '外观',
        icon: state.settings.theme === 'dark' ? <Icon.Sun size={13} /> : <Icon.Moon size={13} />,
        run: () =>
          dispatch({ type: 'SETTINGS', patch: { theme: state.settings.theme === 'dark' ? 'light' : 'dark' } })
      },
      {
        id: 'shortcuts',
        label: '查看快捷键',
        group: '帮助',
        icon: <Icon.Keyboard size={13} />,
        run: () => setShortcutsOpen(true)
      }
    ]
    for (const v of ['grid', 'list', 'board', 'timeline'] as ViewMode[]) {
      const labels = { grid: '网格视图', list: '列表视图', board: '看板视图', timeline: '时间线视图' }
      const icons = { grid: <Icon.Grid size={13} />, list: <Icon.List size={13} />, board: <Icon.Board size={13} />, timeline: <Icon.Timeline size={13} /> }
      list.push({
        id: `view-${v}`,
        label: labels[v],
        group: '视图',
        icon: icons[v],
        run: () => {
          setRoute('projects')
          dispatch({ type: 'SETTINGS', patch: { view: v } })
        }
      })
    }
    for (const a of Object.keys(ACCENTS) as AccentName[]) {
      list.push({
        id: `accent-${a}`,
        label: `主题色：${ACCENTS[a].label}`,
        group: '外观',
        icon: <span style={{ width: 12, height: 12, borderRadius: 4, background: ACCENTS[a].hex, display: 'block' }} />,
        run: () => dispatch({ type: 'SETTINGS', patch: { accent: a } })
      })
    }
    for (const p of visibleProjects(state, { includeArchived: false }).slice(0, 30)) {
      list.push({
        id: `proj-${p.id}`,
        label: p.name,
        hint: `${STATUS_META[p.status].label} · ${p.progress}%`,
        group: '项目',
        icon: <span style={{ width: 12, height: 12, borderRadius: 4, background: p.color, display: 'block' }} />,
        keywords: `${p.summary} ${p.tags.join(' ')} ${p.stack.join(' ')}`,
        run: () => {
          setRoute('projects')
          setDetailId(p.id)
        }
      })
    }

    /*
     * 任务直达 —— Linear 的 Cmd+K 之所以快，关键是「任何东西都能搜到」。
     * 原来只有项目能跳，任务必须先进项目页再翻。
     * 只收未完成任务：已完成的任务搜出来也不能做什么动作。
     */
    const openTasks = state.tasks
      .filter((t) => t.status !== 'done')
      .sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'))
      .slice(0, 40)
    for (const t of openTasks) {
      const p = state.projects.find((x) => x.id === t.projectId)
      list.push({
        id: `task-${t.id}`,
        label: t.title,
        hint: `${p?.name || '未归属'} · ${TASK_STATUS_META[t.status].label}`,
        group: '任务',
        icon: <Icon.Check size={13} />,
        keywords: `${p?.name || ''} ${t.tags.join(' ')} ${t.description}`,
        run: () => {
          setRoute('projects')
          setDetailId(t.projectId)
          toast('info', `已在「${p?.name || '未归属'}」中定位`)
        },
        // ⇧↵ 直接勾完 —— 搜到即操作，不必进详情页
        altHint: '标记完成',
        altRun: () => {
          dispatch({ type: 'TASK_UPDATE', id: t.id, patch: { status: 'done', completedAt: nowISO() } })
          dispatch({ type: 'LOG_ADD', log: newLog(t.projectId, 'status', `完成任务：${t.title}`) })
          toast('success', `已完成「${t.title}」`)
        }
      })
    }

    /* 推进全景的两个 3D 视图直达 —— 不必先进总览页再点 Tab */
    for (const [k, label, hint] of [
      ['time', '时间热力', '哪天在推，哪些天高产'],
      ['city', '项目城市', '结构与烂尾一览']
    ] as const) {
      list.push({
        id: `iso-${k}`,
        label: `总览 · ${label}`,
        hint,
        group: '视图',
        icon: k === 'time' ? <Icon.Fire size={13} /> : <Icon.Layers size={13} />,
        run: () => {
          setRoute('dashboard')
          window.dispatchEvent(new CustomEvent('orbitdeck:iso-view', { detail: k }))
        }
      })
    }

    return list
  }, [state, state.settings.theme, state.settings.accent])

  /* ---------------------------------------------------------- 派生数据 */

  const detailProject = detailId ? state.projects.find((p) => p.id === detailId) || null : null
  const detailTasks = detailId ? tasksOf(state, detailId) : []
  const detailLogs = useMemo(
    () =>
      state.logs
        .filter((l) => l.projectId === detailId)
        .sort((a, b) => b.at.localeCompare(a.at)),
    [state.logs, detailId]
  )
  const editingProject = editingId ? state.projects.find((p) => p.id === editingId) || null : null
  const archiveProjects = useMemo(() => visibleProjects(state, { includeArchived: true }), [state])

  /* 路由过渡：切换时给主内容区重播一次进场动画。
     用 ref 移除/重加 class 来强制重播，不销毁 DOM 节点，避免闪烁。 */
  const contentRef = useRef<HTMLElement>(null)
  const firstRender = useRef(true)
  useLayoutEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    const el = contentRef.current
    if (!el) return
    el.classList.remove('page-enter')
    // 强制重排后重新添加，确保动画重新播放
    void el.offsetWidth
    el.classList.add('page-enter')
  }, [route])

  const routeTitle = {
    dashboard: '总览',
    projects: '全部项目',
    focus: '今日聚焦',
    insights: '数据洞察',
    timeline: '时间线',
    archive: '归档',
    settings: '设置'
  }[route] ?? '总览'

  const pomodoroProjects = state.projects
    .filter((p) => !p.archived && p.status !== 'done')
    .map((p) => ({ id: p.id, name: p.name, color: p.color }))

  /* ---------------------------------------------------------- 渲染 */

  if (hydrateError) {
    return (
      <div className="h-full grid place-items-center px-8" style={{ background: 'var(--bg-base)' }}>
        <div className="w-full max-w-[520px] panel p-6 animate-fade-in">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl grid place-items-center shrink-0" style={{ background: 'color-mix(in srgb, var(--danger) 15%, transparent)', color: 'var(--danger)' }}>
              <Icon.Alert size={18} />
            </div>
            <div className="min-w-0">
              <div className="text-[16px] font-bold">数据暂时无法载入</div>
              <p className="text-[12.5px] t-sub leading-relaxed mt-2">
                为避免空状态覆盖本地文件，OrbitDeck 已暂停自动保存。你的数据文件仍然保留在电脑上。
              </p>
              <div className="text-[11px] t-mute mt-2 break-all user-select rounded-lg px-2.5 py-2" style={{ background: 'var(--bg-base)' }}>
                {hydrateError}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 mt-5 justify-end">
            <button className="btn btn-outline" onClick={() => window.api?.app.quit()}>退出</button>
            <button className="btn btn-primary" onClick={() => setHydrateAttempt((v) => v + 1)}>
              <Icon.Refresh size={14} />
              重新载入
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (!hydrated) {
    return (
      <div className="h-full grid place-items-center" style={{ background: 'var(--bg-base)' }}>
        <div className="flex flex-col items-center gap-3 animate-fade-in">
          <div className="w-9 h-9 rounded-xl animate-pulse" style={{ background: 'var(--accent)' }} />
          <span className="text-[12.5px] t-mute">正在载入 OrbitDeck…</span>
        </div>
      </div>
    )
  }

  return (
    <div
      className="h-full flex flex-col overflow-hidden"
      style={{
        // 云母开启时外壳留 22% 透明，让窗口材质从界面下透出来。
        // 不透明的 --bg-base 会把主进程设的透明窗口盖死 —— 材质等于白开。
        background:
          state.settings.windowMaterial === 'mica'
            ? 'color-mix(in srgb, var(--bg-base) 72%, transparent)'
            : 'var(--bg-base)'
      }}
    >
      <TitleBar
        title={routeTitle}
        subtitle={
          state.projects.length
            ? `${state.projects.filter((p) => !p.archived).length} 个项目 · ${todayTasks(state).length} 项待办`
            : undefined
        }
        maximized={maximized}
        onMinimize={() => window.api?.win.minimize()}
        onMaximize={async () => setMaximized(await window.api?.win.maximize())}
        onClose={() => window.api?.win.close()}
        right={
          <>
            <Tooltip label="搜索与命令" shortcut="Ctrl K">
              <button className="btn-icon" onClick={() => setPaletteOpen(true)}>
                <Icon.Search size={15} />
              </button>
            </Tooltip>
            <Tooltip label="新建项目" shortcut="Ctrl N">
              <button className="btn-icon" onClick={createProject}>
                <Icon.Plus size={16} />
              </button>
            </Tooltip>
            <Tooltip label="番茄钟" shortcut="Ctrl 3">
              <button
                className={`btn-icon ${route === 'focus' ? 'active' : ''}`}
                onClick={() => setRoute('focus')}
              >
                <Icon.Timer size={15} />
              </button>
            </Tooltip>
            <Tooltip label={state.settings.theme === 'dark' ? '浅色' : '深色'}>
              <button
                className="btn-icon"
                onClick={() =>
                  dispatch({
                    type: 'SETTINGS',
                    patch: { theme: state.settings.theme === 'dark' ? 'light' : 'dark' }
                  })
                }
              >
                {state.settings.theme === 'dark' ? <Icon.Sun size={15} /> : <Icon.Moon size={15} />}
              </button>
            </Tooltip>
          </>
        }
      />

      <div className="flex-1 flex overflow-hidden relative">
        <Sidebar
          state={state}
          route={route}
          statusFilter={projStatus}
          onRoute={(nextRoute) => {
            setRoute(nextRoute)
            if (nextRoute === 'projects') setProjStatus('all')
          }}
          onFilterStatus={(s) => {
            setRoute('projects')
            setProjStatus(s)
          }}
          onNew={createProject}
          onOpenPalette={() => setPaletteOpen(true)}
          onToggleTheme={() =>
            dispatch({ type: 'SETTINGS', patch: { theme: state.settings.theme === 'dark' ? 'light' : 'dark' } })
          }
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
        />

        <main ref={contentRef} className="flex-1 overflow-hidden flex flex-col min-w-0">
          {route === 'dashboard' && (
            <div className="scroll-area flex-1">
              <Dashboard
                state={state}
                recoverable={recoverable}
                onRecover={restoreData}
                onOpenProject={(id) => setDetailId(id)}
                onNewProject={createProject}
                onTaskToggle={toggleTask}
                onTaskUpdate={updateTask}
                onNavigateProjects={() => setRoute('projects')}
                onViewAllFocus={() => setRoute('focus')}
              />
            </div>
          )}

          {(route === 'projects' || route === 'timeline') && (
            <ProjectsPage
              state={state}
              view={route === 'timeline' ? 'timeline' : state.settings.view}
              onView={(v) => {
                setRoute(v === 'timeline' ? 'timeline' : 'projects')
                dispatch({ type: 'SETTINGS', patch: { view: v } })
              }}
              onOpen={(id) => setDetailId(id)}
              onToggleStar={toggleStar}
              onTogglePin={togglePin}
              onStatus={setStatus}
              onProgress={setProgress}
              onTaskToggle={toggleTask}
              menuFor={menuFor}
              query={projQuery}
              onQuery={setProjQuery}
              statusFilter={projStatus}
              onStatusFilter={setProjStatus}
              tagFilter={projTags}
              onTagFilter={setProjTags}
            />
          )}

          {route === 'focus' && (
            <div className="contents">
            <FocusPage
              state={state}
              onOpenProject={(id) => setDetailId(id)}
              onTaskToggle={toggleTask}
              onTaskUpdate={updateTask}
              onNewProject={createProject}
              pomodoro={
                <Pomodoro
                  state={pomodoro}
                  cfg={state.settings.pomodoro}
                  projects={pomodoroProjects}
                  onChange={setPomodoro}
                  onFocusStart={(pid) => {
                    const p = state.projects.find((x) => x.id === pid)
                    if (p) {
                      dispatch({ type: 'LOG_ADD', log: newLog(p.id, 'note', '开始一次番茄钟专注') })
                    }
                  }}
                />
              }
            />
            </div>
          )}

          {route === 'insights' && (
            <div className="contents">
              <InsightsPage state={state} onOpenProject={(id) => setDetailId(id)} />
            </div>
          )}

          {route === 'archive' && (
            <div className="contents">
            <ArchivePage
              state={state}
              onOpen={(id) => setDetailId(id)}
              onRestore={(id) => {
                dispatch({ type: 'PROJECT_UPDATE', id, patch: { archived: false } })
                toast('success', '项目已恢复')
              }}
              onDelete={(id) => {
                const p = state.projects.find((x) => x.id === id)
                dispatch({ type: 'PROJECT_DELETE', id })
                if (p) toast('success', `已永久删除「${p.name}」`)
              }}
            />
            </div>
          )}

          {route === 'settings' && (
            <div className="contents">
            <SettingsPage
              state={state}
              appInfo={appInfo}
              onSettings={(patch) => dispatch({ type: 'SETTINGS', patch })}
              onExport={exportData}
              onImport={importData}
              onBackup={backup}
              onReset={resetAll}
              onClearLogs={clearLogs}
              onShortcuts={() => setShortcutsOpen(true)}
            />
            </div>
          )}
        </main>
      </div>

      {/* 项目详情抽屉 */}
      {detailProject && (
        <ProjectDrawer
          project={detailProject}
          tasks={detailTasks}
          logs={detailLogs}
          onClose={() => setDetailId(null)}
          onEdit={() => setEditingId(detailProject.id)}
          onStatus={(s) => setStatus(detailProject.id, s)}
          onProgress={(v) => setProgress(detailProject.id, v)}
          onTaskCreate={(title) => createTask(detailProject.id, title)}
          onTaskUpdate={updateTask}
          onTaskDelete={deleteTask}
          onNoteAdd={(text) => {
            dispatch({ type: 'LOG_ADD', log: newLog(detailProject.id, 'note', text) })
            toast('success', '已记录')
          }}
          onLogAdd={(text) =>
            dispatch({ type: 'LOG_ADD', log: newLog(detailProject.id, 'note', text) })
          }
          onOpenPath={() => window.api?.app.openPath(detailProject.path)}
          onOpenExternal={(url) => window.api?.app.openExternal(url)}
        />
      )}

      {/* 项目表单 */}
      {editingProject && (
        <ProjectForm
          open={!!editingProject}
          project={editingProject}
          onClose={() => setEditingId(null)}
          onSave={(patch) => saveProject(editingProject.id, patch)}
          onDelete={() => {
            setConfirmDelete(editingProject)
            setEditingId(null)
          }}
          onDuplicate={() => {
            duplicateProject(editingProject.id)
            setEditingId(null)
          }}
          onReveal={() => window.api?.app.revealPath(editingProject.path)}
        />
      )}

      {/* 命令面板 */}
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        state={state}
        commands={commands}
      />

      {/* 拖放文件夹 → 新建项目 的可视反馈 */}
      {dropActive && (
        <div
          className="fixed inset-0 z-[220] pointer-events-none grid place-items-center"
          style={{ background: 'color-mix(in srgb, var(--bg-base) 52%, transparent)' }}
        >
          <div
            className="panel rounded-2xl px-9 py-7 text-center shadow-lift"
            style={{ border: '1.5px dashed var(--accent)' }}
          >
            <div className="text-[22px] mb-2">📁</div>
            <div className="text-[13.5px] font-bold" style={{ color: 'var(--text)' }}>
              松开鼠标，从文件夹创建项目
            </div>
            <p className="text-[11px] t-mute mt-1.5">路径自动填好 · 一次可以拖多个</p>
          </div>
        </div>
      )}

      {/* 快速记录浮层 */}
      <QuickAdd
        state={state}
        open={quickAddOpen}
        initialTitle={quickAddSeed}
        onClose={() => {
          setQuickAddOpen(false)
          setQuickAddSeed(undefined)
        }}
        onCreate={(projectId, title, description) => {
          createTask(projectId, title)
          if (description) {
            const t = state.tasks.find((x) => x.title === title)
            if (t) updateTask(t.id, { description })
          }
          toast('success', `已记下「${title}」`)
        }}
      />

      {/* 快捷键 */}
      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

      {/* 删除确认 */}
      <Confirm
        open={!!confirmDelete}
        title="删除项目？"
        message={`将永久删除「${confirmDelete?.name}」及其全部 ${state.tasks.filter((t) => t.projectId === confirmDelete?.id).length} 条任务与动态记录，此操作不可撤销。`}
        confirmText="永久删除"
        danger
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (confirmDelete) deleteProject(confirmDelete)
          setConfirmDelete(null)
        }}
      />

      {/* 导入确认 */}
      <Modal
        open={!!pendingImport}
        onClose={() => setPendingImport(null)}
        title="导入数据"
        subtitle={`来自 ${pendingImport?.name}`}
        width={470}
        icon={<Icon.Upload size={18} />}
        footer={
          <>
            <button className="btn btn-ghost mr-auto" onClick={() => setPendingImport(null)}>
              取消
            </button>
            <button className="btn btn-outline" onClick={() => applyImport('merge')}>
              合并导入
            </button>
            <button className="btn btn-danger" onClick={() => applyImport('replace')}>
              覆盖导入
            </button>
          </>
        }
      >
        <div className="space-y-3 text-[13px] leading-relaxed" style={{ color: 'var(--text-2)' }}>
          <div className="flex gap-3">
            <div className="flex-1 rounded-xl p-3" style={{ background: 'var(--bg-panel)', border: '1px solid var(--line)' }}>
              <div className="text-[20px] font-bold t-num" style={{ color: 'var(--accent-fg)' }}>
                {pendingImport?.state.projects.length ?? 0}
              </div>
              <div className="text-[11px] t-mute mt-0.5">个项目</div>
            </div>
            <div className="flex-1 rounded-xl p-3" style={{ background: 'var(--bg-panel)', border: '1px solid var(--line)' }}>
              <div className="text-[20px] font-bold t-num" style={{ color: 'var(--accent-fg)' }}>
                {pendingImport?.state.tasks.length ?? 0}
              </div>
              <div className="text-[11px] t-mute mt-0.5">条任务</div>
            </div>
            <div className="flex-1 rounded-xl p-3" style={{ background: 'var(--bg-panel)', border: '1px solid var(--line)' }}>
              <div className="text-[20px] font-bold t-num" style={{ color: 'var(--accent-fg)' }}>
                {pendingImport?.state.logs.length ?? 0}
              </div>
              <div className="text-[11px] t-mute mt-0.5">条动态</div>
            </div>
          </div>
          <p>
            <b style={{ color: 'var(--text)' }}>覆盖导入</b>：清空当前全部数据，完全恢复为备份内容。
          </p>
          <p>
            <b style={{ color: 'var(--text)' }}>合并导入</b>：保留当前数据，仅追加备份中不存在的项目与标签。
          </p>
        </div>
      </Modal>

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  )
}

/* ================================================================
   快捷键说明
   ================================================================ */

/** 任务栏角标：在渲染进程画好 32px PNG，再交给主进程 setOverlayIcon */
function badgeDataUrl(count: number): string | null {
  if (count <= 0 || typeof document === 'undefined') return null
  const size = 32
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const ctx = c.getContext('2d')
  if (!ctx) return null
  ctx.fillStyle = '#e5484d'
  ctx.beginPath()
  ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,.85)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(size / 2, size / 2, size / 2 - 1, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = '#fff'
  ctx.font = 'bold 17px "Segoe UI", system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(count > 99 ? '99' : String(count), size / 2, size / 2 + 0.5)
  return c.toDataURL('image/png')
}

const SHORTCUTS: { group: string; items: [string, string][] }[] = [
  {
    group: '全局',
    items: [
      ['Ctrl + K', '打开命令面板'],
      ['Ctrl + ⇧ + A', '快速记录任务'],
      ['Ctrl + N', '新建项目'],
      ['Ctrl + B', '立即备份'],
      ['Ctrl + F', '搜索项目'],
      ['/', '快速打开命令面板'],
      ['N', '新建项目'],
      ['?', '显示快捷键'],
      ['Esc', '关闭当前面板']
    ]
  },
  {
    group: '页面导航',
    items: [
      ['Ctrl + 1', '总览'],
      ['Ctrl + 2', '全部项目'],
      ['Ctrl + 3', '今日聚焦'],
      ['Ctrl + 4', '数据洞察'],
      ['Ctrl + 5', '时间线'],
      ['G 然后 D', '总览'],
      ['G 然后 P', '全部项目'],
      ['G 然后 F', '今日聚焦'],
      ['G 然后 I', '数据洞察'],
      ['G 然后 T', '时间线'],
      ['G 然后 A', '归档区'],
      ['G 然后 S', '设置']
    ]
  },
  {
    group: '项目操作',
    items: [
      ['点击卡片', '打开项目详情'],
      ['拖动滑块', '快速调整进度'],
      ['卡片右上角 ★', '收藏项目'],
      ['卡片菜单 → 置顶', '固定到最前'],
      ['菜单 → 归档', '移入归档区']
    ]
  }
]

function ShortcutsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="快捷键一览"
      subtitle="熟练之后，双手不用离开键盘"
      width={620}
      icon={<Icon.Keyboard size={18} />}
      footer={
        <button className="btn btn-primary" onClick={onClose}>
          知道了
        </button>
      }
    >
      <div className="space-y-5">
        {SHORTCUTS.map((g) => (
          <div key={g.group}>
            <div className="t-label mb-2.5">{g.group}</div>
            <div className="grid grid-cols-2 gap-x-5 gap-y-1.5">
              {g.items.map(([key, desc]) => (
                <div key={key} className="flex items-center gap-3">
                  <span className="kbd shrink-0" style={{ minWidth: 68, justifyContent: 'center' }}>
                    {key}
                  </span>
                  <span className="text-[12.5px] t-sub">{desc}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Modal>
  )
}
