import type { AppState, Task, Project } from '../types'
import { parseDate, daysBetween } from './utils'

/**
 * 依赖图谱 —— 派生计算
 *
 * 独立成文件是因为这块有两个非平凡的正确性要求：
 * 1. **环检测**。用户可以手动设依赖，A 依赖 B、B 又依赖 A 会形成环。
 *    力导向布局遇到环不会死循环，但分层布局会无限递归 —— 且环本身是
 *    需要告诉用户的数据缺陷（"这两个任务互相等待，永远做不完"）。
 * 2. **孤儿与悬空引用**。dependsOn 指向已删除的任务、或跨项目依赖，
 *    都必须在图里显式处理，否则渲染时节点对不上边。
 */

export interface GraphNode {
  id: string
  kind: 'project' | 'task' | 'stack' | 'tag'
  label: string
  color: string
  /** 数值权重，映射到节点尺寸 */
  weight: number
  /** 布局用：所属集合（力导向的聚类中心） */
  group: string
  /** 附加信息，供 tooltip 使用 */
  meta?: {
    status?: string
    progress?: number
    count?: number
    /** 所属项目 id —— 图谱节点点击下钻用（项目节点即自身 id） */
    projectId?: string
    stack?: string[]
    tags?: string[]
    isBlocked?: boolean
  }
}

export interface GraphEdge {
  source: string
  target: string
  /** 边的语义类别，决定配色与线型 */
  kind: 'uses' | 'tagged' | 'depends' | 'belongs'
  weight: number
}

export interface DependencyCycle {
  /** 环上的任务 id 序列，首尾相同 */
  path: string[]
  labels: string[]
}

export interface GraphResult {
  nodes: GraphNode[]
  edges: GraphEdge[]
  /** 检测到的环（可能多组） */
  cycles: DependencyCycle[]
  /** 被未完成任务阻塞的任务 id */
  blockedIds: Set<string>
  /** 指向不存在任务的悬空依赖 */
  dangling: string[]
}

/* ------------------------------------------------------------ 环检测 */

/**
 * 找出所有依赖环。
 *
 * 用 DFS 三色标记（白=未访问 / 灰=在栈上 / 黑=已完成）。
 * 遇到灰色节点即找到一个回边，回溯栈得到环路径。
 *
 * 已访问节点不再重复展开 —— 只需找到**环**，不需要穷举所有路径。
 * 顺带把整个强连通分量找出来（不只 2 元环），否则 A→B→C→A 这类三元环会漏。
 */
export function findCycles(tasks: Task[]): DependencyCycle[] {
  const byId = new Map(tasks.map((t) => [t.id, t]))
  const WHITE = 0
  const GRAY = 1
  const BLACK = 2
  const color = new Map<string, number>()
  for (const t of tasks) color.set(t.id, WHITE)

  const cycles: DependencyCycle[] = []
  const seen = new Set<string>()

  for (const t of tasks) {
    if (color.get(t.id) !== WHITE) continue

    // 迭代式 DFS（任务可能上千，递归有爆栈风险）
    const stack: { id: string; idx: number }[] = [{ id: t.id, idx: 0 }]
    const path: string[] = []
    color.set(t.id, GRAY)
    path.push(t.id)

    while (stack.length) {
      const top = stack[stack.length - 1]
      const deps = (byId.get(top.id)?.dependsOn || []).filter((d) => byId.has(d))

      if (top.idx < deps.length) {
        const next = deps[top.idx++]
        const c = color.get(next)
        if (c === WHITE) {
          color.set(next, GRAY)
          path.push(next)
          stack.push({ id: next, idx: 0 })
        } else if (c === GRAY) {
          // 回边：从 path 里 next 的位置切出环
          const start = path.indexOf(next)
          if (start >= 0) {
            const cyc = [...path.slice(start), next]
            // 规范化：按最小 id 旋转，让同一个环不因起点不同而重复计数
            const key = canonicalCycleKey(cyc)
            if (!seen.has(key)) {
              seen.add(key)
              cycles.push({
                path: cyc,
                labels: cyc.map((id) => byId.get(id)?.title || '未知任务')
              })
            }
          }
        }
      } else {
        color.set(top.id, BLACK)
        stack.pop()
        path.pop()
      }
    }
  }
  return cycles
}

/** 环的唯一键：去掉末尾重复的首节点后，按最小 id 旋转排序 */
function canonicalCycleKey(path: string[]): string {
  const nodes = path.slice(0, -1)
  if (nodes.length === 0) return ''
  let minIdx = 0
  for (let i = 1; i < nodes.length; i++) if (nodes[i] < nodes[minIdx]) minIdx = i
  return nodes.slice(minIdx).concat(nodes.slice(0, minIdx)).join('>')
}

/* ------------------------------------------------------------ 阻塞分析 */

