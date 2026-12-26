import React, { useMemo, useState, useEffect } from 'react'
import type { AppState, Project, Task, ProjectStatus } from '../types'
import { ACCENTS, PRIORITY_META, STATUS_META, STATUS_TONE } from '../types'
import { Icon } from '../components/icons'
import { ProgressRing, EmptyState, Checkbox, Dropdown } from '../components/ui'
import { StatusPill, ProgressBar } from '../components/ProjectViews'
import { IsoActivity, ProjectPulse } from '../components/IsoActivity'
import { IsoCity } from '../components/IsoCity'
import { RollNumber, RollProgress } from '../components/Motion'
import { TodayReport } from '../components/TodayReport'
import { ProjectCore } from '../components/ProjectCore'
import { TaskItem } from '../components/ProjectDrawer'
import {
  computeStats,
  todayTasks,
  overdueTasks,
  tasksOf,
  projectHealth,
  burndown,
  velocity,
  stalledProjects
} from '../lib/selectors'
import { lastNDays, weekdayLabel, relativeTime, formatDate, todayKey } from '../lib/utils'

/* ================================================================
   统计卡
   ================================================================ */

function MetricCard({
  label,
  value,
  unit,
  sub,
  icon,
  tone = 'var(--accent)',
  onClick
}: {
  label: string
  value: string | number
  unit?: string
  sub?: string
  icon: React.ReactNode
  tone?: string
  onClick?: () => void
}) {
  return (
    <div
      className="panel relative overflow-hidden p-4 card-hover cursor-pointer"
      onClick={onClick}
      role={onClick ? 'button' : undefined}
    >
      <div
        className="absolute -right-6 -top-6 w-24 h-24 rounded-full opacity-[0.07] pointer-events-none"
        style={{ background: `radial-gradient(circle, ${tone}, transparent 70%)` }}
      />
      <div className="flex items-start justify-between relative">
        <div className="min-w-0">
          <div className="text-[11px] font-semibold t-mute mb-1.5 uppercase tracking-wide">{label}</div>
          <div className="flex items-baseline gap-1">
            <span className="text-[26px] font-bold t-num leading-none tracking-tight">{value}</span>
            {unit && <span className="text-[12px] font-semibold t-mute">{unit}</span>}
          </div>
          {sub && <div className="text-[11px] t-mute mt-1.5 truncate">{sub}</div>}
        </div>
        <span
          className="w-9 h-9 rounded-[11px] grid place-items-center shrink-0"
          style={{ background: `color-mix(in srgb, ${tone} 14%, transparent)`, color: tone }}
        >
          {icon}
        </span>
      </div>
    </div>
  )
}

/* ================================================================
   状态分布环图
   ================================================================ */

function DonutChart({
  data,
  size = 168,
  thickness = 20
}: {
  data: { label: string; value: number; color: string }[]
  size?: number
  thickness?: number
}) {
  const total = data.reduce((s, d) => s + d.value, 0)
  const r = (size - thickness) / 2
  const c = 2 * Math.PI * r
  let offset = 0
  const [hover, setHover] = useState<number | null>(null)

  if (total === 0) {
    return (
      <div className="grid place-items-center" style={{ width: size, height: size }}>
        <div className="text-center">
          <div className="text-[26px] font-bold t-num t-mute">0</div>
          <div className="text-[11px] t-mute">个项目</div>
        </div>
      </div>
    )
  }

  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={thickness}
          stroke="currentColor"
          className="text-ink-400 dark:text-white"
          style={{ opacity: 0.08 }}
        />
        {data.map((d, i) => {
          const len = (d.value / total) * c
          const el = (
            <circle
              key={d.label}
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={d.color}
              strokeWidth={hover === i ? thickness + 4 : thickness}
              strokeDasharray={`${len} ${c - len}`}
              strokeDashoffset={-offset}
              strokeLinecap="butt"
              style={{
                transition: 'stroke-width .2s, opacity .2s',
                opacity: hover === null || hover === i ? 1 : 0.35,
                cursor: 'pointer'
              }}
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
            />
          )
          offset += len
          return el
        })}
      </svg>
      <div className="absolute inset-0 grid place-items-center pointer-events-none">
        {hover !== null ? (
          <div className="text-center">
            <div className="text-[22px] font-bold t-num leading-none" style={{ color: data[hover].color }}>
              {data[hover].value}
            </div>
            <div className="text-[10.5px] t-mute mt-0.5">{data[hover].label}</div>
          </div>
        ) : (
          <div className="text-center">
            <div className="text-[24px] font-bold t-num leading-none">{total}</div>
            <div className="text-[10.5px] t-mute mt-0.5">个项目</div>
          </div>
        )}
      </div>
    </div>
  )
}

