export type ProjectStatus = 'planning' | 'active' | 'paused' | 'blocked' | 'done' | 'archived'
export type Priority = 'low' | 'medium' | 'high' | 'urgent'
export type TaskStatus = 'todo' | 'doing' | 'review' | 'done'
export type ViewMode = 'grid' | 'list' | 'board' | 'timeline'

export interface ProjectLink {
  id: string
  label: string
  url: string
}

export interface Project {
  id: string
  name: string
  summary: string
  description: string
  status: ProjectStatus
  priority: Priority
  color: string
  progress: number
  tags: string[]
  stack: string[]
  links: ProjectLink[]
  path: string
  repoUrl: string
  demoUrl: string
  startDate: string | null
  dueDate: string | null
  completedAt: string | null
  starred: boolean
  pinned: boolean
  archived: boolean
  order: number
  estimateHours: number
  loggedHours: number
  createdAt: string
  updatedAt: string
}

export interface SubTask {
  id: string
  title: string
  done: boolean
}

export interface Task {
  id: string
  projectId: string
  title: string
  description: string
  status: TaskStatus
  priority: Priority
  tags: string[]
  dueDate: string | null
  estimateHours: number
  loggedHours: number
  order: number
  subtasks: SubTask[]
  /** 依赖：本任务开始前必须先完成的其他任务 id（去重、已排除自引用） */
  dependsOn: string[]
  createdAt: string
  updatedAt: string
  completedAt: string | null
}

export type LogKind =
  | 'created'
  | 'status'
  | 'progress'
  | 'note'
  | 'task'
  | 'milestone'
  | 'link'
  | 'archived'
  | 'imported'

export interface LogEntry {
  id: string
  projectId: string
  kind: LogKind
  text: string
  from?: string
  to?: string
  value?: number
  at: string
}

export interface Settings {
  theme: 'dark' | 'light'
  accent: AccentName
  accentCustom: string
  view: ViewMode
  density: 'compact' | 'comfortable' | 'spacious'
  firstDayOfWeek: number
  pomodoro: { work: number; shortBreak: number; longBreak: number; rounds: number }
  autoBackup: boolean
  lastBackupAt: string | null
  notifications: boolean
  /** 全局快捷键：其他应用内也可以用 Ctrl+Shift+A 唤起快速记录 */
  globalQuickAdd: boolean
  /** 开机自启（静默启动到托盘） */
  launchAtLogin: boolean
  /** 窗口材质：default = 不透明；mica = Windows 11 云母背景 */
  windowMaterial: 'default' | 'mica'
}

export type AccentName =
  | 'indigo'
  | 'violet'
  | 'fuchsia'
  | 'rose'
  | 'amber'
  | 'emerald'
  | 'sky'
  | 'cyan'

export interface AppState {
  schemaVersion: number
  settings: Settings
  projects: Project[]
  tasks: Task[]
  logs: LogEntry[]
  tags: string[]
  pomodoroState: unknown
  createdAt: string
  updatedAt: string
}

export const STATUS_META: Record<
  ProjectStatus,
  { label: string; dot: string; text: string; bg: string; border: string; soft: string }
> = {
  planning: {
    label: '规划中',
    dot: 'bg-info',
    text: 'text-info',
    bg: 'bg-[var(--info-soft)]',
    border: 'border-[color-mix(in_srgb,var(--info)_28%,transparent)]',
    soft: 'bg-[color-mix(in_srgb,var(--info)_14%,transparent)]'
  },
  active: {
    label: '进行中',
    dot: 'bg-[var(--success)]',
    text: 'text-[var(--success)]',
    bg: 'bg-[color-mix(in_srgb,var(--success)_10%,transparent)]',
    border: 'border-[color-mix(in_srgb,var(--success)_28%,transparent)]',
    soft: 'bg-[color-mix(in_srgb,var(--success)_14%,transparent)]'
  },
  paused: {
    label: '已暂停',
    dot: 'bg-[var(--warning)]',
    text: 'text-[var(--warning)]',
    bg: 'bg-[color-mix(in_srgb,var(--warning)_10%,transparent)]',
    border: 'border-[color-mix(in_srgb,var(--warning)_28%,transparent)]',
    soft: 'bg-[color-mix(in_srgb,var(--warning)_14%,transparent)]'
  },
  blocked: {
    label: '已阻塞',
    dot: 'bg-[var(--danger)]',
    text: 'text-[var(--danger)]',
    bg: 'bg-[var(--danger-soft)]',
    border: 'border-[color-mix(in_srgb,var(--danger)_30%,transparent)]',
    soft: 'bg-[color-mix(in_srgb,var(--danger)_16%,transparent)]'
  },
  done: {
    label: '已完成',
    dot: 'bg-[var(--accent)]',
    text: 'text-accent-fg',
    bg: 'bg-[var(--accent-soft)]',
    border: 'border-[var(--accent-border)]',
    soft: 'bg-[var(--accent-soft)]'
  },
  archived: {
    label: '已归档',
    dot: 'bg-ink-400',
    text: 'text-ink-500 dark:text-ink-400',
    bg: 'bg-ink-500/10',
    border: 'border-ink-500/20',
    soft: 'bg-ink-500/12'
  }
}

/**
 * 项目状态 → 展示色调（注入 style / color-mix / SVG 的原始色值）。
 * 与 STATUS_META 的 class 版本互补：class 走 Tailwind，色值走 CSS 变量。
 * done 保留固定紫 —— 语义四色（danger/warning/success/info）没有紫色位，
 * 且紫色已在看板、圆环等多处承载「已完成」的既有心智。
 */
