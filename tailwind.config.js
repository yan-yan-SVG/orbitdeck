/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: [
          '"Inter var"',
          'Inter',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          '"Microsoft YaHei UI"',
          '"PingFang SC"',
          '"Noto Sans SC"',
          'sans-serif'
        ],
        mono: ['"JetBrains Mono"', '"Cascadia Code"', 'Consolas', '"Courier New"', 'monospace']
      },
      colors: {
        // 中性色阶改用 OKLCH —— 与 index.css / Canvas 着色同源，
        // 否则同一灰在 UI 与 3D 画布上会有细微色偏
        ink: {
          50: 'oklch(98.5% 0.003 275)',
          100: 'oklch(96% 0.004 275)',
          200: 'oklch(89% 0.006 275)',
          300: 'oklch(77% 0.010 275)',
          400: 'oklch(64% 0.013 275)',
          500: 'oklch(52% 0.016 275)',
          600: 'oklch(44% 0.017 275)',
          700: 'oklch(35% 0.016 275)',
          800: 'oklch(28% 0.014 275)',
          900: 'oklch(21% 0.013 275)',
          950: 'oklch(15% 0.012 275)'
        },
        accent: {
          DEFAULT: 'var(--accent)',
          soft: 'var(--accent-soft)',
          fg: 'var(--accent-fg)',
          deep: 'var(--accent-deep)'
        },
        // 语义色统一走 CSS 变量，主题切换自动跟随
        danger: { DEFAULT: 'var(--danger)', soft: 'var(--danger-soft)' },
        warning: { DEFAULT: 'var(--warning)', soft: 'var(--warning-soft)' },
        attention: 'var(--attention)',
        success: { DEFAULT: 'var(--success)', soft: 'var(--success-soft)' },
        info: { DEFAULT: 'var(--info)', soft: 'var(--info-soft)' }
      },
      borderRadius: {
        xl: '0.875rem',
        '2xl': '1.125rem',
        '3xl': '1.5rem'
      },
      boxShadow: {
        soft: '0 1px 2px rgba(16,24,40,.04), 0 4px 16px -4px rgba(16,24,40,.08)',
        lift: '0 2px 4px rgba(16,24,40,.04), 0 12px 32px -8px rgba(16,24,40,.16)',
        glow: '0 0 0 1px var(--accent-border), 0 8px 30px -6px var(--accent-glow)',
        inset_soft: 'inset 0 1px 0 rgba(255,255,255,.6)'
      },
      keyframes: {
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' }
        },
        'scale-in': {
          from: { opacity: '0', transform: 'translateY(6px) scale(.985)' },
          to: { opacity: '1', transform: 'translateY(0) scale(1)' }
        },
        'slide-up': {
          from: { opacity: '0', transform: 'translateY(14px)' },
          to: { opacity: '1', transform: 'translateY(0)' }
        },
        'slide-left': {
          from: { opacity: '0', transform: 'translateX(18px)' },
          to: { opacity: '1', transform: 'translateX(0)' }
        },
        'slide-right': {
          from: { opacity: '0', transform: 'translateX(-18px)' },
          to: { opacity: '1', transform: 'translateX(0)' }
        },
        'pop-in': {
          from: { opacity: '0', transform: 'scale(.94)' },
          to: { opacity: '1', transform: 'scale(1)' }
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' }
        },
        'pulse-ring': {
          '0%': { transform: 'scale(.9)', opacity: '.7' },
          '70%': { transform: 'scale(1.6)', opacity: '0' },
          '100%': { transform: 'scale(1.6)', opacity: '0' }
        }
      },
      animation: {
        'fade-in': 'fade-in .2s var(--ease-soft) both',
        'scale-in': 'scale-in .26s var(--ease-out) both',
        'slide-up': 'slide-up .38s var(--ease-out) both',
        'slide-left': 'slide-left .32s var(--ease-out) both',
        'slide-right': 'slide-right .32s var(--ease-out) both',
        'pop-in': 'pop-in .24s var(--ease-spring) both',
        shimmer: 'shimmer 2.2s linear infinite',
        'pulse-ring': 'pulse-ring 1.8s cubic-bezier(.24,.6,.35,1) infinite'
      }
    }
  },
  plugins: []
}
