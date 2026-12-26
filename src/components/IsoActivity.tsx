import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { AppState, Project } from '../types'
import { hexToRgb, rgba, shade, rgbToOklch, parseColor } from '../lib/color'

/**
 * 等距 3D 推进全景（Isometric Activity Field）
 *
 * 用 Canvas 2D 做等距投影（数学上的 3D → 2D）：
 *   screenX = (x − z) · cos30°
 *   screenY = (x + z) · sin30° · FLAT − y
 *
 * 为什么不上 three.js：只画几十个立方体，600KB 依赖不划算；
 * Canvas 2D 完全可控，每一面的明暗都能精确调，视觉更"设计过"。
 *
 * ── 渲染可靠性（踩过的坑，勿回退）────────────────────────
 * 1. 窗口隐藏时 requestAnimationFrame 不会触发（Electron 常见的"先隐藏后 show"、
 *    以及截图场景）。只靠动画帧出画面 → 画布全空。
 *    所以：先同步落一帧"最终态"，rAF 只负责动画，另有定时器二次兜底。
 * 2. 用 useLayoutEffect 而不是 useEffect：绘制发生在浏览器绘制之前，
 *    "先落最终态 → rAF 从 0 起播"才不会闪一下完整柱子。
 * 3. 给 canvas.width 赋值会清空画布，赋完必须重绘。
 * 4. ResizeObserver 回调里 setSize 若每次新建对象会无限重渲染，必须做值比较。
 * 5. 主题判断读 --bg 是错的（项目里没这个变量），要读 html 上的 .dark 类。
 *
 * ── 几何要点 ──────────────────────────────────────────
 * 等距网格的外接尺寸：宽 = (cols+rows)·cell·cos30，
 *                    高 = (cols+rows)·cell·sin30·FLAT + 最大柱高。
 * 面板又宽又矮时，菱形注定填不满宽度 —— 所以必须居中，
 * 并引入 FLAT（纵向压扁系数）把菱形拉宽、给柱子腾出高度。
 *
 * ── 视觉工艺（GitHub 调研后落地，勿随意删）──────────────
 * 1. 定向软阴影：光来自右上，影子投向左后方，shadowBlur 做半影（立体感最大来源）
 * 2. 侧面垂直渐变 + 底部 AO：createLinearGradient 从顶到底变暗
 * 3. 顶面径向高光 + 左上棱白线：质感"润"
 * 4. 大气透视：远处按 depth 淡（0.82+0.18·depth）
 * 5. 超采样 1.75×：小柱子边缘不毛刺
 * 6. 双通道编码：高度 + 颜色亮度都映射完成量（借鉴 gh-skyline）
 * 7. 泛光纪律：辉光只给高热度柱，且封顶 —— 靠发光才能看见说明几何本身有问题
 */

/* ============================================================
   颜色工具 —— 已提取到 src/lib/color.ts（三个 3D 视图共用）
   OKLCH 感知均匀混合的实现与铁律见该文件顶部注释。
   ============================================================ */

/** 缓出回弹：末尾轻微过冲再回落，柱子"啵"地弹起更有灵气 */
function easeOutBack(x: number, c1 = 1.1): number {
  const v = Math.max(0, Math.min(1, x))
  const c3 = c1 + 1
  return 1 + c3 * Math.pow(v - 1, 3) + c1 * Math.pow(v - 1, 2)
}

/**
 * 热度色阶：把「完成量」也编码进颜色亮度。
 *
 * 借鉴 gh-skyline / contribution-graph-3d 的双通道做法 —— 只用高度编码数值太浪费，
 * 高度之外再叠一条色彩通道，扫一眼就能分出高低 productive 的日子。
 *
 * 提亮幅度刻意封顶（最多 +0.48）：ACESFilmic 的思想是"压制极亮高光、保留饱和度"，
 * 无脑加白会让颜色糊成一片、丢掉项目之间的区分度。
 */
function heat(rgb: [number, number, number], t: number): number {
  return -0.12 + 0.6 * Math.max(0, Math.min(1, t))
}

/* ============================================================
   数据
   ============================================================ */

export interface Cell {
  gx: number // 日期索引（X 轴，向右下延伸）
  gz: number // 项目索引（Z 轴 / 深度，向左下延伸）
  count: number
  color: string
  projectName: string
  date: string
  items: string[]
}

export interface Activity {
  cells: Cell[]
  projects: Project[]
  dates: string[]
  maxCount: number
  byProject: { project: Project; total: number; today: number; activeDays: number }[]
  totalInWindow: number
}

