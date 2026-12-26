import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { AppState } from '../types'
import { hexToRgb, rgba, shade, parseColor } from '../lib/color'
import { buildTechGraph, buildTaskGraph, type GraphNode, type GraphEdge } from '../lib/graph'

/**
 * 项目关系星图（Tech Graph）
 *
 * ── 回答一个列表视图永远答不了的问题 ────────────────────
 *   「我同时在维护三个项目，全都用 Electron + React + Tailwind，
 *     这三份重复学习成本值不值？要不要抽公共层？」
 *
 * 这类"重复模式"的洞察只有图谱能给出 —— 列表永远看不出来。
 *
 * ── 两种模式 ────────────────────────────────────────────
 * · tech（默认）：项目 / 技术栈 / 标签 三类节点，
 *   力导向布局，按类型聚类（项目在内圈、技术栈在中圈、标签在外圈）。
 *   边的粗细 = 该技术栈被几个项目共用 —— 共用越多越值得抽公共层。
 * · deps：任务依赖的分层图（横向 DAG），并高亮「被阻塞」与「循环依赖」。
 *
 * ── 防「毛球」的三条铁律（否则节点一多就是一坨）────────────
 * 1. 只画复用度 ≥ 2 的技术栈/标签 —— 单次出现说明不了复用，只说明恰好用过。
 * 2. 每个项目只连自己的 top-N 技术栈，否则大项目霸屏。
 * 3. 力导向按类型施加「向心力」把同类节点聚在一起，布局才可读。
 *
 * ── 渲染可靠性（继承 IsoActivity / IsoCity 的教训）────────
 * 隐藏窗口时 rAF 不回调 → useLayoutEffect 里先同步落最终帧；
 * prefers-reduced-motion → 直接落最终帧而不是不画（否则整块空白）。
 */

/* ============================================================
   力导向布局
   ============================================================ */

interface Node extends GraphNode {
  x: number
  y: number
  vx: number
  vy: number
  r: number
  /** 0=内圈 1=中圈 2=外圈，按 kind 决定 */
  ring: number
  /** 初始分布角度（力导向的向心力目标位置用它，保留可复现布局） */
  angle: number
}

interface Edge extends GraphEdge {
  x1: number
  y1: number
  x2: number
  y2: number
}

/** 确定性伪随机：布局可复现，每次打开不重排（否则用户记住的"位置"会失效） */
function seeded(i: number, salt: number): number {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453
  return x - Math.floor(x)
}

const KIND_RING: Record<GraphNode['kind'], number> = { project: 0, task: 0, stack: 1, tag: 2 }

/**
 * 力导向布局。
 *
 * 受力：
 * · 斥力（所有节点对）—— 防止重叠
 * · 弹簧（相连节点）—— 让有关系的靠近
 * · 向心力（按 kind 指向各自的目标环）—— **这是防毛球的关键**
 *   没有向心力，力导向会收敛成一个球，看不出分组
 * · 阻尼 + 温度衰减 —— 让它稳定下来而不是永远抖动
 *
 * ★ 目标位置是**椭圆**上的点（rx/ry 独立），不是圆。
 *   宽扁面板里用圆会浪费掉大半宽度 —— 实测内容只占横向 30%~70%。
 *   横向半径用宽约束、纵向用高约束，各自独立才铺得满。
 */
