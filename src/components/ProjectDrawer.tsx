import React, { useState, useMemo, useRef, useEffect, useLayoutEffect } from 'react'
import type { Project, Task, LogEntry, TaskStatus, Priority } from '../types'
import { TASK_STATUS_META, PRIORITY_META, STATUS_META } from '../types'
import { Icon } from './icons'
import { ProgressRing, Checkbox, Dropdown, type MenuItem, Tooltip } from './ui'
import { StatusPill, PriorityBars, ProgressBar } from './ProjectViews'
import { relativeTime, formatDate, dueText, dueHealth, uid, nowISO, truncate } from '../lib/utils'
import { projectHealth } from '../lib/selectors'
import { useFlipOnMount, takeCardOrigin } from './Flip'

function fitTextarea(el: HTMLTextAreaElement | null, maxHeight: number) {
  if (!el) return
  el.style.height = 'auto'
  const next = Math.min(el.scrollHeight, maxHeight)
  el.style.height = `${next}px`
  el.style.overflowY = el.scrollHeight > maxHeight ? 'auto' : 'hidden'
}

export function ProjectDrawer({
  project,
  tasks,
  logs,
  onClose,
  onEdit,
  onStatus,
  onProgress,
  onTaskCreate,
  onTaskUpdate,
  onTaskDelete,
  onNoteAdd,
  onLogAdd,
  onOpenPath,
  onOpenExternal
}: {
  project: Project
  tasks: Task[]
  logs: LogEntry[]
  onClose: () => void
  onEdit: () => void
  onStatus: (s: Project['status']) => void
  onProgress: (v: number) => void
  onTaskCreate: (title: string) => void
  onTaskUpdate: (id: string, patch: Partial<Task>) => void
  onTaskDelete: (id: string) => void
  onNoteAdd: (text: string) => void
  onLogAdd: (text: string) => void
  onOpenPath: () => void
  onOpenExternal: (url: string) => void
}) {
  const [tab, setTab] = useState<'overview' | 'tasks' | 'activity' | 'files'>('overview')
  const [quickTask, setQuickTask] = useState('')
  const quickTaskRef = useRef<HTMLTextAreaElement>(null)
  const [noteText, setNoteText] = useState('')
  const [showDone, setShowDone] = useState(false)

  useLayoutEffect(() => {
    fitTextarea(quickTaskRef.current, 168)
  }, [quickTask, tab])

  /*
   * FLIP 共享元素转场：标题从被点击的卡片位置飞入。
   * 作用是保持空间连续感 —— 否则"卡片消失、抽屉出现"会让用户
   * 短暂怀疑抽屉里的项目是不是另一张卡点的。
   */
  const flipTargetRef = useRef<HTMLHeadingElement>(null)
  const [flipOrigin, setFlipOrigin] = useState<DOMRect | null>(null)

  // 消费点击时记录的卡片位置（无记录时为 null，转场自动跳过）
  useEffect(() => {
    setFlipOrigin(takeCardOrigin(project.id))
  }, [project.id])

  useFlipOnMount(flipTargetRef, flipOrigin, flipOrigin !== null)

  const done = tasks.filter((t) => t.status === 'done').length
  const dh = dueHealth(project.dueDate, project.status)
  const dueColor = dh === 'overdue' ? 'var(--danger)' : dh === 'today' ? 'var(--warning)' : dh === 'soon' ? 'var(--attention)' : undefined

  const grouped = useMemo(() => {
    const g: Record<TaskStatus, Task[]> = { todo: [], doing: [], review: [], done: [] }
    for (const t of tasks) {
      // 防御非法状态值，避免脏数据导致渲染崩溃
      if (g[t.status]) g[t.status].push(t)
    }
    return g
  }, [tasks])

  const visibleTasks = showDone ? tasks : tasks.filter((t) => t.status !== 'done')

  const addQuick = () => {
    const v = quickTask.trim()
    if (!v) return
    onTaskCreate(v)
    setQuickTask('')
  }

  return (
    <div className="fixed inset-0 z-[150] flex justify-end">
      <div className="absolute inset-0 bg-black/40 animate-fade-in" onClick={onClose} />
      <aside
        className="relative flex flex-col border-l shadow-lift animate-slide-left"
        style={{
          width: 'min(620px, 58vw)',
          background: 'var(--bg-base)',
          borderColor: 'var(--line)'
        }}
      >
        {/* 头部 */}
        <div className="shrink-0 relative overflow-hidden">
          <div
            className="absolute inset-0"
            style={{
              background: `linear-gradient(135deg, color-mix(in srgb, ${project.color} 22%, var(--bg-panel)) 0%, var(--bg-panel) 62%)`
            }}
          />
          <div className="relative px-5 pt-4 pb-3.5">
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1 user-select">
                <div className="flex items-center gap-2 mb-1.5">
                  <StatusPill status={project.status} size="sm" />
                  <PriorityBars priority={project.priority} />
                  {project.starred && <Icon.Star size={12} filled style={{ color: 'var(--warning)' }} />}
                  {project.pinned && <Icon.Pin size={12} filled style={{ color: project.color }} />}
                </div>
                <h2 ref={flipTargetRef} className="t-title text-[17px] leading-tight">
                  {project.name}
                </h2>
                {project.summary && <p className="text-[12.5px] t-sub mt-1">{project.summary}</p>}
              </div>
              <div className="flex items-center gap-0.5 shrink-0">
                <Tooltip label="编辑项目">
                  <button onClick={onEdit} className="btn-icon">
                    <Icon.Edit size={15} />
                  </button>
                </Tooltip>
                <button onClick={onClose} className="btn-icon">
                  <Icon.X size={16} />
                </button>
              </div>
            </div>

            {/* 进度条 */}
            <div className="flex items-center gap-3 mt-3.5">
              <div className="flex-1 min-w-0">
                <ProgressBar value={project.progress} color={project.color} height={6} />
                <div className="flex items-center gap-3 mt-1.5 text-[11px]">
                  <span className="t-num t-mute">
                    {done}/{tasks.length} 任务
                  </span>
                  {project.dueDate && (
                    <span className="t-num font-semibold" style={{ color: dueColor }}>
                      <Icon.Clock size={10} className="inline mr-0.5" />
                      {dueText(project.dueDate, project.status)}
                    </span>
                  )}
                  <span className="t-mute ml-auto t-num">更新 {relativeTime(project.updatedAt)}</span>
                </div>
              </div>
              <ProgressRing value={project.progress} size={54} stroke={5} color={project.color}>
                <span className="text-[13px] font-bold t-num">{project.progress}%</span>
              </ProgressRing>
            </div>

            <div className="flex items-center gap-1.5 mt-3">
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={project.progress}
                onChange={(e) => onProgress(Number(e.target.value))}
                className="flex-1 h-1 cursor-pointer"
                style={{ accentColor: project.color }}
              />
              <div className="flex gap-0.5">
                {(['active', 'paused', 'blocked', 'done'] as const).map((s) => (
                  <button
                    key={s}
                    onClick={() => onStatus(s)}
                    className="h-6 px-2 rounded-md text-[10.5px] font-semibold transition-colors"
                    style={{
                      background: project.status === s ? STATUS_META[s].bg : 'transparent',
                      color: project.status === s ? STATUS_META[s].text.split(' ')[1] : 'var(--text-3)',
                      border: `1px solid ${project.status === s ? STATUS_META[s].border : 'var(--line)'}`
                    }}
                  >
                    {STATUS_META[s].label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Tab */}
        <div className="shrink-0 flex items-center gap-0.5 px-4 border-y" style={{ borderColor: 'var(--line)', background: 'var(--bg-panel)' }}>
          {([
            ['overview', '概览', <Icon.Info size={13} key="i" />],
            ['tasks', '任务', <Icon.Check size={13} key="c" />],
            ['activity', '动态', <Icon.Fire size={13} key="f" />],
            ['files', '资料', <Icon.Folder size={13} key="d" />]
          ] as const).map(([k, label, icon]) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className="h-10 px-3 text-[12.5px] font-semibold flex items-center gap-1.5 transition-colors relative"
              style={{ color: tab === k ? 'var(--text)' : 'var(--text-3)' }}
            >
              {icon}
              {label}
              {k === 'tasks' && tasks.length > 0 && (
                <span className="text-[10px] t-num px-1 h-[15px] grid place-items-center rounded-full" style={{ background: 'var(--bg-active)' }}>
                  {tasks.length}
                </span>
              )}
              {tab === k && (
                <span
                  className="absolute bottom-0 left-2 right-2 h-[2px] rounded-t"
                  style={{ background: 'var(--accent)' }}
                />
              )}
            </button>
          ))}
        </div>

        {/* 内容 */}
        <div className="flex-1 scroll-area user-select">
          {tab === 'overview' && (
            <div className="p-5 space-y-5 animate-fade-in">
              {/* 健康度诊断：先给结论，再看细节。
                  参考 Leantime「把状态对齐到目标」的做法——让人一眼知道该不该继续投入。 */}
              <ProjectDiagnosis project={project} tasks={tasks} />

              {project.description && (
                <div>
                  <div className="t-label mb-2">项目描述</div>
                  <p className="text-[13px] leading-relaxed whitespace-pre-wrap" style={{ color: 'var(--text-2)' }}>
                    {project.description}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <StatCard label="开始日期" value={formatDate(project.startDate)} icon={<Icon.Play size={12} />} />
                <StatCard
                  label="截止日期"
                  value={project.dueDate ? formatDate(project.dueDate) : '未设置'}
                  icon={<Icon.Clock size={12} />}
                  tone={dueColor}
                  sub={project.dueDate ? dueText(project.dueDate, project.status) : undefined}
                />
                <StatCard
                  label="预估工时"
                  value={project.estimateHours ? `${project.estimateHours} h` : '—'}
                  icon={<Icon.Timer size={12} />}
                />
                <StatCard
                  label="已投入"
                  value={project.loggedHours ? `${project.loggedHours} h` : '—'}
                  icon={<Icon.Fire size={12} />}
                  sub={
                    project.estimateHours > 0
                      ? `${Math.round((project.loggedHours / project.estimateHours) * 100)}% 消耗`
                      : undefined
                  }
                />
              </div>

              {project.stack.length > 0 && (
                <div>
                  <div className="t-label mb-2">技术栈</div>
                  <div className="flex flex-wrap gap-1.5">
                    {project.stack.map((s) => (
                      <span
                        key={s}
                        className="chip"
                        style={{
                          color: project.color,
                          borderColor: `color-mix(in srgb, ${project.color} 30%, transparent)`,
                          background: `color-mix(in srgb, ${project.color} 10%, transparent)`
                        }}
                      >
                        <Icon.Code size={10} />
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {project.tags.length > 0 && (
                <div>
                  <div className="t-label mb-2">标签</div>
                  <div className="flex flex-wrap gap-1.5">
                    {project.tags.map((t) => (
                      <span key={t} className="chip">
                        <Icon.Tag size={10} />
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* 快速记录进展 */}
              <div>
                <div className="t-label mb-2">快速记录进展</div>
                <div className="flex gap-2">
                  <input
                    className="field"
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && noteText.trim()) {
                        onNoteAdd(noteText.trim())
                        setNoteText('')
                      }
                    }}
                    placeholder="今天推进了什么？回车记录到动态"
                  />
                  <button
                    className="btn btn-primary shrink-0"
                    disabled={!noteText.trim()}
                    onClick={() => {
                      onNoteAdd(noteText.trim())
                      setNoteText('')
                    }}
                  >
                    记录
                  </button>
                </div>
              </div>

              {/* 最近动态 */}
              <div>
                <div className="t-label mb-2.5 flex items-center justify-between">
                  <span>最近动态</span>
                  {logs.length > 5 && (
                    <button onClick={() => setTab('activity')} className="text-[11px] font-semibold" style={{ color: 'var(--accent-fg)' }}>
                      查看全部 {logs.length}
                    </button>
                  )}
                </div>
                {logs.length === 0 ? (
                  <p className="text-[12px] t-mute">暂无动态记录</p>
                ) : (
                  <Timeline logs={logs.slice(0, 6)} />
                )}
              </div>
            </div>
          )}

          {tab === 'tasks' && (
            <div className="p-4 space-y-4 animate-fade-in">
              {/* 快速添加 */}
              <div className="flex items-end gap-2">
                <textarea
                  ref={quickTaskRef}
                  className="field quick-task-field"
                  rows={1}
                  value={quickTask}
                  onChange={(e) => setQuickTask(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.nativeEvent.isComposing) return
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault()
                      addQuick()
                    }
                  }}
                  placeholder="添加任务，Enter 添加 · Shift+Enter 换行…"
                  aria-label="添加任务"
                />
                <button
                  className="btn btn-primary shrink-0"
                  disabled={!quickTask.trim()}
                  onClick={addQuick}
                  title="添加任务（Enter）"
                >
                  <Icon.Plus size={14} />
                </button>
              </div>

              {/* 汇总 */}
              <div className="grid grid-cols-4 gap-2">
                {(Object.keys(TASK_STATUS_META) as TaskStatus[]).map((s) => (
                  <button
                    key={s}
                    className="rounded-xl py-2.5 px-2 text-center transition-colors"
                    style={{
                      background: 'var(--bg-panel)',
                      // dot 是 Tailwind class，不能拼进 style —— 有任务时用 META 的 color 原值高亮边框
                      border: `1px solid ${grouped[s].length ? TASK_STATUS_META[s].color : 'var(--line)'}`
                    }}
                    onClick={() => {
                      const order: TaskStatus[] = ['doing', 'review', 'todo', 'done']
                      const next = showDone ? order : order.filter((x) => x !== 'done')
                      setShowDone(order[0] === 'done' && !showDone)
                      void next
                    }}
                  >
                    <div className="text-[18px] font-bold t-num leading-none">{grouped[s].length}</div>
                    <div className="text-[10.5px] mt-1 t-mute">{TASK_STATUS_META[s].label}</div>
                  </button>
                ))}
              </div>

              {/* 任务列表 */}
              <div className="space-y-1.5">
                {visibleTasks.length === 0 && (
                  <p className="text-[12px] t-mute text-center py-8">
                    {tasks.length === 0 ? '还没有任务，在上方添加第一条' : '所有任务都已完成 🎉'}
                  </p>
                )}
                {visibleTasks.map((t) => (
                  <TaskItem
                    key={t.id}
                    task={t}
                    onUpdate={onTaskUpdate}
                    onDelete={onTaskDelete}
                  />
                ))}
                {done > 0 && (
                  <button
                    onClick={() => setShowDone((v) => !v)}
                    className="w-full h-8 rounded-lg text-[11.5px] font-semibold transition-colors hover:opacity-80"
                    style={{ color: 'var(--text-3)' }}
                  >
                    {showDone ? '隐藏' : '显示'} {done} 个已完成任务
                  </button>
                )}
              </div>
            </div>
          )}

          {tab === 'activity' && (
            <div className="p-5 animate-fade-in">
              <div className="flex items-center justify-between mb-4">
                <div className="t-label">完整动态记录（{logs.length}）</div>
                <input
                  className="field !h-8 !text-[12px] !w-[190px]"
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && noteText.trim()) {
                      onNoteAdd(noteText.trim())
                      setNoteText('')
                    }
                  }}
                  placeholder="记一笔…"
                />
              </div>
              {logs.length === 0 ? (
                <p className="text-[12px] t-mute text-center py-10">暂无动态</p>
              ) : (
                <Timeline logs={logs} />
              )}
            </div>
          )}

          {tab === 'files' && (
            <div className="p-5 space-y-4 animate-fade-in">
              <QuickAction
                icon={<Icon.Folder size={15} />}
                label="项目本地目录"
                value={project.path || '未设置路径'}
                action={project.path ? '打开文件夹' : undefined}
                onClick={project.path ? onOpenPath : undefined}
              />
              <QuickAction
                icon={<Icon.Code size={15} />}
                label="代码仓库"
                value={project.repoUrl || '未设置仓库'}
                action={project.repoUrl ? '打开' : undefined}
                onClick={project.repoUrl ? () => onOpenExternal(project.repoUrl) : undefined}
              />
              <QuickAction
                icon={<Icon.External size={15} />}
                label="演示 / 线上地址"
                value={project.demoUrl || '未设置演示地址'}
                action={project.demoUrl ? '打开' : undefined}
                onClick={project.demoUrl ? () => onOpenExternal(project.demoUrl) : undefined}
              />
              {project.links.map((l) => (
                <QuickAction
                  key={l.id}
                  icon={<Icon.Link size={15} />}
                  label={l.label}
                  value={l.url || '未填写地址'}
                  action={l.url ? '打开' : undefined}
                  onClick={l.url ? () => onOpenExternal(l.url) : undefined}
                />
              ))}
            </div>
          )}
        </div>
      </aside>
    </div>
  )
}

/* ------------------------------------------------------------ 子组件 */

/**
 * 项目健康度诊断
 *
 * 不只给一个标签，而是给「结论 + 依据 + 建议动作」。
 * 判断依据来自四个维度：状态健康度、任务完成率、截止压力、停滞时长。
 */
function ProjectDiagnosis({ project, tasks }: { project: Project; tasks: Task[] }) {
  const diag = useMemo(() => {
    const health = projectHealth(project)
    const total = tasks.length
    const done = tasks.filter((t) => t.status === 'done').length
    const doing = tasks.filter((t) => t.status === 'doing').length
    const overdue = tasks.filter(
      (t) => t.status !== 'done' && t.dueDate && t.dueDate.slice(0, 10) < new Date().toISOString().slice(0, 10)
    ).length

    // 停滞天数
    const last = (project.updatedAt || project.createdAt || '').slice(0, 10)
    const idleDays = last
      ? Math.round((Date.now() - new Date(last).getTime()) / 86400000)
      : 0

    const issues: { tone: string; text: string }[] = []

    if (health.level === 'risk') issues.push({ tone: health.tone, text: health.text })
    else if (health.level === 'warn') issues.push({ tone: health.tone, text: health.text })

    if (total > 0 && done === 0 && doing > 0) {
      issues.push({ tone: 'var(--warning)', text: '任务在推进但一个都没完成，注意别只开坑不填' })
    }
    if (overdue > 0) {
      issues.push({ tone: 'var(--danger)', text: `${overdue} 个任务已逾期` })
    }
    if (idleDays >= 14 && project.status !== 'done') {
      issues.push({ tone: 'var(--warning)', text: `已 ${idleDays} 天没有任何进展，考虑继续或归档` })
    }
    if (total === 0 && project.status === 'active') {
      issues.push({ tone: 'var(--warning)', text: '进行中但还没有任何任务，先拆几个出来' })
    }

    // 综合评级：三档
    const score = issues.filter((i) => i.tone === 'var(--danger)').length * 2 +
      issues.filter((i) => i.tone === 'var(--warning)').length
    const level = score === 0 ? 'good' : score <= 1 ? 'warn' : 'risk'
    const meta = {
      good: { label: '状态良好', color: 'var(--success)', bg: 'color-mix(in srgb, var(--success) 13%, transparent)' },
      warn: { label: '需要留意', color: 'var(--warning)', bg: 'color-mix(in srgb, var(--warning) 13%, transparent)' },
      risk: { label: '需要处理', color: 'var(--danger)', bg: 'color-mix(in srgb, var(--danger) 13%, transparent)' }
    }[level]

    return { issues, level, meta, total, done, doing, idleDays }
  }, [project, tasks])

  const m = diag.meta

  return (
    <div
      className="rounded-[11px] p-3.5"
      style={{ background: m.bg, border: `1px solid color-mix(in srgb, ${m.color} 24%, transparent)` }}
    >
      <div className="flex items-center gap-2 mb-2">
        <span style={{ color: m.color }}>
          <Icon.Check size={14} />
        </span>
        <span className="text-[12.5px] font-bold" style={{ color: m.color }}>
          {m.label}
        </span>
        {diag.total > 0 && (
          <span className="text-[10.5px] t-mute ml-auto t-num">
            {diag.done}/{diag.total} 任务完成
            {diag.doing > 0 && ` · ${diag.doing} 进行中`}
          </span>
        )}
      </div>

      {diag.issues.length > 0 ? (
        <ul className="space-y-1">
          {diag.issues.map((i, idx) => (
            <li key={idx} className="flex items-start gap-1.5 text-[11.5px] leading-relaxed">
              <span className="shrink-0 mt-[5px]" style={{ color: i.tone }}>
                <Icon.ChevronRight size={10} />
              </span>
              <span style={{ color: 'var(--text-2)' }}>{i.text}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[11.5px] leading-relaxed" style={{ color: 'var(--text-2)' }}>
          {diag.total > 0
            ? `节奏正常，${diag.doing > 0 ? `${diag.doing} 个任务正在推进` : '没有进行中的任务'}。`
            : '还没有任务，拆几个出来让进度可见。'}
        </p>
      )}
    </div>
  )
}

function StatCard({
  label,
  value,
  icon,
  tone,
  sub
}: {
  label: string
  value: string
  icon: React.ReactNode
  tone?: string
  sub?: string
}) {
  return (
    <div className="rounded-xl p-3" style={{ background: 'var(--bg-panel)', border: '1px solid var(--line)' }}>
      <div className="flex items-center gap-1.5 mb-1.5 t-mute">
        {icon}
        <span className="text-[10.5px] font-semibold uppercase tracking-wide">{label}</span>
      </div>
      <div className="text-[15px] font-bold t-num" style={{ color: tone || 'var(--text)' }}>
        {value}
      </div>
      {sub && <div className="text-[10.5px] mt-0.5 t-num" style={{ color: tone || 'var(--text-3)' }}>{sub}</div>}
    </div>
  )
}

function QuickAction({
  icon,
  label,
  value,
  action,
  onClick
}: {
  icon: React.ReactNode
  label: string
  value: string
  action?: string
  onClick?: () => void
}) {
  return (
    <div
      className="flex items-center gap-3 rounded-xl px-3.5 py-3 transition-colors"
      style={{ background: 'var(--bg-panel)', border: '1px solid var(--line)' }}
    >
      <span
        className="w-8 h-8 rounded-[10px] grid place-items-center shrink-0"
        style={{ background: 'var(--accent-soft)', color: 'var(--accent-fg)' }}
      >
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-[11px] t-mute mb-0.5">{label}</div>
        <div className="text-[12.5px] font-medium truncate font-mono">{value}</div>
      </div>
      {action && (
        <button className="btn btn-outline shrink-0 !h-7 !text-[11.5px]" onClick={onClick}>
          {action}
          <Icon.External size={12} />
        </button>
      )}
    </div>
  )
}

function Timeline({ logs }: { logs: LogEntry[] }) {
  const iconOf = (k: LogEntry['kind']) => {
    switch (k) {
      case 'created':
        return <Icon.Plus size={11} />
      case 'status':
        return <Icon.Flag size={11} />
      case 'progress':
        return <Icon.Chart size={11} />
      case 'task':
        return <Icon.Check size={11} />
      case 'note':
        return <Icon.Note size={11} />
      case 'milestone':
        return <Icon.Milestone size={11} />
      case 'link':
        return <Icon.Link size={11} />
      default:
        return <Icon.Info size={11} />
    }
  }
  const colorOf = (k: LogEntry['kind']) => {
    switch (k) {
      case 'created':
        return 'var(--success)'
      case 'status':
        return 'var(--warning)'
      case 'progress':
        return 'var(--accent)'
      case 'task':
        return 'var(--info)'
      case 'milestone':
        return '#a855f7'
      default:
        return 'var(--text-3)'
    }
  }

  return (
    <div className="relative pl-1">
      <div className="absolute left-[10px] top-2 bottom-2 w-px" style={{ background: 'var(--line)' }} />
      <div className="space-y-3.5">
        {logs.map((l) => (
          <div key={l.id} className="relative flex gap-3 pl-0">
            <span
              className="w-[21px] h-[21px] rounded-full grid place-items-center shrink-0 z-10 mt-px"
              style={{
                background: 'var(--bg-panel)',
                border: `1px solid ${colorOf(l.kind)}55`,
                color: colorOf(l.kind)
              }}
            >
              {iconOf(l.kind)}
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[12.5px] leading-snug" style={{ color: 'var(--text-2)' }}>
                {l.text}
              </div>
              <div className="text-[10.5px] t-mute mt-0.5 t-num">{relativeTime(l.at)}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export function TaskItem({
  task,
  onUpdate,
  onDelete,
  compact
}: {
  task: Task
  onUpdate: (id: string, patch: Partial<Task>) => void
  onDelete: (id: string) => void
  compact?: boolean
}) {
  const [expanded, setExpanded] = useState(false)
  const [subInput, setSubInput] = useState('')
  const titleInputRef = useRef<HTMLTextAreaElement>(null)
  const descInputRef = useRef<HTMLTextAreaElement>(null)
  const meta = TASK_STATUS_META[task.status]

  useLayoutEffect(() => {
    if (!expanded) return
    fitTextarea(titleInputRef.current, 220)
    fitTextarea(descInputRef.current, 240)
  }, [expanded, task.title, task.description])
  const dh = dueHealth(task.dueDate)
  const dueColor = dh === 'overdue' ? 'var(--danger)' : dh === 'today' ? 'var(--warning)' : undefined
  const isDone = task.status === 'done'
  const subDone = (task.subtasks || []).filter((s) => s.done).length

  return (
    <div
      className="rounded-xl transition-colors"
      style={{
        background: 'var(--bg-panel)',
        border: `1px solid ${expanded ? 'var(--line-strong)' : 'var(--line)'}`
      }}
    >
      <div className="flex items-start gap-2.5 px-3 py-2.5">
        <Checkbox checked={isDone} onChange={() => onUpdate(task.id, { status: isDone ? 'todo' : 'done' })} />

        <div className="flex-1 min-w-0 text-left user-select cursor-text" title="可选中文字复制">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className="text-[13px] font-medium"
              style={{
                color: isDone ? 'var(--text-3)' : 'var(--text)',
                textDecoration: isDone ? 'line-through' : 'none'
              }}
            >
              {task.title}
            </span>
            {task.priority !== 'medium' && (
              <span className={`text-[10px] font-bold ${PRIORITY_META[task.priority].text}`}>
                {PRIORITY_META[task.priority].label}
              </span>
            )}
            {task.subtasks.length > 0 && (
              <span className="text-[10.5px] t-mute t-num flex items-center gap-0.5">
                <Icon.Milestone size={10} />
                {subDone}/{task.subtasks.length}
              </span>
            )}
            {task.dueDate && !isDone && (
              <span className="text-[10.5px] t-num font-semibold flex items-center gap-0.5" style={{ color: dueColor }}>
                <Icon.Clock size={10} />
                {formatDate(task.dueDate).slice(5)}
              </span>
            )}
          </div>
          {!compact && task.description && (
            <p className="text-[11.5px] t-mute mt-1 line-clamp-2">{task.description}</p>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <Dropdown
            width={160}
            align="end"
            trigger={({ toggle }) => (
              <button className="btn-icon !w-6 !h-6" onClick={toggle}>
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ background: task.status === 'doing' ? 'var(--accent)' : task.status === 'done' ? 'var(--success)' : task.status === 'review' ? 'var(--warning)' : 'var(--text-3)' }}
                />
              </button>
            )}
            items={(Object.keys(TASK_STATUS_META) as TaskStatus[]).map((s) => ({
              id: s,
              label: TASK_STATUS_META[s].label,
              checked: task.status === s,
              onSelect: () => onUpdate(task.id, { status: s })
            }))}
          />
          <button className="btn-icon !w-6 !h-6" onClick={() => setExpanded((v) => !v)}>
            <Icon.ChevronRight size={12} style={{ transform: expanded ? 'rotate(90deg)' : 'none', transition: 'transform .18s' }} />
          </button>
          <Dropdown
            width={160}
            trigger={({ toggle }) => (
              <button className="btn-icon !w-6 !h-6" onClick={toggle}>
                <Icon.More size={13} />
              </button>
            )}
            items={[
              { id: 'edit', label: '编辑任务', icon: <Icon.Edit size={13} />, onSelect: () => setExpanded(true) },
              { id: 'due-today', label: '截止设为今天', icon: <Icon.Clock size={13} />, onSelect: () => onUpdate(task.id, { dueDate: new Date().toISOString().slice(0, 10) }) },
              { id: 'due-none', label: '清除截止日期', icon: <Icon.X size={13} />, onSelect: () => onUpdate(task.id, { dueDate: null }) },
              { id: 'sep', label: '', separator: true },
              { id: 'del', label: '删除任务', icon: <Icon.Trash size={13} />, danger: true, onSelect: () => onDelete(task.id) }
            ]}
          />
        </div>
      </div>

      {expanded && (
        <div className="px-3 pb-3 pt-0 border-t" style={{ borderColor: 'var(--line)' }}>
          <label className="t-label block mt-2.5 mb-1">任务内容</label>
          <textarea
            ref={titleInputRef}
            className="field !text-[12.5px]"
            rows={2}
            value={task.title}
            onChange={(e) => onUpdate(task.id, { title: e.target.value })}
            placeholder="任务内容…"
          />

          <label className="t-label block mt-2.5 mb-1">任务描述</label>
          <textarea
            ref={descInputRef}
            className="field !text-[12px]"
            rows={2}
            value={task.description}
            onChange={(e) => onUpdate(task.id, { description: e.target.value })}
            placeholder="任务描述…"
          />

          <div className="grid grid-cols-3 gap-2 mt-2.5">
            <div>
              <label className="t-label block mb-1">状态</label>
              <select
                className="field !h-8 !text-[12px]"
                value={task.status}
                onChange={(e) => onUpdate(task.id, { status: e.target.value as TaskStatus })}
              >
                {(Object.keys(TASK_STATUS_META) as TaskStatus[]).map((s) => (
                  <option key={s} value={s}>{TASK_STATUS_META[s].label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="t-label block mb-1">优先级</label>
              <select
                className="field !h-8 !text-[12px]"
                value={task.priority}
                onChange={(e) => onUpdate(task.id, { priority: e.target.value as Priority })}
              >
                {(Object.keys(PRIORITY_META) as Priority[]).map((s) => (
                  <option key={s} value={s}>{PRIORITY_META[s].label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="t-label block mb-1">截止日期</label>
              <input
                type="date"
                className="field !h-8 !text-[12px]"
                value={task.dueDate || ''}
                onChange={(e) => onUpdate(task.id, { dueDate: e.target.value || null })}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 mt-2.5">
            <div>
              <label className="t-label block mb-1">预估工时</label>
              <input
                type="number"
                step={0.5}
                min={0}
                className="field !h-8 !text-[12px] t-num"
                value={task.estimateHours || ''}
                onChange={(e) => onUpdate(task.id, { estimateHours: Number(e.target.value) })}
                placeholder="0"
              />
            </div>
            <div>
              <label className="t-label block mb-1">已投入工时</label>
              <input
                type="number"
                step={0.5}
                min={0}
                className="field !h-8 !text-[12px] t-num"
                value={task.loggedHours || ''}
                onChange={(e) => onUpdate(task.id, { loggedHours: Number(e.target.value) })}
                placeholder="0"
              />
            </div>
          </div>

          {/* 子任务 */}
          <div className="mt-3">
            <label className="t-label block mb-1.5">
              子任务 {task.subtasks.length > 0 && `(${subDone}/${task.subtasks.length})`}
            </label>
            <div className="space-y-1">
              {task.subtasks.map((s) => (
                <div key={s.id} className="flex items-center gap-2 group">
                  <Checkbox
                    checked={s.done}
                    size={15}
                    onChange={(v) =>
                      onUpdate(task.id, {
                        subtasks: task.subtasks.map((x) => (x.id === s.id ? { ...x, done: v } : x))
                      })
                    }
                  />
                  <span
                    className="text-[12px] flex-1"
                    style={{
                      color: s.done ? 'var(--text-3)' : 'var(--text-2)',
                      textDecoration: s.done ? 'line-through' : 'none'
                    }}
                  >
                    {s.title}
                  </span>
                  <button
                    className="btn-icon !w-5 !h-5 opacity-0 group-hover:opacity-100"
                    onClick={() => onUpdate(task.id, { subtasks: task.subtasks.filter((x) => x.id !== s.id) })}
                  >
                    <Icon.X size={11} />
                  </button>
                </div>
              ))}
              <div className="flex gap-2 mt-1.5">
                <input
                  className="field !h-7 !text-[11.5px]"
                  value={subInput}
                  onChange={(e) => setSubInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && subInput.trim()) {
                      onUpdate(task.id, {
                        subtasks: [...task.subtasks, { id: uid('sub'), title: subInput.trim(), done: false }]
                      })
                      setSubInput('')
                    }
                  }}
                  placeholder="添加子任务后回车"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 mt-3 pt-2.5 border-t" style={{ borderColor: 'var(--line)' }}>
            <button className="btn btn-primary !h-7 !text-[11.5px]" onClick={() => onUpdate(task.id, { updatedAt: nowISO() })}>
              <Icon.Save size={12} />
              保存修改
            </button>
            <span className="text-[10.5px] t-mute t-num ml-auto">
              创建于 {formatDate(task.createdAt)}
            </span>
          </div>
        </div>
      )}
    </div>
  )
}
