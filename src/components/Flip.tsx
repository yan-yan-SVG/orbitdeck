import React, { useEffect, useRef } from 'react'

/**
 * FLIP 共享元素转场
 *
 * ── 解决什么问题 ────────────────────────────────────────
 * 点击项目卡 → 抽屉从右侧滑入。两者是毫无关系的 DOM，
 * 视觉上像"卡片消失、抽屉出现"，用户丢失了空间连续感：
 * 抽屉里的项目到底是哪张卡？
 *
 * FLIP 用**同一个视觉元素**在两个位置间补间：
 *   First  记录起始位置（点击的卡片）
 *   Last   读取终态位置（抽屉标题区）
 *   Invert+Play  用 transform 反演到起点，再放开让它自然回到终点
 *
 * ── 为什么不用 framer-motion ────────────────────────────
 * 引入一个动画库只为这一个转场不划算（+30KB gzip，
 * 且本项目刻意保持零运行时依赖）。
 * FLIP 的核心只是「读 rect → 算 delta → 反演 → 播放」，原生足够。
 *
 * ── 关键细节 ───────────────────────────────────────────
 * 1. 用 `transform` 而非 `left/top` —— 前者走合成层，后者触发布局。
 * 2. 只在「有来源卡片」时做转场；直接打开抽屉（快捷键/命令面板）
 *    没有 First，就跳过，避免从左上角飞入的怪异动画。
 * 3. 强制重排（void offsetWidth）确保 invert 生效。
 * 4. 用 Web Animations API，结束后移除样式 —— 避免残留 transform
 *    影响后续布局。
 * 5. 减弱动效时直接跳过整个转场（用户要的是"别动"）。
 */

/** 记录来源元素的位置，供转场起点使用 */
const originMap = new Map<string, DOMRect>()

/**
 * 记录一个项目卡的屏幕位置。
 *
 * 在点击时调用（事件对象里能拿到真实的 currentTarget）。
 * 之所以存 rect 而不是 DOM 引用：卡片可能因筛选/排序而重建，
 * 存引用会拿到已卸载的节点。
 */
export function rememberCardOrigin(projectId: string, el: HTMLElement) {
  const r = el.getBoundingClientRect()
  // 只保留最近的若干条，避免 Map 无限增长
  if (originMap.size > 32) {
    const firstKey = originMap.keys().next().value
    if (firstKey) originMap.delete(firstKey)
  }
  originMap.set(projectId, r)
}

/** 读取并消费某个项目卡的起始位置 */
export function takeCardOrigin(projectId: string): DOMRect | null {
  const r = originMap.get(projectId)
  if (r) originMap.delete(projectId)
  return r ?? null
}

export function useFlipOrigin(key: string | null) {
  return (el: HTMLElement | null) => {
    if (!el || !key) return
    const r = el.getBoundingClientRect()
    originMap.set(key, r)
  }
}

/**
 * 播放 FLIP 转场：fromEl → toEl
 *
 * @param from 来源元素（点击的卡片）
 * @param to   目标元素（抽屉里的标题/色块）
 * @param onDone 转场结束回调（用于清理样式）
 */
export function playFlip(
  from: HTMLElement | null,
  to: HTMLElement | null,
  onDone?: () => void
) {
  // 减弱动效：不做转场，但回调要照常走（否则状态卡住）
  if (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    onDone?.()
    return
  }
  if (!from || !to) {
    onDone?.()
    return
  }

  const a = from.getBoundingClientRect()
  const b = to.getBoundingClientRect()
  if (a.width === 0 || b.width === 0) {
    onDone?.()
    return
  }

  const dx = a.left - b.left
  const dy = a.top - b.top
  const sx = a.width / b.width
  const sy = a.height / b.height

  // 位移太小说明两者本来就在附近，转场反而突兀
  if (Math.abs(dx) < 2 && Math.abs(dy) < 2 && Math.abs(sx - 1) < 0.02 && Math.abs(sy - 1) < 0.02) {
    onDone?.()
    return
  }

  const anim = to.animate(
    [
      { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` },
      { transform: 'translate(0, 0) scale(1, 1)' }
    ],
    {
      // 高速缓出：起步快、末段平稳收住（对应全局 --ease-snap）
      duration: 380,
      easing: 'cubic-bezier(0.34, 1.3, 0.64, 1)',
      fill: 'none'
    }
  )

  anim.onfinish = () => {
    // 显式清理：fill:none 理论上不留残留，但保险起见
    to.style.transform = ''
    onDone?.()
  }
  // 兜底：某些环境下 onfinish 可能不触发
  setTimeout(() => {
    to.style.transform = ''
    onDone?.()
  }, 520)
}

/**
 * 在抽屉里挂载时播放转场。
 *
 * 用法：
 *   const targetRef = useRef<HTMLDivElement>(null)
 *   useFlipOnMount(targetRef, originRect)
 */
export function useFlipOnMount(
  targetRef: React.RefObject<HTMLElement>,
  origin: DOMRect | null,
  enabled: boolean
) {
  const doneRef = useRef(false)

  useEffect(() => {
    if (!enabled || doneRef.current) return
    doneRef.current = true

    const to = targetRef.current
    if (!to || !origin) return

    /*
     * 等一帧再播：抽屉本身有进场动画（translateX + opacity），
     * 同一帧内读到的 rect 还带着抽屉自身的位移，会把起点算错。
     * 两帧足够等抽屉稳定。
     */
    let raf2 = 0
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        const from = document.createElement('div')
        // 用一个不可见的代理元素承载起点 rect，无需保留真实卡片节点
        // （卡片可能因筛选/排序变化而重建，引用会失效）
        from.style.cssText = `position:fixed;left:${origin.left}px;top:${origin.top}px;width:${origin.width}px;height:${origin.height}px;pointer-events:none;opacity:0`
        document.body.appendChild(from)

        playFlip(from, to, () => {
          from.remove()
        })
      })
    })

    return () => {
      cancelAnimationFrame(raf1)
      cancelAnimationFrame(raf2)
    }
  }, [enabled, origin, targetRef])
}
