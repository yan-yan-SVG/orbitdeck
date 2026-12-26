import React, { useState, useEffect, useRef } from 'react'
import { Icon } from './icons'
import { ProgressRing, Tooltip } from './ui'

type Mode = 'work' | 'short' | 'long'

export interface PomodoroCfg {
  work: number
  shortBreak: number
  longBreak: number
  rounds: number
}

/** 某模式对应的完整时长（分钟）。切换 / 重置 / 跳过全部经此换算，禁止再出现 25/5/15 字面量。 */
export function modeMinutes(mode: Mode, cfg: PomodoroCfg): number {
  return mode === 'work' ? cfg.work : mode === 'short' ? cfg.shortBreak : cfg.longBreak
}

export interface PomodoroState {
  mode: Mode
  secondsLeft: number
  running: boolean
  round: number
  projectId: string | null
  endAt: number | null
}

export function makePomodoro(cfg: PomodoroCfg): PomodoroState {
  return { mode: 'work', secondsLeft: cfg.work * 60, running: false, round: 1, projectId: null, endAt: null }
}

export function Pomodoro({
  state,
  cfg,
  projects,
  onChange,
  onFocusStart
}: {
  state: PomodoroState
  /** 设置里的时长定义（分钟）——组件内所有时长换算的唯一来源 */
  cfg: PomodoroCfg
  projects: { id: string; name: string; color: string }[]
  onChange: (s: PomodoroState) => void
  onFocusStart?: (projectId: string | null) => void
}) {
  const [projectId, setProjectId] = useState<string | null>(state.projectId)
  const stateRef = useRef(state)
  stateRef.current = state

  /*
   * 计时循环：以 endAt 时间戳为唯一事实来源。
   *
   * ⚠️ 之前用 requestAnimationFrame 累减 —— 窗口最小化 / 隐藏时 rAF 不触发，
   * 计时在后台**完全停摆**，到点了也不提醒（Iso 组件早已处理过这个坑，这里漏了）。
   * 现在：
   *   · 每 500ms 用 endAt − now 重算剩余秒数，任何节流 / 掉帧都不会累积误差
   *   · visibilitychange / focus 时立即补一次同步，从后台回来马上校正
   *   · 系统通知由主进程独立定时器负责准点弹出（见 App.tsx 与 main.js）
   */
  useEffect(() => {
    if (!state.running || !state.endAt) return
    const sync = () => {
      const cur = stateRef.current
      if (!cur.running || !cur.endAt) return
      const left = Math.max(0, Math.round((cur.endAt - Date.now()) / 1000))
      if (left === cur.secondsLeft) return
      onChange(
        left <= 0
          ? { ...cur, secondsLeft: 0, running: false, endAt: null }
          : { ...cur, secondsLeft: left }
      )
    }
    const iv = window.setInterval(sync, 500)
    document.addEventListener('visibilitychange', sync)
    window.addEventListener('focus', sync)
    sync()
    return () => {
      window.clearInterval(iv)
      document.removeEventListener('visibilitychange', sync)
      window.removeEventListener('focus', sync)
    }
  }, [state.running, state.endAt, onChange])

  const total = modeMinutes(state.mode, cfg)
  const min = Math.floor(state.secondsLeft / 60)
  const sec = state.secondsLeft % 60
  // clamp：切换自定义时长后 secondsLeft 可能短暂大于 total，进度环不允许出现负值
  const pct = Math.max(0, Math.min(100, ((total * 60 - state.secondsLeft) / (total * 60)) * 100))

  const modeColor = state.mode === 'work' ? 'var(--accent)' : state.mode === 'short' ? 'var(--success)' : 'var(--info)'
  const modeLabel = state.mode === 'work' ? '专注' : state.mode === 'short' ? '短休息' : '长休息'

  const switchMode = (m: Mode) => {
    onChange({ ...state, mode: m, secondsLeft: modeMinutes(m, cfg) * 60, running: false, endAt: null })
  }

  const toggle = () => {
    if (state.running) {
      onChange({ ...state, running: false, endAt: null })
      return
    }
    if (onFocusStart) onFocusStart(projectId)
    const secs = state.secondsLeft > 0 ? state.secondsLeft : modeMinutes(state.mode, cfg) * 60
    onChange({
      ...state,
      running: true,
      secondsLeft: secs,
      endAt: Date.now() + secs * 1000,
      projectId
    })
  }

  const reset = () => {
    onChange({ ...state, secondsLeft: modeMinutes(state.mode, cfg) * 60, running: false, endAt: null })
  }

  /* 手动跳过 = 与自然完成完全相同的流转：专注 → 短/长休息（按轮次判定）；休息 → 下一轮专注 */
  const skip = () => {
    if (state.mode === 'work') {
      const nextMode: Mode = state.round % cfg.rounds === 0 ? 'long' : 'short'
      onChange({
        ...state,
        mode: nextMode,
        secondsLeft: modeMinutes(nextMode, cfg) * 60,
        running: false,
        endAt: null
      })
    } else {
      onChange({
        ...state,
        mode: 'work',
        round: state.round + 1,
        secondsLeft: cfg.work * 60,
        running: false,
        endAt: null
      })
    }
  }

  const setMinutes = (m: number) => {
    onChange({ ...state, secondsLeft: m * 60, running: false, endAt: null })
  }

  const [customMin, setCustomMin] = useState(total)

  useEffect(() => {
    if (!state.running) setCustomMin(Math.max(1, Math.ceil(state.secondsLeft / 60)))
  }, [state.mode, state.running])

  return (
    <div className="flex flex-col items-center">
      <h3 className="t-title text-[13px] mb-1 self-start flex items-center gap-1.5">
        <Icon.Timer size={14} style={{ color: modeColor }} />
        番茄钟
      </h3>

      <div className="flex items-center gap-0.5 p-0.5 rounded-[9px] mb-4 self-stretch" style={{ background: 'var(--bg-hover)' }}>
        {(['work', 'short', 'long'] as Mode[]).map((m) => (
          <button
            key={m}
            onClick={() => switchMode(m)}
            className="flex-1 h-7 rounded-md text-[11.5px] font-semibold transition-all"
            style={{
              background: state.mode === m ? 'var(--bg-panel)' : 'transparent',
              color: state.mode === m ? modeColor : 'var(--text-3)'
            }}
          >
            {m === 'work' ? '专注' : m === 'short' ? '短休' : '长休'}
          </button>
        ))}
      </div>

      <ProgressRing value={pct} size={168} stroke={9} color={modeColor}>
        <div className="text-center">
          <div className="text-[34px] font-bold t-num leading-none tracking-tight">
            {String(min).padStart(2, '0')}:{String(sec).padStart(2, '0')}
          </div>
          <div className="text-[11px] mt-1.5 font-semibold" style={{ color: modeColor }}>
            {modeLabel}
          </div>
          <div className="text-[10px] t-mute mt-0.5 t-num">
            第 {state.round} / {cfg.rounds} 轮
          </div>
        </div>
      </ProgressRing>

      <div className="flex items-center gap-2 mt-5">
        <button
          className="btn btn-ghost !px-2.5"
          onClick={reset}
          title="重置"
        >
          <Icon.Rotate size={15} />
        </button>
        <button
          className="btn !h-11 !px-6 !rounded-xl !text-[13.5px] font-bold"
          style={{
            background: state.running ? 'var(--bg-active)' : modeColor,
            color: state.running ? 'var(--text)' : '#fff',
            boxShadow: state.running ? 'none' : `0 6px 20px -6px ${modeColor}`
          }}
          onClick={toggle}
        >
          {state.running ? <Icon.Pause size={16} /> : <Icon.Play size={16} />}
          {state.running ? '暂停' : '开始专注'}
        </button>
        <button className="btn btn-ghost !px-2.5" onClick={skip} title="跳过">
          <Icon.ChevronRight size={16} />
        </button>
      </div>

      {/* 时长设置 */}
      <div className="w-full mt-4">
        <div className="flex items-center gap-2">
          <span className="text-[10.5px] t-mute shrink-0">时长</span>
          <input
            type="range"
            min={1}
            max={60}
            value={customMin}
            onChange={(e) => setCustomMin(Number(e.target.value))}
            onMouseUp={() => setMinutes(customMin)}
            onKeyUp={() => setMinutes(customMin)}
            className="flex-1 h-1 cursor-pointer"
            style={{ accentColor: modeColor }}
          />
          <span className="text-[11px] font-semibold t-num w-12 text-right" style={{ color: modeColor }}>
            {customMin} 分钟
          </span>
        </div>
      </div>

      {/* 关联项目 */}
      <div className="w-full mt-3">
        <select
          className="field !h-8 !text-[11.5px]"
          value={projectId || ''}
          onChange={(e) => setProjectId(e.target.value || null)}
        >
          <option value="">不关联项目</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      <div className="w-full mt-4 pt-3 border-t" style={{ borderColor: 'var(--line)' }}>
        <div className="flex items-center gap-2 text-[11px]">
          <Icon.Sparkle size={13} style={{ color: 'var(--accent-fg)' }} />
          <span className="t-sub">一次专注 = 一次有效推进</span>
        </div>
        <p className="text-[10.5px] t-mute mt-1.5 leading-relaxed">
          建议一次专注只做一件事：写完一个模块、解决一个 bug，或者推掉一段需求。
        </p>
      </div>
    </div>
  )
}
