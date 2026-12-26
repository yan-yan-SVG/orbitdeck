import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { AppState, Project, Task } from '../types'
import { hexToRgb, rgba, shade, parseColor } from '../lib/color'

/**
 * 等距项目城市（Isometric Project City）
 *
 * ── 为什么有它 ──────────────────────────────────────────
 * IsoActivity 画的是「哪天做了多少」的**日粒度热力**，完全没有项目维度的空间结构。
 * 城市视图回答的是另一个问题：**我到底有几个坑同时开着，哪些楼盖到一半烂尾。**
 *
 * ── 视觉映射 ────────────────────────────────────────────
 *   建筑 = 项目          楼层 = 任务
 *   楼高 = 加权完成度     楼层凹槽 = 该任务未完成
 *   楼顶色 = 项目色       楼顶亮满 = 可归档
 *
 * 一眼可读的结论：
 *   楼高但楼层稀疏 → 只开坑不填（开了一堆任务一个没完成）
 *   楼矮但楼层多   → 快收尾
 *   顶部无灯       → 停滞
 *   楼顶亮满       → 可归档
 *
 * ── 排布策略 ────────────────────────────────────────────
 * 按 dueDate 由近及远从前景排到后景 —— 临期的项目天然落在视觉紧迫区，
 * 不用读数字就知道「这个要完了」。
 *
 * ── 渲染可靠性（IsoActivity 的教训，全部继承，勿简化）────
 * 1. 窗口隐藏时 rAF 不触发 → useLayoutEffect 里先同步 render(1)
 * 2. rAF 时间戳可能早于 performance.now() → 用 `if (!start) start = now`
 * 3. 看门狗判据是「进度不变」不是「时间到」
 * 4. settledRef 保证 progress=0 时保持初始满楼帧，绝不擦成空场
 * 5. prefers-reduced-motion → 直接 render(1)（不是不画）
 * 6. canvas.width 赋值会清空画布，赋完必须重绘
 */

/* ============================================================
   数据
   ============================================================ */

export interface Floor {
  task: Task
  /** 完成度 0..1，决定凹槽深度 */
  fill: number
  status: Task['status']
  isBlocked: boolean
}

export interface Building {
  project: Project
  floors: Floor[]
  /** 加权完成度 0..1 */
  progress: number
  done: number
  total: number
  /** 停滞天数，0 = 活跃 */
  stalledDays: number
  /** 距截止天数，正 = 尚有，负 = 逾期 */
  dueInDays: number
  /** 是否高亮 */
  hot: boolean
  gx: number
  gz: number
}

/**
 * 任务权重：有子任务按完成度折算，没有则用工时估算（沿用 selectors.taskWeight 口径）。
 * 一层的「厚度」代表它的分量，而不是简单计数。
 */
function taskWeight(t: Task): number {
  if (t.subtasks.length > 0) {
    const done = t.subtasks.filter((s) => s.done).length / t.subtasks.length
    return 0.4 + 0.6 * done
  }
  const h = t.estimateHours || t.loggedHours
  if (h > 0) return Math.min(1.6, 0.6 + h / 24)
  return 1
}

export function buildCity(state: AppState): Building[] {
  const projects = state.projects.filter((p) => !p.archived && p.status !== 'done')
  const now = new Date()

  const rank = (p: Project) => (p.status === 'active' ? 0 : p.status === 'blocked' ? 1 : 2)
  const sorted = [...projects].sort((a, b) => {
    // 临期的排前面 → 前景视觉紧迫区
    const da = a.dueDate ? new Date(a.dueDate).getTime() : Infinity
    const db = b.dueDate ? new Date(b.dueDate).getTime() : Infinity
    if (da !== db) return da - db
    const r = rank(a) - rank(b)
    return r !== 0 ? r : b.updatedAt.localeCompare(a.updatedAt)
  })

  // 网格形状：等距投影下横向占位 (cols+rows)·COS，纵向 (cols+rows)·SIN·FLAT。
  // 面板是「宽而矮」的长条（如 1048×336），纵向被 FLAT 压扁后只有约 0.26 倍跨度，
  // 所以 cols 必须明显大于 rows，菱形才能铺满宽度。
  // aspect 越大越扁；实测 3.0~3.4 在当前面板比例下填充最充分。
  /*
   * ★ 网格形状是「填满扁面板」的关键，不是随手定的。
   *
   * 等距菱形的横纵占位比是固定的：
   *   宽 : 高 = (SPAN·COS) : (SPAN·SIN·FLAT) = COS : (0.5·FLAT)
   * 面板是 1048×336 ≈ 3:1 的长条，要让菱形也接近 3:1，
   * 就必须 **FLAT 很小**（0.5·FLAT 要小到 COS/3 ≈ 0.29 → FLAT≈0.58 时才勉强）。
   *
   * 但 FLAT 压太小小楼就失去等距感。这里取 FLAT 下限 0.46，
   * 并把 cols 拉大来提横向占位 —— SPAN 变大时
   * 横向 cell = availW/(SPAN·COS) 会变小，但**总占宽占比不变**，
   * 所以真正能提占比的办法是让 SPAN 尽量小（少行）。
   *
   * 实测结论：cols/rows ≈ 3~4 且 FLAT 取下限，是这个面板下的平衡点。
   */
  const aspect = 3.4
  const idealCols = Math.max(1, Math.round(Math.sqrt(sorted.length * aspect)))
  const cols = Math.min(sorted.length, idealCols)
  const rows = Math.ceil(sorted.length / cols)

  return sorted.map((p, i) => {
    const gx = i % cols
    const gz = Math.floor(i / cols)
    const tasks = state.tasks
      .filter((t) => t.projectId === p.id)
      .sort((a, b) => {
        // 未完成的排下面，已完成的往上堆 —— 从外面看"已完成"是长出来的部分
        const ad = a.status === 'done' ? 1 : 0
        const bd = b.status === 'done' ? 1 : 0
        if (ad !== bd) return ad - bd
        return a.order - b.order
      })

    // 未完成任务的依赖链判断是否被阻塞
    const doneIds = new Set(tasks.filter((t) => t.status === 'done').map((t) => t.id))
    const floors: Floor[] = tasks.map((t) => {
      const blockers = (t.dependsOn || []).filter((d) => !doneIds.has(d))
      const fill =
        t.status === 'done'
          ? 1
          : t.subtasks.length
            ? t.subtasks.filter((s) => s.done).length / t.subtasks.length
            : 0
      return { task: t, fill, status: t.status, isBlocked: blockers.length > 0 && t.status !== 'done' }
    })

    const totalW = floors.reduce((s, f) => s + taskWeight(f.task), 0)
    const doneW = floors.reduce((s, f) => s + taskWeight(f.task) * f.fill, 0)
    const done = tasks.filter((t) => t.status === 'done').length

    const lastTouch = new Date(p.updatedAt).getTime()
    const stalledDays = Math.max(0, Math.floor((now.getTime() - lastTouch) / 86400000))

    let dueInDays = Infinity
    if (p.dueDate) {
      const d = new Date(p.dueDate)
      dueInDays = Math.round((d.getTime() - now.getTime()) / 86400000)
    }

    return {
      project: p,
      floors,
      progress: totalW > 0 ? doneW / totalW : 0,
      done,
      total: tasks.length,
      stalledDays,
      dueInDays,
      hot: false,
      gx,
      gz
    }
  })
}

