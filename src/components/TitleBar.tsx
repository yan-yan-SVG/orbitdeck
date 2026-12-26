import React, { useState, useEffect, useRef } from 'react'
import { Icon } from './icons'
import { Tooltip } from './ui'
import brandIcon from '../assets/brand-icon.png'

export function TitleBar({
  title,
  subtitle,
  maximized,
  onMinimize,
  onMaximize,
  onClose,
  right
}: {
  title: string
  subtitle?: string
  maximized: boolean
  onMinimize: () => void
  onMaximize: () => void
  onClose: () => void
  right?: React.ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [dragging, setDragging] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const onDown = (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest('.no-drag')) return
      setDragging(true)
    }
    const onUp = () => setDragging(false)
    el.addEventListener('mousedown', onDown)
    window.addEventListener('mouseup', onUp)
    return () => {
      el.removeEventListener('mousedown', onDown)
      window.removeEventListener('mouseup', onUp)
    }
  }, [])

  return (
    <div
      ref={ref}
      className="app-titlebar h-10 shrink-0 flex items-center gap-2 pr-0 select-none"
      style={{ background: 'var(--chrome-bg)', borderBottom: '1px solid var(--line)' }}
    >
      <div className="flex items-center gap-2 pl-3.5 shrink-0 no-drag">
        <Logo size={17} />
      </div>
      <div className="flex items-baseline gap-2 min-w-0 pointer-events-none">
        <span className="text-[12.5px] font-semibold t-num" style={{ color: 'var(--text)' }}>
          {title}
        </span>
        {subtitle && (
          <span className="text-[11.5px] truncate" style={{ color: 'var(--text-3)' }}>
            {subtitle}
          </span>
        )}
      </div>
      <div className="flex-1" />
      <div className="flex items-center gap-1.5 no-drag pr-2">{right}</div>
      <div className="flex items-center no-drag h-10">
        <button
          onClick={onMinimize}
          className="w-[46px] h-10 grid place-items-center transition-colors"
          style={{ color: 'var(--text-2)' }}
          onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--bg-hover)')}
          onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
          aria-label="最小化"
        >
          <svg width="10" height="10" viewBox="0 0 10 10">
            <rect x="0" y="4.6" width="10" height="1" fill="currentColor" />
          </svg>
        </button>
        <button
          onClick={onMaximize}
          className="w-[46px] h-10 grid place-items-center transition-colors"
          style={{ color: 'var(--text-2)' }}
          onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--bg-hover)')}
          onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
          aria-label={maximized ? '还原' : '最大化'}
        >
          {maximized ? (
            <svg width="10" height="10" viewBox="0 0 10 10">
              <rect x="0.9" y="2.6" width="6" height="6" fill="none" stroke="currentColor" strokeWidth="1" />
              <path d="M2.6 2.6V0.6h6v6H6.6" fill="none" stroke="currentColor" strokeWidth="1" />
            </svg>
          ) : (
            <svg width="10" height="10" viewBox="0 0 10 10">
              <rect x="0.9" y="0.9" width="8.2" height="8.2" rx="1" fill="none" stroke="currentColor" strokeWidth="1" />
            </svg>
          )}
        </button>
        <button
          onClick={onClose}
          className="w-[46px] h-10 grid place-items-center transition-colors"
          style={{ color: 'var(--text-2)' }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = '#e5484d'
            e.currentTarget.style.color = '#fff'
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'transparent'
            e.currentTarget.style.color = 'var(--text-2)'
          }}
          aria-label="关闭"
        >
          <svg width="10" height="10" viewBox="0 0 10 10">
            <path d="M0.7 0.7l8.6 8.6M9.3 0.7L0.7 9.3" stroke="currentColor" strokeWidth="1" />
          </svg>
        </button>
      </div>
      {dragging && <div className="fixed inset-0 pointer-events-none -z-10" />}
    </div>
  )
}

export function Logo({ size = 22 }: { size?: number }) {
  return (
    <img
      src={brandIcon}
      alt="OrbitDeck"
      width={size}
      height={size}
      draggable={false}
      className="shrink-0 select-none"
      style={{ width: size, height: size, filter: 'drop-shadow(0 3px 8px rgba(0, 0, 0, 0.35))' }}
    />
  )
}