/* ================================================================
   近 14 日活动柱状图
   ================================================================ */

function ActivityChart({ state }: { state: AppState }) {
  const days = lastNDays(14)
  const taskDone = useMemo(() => {
    const m = new Map<string, number>()
    for (const t of state.tasks) {
      if (t.status === 'done' && t.completedAt) {
        const k = t.completedAt.slice(0, 10)
        m.set(k, (m.get(k) || 0) + 1)
      }
    }
    return m
  }, [state.tasks])

  const logs = useMemo(() => {
    const m = new Map<string, number>()
    for (const l of state.logs) {
      const k = l.at.slice(0, 10)
      m.set(k, (m.get(k) || 0) + 1)
    }
    return m
  }, [state.logs])

  const max = Math.max(1, ...days.map((d) => Math.max(taskDone.get(d) || 0, logs.get(d) || 0)))
  const today = todayKey()

  return (
    <div className="flex items-end gap-[3px] h-[92px]">
      {days.map((d) => {
        const td = taskDone.get(d) || 0
        const lg = logs.get(d) || 0
        const isToday = d === today
        const hDone = (td / max) * 74
        const hLog = (lg / max) * 74
        return (
          <div key={d} className="flex-1 flex flex-col items-center gap-1 group relative">
            <div className="w-full flex items-end justify-center gap-[1.5px]" style={{ height: 76 }}>
              <div
                className="w-[42%] rounded-t-[3px] transition-all duration-300"
                style={{
                  height: Math.max(2, hLog),
                  background: isToday ? 'var(--accent)' : 'color-mix(in srgb, var(--accent) 32%, transparent)',
                  opacity: lg === 0 ? 0.15 : 1
                }}
                title={`${d}　${lg} 条动态`}
              />
              <div
                className="w-[42%] rounded-t-[3px] transition-all duration-300"
                style={{
                  height: Math.max(2, hDone),
                  background: isToday ? 'var(--success)' : 'color-mix(in srgb, var(--success) 34%, transparent)',
                  opacity: td === 0 ? 0.15 : 1
                }}
                title={`${d}　完成 ${td} 个任务`}
              />
            </div>
            <span
              className="text-[9.5px] t-num leading-none"
              style={{ color: isToday ? 'var(--accent-fg)' : 'var(--text-3)', fontWeight: isToday ? 700 : 400 }}
            >
              {weekdayLabel(d)}
            </span>
          </div>
        )
      })}
    </div>
  )
}

/* ================================================================
   燃尽图
   参考 Plane / GitHub Projects 的 Sprint 追踪：
   实际线（已完成）与理想线（匀速达成）对比，一眼看出「能不能按时做完」
   ================================================================ */