/** 统计窗口期内"哪个项目完成了什么"，供 3D 全景与项目脉搏榜共用 */
export function buildActivity(state: AppState, days: number): Activity {
  const activeProjects = state.projects
    .filter((p) => !p.archived)
    .sort((a, b) => {
      const rank = (p: Project) => (p.status === 'active' ? 0 : p.status === 'blocked' ? 1 : 2)
      const r = rank(a) - rank(b)
      return r !== 0 ? r : b.updatedAt.localeCompare(a.updatedAt)
    })
    .slice(0, 6) // 最多 6 个，再多会挤成一团

  const dateList: string[] = []
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    dateList.push(key)
  }
  const todayKey = dateList[dateList.length - 1]

  const map = new Map<string, { count: number; items: string[] }>()
  for (const t of state.tasks) {
    if (t.status !== 'done' || !t.completedAt) continue
    const dayKey = t.completedAt.slice(0, 10)
    if (dayKey < dateList[0]) continue
    const proj = state.projects.find((p) => p.id === t.projectId)
    if (!proj || proj.archived) continue
    const k = `${dayKey}|${t.projectId}`
    const cur = map.get(k) || { count: 0, items: [] }
    cur.count++
    if (cur.items.length < 4) cur.items.push(t.title)
    map.set(k, cur)
  }

  const cellList: Cell[] = []
  let max = 1
  dateList.forEach((date, gx) => {
    activeProjects.forEach((p, gz) => {
      const d = map.get(`${date}|${p.id}`)
      const count = d ? d.count : 0
      if (count > max) max = count
      cellList.push({
        gx,
        gz,
        count,
        color: p.color,
        projectName: p.name,
        date,
        items: d ? d.items : []
      })
    })
  })

  const byProject = activeProjects.map((p) => {
    let total = 0
    let activeDays = 0
    for (const date of dateList) {
      const c = map.get(`${date}|${p.id}`)?.count || 0
      if (c > 0) {
        total += c
        activeDays++
      }
    }
    return { project: p, total, today: map.get(`${todayKey}|${p.id}`)?.count || 0, activeDays }
  })

  return {
    cells: cellList,
    projects: activeProjects,
    dates: dateList,
    maxCount: max,
    byProject,
    totalInWindow: byProject.reduce((s, x) => s + x.total, 0)
  }
}

/* ============================================================
   3D 全景
   ============================================================ */