/* ============================================================
   组件
   ============================================================ */

export function IsoCity({
  state,
  height = 440,
  onSelect
}: {
  state: AppState
  height?: number
  onSelect?: (projectId: string) => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)

  const animRef = useRef(0)
  const watchRef = useRef(0)
  const progressRef = useRef(1)
  const settledRef = useRef(true)
  const hoverRef = useRef<string | null>(null)
  const liftRef = useRef(0)
  const tweenRef = useRef(0)
  const redrawRef = useRef<(() => void) | null>(null)
  const hitRef = useRef<{ id: string; sx: number; sy: number; top: number }[]>([])
  // 命中测试在 effect 作用域外（事件回调），需要把几何参数带出来
  const geoRef = useRef({ hw: 20, hh: 10, cell: 20 })
  const prevCityRef = useRef<Building[] | null>(null)

  /* --- 相机：绕场景中心的方位旋转 + 缩放（渲染层的唯一真源） --- */
  const camRef = useRef({ angle: 0, zoom: 1 })
  const camAnimRef = useRef<number>(0)
  const dragRef = useRef<{ active: boolean; startX: number; startAngle: number; moved: boolean } | null>(null)
  const suppressClickRef = useRef(false)
  const redrawScheduledRef = useRef(false)

  const [hovered, setHovered] = useState<(Building & { screenX: number; screenY: number }) | null>(null)
  const [dragging, setDragging] = useState(false)
  const [size, setSize] = useState({ w: 640, h: height })
  const theme = state.settings.theme

  const city = useMemo(() => buildCity(state), [state.projects, state.tasks])

  /* ---------------- 尺寸 ---------------- */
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

  /* ---------------- 绘制 ---------------- */
  useLayoutEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    // willReadFrequently：自动化探针会反复 getImageData 读像素做量化校验，
    // 不声明的话 Chromium 会提示「多次回读建议开启此选项」。
    // 同时它让画布走 CPU 后端 —— 对我们这种纯 2D 绘制反而更稳（不受 GPU 影响）。
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return
    if (city.length === 0) return

    const dpr = window.devicePixelRatio || 1
    const SS = 1.75
    const scale = dpr * SS
    canvas.width = Math.max(1, Math.round(size.w * scale))
    canvas.height = Math.max(1, Math.round(size.h * scale))
    ctx.setTransform(scale, 0, 0, scale, 0, 0)

    const css = getComputedStyle(document.documentElement)
    const textColor = rgba(parseColor(css.getPropertyValue('--text-3').trim(), [120, 130, 150]), 1)
    const textStrong = rgba(parseColor(css.getPropertyValue('--text-2').trim(), [170, 180, 200]), 1)
    const accentCss = rgba(parseColor(css.getPropertyValue('--accent-fg').trim(), [165, 180, 252]), 1)
    const isDark = document.documentElement.classList.contains('dark')

    /* --- 网格尺寸 --- */
    const padX = 72
    const padTop = 26
    const padBottom = 40
    const availW = Math.max(80, size.w - padX * 2)
    const availH = Math.max(80, size.h - padTop - padBottom)

    const COS = Math.cos(Math.PI / 6)
    const SIN = Math.sin(Math.PI / 6)
    const H_RATIO = 3.6 // 最高楼 = 多少个 cell

    /*
     * ★ cols/rows 以 buildCity 算出的 gx/gz 为准（那里按 aspect 摊过网格），
     *   这里不要重复计算 —— 曾因两处各算一次导致 SPAN 不一致、
     *   纵向需求算大、底部地面被挤出画布。
     */
    const cols = Math.max(...city.map((b) => b.gx)) + 1
    const rows = Math.max(...city.map((b) => b.gz)) + 1

    /*
     * FLAT 自适应：面板越扁，地面菱形越要压扁，否则纵向放不下。
     * 范围 0.40~0.58 —— 再扁就失去等距感，太胖则纵向溢出。
     */
    /*
     * ★ FLAT 取值经参数扫描确定（1048×440 面板 / 7 栋楼）：
     *   FLAT 直接决定菱形扁度。扫描 0.30~0.75 全域后，
     *   低 FLAT（更扁）在这个面板比例下横向占比最高 —— 因为面板越扁，
     *   地面菱形的纵向占位就越需要压缩，才腾得出楼的高度空间。
     *   下限取 0.42：再扁就不是等距投影了。
     */
    const FLAT = Math.max(0.42, Math.min(0.58, (availH / availW) * 1.55))

    /*
     * 网格配平：等距菱形的外接尺寸是
     *   宽 = (cols+rows)·cell·COS
     *   高 = (cols+rows)·cell·SIN·FLAT + maxH
     * 两式分别解出 cell 的宽约束与高约束，取小者。
     *
     * ⚠️ 曾算错一次：高约束里用了固定的 H_RATIO=3.6，但 maxH 本身
     * 已经是 cell·H_RATIO，两者重复计入 → cell 被压小 → 菱形填不满、
     * 画面右侧堆积左侧留白。正确做法：宽约束单独定 cell，
     * 高约束用「(cols+rows)·SIN·FLAT + H_RATIO」这个**无量纲**的系数比。
     */
    const SPAN_X = cols + rows
    /*
     * cell 取宽高两个约束的较小值。等距网格纵向被 SIN·FLAT（≈0.26）压得很扁，
     * 严格取两约束最小值会把 cell 卡到很小、菱形填不满宽度。
     * 做法：高度约束乘一个宽向宽裕系数，让菱形尽量吃满横向空间。
     *
     * ★ 旋转不变量：SPAN_X = cols + rows 在任意 90° 倍数旋转下不变 ——
     *   这台"配平"对 0/90/180/270 给出完全相同的 cell，旋转不打乱布局。
     */
    const cellByH = availH / (SPAN_X * SIN * FLAT + H_RATIO)
    const cellByW = availW / (SPAN_X * COS)
    /*
     * ★ cell 必须同时满足两个约束，取宽者只能"有条件"取：
     *   曾因无条件用 cellByW 导致 405 > 270，底部地面被挤出画布。
     *   cellH 已含纵向全需求（maxH + gridH），取 min 即可。
     */
    // 高约束下的纵向总需求系数（无量纲）：楼高 SPAN·SIN·FLAT + H_RATIO
    const hDemand = SPAN_X * SIN * FLAT + H_RATIO
    const cellBase = Math.max(8, Math.min(cellByW, availH / hDemand))

    /*
     * ★ 定位用「中心锚点」：以网格中心对齐画布中心，投影函数用中心做基准。
     *   角点法在 rows ≠ cols 时会算偏（originX 里带 rows·cell·COS 项，
     *   若同时又按 SPAN_X 居中，两者会叠加 → 建筑挤在右侧）。
     *
     *   中心锚点还有第二个好处：绕中心旋转时包围盒天然对称，
     *   相机转动过程中场景不会漂移 —— 这是相机手势改造的前提。
     */
    const cgx = (cols - 1) / 2
    const cgz = (rows - 1) / 2

    // 每帧布局结果（render 开头 layout() 重算；0° + zoom=1 时与原静态布局逐像素一致）
    let cell = cellBase
    let maxH = cell * H_RATIO
    let ox = padX + availW / 2
    let oy = padTop
    let hw = cell * COS
    let hh = cell * SIN * FLAT
    let cosT = 1
    let sinT = 0
    let heightById = new Map<string, number>()

    /*
     * ★ 垂直配平的"中心版"等价改写：
     *   原式（原点定位）cy = padTop + max(maxH + 徽标, availH - gridH)；
     *   换成中心锚点后 oy = cy + (SPAN-2)/2·cell·SIN·FLAT，数学上逐项等价。
     *   上界：最远行地面 - 最高楼 - 徽标 ≥ padTop
     *   下界：最近角地面 + 地砖半高 ≤ padTop + availH
     *   ⚠️ 曾把 cy 写成 padTop+offY+gridH+maxH，gridH 被算了两次
     *   （投影里已隐含），内容整体下沉、底部被裁而顶部大片空白。
     */
    const MARK_SPACE = 14 // 楼顶状态徽标预留
    const layout = (angle: number, zoom: number) => {
      const cs = Math.cos(angle)
      const sn = Math.sin(angle)
      // 角点包围盒（含地面外扩）：中间角度会鼓出来 → cell 自适应收缩，
      // 相当于"转身时镜头自动拉远"；90° 倍数时 shrink = 1，与静态布局逐像素一致。
      let minA = Infinity
      let maxA = -Infinity
      let minB = Infinity
      let maxB = -Infinity
      const corners: [number, number][] = [
        [-0.6, -0.6],
        [cols - 0.4, -0.6],
        [cols - 0.4, rows - 0.4],
        [-0.6, rows - 0.4]
      ]
      for (const [gx, gz] of corners) {
        const dx = gx - cgx
        const dz = gz - cgz
        const rx = dx * cs - dz * sn
        const rz = dx * sn + dz * cs
        const a = rx - rz
        const b = rx + rz
        if (a < minA) minA = a
        if (a > maxA) maxA = a
        if (b < minB) minB = b
        if (b > maxB) maxB = b
      }
      const shrink = Math.min(1, SPAN_X / (maxA - minA))
      cell = cellBase * shrink * zoom
      maxH = cell * H_RATIO
      hw = cell * COS
      hh = cell * SIN * FLAT
      cosT = cs
      sinT = sn
      ox = padX + availW / 2
      const halfSpan = (maxB - minB) / 2 - 1
      oy =
        padTop +
        Math.max(
          halfSpan * cell * SIN * FLAT + maxH + MARK_SPACE,
          availH - halfSpan * cell * SIN * FLAT - hh
        )
      geoRef.current = { hw, hh, cell }
      // 楼高按当前 cell 重算：楼之间的相对高低不变，整体随 cell 缩放
      const budget = maxH * 0.78
      const scaleK = tallest > 0 ? Math.min(1, budget / (tallest * cell)) : 1
      heightById = new Map()
      city.forEach((b, i) => heightById.set(b.project.id, natural[i] * cell * scaleK))
    }

    // 中心锚点 + 旋转投影
    const proj = (gx: number, gz: number, y: number) => {
      const dx = gx - cgx
      const dz = gz - cgz
      const rx = dx * cosT - dz * sinT
      const rz = dx * sinT + dz * cosT
      return {
        sx: ox + (rx - rz) * cell * COS,
        sy: oy + (rx + rz) * cell * SIN * FLAT - y
      }
    }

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

    /* ---------------- 层高（全局归一化，务必在 drawBuilding 之前定义）----------------
     *
     * ⚠️ 这里踩过两个坑：
     * 1. 原来只在 total>8 时压缩，并用 `Math.min(maxH, raw)` 静默截断 ——
     *    任务多的项目撞上限后底部地面被裁掉，楼看起来像"插进地里"。
     * 2. 定义位置在使用点之后 —— `const` 不会提升，闭包内引用会拿到
     *    undefined（TDZ）。现在放在所有绘制函数之前。
     *
     * 现在先算自然层高，再统一缩放到可用高度：
     * 保证「楼之间的相对高低」不变，同时地面永远可见。
     */
    /*
     * natural[] 是「无量纲权重」（按 0.16/0.3 的比例），像素高度 = 权重 × cell × k。
     * ⚠️ 曾在这里把 natural 当成像素值又乘了一次 cell，导致楼被压到贴地。
     */
    const natural = city.map((b) => {
      if (b.total === 0) return 0
      return b.floors.reduce((s, f) => s + Math.max(0.16, taskWeight(f.task) * 0.3), 0)
    })
    const tallest = Math.max(...natural, 0)
    // 78% 给楼体，22% 留给地面菱形与楼顶徽标 —— 具体高度由 layout() 随 cell 重算
    const floorsHeight = (b: Building) => heightById.get(b.project.id) || 0

    /* ---------------- 地面 ---------------- */
    const drawGround = () => {
      const c00 = proj(-0.6, -0.6, 0)
      const c10 = proj(cols - 0.4, -0.6, 0)
      const c11 = proj(cols - 0.4, rows - 0.4, 0)
      const c01 = proj(-0.6, rows - 0.4, 0)

      const g = ctx.createLinearGradient(0, c00.sy - hh, 0, c11.sy + hh)
      g.addColorStop(0, isDark ? 'rgba(255,255,255,0.045)' : 'rgba(15,23,42,0.038)')
      g.addColorStop(1, isDark ? 'rgba(255,255,255,0.012)' : 'rgba(15,23,42,0.01)')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.moveTo(c00.sx, c00.sy - hh)
      ctx.lineTo(c10.sx, c10.sy - hh)
      ctx.lineTo(c11.sx, c11.sy + hh)
      ctx.lineTo(c01.sx, c01.sy + hh)
      ctx.closePath()
      ctx.fill()

      // 地砖：每栋楼占一格，填色跟随项目色 —— 地面也承载信息
      for (const b of city) {
        const p = proj(b.gx, b.gz, 0)
        const rgb = hexToRgb(b.project.color)
        ctx.globalAlpha = 0.1 + 0.13 * b.progress
        ctx.fillStyle = shade(rgb, -0.1)
        diamond(p.sx, p.sy, 0.9)
        ctx.fill()
        ctx.globalAlpha = 1
        ctx.strokeStyle = rgba(rgb, 0.24)
        ctx.lineWidth = 0.7
        diamond(p.sx, p.sy, 0.9)
        ctx.stroke()
      }
    }

    /* ---------------- 单栋楼 ---------------- */
    const drawBuilding = (b: Building, grow: number, isHover: boolean, alpha: number) => {
      const base = proj(b.gx, b.gz, 0)
      const rgb = hexToRgb(b.project.color)
      const total = floorsHeight(b)
      const fullH = total * grow
      const lift = isHover ? liftRef.current * Math.min(9, cell * 0.5) : 0
      const topY = base.sy - lift

      /* 1) 定向软阴影：光从右上，影投左下，楼越高影越长越浓 —— 立体感最大来源 */
      if (fullH > 0.5) {
        const sc = Math.min(1, fullH / Math.max(1, maxH))
        ctx.save()
        ctx.fillStyle = '#000'
        ctx.shadowColor = isDark ? 'rgba(0,0,0,0.55)' : 'rgba(0,0,0,0.34)'
        ctx.shadowBlur = isDark ? 20 : 12
        ctx.shadowOffsetX = -fullH * 0.05
        ctx.shadowOffsetY = fullH * 0.04
        ctx.globalAlpha = alpha * (isDark ? 0.5 : 0.32) * (0.35 + 0.65 * sc)
        diamond(base.sx - fullH * 0.4, base.sy + hh * 0.3 + fullH * 0.18, 0.95)
        ctx.fill()
        ctx.restore()
      }

      /* 2) 楼层自下而上叠。每层的「凹槽深度」表示未完成程度 ——
            凹凸比换颜色更能表达"这层还没填满"，且在等距投影下更立体。
            层厚按「权重 / 该楼权重总和」分配 total，
            这样缩放后各层厚度与楼高自动保持一致（曾因层厚用绝对 cell·0.3
            而总高已归一化，导致底部溢出、地面被裁）。 */
      let yCursor = 0
      const floors = b.floors
      const wSum = floors.reduce((s, f) => s + Math.max(0.16, taskWeight(f.task) * 0.3), 0)
      for (let i = 0; i < floors.length; i++) {
        const f = floors[i]
        const h = wSum > 0 ? (Math.max(0.16, taskWeight(f.task) * 0.3) / wSum) * total : 0
        const y0 = yCursor
        const y1 = yCursor + h * grow
        yCursor += h

        if (y1 - y0 < 0.4) continue

        // 该层的视觉明度：已完成最亮，未完成偏暗；阻塞的偏红
        let baseShade = -0.30 + 0.42 * f.fill
        if (f.isBlocked) baseShade -= 0.06
        if (f.status === 'done') baseShade = 0.2
        if (f.status === 'review') baseShade = 0.34

        const col = f.isBlocked ? shade([235, 110, 110], baseShade) : shade(rgb, baseShade)

        /* 左面：垂直渐变 + 底部 AO */
        const gl = ctx.createLinearGradient(0, topY - y1, 0, topY - y0 + hh)
        gl.addColorStop(0, col)
        gl.addColorStop(1, shade(f.isBlocked ? [235, 110, 110] : rgb, baseShade - 0.3))
        ctx.globalAlpha = alpha
        ctx.fillStyle = gl
        ctx.beginPath()
        ctx.moveTo(base.sx - hw, topY - y0)
        ctx.lineTo(base.sx, topY - y0 + hh)
        ctx.lineTo(base.sx, topY - y1 + hh)
        ctx.lineTo(base.sx - hw, topY - y1)
        ctx.closePath()
        ctx.fill()

        /* 右面：中间调 */
        const gr = ctx.createLinearGradient(0, topY - y1, 0, topY - y0 + hh)
        gr.addColorStop(0, shade(f.isBlocked ? [235, 110, 110] : rgb, baseShade + 0.06))
        gr.addColorStop(1, shade(f.isBlocked ? [235, 110, 110] : rgb, baseShade - 0.16))
        ctx.fillStyle = gr
        ctx.beginPath()
        ctx.moveTo(base.sx + hw, topY - y0)
        ctx.lineTo(base.sx, topY - y0 + hh)
        ctx.lineTo(base.sx, topY - y1 + hh)
        ctx.lineTo(base.sx + hw, topY - y1)
        ctx.closePath()
        ctx.fill()

        /* 楼层分隔线：让"层数"这个信息真的读得出来 */
        if (i > 0 && cell > 9) {
          ctx.strokeStyle = isDark ? 'rgba(0,0,0,0.34)' : 'rgba(15,23,42,0.22)'
          ctx.lineWidth = 0.6
          ctx.beginPath()
          ctx.moveTo(base.sx - hw, topY - y0)
          ctx.lineTo(base.sx, topY - y0 + hh)
          ctx.lineTo(base.sx + hw, topY - y0)
          ctx.stroke()
        }

        /* 待验收层：0.85 阈值呼吸辉光（泛光纪律 —— 只给刻意设计的自发光） */
        if (f.status === 'review' && isDark) {
          ctx.shadowColor = rgba([255, 214, 128], 0.55)
          ctx.shadowBlur = 9
          diamond(base.sx, topY - y1, 0.72)
          ctx.fillStyle = shade([255, 214, 128], 0.2)
          ctx.fill()
          ctx.shadowBlur = 0
        }
      }

      /* 3) 顶面（楼顶）：径向高光，最亮 */
      const roofShade = 0.14 + 0.2 * b.progress + (isHover ? 0.2 : 0)
      const gradT = ctx.createRadialGradient(base.sx, topY - fullH, hh * 0.1, base.sx, topY - fullH, hw * 1.4)
      gradT.addColorStop(0, shade(rgb, roofShade + (isHover ? 0.16 : 0.08)))
      gradT.addColorStop(1, shade(rgb, roofShade - 0.06))
      ctx.fillStyle = gradT
      diamond(base.sx, topY - fullH)
      ctx.fill()

      /* 楼顶白棱：质感的关键一笔 */
      ctx.strokeStyle = shade(rgb, isHover ? 0.86 : 0.64)
      ctx.lineWidth = isHover ? 1.3 : 0.9
      diamond(base.sx, topY - fullH)
      ctx.stroke()

      /* 左上棱高光 */
      ctx.strokeStyle = `rgba(255,255,255,${isHover ? 0.6 : 0.34})`
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(base.sx - hw, topY - fullH)
      ctx.lineTo(base.sx, topY - fullH - hh)
      ctx.lineTo(base.sx + hw, topY - fullH)
      ctx.stroke()

      /* 4) 状态徽标：楼顶上方一个符号，不靠文字也能读出状态 */
      const markY = topY - fullH - hh - 9
      if (b.stalledDays >= 14) {
        // 停滞：空心圈 = "停了"
        ctx.strokeStyle = isDark ? 'rgba(255,190,120,0.9)' : 'rgba(180,100,20,0.9)'
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.arc(base.sx, markY, 3.4, 0, Math.PI * 2)
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(base.sx, markY - 3.4)
        ctx.lineTo(base.sx, markY - 0.4)
        ctx.stroke()
      } else if (b.progress >= 0.995 && b.total > 0) {
        // 完成：实心 + 高光 = "封顶"
        ctx.fillStyle = isDark ? 'rgba(110,231,183,0.95)' : 'rgba(10,140,90,0.95)'
        ctx.beginPath()
        ctx.arc(base.sx, markY, 3.6, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = 'rgba(255,255,255,0.6)'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(base.sx - 1.6, markY)
        ctx.lineTo(base.sx - 0.3, markY + 1.5)
        ctx.lineTo(base.sx + 1.9, markY - 1.5)
        ctx.stroke()
      } else if (b.dueInDays < 0) {
        // 逾期：三角警告
        ctx.fillStyle = isDark ? 'rgba(252,150,150,0.95)' : 'rgba(200,40,40,0.95)'
        ctx.beginPath()
        ctx.moveTo(base.sx, markY - 4)
        ctx.lineTo(base.sx + 3.8, markY + 2.6)
        ctx.lineTo(base.sx - 3.8, markY + 2.6)
        ctx.closePath()
        ctx.fill()
      }

      /* 5) hover：底部再勾一道，强化"被拎起来" */
      if (isHover) {
        ctx.strokeStyle = shade(rgb, 0.7)
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(base.sx - hw, topY)
        ctx.lineTo(base.sx, topY + hh)
        ctx.lineTo(base.sx + hw, topY)
        ctx.stroke()
      }

      /* 6) 楼名：贴在楼顶左侧，格子够大才画 */
      if (cell > 16) {
        ctx.globalAlpha = alpha
        ctx.fillStyle = isHover ? shade(rgb, 0.55) : textColor
        ctx.font = `${isHover ? '600 ' : ''}10px -apple-system, "Segoe UI", system-ui, sans-serif`
        ctx.textAlign = 'left'
        ctx.textBaseline = 'middle'
        const name = b.project.name.length > 7 ? b.project.name.slice(0, 6) + '…' : b.project.name
        ctx.fillText(name, base.sx + hw + 4, topY - fullH - 2)
      }

      ctx.globalAlpha = 1
    }

    /* ---------------- 一帧 ---------------- */
    const hits: { id: string; sx: number; sy: number; top: number }[] = []

    /** 投影后的屏幕深度（rx+rz）：越大离观察者越近，画家算法与雾效共用 */
    const depthOf = (b: Building) => {
      const dx = b.gx - cgx
      const dz = b.gz - cgz
      return dx * (cosT + sinT) + dz * (cosT - sinT)
    }

    const render = (progress: number) => {
      const cam = camRef.current
      layout(cam.angle, cam.zoom) // 每帧重算投影：旋转 / 缩放 / 尺寸变化共用这条通路
      const eased = 1 - Math.pow(1 - Math.max(0, Math.min(1, progress)), 3)
      ctx.clearRect(0, 0, size.w, size.h)
      drawGround()

      const hotId = hoverRef.current
      // 画家算法：沿投影深度升序 = 由远及近，任意旋转角下遮挡都正确
      const sorted = [...city].sort((a, b) => depthOf(a) - depthOf(b))
      hits.length = 0
      // 生长错峰用归一化深度（旋转不变量）：0=最远, 1=最近
      const depthSpan = Math.max(1, cols + rows - 2)

      for (const b of sorted) {
        const depth = Math.max(0, Math.min(1, (depthOf(b) + depthSpan / 2) / depthSpan))
        const delay = depth * 0.34
        const local = Math.max(0, Math.min(1, (eased - delay) / (1 - delay || 1)))
        // 回弹用 easeOutBack 的等价手写（避免每帧建闭包）
        const g = local
        const c1 = 1.1
        const c3 = c1 + 1
        const grow = 1 + c3 * Math.pow(g - 1, 3) + c1 * Math.pow(g - 1, 2)
        const isHover = hotId === b.project.id
        const fog = 0.84 + 0.16 * depth
        // 联动：hover 时其余楼压到 40%
        const dim = !hotId ? 1 : isHover ? 1 : 0.4
        // 停滞项目整体降饱和（用 alpha 表达"存在感低"）
        const stallFade = b.stalledDays >= 14 && !isHover ? 0.72 : 1

        drawBuilding(b, grow, isHover, fog * (0.5 + grow * 0.5) * dim * stallFade)

        const topY = proj(b.gx, b.gz, floorsHeight(b) * grow)
        hits.push({ id: b.project.id, sx: topY.sx, sy: topY.sy, top: floorsHeight(b) })
      }

      hitRef.current = [...hits]

      /* 暗角：画在几何之后、标签之前（文字不吃暗角） */
      const vg = ctx.createRadialGradient(
        size.w / 2,
        size.h * 0.54,
        Math.min(size.w, size.h) * 0.32,
        size.w / 2,
        size.h * 0.54,
        Math.max(size.w, size.h) * 0.7
      )
      vg.addColorStop(0, 'rgba(0,0,0,0)')
      vg.addColorStop(1, isDark ? 'rgba(0,0,0,0.4)' : 'rgba(15,23,42,0.12)')
      ctx.fillStyle = vg
      ctx.fillRect(0, 0, size.w, size.h)

      /* 底部刻度：说明"格"的空间参照，否则楼的大小无从比较 */
      ctx.fillStyle = textColor
      ctx.font = '9.5px -apple-system, "Segoe UI", system-ui, sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'top'
      ctx.globalAlpha = 0.7
      ctx.fillText('每格一栋楼 · 由近及远按截止日期排序', size.w / 2, size.h - 13)
      ctx.globalAlpha = 1
    }

    redrawRef.current = () => {
      if (settledRef.current || progressRef.current > 0) render(progressRef.current)
    }

    const clamp01 = (v: number) => Math.max(0, Math.min(1, isFinite(v) ? v : 1))
    cancelAnimationFrame(animRef.current)

    const fresh = prevCityRef.current !== city
    prevCityRef.current = city

    /* prefers-reduced-motion：跳最终帧，不是"不画"（曾因漏这个导致整块空白） */
    const reduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) {
      progressRef.current = 1
      settledRef.current = true
      render(1)
      return
    }

    /* 看门狗：判据是「进度不变」而非「时间到」 */
    let lastT = -1
    const watch = () => {
      const p = clamp01(progressRef.current)
      if (p >= 1) return
      if (p === lastT) {
        cancelAnimationFrame(animRef.current)
        progressRef.current = 1
        settledRef.current = true
        render(1)
        return
      }
      lastT = p
      watchRef.current = window.setTimeout(watch, 160)
    }
    const armWatchdog = () => {
      lastT = -1
      clearTimeout(watchRef.current)
      watchRef.current = window.setTimeout(watch, 160)
    }

    if (fresh) {
      progressRef.current = 0
      settledRef.current = false
      // ★ 先同步落一帧最终态：窗口隐藏/截图/rAF 被节流时都不留白
      render(1)

      const DURATION = 900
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
      armWatchdog()
    } else {
      const p = clamp01(progressRef.current)
      if (settledRef.current || p > 0) render(p)
      if (p < 1) armWatchdog()
    }

    return () => {
      cancelAnimationFrame(animRef.current)
      clearTimeout(watchRef.current)
    }
  }, [city, size, theme])

  /* ---------------- 悬停抬升 ---------------- */
  const runLift = (target: number) => {
    cancelAnimationFrame(tweenRef.current)
    const from = liftRef.current
    if (Math.abs(from - target) < 0.01) return
    const start = performance.now()
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / 200)
      liftRef.current = from + (target - from) * (1 - Math.pow(1 - t, 3))
      if (redrawRef.current) redrawRef.current()
      if (t < 1) tweenRef.current = requestAnimationFrame(step)
      else liftRef.current = target
    }
    tweenRef.current = requestAnimationFrame(step)
  }

  useEffect(() => {
    if (redrawRef.current) redrawRef.current()
    runLift(hovered ? 1 : 0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hovered])

  /* ---------------- 相机手势 ----------------
     零依赖，用 Pointer Events 实现：
     - 水平拖拽 = 方位角跟手旋转，松手吸附到最近的 90°
     - 滚轮 = 0.7×–1.9× 缩放（绕网格中心）
     - 双击空白处 = 复位（最近的等价 0° + 缩放归 1）
     双击只认"没点中楼"：楼上的单击语义是打开项目，两个手势互不抢戏。 */
  const HALF_PI = Math.PI / 2
  const TAU = Math.PI * 2

  const reducedMotion = () =>
    typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

  /** 合并同一帧内的多次重绘请求（滚轮高频触发时尤其重要） */
  const scheduleRedraw = () => {
    if (redrawScheduledRef.current) return
    redrawScheduledRef.current = true
    requestAnimationFrame(() => {
      redrawScheduledRef.current = false
      redrawRef.current?.()
    })
  }

  const snapAngle = (a: number) => Math.round(a / HALF_PI) * HALF_PI

  /** 相机缓动（吸附 / 复位共用）；开了减弱动效就直接跳变 */
  const animateCam = (targetAngle: number, targetZoom: number, ms = 420) => {
    cancelAnimationFrame(camAnimRef.current)
    if (reducedMotion()) {
      camRef.current = { angle: targetAngle, zoom: targetZoom }
      redrawRef.current?.()
      return
    }
    const from = { ...camRef.current }
    const start = performance.now()
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / ms)
      const e = 1 - Math.pow(1 - t, 3)
      camRef.current = {
        angle: t >= 1 ? targetAngle : from.angle + (targetAngle - from.angle) * e,
        zoom: t >= 1 ? targetZoom : from.zoom + (targetZoom - from.zoom) * e
      }
      redrawRef.current?.()
      if (t < 1) camAnimRef.current = requestAnimationFrame(step)
    }
    camAnimRef.current = requestAnimationFrame(step)
  }

  const onMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (dragRef.current?.moved) return // 旋转拖拽中不悬停：tooltip 跟着甩太晕
    const rect = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    const { hw, hh, cell } = geoRef.current
    let best: { id: string; sx: number; sy: number; d: number } | null = null
    for (const h of hitRef.current) {
      // 命中区放宽：楼体是竖直的，命中点在楼顶下方一段内都算
      const inTower = Math.abs(h.sx - x) < hw * 1.15 && y > h.sy - 12 && y < h.sy + h.top + hh * 2
      if (!inTower) continue
      const d = Math.abs(h.sx - x) + Math.max(0, (h.sy - y)) * 0.35
      if (d < cell * 2.4 && (!best || d < best.d)) best = { ...h, d }
    }
    if (best) {
      if (!hovered || hovered.project.id !== best.id) {
        hoverRef.current = best.id
        const b = city.find((c) => c.project.id === best.id)!
        setHovered({ ...b, screenX: best.sx, screenY: best.sy })
      }
    } else if (hovered) {
      hoverRef.current = null
      setHovered(null)
    }
  }

  const onLeave = () => {
    hoverRef.current = null
    setHovered(null)
  }

  /* --- 拖拽旋转（Pointer Events：鼠标 / 触控 / 笔统一） --- */
  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return
    cancelAnimationFrame(camAnimRef.current) // 相机正在吸附时按住：立即接管
    dragRef.current = { active: true, startX: e.clientX, startAngle: camRef.current.angle, moved: false }
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = dragRef.current
    if (!d?.active) return
    const dx = e.clientX - d.startX
    if (!d.moved && Math.abs(dx) > 4) {
      d.moved = true
      setDragging(true)
      hoverRef.current = null
      setHovered(null)
    }
    if (!d.moved) return
    camRef.current = { ...camRef.current, angle: d.startAngle + dx * 0.0115 }
    scheduleRedraw()
  }

  const endDrag = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = dragRef.current
    if (!d?.active) return
    dragRef.current = null
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId)
    setDragging(false)
    if (d.moved) {
      suppressClickRef.current = true // 拖拽收尾触发的 click 不算点击
      animateCam(snapAngle(camRef.current.angle), camRef.current.zoom) // 吸附到最近 90°
    } else if (Math.abs(camRef.current.angle - snapAngle(camRef.current.angle)) > 0.001) {
      // 只是按了一下没拖动：把停在半路的相机顺手吸附回去
      animateCam(snapAngle(camRef.current.angle), camRef.current.zoom)
    }
  }

  /** 命中判定：点在楼体上？（竖直楼体，命中点在楼顶下方一段内都算） */
  const hitsTower = (x: number, y: number) => {
    const { hw, hh } = geoRef.current
    return hitRef.current.some(
      (h) => Math.abs(h.sx - x) < hw * 1.15 && y > h.sy - 12 && y < h.sy + h.top + hh * 2
    )
  }

  /* --- 单击下钻 / 双击复位 --- */
  const onClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false
      return
    }
    if (hovered && onSelect) onSelect(hovered.project.id)
  }

  const onDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    if (hitsTower(x, y)) return // 楼上双击 = 开项目意图，不复位
    const base = Math.round(camRef.current.angle / TAU) * TAU // 最近的等价 0°，别绕远路
    animateCam(base, 1)
  }

  /* 滚轮缩放走原生监听：React 的 onWheel 是 passive 的，preventDefault 拦不住页面滚动 */
  useEffect(() => {
    const el = canvasRef.current
    if (!el) return
    const onWheel = (ev: WheelEvent) => {
      ev.preventDefault()
      cancelAnimationFrame(camAnimRef.current)
      const zoom = Math.max(0.7, Math.min(1.9, camRef.current.zoom * Math.exp(-ev.deltaY * 0.0012)))
      camRef.current = { ...camRef.current, zoom }
      scheduleRedraw()
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* 相机动画在卸载时停掉 */
  useEffect(() => () => cancelAnimationFrame(camAnimRef.current), [])

  if (city.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <div className="text-[24px] mb-2 opacity-35">🏙</div>
        <p className="text-[12px] t-mute">还没有进行中的项目</p>
        <p className="text-[11px] t-mute mt-1 opacity-70">建一个项目，这里会显示它的「楼」</p>
      </div>
    )
  }

  return (
    <div>
      <div ref={wrapRef} className="relative" style={{ height }}>
        <canvas
          ref={canvasRef}
          style={{
            width: '100%',
            height,
            display: 'block',
            touchAction: 'none',
            cursor: dragging ? 'grabbing' : hovered ? 'pointer' : 'grab'
          }}
          onMouseMove={onMove}
          onMouseLeave={onLeave}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onClick={onClick}
          onDoubleClick={onDoubleClick}
        />

        {hovered && (
          <div
            className="absolute panel shadow-lift rounded-[10px] px-2.5 py-2 pointer-events-none z-10"
            style={{
              left: Math.min(Math.max(hovered.screenX - 80, 0), Math.max(0, size.w - 172)),
              top: Math.max(hovered.screenY - 128, 0),
              minWidth: 162
            }}
          >
            <div className="flex items-center gap-1.5 mb-1">
              <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: hovered.project.color }} />
              <span className="text-[11px] font-semibold truncate" style={{ color: 'var(--text)' }}>
                {hovered.project.name}
              </span>
            </div>

            <div className="flex items-baseline gap-1.5 mb-1">
              <span className="text-[15px] font-bold t-num" style={{ color: hovered.project.color }}>
                {Math.round(hovered.progress * 100)}
              </span>
              <span className="text-[10px] t-mute">% 完成 · {hovered.done}/{hovered.total} 任务</span>
            </div>

            <div className="h-1 rounded-full overflow-hidden mb-1.5" style={{ background: 'var(--line)' }}>
              <div
                className="h-full rounded-full"
                style={{
                  width: `${Math.max(2, hovered.progress * 100)}%`,
                  background: hovered.project.color,
                  transition: 'width .5s var(--ease-out)'
                }}
              />
            </div>

            {/* 一眼可读的结论：比光看数字有用 */}
            <div className="text-[10px] t-sub leading-snug">
              {cityDiagnosis(hovered)}
            </div>

            {hovered.stalledDays >= 14 && (
              <div className="text-[10px] mt-1" style={{ color: 'var(--warning)' }}>
                已停滞 {hovered.stalledDays} 天
              </div>
            )}
            {hovered.dueInDays < 0 && hovered.total > 0 && (
              <div className="text-[10px] mt-0.5" style={{ color: 'var(--danger)' }}>
                已逾期 {-hovered.dueInDays} 天
              </div>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center gap-3.5 mt-2 text-[10.5px] t-mute flex-wrap">
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-[2px]" style={{ background: 'var(--accent)' }} />
          楼层 = 任务，层内凹陷 = 未完成
        </span>
        <span className="flex items-center gap-1.5">
          <span
            className="w-2.5 h-2.5 rounded-full"
            style={{ border: '1.5px solid var(--warning)', width: 8, height: 8 }}
          />
          空心圈 = 停滞两周以上
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full" style={{ background: 'var(--success)' }} />
          实心勾 = 已封顶可归档
        </span>
        <span className="ml-auto">悬停看诊断 · 点击打开项目 · 拖拽旋转 · 滚轮缩放 · 双击空白复位</span>
      </div>
    </div>
  )
}

/** 给一栋楼下结论 —— 这些话是「图 + 数字」之外真正的价值 */
function cityDiagnosis(b: Building): string {
  if (b.total === 0) return '还没有任务，开一栋楼'
  if (b.progress >= 0.995) return '全部完成，可以归档了'
  const openRatio = b.total > 4 && b.done / b.total < 0.25
  if (openRatio) return '任务在加但一个都没完成，注意别只开坑不填'
  if (b.progress > 0.8) return `快收尾，还剩 ${b.total - b.done} 项`
  if (b.progress < 0.15 && b.total > 6) return '刚铺开，建议先收敛范围'
  return `稳步推进中，还有 ${b.total - b.done} 项待办`
}