function BurndownChart({ state }: { state: AppState }) {
  const data = useMemo(() => burndown(state, 14), [state.tasks, state.projects])
  const W = 100
  const H = 100
  const max = Math.max(1, data.total)
  const x = (i: number) => (i / (data.points.length - 1)) * W
  const y = (v: number) => H - (v / max) * H

  const actualPath = data.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(2)},${y(p.actual).toFixed(2)}`).join(' ')
  const idealPath = data.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(2)},${y(p.ideal).toFixed(2)}`).join(' ')

  // 实际线下方填充渐变
  const areaPath = `${actualPath} L${W},${H} L0,${H} Z`

  if (data.total === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-center">
        <div className="text-[22px] mb-1.5 opacity-40">📉</div>
        <p className="text-[12px] t-mute">还没有进行中的任务</p>
        <p className="text-[11px] t-mute mt-0.5 opacity-70">给项目加几个任务，就能看到推进曲线了</p>
      </div>
    )
  }

  return (
    <div>
      {/* 关键指标条 */}
      <div className="flex items-center gap-4 mb-3 flex-wrap">
        <Metric
          label="剩余工作量"
          value={String(data.remaining)}
          unit="点"
          tone={data.remaining === 0 ? 'var(--success)' : 'var(--accent)'}
        />
        <Metric
          label="区间完成"
          value={String(data.completedInRange)}
          unit="点"
          tone="var(--success)"
        />
        <Metric
          label="预计完成"
          value={data.projectedFinish ? data.projectedFinish.slice(5).replace('-', '/') : '—'}
          tone={data.onTrack ? 'var(--text)' : 'var(--warning)'}
        />
        <div
          className="chip !h-[22px] gap-1.5"
          style={{
            background: data.onTrack ? 'color-mix(in srgb, var(--success) 15%, transparent)' : 'color-mix(in srgb, var(--warning) 15%, transparent)',
            color: data.onTrack ? 'var(--success)' : 'var(--warning)'
          }}
        >
          <span className="text-[11px]">{data.onTrack ? '进度正常' : '略有滞后'}</span>
        </div>
      </div>

      {/* 图表本体 */}
      <div className="relative pl-7 pb-5">
        {/* Y 轴刻度 */}
        <div className="absolute left-0 top-0 bottom-5 flex flex-col justify-between text-[9px] t-num t-mute">
          <span>{max.toFixed(0)}</span>
          <span>{(max / 2).toFixed(0)}</span>
          <span>0</span>
        </div>

        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="w-full h-[104px] overflow-visible">
          <defs>
            <linearGradient id="bd-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.22" />
              <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* 网格线 */}
          {[0, 0.5, 1].map((r) => (
            <line
              key={r}
              x1="0"
              x2={W}
              y1={H * r}
              y2={H * r}
              stroke="var(--line)"
              strokeWidth="0.4"
              vectorEffect="non-scaling-stroke"
            />
          ))}

          {/* 面积填充 */}
          <path d={areaPath} fill="url(#bd-fill)" />

          {/* 理想线（虚线） */}
          <path
            d={idealPath}
            fill="none"
            stroke="var(--text-3)"
            strokeWidth="1.2"
            strokeDasharray="3 3"
            vectorEffect="non-scaling-stroke"
            opacity="0.55"
          />

          {/* 实际线 */}
          <path
            d={actualPath}
            fill="none"
            stroke="var(--accent)"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />

          {/* 末端点 */}
          {data.points.length > 0 && (
            <circle
              cx={x(data.points.length - 1)}
              cy={y(data.points[data.points.length - 1].actual)}
              r="1.8"
              fill="var(--accent)"
              vectorEffect="non-scaling-stroke"
            />
          )}
        </svg>

        {/* X 轴标签：只标首/中/末三点，避免拥挤重叠 */}
        <div className="absolute left-7 right-0 bottom-0 flex items-center justify-between text-[9.5px] t-num t-mute">
          <span>{data.points[0]?.label}</span>
          <span>{data.points[Math.floor(data.points.length / 2)]?.label}</span>
          <span className="font-semibold" style={{ color: 'var(--accent-fg)' }}>
            {data.points[data.points.length - 1]?.label}
          </span>
        </div>
      </div>

      {/* 图例 */}
      <div className="flex items-center gap-4 text-[10.5px] t-mute mt-1">
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-[2px] rounded-full" style={{ background: 'var(--accent)' }} />
          实际推进
        </span>
        <span className="flex items-center gap-1.5">
          <span
            className="w-3 h-[2px] rounded-full"
            style={{ background: 'repeating-linear-gradient(90deg, var(--text-3) 0 3px, transparent 3px 6px)' }}
          />
          理想节奏
        </span>
      </div>
    </div>
  )
}

/* ================================================================
   迭代速度柱状图
   回答「我每周大概能推进多少」——个人开发者的关键基线
   ================================================================ */

