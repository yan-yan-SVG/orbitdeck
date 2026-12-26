import React, { useMemo, useState } from 'react'
import type { AppState } from '../types'
import { Icon } from '../components/icons'
import { IsoCity } from '../components/IsoCity'
import { TechGraph } from '../components/TechGraph'
import { IsoGantt } from '../components/IsoGantt'
import { RollNumber, RollProgress, Stagger } from '../components/Motion'
import { computeStats, burndown, velocity, stalledProjects, projectHealth } from '../lib/selectors'

/**
 * 数据洞察页（Insights）
 *
 * ── 为什么要独立成页 ────────────────────────────────────
 * 调研发现 Linear 在 2025 年推出 Insights 后**停止外包 dashboard** ——
 * 因为这些派生数据散落在各页面时，用户根本不会去看。
 *
 * OrbitDeck 此前的问题一样：燃尽在项目抽屉、速度在仪表盘、停滞提醒在仪表盘、
 * 健康度在项目抽屉。四个视角回答四个问题，但没有一个地方能一次看完。
 *
 * 现在集中到一页，且**先给结论再看图** ——
 * 打开页面第一眼应该知道「今天该干什么」，而不是先欣赏一张图。
 */

type Tab = 'overview' | 'city' | 'gantt' | 'tech' | 'deps'

