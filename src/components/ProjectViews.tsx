import React from 'react'
import type { Project, Task } from '../types'
import { STATUS_META, PRIORITY_META } from '../types'
import { Icon } from './icons'
import { ProgressRing, Dropdown, type MenuItem, Checkbox, Tooltip } from './ui'
import { relativeTime, dueText, dueHealth, truncate } from '../lib/utils'
import { projectHealth, tasksOf, PRIORITY_ORDER } from '../lib/selectors'

/* --------------------------------------------------------- 状态药丸 */

export function StatusPill({ status, size = 'md' }: { status: Project['status']; size?: 'sm' | 'md' }) {
  const m = STATUS_META[status]
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold whitespace-nowrap border transition-transform duration-200 [transition-timing-function:var(--ease-snap)] hover:scale-[1.06] ${
        size === 'sm' ? 'h-[19px] px-2 text-[10.5px]' : 'h-[21px] px-2.5 text-[11px]'
      } ${m.bg} ${m.text} ${m.border}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${m.dot}`} />
      {m.label}
    </span>
  )
}

/* --------------------------------------------------------- 优先级 */

export function PriorityBars({ priority, showLabel }: { priority: Project['priority']; showLabel?: boolean }) {
  const m = PRIORITY_META[priority]
  return (
    <span className="inline-flex items-center gap-1.5 group" title={`优先级：${m.label}`}>
      <span className="flex items-end gap-[2px] h-3">
        {[1, 2, 3, 4].map((i) => (
          <span
            key={i}
            className={`w-[3px] rounded-[1px] transition-all ${i <= m.bars ? m.bg : 'bg-current opacity-20'}`}
            style={{ height: 3 + i * 2.4 }}
          />
        ))}
      </span>
      {showLabel && <span className={`text-[11px] font-semibold ${m.text}`}>{m.label}</span>}
    </span>
  )
}

/* --------------------------------------------------------- 进度条 */

export function ProgressBar({ value, color, height = 5 }: { value: number; color?: string; height?: number }) {
  return (
    <div className="track w-full" style={{ height }}>
      <div
        className="track-fill"
        style={{
          width: `${Math.max(0, Math.min(100, value))}%`,
          background: color
            ? `linear-gradient(90deg, color-mix(in srgb, ${color} 65%, transparent), ${color})`
            : 'linear-gradient(90deg, color-mix(in srgb, var(--accent) 60%, transparent), var(--accent))',
          boxShadow: value > 0 ? `0 0 8px -1px ${color || 'var(--accent)'}` : 'none'
        }}
      />
    </div>
  )
}

/* --------------------------------------------------- 标签 Chip */

export function TagChip({
  label,
  onRemove,
  color,
  onClick
}: {
  label: string
  onRemove?: () => void
  color?: string
  onClick?: () => void
}) {
  return (
    <span
      className="chip !h-[20px] !text-[10.5px] transition-all duration-200 hover:brightness-110"
      style={{
        background: color ? `color-mix(in srgb, ${color} 14%, transparent)` : undefined,
        borderColor: color ? `color-mix(in srgb, ${color} 30%, transparent)` : undefined,
        color: color,
        cursor: onClick ? 'pointer' : 'default'
      }}
      onClick={onClick}
    >
      {label}
      {onRemove && (
        <button onClick={(e) => { e.stopPropagation(); onRemove() }} className="ml-0.5 opacity-60 hover:opacity-100">
          <Icon.X size={9} />
        </button>
      )}
    </span>
  )
}

/* ================================================================
   项目网格卡片
   ================================================================ */

export function ProjectCard({
  project,
  tasks,
  onOpen,
  onToggleStar,
  onTogglePin,
  onStatus,
  onProgress,
  onTaskToggle,
  menuItems
}: {
  project: Project
  tasks: Task[]
  onOpen: () => void
  onToggleStar: () => void
  onTogglePin: () => void
  onStatus: (s: Project['status']) => void
  onProgress: (v: number) => void
  onTaskToggle?: (taskId: string) => void
  menuItems: MenuItem[]
}) {
  const done = tasks.filter((t) => t.status === 'done').length
  const health = projectHealth(project)
  const dh = dueHealth(project.dueDate, project.status)
  const dueColor =
    dh === 'overdue' ? 'var(--danger)' : dh === 'today' ? 'var(--warning)' : dh === 'soon' ? 'var(--attention)' : undefined
  const nextTasks = tasks.filter((t) => t.status !== 'done').slice(0, 3)

  return (
    <article
      className="panel project-card card-hover relative group overflow-hidden flex flex-col cursor-pointer"
      onClick={onOpen}
      style={{ '--project-color': project.color } as React.CSSProperties}
    >
      {/* 顶部色条：悬停时从中间向两侧延展 */}
      <div
        className="absolute top-0 left-0 right-0 h-[3px] origin-center transition-transform duration-[450ms] [transition-timing-function:var(--ease-out)] group-hover:scale-x-[1.02]"
        style={{
          background: `linear-gradient(90deg, ${project.color}, color-mix(in srgb, ${project.color} 45%, transparent))`
        }}
      />

      <div className="p-4 pb-3.5 flex-1 flex flex-col">
        {/* 标题行 */}
        <div className="flex items-start gap-2.5 mb-2.5">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              {project.pinned && <Icon.Pin size={12} filled style={{ color: project.color, flexShrink: 0 }} />}
              <h3 className="t-title text-[14px] truncate leading-tight">{project.name}</h3>
            </div>
            {project.summary && (
              <p className="text-[12px] mt-1 t-sub line-clamp-2 leading-relaxed">{truncate(project.summary, 90)}</p>
            )}
          </div>
          <div className="flex items-center gap-0.5 shrink-0 -mt-0.5">
            <button
              onClick={(e) => { e.stopPropagation(); onToggleStar() }}
              className="btn-icon !w-6 !h-6 opacity-0 group-hover:opacity-100 transition-opacity"
              style={{ color: project.starred ? 'var(--warning)' : 'var(--text-3)' }}
              aria-label="收藏"
            >
              <Icon.Star size={13} filled={project.starred} />
            </button>
            <Dropdown
              width={190}
              trigger={({ toggle }) => (
                <button
                  onClick={(e) => { e.stopPropagation(); toggle() }}
                  className="btn-icon !w-6 !h-6 opacity-0 group-hover:opacity-100 transition-opacity"
                  aria-label="更多操作"
                >
                  <Icon.More size={14} />
                </button>
              )}
              items={[
                {
                  id: 'pin',
                  label: project.pinned ? '取消置顶' : '置顶',
                  icon: <Icon.Pin size={13} />,
                  onSelect: () => onTogglePin()
                },
                { id: 'sep1', label: '', separator: true },
                ...(Object.keys(STATUS_META) as Project['status'][])
                  .filter((s) => s !== project.status)
                  .map((s) => ({
                    id: `st-${s}`,
                    label: `标记为${STATUS_META[s].label}`,
                    checked: false,
                    onSelect: () => onStatus(s)
                  })),
                { id: 'sep2', label: '', separator: true },
                ...menuItems
              ]}
            />
          </div>
        </div>

        {/* 状态与优先级 */}
        <div className="flex items-center gap-2 mb-3 flex-wrap">
          <StatusPill status={project.status} size="sm" />
          <PriorityBars priority={project.priority} />
          {project.dueDate && project.status !== 'done' && (
            <span
              className="inline-flex items-center gap-1 text-[10.5px] font-semibold t-num"
              style={{ color: dueColor || 'var(--text-3)' }}
            >
              <Icon.Clock size={11} />
              {dueText(project.dueDate, project.status)}
            </span>
          )}
        </div>

        {/* 进度区 */}
        <div className="flex items-center gap-3 mb-3">
          <div className="flex-1 min-w-0">
            <ProgressBar value={project.progress} color={project.color} />
            <div className="flex items-center justify-between mt-1.5 text-[10.5px]">
              <span className="t-mute t-num">
                {done}/{tasks.length} 任务完成
              </span>
              <span className="t-mute t-num">更新于 {relativeTime(project.updatedAt)}</span>
            </div>
          </div>
          <ProgressRing value={project.progress} size={42} stroke={4.5} color={project.color}>
            <span className="text-[11px] font-bold t-num" style={{ color: 'var(--text)' }}>
              {project.progress}
            </span>
          </ProgressRing>
        </div>

        {/* 下一个任务 */}
        {nextTasks.length > 0 && (
          <div
            className="rounded-[10px] p-2 mb-2.5 space-y-1"
            style={{ background: 'var(--bg-hover)' }}
          >
            {nextTasks.map((t) => (
              <div key={t.id} className="flex items-center gap-2 group/t min-w-0">
                {onTaskToggle && (
                  <Checkbox checked={false} onChange={() => onTaskToggle(t.id)} size={15} />
                )}
                <span className="text-[11.5px] truncate flex-1" style={{ color: 'var(--text-2)' }}>
                  {t.title}
                </span>
                {t.priority === 'urgent' || t.priority === 'high' ? (
                  <span className={`text-[10px] font-bold shrink-0 ${PRIORITY_META[t.priority].text}`}>
                    {PRIORITY_META[t.priority].label}
                  </span>
                ) : null}
              </div>
            ))}
          </div>
        )}

        {/* 技术栈与标签 */}
        <div className="mt-auto flex flex-wrap gap-1">
          {project.stack.slice(0, 3).map((s) => (
            <span key={s} className="chip !h-[18px] !text-[10px] !px-1.5" style={{ color: project.color, borderColor: `color-mix(in srgb, ${project.color} 26%, transparent)`, background: `color-mix(in srgb, ${project.color} 10%, transparent)` }}>
              {s}
            </span>
          ))}
          {project.stack.length > 3 && <span className="chip !h-[18px] !text-[10px] !px-1.5">+{project.stack.length - 3}</span>}
          {project.tags.slice(0, 2).map((t) => (
            <TagChip key={t} label={t} />
          ))}
          {project.tags.length > 2 && <span className="chip !h-[18px] !text-[10px] !px-1.5">+{project.tags.length - 2}</span>}
        </div>
      </div>

      {/* 悬浮快捷进度条 */}
      <div
        className="px-4 py-2 border-t flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200"
        style={{ borderColor: 'var(--line)', background: 'var(--bg-panel-2)' }}
      >
        <Icon.Edit size={12} style={{ color: 'var(--text-3)' }} />
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={project.progress}
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => onProgress(Number(e.target.value))}
          className="flex-1 h-1 accent-current cursor-pointer"
          style={{ accentColor: project.color }}
        />
        <span className="text-[10.5px] t-num font-semibold" style={{ color: project.color, width: 30, textAlign: 'right' }}>
          {project.progress}%
        </span>
      </div>
    </article>
  )
}

/* ================================================================
   项目列表行
   ================================================================ */

export function ProjectRow({
  project,
  tasks,
  onOpen,
  onToggleStar,
  menuItems
}: {
  project: Project
  tasks: Task[]
  onOpen: () => void
  onToggleStar: () => void
  menuItems: MenuItem[]
}) {
  const done = tasks.filter((t) => t.status === 'done').length
  const dh = dueHealth(project.dueDate, project.status)
  const dueColor = dh === 'overdue' ? 'var(--danger)' : dh === 'today' ? 'var(--warning)' : dh === 'soon' ? 'var(--attention)' : undefined

  return (
    <tr
      onClick={onOpen}
      className="group transition-colors cursor-pointer"
      style={{ borderBottom: '1px solid var(--line)' }}
      onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--bg-hover)')}
      onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
    >
      <td className="py-2.5 pl-3 pr-2 w-[34%]">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-1.5 h-8 rounded-full shrink-0" style={{ background: project.color }} />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              {project.pinned && <Icon.Pin size={11} filled style={{ color: project.color }} />}
              <span className="text-[13px] font-semibold truncate">{project.name}</span>
            </div>
            {project.summary && <div className="text-[11px] t-mute truncate mt-0.5">{project.summary}</div>}
          </div>
        </div>
      </td>
      <td className="px-2 py-2.5">
        <StatusPill status={project.status} size="sm" />
      </td>
      <td className="px-2 py-2.5">
        <PriorityBars priority={project.priority} />
      </td>
      <td className="px-2 py-2.5 w-[190px]">
        <div className="flex items-center gap-2.5">
          <div className="flex-1">
            <ProgressBar value={project.progress} color={project.color} height={4} />
          </div>
          <span className="text-[11px] font-semibold t-num w-8 text-right" style={{ color: 'var(--text-2)' }}>
            {project.progress}%
          </span>
        </div>
        <div className="text-[10px] t-mute mt-1 t-num">
          {done}/{tasks.length} 任务
        </div>
      </td>
      <td className="px-2 py-2.5">
        <span className="text-[11.5px] t-num" style={{ color: dueColor || 'var(--text-3)' }}>
          {project.dueDate ? dueText(project.dueDate, project.status) : '—'}
        </span>
      </td>
      <td className="px-2 py-2.5">
        <div className="flex gap-1 flex-wrap max-w-[150px]">
          {project.stack.slice(0, 2).map((s) => (
            <span key={s} className="chip !h-[17px] !text-[9.5px] !px-1.5">{s}</span>
          ))}
          {project.stack.length > 2 && <span className="chip !h-[17px] !text-[9.5px] !px-1.5">+{project.stack.length - 2}</span>}
        </div>
      </td>
      <td className="pl-2 pr-3 py-2.5 text-right">
        <div className="flex items-center gap-0.5 justify-end">
          <button
            onClick={(e) => { e.stopPropagation(); onToggleStar() }}
            className="btn-icon !w-7 !h-7"
            style={{ color: project.starred ? 'var(--warning)' : 'var(--text-3)' }}
          >
            <Icon.Star size={13} filled={project.starred} />
          </button>
          <Dropdown
            width={180}
            trigger={({ toggle }) => (
              <button onClick={(e) => { e.stopPropagation(); toggle() }} className="btn-icon !w-7 !h-7">
                <Icon.More size={14} />
              </button>
            )}
            items={menuItems}
          />
        </div>
      </td>
    </tr>
  )
}
