import React, { useMemo } from 'react'
import type { AppState, Task } from '../types'

/**
 * 今日战报
 *
 * 回答一个具体的问题：「今天我到底做成了什么」。
 * 不是冷冰冰的数字，而是把完成的事情一件件摆出来——
 * 这是持续跟进中最需要的正反馈。
 */
export function TodayReport({ state }: { state: AppState }) {
  const { done, inProgress, started, byProject } = useMemo(() => {
    const today = new Date()
    const key = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`

    const doneList = state.tasks.filter(
      (t) => t.status === 'done' && t.completedAt && t.completedAt.slice(0, 10) === key
    )
    const doingList = state.tasks.filter((t) => t.status === 'doing')
    const startedList = state.tasks.filter(
      (t) => t.status !== 'done' && t.createdAt && t.createdAt.slice(0, 10) === key
    )

    // 按项目聚合今日完成
    const grouped = new Map<string, { project: (typeof state.projects)[0]; tasks: Task[] }>()
    for (const t of doneList) {
      const p = state.projects.find((x) => x.id === t.projectId)
      if (!p) continue
      const cur = grouped.get(p.id) || { project: p, tasks: [] }
      cur.tasks.push(t)
      grouped.set(p.id, cur)
    }

    return {
      done: doneList,
      inProgress: doingList,
      started: startedList,
      byProject: Array.from(grouped.values()).sort((a, b) => b.tasks.length - a.tasks.length)
    }
  }, [state.tasks, state.projects])

  return (
    <div>
      {/* 顶部三个数 */}
      <div className="flex items-center gap-5 mb-3.5">
        <BigStat value={done.length} label="今日完成" tone="var(--success)" />
        <BigStat value={inProgress.length} label="进行中" tone="var(--accent)" />
        <BigStat value={started.length} label="今日新建" tone="var(--warning)" />
      </div>

      {/* 今日完成明细 —— 按项目分组摆出来 */}
      {byProject.length > 0 ? (
        <div className="space-y-2.5">
          {byProject.map(({ project, tasks }) => (
            <div key={project.id} className="flex gap-2.5">
              <span
                className="w-[3px] rounded-full shrink-0 mt-0.5"
                style={{ background: project.color, minHeight: 20 }}
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 mb-1">
                  <span className="text-[11.5px] font-semibold truncate" style={{ color: 'var(--text)' }}>
                    {project.name}
                  </span>
                  <span className="text-[10px] t-mute t-num shrink-0">{tasks.length} 项</span>
                </div>
                <div className="space-y-0.5">
                  {tasks.map((t) => (
                    <div key={t.id} className="flex items-start gap-1.5">
                      <span className="text-[11px] shrink-0 mt-[1px]" style={{ color: 'var(--success)' }}>
                        ✓
                      </span>
                      <span className="text-[11.5px] leading-snug" style={{ color: 'var(--text-2)' }}>
                        {t.title}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-6 text-center">
          <div className="text-[20px] mb-1.5 opacity-35">🌱</div>
          <p className="text-[11.5px] t-mute">今天还没完成任务</p>
          <p className="text-[10.5px] t-mute mt-0.5 opacity-70">
            完成一个试试，这里会一件件记下来
          </p>
        </div>
      )}
    </div>
  )
}

function BigStat({
  value,
  label,
  tone
}: {
  value: number
  label: string
  tone: string
}) {
  return (
    <div className="flex items-baseline gap-1.5">
      <span
        className="text-[24px] font-bold t-num leading-none"
        style={{ color: value > 0 ? tone : 'var(--text-3)' }}
      >
        {value}
      </span>
      <span className="text-[10.5px] t-mute">{label}</span>
    </div>
  )
}
