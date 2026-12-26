import type { AppState } from '../types'

export const uid = (prefix = 'id'): string =>
  `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`

export const nowISO = (): string => new Date().toISOString()

export function todayKey(d: Date = new Date()): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function parseDate(value: string | null | undefined): Date | null {
  if (!value) return null
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? null : d
}

export function daysBetween(from: Date, to: Date): number {
  const a = new Date(from.getFullYear(), from.getMonth(), from.getDate()).getTime()
  const b = new Date(to.getFullYear(), to.getMonth(), to.getDate()).getTime()
  return Math.round((b - a) / 86400000)
}

/** 人性化相对时间 */
export function relativeTime(iso: string | null | undefined): string {
  const d = parseDate(iso)
  if (!d) return '—'
  const diff = Date.now() - d.getTime()
  const abs = Math.abs(diff)
  const future = diff < 0
  const mins = Math.round(abs / 60000)
  if (mins < 1) return '刚刚'
  if (mins < 60) return future ? `${mins} 分钟后` : `${mins} 分钟前`
  const hours = Math.round(mins / 60)
  if (hours < 24) return future ? `${hours} 小时后` : `${hours} 小时前`
  const days = Math.round(hours / 24)
  if (days === 1) return future ? '明天' : '昨天'
  if (days < 7) return future ? `${days} 天后` : `${days} 天前`
  if (days < 30) {
    const w = Math.round(days / 7)
    return future ? `${w} 周后` : `${w} 周前`
  }
  const months = Math.round(days / 30)
  if (months < 12) return future ? `${months} 个月后` : `${months} 个月前`
  const y = Math.floor(days / 365)
  return future ? `${y} 年后` : `${y} 年前`
}

export function formatDate(iso: string | null | undefined, withTime = false): string {
  const d = parseDate(iso)
  if (!d) return '未设置'
  const base = `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`
  if (!withTime) return base
  return `${base} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/** 截止日期的健康度：overdue / today / soon / normal / none */
export type DueHealth = 'overdue' | 'today' | 'soon' | 'normal' | 'done' | 'none'

export function dueHealth(due: string | null, status?: string): DueHealth {
  if (status === 'done' || status === 'archived') return 'done'
  if (!due) return 'none'
  const d = parseDate(due)
  if (!d) return 'none'
  const left = daysBetween(new Date(), d)
  if (left < 0) return 'overdue'
  if (left === 0) return 'today'
  if (left <= 3) return 'soon'
  return 'normal'
}

export function dueText(due: string | null, status?: string): string {
  const h = dueHealth(due, status)
  if (h === 'none' || h === 'done') return due ? `完成于 ${formatDate(due)}` : '无截止日期'
  const d = parseDate(due)!
  const left = daysBetween(new Date(), d)
  if (left < 0) return `已逾期 ${Math.abs(left)} 天`
  if (left === 0) return '今天截止'
  if (left === 1) return '明天截止'
  if (left <= 14) return `还剩 ${left} 天`
  return formatDate(due)
}

export function clamp(n: number, min = 0, max = 100): number {
  return Math.min(max, Math.max(min, Math.round(n)))
}

export function slugify(s: string): string {
  return s
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w\u4e00-\u9fa5-]/g, '')
    .slice(0, 40)
}

export function truncate(s: string, n: number): string {
  if (!s) return ''
  return s.length <= n ? s : s.slice(0, n - 1) + '…'
}

/** 供图表使用：取最近 n 天的日期 key（含今天） */
export function lastNDays(n: number): string[] {
  const out: string[] = []
  const now = new Date()
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)
    out.push(todayKey(d))
  }
  return out
}

export function weekdayLabel(key: string): string {
  const [y, m, d] = key.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  return ['日', '一', '二', '三', '四', '五', '六'][date.getDay()]
}

export function deepClone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v))
}

export function emptyState(): AppState {
  const now = nowISO()
  return {
    schemaVersion: 1,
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
      notifications: true,
      globalQuickAdd: false,
      launchAtLogin: false,
      windowMaterial: 'default'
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

/** CSV 转义 */
export function toCSV(rows: (string | number | null)[][]): string {
  return rows
    .map((row) =>
      row
        .map((cell) => {
          const s = cell === null || cell === undefined ? '' : String(cell)
          return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
        })
        .join(',')
    )
    .join('\n')
}