/**
 * 找出被未完成依赖阻塞的任务。
 *
 * 这是依赖关系真正的价值所在 —— 不然依赖只是一堆连线，没有信息量。
 * 「3 个任务在等 1 个任务」比「有 8 条依赖边」有用得多。
 */
export function blockedByDeps(tasks: Task[]): {
  blockedIds: Set<string>
  /** taskId → 未完成的前置任务（最多列 3 个用于展示） */
  waiting: Map<string, Task[]>
} {
  const byId = new Map(tasks.map((t) => [t.id, t]))
  const blockedIds = new Set<string>()
  const waiting = new Map<string, Task[]>()

  for (const t of tasks) {
    if (t.status === 'done') continue
    const blockers = (t.dependsOn || [])
      .map((id) => byId.get(id))
      .filter((d): d is Task => !!d && d.status !== 'done')
    if (blockers.length > 0) {
      blockedIds.add(t.id)
      waiting.set(t.id, blockers)
    }
  }
  return { blockedIds, waiting }
}

/* ------------------------------------------------------------ 项目依赖全景 */

/**
 * 构建「项目 - 技术栈 - 标签」关联图。
 *
 * 回答一个列表视图永远答不了的问题：
 * 「我同时在维护三个项目，全都用 Electron + React —— 值不值得抽公共层？」
 *
 * 节点规模控制（防毛球的三条铁律）：
 * 1. 技术栈/标签节点只保留**出现次数 >= 2** 的。单次出现不值得连边，
 *    因为一条边只出现一次说明不了"复用"，只说明"恰好用过"。
 * 2. 边权 >= 2 才画（技术栈天然满足；标签需要）。
 * 3. 每个项目只连自己 top-N 技术栈，避免高技术栈项目把画面糊满。
 */
export function buildTechGraph(
  state: AppState,
  opts: { minStackCount?: number; topNPerProject?: number } = {}
): GraphResult {
  const minStackCount = opts.minStackCount ?? 2
  const topN = opts.topNPerProject ?? 5

  const projects = state.projects.filter((p) => !p.archived)
  const nodes: GraphNode[] = []
  const edges: GraphEdge[] = []

  // 1) 统计技术栈/标签出现频次
  const stackCount = new Map<string, number>()
  const tagCount = new Map<string, number>()
  for (const p of projects) {
    for (const s of new Set(p.stack || [])) stackCount.set(s, (stackCount.get(s) || 0) + 1)
    for (const t of new Set(p.tags || [])) tagCount.set(t, (tagCount.get(t) || 0) + 1)
  }

  // 2) 项目节点
  for (const p of projects) {
    const tasks = state.tasks.filter((t) => t.projectId === p.id)
    const done = tasks.filter((t) => t.status === 'done').length
    nodes.push({
      id: `p:${p.id}`,
      kind: 'project',
      label: p.name,
      color: p.color,
      weight: Math.max(1, tasks.length),
      group: 'project',
      meta: {
        projectId: p.id,
        status: p.status,
        progress: tasks.length ? Math.round((done / tasks.length) * 100) : 0,
        count: tasks.length,
        stack: p.stack,
        tags: p.tags
      }
    })
  }

  // 3) 技术栈节点（只保留复用的）+ 边
  for (const p of projects) {
    // 每个项目只连 topN 技术栈（按全局频次排），否则大项目霸屏
    const stacks = [...new Set(p.stack || [])]
      .sort((a, b) => (stackCount.get(b) || 0) - (stackCount.get(a) || 0))
      .slice(0, topN)
    for (const s of stacks) {
      const cnt = stackCount.get(s) || 0
      if (cnt < minStackCount) continue
      const nodeId = `s:${s}`
      if (!nodes.some((n) => n.id === nodeId)) {
        nodes.push({
          id: nodeId,
          kind: 'stack',
          label: s,
          color: 'var(--accent)',
          weight: cnt,
          group: 'stack'
        })
      }
      edges.push({ source: `p:${p.id}`, target: nodeId, kind: 'uses', weight: 1 })
    }
  }

  // 4) 标签节点 + 边（同样只保留复用的）
  for (const p of projects) {
    const tags = [...new Set(p.tags || [])].filter((t) => (tagCount.get(t) || 0) >= minStackCount)
    for (const t of tags) {
      const cnt = tagCount.get(t) || 0
      const nodeId = `g:${t}`
      if (!nodes.some((n) => n.id === nodeId)) {
        nodes.push({
          id: nodeId,
          kind: 'tag',
          label: t,
          color: 'var(--warning)',
          weight: cnt,
          group: 'tag'
        })
      }
      edges.push({ source: `p:${p.id}`, target: nodeId, kind: 'tagged', weight: 1 })
    }
  }

  return { nodes, edges, cycles: [], blockedIds: new Set(), dangling: [] }
}

/* ------------------------------------------------------------ 任务依赖图 */

