import type { AppState, Project, Task, Priority, ProjectStatus } from '../types'
import { STATUS_META } from '../types'
import { todayKey, daysBetween, parseDate, dueHealth, lastNDays, toCSV } from './utils'

/* ------------------------------------------------------------ 项目集合 */

export function visibleProjects(state: AppState, opts: { includeArchived: boolean }): Project[] {
  return state.projects
    .filter((p) => (opts.includeArchived ? true : !p.archived))
    .sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1
      if (a.starred !== b.starred) return a.starred ? -1 : 1
      return a.order - b.order
    })
}

export function tasksOf(state: AppState, projectId: string): Task[] {
  return state.tasks.filter((t) => t.projectId === projectId).sort((a, b) => a.order - b.order)
}

export function activeTasks(state: AppState, projectId: string): Task[] {
  return tasksOf(state, projectId).filter((t) => t.status !== 'done')
}

/* --------------------------------------------------------------- 统计 */

export interface Stats {
  total: number
  archived: number
  byStatus: Record<ProjectStatus, number>
  starred: number
  pinned: number
  activeCount: number
  doneCount: number
  avgProgress: number
  taskTotal: number
  taskDone: number
  taskOverdue: number
  taskDueToday: number
  taskDoing: number
  overdueProjects: number
  dueSoonProjects: number
  totalEstimate: number
  totalLogged: number
  completionRate: number
  velocity7: number
  velocity30: number
  streak: number
  busiestDay: { day: string; count: number }
}

export function computeStats(state: AppState): Stats {
  const live = state.projects.filter((p) => !p.archived)
  const byStatus: Record<ProjectStatus, number> = {
    planning: 0,
    active: 0,
    paused: 0,
    blocked: 0,
    done: 0,
    archived: 0
  }
  let progressSum = 0
  let overdueProjects = 0
  let dueSoonProjects = 0
  let totalEstimate = 0
  let totalLogged = 0

  for (const p of state.projects) {
    byStatus[p.status] += 1
    if (p.archived) continue
    progressSum += p.progress
    totalEstimate += p.estimateHours
    totalLogged += p.loggedHours
    const h = dueHealth(p.dueDate, p.status)
    if (h === 'overdue') overdueProjects += 1
    if (h === 'soon' || h === 'today') dueSoonProjects += 1
  }

  const liveCount = live.length || 1
  let taskDone = 0
  let taskOverdue = 0
  let taskDueToday = 0
  let taskDoing = 0
  const today = todayKey()
  for (const t of state.tasks) {
    if (t.status === 'done') taskDone += 1
    if (t.status === 'doing') taskDoing += 1
    if (t.dueDate && t.status !== 'done') {
      const key = t.dueDate.slice(0, 10)
      if (key < today) taskOverdue += 1
      else if (key === today) taskDueToday += 1
    }
  }

  // 近 N 日任务完成数（按完成时间）
  const completedByDay = new Map<string, number>()
  for (const t of state.tasks) {
    if (t.status === 'done' && t.completedAt) {
      const k = t.completedAt.slice(0, 10)
      completedByDay.set(k, (completedByDay.get(k) || 0) + 1)
    }
  }
  const velocity7 = lastNDays(7).reduce((s, k) => s + (completedByDay.get(k) || 0), 0)
  const velocity30 = lastNDays(30).reduce((s, k) => s + (completedByDay.get(k) || 0), 0)

  // 连续推进天数：从今天往回数，每天至少有 1 条日志
  const logDays = new Set(state.logs.map((l) => l.at.slice(0, 10)))
  let streak = 0
  for (let i = 0; i < 400; i++) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    if (logDays.has(todayKey(d))) streak += 1
    else if (i > 0) break
    else continue
  }

  const last14 = lastNDays(14)
  let busiest = { day: last14[0], count: 0 }
  const dailyLogs = new Map<string, number>()
  for (const l of state.logs) {
    const k = l.at.slice(0, 10)
    dailyLogs.set(k, (dailyLogs.get(k) || 0) + 1)
  }
  for (const d of last14) {
    const c = dailyLogs.get(d) || 0
    if (c > busiest.count) busiest = { day: d, count: c }
  }

  return {
    total: state.projects.length,
    archived: byStatus.archived,
    byStatus,
    starred: state.projects.filter((p) => p.starred && !p.archived).length,
    pinned: state.projects.filter((p) => p.pinned && !p.archived).length,
    activeCount: live.filter((p) => p.status === 'active').length,
    doneCount: live.filter((p) => p.status === 'done').length,
    avgProgress: Math.round(progressSum / liveCount),
    taskTotal: state.tasks.length,
    taskDone,
    taskOverdue,
    taskDueToday,
    taskDoing,
    overdueProjects,
    dueSoonProjects,
    totalEstimate,
    totalLogged,
    completionRate: state.tasks.length ? Math.round((taskDone / state.tasks.length) * 100) : 0,
    velocity7,
    velocity30,
    streak,
    busiestDay: busiest
  }
}

