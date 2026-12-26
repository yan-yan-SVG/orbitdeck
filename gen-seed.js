// 生成截图用的预置数据 → shots/seed.json
const fs = require('fs')
const path = require('path')

const OUT = path.join(__dirname, 'shots')
const now = new Date()
const iso = (d) => d.toISOString()
const day = (n) => {
  const d = new Date(now)
  d.setDate(d.getDate() + n)
  return d.toISOString().slice(0, 10)
}
const hourAgo = (n) => iso(new Date(now.getTime() - n * 3600000))

const P = (id, name, o = {}) => ({
  id,
  name,
  summary: o.summary || '',
  description: o.desc || '',
  status: o.status || 'active',
  priority: o.priority || 'medium',
  color: o.color || '#6366f1',
  progress: o.progress ?? 0,
  tags: o.tags || [],
  stack: o.stack || [],
  links: o.path ? [{ id: 'l_' + id, label: '本地目录', url: o.path }] : [],
  path: o.path || '',
  repoUrl: o.repo || '',
  demoUrl: o.demo || '',
  startDate: o.start || day(-30),
  dueDate: o.due ?? null,
  completedAt: o.completedAt || null,
  starred: !!o.starred,
  pinned: !!o.pinned,
  archived: !!o.archived,
  order: o.order ?? Math.random() * 1e6,
  estimateHours: o.est || 0,
  loggedHours: o.logged || 0,
  createdAt: hourAgo(o.age || 100),
  updatedAt: hourAgo(o.upd || 5)
})

const T = (id, projectId, title, o = {}) => ({
  id,
  projectId,
  title,
  description: o.desc || '',
  status: o.status || 'todo',
  priority: o.priority || 'medium',
  tags: o.tags || [],
  dueDate: o.due || null,
  estimateHours: o.est || 0,
  loggedHours: o.logged || 0,
  order: Math.random() * 1e6,
  subtasks: o.subs || [],
  createdAt: hourAgo(o.age || 50),
  updatedAt: hourAgo(2),
  // doneAt 允许直接给绝对时间（历史完成记录要用），否则用 doneAgo 相对小时数
  completedAt: o.doneAt || (o.status === 'done' ? hourAgo(o.doneAgo || 24) : null)
})

const projects = [
  P('p1', 'OrbitDeck 项目指挥中心', {
    summary: '本地优先的开发者项目管理工作台，Electron + React',
    desc: '解决「同时推进多个项目导致混乱」的问题。\n\n核心目标：\n1. 统一记录所有在做的项目与进度\n2. 任务拆解到可执行粒度\n3. 数据完全本地化，不依赖网络\n\n技术选型：Electron + React + TypeScript，零原生依赖保证打包稳定。',
    status: 'active', progress: 68, priority: 'high', color: '#6366f1',
    tags: ['作品集', '个人项目'], stack: ['React', 'TypeScript', 'Electron', 'Tailwind', 'Vite'],
    path: 'D:/dbsx/OrbitDeck', repo: 'https://github.com/yyq/orbitdeck', due: day(9),
    pinned: true, starred: true, est: 120, logged: 82, age: 300, upd: 1, order: 1
  }),
  P('p2', '智能简历生成器', {
    summary: '根据 JD 关键词自动生成定制化简历，支持 PDF 导出',
    desc: '面向求职场景：粘贴岗位 JD，自动提取技术关键词，高亮匹配度高的技能条目。',
    status: 'active', progress: 42, priority: 'urgent', color: '#8b5cf6',
    tags: ['求职', 'AI'], stack: ['Python', 'FastAPI', 'Next.js', 'MySQL'],
    path: 'D:/projects/resume-ai', repo: 'https://github.com/yyq/resume-ai', demo: 'https://resume.yyq.dev',
    due: day(2), starred: true, est: 60, logged: 25, age: 160, upd: 3, order: 2
  }),
  P('p3', '校园二手交易小程序', {
    summary: '微信小程序 + 云开发，含 IM 聊天与订单状态机',
    desc: '课程设计项目。后端用 Spring Boot，数据库 MySQL 8。',
    status: 'blocked', progress: 55, color: '#10b981',
    tags: ['课程设计', '微信小程序'], stack: ['微信小程序', 'Spring Boot', 'MySQL', 'Redis'],
    path: 'D:/projects/campus-market', due: day(-4), est: 90, logged: 50, age: 200, upd: 28, order: 3
  }),
  P('p4', 'RAG 知识库问答系统', {
    summary: 'PDF 解析切片 + 向量检索 + 重排序的本地知识库',
    desc: '用 LangChain 搭 RAG pipeline，目标是让 PDF 问答准确率超过 85%。',
    status: 'planning', progress: 8, color: '#06b6d4',
    tags: ['AI', '练手'], stack: ['Python', 'PyTorch', 'FastAPI', 'PostgreSQL'],
    est: 40, age: 90, upd: 40, order: 4
  }),
  P('p5', 'HarmonyOS 天气应用', {
    summary: 'ArkTS 开发，支持桌面卡片与实时定位',
    status: 'done', progress: 100, color: '#f59e0b',
    tags: ['已上线'], stack: ['HarmonyOS', 'ArkTS'],
    completedAt: hourAgo(72), est: 50, logged: 46, age: 400, upd: 72, order: 6
  }),
  P('p6', 'CCPC 竞赛训练平台', {
    summary: 'OJ 题库同步 + 错题本 + 训练计划',
    status: 'paused', progress: 30, color: '#f43f5e',
    tags: ['竞赛'], stack: ['Vue', 'Spring Boot', 'MySQL'],
    est: 70, logged: 21, age: 260, upd: 96, order: 5
  }),
  P('p7', '个人技术博客', {
    summary: 'VitePress + GitHub Actions 自动部署',
    status: 'planning', progress: 0, color: '#14b8a6',
    tags: ['个人项目'], stack: ['VitePress', 'GitHub Actions'],
    est: 20, age: 30, upd: 60, order: 7
  }),
  P('p8', '旧版爬虫工具集', {
    summary: '早期抓取各类公开数据的脚本集合，已被重构版取代',
    status: 'archived', archived: true, progress: 100, color: '#64748b',
    tags: ['待重构'], stack: ['Python', 'Requests'],
    completedAt: hourAgo(800), est: 30, logged: 30, age: 900, upd: 800, order: 99
  })
]