export function InsightsPage({
  state,
  onOpenProject
}: {
  state: AppState
  onOpenProject: (id: string) => void
}) {
  const [tab, setTab] = useState<Tab>('overview')

  const stats = useMemo(() => computeStats(state), [state])
  const burn = useMemo(() => burndown(state, 14), [state])
  const vel = useMemo(() => velocity(state, 6), [state])
  const stalled = useMemo(() => stalledProjects(state, 14), [state])
  const risk = useMemo(
    () =>
      state.projects
        .filter((p) => !p.archived && p.status !== 'done')
        .map((p) => ({ p, h: projectHealth(p) }))
        .filter((x) => x.h.level !== 'good')
        .sort((a, b) => (a.h.level === 'risk' ? -1 : 1)),
    [state.projects, state.tasks]
  )

  const tabs: { k: Tab; label: string; hint: string }[] = [
    { k: 'overview', label: '总览', hint: '结论先看这里' },
    { k: 'city', label: '项目城市', hint: '结构与烂尾' },
    { k: 'gantt', label: '立体排期', hint: '撞期一眼可见' },
    { k: 'tech', label: '技术栈图谱', hint: '有没有该抽的公共层' },
    { k: 'deps', label: '任务依赖', hint: '阻塞与循环' }
  ]

  return (
    <div className="flex flex-col gap-3.5">
      {/* ── 结论区：先说该做什么 ── */}
      <div className="panel p-4">
        <div className="flex items-center justify-between mb-3.5">
          <div>
            <h2 className="t-title text-[14px]">数据洞察</h2>
            <p className="text-[11px] t-mute mt-0.5">
              {stalled.length > 0
                ? `${stalled.length} 个项目停滞超两周，${risk.length} 个项目健康度异常`
                : risk.length > 0
                  ? `${risk.length} 个项目需要留意`
                  : '当前没有需要干预的项目'}
            </p>
          </div>
          <div className="flex items-center gap-1">
            {tabs.map((t) => (
              <button
                key={t.k}
                onClick={() => setTab(t.k)}
                title={t.hint}
                className="text-[11.5px] px-2.5 h-[26px] rounded-[8px] transition-all duration-150"
                style={{
                  background: tab === t.k ? 'var(--accent-soft)' : 'transparent',
                  color: tab === t.k ? 'var(--accent-fg)' : 'var(--text-3)',
                  fontWeight: tab === t.k ? 600 : 400
                }}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* 四个核心数字，用 roll 动画 —— 数字瞬切会让人错过"进度在推进"的因果 */}
        <div className="grid grid-cols-4 gap-3">
          <MetricCard
            label="进行中项目"
            value={stats.byStatus.active ?? 0}
            suffix="个"
            hint={stats.byStatus.blocked ? `${stats.byStatus.blocked} 个阻塞` : '无阻塞'}
            tone={stats.byStatus.blocked ? 'var(--warning)' : 'var(--success)'}
          />
          <MetricCard
            label="待完成任务"
            value={stats.taskTotal - stats.taskDone}
            suffix="项"
            hint={`进行中 ${stats.taskDoing} 项`}
            tone="var(--accent)"
          />
          <MetricCard
            label="近 7 日完成"
            value={vel.bars[vel.bars.length - 1]?.count ?? 0}
            suffix="项"
            hint={vel.trend >= 0 ? `趋势 +${vel.trend}%` : `趋势 ${vel.trend}%`}
            tone={vel.trend >= 0 ? 'var(--success)' : 'var(--warning)'}
          />
          <MetricCard
            label="停滞项目"
            value={stalled.length}
            suffix="个"
            hint={stalled.length > 0 ? '建议继续或归档' : '全部活跃'}
            tone={stalled.length > 0 ? 'var(--danger)' : 'var(--success)'}
          />
        </div>
      </div>

      {/* ── 分视图内容 ── */}
      {tab === 'overview' && (
        <div className="flex flex-col gap-3.5">
          <div className="grid grid-cols-2 gap-3.5">
            {/* 燃尽 */}
            <div className="panel p-4">
              <h3 className="t-title text-[13px] mb-1">燃尽曲线</h3>
              <p className="text-[10.5px] t-mute mb-3">
                近 14 天剩余工作 vs 理想节奏
                {!burn.onTrack && burn.remaining > 0 && (
                  <span style={{ color: 'var(--warning)' }}> · 落后于理想线</span>
                )}
              </p>
              <BurndownChart data={burn} />
            </div>

            {/* 迭代速度 */}
            <div className="panel p-4">
              <h3 className="t-title text-[13px] mb-1">迭代速度</h3>
              <p className="text-[10.5px] t-mute mb-3">
                周均值{' '}
                <RollNumber value={vel.avgPerWeek} format={(n) => Math.round(n).toString()} /> 项 · 最佳{' '}
                {vel.bestWeek} 项
              </p>
              <VelocityChart data={vel} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            {/* 停滞 */}
            <div className="panel p-4">
              <h3 className="t-title text-[13px] mb-1">停滞项目</h3>
              <p className="text-[10.5px] t-mute mb-3">超过 14 天没有任何推进</p>
              {stalled.length === 0 ? (
                <div className="text-[11px] t-mute py-4 text-center">没有停滞项目</div>
              ) : (
                <Stagger className="flex flex-col gap-2">
                  {stalled.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => onOpenProject(p.id)}
                      className="flex items-center gap-2 text-left rounded-[8px] px-2 py-1.5 transition-colors"
                      style={{ background: 'var(--bg-panel-2)' }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--bg-hover)')}
                      onMouseLeave={(e) => (e.currentTarget.style.background = 'var(--bg-panel-2)')}
                    >
                      <span
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{ background: p.color }}
                      />
                      <span className="text-[11.5px] truncate flex-1">{p.name}</span>
                      <span className="text-[10px] t-mute t-num">
                        {Math.floor((Date.now() - new Date(p.updatedAt).getTime()) / 86400000)} 天
                      </span>
                    </button>
                  ))}
                </Stagger>
              )}
            </div>

            {/* 健康度 */}
            <div className="panel p-4">
              <h3 className="t-title text-[13px] mb-1">健康度异常</h3>
              <p className="text-[10.5px] t-mute mb-3">状态 · 完成率 · 截止压力 · 停滞时长 四维诊断</p>
              {risk.length === 0 ? (
                <div className="text-[11px] t-mute py-4 text-center">所有项目状态良好</div>
              ) : (
                <Stagger className="flex flex-col gap-2">
                  {risk.map(({ p, h }) => (
                    <button
                      key={p.id}
                      onClick={() => onOpenProject(p.id)}
                      className="rounded-[8px] px-2 py-1.5 text-left transition-colors"
                      style={{ background: 'var(--bg-panel-2)' }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--bg-hover)')}
                      onMouseLeave={(e) => (e.currentTarget.style.background = 'var(--bg-panel-2)')}
                    >
                      <div className="flex items-center gap-1.5 mb-0.5">
                        <span className="w-1.5 h-1.5 rounded-full" style={{ background: p.color }} />
                        <span className="text-[11.5px] truncate flex-1">{p.name}</span>
                        <span
                          className="text-[9.5px] px-1 rounded-[4px]"
                          style={{
                            background: h.level === 'risk' ? 'var(--danger-soft)' : 'var(--warning-soft)',
                            color: h.level === 'risk' ? 'var(--danger)' : 'var(--warning)',
                            fontWeight: 600
                          }}
                        >
                          {h.level === 'risk' ? '需处理' : '留意'}
                        </span>
                      </div>
                      <div className="text-[10px] t-mute leading-snug">{h.text}</div>
                    </button>
                  ))}
                </Stagger>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'city' && (
        <div className="panel p-4">
          <h3 className="t-title text-[13px] mb-1">项目城市</h3>
          <p className="text-[10.5px] t-mute mb-3">
            每栋楼是一个项目，楼层是任务。楼高但楼层稀疏 = 只开坑不填；顶部无灯 = 停滞。
          </p>
          <IsoCity state={state} height={460} onSelect={onOpenProject} />
        </div>
      )}

      {tab === 'gantt' && (
        <div className="panel p-4">
          <h3 className="t-title text-[13px] mb-1">立体排期</h3>
          <p className="text-[10.5px] t-mute mb-3">
            条长 = 工期，条上的亮段 = 已完成。按状态分五层纵向排开，
            撞期的地方条上方会立起一根小柱 —— 高度就是同期项目数。
          </p>
          <IsoGantt state={state} height={340} onSelect={onOpenProject} />
        </div>
      )}

      {tab === 'tech' && (
        <div className="panel p-4">
          <h3 className="t-title text-[13px] mb-1">技术栈图谱</h3>
          <p className="text-[10.5px] t-mute mb-3">
            线越粗说明被越多项目共用 —— 如果同一个技术栈出现在三个以上项目里，值得考虑抽公共层。
          </p>
          <TechGraph state={state} height={440} mode="tech" onSelect={onOpenProject} />
        </div>
      )}

      {tab === 'deps' && (
        <div className="panel p-4">
          <h3 className="t-title text-[13px] mb-1">任务依赖</h3>
          <p className="text-[10.5px] t-mute mb-3">
            从左到右是依赖顺序。红环 = 被未完成任务阻塞；出现循环依赖说明这组任务永远做不完。
          </p>
          <TechGraph state={state} height={420} mode="deps" onSelect={onOpenProject} />
          <DepEditorHint />
        </div>
      )}
    </div>
  )
}

/* ============================================================
   子组件
   ============================================================ */

function MetricCard({
  label,
  value,
  suffix,
  hint,
  tone
}: {
  label: string
  value: number
  suffix: string
  hint: string
  tone: string
}) {
  return (
    <div className="rounded-[12px] p-3" style={{ background: 'var(--bg-panel-2)', border: '1px solid var(--line)' }}>
      <div className="text-[10.5px] t-mute mb-1">{label}</div>
      <div className="flex items-baseline gap-1 mb-1.5">
        <RollNumber value={value} duration={700} className="text-[22px] font-bold" style={{ color: tone }} />
        <span className="text-[11px] t-mute">{suffix}</span>
      </div>
      <div className="text-[10px]" style={{ color: tone }}>
        {hint}
      </div>
    </div>
  )
}

/** 燃尽图：SVG 折线，理想线用虚线 */
function BurndownChart({ data }: { data: ReturnType<typeof burndown> }) {
  const W = 100
  const H = 46
  if (data.points.length === 0) return <div className="text-[11px] t-mute py-6 text-center">暂无数据</div>

  // 纵轴上限取「区间起点实际值」与 total 的较大者 —— 理想线从起点降到 0
  const max = Math.max(data.points[0].remaining, data.points[0].ideal, 1)
  const px = (i: number) => (i / Math.max(1, data.points.length - 1)) * W
  const py = (v: number) => H - (v / max) * H

  const actual = data.points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${px(i).toFixed(2)},${py(p.remaining).toFixed(2)}`)
    .join(' ')
  const ideal = data.points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${px(i).toFixed(2)},${py(p.ideal).toFixed(2)}`)
    .join(' ')

  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 120 }} preserveAspectRatio="none">
      {[0.25, 0.5, 0.75].map((f) => (
        <line
          key={f}
          x1="0"
          x2={W}
          y1={H * f}
          y2={H * f}
          stroke="var(--line)"
          strokeWidth="0.3"
          vectorEffect="non-scaling-stroke"
        />
      ))}
      <path d={ideal} fill="none" stroke="var(--text-3)" strokeWidth="1" strokeDasharray="3 2" vectorEffect="non-scaling-stroke" />
      <path d={actual} fill="none" stroke={data.onTrack ? 'var(--success)' : 'var(--warning)'} strokeWidth="2" vectorEffect="non-scaling-stroke" />
      <circle
        cx={px(data.points.length - 1)}
        cy={py(data.points[data.points.length - 1].remaining)}
        r="2.2"
        fill={data.onTrack ? 'var(--success)' : 'var(--warning)'}
      />
    </svg>
  )
}