/* --------------------------------------------------------- 今日聚焦 */

export function todayTasks(state: AppState): Task[] {
  const today = todayKey()
  return state.tasks
    .filter((t) => {
      if (t.status === 'done') return false
      const proj = state.projects.find((p) => p.id === t.projectId)
      if (!proj || proj.archived) return false
      if (!t.dueDate) return t.status === 'doing'
      return t.dueDate.slice(0, 10) <= addDays(today, 2)
    })
    .sort((a, b) => {
      const pa = { urgent: 0, high: 1, medium: 2, low: 3 }[a.priority]
      const pb = { urgent: 0, high: 1, medium: 2, low: 3 }[b.priority]
      if (pa !== pb) return pa - pb
      const da = a.dueDate || '9999'
      const db = b.dueDate || '9999'
      return da < db ? -1 : da > db ? 1 : 0
    })
}

export function overdueTasks(state: AppState): Task[] {
  const today = todayKey()
  return state.tasks
    .filter((t) => t.status !== 'done' && t.dueDate && t.dueDate.slice(0, 10) < today)
    .sort((a, b) => (a.dueDate! < b.dueDate! ? -1 : 1))
}

function addDays(key: string, n: number): string {
  const [y, m, d] = key.split('-').map(Number)
  const dt = new Date(y, m - 1, d + n)
  return todayKey(dt)
}

/* ---------------------------------------------------------
   燃尽图与迭代速度
   参考 Plane / GitHub Projects 的 Sprint 追踪思路。
   燃尽图回答「按当前速度，本迭代能做完吗」，
   速度统计回答「我每个迭代实际能完成多少」。
   --------------------------------------------------------- */

/** 单个任务的工作量权重：子任务优先，用子任务完成度折算 */
export function taskWeight(t: Task): number {
  if (t.subtasks.length) {
    const doneSubs = t.subtasks.filter((s) => s.done).length
    return doneSubs / t.subtasks.length
  }
  // 无子任务时用预估工时估算，无工时则算 1
  return Math.max(0, Math.min(1, t.estimateHours > 0 ? t.estimateHours / 8 : 1))
}

/**
 * 计算燃尽图数据。
 * 区间默认取最近 14 天，理想线从「当前剩余量」线性降到 0。
 * 实际线按每天的真实完成量递减，理想线反映应有进度。
 */
