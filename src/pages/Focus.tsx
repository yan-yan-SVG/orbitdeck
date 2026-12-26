import React, { useMemo, useState } from 'react'
import type { AppState, Task, Project } from '../types'
import { Icon } from '../components/icons'
import { EmptyState, ProgressRing, Checkbox, Segmented } from '../components/ui'
import { TaskItem } from '../components/ProjectDrawer'
import { StatusPill, ProgressBar } from '../components/ProjectViews'
import { todayTasks, overdueTasks, tasksOf, computeStats, projectHealth } from '../lib/selectors'
import { relativeTime, formatDate, todayKey, daysBetween } from '../lib/utils'

/* ================================================================
   今日聚焦
   ================================================================ */

export function FocusPage({
  state,
  onOpenProject,
  onTaskToggle,
  onTaskUpdate,
  onNewProject,
  pomodoro
}: {
  state: AppState
  onOpenProject: (id: string) => void
  onTaskToggle: (id: string) => void
  onTaskUpdate: (id: string, patch: Partial<Task>) => void
  onNewProject: () => void
  pomodoro: React.ReactNode
}) {
  const [groupMode, setGroupMode] = useState<'status' | 'project'>('status')
  const today = useMemo(() => todayTasks(state), [state])
  const overdue = useMemo(() => overdueTasks(state), [state])
  const stats = useMemo(() => computeStats(state), [state])

  const byStatus: Record<string, Task[]> = useMemo(() => {
    const g: Record<string, Task[]> = { doing: [], review: [], todo: [] }
    for (const t of today) g[t.status]?.push(t)
    return g
  }, [today])

  const byProject = useMemo(() => {
    const m = new Map<string, Task[]>()
    for (const t of today) {
      const arr = m.get(t.projectId) || []
      arr.push(t)
      m.set(t.projectId, arr)
    }
    return Array.from(m.entries())
  }, [today])

  const minutesFocused = state.logs.filter(
    (l) => l.kind === 'note' && daysBetween(new Date(l.at), new Date()) < 1
  ).length

  return (
    <div className="h-full flex">
      <div className="flex-1 scroll-area p-6">
        <div className="max-w-[900px] mx-auto space-y-4 stagger">
          {/* 概览条 */}
          <div className="panel p-4 flex items-center gap-5">
            <ProgressRing value={stats.avgProgress} size={56} stroke={5.5}>
              <div className="text-center">
                <div className="text-[14px] font-bold t-num leading-none">{stats.avgProgress}</div>
                <div className="text-[8.5px] t-mute">平均%</div>
              </div>
            </ProgressRing>
            <div className="flex-1 grid grid-cols-4 gap-3">
              <MiniStat label="今日待办" value={today.length} tone="var(--accent)" />
              <MiniStat label="进行中" value={byStatus.doing.length} tone="var(--success)" />
              <MiniStat label="已逾期" value={overdue.length} tone={overdue.length ? 'var(--danger)' : 'var(--text-3)'} />
              <MiniStat label="近 7 日完成" value={stats.velocity7} tone="#a855f7" />
            </div>
          </div>

          {/* 逾期提醒 */}
          {overdue.length > 0 && (
            <div
              className="panel p-4 animate-scale-in"
              style={{ borderColor: 'color-mix(in srgb, var(--danger) 32%, transparent)', background: 'color-mix(in srgb, var(--danger) 5%, var(--bg-panel))' }}
            >
              <div className="flex items-center gap-2 mb-2.5">
                <span className="w-6 h-6 rounded-lg grid place-items-center" style={{ background: 'color-mix(in srgb, var(--danger) 16%, transparent)', color: 'var(--danger)' }}>
                  <Icon.Alert size={13} />
                </span>
                <h3 className="text-[13px] font-bold" style={{ color: 'var(--danger)' }}>
                  {overdue.length} 项任务已逾期
                </h3>
              </div>
              <div className="space-y-1">
                {overdue.slice(0, 5).map((t) => {
                  const p = state.projects.find((x) => x.id === t.projectId)
                  const late = daysBetween(new Date(t.dueDate!), new Date())
                  return (
                    <div key={t.id} className="flex items-center gap-2.5 rounded-lg px-2 py-1.5" style={{ background: 'var(--bg-hover)' }}>
                      <Checkbox checked={false} onChange={() => onTaskToggle(t.id)} size={16} />
                      <span className="text-[12.5px] truncate flex-1">{t.title}</span>
                      {p && <span className="text-[10.5px] t-mute truncate max-w-[100px]">{p.name}</span>}
                      <span className="text-[10.5px] font-bold t-num" style={{ color: 'var(--danger)' }}>
                        逾期 {Math.abs(late)} 天
                      </span>
                    </div>
                  )
                })}
                {overdue.length > 5 && <p className="text-[11px] t-mute pl-2 pt-1">还有 {overdue.length - 5} 项…</p>}
              </div>
            </div>
          )}

          {/* 今日清单 */}
          <div className="panel p-4">
            <div className="flex items-center justify-between mb-3.5">
              <h3 className="t-title text-[13.5px] flex items-center gap-2">
                <Icon.Target size={15} style={{ color: 'var(--accent-fg)' }} />
                今日清单
                <span className="text-[11px] t-mute t-num font-normal">({today.length})</span>
              </h3>
              <Segmented
                size="sm"
                value={groupMode}
                onChange={setGroupMode}
                options={[
                  { value: 'status', label: '按状态' },
                  { value: 'project', label: '按项目' }
                ]}
              />
            </div>

            {today.length === 0 ? (
              <div className="py-10 text-center">
                <div className="text-[14px] font-semibold t-sub mb-1">今天没有待办了</div>
                <div className="text-[12px] t-mute">要么休息一下，要么去拆解一个新项目的任务</div>
              </div>
            ) : groupMode === 'status' ? (
              <div className="space-y-4">
                {(['doing', 'review', 'todo'] as const).map((st) => {
                  const list = byStatus[st]
                  if (!list.length) return null
                  const labels = { doing: '进行中', review: '待验收', todo: '待开始' }
                  return (
                    <div key={st}>
                      <div className="flex items-center gap-2 mb-2">
                        <span
                          className="w-1.5 h-1.5 rounded-full"
                          style={{ background: st === 'doing' ? 'var(--accent)' : st === 'review' ? 'var(--warning)' : 'var(--text-3)' }}
                        />
                        <span className="text-[11.5px] font-bold t-sub">{labels[st]}</span>
                        <span className="text-[10.5px] t-mute t-num">{list.length}</span>
                      </div>
                      <div className="space-y-1.5">
                        {list.map((t) => (
                          <TaskItem
                            key={t.id}
                            task={t}
                            onUpdate={onTaskUpdate}
                            onDelete={() => {}}
                            compact
                          />
                        ))}
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="space-y-4">
                {byProject.map(([pid, list]) => {
                  const p = state.projects.find((x) => x.id === pid)
                  if (!p) return null
                  return (
                    <div key={pid}>
                      <div className="flex items-center gap-2 mb-2 cursor-pointer" onClick={() => onOpenProject(pid)}>
                        <span className="w-1.5 h-4 rounded-full" style={{ background: p.color }} />
                        <span className="text-[12px] font-bold hover:underline">{p.name}</span>
                        <StatusPill status={p.status} size="sm" />
                        <span className="text-[10.5px] t-mute t-num ml-auto">
                          {list.filter((t) => t.status === 'done').length}/{list.length}
                        </span>
                      </div>
                      <div className="space-y-1.5 pl-3" style={{ borderLeft: '1px solid var(--line)' }}>
                        {list.map((t) => (
                          <TaskItem key={t.id} task={t} onUpdate={onTaskUpdate} onDelete={() => {}} compact />
                        ))}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 番茄钟侧栏 */}
      <div
        className="w-[290px] shrink-0 border-l scroll-area p-5"
        style={{ borderColor: 'var(--line)', background: 'var(--bg-deep)' }}
      >
        {pomodoro}
      </div>
    </div>
  )
}

function MiniStat({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div>
      <div className="text-[10.5px] t-mute mb-0.5">{label}</div>
      <div className="text-[19px] font-bold t-num leading-none" style={{ color: tone }}>
        {value}
      </div>
    </div>
  )
}

/* ================================================================
   归档
   ================================================================ */

export function ArchivePage({
  state,
  onRestore,
  onDelete,
  onOpen
}: {
  state: AppState
  onRestore: (id: string) => void
  onDelete: (id: string) => void
  onOpen: (id: string) => void
}) {
  const archived = state.projects.filter((p) => p.archived)
  const completed = state.projects.filter((p) => !p.archived && p.status === 'done')

  return (
    <div className="scroll-area p-6">
      <div className="max-w-[1200px] mx-auto space-y-5">
        <div>
          <h2 className="t-title text-[16px] mb-1">归档区</h2>
          <p className="text-[12.5px] t-mute">
            已完成的项目会自动归入此处，数据依然保留，随时可恢复
          </p>
        </div>

        {archived.length === 0 && completed.length === 0 ? (
          <EmptyState
            icon={<Icon.Archive size={24} />}
            title="归档区是空的"
            description="把项目状态标记为「已完成」，它就会出现在这里，保持工作区清爽"
          />
        ) : (
          <>
            {completed.length > 0 && (
              <div>
                <div className="t-label mb-2.5">已完成（{completed.length}）</div>
                <div className="grid grid-cols-3 gap-3">
                  {completed.map((p) => (
                    <ArchiveCard key={p.id} project={p} onOpen={onOpen} onRestore={onRestore} onDelete={onDelete} done />
                  ))}
                </div>
              </div>
            )}
            {archived.length > 0 && (
              <div>
                <div className="t-label mb-2.5">已归档（{archived.length}）</div>
                <div className="grid grid-cols-3 gap-3">
                  {archived.map((p) => (
                    <ArchiveCard key={p.id} project={p} onOpen={onOpen} onRestore={onRestore} onDelete={onDelete} />
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

function ArchiveCard({
  project,
  onOpen,
  onRestore,
  onDelete,
  done
}: {
  project: Project
  onOpen: (id: string) => void
  onRestore: (id: string) => void
  onDelete: (id: string) => void
  done?: boolean
}) {
  return (
    <div
      className="panel card-hover p-3.5 cursor-pointer opacity-85 hover:opacity-100"
      onClick={() => onOpen(project.id)}
    >
      <div className="flex items-start gap-2 mb-2">
        <span className="w-1.5 h-8 rounded-full shrink-0" style={{ background: project.color, opacity: 0.6 }} />
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-semibold truncate">{project.name}</div>
          {project.summary && <div className="text-[11px] t-mute truncate mt-0.5">{project.summary}</div>}
        </div>
        {done && <Icon.Check size={14} style={{ color: '#8b5cf6' }} />}
        {!done && <Icon.Archive size={14} className="t-mute" />}
      </div>
      <div className="flex items-center gap-2 mb-2.5">
        <div className="flex-1">
          <ProgressBar value={project.progress} color={project.color} height={4} />
        </div>
        <span className="text-[10.5px] t-num font-semibold t-mute">{project.progress}%</span>
      </div>
      <div className="flex items-center gap-1.5">
        <span className="text-[10.5px] t-mute t-num mr-auto">更新于 {relativeTime(project.updatedAt)}</span>
        <button
          className="btn !h-6 !px-2 !text-[10.5px] btn-outline"
          onClick={(e) => {
            e.stopPropagation()
            onRestore(project.id)
          }}
        >
          <Icon.Rotate size={11} />
          恢复
        </button>
        <button
          className="btn !h-6 !px-2 !text-[10.5px] btn-danger"
          onClick={(e) => {
            e.stopPropagation()
            onDelete(project.id)
          }}
        >
          <Icon.Trash size={11} />
        </button>
      </div>
    </div>
  )
}