/** 速度柱状图 */
function VelocityChart({ data }: { data: ReturnType<typeof velocity> }) {
  const max = Math.max(1, ...data.bars.map((w) => w.count))
  if (data.bars.length === 0) return <div className="text-[11px] t-mute py-6 text-center">暂无数据</div>

  return (
    <div className="flex items-end gap-2" style={{ height: 120 }}>
      {data.bars.map((w) => (
        <div key={w.weekStart} className="flex-1 flex flex-col items-center gap-1.5">
          <div className="text-[10px] t-num t-mute">{w.count}</div>
          <div
            className="w-full rounded-t-[4px]"
            style={{
              height: `${Math.max(3, (w.count / max) * 88)}px`,
              background: w.count === max ? 'var(--accent)' : 'var(--accent-soft)',
              borderTop: w.count === max ? '2px solid var(--accent)' : undefined,
              transition: 'height .5s var(--ease-out)'
            }}
          />
          <div className="text-[9.5px] t-mute">{w.label}</div>
        </div>
      ))}
    </div>
  )
}

function DepEditorHint() {
  return (
    <div className="mt-3 px-3 py-2 rounded-[10px] text-[10.5px] t-mute flex items-start gap-2" style={{ background: 'var(--bg-panel-2)' }}>
      <Icon.Info size={13} />
      <span>
        在任务编辑面板里可以给任务添加「依赖前置任务」。依赖数据会同时驱动这里的图谱与项目抽屉里的阻塞提示。
      </span>
    </div>
  )
}
