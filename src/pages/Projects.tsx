import React, { useEffect, useMemo, useRef, useState } from 'react'
import type { AppState, Project, Task, ProjectStatus, ViewMode, Priority } from '../types'
import { STATUS_META, PRIORITY_META, STATUS_TONE } from '../types'
import { Icon } from '../components/icons'
import { EmptyState, Dropdown, Segmented, ProgressRing, Checkbox, type MenuItem, Tooltip } from '../components/ui'
import { ProjectCard, ProjectRow, ProgressBar, StatusPill, PriorityBars } from '../components/ProjectViews'
import { TaskItem } from '../components/ProjectDrawer'
import { tasksOf, visibleProjects, PRIORITY_ORDER, buildTimeline, projectHealth } from '../lib/selectors'
import { relativeTime, formatDate, daysBetween, parseDate, dueText, truncate } from '../lib/utils'
import { uid } from '../lib/utils'
import { rememberCardOrigin } from '../components/Flip'

type SortKey = 'order' | 'updated' | 'progress' | 'priority' | 'due' | 'name'

/* ================================================================
   项目列表页
   ================================================================ */

export function ProjectsPage({
  state,
  view,
  onView,
  onOpen,
  onToggleStar,
  onTogglePin,
  onStatus,
  onProgress,
  onTaskToggle,
  menuFor,
  initialFilter,
  initialSort,
  query,
  onQuery,
  statusFilter,
  onStatusFilter,
  tagFilter,
  onTagFilter
}: {
  state: AppState
  view: ViewMode
  onView: (v: ViewMode) => void
  onOpen: (id: string) => void
  onToggleStar: (id: string) => void
  onTogglePin: (id: string) => void
  onStatus: (id: string, s: ProjectStatus) => void
  onProgress: (id: string, v: number) => void
  onTaskToggle: (taskId: string) => void
  menuFor: (p: Project) => MenuItem[]
  initialFilter?: ProjectStatus | 'all'
  initialSort?: SortKey
  /** 筛选状态由 App 持有：切换视图（网格/列表/看板/时间线）时保持不变 */
  query: string
  onQuery: (v: string) => void
  statusFilter: ProjectStatus | 'all' | 'starred'
  onStatusFilter: (v: ProjectStatus | 'all' | 'starred') => void
  tagFilter: string[]
  onTagFilter: (v: string[]) => void
}) {
  const [sortKey, setSortKey] = useState<SortKey>(initialSort || 'order')
  const [showFilters, setShowFilters] = useState(false)
  const [draggingId, setDraggingId] = useState<string | null>(null)

  // 兼容旧的 initialFilter 传参：仅在 App 未托管时回退
  const setQuery = onQuery
  const setStatusFilter = onStatusFilter
  const setTagFilter = onTagFilter

  const allTags = useMemo(() => {
    const m = new Map<string, number>()
    for (const p of state.projects) for (const t of p.tags) m.set(t, (m.get(t) || 0) + 1)
    return Array.from(m.entries()).sort((a, b) => b[1] - a[1])
  }, [state.projects])

  const filtered = useMemo(() => {
    let list = visibleProjects(state, { includeArchived: false })
    const q = query.trim().toLowerCase()
    if (q) {
      list = list.filter((p) =>
        [p.name, p.summary, p.description, ...p.tags, ...p.stack]
          .join(' ')
          .toLowerCase()
          .includes(q)
      )
    }
    if (statusFilter === 'starred') list = list.filter((p) => p.starred)
    else if (statusFilter !== 'all') list = list.filter((p) => p.status === statusFilter)
    if (tagFilter.length) list = list.filter((p) => tagFilter.every((t) => p.tags.includes(t)))

    const sorted = [...list]
    switch (sortKey) {
      case 'updated':
        sorted.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        break
      case 'progress':
        sorted.sort((a, b) => b.progress - a.progress)
        break
      case 'priority':
        sorted.sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority])
        break
      case 'due':
        sorted.sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'))
        break
      case 'name':
        sorted.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'))
        break
      default:
        break
    }
    return sorted
  }, [state, query, statusFilter, tagFilter, sortKey])

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: 0, starred: 0 }
    for (const p of visibleProjects(state, { includeArchived: false })) {
      c.all += 1
      if (p.starred) c.starred += 1
      c[p.status] = (c[p.status] || 0) + 1
    }
    return c
  }, [state])

  const activeFilters = (statusFilter !== 'all' ? 1 : 0) + tagFilter.length

  return (
    <div className="flex flex-col h-full projects-page">
      {/* 工具栏 */}
      <div className="shrink-0 px-6 pt-4 pb-3 space-y-3">
        <div className="flex items-center gap-2.5">
          <div className="relative flex-1 max-w-[380px]">
            <Icon.Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--text-3)' }}
            />
            <input
              className="field !pl-9"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索项目名称、技术栈、标签…"
            />
            {query && (
              <button
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 btn-icon !w-5 !h-5"
              >
                <Icon.X size={12} />
              </button>
            )}
          </div>

          <Dropdown
            width={210}
            align="start"
            trigger={({ toggle }) => (
              <button className={`btn btn-outline !h-9 ${activeFilters ? '!border-accent !text-accent' : ''}`} onClick={toggle}>
                <Icon.Filter size={14} />
                筛选
                {activeFilters > 0 && (
                  <span
                    className="text-[10px] font-bold w-4 h-4 grid place-items-center rounded-full t-num"
                    style={{ background: 'var(--accent)', color: '#fff' }}
                  >
                    {activeFilters}
                  </span>
                )}
              </button>
            )}
            items={[
              { id: 'hdr', label: '按状态', disabled: true, separator: true },
              { id: 'all', label: `全部项目（${counts.all}）`, checked: statusFilter === 'all', onSelect: () => setStatusFilter('all') },
              ...(Object.keys(STATUS_META) as ProjectStatus[])
                .filter((s) => s !== 'archived')
                .map((s) => ({
                  id: s,
                  label: `${STATUS_META[s].label}（${counts[s] || 0}）`,
                  checked: statusFilter === s,
                  onSelect: () => setStatusFilter(s)
                })),
              { id: 'star', label: `仅收藏（${counts.starred}）`, checked: statusFilter === 'starred', onSelect: () => setStatusFilter('starred') },
              ...(allTags.length
                ? [
                    { id: 'taghdr', label: '按标签', disabled: true, separator: true },
                    ...allTags.slice(0, 12).map(([t, n]) => ({
                      id: `tag-${t}`,
                      label: `${t}（${n}）`,
                      checked: tagFilter.includes(t),
                      onSelect: () =>
                        setTagFilter(tagFilter.includes(t) ? tagFilter.filter((x) => x !== t) : [...tagFilter, t])
                    }))
                  ]
                : [])
            ]}
          />

          <Dropdown
            width={180}
            align="start"
            trigger={({ toggle }) => (
              <button className="btn btn-outline !h-9" onClick={toggle}>
                <Icon.Sort size={14} />
                {({ order: '自定义', updated: '最近更新', progress: '进度', priority: '优先级', due: '截止日期', name: '名称' } as Record<SortKey, string>)[sortKey]}
              </button>
            )}
            items={([
              ['order', '自定义顺序'],
              ['updated', '最近更新'],
              ['progress', '进度高→低'],
              ['priority', '优先级高→低'],
              ['due', '截止日期近→远'],
              ['name', '名称 A→Z']
            ] as [SortKey, string][]).map(([k, label]) => ({
              id: k,
              label,
              checked: sortKey === k,
              onSelect: () => setSortKey(k)
            }))}
          />

          <div className="flex-1" />

          <Segmented
            size="sm"
            value={view}
            onChange={onView}
            options={[
              { value: 'grid', label: '', icon: <Icon.Grid size={14} /> },
              { value: 'list', label: '', icon: <Icon.List size={14} /> },
              { value: 'board', label: '', icon: <Icon.Board size={14} /> },
              { value: 'timeline', label: '', icon: <Icon.Timeline size={14} /> }
            ]}
          />
        </div>

        {/* 已选标签 */}
        {tagFilter.length > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap animate-fade-in">
            <span className="text-[11px] t-mute">标签筛选：</span>
            {tagFilter.map((t) => (
              <button key={t} className="chip hover:opacity-75" onClick={() => setTagFilter(tagFilter.filter((x) => x !== t))}>
                {t}
                <Icon.X size={9} />
              </button>
            ))}
            <button
              onClick={() => setTagFilter([])}
              className="text-[11px] font-semibold ml-1"
              style={{ color: 'var(--accent-fg)' }}
            >
              清除
            </button>
          </div>
        )}
      </div>

      {/* 内容 */}
      <div className="flex-1 scroll-area px-6 pb-6 projects-content">
        <header className="projects-intro">
          <div className="projects-intro__copy">
            <h1>项目索引</h1>
            <p>在一个视图里看清方向、进度与风险。</p>
          </div>
          <div className="projects-intro__signals" aria-label="项目状态概览">
            <div className="projects-intro__total">
              <strong>{String(counts.all).padStart(2, '0')}</strong>
              <span>全部项目</span>
            </div>
            {(['active', 'blocked', 'planning', 'done'] as ProjectStatus[]).map((status) => (
              <div key={status} className="projects-intro__signal">
                <span className={`w-1.5 h-1.5 rounded-full ${STATUS_META[status].dot}`} />
                <span>{STATUS_META[status].label}</span>
                <strong>{counts[status] || 0}</strong>
              </div>
            ))}
          </div>
        </header>
        {filtered.length === 0 ? (
          <EmptyState
            icon={<Icon.Search size={24} />}
            title={query || activeFilters ? '没有匹配的项目' : '还没有项目'}
            description={
              query || activeFilters
                ? '换个关键词，或清除筛选条件试试'
                : '点击左侧「新建项目」开始记录你的第一个项目'
            }
            action={
              query || activeFilters ? (
                <button
                  className="btn btn-outline"
                  onClick={() => {
                    setQuery('')
                    setStatusFilter('all')
                    setTagFilter([])
                  }}
                >
                  清除筛选
                </button>
              ) : undefined
            }
          />
        ) : view === 'grid' ? (
          <div className="grid gap-4 stagger grid-cols-[repeat(auto-fill,minmax(330px,1fr))] project-grid">
            {filtered.map((p) => (
              <ProjectCard
                key={p.id}
                project={p}
                tasks={tasksOf(state, p.id)}
                onOpen={() => onOpen(p.id)}
                onToggleStar={() => onToggleStar(p.id)}
                onTogglePin={() => onTogglePin(p.id)}
                onStatus={(s) => onStatus(p.id, s)}
                onProgress={(v) => onProgress(p.id, v)}
                onTaskToggle={onTaskToggle}
                menuItems={menuFor(p)}
              />
            ))}
          </div>
        ) : view === 'list' ? (
          <div className="panel overflow-hidden">
            <table className="w-full">
              <thead>
                <tr style={{ background: 'var(--bg-panel-2)', borderBottom: '1px solid var(--line)' }}>
                  {['项目', '状态', '优先级', '进度', '截止', '技术栈', ''].map((h, i) => (
                    <th
                      key={i}
                      className="text-left text-[10.5px] font-bold uppercase tracking-wide t-mute px-2 py-2.5"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => (
                  <ProjectRow
                    key={p.id}
                    project={p}
                    tasks={tasksOf(state, p.id)}
                    onOpen={() => onOpen(p.id)}
                    onToggleStar={() => onToggleStar(p.id)}
                    menuItems={menuFor(p)}
                  />
                ))}
              </tbody>
            </table>
          </div>
        ) : view === 'board' ? (
          <BoardView
            state={state}
            projects={filtered}
            onOpen={onOpen}
            onTaskToggle={onTaskToggle}
          />
        ) : (
          <TimelineView state={state} projects={filtered} onOpen={onOpen} />
        )}

        {filtered.length > 0 && (
          <div className="text-[11.5px] t-mute text-center mt-6 t-num">
            共 {filtered.length} 个项目
            {filtered.length !== counts.all && `（已从 ${counts.all} 个中筛选）`}
          </div>
        )}

        {/* 筛选生效提示：明确告知「切视图不会丢筛选」，这是 GitHub Projects 的核心体验 */}
        {(query.trim() || statusFilter !== 'all' || tagFilter.length > 0) && (
          <div className="flex items-center justify-center gap-2 mt-3">
            <span className="text-[10.5px] t-mute">筛选在所有视图中保持</span>
            <button
              onClick={() => {
                setQuery('')
                setStatusFilter('all')
                setTagFilter([])
              }}
              className="text-[10.5px] font-semibold px-1.5 py-0.5 rounded transition-colors hover:opacity-70"
              style={{ color: 'var(--accent-fg)', background: 'var(--accent-soft)' }}
            >
              清除筛选
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

/* ================================================================
   看板视图
   ================================================================ */

function BoardView({
  state,
  projects,
  onOpen,
  onTaskToggle
}: {
  state: AppState
  projects: Project[]
  onOpen: (id: string) => void
  onTaskToggle: (id: string) => void
}) {
  const columns: ProjectStatus[] = ['planning', 'active', 'paused', 'blocked', 'done']
  // 状态色统一取全局 STATUS_TONE —— 与 Dashboard 圆环同源，避免两处各自维护漂移
  const colors = STATUS_TONE

  return (
    <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))' }}>
      {columns.map((st) => {
        const items = projects.filter((p) => p.status === st)
        const allTasks = items.flatMap((p) => tasksOf(state, p.id))
        const openTasks = allTasks.filter((t) => t.status !== 'done')
        return (
          <div key={st} className="flex flex-col min-w-0">
            <div className="flex items-center gap-2 mb-2.5 px-1">
              <span className="w-2 h-2 rounded-full" style={{ background: colors[st] }} />
              <span className="text-[12px] font-bold">{STATUS_META[st].label}</span>
              <span className="text-[11px] t-mute t-num ml-auto">{items.length}</span>
            </div>
            <div className="flex-1 space-y-2.5 pb-2 min-h-[120px]">
              {items.length === 0 && (
                <div
                  className="rounded-xl h-20 grid place-items-center text-[11.5px] t-mute"
                  style={{ border: '1px dashed var(--line)' }}
                >
                  空
                </div>
              )}
              {items.map((p) => {
                const ts = tasksOf(state, p.id)
                const nextTasks = ts.filter((t) => t.status !== 'done').slice(0, 3)
                return (
                  <div
                    key={p.id}
                    className="panel card-hover p-3 cursor-pointer"
                    onClick={(e) => {
                      // 记录卡片位置供 FLIP 共享元素转场使用（抽屉标题会从卡片位置飞入）
                      rememberCardOrigin(p.id, e.currentTarget as HTMLElement)
                      onOpen(p.id)
                    }}
                  >
                    <div className="flex items-start gap-2 mb-2">
                      <span className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0" style={{ background: p.color }} />
                      <span className="text-[12.5px] font-semibold leading-snug flex-1">{p.name}</span>
                      {p.starred && <Icon.Star size={11} filled style={{ color: 'var(--warning)', flexShrink: 0 }} />}
                    </div>
                    <div className="flex items-center gap-2 mb-2">
                      <div className="flex-1">
                        <ProgressBar value={p.progress} color={p.color} height={3.5} />
                      </div>
                      <span className="text-[10px] font-semibold t-num" style={{ color: p.color }}>
                        {p.progress}%
                      </span>
                    </div>
                    {nextTasks.length > 0 && (
                      <div className="space-y-1 pt-2 border-t" style={{ borderColor: 'var(--line)' }}>
                        {nextTasks.map((t) => (
                          <div key={t.id} className="flex items-center gap-1.5">
                            <Checkbox checked={false} onChange={() => onTaskToggle(t.id)} size={13} />
                            <span className="text-[10.5px] truncate flex-1" style={{ color: 'var(--text-2)' }}>
                              {t.title}
                            </span>
                          </div>
                        ))}
                        {ts.filter((t) => t.status !== 'done').length > 3 && (
                          <div className="text-[10px] t-mute pl-[19px]">
                            还有 {ts.filter((t) => t.status !== 'done').length - 3} 项…
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
            {openTasks.length > 0 && (
              <div className="text-[10.5px] t-mute px-1 pb-1 t-num">
                {openTasks.length} 项待办
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

/* ================================================================
   时间线（甘特）视图
   ================================================================ */

function TimelineView({
  state,
  projects,
  onOpen
}: {
  state: AppState
  projects: Project[]
  onOpen: (id: string) => void
}) {
  const { items, start, end } = useMemo(() => buildTimeline(state, 150), [state])
  const totalDays = Math.max(1, daysBetween(start, end))
  const visible = items.filter((i) => projects.some((p) => p.id === i.projectId))
  const [hover, setHover] = useState<{ x: number; text: string } | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const [chartW, setChartW] = useState(0)

  useEffect(() => {
    const el = listRef.current
    if (!el) return
    const sync = () => setChartW(Math.max(0, el.clientWidth - 240))
    sync()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(sync)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const months = useMemo(() => {
    const out: { label: string; start: number; width: number }[] = []
    let cursor = new Date(start.getFullYear(), start.getMonth(), 1)
    while (cursor < end) {
      const monthStart = cursor < start ? start : cursor
      const monthEnd = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0)
      const from = monthStart < start ? start : monthStart
      const to = monthEnd > end ? end : monthEnd
      const s = Math.max(0, daysBetween(start, from))
      const w = Math.max(0, daysBetween(from, to))
      if (w > 0) out.push({ label: `${cursor.getMonth() + 1}月`, start: s, width: w })
      cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1)
    }
    return out
  }, [start, end])

  const pct = (d: Date) => (daysBetween(start, d) / totalDays) * 100
  const todayPct = pct(new Date())

  return (
    <div className="panel overflow-hidden">
      {/* 表头 */}
      <div className="flex border-b" style={{ borderColor: 'var(--line)' }}>
        <div className="w-[240px] shrink-0 px-4 py-2.5 text-[10.5px] font-bold uppercase tracking-wide t-mute" style={{ background: 'var(--bg-panel-2)' }}>
          项目
        </div>
        <div className="flex-1 relative" style={{ background: 'var(--bg-panel-2)' }}>
          {months.map((m) => (
            <div
              key={m.label + m.start}
              className="absolute top-0 h-full flex items-center text-[10px] font-semibold t-mute"
              style={{
                left: `${(m.start / totalDays) * 100}%`,
                width: `${(m.width / totalDays) * 100}%`,
                borderLeft: '1px solid var(--line)'
              }}
            >
              <span className="pl-2">{m.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* 条目 */}
      <div ref={listRef} className="relative max-h-[560px] scroll-area">
        {/* 今天线 */}
        {todayPct >= 0 && todayPct <= 100 && (
          <div
            className="absolute top-0 bottom-0 z-20 pointer-events-none"
            style={{
              left: `calc(240px + ${todayPct}% * (100% - 240px) / 100)`,
              width: 2,
              background: 'linear-gradient(180deg, var(--danger), color-mix(in srgb, var(--danger) 33%, transparent))'
            }}
          />
        )}

        {visible.length === 0 ? (
          <p className="text-[12px] t-mute text-center py-12">没有可显示的项目</p>
        ) : (
          visible.map((item, idx) => {
            const left = pct(item.start)
            const width = Math.max(1.4, pct(item.end) - left)
            return (
              <div
                key={item.id}
                className="flex items-center transition-colors cursor-pointer group"
                style={{
                  borderBottom: '1px solid var(--line)',
                  background: idx % 2 ? 'transparent' : 'var(--bg-panel-2)',
                  opacity: item.done ? 0.62 : 1
                }}
                onClick={() => onOpen(item.id)}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'var(--bg-hover)'
                  setHover(null)
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = idx % 2 ? 'transparent' : 'var(--bg-panel-2)'
                }}
              >
                <div className="w-[240px] shrink-0 px-4 py-2.5 flex items-center gap-2 min-w-0">
                  <span className="w-1.5 h-6 rounded-full shrink-0" style={{ background: item.color }} />
                  <div className="min-w-0">
                    <div className="text-[12.5px] font-semibold truncate flex items-center gap-1.5">
                      {item.projectName}
                      {item.done && <Icon.Check size={11} style={{ color: 'var(--success)' }} />}
                    </div>
                    <div className="text-[10.5px] t-mute t-num">
                      {formatDate(item.start.toISOString()).slice(5)} → {formatDate(item.end.toISOString()).slice(5)}
                      {item.status === 'active' && ' · 进行中'}
                    </div>
                  </div>
                </div>
                <div className="flex-1 relative h-[42px]">
                  {(() => {
                    const progress = Math.max(0, Math.min(100, item.progress))
                    const barPx = (chartW * width) / 100
                    const labelOutside = chartW > 0 && barPx < 52
                    const outsideLeft = labelOutside && left + width > 86
                    return (
                      <>
                        <div
                          className="absolute top-1/2 -translate-y-1/2 rounded-lg h-[22px] transition-all duration-200 group-hover:h-[26px] overflow-hidden"
                          style={{
                            left: `${left}%`,
                            width: `${width}%`,
                            background: `color-mix(in srgb, ${item.color} 15%, transparent)`,
                            border: `1px solid color-mix(in srgb, ${item.color} 40%, transparent)`
                          }}
                          title={`${item.projectName}　${progress}%`}
                        >
                          <div
                            className="absolute inset-y-0 left-0 rounded-lg"
                            style={{
                              width: progress > 0 ? `max(${progress}%, 4px)` : 0,
                              background: `linear-gradient(90deg, color-mix(in srgb, ${item.color} 52%, transparent), ${item.color})`,
                              boxShadow: progress > 0 ? `0 2px 10px -3px ${item.color}` : 'none'
                            }}
                          />
                          {!labelOutside && (
                            <span
                              className="absolute top-1/2 -translate-y-1/2 left-[3.5px] h-[15px] px-[5px] rounded-full flex items-center text-[9.5px] font-bold t-num text-white"
                              style={{ background: 'rgba(0, 0, 0, 0.36)', boxShadow: '0 1px 2px rgba(0,0,0,.25)' }}
                            >
                              {progress}%
                            </span>
                          )}
                        </div>
                        {labelOutside && (
                          <span
                            className="absolute top-1/2 -translate-y-1/2 text-[10.5px] font-bold t-num whitespace-nowrap"
                            style={
                              outsideLeft
                                ? { right: `calc(${100 - left}% + 7px)`, color: `color-mix(in srgb, ${item.color} 72%, var(--text))` }
                                : { left: `calc(${left + width}% + 7px)`, color: `color-mix(in srgb, ${item.color} 72%, var(--text))` }
                            }
                          >
                            {progress}%
                          </span>
                        )}
                      </>
                    )
                  })()}
                </div>
              </div>
            )
          })
        )}
      </div>

      <div className="flex items-center gap-2 px-4 py-2 text-[10.5px] t-mute border-t" style={{ borderColor: 'var(--line)' }}>
        <span className="inline-block w-2 h-2 rounded-full" style={{ background: 'var(--danger)' }} />
        今日
        <span className="ml-3">共 {visible.length} 个项目，横轴按真实日期比例</span>
      </div>
    </div>
  )
}
