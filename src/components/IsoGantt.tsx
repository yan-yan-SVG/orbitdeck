import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { AppState, Project } from '../types'
import { hexToRgb, rgba, shade, parseColor } from '../lib/color'
import { buildTimeline, type TimelineItem } from '../lib/selectors'
import { daysBetween } from '../lib/utils'

/**
 * 立体甘特（Isometric Gantt）
 *
 * ── 为什么是 3D ──────────────────────────────────────────
 * 普通甘特图在项目一多就变成"色块汤"：所有条都在同一个平面上，
 * 深度信息（哪个更紧急、哪个和谁同期）完全丢失。
 *
 * 立体甘特给每条**纵深**：靠近观手的排在前面，于是"这一片很挤"
 * 或"这两条撞期了"变成一眼可见的空间事实，而不是要逐条比对坐标。
 *
 * ── 只读，不拖拽（刻意的取舍）───────────────────────────
 * 调研发现 GitHub Projects 的 roadmap 视图支持拖拽改期，但用户反馈
 * 同时指出它 "not a Jira Advanced Roadmaps replacement"。
 * 拖拽要处理：手势与 card-hover 的冲突、写回 JSON、撤销栈、
 * 边界吸附、鼠标与触摸双通道 —— 而这些在只读版验证价值之前
 * 属于过度设计。所以一期只读 + hover 详情。
 *
 * ── 渲染可靠性（继承 IsoActivity / IsoCity 的教训）────────
 * 隐藏窗口 rAF 不回调 → 先同步落最终帧；reduced-motion → 直接落最终帧。
 */

/* ============================================================
   几何
   ============================================================ */

interface Bar {
  item: TimelineItem
  /** 归一化到 0..1 的时间位置 */
  t0: number
  t1: number
  /** 网格坐标 */
  gx: number
  gz: number
  /** 该条的拥挤度（同一天窗口内的条数），决定高度与警示色 */
  pressure: number
  overdue: boolean
  days: number
}

const STATUS_LIFT: Record<Project['status'], number> = {
  // 进行中的排前面（纵深靠前 = 更需要关注）
  active: 0,
  blocked: 0,
  planning: 1,
  paused: 2,
  done: 3,
  archived: 4
}

