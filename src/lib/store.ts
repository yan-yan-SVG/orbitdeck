import type {
  AppState,
  Project,
  ProjectStatus,
  Task,
  TaskStatus,
  LogEntry,
  LogKind,
  Priority,
  Settings
} from '../types'
import { uid, nowISO, clamp, emptyState } from './utils'

/* ==================================================================
   Actions
   ================================================================== */

export type Action =
  | { type: 'HYDRATE'; state: AppState }
  | { type: 'PROJECT_CREATE'; project: Project }
  | { type: 'PROJECT_UPDATE'; id: string; patch: Partial<Project> }
  | { type: 'PROJECT_DELETE'; id: string }
  | { type: 'PROJECT_DUPLICATE'; id: string; newId: string }
  | { type: 'PROJECT_STATUS'; id: string; status: ProjectStatus }
  | { type: 'PROJECT_PROGRESS'; id: string; progress: number }
  | { type: 'PROJECTS_REORDER'; ids: string[] }
  | { type: 'TASK_CREATE'; task: Task }
  | { type: 'TASK_UPDATE'; id: string; patch: Partial<Task> }
  | { type: 'TASK_DELETE'; id: string }
  | { type: 'TASK_STATUS'; id: string; status: TaskStatus }
  | { type: 'TASKS_REORDER'; ids: string[] }
  | { type: 'LOG_ADD'; log: LogEntry }
  | { type: 'TAGS_ADD'; tag: string }
  | { type: 'TAGS_MERGE'; tags: string[] }
  | { type: 'TAGS_DELETE'; tag: string }
  | { type: 'SETTINGS'; patch: Partial<Settings> }
  | { type: 'POMODORO'; state: unknown }
  | { type: 'UNPIN_LOGS' }

/* ==================================================================
   Helpers
   ================================================================== */

export function newProject(partial: Partial<Project> = {}): Project {
  const now = nowISO()
  return {
    id: uid('prj'),
    name: '未命名项目',
    summary: '',
    description: '',
    status: 'planning',
    priority: 'medium',
    color: '#6366f1',
    progress: 0,
    tags: [],
    stack: [],
    links: [],
    path: '',
    repoUrl: '',
    demoUrl: '',
    startDate: now.slice(0, 10),
    dueDate: null,
    completedAt: null,
    starred: false,
    pinned: false,
    archived: false,
    order: Date.now(),
    estimateHours: 0,
    loggedHours: 0,
    createdAt: now,
    updatedAt: now,
    ...partial
  }
}

export function newTask(projectId: string, partial: Partial<Task> = {}): Task {
  const now = nowISO()
  return {
    id: uid('tsk'),
    projectId,
    title: '新任务',
    description: '',
    status: 'todo',
    priority: 'medium',
    tags: [],
    dueDate: null,
    estimateHours: 0,
    loggedHours: 0,
    order: Date.now(),
    subtasks: [],
    dependsOn: [],
    createdAt: now,
    updatedAt: now,
    completedAt: null,
    ...partial
  }
}

export function newLog(projectId: string, kind: LogKind, text: string, extra: Partial<LogEntry> = {}): LogEntry {
  return {
    id: uid('log'),
    projectId,
    kind,
    text,
    at: nowISO(),
    ...extra
  }
}

function touch(p: Project, patch: Partial<Project>): Project {
  return { ...p, ...patch, updatedAt: nowISO() }
}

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

/* ==================================================================
   Reducer
   ================================================================== */

const MAX_LOGS = 3000