export function burndown(
  state: AppState,
  days = 14
): {
  points: { date: string; label: string; actual: number; ideal: number; remaining: number }[]
  total: number
  remaining: number
  completedInRange: number
  projectedFinish: string | null
  onTrack: boolean
} {
  const today = todayKey()
  const dayKeys: string[] = []
  for (let i = days - 1; i >= 0; i--) dayKeys.push(addDays(today, -i))

  // 区间内所有未归档项目的任务（排除区间开始前就已完成的任务）
  const startKey = dayKeys[0]
  const scoped = state.tasks.filter((t) => {
    const p = state.projects.find((x) => x.id === t.projectId)
    return p && !p.archived
  })

  // 每个任务在每天结束时的「已折算完成度」
  // 注：区间开始前已完成的任务不计入本区间工作量（避免历史债务拉低曲线）

  // 每日完成量（用于柱状图）与累计完成
  const perDayDone: Record<string, number> = {}
  for (const t of scoped) {
    if (t.status === 'done' && t.completedAt) {
      const k = t.completedAt.slice(0, 10)
      if (dayKeys.includes(k)) {
        perDayDone[k] = (perDayDone[k] || 0) + taskWeight(t)
      }
    }
  }

  // 总量 = 区间内所有任务的权重和
  const totalAll = scoped.reduce((sum, t) => {
    if (t.status === 'done' && t.completedAt && t.completedAt.slice(0, 10) < startKey) return sum
    return sum + taskWeight(t)
  }, 0)

  const points: {
    date: string
    label: string
    actual: number
    ideal: number
    remaining: number
  }[] = []

  let cumDone = 0
  dayKeys.forEach((k, i) => {
    // 当日实际完成量（子任务按任务计 1 次，避免重复累加）
    const dayDone = perDayDone[k] || 0
    cumDone += dayDone
    const actual = Math.min(totalAll, cumDone)
    const remaining = Math.max(0, totalAll - actual)
    // 理想线：假设匀速完成
    const idealRatio = (i + 1) / days
    const ideal = totalAll * (1 - idealRatio)
    points.push({
      date: k,
      label: k.slice(5).replace('-', '/'),
      actual: Math.round(actual * 10) / 10,
      ideal: Math.round(ideal * 10) / 10,
      remaining: Math.round(remaining * 10) / 10
    })
  })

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

  return {
    points,
    total: Math.round(totalAll * 10) / 10,
    remaining: Math.round(remainingNow * 10) / 10,
    completedInRange: Math.round(cumDone * 10) / 10,
    projectedFinish,
    onTrack
  }
}

/**
 * 迭代速度：按周聚合完成量，看最近 6 周的产出趋势。
 * 用于回答「我每周大概能推进多少」——是个人开发者的关键基线。
 */
export function velocity(state: AppState, weeks = 6): {
  bars: { label: string; weekStart: string; count: number; hours: number }[]
  avgPerWeek: number
  bestWeek: number
  trend: number
} {
  const today = todayKey()
  const bars: { label: string; weekStart: string; count: number; hours: number }[] = []

  for (let i = weeks - 1; i >= 0; i--) {
    // 以「本周一」为基准往前推
    const [y, m, d] = today.split('-').map(Number)
    const dt = new Date(y, m - 1, d)
    const dow = (dt.getDay() + 6) % 7 // 周一=0
    const monday = new Date(y, m - 1, d - dow - i * 7)
    const sKey = todayKey(monday)
    const eKey = addDays(sKey, 7)

    let count = 0
    let hours = 0
    for (const t of state.tasks) {
      if (t.status !== 'done' || !t.completedAt) continue
      const k = t.completedAt.slice(0, 10)
      if (k >= sKey && k < eKey) {
        count++
        hours += t.loggedHours || t.estimateHours || 0
      }
    }
    bars.push({
      label: i === 0 ? '本周' : `${monday.getMonth() + 1}/${monday.getDate()}`,
      weekStart: sKey,
      count,
      hours: Math.round(hours * 10) / 10
    })
  }

  const counts = bars.map((b) => b.count)
  const avg = counts.reduce((s, n) => s + n, 0) / Math.max(1, counts.length)
  const best = Math.max(0, ...counts)
  // 趋势：后半段均值 vs 前半段均值，正数表示最近更高效
  const half = Math.floor(bars.length / 2)
  const firstHalf = counts.slice(0, half)
  const secondHalf = counts.slice(half)
  const avgFirst = firstHalf.reduce((s, n) => s + n, 0) / Math.max(1, firstHalf.length)
  const avgSecond = secondHalf.reduce((s, n) => s + n, 0) / Math.max(1, secondHalf.length)
  const trend = avgFirst > 0 ? ((avgSecond - avgFirst) / avgFirst) * 100 : 0

  return {
    bars,
    avgPerWeek: Math.round(avg * 10) / 10,
    bestWeek: best,
    trend: Math.round(trend)
  }
}

/**
 * 停滞检测：找出「本该在动但很久没动」的项目。
 * 参考 Leantime 的目标对齐思路——把注意力指向真正需要动的地方。
 */
