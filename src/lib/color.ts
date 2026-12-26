/**
 * OKLCH 色彩工具 —— OrbitDeck 统一色彩体系的数学基础
 *
 * ── 为什么不用 HSL ────────────────────────────────────────
 * HSL 的"提亮"是往白色走：紫色提亮偏粉、蓝提亮偏天蓝。
 * OKLab 是**感知均匀**的 —— 等量的 L 变化在不同色相上看起来"一样亮"。
 * 3D 着色必须要这个特性；UI 层用它是为了让屏幕上的颜色
 * 与 Canvas 里的颜色同源（此前 UI 用 hex、3D 用 OKLCH，色相跨层对不上）。
 *
 * ── 铁律（都实测踩过，勿改）──────────────────────────────
 * 1. OKLab 往返用 `cbrt` 立方根。矩阵抄错会整体偏色 → 改完先跑往返测试（误差应=0）
 * 2. 暗面绝不能"补饱和"：提 C 会出 sRGB 色域，clamp 后色相歪（实测漂移 55°）。
 *    暗面 C 必须按 L 收敛 —— 这是色域物理约束，不是审美偏好。
 * 3. 色域收敛兜底：反解后检测越界通道，按比例回退 C 重解，比直接 clamp 保色相。
 * 4. 别在近黑色上测色相：L<0.15 时色相数学无意义，会误判成 bug。
 */

export type RGB = [number, number, number]
export type OKLab = [number, number, number]
export type OKLCH = [number, number, number]

/* ============================================================
   sRGB ↔ 线性
   ============================================================ */

function srgbToLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
}

function linearToSrgb(c: number): number {
  return c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055
}

/* ============================================================
   转换（Ottosson 矩阵）
   ============================================================ */

/** sRGB(0..255) → OKLab */
export function rgbToOklab(rgb: RGB): OKLab {
  const r = srgbToLinear(rgb[0] / 255)
  const g = srgbToLinear(rgb[1] / 255)
  const b = srgbToLinear(rgb[2] / 255)

  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)

  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  ]
}

/** OKLab → 线性 sRGB（不 clamp，保留越界信息供色域收敛判断） */
function oklabToRgbRaw(lab: OKLab): RGB {
  const l_ = lab[0] + 0.3963377774 * lab[1] + 0.2158037573 * lab[2]
  const m_ = lab[0] - 0.1055613458 * lab[1] - 0.0638541728 * lab[2]
  const s_ = lab[0] - 0.0894841775 * lab[1] - 1.291485548 * lab[2]

  const l = l_ * l_ * l_
  const m = m_ * m_ * m_
  const s = s_ * s_ * s_

  return [
    linearToSrgb(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s) * 255,
    linearToSrgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s) * 255,
    linearToSrgb(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s) * 255
  ]
}

/** OKLab → sRGB（clamp 到 0..255） */
export function oklabToRgb(lab: OKLab): RGB {
  const raw = oklabToRgbRaw(lab)
  return [
    Math.max(0, Math.min(255, Math.round(raw[0]))),
    Math.max(0, Math.min(255, Math.round(raw[1]))),
    Math.max(0, Math.min(255, Math.round(raw[2])))
  ]
}

export function oklabToOklch(lab: OKLab): OKLCH {
  return [lab[0], Math.hypot(lab[1], lab[2]), Math.atan2(lab[2], lab[1])]
}

export function oklchToOklab(lch: OKLCH): OKLab {
  return [lch[0], lch[1] * Math.cos(lch[2]), lch[1] * Math.sin(lch[2])]
}

export function rgbToOklch(rgb: RGB): OKLCH {
  return oklabToOklch(rgbToOklab(rgb))
}

/** OKLCH → css oklch() 字符串（L/C 百分比制） */
export function oklchCss(lch: OKLCH, alpha = 1): string {
  const h = ((lch[2] * 180) / Math.PI + 360) % 360
  return alpha >= 1
    ? `oklch(${(lch[0] * 100).toFixed(2)}% ${lch[1].toFixed(4)} ${h.toFixed(2)})`
    : `oklch(${(lch[0] * 100).toFixed(2)}% ${lch[1].toFixed(4)} ${h.toFixed(2)} / ${alpha})`
}

/* ============================================================
   hex 解析
   ============================================================ */