export function IsoActivity({
  state,
  days = 14,
  height = 300,
  onSelect
}: {
  state: AppState
  days?: number
  height?: number
  /** 点击柱子下钻：把该柱当天有推进的项目交给宿主打开 */
  onSelect?: (projectId: string) => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)

  const animRef = useRef<number>(0)
  const tweenRef = useRef<number>(0)
  const watchRef = useRef<number>(0)
  const progressRef = useRef(1) // 当前生长进度
  const settledRef = useRef(true) // 是否已收敛到最终态（rAF 停摆时靠它守住满柱帧）
  const liftRef = useRef(0) // 悬停抬升 0→1
  const hoverCellRef = useRef<Cell | null>(null)
  const hitRef = useRef<{ cell: Cell; sx: number; sy: number }[]>([])
  const prevCellsRef = useRef<Cell[] | null>(null)
  const redrawRef = useRef<(() => void) | null>(null)

  /* --- 相机：绕场景中心的方位旋转 + 缩放（渲染层的唯一真源） --- */
  const camRef = useRef({ angle: 0, zoom: 1 })
  const camAnimRef = useRef<number>(0) // 吸附 / 复位动画的 rAF id
  const dragRef = useRef<{ active: boolean; startX: number; startAngle: number; moved: boolean } | null>(null)
  const suppressClickRef = useRef(false) // 拖拽收尾的那一次 click 不算点击
  const redrawScheduledRef = useRef(false)

  const [hovered, setHovered] = useState<(Cell & { screenX: number; screenY: number }) | null>(null)
  const [dragging, setDragging] = useState(false)
  const [size, setSize] = useState({ w: 640, h: height })

  const theme = state.settings.theme
  const { cells, projects, dates, maxCount } = useMemo(() => buildActivity(state, days), [state.tasks, state.projects, days])

  /* ---------------- 尺寸自适应 ---------------- */
  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const apply = () => {
      const w = el.clientWidth || 640
      // 值相同就复用旧对象，否则每次 ResizeObserver 回调都会触发一轮重渲染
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
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const rows = projects.length
    const cols = dates.length
    if (rows === 0 || cols === 0) return

    const dpr = window.devicePixelRatio || 1
    const SS = 1.75 // 超采样：小柱子的边缘更干净，不糊
    const scale = (dpr || 1) * SS
    canvas.width = Math.max(1, Math.round(size.w * scale))
    canvas.height = Math.max(1, Math.round(size.h * scale))
    ctx.setTransform(scale, 0, 0, scale, 0, 0)

    const css = getComputedStyle(document.documentElement)
    // token 现为 OKLCH 字符串，Canvas 需要 rgb 分量 —— 走 color.ts 的解析器
    const textColor = parseColor(css.getPropertyValue('--text-3').trim() || '#8b95a7', [139, 149, 167])
    const textStrong = parseColor(css.getPropertyValue('--text-2').trim() || '#a3adc0', [163, 173, 192])
    const accent = parseColor(css.getPropertyValue('--accent-fg').trim() || '#a5b4fc', [165, 180, 252])
    const textColorCss = rgba(textColor, 1)
    const textStrongCss = rgba(textStrong, 1)
    const accentCss = rgba(accent, 1)
    const isDark = document.documentElement.classList.contains('dark')

    const C = {
      grid: isDark ? `rgba(255,255,255,0.19)` : `rgba(15,23,42,0.22)`,
      groundTop: isDark ? `rgba(255,255,255,0.05)` : `rgba(15,23,42,0.04)`,
      groundBot: isDark ? `rgba(255,255,255,0.014)` : `rgba(15,23,42,0.011)`,
      tileEmpty: isDark ? 0.26 : 0.17,
      tileEdgeEmpty: isDark ? 0.38 : 0.28,
      tileFilled: isDark ? 0.62 : 0.48
    }

    /* --- 网格尺寸与投影 ---
       相机方位角 α 下的正交投影（绕网格几何中心旋转）：
         rx = dx·cosα − dz·sinα      rz = dx·sinα + dz·cosα
         sx = (rx − rz)·cell·COS      sy = (rx + rz)·cell·SIN·FLAT − y
       相对中心投影的好处：任意角度的包围盒都对称，旋转过程中场景不漂移。
       布局量每帧由 layout() 重算（旋转动画中包围盒尺寸持续变化）。
       —— 不用 CSS transform 转 canvas：文字、命中区、阴影会跟着斜切变形，
          旋转留在投影矩阵里，tooltip 坐标才对得上。 */
    const padX = 66
    const padTop = 20
    const padBottom = 34
    const availW = Math.max(60, size.w - padX * 2)
    const availH = Math.max(60, size.h - padTop - padBottom)

    const COS = Math.cos(Math.PI / 6)
    const SIN = Math.sin(Math.PI / 6)
    const FLAT = 0.55 // 纵向压扁：菱形更宽、柱子更高，画面更"宽银幕"
    const BAR_RATIO = 4.2 // 最高柱 = 多少个 cell（越大越"高耸"，立体感越强）
    const cx = (cols - 1) / 2
    const cz = (rows - 1) / 2

    // 每帧布局结果（render 开头调用 layout() 重算）
    let cell = 5
    let maxBarH = 5
    let originX = 0
    let originY = 0
    let hw = 0
    let hh = 0
    let cosT = 1
    let sinT = 0

    // 柱高非线性映射：完成 1 件也要是个像样的棱柱（地板 cell*0.9），
    // 完成最多的顶到 maxBarH，中间用 pow(0.6) 保留高低层次
    const heightOf = (count: number) =>
      count > 0 ? Math.max(cell * 0.9, Math.pow(count / maxCount, 0.6) * maxBarH) : 0

    /** 布局：把旋转后的场景装进可用区域并保持居中（每帧一次，成本可忽略） */
    const layout = (angle: number, zoom: number) => {
      const cs = Math.cos(angle)
      const sn = Math.sin(angle)
      let minA = Infinity
      let maxA = -Infinity
      let minB = Infinity
      let maxB = -Infinity
      const corners: [number, number][] = [
        [-0.5, -0.5],
        [cols - 0.5, -0.5],
        [cols - 0.5, rows - 0.5],
        [-0.5, rows - 0.5]
      ]
      for (const [gx, gz] of corners) {
        const dx = gx - cx
        const dz = gz - cz
        const rx = dx * cs - dz * sn
        const rz = dx * sn + dz * cs
        const a = rx - rz
        const b = rx + rz
        if (a < minA) minA = a
        if (a > maxA) maxA = a
        if (b < minB) minB = b
        if (b > maxB) maxB = b
      }
      // 中间角度的包围盒会鼓出来（45° 时对角最宽）→ cell 自适应收缩，
      // 相当于"转身时镜头自动拉远"，任何角度都不顶出画布。
      // 90° 倍数时包围盒恒定 → cell 与静态布局逐像素一致。
      const spanW = (maxA - minA) * COS
      const spanH = (maxB - minB) * SIN * FLAT
      cell = Math.max(5, Math.min(availW / spanW, availH / (spanH + BAR_RATIO))) * zoom
      maxBarH = cell * BAR_RATIO
      originX = padX + (availW - spanW * cell) / 2 - minA * cell * COS
      // 垂直方向：居中项让 zoom 绕场景中心缩放（zoom=1 且吃满高度时居中项为 0，与静态布局一致）
      originY =
        padTop + maxBarH + 12 + (availH - cell * (spanH + BAR_RATIO)) / 2 - minB * cell * SIN * FLAT
      hw = cell * COS
      hh = cell * SIN * FLAT
      cosT = cs
      sinT = sn
    }

    const project = (gx: number, gz: number, y: number) => {
      const dx = gx - cx
      const dz = gz - cz
      const rx = dx * cosT - dz * sinT
      const rz = dx * sinT + dz * cosT
      return {
        sx: originX + (rx - rz) * cell * COS,
        sy: originY + (rx + rz) * cell * SIN * FLAT - y
      }
    }

    /** 菱形路径；k 为缩放系数，用来画顶面内圈倒角 */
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

    /* --- 地面 --- */
    const drawGround = () => {
      const c00 = project(-0.5, -0.5, 0)
      const c10 = project(cols - 0.5, -0.5, 0)
      const c11 = project(cols - 0.5, rows - 0.5, 0)
      const c01 = project(-0.5, rows - 0.5, 0)
      const g = ctx.createLinearGradient(0, c00.sy - hh, 0, c11.sy + hh)
      g.addColorStop(0, C.groundTop)
      g.addColorStop(1, C.groundBot)
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.moveTo(c00.sx, c00.sy - hh)
      ctx.lineTo(c10.sx, c10.sy - hh)
      ctx.lineTo(c11.sx, c11.sy + hh)
      ctx.lineTo(c01.sx, c01.sy + hh)
      ctx.closePath()
      ctx.fill()

      ctx.strokeStyle = C.grid
      ctx.lineWidth = 0.7
      for (let gx = 0; gx < cols; gx++) {
        for (let gz = 0; gz < rows; gz++) {
          const p = project(gx, gz, 0)
          diamond(p.sx, p.sy)
          ctx.stroke()
        }
      }
    }

    /* --- 单柱 --- */
    const drawColumn = (c: Cell, grow: number, isHover: boolean, alpha: number, hi: number) => {
      const { gx, gz, count, color } = c
      const base = project(gx, gz, 0)
      const rgb = hexToRgb(color)
      const isToday = gx === cols - 1
      const lift = isHover ? liftRef.current * Math.min(7, cell * 0.45) : 0
      const full = heightOf(count)
      const barH = full * grow
      const topY = base.sy - lift
      // 双通道编码：颜色亮度也跟随完成量（0=刚有动静，1=高产日）
      const hv = shade(rgb, heat(rgb, hi))

      /* 1) 定向落地阴影：光来自右上方，影子投向左后方，柱越高越长越浓。
            用 shadowBlur 做出柔和半影，比原来的"脚下小黑斑"立体得多。 */
      if (barH > 0.5) {
        const sc = Math.min(1, barH / Math.max(1, maxBarH))
        ctx.save()
        ctx.fillStyle = '#000'
        ctx.shadowColor = isDark ? 'rgba(0,0,0,0.55)' : 'rgba(0,0,0,0.38)'
        ctx.shadowBlur = isDark ? 18 : 11
        ctx.shadowOffsetX = -barH * 0.05
        ctx.shadowOffsetY = barH * 0.04
        ctx.globalAlpha = alpha * (isDark ? 0.5 : 0.3) * (0.4 + 0.6 * sc)
        const sox = -barH * 0.42
        const soy = barH * 0.2
        diamond(base.sx + sox, base.sy + hh * 0.26 + soy, 0.92)
        ctx.fill()
        ctx.restore()
      }

      /* 2) 常驻地砖：这天没推进也看得见网格归属；有推进时亮度跟随完成量 */
      ctx.globalAlpha = alpha * (count > 0 ? C.tileFilled * (0.72 + 0.28 * hi) : C.tileEmpty)
      ctx.fillStyle = count > 0 ? hv : rgba(rgb, 1)
      diamond(base.sx, base.sy)
      ctx.fill()
      ctx.globalAlpha = alpha * (isToday ? 0.85 : count > 0 ? 0.5 : C.tileEdgeEmpty)
      ctx.strokeStyle = isToday ? accentCss : rgba(rgb, 1)
      ctx.lineWidth = isToday ? 1 : 0.7
      diamond(base.sx, base.sy)
      ctx.stroke()
      ctx.globalAlpha = 1

      if (barH < 0.5) return

      /* 3) 地面倒影：真正镜像柱体轮廓（跟着实际柱高走，不是固定长度的梯形），
            再用竖向渐变做渐隐 —— 廉价假反射最怕"倒影长度和柱子对不上"，
            一眼就假。镜像 + 渐隐才有"落在地面上"的真实感。 */
      if (!isDark && count > 0) {
        const refH = barH * 0.62 // 反射只保留 62%，符合物理（反射更暗更短）
        const fade = ctx.createLinearGradient(0, base.sy, 0, base.sy + refH)
        fade.addColorStop(0, rgba(rgb, 0.3 * alpha))
        fade.addColorStop(0.45, rgba(rgb, 0.11 * alpha))
        fade.addColorStop(1, rgba(rgb, 0))
        ctx.fillStyle = fade
        // 镜像左侧面
        ctx.beginPath()
        ctx.moveTo(base.sx - hw, base.sy)
        ctx.lineTo(base.sx, base.sy + hh)
        ctx.lineTo(base.sx, base.sy + hh + refH)
        ctx.lineTo(base.sx - hw, base.sy + refH)
        ctx.closePath()
        ctx.fill()
        // 镜像右侧面
        ctx.beginPath()
        ctx.moveTo(base.sx + hw, base.sy)
        ctx.lineTo(base.sx, base.sy + hh)
        ctx.lineTo(base.sx, base.sy + hh + refH)
        ctx.lineTo(base.sx + hw, base.sy + refH)
        ctx.closePath()
        ctx.fill()
      }

      ctx.globalAlpha = alpha

      /* 4) 左面（最暗）：从顶到底渐变，底部更暗 = 环境光遮蔽（AO），体积感来源 */
      const gradL = ctx.createLinearGradient(0, topY - barH, 0, topY + hh)
      gradL.addColorStop(0, shade(rgb, heat(rgb, hi) - 0.2))
      gradL.addColorStop(1, shade(rgb, heat(rgb, hi) - 0.46))
      ctx.fillStyle = gradL
      ctx.beginPath()
      ctx.moveTo(base.sx - hw, topY)
      ctx.lineTo(base.sx, topY + hh)
      ctx.lineTo(base.sx, topY + hh - barH)
      ctx.lineTo(base.sx - hw, topY - barH)
      ctx.closePath()
      ctx.fill()

      /* 5) 右面（中间调）：同样底部偏暗 */
      const gradR = ctx.createLinearGradient(0, topY - barH, 0, topY + hh)
      gradR.addColorStop(0, shade(rgb, heat(rgb, hi) + 0.02))
      gradR.addColorStop(1, shade(rgb, heat(rgb, hi) - 0.2))
      ctx.fillStyle = gradR
      ctx.beginPath()
      ctx.moveTo(base.sx + hw, topY)
      ctx.lineTo(base.sx, topY + hh)
      ctx.lineTo(base.sx, topY + hh - barH)
      ctx.lineTo(base.sx + hw, topY - barH)
      ctx.closePath()
      ctx.fill()

      /* 6) 顶面（最亮）：径向渐变做出光泽高光。
            泛光纪律：只给高热度柱一点外发光，且封顶 —— 柱子不能只靠发光才看得见。 */
      if (isDark && (count > 0 || isHover) && hi > 0.45) {
        ctx.shadowColor = rgba(rgb, Math.min(0.6, (hi - 0.45) * 0.9) + (isHover ? 0.2 : 0))
        ctx.shadowBlur = isHover ? 20 : 6 + hi * 12
      }
      const gradT = ctx.createRadialGradient(base.sx, topY - barH, hh * 0.1, base.sx, topY - barH, hw * 1.35)
      gradT.addColorStop(0, shade(rgb, heat(rgb, hi) + (isHover ? 0.2 : 0.1)))
      gradT.addColorStop(1, shade(rgb, heat(rgb, hi) + (isHover ? 0.08 : -0.04)))
      ctx.fillStyle = gradT
      diamond(base.sx, topY - barH)
      ctx.fill()
      ctx.shadowBlur = 0
      ctx.shadowColor = 'transparent'

      // 顶面内圈倒角高光
      if (cell > 9) {
        ctx.globalAlpha = alpha * 0.18
        ctx.fillStyle = '#fff'
        diamond(base.sx, topY - barH, 0.5)
        ctx.fill()
        ctx.globalAlpha = alpha
      }

      /* 顶面棱边：立体感的关键一笔 */
      ctx.strokeStyle = shade(rgb, isHover ? 0.85 : 0.62)
      ctx.lineWidth = isHover ? 1.3 : 0.9
      diamond(base.sx, topY - barH)
      ctx.stroke()

      /* 顶面左上棱高光：模拟高光反射，质感更"润" */
      ctx.strokeStyle = rgba([255, 255, 255], isHover ? 0.55 : 0.3)
      ctx.lineWidth = 0.9
      ctx.beginPath()
      ctx.moveTo(base.sx - hw, topY - barH)
      ctx.lineTo(base.sx, topY - barH - hh)
      ctx.stroke()
      ctx.strokeStyle = rgba([255, 255, 255], isHover ? 0.3 : 0.16)
      ctx.beginPath()
      ctx.moveTo(base.sx, topY - barH - hh)
      ctx.lineTo(base.sx + hw, topY - barH)
      ctx.stroke()

      /* 今天那列：强调色勾边 */
      if (isToday) {
        ctx.strokeStyle = accentCss
        ctx.lineWidth = 1.2
        ctx.beginPath()
        ctx.moveTo(base.sx, topY + hh - barH)
        ctx.lineTo(base.sx - hw, topY - barH)
        ctx.lineTo(base.sx - hw, topY)
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(base.sx, topY + hh - barH)
        ctx.lineTo(base.sx + hw, topY - barH)
        ctx.lineTo(base.sx + hw, topY)
        ctx.stroke()
      }

      /* hover：底部再勾一道，强化"被拎起来"的感觉 */
      if (isHover) {
        ctx.strokeStyle = shade(rgb, 0.66)
        ctx.lineWidth = 1
        ctx.globalAlpha = alpha * 0.9
        ctx.beginPath()
        ctx.moveTo(base.sx - hw, topY)
        ctx.lineTo(base.sx, topY + hh)
        ctx.lineTo(base.sx + hw, topY)
        ctx.stroke()
        ctx.globalAlpha = alpha
      }

      /* 7) 数量标注：格子够大才画 */
      if (count > 0 && cell > 13) {
        ctx.globalAlpha = alpha
        ctx.fillStyle = isHover ? "#fff" : textStrongCss
        ctx.font = `600 ${Math.min(11, Math.max(8, cell * 0.5))}px -apple-system, "Segoe UI", system-ui, sans-serif`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        const nx = base.sx
        const ny = topY - barH - hh * 0.6 - 6
        // 描边底色：数字叠在柱面 / 深色地面上也清晰
        ctx.lineJoin = 'round'
        ctx.lineWidth = 2.5
        ctx.strokeStyle = isDark ? 'rgba(9,11,16,0.72)' : 'rgba(255,255,255,0.8)'
        ctx.strokeText(String(count), nx, ny)
        ctx.fillText(String(count), nx, ny)
      }

      ctx.globalAlpha = 1
    }

    /**
     * 把逻辑空间方向 (Δa, Δb) 折算成屏幕单位向量。
     * 投影两轴的缩放系数不同（COS 对 SIN·FLAT），方向换算必须除真实长度。
     */
    const screenDir = (da: number, db: number) => {
      const vx = da * COS
      const vy = db * SIN * FLAT
      const len = Math.hypot(vx, vy) || 1
      return { x: vx / len, y: vy / len }
    }

    /* --- 坐标轴文字 --- */
    const drawLabels = () => {
      ctx.font = '10px -apple-system, "Segoe UI", system-ui, sans-serif'
      ctx.textBaseline = 'middle'
      const hi = hoverCellRef.current
      const hotGz = hi ? hi.gz : -1

      // 项目边外法向（对 dx 求偏导）：项目标签沿它排出网格外侧，任意角度都可靠。
      // 日期标签不用法向：网格外的横向空间=柱列柱身的投影带（列距 25px、柱宽 50px），
      // 外推多远都会骑上柱身——保持"锚点 + 固定 15px 下移"，落在旧版验证过的地面缝隙里。
      const outProj = screenDir(sinT - cosT, -(sinT + cosT))

      /** 描边底色（halo）：标签叠上柱子 / 地面时依然清晰可读（只描边，不外发光） */
      const halo = (text: string, x: number, y: number) => {
        ctx.lineJoin = 'round'
        ctx.lineWidth = 3
        ctx.strokeStyle = isDark ? 'rgba(9,11,16,0.82)' : 'rgba(255,255,255,0.88)'
        ctx.strokeText(text, x, y)
        ctx.fillText(text, x, y)
      }

      // X 轴：日期，沿"过去 → 今天"那条边
      ctx.textAlign = 'center'
      const step = Math.max(1, Math.ceil(cols / 6))
      for (let gx = 0; gx < cols; gx += step) {
        if (gx === cols - 1) continue
        const p = project(gx, -1, 0)
        ctx.fillStyle = textColorCss
        halo(dates[gx].slice(5).replace('-', '/'), p.sx, p.sy + 15)
      }
      const lastP = project(cols - 1, -1, 0)
      ctx.fillStyle = accentCss
      ctx.font = '600 10px -apple-system, "Segoe UI", system-ui, sans-serif'
      halo('今天', lastP.sx, lastP.sy + 15)
      ctx.font = '10px -apple-system, "Segoe UI", system-ui, sans-serif'

      // Z 轴：只保留行端色点，hover 时再展开项目名。
      // 7 个项目在压扁的等距投影里同时排字必然互相踩踏；
      // 名称已经在右侧「项目脉搏」里持续可见，画布上只留识别锚点更干净。
      const edgeRail: { gz: number; x: number; y: number }[] = []
      for (let gz = 0; gz < rows; gz++) {
        const p = project(-1.15, gz, 0)
        edgeRail.push({
          gz,
          x: p.sx + outProj.x * 9,
          y: p.sy + outProj.y * 9
        })
      }
      for (const edge of edgeRail) {
        const isHot = edge.gz === hotGz
        ctx.globalAlpha = hotGz < 0 ? 0.62 : isHot ? 1 : 0.24
        ctx.fillStyle = projects[edge.gz].color
        ctx.beginPath()
        ctx.arc(edge.x, edge.y, isHot ? 3.4 : 2.2, 0, Math.PI * 2)
        ctx.fill()
        ctx.globalAlpha = 1
      }
      if (hotGz >= 0) {
        const hotEdge = edgeRail.find((edge) => edge.gz === hotGz)
        const name = projects[hotGz].name
        const label = name.length > 11 ? name.slice(0, 10) + '…' : name
        if (hotEdge) {
          ctx.textAlign = outProj.x > 0.35 ? 'left' : outProj.x < -0.35 ? 'right' : 'center'
          ctx.fillStyle = projects[hotGz].color
          ctx.font = '600 10px -apple-system, "Segoe UI", system-ui, sans-serif'
          halo(label, hotEdge.x + outProj.x * 7, hotEdge.y + outProj.y * 7)
          ctx.font = '10px -apple-system, "Segoe UI", system-ui, sans-serif'
        }
      }
    }

    /* --- 一帧 --- */
    const hits: { cell: Cell; sx: number; sy: number }[] = []

    /** 投影后的屏幕深度（rx+rz）：越大离观察者越近，画家算法与雾效共用 */
    const depthOf = (c: Cell) => {
      const dx = c.gx - cx
      const dz = c.gz - cz
      return dx * (cosT + sinT) + dz * (cosT - sinT)
    }

    const render = (progress: number) => {
      const cam = camRef.current
      layout(cam.angle, cam.zoom) // 每帧重算投影：旋转 / 缩放 / 尺寸变化共用这条通路
      const eased = 1 - Math.pow(1 - Math.max(0, Math.min(1, progress)), 3)
      ctx.clearRect(0, 0, size.w, size.h)
      drawGround()

      // 画家算法：沿投影深度升序 = 由远及近，任意旋转角下遮挡都正确
      const sorted = [...cells].sort((a, b) => depthOf(a) - depthOf(b))
      hits.length = 0

      const hi = hoverCellRef.current
      // 每个项目一条"推进轨迹线"：把每天的柱顶连起来。
      // 在画家算法的同一次循环里画，才能被更近的柱子正确遮住。
      const prevTop = new Map<number, { sx: number; sy: number }>()
      // 联动高亮：hover 某根柱时，它所属项目那一整排柱子跟着亮，其余压暗
      const hotGz = hi ? hi.gz : -1
      // 生长错峰用归一化深度（旋转不变量）：0=最远, 1=最近
      const depthSpan = Math.max(1, cols + rows - 2)

      for (const c of sorted) {
        const depth = Math.max(0, Math.min(1, (depthOf(c) + depthSpan / 2) / depthSpan))
        const delay = depth * 0.4 // 错峰弹起：由远及近一波扫过
        const local = Math.max(0, Math.min(1, (eased - delay) / (1 - delay || 1)))
        const grow = easeOutBack(local) // 末尾轻微回弹，"啵"地立起
        const isHover = hi !== null && hi.gx === c.gx && hi.gz === c.gz
        const fog = 0.82 + 0.18 * depth // 大气透视：远处略淡，近处实
        // 同排联动：hover 时同项目柱子全亮，其他排压到 45%
        const rowOn = hotGz < 0 || c.gz === hotGz
        const dim = hotGz < 0 ? 1 : rowOn ? 1 : 0.45
        const hv = c.count > 0 ? c.count / maxCount : 0
        drawColumn(c, grow, isHover, fog * (0.5 + grow * 0.5) * dim, hv)

        // 命中区取顶面中心（用最终高度，动画途中也能 hover）
        const p = project(c.gx, c.gz, heightOf(c.count))
        hits.push({ cell: c, sx: p.sx, sy: p.sy })

        // 轨迹线：连到上一天的柱顶，随生长动画一起长出来
        const topNow = project(c.gx, c.gz, heightOf(c.count) * grow)
        const pv = prevTop.get(c.gz)
        if (pv) {
          const rgb = hexToRgb(c.color)
          // 线条亮度也走热度色阶，高产日的轨迹更亮
          ctx.globalAlpha = (fog * (0.5 + grow * 0.5) * dim) * (c.count > 0 ? 0.95 : 0.4)
          ctx.strokeStyle = shade(rgb, heat(rgb, hv) + (isHover ? 0.16 : 0))
          ctx.lineWidth = isHover ? 2 : 1.3 + hv * 0.5
          ctx.lineJoin = 'round'
          ctx.beginPath()
          ctx.moveTo(pv.sx, pv.sy)
          ctx.lineTo(topNow.sx, topNow.sy)
          ctx.stroke()
          ctx.globalAlpha = 1
        }
        prevTop.set(c.gz, { sx: topNow.sx, sy: topNow.sy })
      }

      hitRef.current = [...hits]

      /*
       * 电影感暗角（vignette）—— 借鉴后期处理的 VignettePass。
       * 四角压暗把视线收拢到中心舞台，等距网格的纵深因此更明显。
       * 画在几何之后、标签之前：文字保持清晰，只有画面吃暗角。
       */
      const vg = ctx.createRadialGradient(
        size.w / 2,
        size.h * 0.52,
        Math.min(size.w, size.h) * 0.34,
        size.w / 2,
        size.h * 0.52,
        Math.max(size.w, size.h) * 0.72
      )
      vg.addColorStop(0, 'rgba(0,0,0,0)')
      vg.addColorStop(1, isDark ? 'rgba(0,0,0,0.42)' : 'rgba(15,23,42,0.13)')
      ctx.fillStyle = vg
      ctx.fillRect(0, 0, size.w, size.h)

      drawLabels()
    }

    // 悬停抬升动画逐帧走这条通道。
    // progress=0 且尚未收敛（窗口隐藏、rAF 被节流、截图）时，什么都别画 ——
    // 让画布保持 useLayoutEffect 里那一帧"最终态"，绝不能回退成空场。
    redrawRef.current = () => {
      if (settledRef.current || progressRef.current > 0) render(progressRef.current)
    }

    const clamp01 = (v: number) => Math.max(0, Math.min(1, isFinite(v) ? v : 1))

    cancelAnimationFrame(animRef.current)

    // 只有数据真的换了才重播生长动画；尺寸/主题变化只重画
    const fresh = prevCellsRef.current !== cells
    prevCellsRef.current = cells

    /*
     * prefers-reduced-motion: 用户要的是「别动」，不是「别画」。
     * 之前这里没有分支，而 index.css 把所有动画时长压到 0.01ms ——
     * Canvas 绘制靠 rAF 推进，结果开了减弱动效的用户的 3D 区域**全白**。
     * 正确做法：直接落最终帧，把进度钉在 1，不排动画。
     */
    const reduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (reduced) {
      progressRef.current = 1
      settledRef.current = true
      render(1)
      return
    }

    // 看门狗：判据是"进度不再变化"，不是"时间到了" —— 后者会把正常动画误杀。
    // rAF 停摆（后台窗口 / 截图 / 掉帧卡死）时，160ms 内就能把画面收敛到最终态。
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
      // ★ 先同步落一帧最终态：窗口隐藏、截图、rAF 被节流时都不会留白
      render(1)

      const DURATION = 860
      let start = 0 // 用"第一帧的时间戳"当起点，别用 performance.now()
      const frame = (now: number) => {
        // rAF 的时间戳可能早于调度时的 performance.now()，不这样取会得到负进度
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
      // 尺寸/主题变化：按当前进度重画。
      // 若动画从未推进（progress=0）且未收敛，就保持初始满柱帧，别擦成空场；
      // 同时重新武装看门狗，让它把进度收敛到最终态。
      const p = clamp01(progressRef.current)
      if (settledRef.current || p > 0) render(p)
      if (p < 1) armWatchdog()
    }

    return () => {
      cancelAnimationFrame(animRef.current)
      clearTimeout(watchRef.current)
    }
  }, [cells, projects, dates, maxCount, size, theme])

  useEffect(
    () => () => {
      cancelAnimationFrame(tweenRef.current)
      cancelAnimationFrame(camAnimRef.current)
    },
    []
  )

  /* ---------------- 悬停抬升 ---------------- */
  const runLiftTween = (target: number) => {
    cancelAnimationFrame(tweenRef.current)
    const from = liftRef.current
    if (Math.abs(from - target) < 0.01) return
    const start = performance.now()
    const D = 200
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / D)
      liftRef.current = from + (target - from) * (1 - Math.pow(1 - t, 3))
      if (redrawRef.current) redrawRef.current()
      if (t < 1) tweenRef.current = requestAnimationFrame(step)
      else liftRef.current = target
    }
    tweenRef.current = requestAnimationFrame(step)
  }

  useEffect(() => {
    if (redrawRef.current) redrawRef.current()
    runLiftTween(hovered ? 1 : 0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hovered])

  /* ---------------- 相机手势 ----------------
     零依赖，用 Pointer Events 直接实现：
     - 水平拖拽 = 方位角跟手旋转，松手吸附到最近的 90°（等距视图只在 90° 倍数下保持标准菱形）
     - 滚轮 = 0.7×–1.9× 缩放（绕网格中心缩放，没有平移维度）
     - 双击空白处 = 复位：转到最近的等价 0°、缩放归 1，不会绕远路多转将近一圈
     双击只认"没点中柱子"：柱子上的单击语义是下钻，两个手势互不抢戏。 */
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

  /* ---------------- 鼠标交互 ---------------- */
  const onMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (dragRef.current?.moved) return // 旋转拖拽中不悬停：tooltip 跟着甩太晕
    const rect = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top

    let best: { cell: Cell; sx: number; sy: number; d: number } | null = null
    for (const h of hitRef.current) {
      const d = Math.hypot(h.sx - x, h.sy - y)
      if (d < 30 && (!best || d < best.d)) best = { ...h, d }
    }
    if (best) {
      const same = hovered && hovered.gx === best.cell.gx && hovered.gz === best.cell.gz
      hoverCellRef.current = best.cell
      if (!same) setHovered({ ...best.cell, screenX: best.sx, screenY: best.sy })
    } else if (hovered) {
      hoverCellRef.current = null
      setHovered(null)
    }
  }

  const onLeave = () => {
    hoverCellRef.current = null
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
      hoverCellRef.current = null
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

  /* --- 单击下钻 / 双击复位 --- */
  const onClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false
      return
    }
    if (!onSelect) return
    const rect = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    let best: { cell: Cell; d: number } | null = null
    for (const h of hitRef.current) {
      const d = Math.hypot(h.sx - x, h.sy - y)
      if (d < 30 && (!best || d < best.d)) best = { cell: h.cell, d }
    }
    if (best && best.cell.count > 0) onSelect(projects[best.cell.gz]?.id ?? '')
  }

  const onDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    const overBar = hitRef.current.some((h) => h.cell.count > 0 && Math.hypot(h.sx - x, h.sy - y) < 30)
    if (overBar) return // 柱子上双击 = 下钻意图，不复位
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

  if (projects.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-center">
        <div className="text-[22px] mb-1.5 opacity-40">📊</div>
        <p className="text-[12px] t-mute">还没有项目</p>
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
            cursor: dragging ? 'grabbing' : hovered && hovered.count > 0 ? 'pointer' : 'grab'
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
            className="absolute panel shadow-lift rounded-[10px] px-2.5 py-2 pointer-events-none z-10 min-w-[140px]"
            style={{
              left: Math.min(Math.max(hovered.screenX - 70, 0), Math.max(0, size.w - 152)),
              top: Math.max(hovered.screenY - 86, 0)
            }}
          >
            <div className="flex items-center gap-1.5 mb-1">
              <span className="w-1.5 h-1.5 rounded-full" style={{ background: hovered.color }} />
              <span className="text-[11px] font-semibold truncate" style={{ color: 'var(--text)' }}>
                {hovered.projectName}
              </span>
            </div>
            <div className="text-[10px] t-mute mb-1">
              {hovered.date === dates[dates.length - 1] ? '今天' : hovered.date}
            </div>
            {hovered.count > 0 ? (
              <>
                <div className="text-[11px] font-bold mb-1" style={{ color: hovered.color }}>
                  完成 {hovered.count} 项
                </div>
                {hovered.items.slice(0, 3).map((it, i) => (
                  <div key={i} className="text-[10px] t-mute truncate">
                    · {it}
                  </div>
                ))}
                {onSelect && (
                  <div className="text-[9.5px] mt-1" style={{ color: 'var(--accent-fg)' }}>
                    点击打开项目
                  </div>
                )}
              </>
            ) : (
              <div className="text-[10.5px] t-mute opacity-70">这天没有推进</div>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center gap-3 mt-2 text-[10.5px] t-mute flex-wrap">
        <span className="flex items-center gap-1.5">
          <span
            className="w-2.5 h-2.5 rounded-[2px]"
            style={{ background: 'linear-gradient(135deg, var(--accent), var(--accent) 55%, transparent)' }}
          />
          越高越亮 = 当天完成越多
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full" style={{ background: 'var(--accent)' }} />
          连线 = 该项目的推进轨迹
        </span>
        <span className="ml-auto">悬停看明细 · 点击柱子打开项目 · 拖拽旋转 · 滚轮缩放 · 双击空白复位</span>
      </div>
    </div>
  )
}

/* ============================================================
   项目脉搏榜（3D 全景的侧栏：一眼看出哪个项目在动、哪个躺平了）
   ============================================================ */

export function ProjectPulse({ state, days = 14 }: { state: AppState; days?: number }) {
  const { byProject, dates } = useMemo(() => buildActivity(state, days), [state.tasks, state.projects, days])
  const max = Math.max(1, ...byProject.map((b) => b.total))

  if (byProject.length === 0) return null

  return (
    <div className="flex flex-col gap-2.5">
      <div className="text-[10.5px] t-mute">
        近 {days} 天 · 共完成 <span className="t-num font-semibold">{byProject.reduce((s, b) => s + b.total, 0)}</span> 项
      </div>
      {byProject.map((b) => (
        <div key={b.project.id}>
          <div className="flex items-center gap-1.5 mb-1">
            <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: b.project.color }} />
            <span className="text-[11px] truncate flex-1" style={{ color: 'var(--text-2)' }}>
              {b.project.name}
            </span>
            {b.today > 0 && (
              <span
                className="text-[9.5px] px-1 rounded-[4px] font-semibold"
                style={{ background: 'var(--accent-soft)', color: 'var(--accent-fg)' }}
              >
                今日 +{b.today}
              </span>
            )}
            <span className="t-num text-[11px] font-semibold w-4 text-right">{b.total}</span>
          </div>
          <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--line)' }}>
            <div
              className="h-full rounded-full transition-[width] duration-500"
              style={{
                width: `${Math.max(b.total > 0 ? 8 : 0, (b.total / max) * 100)}%`,
                background: b.project.color
              }}
            />
          </div>
          <div className="text-[9.5px] t-mute mt-0.5">
            {b.activeDays > 0 ? `${b.activeDays} 天有推进` : '这段时间没动过'}
          </div>
        </div>
      ))}
      <div className="text-[9.5px] t-mute pt-1" style={{ borderTop: '1px solid var(--line)' }}>
        {dates[0]} → 今天
      </div>
    </div>
  )
}