export function stalledProjects(state: AppState, thresholdDays = 14): Project[] {
  const today = todayKey()
  return state.projects
    .filter((p) => {
      if (p.archived || p.status === 'done') return false
      const updated = (p.updatedAt || p.createdAt || '').slice(0, 10)
      if (!updated) return false
      return diffDays(updated, today) >= thresholdDays
    })
    .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))
}

function diffDays(a: string, b: string): number {
  const [ay, am, ad] = a.split('-').map(Number)
  const [by, bm, bd] = b.split('-').map(Number)
  const t1 = new Date(ay, am - 1, ad).getTime()
  const t2 = new Date(by, bm - 1, bd).getTime()
  return Math.round((t2 - t1) / 86400000)
}


/* ------------------------------------------------------------ 健康度 */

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

function daysSince(iso: string): number {
  const d = parseDate(iso)
  if (!d) return 0
  return daysBetween(d, new Date())
}

/* ---------------------------------------------------------- 时间线 */

export interface TimelineItem {
  id: string
  projectId: string
  projectName: string
  color: string
  start: Date
  end: Date
  progress: number
  status: ProjectStatus
  done: boolean
}

/** 生成时间线区间：起止日期，缺失时用创建时间推算 */
export function buildTimeline(state: AppState, rangeDays = 120): { items: TimelineItem[]; start: Date; end: Date } {
  const now = new Date()
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - Math.round(rangeDays * 0.25))
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + Math.round(rangeDays * 0.6))

  const items: TimelineItem[] = []
  for (const p of state.projects) {
    if (p.archived) continue
    const s = parseDate(p.startDate) || parseDate(p.createdAt) || now
    const e = p.status === 'done'
      ? parseDate(p.completedAt) || parseDate(p.dueDate) || now
      : parseDate(p.dueDate) || new Date(s.getTime() + 14 * 86400000)
    if (e < start) e.setTime(start.getTime())
    if (s > end) s.setTime(end.getTime())
    items.push({
      id: p.id,
      projectId: p.id,
      projectName: p.name,
      color: p.color,
      start: s,
      end: e,
      progress: p.progress,
      status: p.status,
      done: p.status === 'done'
    })
  }
  return { items, start, end }
}

/* ------------------------------------------------------------- 导出 */

export function toMarkdown(state: AppState): string {
  const lines: string[] = []
  lines.push('# OrbitDeck 项目总览')
  lines.push('')
  lines.push(`> 导出时间：${new Date().toLocaleString('zh-CN')}　|　项目 ${state.projects.length} 个　|　任务 ${state.tasks.length} 条`)
  lines.push('')

  const order: ProjectStatus[] = ['active', 'blocked', 'planning', 'paused', 'done', 'archived']
  for (const st of order) {
    const group = state.projects.filter((p) => p.status === st)
    if (!group.length) continue
    lines.push(`## ${STATUS_META[st].label}（${group.length}）`)
    lines.push('')
    for (const p of group.sort((a, b) => b.progress - a.progress)) {
      lines.push(`### ${p.name}`)
      lines.push(`- 进度：**${p.progress}%**`)
      if (p.summary) lines.push(`- 简介：${p.summary}`)
      if (p.stack.length) lines.push(`- 技术栈：${p.stack.join('、')}`)
      if (p.tags.length) lines.push(`- 标签：${p.tags.join('、')}`)
      if (p.path) lines.push(`- 本地路径：\`${p.path}\``)
      if (p.repoUrl) lines.push(`- 仓库：${p.repoUrl}`)
      if (p.demoUrl) lines.push(`- 演示：${p.demoUrl}`)
      if (p.dueDate) lines.push(`- 截止：${p.dueDate}`)
      if (p.description) {
        lines.push('')
        lines.push(p.description)
      }
      const ts = tasksOf(state, p.id)
      if (ts.length) {
        lines.push('')
        lines.push('**任务清单**')
        lines.push('')
        for (const t of ts) {
          const mark = t.status === 'done' ? 'x' : ' '
          const due = t.dueDate ? ` @${t.dueDate}` : ''
          const pri = t.priority !== 'medium' ? ` **${t.priority}**` : ''
          lines.push(`- [${mark}] ${t.title}${due}${pri}`)
          for (const s of t.subtasks || []) {
            lines.push(`    - [${s.done ? 'x' : ' '}] ${s.title}`)
          }
        }
      }
      const logs = state.logs.filter((l) => l.projectId === p.id).slice(0, 6)
      if (logs.length) {
        lines.push('')
        lines.push('**最近动态**')
        logs.forEach((l) => lines.push(`- ${l.at.slice(0, 16).replace('T', ' ')}　${l.text}`))
      }
      lines.push('')
    }
  }
  return lines.join('\n')
}