export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'HYDRATE': {
      // settings 做浅合并：老版本数据缺少新字段（如 globalQuickAdd）时补默认值
      const base = emptyState()
      return {
        ...base,
        ...action.state,
        settings: { ...base.settings, ...(action.state.settings || {}) }
      }
    }

    /* ---------------------------------------------------------- 项目 */
    case 'PROJECT_CREATE':
      return {
        ...state,
        projects: [action.project, ...state.projects],
        logs: [
          newLog(action.project.id, 'created', `创建项目「${action.project.name}」`),
          ...state.logs
        ]
      }

    case 'PROJECT_UPDATE': {
      const prev = state.projects.find((p) => p.id === action.id)
      if (!prev) return state
      const next = touch(prev, action.patch)
      let logs = state.logs

      if (action.patch.name && action.patch.name !== prev.name) {
        logs = [newLog(prev.id, 'note', `重命名为「${action.patch.name}」`), ...logs]
      }
      if (action.patch.progress !== undefined && action.patch.progress !== prev.progress) {
        logs = [
          newLog(prev.id, 'progress', `进度 ${prev.progress}% → ${action.patch.progress}%`, {
            from: String(prev.progress),
            to: String(action.patch.progress),
            value: action.patch.progress
          }),
          ...logs
        ]
      }
      return {
        ...state,
        projects: state.projects.map((p) => (p.id === action.id ? next : p)),
        logs: logs.slice(0, MAX_LOGS)
      }
    }

    case 'PROJECT_DELETE': {
      const p = state.projects.find((x) => x.id === action.id)
      if (!p) return state
      return {
        ...state,
        projects: state.projects.filter((x) => x.id !== action.id),
        tasks: state.tasks.filter((t) => t.projectId !== action.id),
        logs: state.logs.filter((l) => l.projectId !== action.id)
      }
    }

    case 'PROJECT_DUPLICATE': {
      const src = state.projects.find((p) => p.id === action.id)
      if (!src) return state
      const copy: Project = {
        ...src,
        id: action.newId,
        name: `${src.name} 副本`,
        starred: false,
        pinned: false,
        status: 'planning',
        progress: 0,
        order: Date.now(),
        createdAt: nowISO(),
        updatedAt: nowISO()
      }
      return {
        ...state,
        projects: [copy, ...state.projects],
        logs: [newLog(copy.id, 'created', `复制自「${src.name}」`), ...state.logs]
      }
    }

    case 'PROJECT_STATUS': {
      const prev = state.projects.find((p) => p.id === action.id)
      if (!prev || prev.status === action.status) return state
      const patch: Partial<Project> = { status: action.status }
      if (action.status === 'done') {
        patch.progress = 100
        patch.completedAt = nowISO()
      }
      if (prev.status === 'done' && action.status !== 'done') {
        patch.completedAt = null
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

    case 'PROJECT_PROGRESS': {
      const p = state.projects.find((x) => x.id === action.id)
      if (!p) return state
      const v = clamp(action.progress)
      const patch: Partial<Project> = { progress: v }
      if (v >= 100 && p.status !== 'done') {
        patch.status = 'done'
        patch.completedAt = nowISO()
      }
      return {
        ...state,
        projects: state.projects.map((x) => (x.id === action.id ? touch(x, patch) : x)),
        logs: [
          newLog(action.id, 'progress', `进度 ${p.progress}% → ${v}%`, {
            from: String(p.progress),
            to: String(v),
            value: v
          }),
          ...state.logs
        ]
      }
    }

    case 'PROJECTS_REORDER': {
      const map = new Map(action.ids.map((id, i) => [id, i]))
      return {
        ...state,
        projects: state.projects.map((p) => (map.has(p.id) ? { ...p, order: map.get(p.id)! } : p))
      }
    }

    /* ---------------------------------------------------------- 任务 */
    case 'TASK_CREATE':
      return {
        ...state,
        tasks: [action.task, ...state.tasks],
        logs: [
          newLog(action.task.projectId, 'task', `新建任务「${action.task.title}」`, {
            value: 1
          }),
          ...state.logs
        ]
      }

    case 'TASK_UPDATE': {
      const prev = state.tasks.find((t) => t.id === action.id)
      if (!prev) return state
      const patch: Partial<Task> = { ...action.patch, updatedAt: nowISO() }
      if (action.patch.status === 'done' && prev.status !== 'done') {
        patch.completedAt = nowISO()
      }
      if (action.patch.status && action.patch.status !== 'done') {
        patch.completedAt = null
      }

      // 任务更新只影响 updatedAt，绝不能把任务字段写进项目对象
      let projects = state.projects.map((p) =>
        p.id === prev.projectId ? { ...p, updatedAt: nowISO() } : p
      )

      // 项目进度按「已完成任务 + 已完成子任务」占比自动推进
      if (action.patch.subtasks || action.patch.status) {
        const projTasks = state.tasks
          .map((t) => (t.id === action.id ? { ...t, ...patch } as Task : t))
          .filter((t) => t.projectId === prev.projectId)
        const dp = derivedProgress(projTasks)
        const proj = projects.find((p) => p.id === prev.projectId)
        if (dp !== null && proj && proj.progress !== dp) {
          const reachesDone = dp >= 100
          projects = projects.map((p) =>
            p.id === proj.id
              ? touch(p, {
                  progress: dp,
                  // 所有任务完成 → 项目自动完成；项目完成后再改动任务则不再回退状态
                  ...(reachesDone && p.status !== 'done'
                    ? { status: 'done' as const, completedAt: p.completedAt || nowISO() }
                    : {})
                })
              : p
          )
        }
      }
      return {
        ...state,
        tasks: state.tasks.map((t) => (t.id === action.id ? { ...t, ...patch } : t)),
        projects
      }
    }

    case 'TASK_DELETE': {
      const t = state.tasks.find((x) => x.id === action.id)
      if (!t) return state
      return {
        ...state,
        tasks: state.tasks.filter((x) => x.id !== action.id),
        logs: [
          newLog(t.projectId, 'task', `完成任务「${t.title}」`, { value: -1 }),
          ...state.logs
        ]
      }
    }

    case 'TASK_STATUS': {
      const t = state.tasks.find((x) => x.id === action.id)
      if (!t || t.status === action.status) return state
      return reducer(state, {
        type: 'TASK_UPDATE',
        id: action.id,
        patch: { status: action.status }
      })
    }

    case 'TASKS_REORDER': {
      const map = new Map(action.ids.map((id, i) => [id, i]))
      return {
        ...state,
        tasks: state.tasks.map((t) => (map.has(t.id) ? { ...t, order: map.get(t.id)! } : t))
      }
    }

    /* -------------------------------------------------------- 日志/标签 */
    case 'LOG_ADD':
      return { ...state, logs: [action.log, ...state.logs].slice(0, MAX_LOGS) }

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

    case 'TAGS_DELETE':
      return {
        ...state,
        tags: state.tags.filter((t) => t !== action.tag),
        projects: state.projects.map((p) => ({
          ...p,
          tags: p.tags.filter((t) => t !== action.tag)
        })),
        tasks: state.tasks.map((t) => ({
          ...t,
          tags: t.tags.filter((x) => x !== action.tag)
        }))
      }

    /* -------------------------------------------------------- 设置等 */
    case 'SETTINGS':
      return { ...state, settings: { ...state.settings, ...action.patch } }

    case 'POMODORO':
      return { ...state, pomodoroState: action.state }

    case 'UNPIN_LOGS':
      return { ...state, logs: state.logs.map((l) => ({ ...l, pinned: false })) }

    default:
      return state
  }
}

function label(s: ProjectStatus): string {
  return (
    { planning: '规划中', active: '进行中', paused: '已暂停', blocked: '已阻塞', done: '已完成', archived: '已归档' } as Record<
      string,
      string
    >
  )[s] ?? '未知'
}