const tasks = [
  T('t1', 'p1', '实现任务看板拖拽排序', {
    status: 'doing', priority: 'high', due: day(0), logged: 4,
    subs: [
      { id: 's1', title: '封装 drag 事件', done: true },
      { id: 's2', title: '状态持久化到本地', done: true },
      { id: 's3', title: '边界情况处理（空列表 / 跨列）', done: false }
    ]
  }),
  T('t2', 'p1', '导出 Markdown 项目周报', { status: 'review', priority: 'medium', due: day(1), est: 3 }),
  T('t3', 'p1', '深色主题细节打磨', { status: 'todo', priority: 'low' }),
  T('t4', 'p1', '数据层迁移到 SQLite', { status: 'todo', priority: 'medium', due: day(5), est: 6 }),
  T('t5', 'p1', '快捷键体系', {
    status: 'done', doneAgo: 20,
    subs: [
      { id: 's4', title: '全局快捷键', done: true },
      { id: 's5', title: '面板内快捷键', done: true }
    ]
  }),
  T('t6', 'p1', '托盘常驻与开机自启', { status: 'done', doneAgo: 30 }),
  T('t7', 'p2', '接入 JD 解析接口', { status: 'doing', priority: 'urgent', due: day(-1), logged: 6 }),
  T('t8', 'p2', '简历模板设计与排版', { status: 'todo', priority: 'high', due: day(1), est: 5 }),
  T('t9', 'p2', 'PDF 导出排版', { status: 'todo', priority: 'medium', est: 4 }),
  T('t10', 'p2', '用户登录与历史记录', { status: 'done', doneAgo: 40 }),
  T('t11', 'p3', '订单状态机重构', {
    status: 'todo', priority: 'urgent', due: day(-3), est: 8,
    subs: [
      { id: 's6', title: '状态枚举设计', done: false },
      { id: 's7', title: '迁移脚本', done: false }
    ]
  }),
  T('t12', 'p3', '支付回调幂等处理', { status: 'todo', priority: 'high', due: day(-1), est: 3 }),
  T('t13', 'p3', '首页推荐算法', { status: 'todo', priority: 'medium' }),
  T('t14', 'p3', '后端接口联调', { status: 'done', doneAgo: 96 }),
  T('t15', 'p4', 'PDF 解析与切片策略', { status: 'todo', priority: 'medium', due: day(12), est: 6 }),
  T('t16', 'p6', '错题本数据结构设计', { status: 'todo', priority: 'low' }),
  T('t17', 'p7', '博客主题定制', { status: 'todo', priority: 'low', due: day(20) }),
  T('t18', 'p5', '应用上架素材整理', { status: 'done', doneAgo: 70 }),
  T('t19', 'p2', '关键词匹配算法调优', { status: 'doing', priority: 'medium', logged: 2 })
]