export function tasksToCSV(state: AppState): string {
  const rows: (string | number | null)[][] = [
    ['项目', '任务', '状态', '优先级', '标签', '截止日期', '预估(h)', '已投入(h)', '子任务完成', '创建时间', '完成时间']
  ]
  for (const t of state.tasks) {
    const p = state.projects.find((x) => x.id === t.projectId)
    const subs = t.subtasks || []
    rows.push([
      p?.name || '（已删除）',
      t.title,
      t.status,
      t.priority,
      t.tags.join('|'),
      t.dueDate || '',
      t.estimateHours || '',
      t.loggedHours || '',
      subs.length ? `${subs.filter((s) => s.done).length}/${subs.length}` : '',
      t.createdAt.slice(0, 19).replace('T', ' '),
      t.completedAt ? t.completedAt.slice(0, 19).replace('T', ' ') : ''
    ])
  }
  return toCSV(rows)
}

export function projectsToCSV(state: AppState): string {
  const rows: (string | number | null)[][] = [
    ['项目', '状态', '优先级', '进度%', '任务(完成/总)', '技术栈', '标签', '本地路径', '仓库', '截止日期', '创建时间', '更新时间']
  ]
  for (const p of state.projects) {
    const ts = tasksOf(state, p.id)
    const done = ts.filter((t) => t.status === 'done').length
    rows.push([
      p.name,
      p.status,
      p.priority,
      p.progress,
      `${done}/${ts.length}`,
      p.stack.join('|'),
      p.tags.join('|'),
      p.path,
      p.repoUrl,
      p.dueDate || '',
      p.createdAt.slice(0, 10),
      p.updatedAt.slice(0, 10)
    ])
  }
  return toCSV(rows)
}

/* ------------------------------------------------------ 导入校验 */

export function validateImport(raw: string): { ok: boolean; state?: AppState; error?: string; mode?: 'replace' | 'merge' } {
  let parsed: any
  try {
    parsed = JSON.parse(raw)
  } catch (e) {
    return { ok: false, error: '不是合法的 JSON 文件' }
  }
  if (!parsed || typeof parsed !== 'object') return { ok: false, error: '文件结构不正确' }
  if (!Array.isArray(parsed.projects)) {
    return { ok: false, error: '缺少 projects 字段，可能不是 OrbitDeck 备份' }
  }
  const mode: 'replace' | 'merge' =
    parsed.__orbitdeckMerge === true || parsed.__devdeckMerge === true ? 'merge' : 'replace'
  const state: AppState = {
    schemaVersion: 1,
    settings: parsed.settings || {},
    projects: parsed.projects,
    tasks: parsed.tasks || [],
    logs: parsed.logs || [],
    tags: parsed.tags || [],
    pomodoroState: parsed.pomodoroState || null,
    createdAt: parsed.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }
  // 补全缺失字段，防止脏数据导致崩溃
  state.projects = state.projects.map((p: any, i: number) => ({
    ...newProjectSafe(p),
    order: typeof p.order === 'number' ? p.order : i
  }))
  state.tasks = state.tasks.map((t: any) => ({ ...taskSafe(t) }))
  return { ok: true, state, mode }
}

import { newProject, newTask } from './store'
function newProjectSafe(p: any) {
  const base = newProject()
  const { id, ...rest } = p || {}
  return { ...base, ...rest, id: id || base.id }
}
function taskSafe(t: any) {
  const base = newTask(t?.projectId || '')
  const { id, ...rest } = t || {}
  return { ...base, ...rest, id: id || base.id, subtasks: Array.isArray(rest.subtasks) ? rest.subtasks : [] }
}

export const PRIORITY_ORDER: Record<Priority, number> = { urgent: 0, high: 1, medium: 2, low: 3 }