export function hexToRgb(hex: string): RGB {
  const h = hex.replace('#', '').trim()
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h
  const n = parseInt(full, 16) || 0
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

export function rgbToHex(rgb: RGB): string {
  return (
    '#' +
    rgb
      .map((c) => Math.max(0, Math.min(255, Math.round(c))).toString(16).padStart(2, '0'))
      .join('')
  )
}

/** 宽松解析：支持 hex 与 oklch() 字符串，失败回退到 fallback */
export function parseColor(input: string, fallback: RGB = [99, 102, 241]): RGB {
  const s = input.trim()
  if (s.startsWith('#')) return hexToRgb(s)
  const m = s.match(/oklch\(\s*([\d.]+)%\s+([\d.]+)\s+([\d.]+)/i)
  if (m) return oklabToRgb(oklchToOklab([+m[1] / 100, +m[2], (+m[3] * Math.PI) / 180]))
  return fallback
}

/* ============================================================
   感知均匀明暗调整 —— 3D 着色与 UI 强调色共用
   ============================================================ */

const _labCache = new Map<string, OKLab>()

/**
 * OKLCH 明暗调整。
 * amount > 0 提亮，< 0 压暗。**只动 L，按需轻微补偿 C，H 保持不变** ——
 * 这样同一项目色的所有明暗面依然是"同一个颜色"。
 *
 * 两端柔和收敛：
 * - 压暗用平方曲线，模拟光照平方反比衰减，暗面保留更多层次
 * - 提亮时降 C（亮面本该柔和），同 ACES 的高光滚降
 */
export function shadeOk(rgb: RGB, amount: number): RGB {
  const key = `${rgb[0]},${rgb[1]},${rgb[2]}`
  let lab = _labCache.get(key)
  if (!lab) {
    lab = rgbToOklab(rgb)
    _labCache.set(key, lab)
  }
  const L = lab[0]
  const C = Math.hypot(lab[1], lab[2])
  const H = Math.atan2(lab[2], lab[1])

  let targetL: number
  if (amount >= 0) {
    targetL = L + (1 - L) * (1 - Math.pow(1 - Math.min(1, amount), 1.7))
  } else {
    const k = 1 + Math.max(-0.92, amount) // 下限保护，避免纯黑
    targetL = L * k * k
  }
  targetL = Math.max(0.02, Math.min(0.995, targetL))

  // 饱和度处理：提亮降 C（同 ACES 滚降）；压暗也降 C —— 色域物理约束，
  // 硬保 C 会把通道推出色域，clamp 后色相歪（实测琥珀暗面漂移 55°）。
  const Ccap = C * (amount >= 0 ? 1 - Math.min(0.45, amount * 0.6) : Math.max(0.18, 1 + amount * 0.62))
  const targetC = Math.max(0, Math.min(C, Ccap))

  const rgbRaw = oklabToRgbRaw([targetL, targetC * Math.cos(H), targetC * Math.sin(H)])

  // 色域收敛：越界说明该亮度下 sRGB 装不下这个色度，按比例回退 C —— 保色相
  const over = Math.max(
    -rgbRaw[0],
    rgbRaw[0] - 255,
    -rgbRaw[1],
    rgbRaw[1] - 255,
    -rgbRaw[2],
    rgbRaw[2] - 255
  )
  if (over > 0) {
    const shrink = Math.max(0.5, 1 - over / 255 / 1.1)
    return oklabToRgb([targetL, targetC * shrink * Math.cos(H), targetC * shrink * Math.sin(H)])
  }
  return [rgbRaw[0], rgbRaw[1], rgbRaw[2]]
}

/** css rgb() 字符串 */
export function shade(rgb: RGB, amount: number): string {
  const c = shadeOk(rgb, amount)
  return `rgb(${c[0]},${c[1]},${c[2]})`
}

export function rgba(rgb: RGB, a: number): string {
  return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})`
}

/* ============================================================
   主题自适应色度 —— 本次调优新增
   ============================================================ */

/**
 * 按主题调整一个颜色的 chroma 与 lightness。
 *
 * 依据（2026 暗色模式实践共识）：
 * - **暗色下降低 chroma 25~35%**。饱和色在近黑背景上与背景形成高频对比，
 *   产生"视觉振动"（vibration），眼睛难以安定。同色相、略降彩度 = 同品牌不刺眼。
 * - **暗色下 lightness 略升**以维持与暗底的对比度（不是降低）。
 * - 浅色主题保持原样（白底上高饱和本来就合适）。
 */
export function adaptForTheme(rgb: RGB, dark: boolean): RGB {
  if (!dark) return rgb
  const lch = rgbToOklch(rgb)
  const L = Math.min(0.86, lch[0] + 0.07) // 略微提亮保对比
  const C = lch[1] * 0.68 // 降 32% chroma
  return oklabToRgb(oklchToOklab([L, C, lch[2]]))
}

/**
 * 生成一个主题的全部语义色 token（accent 派生）。
 * 供运行时注入 CSS 变量使用 —— 让用户自定义 accent 也走 OKLCH 管线。
 */
export interface AccentTokens {
  accent: string
  soft: string
  fg: string
  border: string
  glow: string
  deep: string
}

export function buildAccentTokens(baseRgb: RGB, dark: boolean): AccentTokens {
  const rgb = adaptForTheme(baseRgb, dark)
  const lch = rgbToOklch(rgb)
  const h = lch[2]
  const alpha = dark ? 0.16 : 0.1

  // 前景色：暗色下往白走，浅色下往黑走 —— 但都保持同一色相家族
  const fgLch: OKLCH = dark ? [Math.min(0.92, lch[0] + 0.14), lch[1] * 0.72, h] : [Math.max(0.32, lch[0] - 0.06), lch[1] * 1.05, h]

  // 深色强调（按下态 / 文字强调用）
  const deepLch: OKLCH = dark ? [Math.max(0.4, lch[0] - 0.1), lch[1] * 0.85, h] : [Math.max(0.3, lch[0] - 0.1), lch[1], h]

  return {
    accent: oklchCss(lch),
    soft: oklchCss(lch, alpha),
    fg: oklchCss(fgLch),
    border: oklchCss(lch, dark ? 0.42 : 0.34),
    glow: oklchCss(lch, dark ? 0.3 : 0.2),
    deep: oklchCss(deepLch)
  }
}

/* ============================================================
   对比度 —— WCAG 2.1 校验
   ============================================================ */

function relativeLuminance(rgb: RGB): number {
  const r = srgbToLinear(rgb[0] / 255)
  const g = srgbToLinear(rgb[1] / 255)
  const b = srgbToLinear(rgb[2] / 255)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG 2.1 对比度（1..21） */
export function contrastRatio(a: RGB, b: RGB): number {
  const la = relativeLuminance(a)
  const lb = relativeLuminance(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

/**
 * 保证给定前景在背景上的对比度达标。
 *
 * 暗色下对比度**不镜像**浅色：浅色 7.2:1 的组合到暗色可能只剩 4.1:1。
 * 所以要真算，不能假设。逐档调整 L 直到达标。
 *
 * @param minRatio WCAG AA 正文 4.5，大字/图形 3
 */
export function ensureContrast(fg: RGB, bg: RGB, minRatio = 4.5): RGB {
  if (contrastRatio(fg, bg) >= minRatio) return fg
  const lch = rgbToOklch(fg)
  const bgLight = relativeLuminance(bg) > 0.35
  // 背景亮 → 前景压暗；背景暗 → 前景提亮
  let L = lch[0]
  const step = bgLight ? -0.04 : 0.04
  let guard = 0
  while (guard++ < 40) {
    L = Math.max(0.02, Math.min(0.995, L + step))
    const cand = oklabToRgb(oklchToOklab([L, lch[1], lch[2]]))
    if (contrastRatio(cand, bg) >= minRatio) return cand
    if (bgLight ? L <= 0.02 : L >= 0.995) break
  }
  return bgLight ? [17, 20, 29] : [245, 247, 251]
}

/* ============================================================
   往返自测 —— 改完矩阵先跑这个，误差应为 0
   ============================================================ */

export function roundTripError(): number {
  const samples: RGB[] = [
    [99, 102, 241],
    [251, 191, 36],
    [34, 211, 238],
    [244, 63, 94],
    [16, 185, 129],
    [15, 23, 42],
    [232, 236, 243]
  ]
  let worst = 0
  for (const s of samples) {
    const back = oklabToRgb(rgbToOklab(s))
    worst = Math.max(worst, Math.abs(back[0] - s[0]), Math.abs(back[1] - s[1]), Math.abs(back[2] - s[2]))
  }
  return worst
}