function VelocityChart({ state }: { state: AppState }) {
  const data = useMemo(() => velocity(state, 6), [state.tasks])
  const max = Math.max(1, ...data.bars.map((b) => b.count))

  return (
    <div>
      <div className="flex items-baseline gap-3 mb-3">
        <div>
          <span className="text-[22px] font-bold t-num leading-none">{data.avgPerWeek}</span>
          <span className="text-[11px] t-mute ml-1">个 / 周</span>
        </div>
        {data.trend !== 0 && (
          <span
            className="text-[11px] font-semibold"
            style={{ color: data.trend > 0 ? 'var(--success)' : 'var(--warning)' }}
          >
            {data.trend > 0 ? '↑' : '↓'} {Math.abs(data.trend)}%
          </span>
        )}
        <span className="text-[10.5px] t-mute ml-auto">最佳 {data.bestWeek} 个</span>
      </div>

      <div className="flex items-end gap-2 h-[68px]">
        {data.bars.map((b, i) => {
          const h = (b.count / max) * 56
          const isNow = i === data.bars.length - 1
          return (
            <div key={b.weekStart} className="flex-1 flex flex-col items-center gap-1 group relative">
              <span
                className="text-[9.5px] t-num"
                style={{ color: b.count > 0 ? 'var(--text-2)' : 'var(--text-3)' }}
              >
                {b.count || ''}
              </span>
              <div
                className="w-full rounded-t-[4px] transition-all duration-300 [transition-timing-function:var(--ease-out)]"
                style={{
                  height: Math.max(3, h),
                  background: isNow
                    ? 'var(--accent)'
                    : `color-mix(in srgb, var(--accent) ${30 + i * 9}%, transparent)`,
                  opacity: b.count === 0 ? 0.18 : 1
                }}
                title={`${b.label}　完成 ${b.count} 个任务`}
              />
              <span className="text-[9px] t-mute whitespace-nowrap">{b.label}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function Metric({
  label,
  value,
  unit,
  tone
}: {
  label: string
  value: string
  unit?: string
  tone: string
}) {
  return (
    <div>
      <div className="text-[10px] t-mute leading-none mb-1">{label}</div>
      <div className="flex items-baseline gap-0.5">
        <span className="text-[15px] font-bold t-num leading-none" style={{ color: tone }}>
          {value}
        </span>
        {unit && <span className="text-[10px] t-mute">{unit}</span>}
      </div>
    </div>
  )
}

/* ================================================================
   主仪表盘
   ================================================================ */

export function Dashboard({
  state,
  recoverable,
  onRecover,
  onOpenProject,
  onNewProject,
  onTaskToggle,
  onTaskUpdate,
  onNavigateProjects,
  onViewAllFocus
}: {
  state: AppState
  recoverable?: {
    kind: 'main' | 'recovery' | 'backup'
    projects: number
    tasks: number
    logs: number
  } | null
  onRecover?: () => void
  onOpenProject: (id: string) => void
  onNewProject: () => void
  onTaskToggle: (taskId: string) => void
  onTaskUpdate: (id: string, patch: Partial<Task>) => void
  onNavigateProjects: () => void
  onViewAllFocus: () => void
}) {
  const stats = useMemo(() => computeStats(state), [state])
  const today = useMemo(() => todayTasks(state), [state])
  const overdue = useMemo(() => overdueTasks(state), [state])

  const statusData = (Object.keys(STATUS_META) as ProjectStatus[])
    .filter((s) => s !== 'archived' && stats.byStatus[s] > 0)
    .map((s) => ({
      label: STATUS_META[s].label,
      value: stats.byStatus[s],
      color: STATUS_TONE[s]
    }))

  const topProjects = useMemo(
    () =>
      state.projects
        .filter((p) => !p.archived && p.status !== 'done')
        .sort((a, b) => {
          const pr = { urgent: 0, high: 1, medium: 2, low: 3 }
          if (a.priority !== b.priority) return pr[a.priority] - pr[b.priority]
          return b.progress - a.progress
        })
        .slice(0, 5),
    [state.projects]
  )

  const coreProjects = useMemo(
    () => state.projects.filter((project) => !project.archived),
    [state.projects]
  )
  const recentLogs = useMemo(() => state.logs.slice(0, 7), [state.logs])
  const stalled = useMemo(() => stalledProjects(state, 14), [state.projects])
  const [isoDays, setIsoDays] = useState(14)
  const [isoView, setIsoView] = useState<'time' | 'city'>('time')

  const activeTotal = stats.total - stats.archived
  const todayOpen = today.filter((task) => task.status !== 'done').length
  const accentHex =
    state.settings.accent === ('custom' as typeof state.settings.accent)
      ? state.settings.accentCustom
      : ACCENTS[state.settings.accent]?.hex || '#6366f1'
  const heroSummary = overdue.length
    ? `今天有 ${todayOpen} 项待办，其中 ${overdue.length} 项已经逾期。先解开最紧的那个结。`
    : todayOpen > 0
      ? `今天有 ${todayOpen} 项待办，项目仍在自己的轨道上。`
      : '今天没有待办，适合整理方向，或者开始一个新的项目。'

  // 自动化测试钩子：window.__ISO_VIEW__('city') 通过事件总线切视图。
  // 走事件而非直接改 state，是为了不把测试专用 prop 泄进组件签名。
  useEffect(() => {
    const on = (e: Event) => setIsoView((e as CustomEvent<'time' | 'city'>).detail)
    window.addEventListener('orbitdeck:iso-view', on)
    return () => window.removeEventListener('orbitdeck:iso-view', on)
  }, [])

  if (state.projects.length === 0) {
    const recoverySource =
      recoverable?.kind === 'main'
        ? '磁盘主文件'
        : recoverable?.kind === 'recovery'
          ? '自动恢复快照'
          : '最近一次备份'
    const recoveryAction =
      recoverable?.kind === 'main'
        ? '重新载入磁盘数据'
        : `恢复 ${recoverable?.projects || 0} 个项目`
    return (
      <EmptyState
        icon={<Icon.Sparkle size={24} />}
        title="欢迎使用 OrbitDeck"
        description={
          recoverable
            ? `当前页面没有项目，但磁盘上检测到 ${recoverable.projects} 个项目的可恢复数据（${recoverySource}）。可以立即恢复，也可以从新项目开始。`
            : '把所有在做的项目、进度和待办收进一处，彻底告别「不知道自己在干什么」。从新建第一个项目开始。'
        }
        action={
          <div className="flex items-center justify-center gap-2 flex-wrap">
            <button className="btn btn-primary" onClick={onNewProject}>
              <Icon.Plus size={15} />
              新建第一个项目
            </button>
            {recoverable && onRecover && (
              <button className="btn btn-outline" onClick={onRecover}>
                <Icon.Refresh size={14} />
                {recoveryAction}
              </button>
            )}
          </div>
        }
      />
    )
  }

  return (
    <div className="dashboard-page stagger">
      <section className="core-hero" aria-labelledby="core-hero-heading">
        <div className="core-hero__grid">
          <div className="core-hero__copy">
            <div className="core-hero__topline">
              <span className="core-hero__brand">
                <span className="core-hero__brand-mark" />
                PROJECT CORE
              </span>
              <span className="core-hero__date">
                {formatDate(todayKey())}
                <i />
                LIVE
              </span>
            </div>

            <h1 id="core-hero-heading" className="core-hero__title">
              {activeTotal} 个项目，
              <br />
              <span>正在你的视野里<br />运转。</span>
            </h1>

            <p className="core-hero__summary">{heroSummary}</p>

            <div className="core-hero__actions">
              <button type="button" className="core-action core-action--primary" onClick={onViewAllFocus}>
                {overdue.length ? '处理逾期任务' : '进入今日聚焦'}
                <Icon.ChevronRight size={14} />
              </button>
              <button type="button" className="core-action core-action--ghost" onClick={onNavigateProjects}>
                查看全部项目
              </button>
              <button type="button" className="core-action core-action--quiet" onClick={onNewProject}>
                <Icon.Plus size={13} />
                新建
              </button>
            </div>
          </div>

          <div className="core-hero__stage">
            <ProjectCore
              projects={coreProjects}
              accent={accentHex}
              onOpenProject={onOpenProject}
            />
          </div>
        </div>

        <div className="core-rail" aria-label="项目概览">
          <div className="core-metric">
            <span>进行中项目</span>
            <div>
              <strong>{String(stats.activeCount).padStart(2, '0')}</strong>
              <small>/ {activeTotal}</small>
            </div>
            <em>{stats.byStatus.planning} 个规划中 · {stats.byStatus.blocked} 个阻塞</em>
          </div>
          <div className="core-metric">
            <span>平均进度</span>
            <div>
              <strong>{stats.avgProgress}</strong>
              <small>%</small>
            </div>
            <em>{stats.doneCount} 个项目已完成</em>
          </div>
          <div className="core-metric">
            <span>今日待办</span>
            <div>
              <strong>{String(todayOpen).padStart(2, '0')}</strong>
              <small>项</small>
            </div>
            <em className={overdue.length ? 'is-danger' : undefined}>
              {overdue.length ? `${overdue.length} 项已逾期` : '没有逾期任务'}
            </em>
          </div>
          <div className="core-metric">
            <span>近 7 日完成</span>
            <div>
              <strong>{String(stats.velocity7).padStart(2, '0')}</strong>
              <small>项</small>
            </div>
            <em>{stats.streak > 0 ? `连续推进 ${stats.streak} 天` : `30 日累计 ${stats.velocity30} 项`}</em>
          </div>
        </div>
      </section>

      <div className="dashboard-command">
        <section className="panel focus-panel">
          <header className="panel-heading">
            <div className="panel-heading__title">
              <span className="panel-heading__icon">
                <Icon.Target size={14} />
              </span>
              <div>
                <h2>今日聚焦</h2>
                <p>按顺序推进，不来回切换上下文</p>
              </div>
              {overdue.length > 0 && (
                <span className="focus-overdue">
                  <Icon.Alert size={9} />
                  {overdue.length} 逾期
                </span>
              )}
            </div>
            <button type="button" className="panel-link" onClick={onViewAllFocus}>
              查看全部
              <Icon.ChevronRight size={12} />
            </button>
          </header>

          {today.length === 0 ? (
            <div className="focus-empty">
              <span className="focus-empty__orbit" aria-hidden="true" />
              <div className="text-[13px] font-semibold t-sub">今天没有待办任务</div>
              <div className="text-[12px] t-mute mt-1">去项目里添加任务，或享受一个清闲的下午</div>
            </div>
          ) : (
            <div className="focus-tasks scroll-area">
              {today.slice(0, 8).map((task, index) => {
                const project = state.projects.find((item) => item.id === task.projectId)
                return (
                  <div
                    key={task.id}
                    className={`focus-task ${index === 0 ? 'is-next' : ''}`}
                    role={project ? 'button' : undefined}
                    tabIndex={project ? 0 : undefined}
                    onClick={() => project && onOpenProject(project.id)}
                    onKeyDown={(event) => {
                      if (project && (event.key === 'Enter' || event.key === ' ')) {
                        event.preventDefault()
                        onOpenProject(project.id)
                      }
                    }}
                  >
                    <span className="focus-task__index">{String(index + 1).padStart(2, '0')}</span>
                    <Checkbox
                      checked={task.status === 'done'}
                      onChange={() => onTaskToggle(task.id)}
                      size={17}
                    />
                    <div className="focus-task__body">
                      <span className="focus-task__title">{task.title}</span>
                      <span className="focus-task__meta">
                        {index === 0 && <b>下一步</b>}
                        {project?.name || '未归属项目'}
                      </span>
                    </div>
                    {project && (
                      <span
                        className="focus-task__project"
                        style={{
                          color: project.color,
                          borderColor: `color-mix(in srgb, ${project.color} 28%, transparent)`,
                          background: `color-mix(in srgb, ${project.color} 8%, transparent)`
                        }}
                      >
                        {project.name}
                      </span>
                    )}
                    {task.priority !== 'medium' && (
                      <span className={`focus-task__priority ${task.priority === 'urgent' || task.priority === 'high' ? 'is-high' : ''}`}>
                        {PRIORITY_META[task.priority].label}
                      </span>
                    )}
                  </div>
                )
              })}
              {today.length > 8 && (
                <button type="button" onClick={onViewAllFocus} className="focus-more">
                  还有 {today.length - 8} 项待办
                  <Icon.ChevronRight size={12} />
                </button>
              )}
            </div>
          )}
        </section>

        <aside className="panel status-panel">
          <header className="panel-heading">
            <div className="panel-heading__title">
              <div>
                <h2>状态分布</h2>
                <p>{activeTotal} 个项目的当前重心</p>
              </div>
            </div>
          </header>
          <div className="status-panel__chart">
            <DonutChart data={statusData} size={162} thickness={18} />
          </div>
          <div className="status-panel__list">
            {(Object.keys(STATUS_META) as ProjectStatus[])
              .filter((status) => status !== 'archived')
              .map((status) => {
                const count = stats.byStatus[status]
                const pct = activeTotal ? (count / activeTotal) * 100 : 0
                return (
                  <div key={status} className="status-row">
                    <span className={`w-1.5 h-1.5 rounded-full ${STATUS_META[status].dot}`} />
                    <span className="status-row__label">{STATUS_META[status].label}</span>
                    <span className="status-row__track">
                      <span style={{ width: `${pct}%`, background: STATUS_TONE[status] }} />
                    </span>
                    <strong>{count}</strong>
                    <em>{pct.toFixed(0)}%</em>
                  </div>
                )
              })}
          </div>
        </aside>
      </div>

      <section className="panel observatory-panel">
        <header className="panel-heading observatory-heading">
          <div className="panel-heading__title">
            <div>
              <h2>推进全景</h2>
              <p>从时间与结构两个角度，看见项目真正的运动</p>
            </div>
          </div>
          <div className="observatory-controls">
            <div className="segmented">
              {(
                [
                  { key: 'time', label: '时间热力', hint: '哪天在推' },
                  { key: 'city', label: '项目城市', hint: '结构与烂尾' }
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setIsoView(tab.key)}
                  title={tab.hint}
                  className={isoView === tab.key ? 'is-active' : ''}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <div className="segmented segmented--compact">
              {[7, 14, 30].map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => setIsoDays(days)}
                  className={isoDays === days ? 'is-active' : ''}
                >
                  {days} 天
                </button>
              ))}
            </div>
          </div>
        </header>

        <div className="iso-layout">
          <div className="iso-layout__canvas">
            {isoView === 'time' ? (
              <IsoActivity state={state} days={isoDays} height={344} onSelect={onOpenProject} />
            ) : (
              <IsoCity state={state} height={444} onSelect={onNavigateProjects} />
            )}
          </div>
          <aside className="iso-layout__side">
            <h3>{isoView === 'time' ? '项目脉搏' : '烂尾预警'}</h3>
            {isoView === 'time' ? (
              <ProjectPulse state={state} days={isoDays} />
            ) : (
              <CityWatch state={state} />
            )}
          </aside>
        </div>
      </section>

      <section className="panel rhythm-panel">
        <div className="rhythm-cell">
          <header className="panel-heading">
            <div className="panel-heading__title">
              <div>
                <h2>今日战报</h2>
                <p>每一件完成的事都留下痕迹</p>
              </div>
            </div>
          </header>
          <TodayReport state={state} />
        </div>
        <div className="rhythm-cell">
          <header className="panel-heading">
            <div className="panel-heading__title">
              <div>
                <h2>迭代速度</h2>
                <p>关注可持续的节奏，而不是短暂爆发</p>
              </div>
            </div>
            <span className="panel-note">近 6 周</span>
          </header>
          <VelocityChart state={state} />
        </div>
      </section>

      {stalled.length > 0 && (
        <div className="stalled-band">
          <span className="stalled-band__icon">
            <Icon.Clock size={15} />
          </span>
          <div className="stalled-band__body">
            <strong>{stalled.length} 个项目超过两周没有进展</strong>
            <span>
              {stalled.slice(0, 3).map((project) => project.name).join('、')}
              {stalled.length > 3 ? ` 等 ${stalled.length} 个` : ''}
            </span>
          </div>
          <button type="button" onClick={() => onOpenProject(stalled[0].id)}>
            检查一下
            <Icon.ChevronRight size={12} />
          </button>
        </div>
      )}

      <div className="dashboard-lower">
        <section className="panel priorities-panel">
          <header className="panel-heading">
            <div className="panel-heading__title">
              <div>
                <h2>重点推进</h2>
                <p>按优先级与你真正投入的进度排序</p>
              </div>
            </div>
            <button type="button" className="panel-link" onClick={onNavigateProjects}>
              全部项目
              <Icon.ChevronRight size={12} />
            </button>
          </header>
          <div className="priority-list">
            {topProjects.length === 0 ? (
              <p className="text-[12px] t-mute text-center py-6">所有项目都已完成</p>
            ) : (
              topProjects.map((project) => {
                const projectTasks = tasksOf(state, project.id)
                const doneCount = projectTasks.filter((task) => task.status === 'done').length
                const health = projectHealth(project)
                return (
                  <button
                    key={project.id}
                    type="button"
                    className="priority-row"
                    onClick={() => onOpenProject(project.id)}
                  >
                    <ProgressRing value={project.progress} size={38} stroke={4} color={project.color}>
                      <span className="text-[9.5px] font-bold t-num">{project.progress}</span>
                    </ProgressRing>
                    <span className="priority-row__body">
                      <span className="priority-row__title">
                        <span>{project.name}</span>
                        <StatusPill status={project.status} size="sm" />
                      </span>
                      <span className="priority-row__progress">
                        <ProgressBar value={project.progress} color={project.color} height={3.5} />
                        <em>{doneCount}/{projectTasks.length} 任务</em>
                      </span>
                    </span>
                    <span
                      className="priority-row__health"
                      style={{
                        background: `color-mix(in srgb, ${health.tone} 14%, transparent)`,
                        color: health.tone
                      }}
                    >
                      {health.text}
                    </span>
                    <Icon.ChevronRight size={13} className="priority-row__arrow" />
                  </button>
                )
              })
            )}
          </div>
        </section>

        <aside className="panel side-stack">
          <div className="side-stack__block">
            <header className="panel-heading panel-heading--compact">
              <div className="panel-heading__title">
                <div>
                  <h2>近 14 日活动</h2>
                </div>
              </div>
              <div className="activity-legend">
                <span><i style={{ background: 'var(--accent)' }} />动态</span>
                <span><i style={{ background: 'var(--success)' }} />完成</span>
              </div>
            </header>
            <ActivityChart state={state} />
          </div>
          <div className="side-stack__block side-stack__recent">
            <header className="panel-heading panel-heading--compact">
              <div className="panel-heading__title">
                <div>
                  <h2>最近动态</h2>
                </div>
              </div>
            </header>
            <div className="recent-list scroll-area">
              {recentLogs.length === 0 ? (
                <p className="text-[11.5px] t-mute">暂无记录</p>
              ) : (
                recentLogs.map((log) => {
                  const project = state.projects.find((item) => item.id === log.projectId)
                  return (
                    <div key={log.id} className="recent-item">
                      <span
                        className="recent-item__dot"
                        style={{ background: project?.color || 'var(--text-3)' }}
                      />
                      <div className="recent-item__body">
                        <div>{log.text}</div>
                        <span>{relativeTime(log.at)}</span>
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}


/* ============================================================
   烂尾预警（IsoCity 的侧栏）
   ------------------------------------------------------------
   3D 城市负责「空间感」，但真正的判断依据是文字。
   侧栏把 3D 看出来的结论翻译成可执行的判断：
   哪些楼盖到一半停了、哪些只开坑不填、哪些逾期了。
   ============================================================ */

function CityWatch({ state }: { state: AppState }) {
  const issues = useMemo(() => {
    const now = Date.now()
    const list: {
      id: string
      name: string
      color: string
      level: 'high' | 'mid' | 'low'
      reason: string
    }[] = []

    for (const p of state.projects) {
      if (p.archived || p.status === 'done') continue
      const tasks = state.tasks.filter((t) => t.projectId === p.id)
      if (tasks.length === 0) continue
      const done = tasks.filter((t) => t.status === 'done').length
      const stallDays = Math.max(0, Math.floor((now - new Date(p.updatedAt).getTime()) / 86400000))
      const overdue = p.dueDate ? Math.round((new Date(p.dueDate).getTime() - now) / 86400000) : null
      const openRatio = done / tasks.length

      if (overdue !== null && overdue < 0 && openRatio < 1) {
        list.push({
          id: p.id,
          name: p.name,
          color: p.color,
          level: 'high',
          reason: `逾期 ${-overdue} 天，完成 ${Math.round(openRatio * 100)}%`
        })
      } else if (stallDays >= 14) {
        list.push({
          id: p.id,
          name: p.name,
          color: p.color,
          level: 'high',
          reason: `停滞 ${stallDays} 天，还剩 ${tasks.length - done} 项`
        })
      } else if (tasks.length > 4 && openRatio < 0.25) {
        list.push({
          id: p.id,
          name: p.name,
          color: p.color,
          level: 'mid',
          reason: `${tasks.length} 个任务只完成 ${done} 个，注意别只开坑`
        })
      } else if (overdue !== null && overdue <= 3 && openRatio < 0.8) {
        list.push({
          id: p.id,
          name: p.name,
          color: p.color,
          level: 'mid',
          reason: `${overdue === 0 ? '今天' : `${overdue} 天后`}截止，还剩 ${tasks.length - done} 项`
        })
      } else if (openRatio >= 1) {
        list.push({
          id: p.id,
          name: p.name,
          color: p.color,
          level: 'low',
          reason: `全部完成 ${tasks.length} 项，可归档`
        })
      }
    }

    const rank = { high: 0, mid: 1, low: 2 }
    return list.sort((a, b) => rank[a.level] - rank[b.level])
  }, [state.projects, state.tasks])

  if (issues.length === 0) {
    return (
      <div className="text-[10.5px] t-mute leading-relaxed">
        没有需要处理的烂尾项目。
        <br />
        继续保持。
      </div>
    )
  }

  const tone = (lv: 'high' | 'mid' | 'low') =>
    lv === 'high' ? 'var(--danger)' : lv === 'mid' ? 'var(--warning)' : 'var(--success)'

  return (
    <div className="flex flex-col gap-2">
      {issues.map((it) => (
        <div key={it.id} className="flex gap-1.5 items-start">
          <span
            className="w-1.5 h-1.5 rounded-full mt-[5px] shrink-0"
            style={{ background: tone(it.level) }}
          />
          <div className="min-w-0 flex-1">
            <div className="text-[11.5px] font-medium truncate" style={{ color: 'var(--text)' }}>
              {it.name}
            </div>
            <div className="text-[10px] leading-snug" style={{ color: tone(it.level) }}>
              {it.reason}
            </div>
          </div>
        </div>
      ))}
      <div className="text-[9.5px] t-mute pt-1" style={{ borderTop: '1px solid var(--line)' }}>
        红=要马上处理 · 黄=临近
      </div>
    </div>
  )
}
