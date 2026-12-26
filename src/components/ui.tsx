import React, { useEffect, useRef, useState, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from './icons'

/* ------------------------------------------------------------------ Modal */

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  width = 560,
  icon
}: {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: string
  children: React.ReactNode
  footer?: React.ReactNode
  width?: number
  icon?: React.ReactNode
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
      }
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [open, onClose])

  if (!open) return null

  return createPortal(
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-6">
      <div
        className="absolute inset-0 bg-black/55 backdrop-blur-[3px] animate-fade-in"
        onClick={onClose}
      />
      <div
        className="relative panel shadow-lift animate-scale-in flex flex-col max-h-[86vh]"
        style={{ width, maxWidth: '94vw' }}
      >
        <div className="flex items-start gap-3 px-5 pt-4.5 pb-3.5 border-b" style={{ borderColor: 'var(--line)' }}>
          {icon && (
            <div
              className="w-9 h-9 rounded-[11px] grid place-items-center shrink-0"
              style={{ background: 'var(--accent-soft)', color: 'var(--accent-fg)' }}
            >
              {icon}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <h2 className="t-title text-[15px] leading-tight">{title}</h2>
            {subtitle && <p className="t-mute text-xs mt-0.5">{subtitle}</p>}
          </div>
          <button className="btn-icon -mr-1 -mt-1" onClick={onClose} aria-label="关闭">
            <Icon.X size={16} />
          </button>
        </div>
        <div className="scroll-area px-5 py-4 flex-1 min-h-0">{children}</div>
        {footer && (
          <div
            className="flex items-center justify-end gap-2 px-5 py-3.5 border-t"
            style={{ borderColor: 'var(--line)' }}
          >
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  )
}

/* ---------------------------------------------------------------- Confirm */

export function Confirm({
  open,
  title,
  message,
  confirmText = '确认',
  danger,
  onConfirm,
  onCancel
}: {
  open: boolean
  title: string
  message: string
  confirmText?: string
  danger?: boolean
  onConfirm: () => void
  onCancel: () => void
}) {
  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      width={430}
      icon={
        <Icon.Alert
          size={18}
          style={{ color: danger ? 'var(--danger)' : 'var(--accent-fg)' }}
        />
      }
      footer={
        <>
          <button className="btn btn-ghost" onClick={onCancel}>
            取消
          </button>
          <button
            className={danger ? 'btn btn-danger' : 'btn btn-primary'}
            onClick={onConfirm}
            autoFocus
          >
            {confirmText}
          </button>
        </>
      }
    >
      <p className="text-[13px] leading-relaxed" style={{ color: 'var(--text-2)' }}>
        {message}
      </p>
    </Modal>
  )
}

/* --------------------------------------------------------------- Dropdown */

export interface MenuItem {
  id: string
  label: string
  icon?: React.ReactNode
  onSelect?: () => void
  danger?: boolean
  disabled?: boolean
  separator?: boolean
  checked?: boolean
  shortcut?: string
}

export function Dropdown({
  trigger,
  items,
  align = 'end',
  width = 200
}: {
  trigger: (props: { open: boolean; toggle: () => void; ref: React.Ref<any> }) => React.ReactNode
  items: MenuItem[]
  align?: 'start' | 'end'
  width?: number
}) {
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState({ top: 0, left: 0 })
  const triggerRef = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  const toggle = useCallback(() => setOpen((v) => !v), [])

  useEffect(() => {
    if (!open) return
    const rect = triggerRef.current?.getBoundingClientRect()
    if (rect) {
      const left = align === 'end' ? rect.right - width : rect.left
      setPos({ top: rect.bottom + 6, left: Math.max(8, Math.min(left, window.innerWidth - width - 8)) })
    }
    const onDown = (e: MouseEvent) => {
      if (
        !menuRef.current?.contains(e.target as Node) &&
        !triggerRef.current?.contains(e.target as Node)
      ) {
        setOpen(false)
      }
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open, align, width])

  return (
    <>
      <div ref={triggerRef} onContextMenu={(e) => { e.preventDefault(); toggle() }}>
        {trigger({ open, toggle, ref: triggerRef })}
      </div>
      {open &&
        createPortal(
          <div
            ref={menuRef}
            className="fixed z-[300] panel-flat shadow-lift py-1.5 animate-pop-in overflow-hidden"
            style={{ top: pos.top, left: pos.left, width }}
          >
            {items.map((item, i) =>
              item.separator ? (
                <div key={`sep-${i}`} className="divider my-1.5" />
              ) : (
                <button
                  key={item.id}
                  disabled={item.disabled}
                  className="w-full flex items-center gap-2.5 px-3 h-8 text-[12.5px] text-left transition-all duration-100 disabled:opacity-40"
                  style={{
                    color: item.danger ? 'var(--danger)' : 'var(--text-2)',
                    fontWeight: item.danger ? 600 : 500
                  }}
                  onMouseEnter={(e) => {
                    if (item.disabled) return
                    e.currentTarget.style.background = 'var(--bg-hover)'
                    e.currentTarget.style.color = item.danger ? 'var(--danger)' : 'var(--text)'
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'transparent'
                    e.currentTarget.style.color = item.danger ? 'var(--danger)' : 'var(--text-2)'
                  }}
                  onClick={() => {
                    if (item.disabled) return
                    item.onSelect?.()
                    setOpen(false)
                  }}
                >
                  <span className="shrink-0 opacity-80 w-4 grid place-items-center">
                    {item.checked ? <Icon.Check size={13} /> : item.icon}
                  </span>
                  <span className="flex-1 truncate">{item.label}</span>
                  {item.shortcut && <span className="kbd">{item.shortcut}</span>}
                </button>
              )
            )}
          </div>,
          document.body
        )}
    </>
  )
}

/* ------------------------------------------------------------------ Toast */

export interface ToastItem {
  id: string
  type: 'success' | 'error' | 'info' | 'warn'
  text: string
  action?: { label: string; onClick: () => void }
}

export function ToastStack({
  toasts,
  onDismiss
}: {
  toasts: ToastItem[]
  onDismiss: (id: string) => void
}) {
  useEffect(() => {
    const timers = toasts.map((t) =>
      setTimeout(() => onDismiss(t.id), t.action ? 6000 : 3200)
    )
    return () => timers.forEach(clearTimeout)
  }, [toasts, onDismiss])

  const icons = {
    success: <Icon.Check size={14} />,
    error: <Icon.Alert size={14} />,
    info: <Icon.Info size={14} />,
    warn: <Icon.Alert size={14} />
  }
  const colors = {
    success: 'var(--success)',
    error: 'var(--danger)',
    info: 'var(--accent)',
    warn: 'var(--warning)'
  }

  return createPortal(
    <div className="fixed bottom-5 right-5 z-[400] flex flex-col items-end gap-2 pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="glass shadow-lift rounded-xl pl-3 pr-3.5 py-2.5 flex items-center gap-2.5 min-w-[240px] max-w-[380px] toast-item pointer-events-auto"
        >
          <span
            className="w-5 h-5 rounded-md grid place-items-center shrink-0"
            style={{ background: `color-mix(in srgb, ${colors[t.type]} 18%, transparent)`, color: colors[t.type] }}
          >
            {icons[t.type]}
          </span>
          <span className="text-[12.5px] font-medium flex-1" style={{ color: 'var(--text)' }}>
            {t.text}
          </span>
          {t.action && (
            <button
              className="text-[12px] font-semibold px-2 h-6 rounded-md transition-colors"
              style={{ color: 'var(--accent-fg)' }}
              onClick={() => {
                t.action!.onClick()
                onDismiss(t.id)
              }}
            >
              {t.action.label}
            </button>
          )}
          <button className="btn-icon !w-5 !h-5" onClick={() => onDismiss(t.id)}>
            <Icon.X size={12} />
          </button>
        </div>
      ))}
    </div>,
    document.body
  )
}