function layout(
  nodes: Node[],
  edges: Edge[],
  w: number,
  h: number,
  steps: number,
  ringScale: (r: number) => number,
  rx: number,
  ry: number
) {
  const cx = w / 2
  const cy = h / 2
  const idx = new Map(nodes.map((n, i) => [n.id, i]))

  for (let step = 0; step < steps; step++) {
    const t = 1 - step / steps // 温度：逐步降低，避免后期抖动
    const repulse = 1500 + 900 * t
    const spring = 0.045 + 0.03 * t

    // 斥力（O(n²)，节点数受限所以可接受；>400 需换 Barnes-Hut）
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i]
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j]
        let dx = b.x - a.x
        let dy = b.y - a.y
        let d2 = dx * dx + dy * dy
        if (d2 < 1) {
          // 完全重合时给一个确定性的微小偏移，避免除零
          dx = (seeded(i, 1) - 0.5) * 0.6
          dy = (seeded(j, 2) - 0.5) * 0.6
          d2 = dx * dx + dy * dy + 0.01
        }
        const d = Math.sqrt(d2)
        const f = repulse / d2
        const fx = (dx / d) * f
        const fy = (dy / d) * f
        a.vx -= fx
        a.vy -= fy
        b.vx += fx
        b.vy += fy
      }
    }

    // 弹簧
    for (const e of edges) {
      const a = nodes[idx.get(e.source)!]
      const b = nodes[idx.get(e.target)!]
      if (!a || !b) continue
      const dx = b.x - a.x
      const dy = b.y - a.y
      const d = Math.max(1, Math.hypot(dx, dy))
      // 理想距离：项目-技术栈之间稍近（同组关系紧密）
      const rest = 78 + (a.ring === b.ring ? 22 : 8)
      const f = (d - rest) * spring
      const fx = (dx / d) * f
      const fy = (dy / d) * f
      a.vx += fx
      a.vy += fy
      b.vx -= fx
      b.vy -= fy
    }

    // 向心力：把每类节点拉向自己的目标环。
    // 系数要够大 —— 否则弹簧+斥力把节点拉成一团小的，实测分布半径只有目标的 60%。
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i]
      const k = ringScale(n.ring)
      const tx = cx + Math.cos(n.angle) * rx * k
      const ty = cy + Math.sin(n.angle) * ry * k
      const pull = 0.14 + 0.1 * t
      n.vx += (tx - n.x) * pull
      n.vy += (ty - n.y) * pull

      // 阻尼（0.82 保留一点惯性，收敛更自然）
      n.vx *= 0.82
      n.vy *= 0.82
      n.x += n.vx
      n.y += n.vy
    }
  }

  // 边界收敛：别飘出画布
  const pad = 26
  for (const n of nodes) {
    n.x = Math.max(pad + n.r, Math.min(w - pad - n.r, n.x))
    n.y = Math.max(pad + n.r, Math.min(h - pad - n.r, n.y))
  }
}

/* ============================================================
   组件
   ============================================================ */

