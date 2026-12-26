import React, { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { AppState, Task, Project } from '../types'
import { Icon } from './icons'

/**
 * 全局快速记录浮层
 *
 * 设计参考 Linear / Things 3 的 Quick Add：
 * 灵感闪现的那一秒最宝贵，不该先切页面、选项目、点新建。
 * 按 Cmd/Ctrl + Shift + A 唤起，输标题、回车即建，自动归属指定项目。
 *
 * 交互要点：
 *   - 上方输入标题，回车提交；Shift+回车换行可写描述
 *   - 左侧项目选择器支持键盘上下切换
 *   - 提交后不关闭，可连续录入多条（真实使用中往往是连着记 3-5 条）
 */
export function QuickAdd({
  state,
  open,
  onClose,
  onCreate,
  defaultProjectId,
  initialTitle
}: {
  state: AppState
  open: boolean
  onClose: () => void
  onCreate: (projectId: string, title: string, description: string) => void
  defaultProjectId?: string
  /** 打开时预填的标题（全局快捷键 / orbitdeck:// 深链传入） */
  initialTitle?: string
}) {
  const [title, setTitle] = useState('')
  const [desc, setDesc] = useState('')
  const [projectId, setProjectId] = useState(defaultProjectId || '')
  const [projectCursor, setProjectCursor] = useState(0)
  const [showProjects, setShowProjects] = useState(false)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  const projects = useMemo(
    () =>
      state.projects
        .filter((p) => !p.archived && p.status !== 'done')
        .sort((a, b) => {
          // 进行中的排前面，其余按最近更新
          const rank = (p: Project) => (p.status === 'active' ? 0 : 1)
          const r = rank(a) - rank(b)
          return r !== 0 ? r : b.updatedAt.localeCompare(a.updatedAt)
        }),
    [state.projects]
  )

  // 打开时重置并自动聚焦（initialTitle 有值时预填，光标落到末尾方便续写）
  useEffect(() => {
    if (!open) return
    setTitle(initialTitle || '')
    setDesc('')
    setProjectId(defaultProjectId || projects[0]?.id || '')
    setProjectCursor(0)
    setShowProjects(false)
    // 等一帧确保 DOM 已挂载
    requestAnimationFrame(() => {
      const el = inputRef.current
      el?.focus()
      if (initialTitle && el) {
        el.selectionStart = el.selectionEnd = el.value.length
      }
    })
  }, [open, defaultProjectId, initialTitle])

  if (!open) return null

  const submit = () => {
    const t = title.trim()
    if (!t || !projectId) return
    onCreate(projectId, t, desc.trim())
    // 不关闭，方便连续录入；清空输入保持焦点
    setTitle('')
    setDesc('')
    requestAnimationFrame(() => inputRef.current?.focus())
  }

  const current = projects.find((p) => p.id === projectId)

  return createPortal(
    <div
      className="fixed inset-0 z-[400] flex items-start justify-center pt-[14vh] animate-fade-in"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="absolute inset-0 bg-black/45 backdrop-blur-[1.5px] animate-fade-in" />

      <div
        className="relative panel shadow-lift w-[560px] max-w-[92vw] animate-scale-in overflow-hidden"
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation()
            onClose()
          }
          // Cmd/Ctrl + Enter 提交并关闭
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
            e.preventDefault()
            const t = title.trim()
            if (t && projectId) {
              onCreate(projectId, t, desc.trim())
              onClose()
            }
            return
          }
          // 单独按 Enter 提交（Shift+Enter 换行）
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            submit()
            return
          }
          // 上下键切换项目
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault()
            setShowProjects(true)
            setProjectCursor((c) => {
              const next = e.key === 'ArrowDown' ? c + 1 : c - 1
              if (next < 0) return projects.length - 1
              if (next >= projects.length) return 0
              return next
            })
          }
        }}
      >
        {/* 标题栏 */}
        <div className="flex items-center gap-2.5 px-4 h-11 border-b" style={{ borderColor: 'var(--line)' }}>
          <span style={{ color: 'var(--accent)' }}>
            <Icon.Zap size={15} />
          </span>
          <span className="text-[13px] font-semibold" style={{ color: 'var(--text)' }}>
            快速记录
          </span>
          <span className="text-[10.5px] t-mute ml-auto">想法闪现时先记下来，之后再整理</span>
        </div>

        <div className="p-3.5 space-y-2.5">
          {/* 项目选择器 */}
          <div className="relative">
            <button
              onClick={() => setShowProjects((v) => !v)}
              className="w-full flex items-center gap-2 px-2.5 h-8 rounded-[9px] text-left transition-colors"
              style={{ background: 'var(--bg-panel-2)', border: '1px solid var(--line)' }}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ background: current?.color || 'var(--text-3)' }}
              />
              <span className="text-[12px] font-medium truncate" style={{ color: 'var(--text)' }}>
                {current?.name || '选择项目'}
              </span>
              <span className="ml-auto text-[10.5px] t-mute flex items-center gap-1 shrink-0">
                <Icon.ChevronRight size={10} className="rotate-90" />
                ↑↓ 切换
              </span>
            </button>

            {showProjects && (
              <div
                className="absolute left-0 right-0 top-full mt-1 panel-flat shadow-lift py-1 z-10 max-h-[240px] overflow-y-auto animate-scale-in"
                style={{ transformOrigin: 'top center' }}
              >
                {projects.map((p, i) => (
                  <button
                    key={p.id}
                    onClick={() => {
                      setProjectId(p.id)
                      setShowProjects(false)
                      inputRef.current?.focus()
                    }}
                    onMouseEnter={() => setProjectCursor(i)}
                    className="w-full flex items-center gap-2.5 px-3 h-8 text-left transition-colors"
                    style={{
                      background:
                        i === projectCursor ? 'var(--accent-soft)' : 'transparent',
                      color: i === projectCursor ? 'var(--accent-fg)' : 'var(--text-2)'
                    }}
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ background: p.color }}
                    />
                    <span className="text-[12.5px] font-medium truncate flex-1 text-left">{p.name}</span>
                    <span className="text-[10px] t-mute shrink-0">{p.progress}%</span>
                  </button>
                ))}
                {projects.length === 0 && (
                  <p className="px-3 py-2 text-[11.5px] t-mute">没有进行中的项目</p>
                )}
              </div>
            )}
          </div>

          {/* 标题输入 */}
          <textarea
            ref={inputRef}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="要做什么？回车直接记下"
            rows={1}
            className="w-full bg-transparent text-[14px] font-medium resize-none outline-none placeholder:font-normal"
            style={{ color: 'var(--text)', lineHeight: 1.5, minHeight: 26 }}
          />

          {/* 描述（可选） */}
          <textarea
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder="补充说明（可选，Shift + 回车换行）"
            rows={2}
            className="w-full bg-transparent text-[12px] resize-none outline-none t-mute"
            style={{ lineHeight: 1.5 }}
          />
        </div>

        {/* 底部提示 */}
        <div
          className="flex items-center gap-3 px-4 h-9 text-[10.5px] t-mute border-t"
          style={{ borderColor: 'var(--line)' }}
        >
          <span className="flex items-center gap-1">
            <kbd className="kbd !h-[17px] !min-w-[17px] !text-[9.5px]">↵</kbd>
            记下并继续
          </span>
          <span className="flex items-center gap-1">
            <kbd className="kbd !h-[17px] !min-w-[17px] !text-[9.5px]">⇧↵</kbd>
            换行
          </span>
          <span className="flex items-center gap-1">
            <kbd className="kbd !h-[17px] !min-w-[17px] !text-[9.5px]">⌘↵</kbd>
            记下并关闭
          </span>
          <span className="ml-auto flex items-center gap-1">
            <kbd className="kbd !h-[17px] !min-w-[17px] !text-[9.5px]">esc</kbd>
            取消
          </span>
        </div>
      </div>
    </div>,
    document.body
  )
}