export function IsoGantt({
  state,
  height = 320,
  onSelect
}: {
  state: AppState
  height?: number
  onSelect?: (projectId: string) => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const animRef = useRef(0)
  const progressRef = useRef(1)
  const settledRef = useRef(true)
  const hoverRef = useRef<string | null>(null)
  const tweenRef = useRef(0)
  const redrawRef = useRef<(() => void) | null>(null)
  const hitRef = useRef<{ id: string; sx: number; sy: number }[]>([])
  const geoRef = useRef({ hw: 18, hh: 9, barH: 10 })
  const prevBarsRef = useRef<Bar[] | null>(null)
  const liftRef = useRef(0)

  const [hovered, setHovered] = useState<(Bar & { screenX: number; screenY: number }) | null>(null)
  const [size, setSize] = useState({ w: 640, h: height })
  const theme = state.settings.theme

  const bars = useMemo<Bar[]>(() => {
    const { items, start, end } = buildTimeline(state, 120)
    if (items.length === 0) return []

    const today = new Date()

    // 拥挤度：把每条按 7 天窗口滑动统计重叠数 —— 撞期密度
    const pressureFor = (a: Date, b: Date) => {
      let n = 0
      for (const it of items) {
        if (it.start <= b && it.end >= a) n++
      }
      return Math.max(0, n - 1)
    }

    // 排序：状态优先级 → 开始时间。同状态的排一起，纵深才有意义
    const sorted = [...items].sort((a, b) => {
      const la = STATUS_LIFT[a.status]
      const lb = STATUS_LIFT[b.status]
      if (la !== lb) return la - lb
      return a.start.getTime() - b.start.getTime()
    })

    // 数据实际跨度（用于时间轴自适应，避免条挤在轴的一端）
    let lo = Infinity
    let hi = -Infinity
    for (const it of items) {
      lo = Math.min(lo, it.start.getTime())
      hi = Math.max(hi, it.end.getTime())
    }
    const dataStart = new Date(lo)
    const dataEnd = new Date(hi)
    // 两侧各留 6 天余量
    dataStart.setDate(dataStart.getDate() - 6)
    dataEnd.setDate(dataEnd.getDate() + 6)

    return sorted.map((item, i) => {
      const dataSpan = Math.max(1, daysBetween(dataStart, dataEnd))
      const t0 = Math.max(0, Math.min(1, daysBetween(dataStart, item.start) / dataSpan))
      const t1 = Math.max(0, Math.min(1, daysBetween(dataStart, item.end) / dataSpan))
      return {
        item,
        t0,
        t1,
        gx: i,
        gz: STATUS_LIFT[item.status],
        pressure: pressureFor(item.start, item.end),
        overdue: item.status !== 'done' && item.end < today,
        days: daysBetween(item.start, item.end)
      }
    })
  }, [state.projects])

  const maxPressure = Math.max(1, ...bars.map((b) => b.pressure))

  // 轴标签用的数据起止（与 bars 的归一化口径一致）
  const axisRange = useMemo(() => {
    if (bars.length === 0) return null
    let lo = Infinity
    let hi = -Infinity
    for (const b of bars) {
      lo = Math.min(lo, b.item.start.getTime())
      hi = Math.max(hi, b.item.end.getTime())
    }
    const a = new Date(lo)
    const z = new Date(hi)
    a.setDate(a.getDate() - 6)
    z.setDate(z.getDate() + 6)
    return { start: a, days: Math.max(1, daysBetween(a, z)) }
  }, [bars])

  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const apply = () => {
      const w = el.clientWidth || 640
      setSize((prev) => (prev.w === w && prev.h === height ? prev : { w, h: height }))
    }
    const ro = new ResizeObserver(apply)
    ro.observe(el)
    apply()
    return () => ro.disconnect()
  }, [height])

  useLayoutEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return
    if (bars.length === 0) return

    const dpr = window.devicePixelRatio || 1
    const SS = 1.75
    const scale = dpr * SS
    canvas.width = Math.max(1, Math.round(size.w * scale))
    canvas.height = Math.max(1, Math.round(size.h * scale))
    ctx.setTransform(scale, 0, 0, scale, 0, 0)

    const css = getComputedStyle(document.documentElement)
    const textColor = rgba(parseColor(css.getPropertyValue('--text-3').trim(), [120, 130, 150]), 1)
    const textStrong = rgba(parseColor(css.getPropertyValue('--text-2').trim(), [170, 180, 200]), 1)
    const danger = parseColor(css.getPropertyValue('--danger').trim(), [248, 113, 113])
    const isDark = document.documentElement.classList.contains('dark')

    /* --- 网格 --- */
    const padL = 40
    const padR = 24
    const padT = 22
    const padB = 30
    const availW = Math.max(120, size.w - padL - padR)
    const availH = Math.max(90, size.h - padT - padB)

    const COS = Math.cos(Math.PI / 6)
    const SIN = Math.sin(Math.PI / 6)
    // 甘特是「排队的条」，纵向要更舒展（不像城市那样压得很扁）
    const FLAT = 0.62
    const SPAN_X = bars.length
    const SPAN_Z = 5 // 五个状态分组

    /*
     * ★ cell 不能随条数变化。
     * 甘特的横向主体是**时间轴**（120 天铺满可用宽度），
     * 条与条之间只错开一点点形成"纵深队列"。
     *
     * 之前让 cell = availW/(SPAN_X·COS) 导致条一多 cell 就撑大，
     * `SPAN_X·cell·COS` 变成整个宽度，再叠加 `t·availW` 的时间偏移，
     * 所有条都被推到画布右侧之外 —— 实测内容像素为 0（整块空白）。
     *
     * 正确做法：cell 由**纵向**（状态层数）决定，横向留给时间轴。
     */
    /*
     * 纵向 cell 由「状态层数」决定 —— 五层必须真的分开，
     * 否则「按状态分层」这个核心信息就丢了（实测挤成一条线）。
     * 上限放宽到 34：横向错队列吃掉的时间轴宽度是可接受的代价。
     */
    const cellByH = availH / (SPAN_Z * SIN * FLAT + 1.4)
    const cell = Math.max(9, Math.min(cellByH, 34))

    const hw = cell * COS
    const hh = cell * SIN * FLAT
    geoRef.current = { hw, hh, barH: cell * 0.4 }

    const gridH = (SPAN_Z - 1) * cell * SIN * FLAT + hh * 2

    /*
     * 时间轴左端：留出「纵深队列」的水平位移量（条越靠后越往右下）。
     * 所以最前一条的起点要左移 queueW，且总宽仍要等于 availW。
     */
    const queueW = SPAN_X * cell * COS
    const axisW = Math.max(120, availW - queueW)
    // 纵深队列的左边界
    const x0 = padL
    const cy = padT + Math.max(cell * 1.3, availH - gridH) + 10

    /** 屏幕投影：x = 队列偏移 + 时间轴位置 */
    const proj = (gx: number, gz: number, y: number, t: number) => ({
      sx: x0 + gx * cell * COS + t * axisW,
      sy: cy + gz * cell * SIN * FLAT - y
    })

    const diamond = (sx: number, sy: number, k = 1) => {
      const w = hw * k
      const h = hh * k
      ctx.beginPath()
      ctx.moveTo(sx, sy - h)
      ctx.lineTo(sx + w, sy)
      ctx.lineTo(sx, sy + h)
      ctx.lineTo(sx - w, sy)
      ctx.closePath()
    }

    /* --- 时间刻度（每月一条竖线）--- */
    const drawAxis = () => {
      if (!axisRange) return
      const span = axisRange.days
      const tNow = 0.25
      ctx.textAlign = 'center'
      ctx.textBaseline = 'top'
      ctx.font = '9.5px -apple-system, "Segoe UI", system-ui, sans-serif'
      // 刻度间隔按跨度自适应：短跨度 7 天，长跨度 15~30 天，避免标签重叠
      const stepDays = span <= 30 ? 7 : span <= 90 ? 15 : 30
      for (let d = 0; d <= span; d += stepDays) {
        const t = d / span
        const p0 = proj(0, 0, 0, t)
        const p1 = proj(SPAN_X - 1, SPAN_Z - 1, 0, t)
        const dt = new Date(axisRange.start)
        dt.setDate(dt.getDate() + d)
        const label = `${dt.getMonth() + 1}/${dt.getDate()}`
        ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.08)'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(p0.sx, p0.sy - cell * 0.5)
        ctx.lineTo(p1.sx, p1.sy - cell * 0.5)
        ctx.stroke()
        ctx.fillStyle = textColor
        ctx.fillText(label, p0.sx, p1.sy - cell * 0.5 + 5)
      }
      // 今天
      const n0 = proj(0, 0, 0, tNow)
      const n1 = proj(SPAN_X - 1, SPAN_Z - 1, 0, tNow)
      ctx.strokeStyle = rgba(danger, 0.55)
      ctx.lineWidth = 1.4
      ctx.setLineDash([3, 3])
      ctx.beginPath()
      ctx.moveTo(n0.sx, n0.sy - cell * 0.6)
      ctx.lineTo(n1.sx, n1.sy - cell * 0.6)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.fillStyle = rgba(danger, 0.9)
      ctx.font = '600 9.5px -apple-system, "Segoe UI", system-ui, sans-serif'
      ctx.fillText('今天', n0.sx, n1.sy - cell * 0.6 + 5)
      ctx.font = '9.5px -apple-system, "Segoe UI", system-ui, sans-serif'
    }

    /* --- 单条 --- */
    const drawBar = (b: Bar, grow: number, isHover: boolean, alpha: number) => {
      const rgb: [number, number, number] = b.overdue ? [235, 108, 108] : hexToRgb(b.item.color)
      const len = Math.max(cell * 0.6, (b.t1 - b.t0) * axisW * grow)
      const base = proj(b.gx, b.gz, 0, b.t0)
      const barH = cell * 0.34
      const lift = isHover ? liftRef.current * Math.min(7, cell * 0.4) : 0
      const y = base.sy - lift

      /*
       * 双通道编码：长度 = 工期，颜色亮度 = 拥挤度。
       * 「撞期」这件事用长度表达不出来，但用「这条挤不挤」能表达。
       */
      const press = b.pressure / maxPressure
      const bright = b.item.status === 'done' ? 0.3 : -0.22 + 0.34 * press

      /* 落地软影 */
      if (len > 2) {
        ctx.save()
        ctx.shadowColor = isDark ? 'rgba(0,0,0,0.5)' : 'rgba(15,23,42,0.3)'
        ctx.shadowBlur = isHover ? 12 : 6
        ctx.shadowOffsetX = -2
        ctx.shadowOffsetY = 2
        ctx.globalAlpha = alpha * 0.45
        ctx.fillStyle = shade(rgb, -0.4)
        diamond(base.sx + len * 0.5, base.sy + hh * 0.4, 1)
        ctx.fill()
        ctx.restore()
      }

      /* 主体：等距长方块（左右两面 + 顶面） */
      const endX = base.sx + len
      const topY = y - barH

      // 左端面
      ctx.globalAlpha = alpha
      const gL = ctx.createLinearGradient(0, topY, 0, base.sy + hh)
      gL.addColorStop(0, shade(rgb, bright - 0.06))
      gL.addColorStop(1, shade(rgb, bright - 0.34))
      ctx.fillStyle = gL
      ctx.beginPath()
      ctx.moveTo(base.sx - hw, topY + hh)
      ctx.lineTo(base.sx, topY + hh + hh)
      ctx.lineTo(base.sx, base.sy + hh + hh)
      ctx.lineTo(base.sx - hw, base.sy + hh)
      ctx.closePath()
      ctx.fill()

      // 右端面
      const gR = ctx.createLinearGradient(0, topY, 0, base.sy + hh)
      gR.addColorStop(0, shade(rgb, bright + 0.08))
      gR.addColorStop(1, shade(rgb, bright - 0.22))
      ctx.fillStyle = gR
      ctx.beginPath()
      ctx.moveTo(endX + hw, topY + hh)
      ctx.lineTo(endX, topY + hh + hh)
      ctx.lineTo(endX, base.sy + hh + hh)
      ctx.lineTo(endX + hw, base.sy + hh)
      ctx.closePath()
      ctx.fill()

      // 顶面（最亮）
      const gT = ctx.createLinearGradient(base.sx, topY, endX, topY)
      gT.addColorStop(0, shade(rgb, bright + (isHover ? 0.26 : 0.12)))
      gT.addColorStop(1, shade(rgb, bright + (isHover ? 0.12 : 0.02)))
      ctx.fillStyle = gT
      ctx.beginPath()
      ctx.moveTo(base.sx - hw, topY + hh)
      ctx.lineTo(base.sx, topY)
      ctx.lineTo(endX, topY)
      ctx.lineTo(endX + hw, topY + hh)
      ctx.closePath()
      ctx.fill()

      // 顶面棱
      ctx.strokeStyle = shade(rgb, isHover ? 0.82 : 0.56)
      ctx.lineWidth = isHover ? 1.4 : 0.9
      ctx.beginPath()
      ctx.moveTo(base.sx - hw, topY + hh)
      ctx.lineTo(base.sx, topY)
      ctx.lineTo(endX, topY)
      ctx.lineTo(endX + hw, topY + hh)
      ctx.stroke()

      // 顶面左上棱高光
      ctx.strokeStyle = `rgba(255,255,255,${isHover ? 0.55 : 0.26})`
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(base.sx - hw, topY + hh)
      ctx.lineTo(base.sx, topY)
      ctx.stroke()

      /* 进度内嵌：条上再切一段表示已完成比例 */
      const prog = Math.max(0, Math.min(1, b.item.progress / 100))
      if (prog > 0.02) {
        const pl = len * prog
        ctx.fillStyle = shade(rgb, 0.42)
        ctx.beginPath()
        ctx.moveTo(base.sx - hw * 0.45, topY + hh * 0.55)
        ctx.lineTo(base.sx - hw * 0.45 + pl, topY + hh * 0.55)
        ctx.lineTo(base.sx - hw * 0.45 + pl, topY + hh * 0.55 + barH * 0.5)
        ctx.lineTo(base.sx - hw * 0.45, topY + hh * 0.55 + barH * 0.5)
        ctx.closePath()
        ctx.fill()
      }

      /* 逾期标记：条末一个红色箭头 */
      if (b.overdue) {
        ctx.fillStyle = rgba(danger, 0.95)
        ctx.beginPath()
        ctx.moveTo(endX + hw + 5, topY + hh)
        ctx.lineTo(endX + hw + 10, topY + hh - 3)
        ctx.lineTo(endX + hw + 10, topY + hh + 3)
        ctx.closePath()
        ctx.fill()
      }

      /* 拥挤度提示：条上方的小柱，越高越挤 */
      if (b.pressure >= 2) {
        const ph = Math.min(cell * 0.9, 5 + press * cell * 0.7)
        ctx.fillStyle = rgba(danger, 0.32 + press * 0.4)
        ctx.fillRect(base.sx + len * 0.5 - 1.2, topY - ph - 2, 2.4, ph)
      }

      /* 项目名：条足够长才画，否则挤成一团 */
      if (len > 54) {
        ctx.globalAlpha = alpha
        ctx.fillStyle = isHover ? '#fff' : textStrong
        ctx.font = `${isHover ? '600 ' : ''}9.5px -apple-system, "Segoe UI", system-ui, sans-serif`
        ctx.textAlign = 'left'
        ctx.textBaseline = 'middle'
        const name = b.item.projectName.length > 9 ? b.item.projectName.slice(0, 8) + '…' : b.item.projectName
        ctx.fillText(name, base.sx + 2, topY + hh * 0.55)
      }

      ctx.globalAlpha = 1
    }

    /* --- 一帧 --- */
    const render = (progress: number) => {
      const eased = 1 - Math.pow(1 - Math.max(0, Math.min(1, progress)), 3)
      ctx.clearRect(0, 0, size.w, size.h)

      const hotId = hoverRef.current
      // 画家算法：由远及近（gz 大 = 状态优先级低 = 更远）
      const sorted = [...bars].sort((a, b) => a.gz - b.gz || b.gx - a.gx)
      hitRef.current = []

      for (const b of sorted) {
        // 错峰：靠前的先长出来（越需要关注的越先看到）
        const delay = (b.gz / SPAN_Z) * 0.35 + (1 - b.gx / SPAN_X) * 0.15
        const local = Math.max(0, Math.min(1, (eased - delay) / (1 - delay || 1)))
        const isHover = hotId === b.item.id
        const depth = 1 - b.gz / SPAN_Z
        const fog = 0.85 + 0.15 * depth
        const dim = !hotId ? 1 : isHover ? 1 : 0.34

        drawBar(b, local, isHover, fog * (0.55 + local * 0.45) * dim)

        const p = proj(b.gx, b.gz, 0, b.t0)
        hitRef.current.push({ id: b.item.id, sx: p.sx + ((b.t1 - b.t0) * axisW) / 2, sy: p.sy })
      }

      drawAxis()

      /* 暗角（几何之后、轴标签之前） */
      const vg = ctx.createRadialGradient(
        size.w / 2,
        size.h * 0.5,
        Math.min(size.w, size.h) * 0.32,
        size.w / 2,
        size.h * 0.5,
        Math.max(size.w, size.h) * 0.72
      )
      vg.addColorStop(0, 'rgba(0,0,0,0)')
      vg.addColorStop(1, isDark ? 'rgba(0,0,0,0.36)' : 'rgba(15,23,42,0.11)')
      ctx.fillStyle = vg
      ctx.fillRect(0, 0, size.w, size.h)

      /* 纵深层级标签 */
      const layerNames = ['进行中', '规划中', '已暂停', '已完成', '已归档']
      ctx.textAlign = 'right'
      ctx.textBaseline = 'middle'
      ctx.font = '9.5px -apple-system, "Segoe UI", system-ui, sans-serif'
      for (let z = 0; z < SPAN_Z; z++) {
        const p = proj(0, z, 0, 0)
        ctx.fillStyle = textColor
        ctx.fillText(layerNames[z], p.sx - hw - 6, p.sy)
      }
    }

    redrawRef.current = () => {
      if (settledRef.current || progressRef.current > 0) render(progressRef.current)
    }

    const clamp01 = (v: number) => Math.max(0, Math.min(1, isFinite(v) ? v : 1))
    cancelAnimationFrame(animRef.current)

    const fresh = prevBarsRef.current !== bars
    prevBarsRef.current = bars

    const reduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) {
      progressRef.current = 1
      settledRef.current = true
      render(1)
      return
    }

    if (fresh) {
      progressRef.current = 0
      settledRef.current = false
      render(1) // 先落最终态，避免隐藏窗口/截图时空白

      const DURATION = 820
      let start = 0
      const frame = (now: number) => {
        if (!start) start = now
        const t = clamp01((now - start) / DURATION)
        progressRef.current = t
        if (t >= 1) settledRef.current = true
        render(t)
        if (t < 1) animRef.current = requestAnimationFrame(frame)
      }
      animRef.current = requestAnimationFrame(frame)
    } else {
      /*
       * ★ 这里踩过一个真实的坑（IsoActivity 历史上也踩过同款）：
       *   尺寸变化会重跑 effect，而 `canvas.width = ...` 赋值**清空画布**。
       *   若此时动画尚未推进（progress=0）且未收敛（settled=false），
       *   `settledRef.current || p > 0` 为 false → 不重绘 → 整块空白。
       *
       *   实测症状：内容像素恒为 0，而 render 计数只有 1。
       *
       *   正确做法：尺寸变化时按「已收敛则用 1，否则用当前进度」重绘，
       *   并且**总是至少画一帧最终态**，绝不允许留下空画布。
       */
      const p = clamp01(progressRef.current)
      if (settledRef.current) {
        render(1)
      } else if (p > 0) {
        render(p)
      } else {
        // 动画还没起步：先落最终态，保证画面完整；动画会从 0 再播一遍
        render(1)
        progressRef.current = 0
      }
    }

    return () => {
      cancelAnimationFrame(animRef.current)
      cancelAnimationFrame(tweenRef.current)
    }
  }, [bars, size, theme, maxPressure, axisRange])

  /* 悬停抬升 */
  useEffect(() => {
    cancelAnimationFrame(tweenRef.current)
    const from = liftRef.current
    const to = hovered ? 1 : 0
    if (Math.abs(from - to) < 0.01) return
    const start = performance.now()
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / 200)
      liftRef.current = from + (to - from) * (1 - Math.pow(1 - t, 3))
      if (redrawRef.current) redrawRef.current()
      if (t < 1) tweenRef.current = requestAnimationFrame(step)
      else liftRef.current = to
    }
    tweenRef.current = requestAnimationFrame(step)
  }, [hovered])

  const onMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    let best: { id: string; sx: number; sy: number; d: number } | null = null
    for (const h of hitRef.current) {
      const d = Math.abs(h.sy - y) * 2.2 + Math.abs(h.sx - x) * 0.32
      if (d < 16 && (!best || d < best.d)) best = { ...h, d }
    }
    if (best) {
      if (!hovered || hovered.item.id !== best.id) {
        hoverRef.current = best.id
        const b = bars.find((x2) => x2.item.id === best.id)!
        setHovered({ ...b, screenX: best.sx, screenY: best.sy })
        if (redrawRef.current) redrawRef.current()
      }
    } else if (hovered) {
      hoverRef.current = null
      setHovered(null)
      if (redrawRef.current) redrawRef.current()
    }
  }

  const onLeave = () => {
    hoverRef.current = null
    setHovered(null)
    if (redrawRef.current) redrawRef.current()
  }

  if (bars.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-center">
        <div className="text-[22px] mb-1.5 opacity-35">📐</div>
        <p className="text-[12px] t-mute">没有可排期的项目</p>
        <p className="text-[11px] t-mute mt-1 opacity-70">给项目设置开始与截止日期</p>
      </div>
    )
  }

  const overdueCount = bars.filter((b) => b.overdue).length
  const crowded = bars.filter((b) => b.pressure >= 3).length

  return (
    <div>
      <div ref={wrapRef} className="relative" style={{ height }}>
        <canvas
          ref={canvasRef}
          style={{ width: '100%', height, display: 'block', cursor: hovered ? 'pointer' : 'default' }}
          onMouseMove={onMove}
          onMouseLeave={onLeave}
          onClick={() => hovered && onSelect?.(hovered.item.projectId)}
        />

        {hovered && (
          <div
            className="absolute panel shadow-lift rounded-[10px] px-2.5 py-2 pointer-events-none z-10"
            style={{
              left: Math.min(Math.max(hovered.screenX - 78, 0), Math.max(0, size.w - 168)),
              top: Math.max(hovered.screenY - 104, 0),
              minWidth: 156
            }}
          >
            <div className="flex items-center gap-1.5 mb-1">
              <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: hovered.item.color }} />
              <span className="text-[11px] font-semibold truncate" style={{ color: 'var(--text)' }}>
                {hovered.item.projectName}
              </span>
            </div>
            <div className="text-[10px] t-mute mb-1">
              {hovered.days} 天工期 ·{' '}
              {hovered.item.start.toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' })} →{' '}
              {hovered.item.end.toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' })}
            </div>
            <div className="flex items-baseline gap-1.5 mb-1">
              <span className="text-[14px] font-bold t-num" style={{ color: hovered.item.color }}>
                {hovered.item.progress}
              </span>
              <span className="text-[10px] t-mute">% 完成</span>
            </div>
            {hovered.overdue && (
              <div className="text-[10px]" style={{ color: 'var(--danger)' }}>
                已逾期 {-Math.floor((Date.now() - hovered.item.end.getTime()) / 86400000)} 天
              </div>
            )}
            {hovered.pressure >= 2 && (
              <div className="text-[10px] mt-0.5" style={{ color: 'var(--warning)' }}>
                与另外 {hovered.pressure} 个项目同期
              </div>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center gap-3.5 mt-2 text-[10.5px] t-mute flex-wrap">
        <span className="flex items-center gap-1.5">
          <span className="w-4 h-1.5 rounded-[2px]" style={{ background: 'var(--accent)' }} />
          条长 = 工期，条上亮段 = 已完成
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-1 h-2.5 rounded-[1px]" style={{ background: 'var(--danger)', opacity: 0.6 }} />
          条上小柱越高 = 撞期越多
        </span>
        <span className="ml-auto">
          {overdueCount > 0 ? `${overdueCount} 个逾期` : crowded > 0 ? `${crowded} 个项目同期扎堆` : '排期健康'}
        </span>
      </div>
    </div>
  )
}
