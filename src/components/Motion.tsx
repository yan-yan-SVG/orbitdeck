import React, { useEffect, useRef, useState } from 'react'

/**
 * 滚动触发的进场动画容器
 *
 * ── 为什么不用固定 nth-child 延迟 ───────────────────────
 * 固定序列（如第 N 项延迟 28ms）有个隐蔽问题：长列表滚动时，
 * 开头几项的动画早在屏幕外就播完了，用户滚过去看到的是**静止**的内容，
 * 只有首屏有生命感 —— 越往下越死。
 *
 * 改成 IntersectionObserver：进入视口才播，不对视口的不播。
 * 每批内部的子项仍按 --i 递增延迟形成错峰感。
 *
 * ── 注意 ───────────────────────────────────────────────
 * 1. 必须给子项设 --i，用 style 变量而不是 nth-child —— 因为
 *    滚动触发时是"分批"的，nth-child 的序号是全局的，第二批会延迟过大。
 * 2. 播完就摘掉 class：否则 IntersectionObserver 反复触发会重播动画。
 * 3. rootMargin 提前 60px 触发，让元素刚露头就开始动，感知更跟手。
 */
export function Stagger({
  children,
  className = '',
  step = 34,
  max = 9,
  as: Tag = 'div'
}: {
  children: React.ReactNode
  className?: string
  step?: number
  max?: number
  as?: keyof JSX.IntrinsicElements
}) {
  const ref = useRef<HTMLElement>(null)
  const [revealed, setRevealed] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return

    // 元素已在视口内（首屏 / 弹层）时直接放行，不必等观察器回调
    const rect = el.getBoundingClientRect()
    if (rect.top < window.innerHeight && rect.bottom > 0) {
      setRevealed(true)
      return
    }

    if (typeof IntersectionObserver === 'undefined') {
      setRevealed(true)
      return
    }

    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setRevealed(true)
          io.disconnect()
        }
      },
      { rootMargin: '60px 0px', threshold: 0.01 }
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const items = React.Children.toArray(children)
  return React.createElement(
    Tag,
    {
      ref: ref as never,
      className: `stagger-in-view ${revealed ? 'is-revealed' : ''} ${className}`
    },
    items.map((child, i) =>
      React.isValidElement(child)
        ? React.cloneElement(child as React.ReactElement<{ style?: React.CSSProperties }>, {
            key: child.key ?? i,
            style: {
              ...(child.props.style || {}),
              ['--i' as never]: Math.min(i, max)
            }
          })
        : child
    )
  )
}

/**
 * 数值滚动动画（roll）
 *
 * ── 为什么需要 ──────────────────────────────────────────
 * 统计数字瞬切会让人"错过"变化 —— 5 变成 8 和 5 跳到 8 在感知上完全不同，
 * 后者才建立起了「进度在推进」的因果感。这是数据看板的基本礼貌。
 *
 * ── 关键细节 ───────────────────────────────────────────
 * 1. 用 rAF 而不是 CSS：数字不是 transform/CSS 属性能插值的。
 * 2. easeOutExpo：起步快、收尾稳，符合"加速到某个值然后停住"的直觉。
 * 3. 减弱动效时直接显示终值，不播 —— 播动画本身就是用户不想要的。
 * 4. 整数用 Math.round，中途不出现小数，避免 7.3 这种视觉噪音。
 * 5. 支持格式化（如 62% / 1.2k），传入 format 即可。
 */
export function RollNumber({
  value,
  format,
  duration = 620,
  className = '',
  style
}: {
  value: number
  format?: (n: number) => string
  duration?: number
  className?: string
  style?: React.CSSProperties
}) {
  const [display, setDisplay] = useState(value)
  const fromRef = useRef(value)
  const rafRef = useRef(0)

  useEffect(() => {
    const from = fromRef.current
    const to = value
    if (from === to) return

    // 减弱动效：直接落终值
    const reduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) {
      fromRef.current = to
      setDisplay(to)
      return
    }

    const start = performance.now()
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration)
      // easeOutExpo
      const e = t === 1 ? 1 : 1 - Math.pow(2, -10 * t)
      const cur = from + (to - from) * e
      setDisplay(t === 1 ? to : cur)
      if (t < 1) {
        rafRef.current = requestAnimationFrame(step)
      } else {
        fromRef.current = to
      }
    }
    rafRef.current = requestAnimationFrame(step)
    return () => cancelAnimationFrame(rafRef.current)
  }, [value, duration])

  const text = format
    ? format(display)
    : Math.abs(display) >= 100
      ? String(Math.round(display))
      : String(Math.round(display))

  return (
    <span className={`t-num ${className}`} style={style}>
      {text}
    </span>
  )
}

/**
 * 数值 + 进度条联动容器
 *
 * 让数字与进度条共享同一条过渡，形成「数字在涨，条也在涨」的因果链。
 * 只做其中一个会显得另一个"没跟上"。
 */
export function RollProgress({
  value,
  max = 100,
  color = 'var(--accent)',
  label,
  suffix = '%',
  height = 5,
  showTrack = true
}: {
  value: number
  max?: number
  color?: string
  label?: string
  suffix?: string
  height?: number
  showTrack?: boolean
}) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100))
  return (
    <div className="w-full">
      {(label !== undefined || suffix !== '') && (
        <div className="flex items-baseline justify-between mb-1">
          {label !== undefined && <span className="text-[11px] t-sub">{label}</span>}
          <RollNumber
            value={pct}
            format={(n) => `${Math.round(n)}${suffix}`}
            className="text-[11px] font-semibold"
            style={{ color }}
          />
        </div>
      )}
      {showTrack && (
        <div
          className="w-full rounded-full overflow-hidden"
          style={{ height, background: 'var(--line)' }}
        >
          <div
            className="h-full rounded-full"
            style={{
              width: `${pct}%`,
              background: color,
              boxShadow: `0 0 8px -2px ${color}`,
              transition: 'width .55s var(--ease-out), background .3s var(--ease-soft)'
            }}
          />
        </div>
      )}
    </div>
  )
}