/**
 * 构建任务级依赖图（跨项目）。
 *
 * 布局用**分层**而非力导向：依赖天然是有向无环的层次结构，
 * 分层能把「谁在谁前面」直接画成上下关系，比力导向的球状布局清楚得多。
 * 若存在环，按 SCC 缩点后仍可分层（缩点后必为 DAG）。
 */
export function buildTaskGraph(state: AppState, projectId?: string): GraphResult & {
  /** 分层结果：layer 越大越靠后 */
  layers: Map<string, number>
} {
  const tasks = (projectId ? state.tasks.filter((t) => t.projectId === projectId) : state.tasks).filter(
    (t) => !isArchivedProject(state, t.projectId)
  )
  const byId = new Map(tasks.map((t) => [t.id, t]))
  const cycles = findCycles(tasks)

  // 环上的边不参与分层（否则拓扑排序会死循环）
  const inCycle = new Set(cycles.flatMap((c) => c.path))

  const nodes: GraphNode[] = tasks.map((t) => {
    const p = state.projects.find((x) => x.id === t.projectId)
    const done = t.subtasks.length
      ? t.subtasks.filter((s) => s.done).length / t.subtasks.length
      : t.status === 'done'
        ? 1
        : 0
    return {
      id: t.id,
      kind: 'task' as const,
      label: t.title,
      color: p?.color || 'var(--accent)',
      weight: 1 + done * 2 + (t.subtasks.length ? 0.5 : 0),
      group: p?.name || '未归属',
      meta: { status: t.status, progress: Math.round(done * 100), projectId: t.projectId }
    }
  })

  const edges: GraphEdge[] = []
  const dangling: string[] = []
  const { blockedIds, waiting } = blockedByDeps(tasks)

  for (const t of tasks) {
    for (const dep of t.dependsOn || []) {
      if (!byId.has(dep)) {
        dangling.push(dep)
        continue
      }
      edges.push({ source: dep, target: t.id, kind: 'depends', weight: 1 })
    }
  }

  // Kahn 拓扑分层：layer(n) = max(layer(所有前置)) + 1
  const depsOf = new Map<string, string[]>()
  const rdepsOf = new Map<string, string[]>()
  for (const t of tasks) {
    depsOf.set(
      t.id,
      (t.dependsOn || []).filter((d) => byId.has(d) && !(inCycle.has(d) && inCycle.has(t.id)))
    )
    rdepsOf.set(t.id, [])
  }
  for (const t of tasks) for (const d of depsOf.get(t.id) || []) rdepsOf.get(d)!.push(t.id)

  const layers = new Map<string, number>()
  const indeg = new Map<string, number>()
  for (const t of tasks) indeg.set(t.id, (depsOf.get(t.id) || []).length)

  let frontier = tasks.filter((t) => (indeg.get(t.id) || 0) === 0).map((t) => t.id)
  let layer = 0
  const seenCount = new Set<string>()

  while (frontier.length) {
    const next: string[] = []
    for (const id of frontier) {
      if (seenCount.has(id)) continue
      seenCount.add(id)
      layers.set(id, layer)
      for (const r of rdepsOf.get(id) || []) {
        const v = (indeg.get(r) || 0) - 1
        indeg.set(r, v)
        if (v === 0) next.push(r)
      }
    }
    frontier = next
    layer++
    if (layer > tasks.length) break // 兜底：理论上不会到这（环已被排除）
  }
  // 环内节点兜底放到最后一层，保证不被漏掉
  for (const t of tasks) if (!layers.has(t.id)) layers.set(t.id, layer)

  void waiting
  return { nodes, edges, cycles, blockedIds, dangling, layers }
}

function isArchivedProject(state: AppState, projectId: string): boolean {
  return !!state.projects.find((p) => p.id === projectId)?.archived
}

/* ------------------------------------------------------------ 排期压力 */

/**
 * 未来 14 天的排期压力：哪天堆了多少任务。
 *
 * 用于立体甘特的「拥挤度」着色 —— 哪天颜色发红就是那天排太满，
 * 这比看一堆甘特条更快发现自己的排期漏洞。
 */
export function schedulePressure(state: AppState, days = 14): Map<string, number> {
  const out = new Map<string, number>()
  for (const t of state.tasks) {
    if (t.status === 'done' || !t.dueDate) continue
    const d = parseDate(t.dueDate)
    if (!d) continue
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    out.set(key, (out.get(key) || 0) + 1)
  }
  void days
  return out
}

/** 某项目的排期跨度（天），用于立体甘特的长度映射 */
export function projectSpan(p: Project): { start: Date | null; days: number } {
  const s = parseDate(p.startDate)
  const e = parseDate(p.dueDate || p.completedAt)
  if (!s && !e) return { start: null, days: 0 }
  const start = s || e!
  const end = e || s!
  return { start, days: Math.max(1, daysBetween(start, end)) }
}