export const STATUS_TONE: Record<ProjectStatus, string> = {
  planning: 'var(--info)',
  active: 'var(--success)',
  paused: 'var(--warning)',
  blocked: 'var(--danger)',
  done: '#8b5cf6',
  archived: 'var(--text-3)'
}

export const TASK_STATUS_META: Record<
  TaskStatus,
  { label: string; dot: string; text: string; color: string }
> = {
  // dot/text 走 Tailwind class；color 是可直接注入 style / color-mix / SVG 的原始色值
  todo: { label: '待开始', dot: 'bg-ink-300 dark:bg-ink-600', text: 'text-ink-500 dark:text-ink-400', color: 'var(--text-3)' },
  doing: { label: '进行中', dot: 'bg-accent', text: 'text-accent', color: 'var(--accent)' },
  review: { label: '待验收', dot: 'bg-warning', text: 'text-warning', color: 'var(--warning)' },
  done: { label: '已完成', dot: 'bg-success', text: 'text-success', color: 'var(--success)' }
}

export const PRIORITY_META: Record<
  Priority,
  { label: string; text: string; bg: string; color: string; bars: number }
> = {
  // 与状态色同一套变量体系：深浅主题自动切换，不再用 Tailwind 固定原色
  urgent: { label: '紧急', text: 'text-danger', bg: 'bg-danger', color: 'var(--danger)', bars: 4 },
  high: { label: '高', text: 'text-attention', bg: 'bg-attention', color: 'var(--attention)', bars: 3 },
  medium: { label: '中', text: 'text-warning', bg: 'bg-warning', color: 'var(--warning)', bars: 2 },
  low: { label: '低', text: 'text-ink-500 dark:text-ink-400', bg: 'bg-ink-400', color: 'var(--text-3)', bars: 1 }
}

export const ACCENTS: Record<
  AccentName,
  { name: AccentName; label: string; base: string; soft: string; fg: string; hex: string }
> = {
  indigo: { name: 'indigo', label: '靛蓝', base: '#6366f1', soft: 'rgba(99,102,241,.14)', fg: '#a5b4fc', hex: '#6366f1' },
  violet: { name: 'violet', label: '紫罗兰', base: '#8b5cf6', soft: 'rgba(139,92,246,.14)', fg: '#c4b5fd', hex: '#8b5cf6' },
  fuchsia: { name: 'fuchsia', label: '品红', base: '#d946ef', soft: 'rgba(217,70,239,.14)', fg: '#f0abfc', hex: '#d946ef' },
  rose: { name: 'rose', label: '玫瑰', base: '#f43f5e', soft: 'rgba(244,63,94,.14)', fg: '#fda4af', hex: '#f43f5e' },
  amber: { name: 'amber', label: '琥珀', base: '#f59e0b', soft: 'rgba(245,158,11,.14)', fg: '#fcd34d', hex: '#f59e0b' },
  emerald: { name: 'emerald', label: '翡翠', base: '#10b981', soft: 'rgba(16,185,129,.14)', fg: '#6ee7b7', hex: '#10b981' },
  sky: { name: 'sky', label: '天青', base: '#0ea5e9', soft: 'rgba(14,165,233,.14)', fg: '#7dd3fc', hex: '#0ea5e9' },
  cyan: { name: 'cyan', label: '青碧', base: '#06b6d4', soft: 'rgba(6,182,212,.14)', fg: '#67e8f9', hex: '#06b6d4' }
}

/**
 * 项目配色（分类色板）
 *
 * 设计原则（对比旧的「Tailwind 彩虹」）：
 * 1. **明度分层** —— 不是 12 个同等亮度的色相堆在一起，而是分亮/中/暗三档，
 *    同屏多个项目时层次立刻出来。
 * 2. **色相分组** —— 蓝紫 → 青 → 琥珀 → 品红 → 绿 冷暖交替，相邻色相拉开距离，
 *    避免"紫配绿"这种刺眼组合。
 * 3. **与主题呼应** —— 主色系偏向品牌靛蓝(#6366f1)，深浅主题下都协调。
 */
export const PROJECT_COLORS = [
  '#818cf8', // 靛蓝（品牌主色，最亮）
  '#22d3ee', // 青（亮，冷）
  '#fbbf24', // 琥珀（亮，暖）
  '#f472b6', // 品红（中）
  '#34d399', // 翠绿（中）
  '#a78bfa', // 紫罗兰（中，暗）
  '#38bdf8', // 天蓝（中，暗）
  '#fb923c', // 橘（中，暗）
  '#4ade80', // 浅绿（亮）
  '#e879f9', // 紫粉（亮）
  '#2dd4bf', // 蓝绿（暗）
  '#94a3b8' // 石板灰（中性兜底）
]

export const STACK_PRESETS = [
  'React',
  'Vue',
  'Next.js',
  'Vite',
  'TypeScript',
  'Java',
  'Spring Boot',
  'Python',
  'FastAPI',
  'Flask',
  'Go',
  'Rust',
  'Node.js',
  'MySQL',
  'Redis',
  'PostgreSQL',
  'MongoDB',
  'Docker',
  'K8s',
  'Tailwind',
  'Electron',
  'PyTorch',
  'TensorFlow',
  'YOLO',
  'Flutter',
  'Unity',
  '微信小程序',
  'HarmonyOS'
]

export const DEFAULT_TAGS = [
  '作品集',
  '毕设',
  '课程设计',
  '竞赛',
  '练手',
  '待重构',
  '已上线',
  '商业化',
  '团队协作',
  '个人项目'
]