/* ------------------------------------------------------------- EmptyState */

export function EmptyState({
  icon,
  title,
  description,
  action
}: {
  icon: React.ReactNode
  title: string
  description?: string
  action?: React.ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-6 text-center animate-fade-in">
      <div
        className="w-14 h-14 rounded-2xl grid place-items-center mb-4"
        style={{
          background: 'var(--accent-soft)',
          color: 'var(--accent-fg)',
          boxShadow: 'inset 0 0 0 1px var(--accent-border)'
        }}
      >
        {icon}
      </div>
      <h3 className="t-title text-[14px]">{title}</h3>
      {description && (
        <p className="t-mute text-[12.5px] mt-1.5 max-w-[320px] leading-relaxed">{description}</p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

/* ------------------------------------------------------------ ProgressRing */

export function ProgressRing({
  value,
  size = 52,
  stroke = 5,
  color,
  children,
  trackOpacity = 0.16
}: {
  value: number
  size?: number
  stroke?: number
  color?: string
  children?: React.ReactNode
  trackOpacity?: number
}) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const offset = c * (1 - Math.max(0, Math.min(100, value)) / 100)
  const strokeColor = color || 'var(--accent)'

  return (
    <div className="progress-ring relative shrink-0 grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        {/* 轨道：颜色随进度从 3% 提升到 10%，进度越高底轨越淡，视觉焦点落在进度上 */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          stroke="currentColor"
          className="text-ink-400 dark:text-white transition-opacity duration-500"
          style={{ opacity: trackOpacity - Math.min(0.05, (value / 100) * 0.05) }}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          stroke={strokeColor}
          strokeDasharray={c}
          strokeDashoffset={offset}
          style={{
            transition: 'stroke-dashoffset .6s var(--ease-out), stroke .35s var(--ease-soft)',
            filter: `drop-shadow(0 0 ${Math.max(0, (value / 100) * 3)}px ${strokeColor})`
          }}
        />
      </svg>
      {children && <div className="absolute inset-0 grid place-items-center">{children}</div>}
    </div>
  )
}

/* ----------------------------------------------------------- SegmentedCtl */

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  size = 'md'
}: {
  value: T
  options: { value: T; label: string; icon?: React.ReactNode; disabled?: boolean }[]
  onChange: (v: T) => void
  size?: 'sm' | 'md'
}) {
  return (
    <div
      className="inline-flex items-center gap-0.5 p-0.5 rounded-[10px]"
      style={{ background: 'var(--bg-hover)' }}
    >
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            onClick={() => !o.disabled && onChange(o.value)}
            disabled={o.disabled}
            className={`rounded-lg font-semibold transition-all duration-150 flex items-center gap-1.5 ${
              size === 'sm' ? 'h-6 px-2 text-[11.5px]' : 'h-7 px-2.5 text-[12px]'
            }`}
            style={{
              background: active ? 'var(--bg-panel)' : 'transparent',
              color: active ? 'var(--text)' : 'var(--text-3)',
              boxShadow: active ? '0 1px 2px rgba(0,0,0,.14)' : 'none',
              fontWeight: active ? 640 : 540,
              opacity: o.disabled ? 0.42 : 1,
              cursor: o.disabled ? 'not-allowed' : undefined
            }}
          >
            {o.icon}
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

/* ------------------------------------------------------------- Checkbox */

export function Checkbox({
  checked,
  onChange,
  size = 18
}: {
  checked: boolean
  onChange: (v: boolean) => void
  size?: number
}) {
  return (
    <button
      onClick={(e) => {
        e.stopPropagation()
        onChange(!checked)
      }}
      className={`shrink-0 grid place-items-center rounded-[6px] transition-all duration-150 hover:scale-110 ${
        checked ? 'check-burst' : ''
      }`}
      style={{
        width: size,
        height: size,
        background: checked ? 'var(--accent)' : 'transparent',
        border: checked ? '1px solid var(--accent)' : '1.5px solid var(--line-strong)',
        boxShadow: checked
          ? '0 1px 3px var(--accent-glow), inset 0 1px 0 rgba(255,255,255,.22)'
          : 'none'
      }}
      aria-checked={checked}
      role="checkbox"
    >
      {checked && (
        <Icon.Check size={size - 6} style={{ color: '#fff', strokeWidth: 3 }} />
      )}
    </button>
  )
}

/* -------------------------------------------------------------- Popover */

export function Popover({
  open,
  onClose,
  trigger,
  children,
  width = 320,
  align = 'end'
}: {
  open: boolean
  onClose: () => void
  trigger: (p: { toggle: () => void }) => React.ReactNode
  children: React.ReactNode
  width?: number
  align?: 'start' | 'end'
}) {
  const [pos, setPos] = useState({ top: 0, left: 0 })
  const ref = useRef<HTMLDivElement>(null)
  const popRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const r = ref.current?.getBoundingClientRect()
    if (r) {
      const left = align === 'end' ? r.right - width : r.left
      setPos({ top: r.bottom + 6, left: Math.max(8, Math.min(left, window.innerWidth - width - 8)) })
    }
    const onDown = (e: MouseEvent) => {
      if (!popRef.current?.contains(e.target as Node) && !ref.current?.contains(e.target as Node)) {
        onClose()
      }
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open, align, width, onClose])

  return (
    <>
      <div ref={ref}>{trigger({ toggle: () => onClose() })}</div>
      {open &&
        createPortal(
          <div
            ref={popRef}
            className="fixed z-[300] panel shadow-lift animate-pop-in"
            style={{ top: pos.top, left: pos.left, width }}
          >
            {children}
          </div>,
          document.body
        )}
    </>
  )
}

/* ------------------------------------------------------------- Tooltip */

export function Tooltip({ label, children, shortcut }: { label: string; children: React.ReactNode; shortcut?: string }) {
  const [show, setShow] = useState(false)
  const [pos, setPos] = useState({ top: 0, left: 0 })
  const ref = useRef<HTMLSpanElement>(null)

  const enter = () => {
    const r = ref.current?.getBoundingClientRect()
    if (r) setPos({ top: r.top - 8, left: r.left + r.width / 2 })
    setShow(true)
  }

  return (
    <>
      <span ref={ref} onMouseEnter={enter} onMouseLeave={() => setShow(false)} style={{ display: 'contents' }}>
        {children}
      </span>
      {show &&
        createPortal(
          <div
            className="fixed z-[500] pointer-events-none px-2 py-1 rounded-md text-[11px] font-medium flex items-center gap-1.5 animate-fade-in"
            style={{
              top: pos.top,
              left: pos.left,
              transform: 'translate(-50%,-100%)',
              background: 'var(--bg-elevated)',
              color: 'var(--text)',
              border: '1px solid var(--line-strong)',
              boxShadow: 'var(--shadow-card)',
              whiteSpace: 'nowrap'
            }}
          >
            {label}
            {shortcut && <span className="kbd">{shortcut}</span>}
          </div>,
          document.body
        )}
    </>
  )
}
