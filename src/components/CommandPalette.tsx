import React, { useState, useEffect, useMemo, useRef } from 'react'
import { createPortal } from 'react-dom'
import type { AppState, Project, ProjectStatus } from '../types'
import { STATUS_META, ACCENTS, type AccentName } from '../types'
import { Icon } from './icons'

export interface Command {
  id: string
  label: string
  hint?: string
  group: string
  icon: React.ReactNode
  keywords?: string
  shortcut?: string
  run: () => void
  /**
   * 次级动作，按 ⇧↵ 触发。
   * Linear 的精髓是「搜到即操作」：找到任务后直接勾完，
   * 不必再进详情页翻找。命令面板是最高频的入口，动作就该在这里做完。
   */
  altRun?: () => void
  altHint?: string
}

export function CommandPalette({
  open,
  onClose,
  state,
  commands
}: {
  open: boolean
  onClose: () => void
  state: AppState
  commands: Command[]
}) {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (open) {
      setQuery('')
      setActive(0)
      setTimeout(() => inputRef.current?.focus(), 30)
    }
  }, [open])

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return commands.filter((c) => c.group !== '项目')
    return commands
      .map((c) => {
        const hay = `${c.label} ${c.hint || ''} ${c.keywords || ''} ${c.group}`.toLowerCase()
        const idx = hay.indexOf(q)
        if (idx < 0) return null
        return { cmd: c, score: idx + (c.label.toLowerCase().startsWith(q) ? -100 : 0) }
      })
      .filter(Boolean)
      .sort((a, b) => a!.score - b!.score)
      .map((x) => x!.cmd)
  }, [query, commands])

  useEffect(() => {
    setActive(0)
  }, [query])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      } else if (e.key === 'ArrowDown') {
        e.preventDefault()
        setActive((a) => Math.min(results.length - 1, a + 1))
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setActive((a) => Math.max(0, a - 1))
      } else if (e.key === 'Enter') {
        e.preventDefault()
        const cmd = results[active]
        if (cmd) {
          // ⇧↵ 走次级动作（如直接把任务勾完）；没有次级动作则退回主动作
          if (e.shiftKey && cmd.altRun) cmd.altRun()
          else cmd.run()
          onClose()
        }
      }
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [open, results, active, onClose])

  useEffect(() => {
    const el = listRef.current?.querySelector(`[data-idx="${active}"]`)
    el?.scrollIntoView({ block: 'nearest' })
  }, [active])

  if (!open) return null

  const grouped = new Map<string, Command[]>()
  for (const c of results) {
    const arr = grouped.get(c.group) || []
    arr.push(c)
    grouped.set(c.group, arr)
  }

  let idx = -1

  return createPortal(
    <div className="fixed inset-0 z-[500] flex items-start justify-center pt-[14vh]">
      <div className="absolute inset-0 bg-black/58 backdrop-blur-[4px] animate-fade-in" onClick={onClose} />
      <div
        className="relative panel shadow-lint flex flex-col overflow-hidden animate-scale-in"
        style={{ width: 620, maxWidth: '92vw', maxHeight: '70vh', boxShadow: '0 24px 70px -12px rgba(0,0,0,.6)' }}
      >
        <div className="flex items-center gap-2.5 px-4 h-12 shrink-0 border-b" style={{ borderColor: 'var(--line)' }}>
          <Icon.Search size={16} style={{ color: 'var(--text-3)' }} />
          <input
            ref={inputRef}
            className="flex-1 bg-transparent outline-none text-[14px]"
            style={{ color: 'var(--text)' }}
            placeholder="搜索项目、跳转到页面、执行命令…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <span className="kbd">Esc</span>
        </div>

        <div ref={listRef} className="scroll-area flex-1 py-1.5 min-h-0">
          {results.length === 0 ? (
            <div className="py-10 text-center">
              <div className="text-[13px] t-mute">没有匹配的命令或项目</div>
              <div className="text-[11.5px] t-mute mt-1">试试「新建」「视图」「导出」</div>
            </div>
          ) : (
            Array.from(grouped.entries()).map(([group, items]) => (
              <div key={group} className="mb-1">
                <div className="px-4 py-1 text-[10px] font-bold uppercase tracking-wider t-mute">{group}</div>
                {items.map((c) => {
                  idx += 1
                  const i = idx
                  const isActive = i === active
                  return (
                    <button
                      key={c.id}
                      data-idx={i}
                      onMouseEnter={() => setActive(i)}
                      onClick={() => {
                        c.run()
                        onClose()
                      }}
                      className="w-full flex items-center gap-2.5 px-4 h-9 text-left transition-colors"
                      style={{ background: isActive ? 'var(--accent-soft)' : 'transparent' }}
                    >
                      <span
                        className="w-6 h-6 rounded-lg grid place-items-center shrink-0"
                        style={{
                          background: isActive ? 'var(--accent)' : 'var(--bg-hover)',
                          color: isActive ? '#fff' : 'var(--text-3)'
                        }}
                      >
                        {c.icon}
                      </span>
                      <span
                        className="text-[13px] font-medium truncate flex-1"
                        style={{ color: isActive ? 'var(--accent-fg)' : 'var(--text-2)' }}
                      >
                        {c.label}
                      </span>
                      {c.hint && <span className="text-[11px] t-mute truncate max-w-[180px]">{c.hint}</span>}
                      {c.id.startsWith('go-') && (
                        <span className="chip !h-[17px] !text-[10px] shrink-0">{STATUS_META[(c.id.replace('go-', '') as ProjectStatus)]?.label}</span>
                      )}
                    </button>
                  )
                })}
              </div>
            ))
          )}
        </div>

        <div
          className="flex items-center gap-4 px-4 h-9 shrink-0 border-t text-[10.5px] t-mute"
          style={{ borderColor: 'var(--line)', background: 'var(--bg-panel-2)' }}
        >
          <span className="flex items-center gap-1">
            <span className="kbd">↑</span>
            <span className="kbd">↓</span>
            选择
          </span>
          <span className="flex items-center gap-1">
            <span className="kbd">Enter</span>
            执行
          </span>
          <span className="flex items-center gap-1">
            <span className="kbd">Esc</span>
            关闭
          </span>
          {/* 次级动作只在当前项支持时才提示 —— 避免误导用户按了没反应 */}
          {results[active]?.altRun && (
            <span className="flex items-center gap-1" style={{ color: 'var(--accent-fg)' }}>
              <span className="kbd">⇧</span>
              <span className="kbd">↵</span>
              {results[active].altHint || '次级动作'}
            </span>
          )}
          <span className="ml-auto t-num">{results.length} 条结果</span>
        </div>
      </div>
    </div>,
    document.body
  )
}