export function TechGraph({
  state,
  height = 360,
  mode = 'tech',
  onSelect
}: {
  state: AppState
  height?: number
  mode?: 'tech' | 'deps'
  /** 点击项目/任务节点 → 下钻打开所属项目（栈/标签节点无此行为） */
  onSelect?: (projectId: string) => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const animRef = useRef(0)
  const tweenRef = useRef(0)
  const progressRef = useRef(1)
  const settledRef = useRef(true)
  const hoverRef = useRef<string | null>(null)
  const pulseRef = useRef(0)
  const hitRef = useRef<{ id: string; x: number; y: number; r: number }[]>([])
  const redrawRef = useRef<(() => void) | null>(null)

  const [hovered, setHovered] = useState<(GraphNode & { sx: number; sy: number }) | null>(null)
  const [size, setSize] = useState({ w: 640, h: height })
  const theme = state.settings.theme

  const graph = useMemo(
    () => (mode === 'tech' ? buildTechGraph(state) : buildTaskGraph(state)),
    [state.projects, state.tasks, mode]
  )

  const cycCount = graph.cycles.length
  const blockedCount = graph.blockedIds.size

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
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return
    if (graph.nodes.length === 0) return

    const dpr = window.devicePixelRatio || 1
    const SS = 1.75
    const scale = dpr * SS
    canvas.width = Math.max(1, Math.round(size.w * scale))
    canvas.height = Math.max(1, Math.round(size.h * scale))
    ctx.setTransform(scale, 0, 0, scale, 0, 0)

    const css = getComputedStyle(document.documentElement)
    const textColor = rgba(parseColor(css.getPropertyValue('--text-3').trim(), [120, 130, 150]), 1)
    const textStrong = rgba(parseColor(css.getPropertyValue('--text-2').trim(), [170, 180, 200]), 1)
    const accentRgb = parseColor(css.getPropertyValue('--accent-fg').trim(), [165, 180, 252])
    const accentCss = rgba(accentRgb, 1)
    const isDark = document.documentElement.classList.contains('dark')

    const W = size.w
    const H = size.h
    const cx = W / 2
    const cy = H / 2
    /*
     * ★ 尺度：实测直方图显示内容只占横向 30%~70%，中间挤成一小团。
     *
     * 算清楚才发现是死锁：
     *   宽约束 (1100/2-46)/0.62 = 813
     *   高约束 (440/2-30)/0.72  = 264   ← min 取到它
     * 所以横向永远只能用到 264/550 ≈ 48%，剩下的宽度全是浪费。
     *
     * 调参数解决不了 —— 圆环在 2.5:1 的面板里天然浪费横向空间。
     * 正确解法：**按面板比例把布局压成横向椭圆**。
     *   横向半径用宽约束，纵向半径用高约束，各自独立；
     *   向心力与边界收敛都按 rx/ry 分别计算。
     * 这样宽面板就真的把宽度用满，而不是强行挤成圆。
     */
    const RX = Math.max(70, Math.min(W / 2 - 44, 620))
    const RY = Math.max(52, Math.min((H / 2 - 26) / 0.72, RX * 0.62))
    const ringR = (r: number) => (r === 0 ? 0.34 : r === 1 ? 0.7 : 1)

    /* --- 节点：确定性初始位置（按 kind 分配角度与环） --- */
    const nodes: Node[] = graph.nodes.map((n, i) => {
      const ring = KIND_RING[n.kind]
      const sameRing = graph.nodes.filter((m) => KIND_RING[m.kind] === ring)
      const posInRing = sameRing.findIndex((m) => m.id === n.id)
      const base = graph.nodes.filter((m) => KIND_RING[m.kind] === 0).length || 1
      // 角度错开，避免同环节点初始重叠
      const angle =
        ring === 0
          ? (posInRing / base) * Math.PI * 2
          : (posInRing / Math.max(1, sameRing.length)) * Math.PI * 2 + ring * 0.55
      const kr = ringR(ring)
      // 内圈（ring=0）不加抖动：项目本来就该聚在中心
      const jitR = ring === 0 ? 0 : 0.14
      return {
        ...n,
        angle,
        r: n.kind === 'project' ? 12 : 6.5 + Math.min(5, n.weight),
        x: cx + Math.cos(angle) * RX * kr + (seeded(i, 3) - 0.5) * RX * jitR,
        y: cy + Math.sin(angle) * RY * kr + (seeded(i, 4) - 0.5) * RY * jitR,
        vx: 0,
        vy: 0,
        ring
      }
    })

    const nodeById = new Map(nodes.map((n) => [n.id, n]))

    /*
     * deps 模式：分层布局（依赖天然是 DAG 的层次，力导向反而看不出先后）
     * 层号小的在左，箭头从左指向右，"谁在谁前面"一眼可读。
     */
    const layers = (graph as { layers?: Map<string, number> }).layers
    if (mode === 'deps' && layers) {
      const byLayer = new Map<number, Node[]>()
      for (const n of nodes) {
        const l = layers.get(n.id) ?? 0
        if (!byLayer.has(l)) byLayer.set(l, [])
        byLayer.get(l)!.push(n)
      }
      const layersArr = [...byLayer.keys()].sort((a, b) => a - b)
      const stepX = W / (layersArr.length + 1)
      /*
       * ★ 单层节点过密时必须拆列。
       * 实测：171 个任务全部无依赖 → 全落 layer 0 → stepY = usable/172 ≈ 2px，
       * 节点与标签完全叠成一条竖线，整张图不可读。
       * 规则：
       * · 行距 ≥30px（节点 + 下方标签不打架）→ 每列容量 maxPerCol
       * · 列宽 ≥100px（标签横排不互相压）→ 本层最多几列 maxCols
       * · 先按容量切列，超过宽度上限时封顶（行距被压缩，仍远优于叠成一条线）
       * 等价性：层内只有一列时，perCol = arr.length，公式退化为原逻辑，逐点一致。
       */
      const usable = H - 52 // 上下各留 26 给标签与描边
      const maxPerCol = Math.max(4, Math.floor(usable / 30))
      // 单层时直接占满画布；多层时限制在层距内，避免与相邻层交叠
      const spanMax = layersArr.length === 1 ? W - 60 : Math.max(60, stepX - 16)
      const maxCols = Math.max(1, Math.floor(spanMax / 100))
      layersArr.forEach((l, li) => {
        const arr = byLayer.get(l)!
        let cols = Math.ceil(arr.length / maxPerCol)
        if (cols > maxCols) cols = maxCols
        const perCol = Math.ceil(arr.length / cols)
        const colW = Math.min(spanMax / Math.max(1, cols), 110)
        const baseX = stepX * (li + 1)
        arr.forEach((n, ni) => {
          const col = Math.floor(ni / perCol)
          const row = ni % perCol
          // 末列可能不满，行距按末列实际数量算，避免下半截空一截
          const inCol = col === cols - 1 ? arr.length - col * perCol : perCol
          const stepY = usable / (inCol + 1)
          n.x = baseX + (col - (cols - 1) / 2) * colW
          n.y = 26 + stepY * (row + 1)
        })
      })
    } else {
      layout(nodes, graph.edges as Edge[], W, H, mode === 'tech' ? 260 : 180, ringR, RX, RY)
    }

    /* --- 边坐标 --- */
    const edges: Edge[] = graph.edges
      .filter((e) => nodeById.has(e.source) && nodeById.has(e.target))
      .map((e) => {
        const a = nodeById.get(e.source)!
        const b = nodeById.get(e.target)!
        return { ...e, x1: a.x, y1: a.y, x2: b.x, y2: b.y }
      })

    /* --- 单帧 --- */
    const hits: { id: string; x: number; y: number; r: number }[] = []

    const render = (progress: number) => {
      const eased = 1 - Math.pow(1 - Math.max(0, Math.min(1, progress)), 3)
      const hotId = hoverRef.current
      const pulse = pulseRef.current

      ctx.clearRect(0, 0, W, H)

      /* 背景：极淡的同心环，给"分层"一个参照，不喧宾夺主 */
      if (mode === 'tech') {
        for (const k of [0.34, 0.7, 1]) {
          ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(15,23,42,0.055)'
          ctx.lineWidth = 1
          ctx.beginPath()
          ctx.ellipse(cx, cy, RX * k, RY * k, 0, 0, Math.PI * 2)
          ctx.stroke()
        }
      }

      /* --- 边 --- */
      for (const e of edges) {
        const a = nodeById.get(e.source)!
        const b = nodeById.get(e.target)!
        const on = !hotId || e.source === hotId || e.target === hotId
        const dim = !hotId ? 1 : on ? 1 : 0.16

        const baseRgb = a.ring === 0 ? hexToRgb(a.color) : accentRgb
        const ealpha = (on ? 0.42 : 0.14) * eased * dim

        ctx.strokeStyle = rgba(baseRgb, ealpha)
        // 边宽编码复用度：共用该技术栈的项目越多，线越粗
        // （"三处都在用"比"一处用过"更值得注意）
        ctx.lineWidth = mode === 'tech' ? 0.7 + Math.min(2.6, a.weight * 0.42) : 1.1
        ctx.lineCap = 'round'

        // 曲线而非直线：避免双向边重叠成一条，看不出方向
        const mx = (e.x1 + e.x2) / 2
        const my = (e.y1 + e.y2) / 2
        const bow = 0.16
        const qx = mx + (e.y2 - e.y1) * bow
        const qy = my - (e.x2 - e.x1) * bow
        ctx.beginPath()
        ctx.moveTo(e.x1, e.y1)
        ctx.quadraticCurveTo(qx, qy, e.x2, e.y2)
        ctx.stroke()

        // 箭头（deps 模式表达方向）
        if (mode === 'deps' && eased > 0.5) {
          const t = 0.82
          const px = (1 - t) * (1 - t) * e.x1 + 2 * (1 - t) * t * qx + t * t * e.x2
          const py = (1 - t) * (1 - t) * e.y1 + 2 * (1 - t) * t * qy + t * t * e.y2
          const ang = Math.atan2(e.y2 - e.y1, e.x2 - e.x1)
          ctx.save()
          ctx.translate(px, py)
          ctx.rotate(ang)
          ctx.fillStyle = rgba(baseRgb, ealpha * 1.4)
          ctx.beginPath()
          ctx.moveTo(3.4, 0)
          ctx.lineTo(-2.4, 2.3)
          ctx.lineTo(-2.4, -2.3)
          ctx.closePath()
          ctx.fill()
          ctx.restore()
        }
      }

      /* --- 节点 --- */
      hits.length = 0
      const sorted = [...nodes].sort((a, b) => a.ring - b.ring)
      for (const n of sorted) {
        const rgb: [number, number, number] =
          n.kind === 'project'
            ? hexToRgb(n.color)
            : n.kind === 'stack'
              ? accentRgb
              : ([230, 180, 80] as [number, number, number])
        const isHot = hotId === n.id
        const hasHot = !!hotId
        const dim = !hasHot ? 1 : isHot || isNeighbour(n.id, hotId) ? 1 : 0.28
        const r = n.r * (0.55 + 0.45 * eased) * (isHot ? 1.22 : 1)

        /* 被阻塞的任务：呼吸红环（0.85 阈值泛光纪律） */
        const blocked = graph.blockedIds.has(n.id)

        /* 落地软影：给节点"浮在平面上"的感觉 */
        ctx.save()
        ctx.shadowColor = isDark ? 'rgba(0,0,0,0.5)' : 'rgba(15,23,42,0.22)'
        ctx.shadowBlur = isHot ? 12 : 5
        ctx.shadowOffsetY = 1.5
        ctx.globalAlpha = eased * dim

        /* 主体：径向渐变做球感 */
        const g = ctx.createRadialGradient(
          n.x - r * 0.34,
          n.y - r * 0.4,
          r * 0.1,
          n.x,
          n.y,
          r * 1.15
        )
        g.addColorStop(0, shade(rgb, 0.34))
        g.addColorStop(1, shade(rgb, -0.1))
        ctx.fillStyle = blocked && mode === 'deps' ? shade([235, 110, 110], 0.06) : g
        ctx.beginPath()
        ctx.arc(n.x, n.y, r, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
        ctx.globalAlpha = 1

        /* 描边：让节点在复杂背景上边界清晰 */
        ctx.strokeStyle = rgba(rgb, (isHot ? 0.95 : 0.55) * dim)
        ctx.lineWidth = isHot ? 1.8 : 1
        ctx.beginPath()
        ctx.arc(n.x, n.y, r, 0, Math.PI * 2)
        ctx.stroke()

        /* 阻塞标记：双环 */
        if (blocked && mode === 'deps') {
          const br = r + 4 + Math.sin(pulse * Math.PI * 2) * 1.4
          ctx.strokeStyle = `rgba(248,113,113,${0.75 * dim})`
          ctx.lineWidth = 1.4
          ctx.beginPath()
          ctx.arc(n.x, n.y, br, 0, Math.PI * 2)
          ctx.stroke()
        }

        /*
         * 标签：tech 模式下技术栈/标签节点也常显 —— 这个图的价值就在于
         * 「看清有哪几个技术栈」，不显示标签等于没画。
         * 描边保证压在边/节点上时仍可读。
         */
        const showLabel = n.kind === 'project' || n.kind === 'stack' || isHot || mode === 'deps'
        if (showLabel && eased > 0.55) {
          ctx.globalAlpha = eased * (isHot ? 1 : hasHot ? 0.42 : 0.9) * dim
          ctx.font = `${isHot ? '600 ' : ''}${n.kind === 'project' ? 11.5 : 10}px -apple-system, "Segoe UI", system-ui, sans-serif`
          ctx.textAlign = 'center'
          ctx.textBaseline = 'top'
          const label = n.label.length > 10 ? n.label.slice(0, 9) + '…' : n.label
          // 描边：深色背景下细字容易糊
          ctx.lineWidth = 2.6
          ctx.strokeStyle = isDark ? 'rgba(11,13,18,0.9)' : 'rgba(255,255,255,0.92)'
          ctx.lineJoin = 'round'
          ctx.strokeText(label, n.x, n.y + r + 4)
          ctx.fillStyle = n.kind === 'project' ? textStrong : textColor
          ctx.fillText(label, n.x, n.y + r + 4)
          ctx.globalAlpha = 1
        }

        hits.push({ id: n.id, x: n.x, y: n.y, r: Math.max(r, 9) })
      }
      hitRef.current = [...hits]

      /* 暗角（几何之后、说明文字之前） */
      const vg = ctx.createRadialGradient(cx, cy, Math.min(W, H) * 0.3, cx, cy, Math.max(W, H) * 0.72)
      vg.addColorStop(0, 'rgba(0,0,0,0)')
      vg.addColorStop(1, isDark ? 'rgba(0,0,0,0.34)' : 'rgba(15,23,42,0.1)')
      ctx.fillStyle = vg
      ctx.fillRect(0, 0, W, H)
    }

    /** 是否与 hotId 直接相连（用于 hover 时邻接高亮） */
    function isNeighbour(id: string, hot: string): boolean {
      return graph.edges.some((e) => (e.source === hot && e.target === id) || (e.target === hot && e.source === id))
    }

    redrawRef.current = () => {
      if (settledRef.current || progressRef.current > 0) render(progressRef.current)
    }

    const clamp01 = (v: number) => Math.max(0, Math.min(1, isFinite(v) ? v : 1))
    cancelAnimationFrame(animRef.current)

    /* prefers-reduced-motion：落最终帧，不是"不画"（曾导致整块空白） */
    const reduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) {
      progressRef.current = 1
      settledRef.current = true
      render(1)
      return
    }

    const DURATION = 760
    let start = 0
    const frame = (now: number) => {
      if (!start) start = now
      const t = clamp01((now - start) / DURATION)
      progressRef.current = t
      if (t >= 1) settledRef.current = true
      render(t)
      if (t < 1) animRef.current = requestAnimationFrame(frame)
    }
    progressRef.current = 0
    settledRef.current = false
    // ★ 先同步落最终态：隐藏窗口/截图时也不留白
    render(1)
    animRef.current = requestAnimationFrame(frame)

    return () => {
      cancelAnimationFrame(animRef.current)
      cancelAnimationFrame(tweenRef.current)
    }
  }, [graph, size, theme, mode])

  /* 阻塞标记的呼吸动画（与主动画分离，互不干扰） */
  useEffect(() => {
    if (mode !== 'deps' || blockedCount === 0) return
    if (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      pulseRef.current = 0.5
      if (redrawRef.current) redrawRef.current()
      return
    }
    let raf = 0
    const t0 = performance.now()
    const loop = (now: number) => {
      pulseRef.current = ((now - t0) / 1900) % 1
      if (redrawRef.current) redrawRef.current()
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [mode, blockedCount])

  const onMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    let best: { id: string; d: number; x: number; y: number } | null = null
    for (const h of hitRef.current) {
      const d = Math.hypot(h.x - x, h.y - y)
      if (d < h.r + 5 && (!best || d < best.d)) best = { id: h.id, d, x: h.x, y: h.y }
    }
    if (best) {
      if (!hovered || hovered.id !== best.id) {
        hoverRef.current = best.id
        const n = graph.nodes.find((q) => q.id === best.id)!
        setHovered({ ...n, sx: best.x, sy: best.y })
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

  /*
   * 点击下钻：命中节点 → 打开所属项目。
   * 只有项目/任务节点带 meta.projectId；技术栈/标签节点单击无动作，
   * 防止用户误以为点了会跳转。TechGraph 没有拖拽手势，所以不需要
   * IsoActivity 那套 suppressClick 防误触机制。
   */
  const onClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!onSelect) return
    const rect = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    let best: { id: string; d: number } | null = null
    for (const h of hitRef.current) {
      const d = Math.hypot(h.x - x, h.y - y)
      if (d < h.r + 5 && (!best || d < best.d)) best = { id: h.id, d }
    }
    if (!best) return
    const n = graph.nodes.find((q) => q.id === best!.id)
    if (n?.meta?.projectId) onSelect(n.meta.projectId)
  }

  if (graph.nodes.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-center">
        <div className="text-[22px] mb-1.5 opacity-35">◌</div>
        <p className="text-[12px] t-mute">{mode === 'tech' ? '给项目填上技术栈，这里会显示关联' : '还没有任务依赖'}</p>
      </div>
    )
  }

  const stackNodes = graph.nodes.filter((n) => n.kind === 'stack')
  const maxWeight = Math.max(1, ...stackNodes.map((n) => n.weight))

  return (
    <div>
      <div ref={wrapRef} className="relative" style={{ height }}>
        <canvas
          ref={canvasRef}
          style={{
            width: '100%',
            height,
            display: 'block',
            // 只有可下钻（项目/任务）节点才显示 pointer，避免栈/标签节点误导
            cursor: hovered?.meta?.projectId ? 'pointer' : 'default'
          }}
          onMouseMove={onMove}
          onMouseLeave={onLeave}
          onClick={onClick}
        />

        {hovered && (
          <div
            className="absolute panel shadow-lift rounded-[10px] px-2.5 py-2 pointer-events-none z-10"
            style={{
              left: Math.min(Math.max(hovered.sx - 78, 0), Math.max(0, size.w - 168)),
              top: Math.max(hovered.sy - 92, 0),
              minWidth: 156
            }}
          >
            <div className="flex items-center gap-1.5 mb-1">
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{
                  background:
                    hovered.kind === 'stack'
                      ? 'var(--accent)'
                      : hovered.kind === 'tag'
                        ? 'var(--warning)'
                        : hovered.color
                }}
              />
              <span className="text-[11px] font-semibold truncate" style={{ color: 'var(--text)' }}>
                {hovered.label}
              </span>
            </div>
            <div className="text-[10px] t-mute">
              {hovered.kind === 'project' && hovered.meta
                ? `${hovered.meta.count ?? 0} 个任务 · 完成 ${hovered.meta.progress ?? 0}%`
                : hovered.kind === 'stack'
                  ? `${hovered.weight} 个项目在用${hovered.weight >= 3 ? ' · 值得抽公共层' : ''}`
                  : hovered.kind === 'tag'
                    ? `${hovered.weight} 个项目打了这个标签`
                    : hovered.meta
                      ? `${statusLabel(hovered.meta.status ?? '')} · 完成 ${hovered.meta.progress ?? 0}%`
                      : ''}
            </div>
            {hovered.kind === 'stack' && hovered.weight >= 3 && (
              <div className="text-[10px] mt-1" style={{ color: 'var(--accent-fg)' }}>
                重复度 {Math.round((hovered.weight / maxWeight) * 100)}%
              </div>
            )}
            {onSelect && hovered.meta?.projectId && (
              <div className="text-[10px] mt-1" style={{ color: 'var(--accent-fg)' }}>
                点击打开项目
              </div>
            )}
          </div>
        )}
      </div>

      {/* 图例 + 结论：数字之外的判断依据 */}
      <div className="flex items-center gap-3.5 mt-2 text-[10.5px] t-mute flex-wrap">
        {mode === 'tech' ? (
          <>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: 'var(--accent)' }} />
              内圈=项目 · 中圈=技术栈 · 外圈=标签
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-4 h-[2px]" style={{ background: 'var(--accent)', opacity: 0.6 }} />
              线越粗 = 被越多项目共用
            </span>
            <span className="ml-auto">
              {stackNodes.filter((n) => n.weight >= 3).length > 0
                ? `${stackNodes.filter((n) => n.weight >= 3).length} 个技术栈被 3 个以上项目复用`
                : '暂无高复用技术栈'}
            </span>
          </>
        ) : (
          <>
            <span className="flex items-center gap-1.5">从左到右 = 依赖顺序</span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full border-[1.4px] border-danger" style={{ width: 9, height: 9 }} />
              红环 = 被未完成任务阻塞
            </span>
            <span className="ml-auto">
              {blockedCount > 0
                ? `${blockedCount} 个任务在等待前置`
                : cycCount > 0
                  ? `⚠ ${cycCount} 组循环依赖`
                  : '依赖关系健康'}
            </span>
          </>
        )}
      </div>

      {mode === 'deps' && cycCount > 0 && (
        <div
          className="mt-2 px-2.5 py-2 rounded-[10px] text-[11px]"
          style={{ background: 'var(--danger-soft)', color: 'var(--danger)' }}
        >
          <strong>发现循环依赖</strong>
          {graph.cycles.map((c, i) => (
            <div key={i} className="mt-0.5">
              {c.labels.join(' → ')}
            </div>
          ))}
          <div className="mt-1 opacity-85">这组任务互相等待，永远无法完成 —— 需要解开其中一条依赖。</div>
        </div>
      )}
    </div>
  )
}

function statusLabel(s: string): string {
  return { todo: '待开始', doing: '进行中', review: '待验收', done: '已完成' }[s] || s
}