/* ────────────────────────────────────────────────────────────
   真实感的完成历史
   种子如果只有 5 条 done，3D 全景 / 今日战报 就是一片空地。
   这里按"一个独立开发者的真实节奏"生成近 30 天的完成记录：
   p1 天天在推、p2 求职冲刺期猛推、p3 六天前被阻塞后停摆、
   p4 十天前才开工、p6 断断续续。
   用 LCG 做确定性伪随机，保证每次生成的 seed 一致、截图可复现。
   ──────────────────────────────────────────────────────────── */
let _seed = 20261009
const rnd = () => ((_seed = (_seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)

const HISTORY = [
  {
    id: 'p1', from: -29, to: 0, avg: 2.2,
    titles: ['修复任务拖拽后的排序错乱', '命令面板模糊搜索改权重', '时间线日期轴改真实比例',
      '补 CSV 导出', '侧栏折叠过渡调顺', '归档区 UI 重做', '全局快捷键 g 序列补齐',
      '数据层加原子写保护', '图标改矢量绘制', '设置页分组重排', '任务卡片密度选项',
      '修复导入 JSON 缺字段崩溃', '备份恢复流程补测试', '空状态插画调整',
      '路由切换动画去重', '统计口径统一到自然日', '项目抽屉健康度诊断', '快速记录浮层']
  },
  {
    id: 'p2', from: -21, to: 0, avg: 1.6,
    titles: ['JD 关键词抽取规则补充', '简历模板响应式适配', 'PDF 字体嵌入换 Noto Sans',
      '匹配度打分公式调参', '导出文件名规范化', '历史记录分页', '登录态过期处理',
      '技能标签同义词表', '岗位描述清洗去噪', '导出进度条', '一键定制按钮埋点',
      '技能排序按 JD 命中度', '项目经历 STAR 改写建议']
  },
  {
    id: 'p3', from: -29, to: -6, avg: 1.5, // 六天前卡在支付回调上，之后停摆
    titles: ['订单状态枚举定稿', '支付回调签名校验', '商品列表分页接口', '聊天未读数同步',
      '图片上传压缩', '退款流程对接', '首页骨架屏', '数据库加联合索引', '购物车并发扣减',
      '优惠券叠加规则', '售后工单表设计']
  },
  {
    id: 'p4', from: -11, to: 0, avg: 1.2,
    titles: ['PDF 解析改 pdfplumber', '切片重叠长度调优', '接入 BGE-M3 embedding',
      '重排序模型对比', '向量库选型评估', '检索召回率评测', '问答 Prompt 模板',
      '流式输出接口', '引用溯源高亮', '评测集标注']
  },
  {
    id: 'p6', from: -29, to: -13, avg: 0.8,
    titles: ['题库爬虫增量同步', '错题本数据表设计', '训练计划生成器', '知识点标签体系',
      '题解 Markdown 渲染', '周赛提醒推送']
  },
  {
    id: 'p7', from: -8, to: -1, avg: 0.9,
    titles: ['VitePress 主题配色', '文章归档页', '评论接入 giscus', 'CI 自动部署', 'RSS 输出']
  }
]

let hi = 0
for (const h of HISTORY) {
  for (let d = h.from; d <= h.to; d++) {
    // 今天（d=0）给足量，让"今日战报"有东西看
    const n = d === 0 ? Math.max(1, Math.round(h.avg)) : Math.round(h.avg * (0.35 + rnd() * 1.1))
    for (let k = 0; k < n; k++) {
      const at = new Date(now)
      at.setDate(at.getDate() + d)
      at.setHours(9 + Math.floor(rnd() * 11), Math.floor(rnd() * 60), 0, 0)
      if (at > now) at.setTime(now.getTime() - 3600000 * (1 + Math.floor(rnd() * 5)))
      tasks.push(
        T(`h${++hi}`, h.id, h.titles[Math.floor(rnd() * h.titles.length)], {
          status: 'done',
          doneAt: iso(at),
          est: 1 + Math.floor(rnd() * 4),
          age: Math.abs(d) * 24 + 8
        })
      )
    }
  }
}

const logs = [
  { id: 'l1', projectId: 'p1', kind: 'progress', text: '进度 60% → 68%', value: 68, at: hourAgo(1) },
  { id: 'l2', projectId: 'p2', kind: 'task', text: '新建任务「接入 JD 解析接口」', value: 1, at: hourAgo(3) },
  { id: 'l3', projectId: 'p1', kind: 'note', text: '今天把命令面板的模糊搜索重写了一遍，排序逻辑更准了', at: hourAgo(6) },
  { id: 'l4', projectId: 'p3', kind: 'status', text: '状态 进行中 → 已阻塞', from: 'active', to: 'blocked', at: hourAgo(28) },
  { id: 'l5', projectId: 'p2', kind: 'progress', text: '进度 35% → 42%', value: 42, at: hourAgo(30) },
  { id: 'l6', projectId: 'p5', kind: 'milestone', text: '完成 HarmonyOS 高级认证作品提交', at: hourAgo(72) },
  { id: 'l7', projectId: 'p1', kind: 'task', text: '完成任务「快捷键体系」', value: -1, at: hourAgo(20) },
  { id: 'l8', projectId: 'p6', kind: 'status', text: '状态 进行中 → 已暂停', from: 'active', to: 'paused', at: hourAgo(96) },
  { id: 'l9', projectId: 'p1', kind: 'created', text: '创建项目「OrbitDeck 项目指挥中心」', at: hourAgo(300) },
  { id: 'l10', projectId: 'p1', kind: 'note', text: '把 SQLite 迁移方案调研完了，better-sqlite3 更合适', at: hourAgo(12) },
  { id: 'l11', projectId: 'p2', kind: 'task', text: '完成任务「用户登录与历史记录」', value: -1, at: hourAgo(40) },
  { id: 'l12', projectId: 'p1', kind: 'note', text: '周报模板定稿，可以一键导出了', at: hourAgo(18) },
  { id: 'l13', projectId: 'p4', kind: 'created', text: '创建项目「RAG 知识库问答系统」', at: hourAgo(90) },
  { id: 'l14', projectId: 'p7', kind: 'created', text: '创建项目「个人技术博客」', at: hourAgo(30) },
  { id: 'l15', projectId: 'p1', kind: 'note', text: '把时间线视图的日期轴改成真实比例了', at: hourAgo(5) },
  { id: 'l16', projectId: 'p2', kind: 'note', text: 'JD 解析的字段映射表整理好了', at: hourAgo(26) },
  { id: 'l17', projectId: 'p1', kind: 'progress', text: '进度 68% → 72%', value: 72, at: hourAgo(2) },
  { id: 'l18', projectId: 'p3', kind: 'note', text: '接口联调卡在订单状态机上，等支付回调文档', at: hourAgo(48) },
  { id: 'l19', projectId: 'p1', kind: 'note', text: '加了连续推进天数的统计', at: hourAgo(8) },
  { id: 'l20', projectId: 'p1', kind: 'task', text: '新建任务「导出 Markdown 项目周报」', value: 1, at: hourAgo(30) },
  { id: 'l21', projectId: 'p2', kind: 'note', text: 'PDF 字体嵌入踩了个坑，换成 Noto Sans 了', at: hourAgo(9) },
  { id: 'l22', projectId: 'p1', kind: 'note', text: '把侧栏折叠状态的过渡动画调顺了', at: hourAgo(15) },
  { id: 'l23', projectId: 'p4', kind: 'note', text: '选了 BGE-M3 做 embedding，中文效果好', at: hourAgo(36) },
  { id: 'l24', projectId: 'p6', kind: 'note', text: '等期末考完再继续', at: hourAgo(94) },
  { id: 'l25', projectId: 'p1', kind: 'note', text: '加了 CSV 导出，可以直接丢进 Excel', at: hourAgo(22) },
  { id: 'l26', projectId: 'p3', kind: 'note', text: '订单表数据量上来后查询明显变慢，要加索引', at: hourAgo(52) },
  { id: 'l27', projectId: 'p2', kind: 'progress', text: '进度 42% → 45%', value: 45, at: hourAgo(25) },
  { id: 'l28', projectId: 'p1', kind: 'note', text: '归档区的 UI 重做了一版', at: hourAgo(4) },
  { id: 'l29', projectId: 'p7', kind: 'note', text: '想好用 VitePress 还是 Astro 了', at: hourAgo(58) },
  { id: 'l30', projectId: 'p1', kind: 'note', text: '快捷键面板补齐了 g 序列导航', at: hourAgo(11) }
]

const seed = {
  schemaVersion: 1,
  settings: {
    theme: 'dark',
    accent: 'indigo',
    accentCustom: '#6366f1',
    view: 'grid',
    density: 'comfortable',
    firstDayOfWeek: 1,
    pomodoro: { work: 25, shortBreak: 5, longBreak: 15, rounds: 4 },
    autoBackup: true,
    lastBackupAt: hourAgo(3),
    notifications: true
  },
  projects,
  tasks,
  logs,
  tags: ['作品集', '个人项目', '求职', 'AI', '课程设计', '微信小程序', '练手', '已上线', '竞赛', '待重构'],
  pomodoroState: null,
  createdAt: hourAgo(400),
  updatedAt: iso(now)
}

fs.mkdirSync(OUT, { recursive: true })
fs.writeFileSync(path.join(OUT, 'seed.json'), JSON.stringify(seed, null, 1))
console.log('seed.json written:', projects.length, 'projects,', tasks.length, 'tasks,', logs.length, 'logs')
