import React from 'react'
import { Icon } from './icons'
import { STATUS_META } from '../types'
import type { ProjectStatus } from '../types'
import { Logo } from './TitleBar'
import { Tooltip } from './ui'
import { computeStats } from '../lib/selectors'
import type { AppState } from '../types'

export type RouteName =
  | 'dashboard'
  | 'projects'
  | 'focus'
  | 'insights'
  | 'timeline'
  | 'archive'
  | 'settings'

export function Sidebar({
  state,
  route,
  statusFilter,
  onRoute,
  onFilterStatus,
  onNew,
  onOpenPalette,
  onToggleTheme,
  collapsed,
  onToggleCollapse
}: {
  state: AppState
  route: RouteName
  statusFilter: ProjectStatus | 'all' | 'starred'
  onRoute: (r: RouteName) => void
  onFilterStatus: (s: ProjectStatus) => void
  onNew: () => void
  onOpenPalette: () => void
  onToggleTheme: () => void
  collapsed: boolean
  onToggleCollapse: () => void
}) {
  const stats = computeStats(state)
  const dark = state.settings.theme === 'dark'

  const nav: { id: RouteName; label: string; icon: React.ReactNode; badge?: number; tone?: string }[] = [
    { id: 'dashboard', label: '总览', icon: <Icon.Dashboard size={15.5} /> },
    { id: 'projects', label: '全部项目', icon: <Icon.Layers size={15.5} />, badge: stats.total - stats.archived },
    { id: 'focus', label: '今日聚焦', icon: <Icon.Target size={15.5} />, badge: stats.taskOverdue + stats.taskDueToday, tone: stats.taskOverdue > 0 ? 'var(--danger)' : undefined },
    { id: 'timeline', label: '时间线', icon: <Icon.Timeline size={15.5} /> },
    { id: 'archive', label: '归档', icon: <Icon.Archive size={15.5} />, badge: stats.archived }
  ]

  const statusOrder: ProjectStatus[] = ['active', 'blocked', 'planning', 'paused', 'done']
  const hasProjects = state.projects.length > 0

  return (
    <aside
      className="shrink-0 flex flex-col transition-all duration-200"
      style={{
        width: collapsed ? 52 : 208,
        background: 'var(--chrome-bg)',
        borderRight: '1px solid var(--line)'
      }}
    >
      {/* 品牌区 */}
      <div className="h-[52px] shrink-0 flex items-center gap-2.5 px-3.5">
        <Logo size={22} />
        {!collapsed && (
          <div className="min-w-0">
            <div className="text-[13px] font-bold leading-none tracking-tight">OrbitDeck</div>
            <div className="text-[10px] leading-none mt-1 t-mute">开发者项目指挥中心</div>
          </div>
        )}
      </div>

      {/* 快捷搜索 */}
      <div className="px-2.5 pb-2.5">
        <button
          onClick={onOpenPalette}
          className="w-full h-8 flex items-center gap-2 px-2.5 rounded-[9px] transition-colors group"
          style={{ background: 'var(--bg-hover)', border: '1px solid var(--line)' }}
        >
          <Icon.Search size={14} className="shrink-0" style={{ color: 'var(--text-3)' }} />
          {!collapsed && (
            <>
              <span className="text-[12px] flex-1 text-left" style={{ color: 'var(--text-3)' }}>
                搜索 / 命令
              </span>
              <span className="kbd shrink-0">Ctrl K</span>
            </>
          )}
        </button>
      </div>

      {/* 新建项目 */}
      <div className="px-2.5 pb-2.5">
        <button
          onClick={onNew}
          className="w-full btn btn-primary !h-8 !text-[12.5px]"
          title="新建项目 (Ctrl+N)"
        >
          <Icon.Plus size={15} />
          {!collapsed && <span>新建项目</span>}
        </button>
      </div>

      <div className="flex-1 scroll-area no-scrollbar px-2.5 pb-2">
        {/* 主导航 */}
        <div className="space-y-0.5">
          {nav.map((n) => (
            <button
              key={n.id}
              onClick={() => onRoute(n.id)}
              className={`nav-item w-full ${route === n.id ? 'active' : ''}`}
            >
              <span className="shrink-0">{n.icon}</span>
              {!collapsed && <span className="flex-1 text-left truncate">{n.label}</span>}
              {!collapsed && n.badge !== undefined && n.badge > 0 && (
                <span
                  className="text-[10.5px] font-bold px-1.5 h-[17px] min-w-[17px] grid place-items-center rounded-full t-num nav-badge-pop"
                  style={{
                    background: n.tone ? `color-mix(in srgb, ${n.tone} 20%, transparent)` : 'var(--bg-active)',
                    color: n.tone || 'var(--text-3)'
                  }}
                >
                  {n.badge}
                </span>
              )}
              {collapsed && n.badge !== undefined && n.badge > 0 && (
                <span
                  className="absolute right-1.5 top-1.5 w-1.5 h-1.5 rounded-full"
                  style={{ background: n.tone || 'var(--accent)' }}
                />
              )}
            </button>
          ))}
        </div>

        {/* 状态分组 */}
        {!collapsed && hasProjects && (
          <>
            <div className="h-px my-3 divider" />
            <div className="t-label px-2 mb-1.5 flex items-center justify-between">
              <span>按状态</span>
              <span className="t-num">{stats.total - stats.archived}</span>
            </div>
            <div className="space-y-0.5">
              {statusOrder.map((st) => {
                const count = state.projects.filter((p) => p.status === st && !p.archived).length
                if (!count) return null
                const meta = STATUS_META[st]
                return (
                  <button
                    key={st}
                    onClick={() => onFilterStatus(st)}
                    className={`nav-item w-full !h-[30px] ${route === 'projects' && statusFilter === st ? 'active' : ''}`}
                    title={`${meta.label} · ${count} 个项目`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${meta.dot}`} />
                    <span className="flex-1 text-left truncate text-[12.5px]">{meta.label}</span>
                    <span className="text-[11px] t-num t-mute">{count}</span>
                  </button>
                )
              })}
            </div>
          </>
        )}
      </div>

      {/* 底部：连续推进 + 主题 */}
      <div className="shrink-0 px-2.5 py-2.5 border-t" style={{ borderColor: 'var(--line)' }}>
        {!collapsed && stats.streak > 0 && (
          <div
            className="flex items-center gap-2 px-2.5 h-8 mb-1.5 rounded-[9px]"
            style={{ background: 'var(--accent-soft)' }}
          >
            <Icon.Fire size={14} style={{ color: 'var(--accent-fg)' }} />
            <span className="text-[11.5px] font-semibold" style={{ color: 'var(--accent-fg)' }}>
              连续推进 {stats.streak} 天
            </span>
            <span className="text-[10.5px] ml-auto t-num" style={{ color: 'var(--accent-fg)', opacity: 0.7 }}>
              7日完成 {stats.velocity7}
            </span>
          </div>
        )}
        <div className="space-y-0.5">
          <Tooltip label={collapsed ? '设置' : ''}>
            <button
              onClick={() => onRoute('settings')}
              className={`nav-item w-full ${route === 'settings' ? 'active' : ''}`}
            >
              <Icon.Settings size={15.5} className="shrink-0" />
              {!collapsed && <span>设置</span>}
            </button>
          </Tooltip>
          <Tooltip label={dark ? '浅色主题' : '深色主题'}>
            <button onClick={onToggleTheme} className="nav-item w-full">
              {dark ? <Icon.Sun size={15.5} className="shrink-0" /> : <Icon.Moon size={15.5} className="shrink-0" />}
              {!collapsed && <span>{dark ? '浅色模式' : '深色模式'}</span>}
            </button>
          </Tooltip>
        </div>
      </div>

      {/* 折叠把手 */}
      <button
        onClick={onToggleCollapse}
        className="absolute left-[196px] bottom-3 w-6 h-6 rounded-lg grid place-items-center transition-all duration-200 hover:scale-110"
        style={{
          background: 'var(--bg-panel)',
          border: '1px solid var(--line)',
          color: 'var(--text-3)',
          left: collapsed ? 40 : 196
        }}
        aria-label={collapsed ? '展开侧栏' : '收起侧栏'}
      >
        {collapsed ? <Icon.ChevronRight size={12} /> : <Icon.ChevronLeft size={12} />}
      </button>
    </aside>
  )
}
