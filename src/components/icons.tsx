import type { SVGProps } from 'react'

type P = SVGProps<SVGSVGElement> & { size?: number }

function base({ size = 16, ...rest }: P) {
  return {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.75,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    ...rest
  }
}

export const Icon = {
  Dashboard: (p: P) => (
    <svg {...base(p)}>
      <rect x="3" y="3" width="7.5" height="8.5" rx="2" />
      <rect x="13.5" y="3" width="7.5" height="5.5" rx="2" />
      <rect x="3" y="15" width="7.5" height="6" rx="2" />
      <rect x="13.5" y="12" width="7.5" height="9" rx="2" />
    </svg>
  ),
  Layers: (p: P) => (
    <svg {...base(p)}>
      <path d="M12 2.5 2.8 7 12 11.5 21.2 7 12 2.5Z" />
      <path d="m2.8 12 9.2 4.5L21.2 12" />
      <path d="m2.8 17 9.2 4.5L21.2 17" />
    </svg>
  ),
  Target: (p: P) => (
    <svg {...base(p)}>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.8" />
      <circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none" />
    </svg>
  ),
  Calendar: (p: P) => (
    <svg {...base(p)}>
      <rect x="3" y="5" width="18" height="16" rx="2.5" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </svg>
  ),
  Archive: (p: P) => (
    <svg {...base(p)}>
      <rect x="2.8" y="4" width="18.4" height="4.5" rx="1.6" />
      <path d="M4.5 8.5V19a1.6 1.6 0 0 0 1.6 1.6h11.8A1.6 1.6 0 0 0 19.5 19V8.5" />
      <path d="M9.8 12.5h4.4" />
    </svg>
  ),
  Settings: (p: P) => (
    <svg {...base(p)}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.6 1.6 0 0 0 .32 1.77l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.6 1.6 0 0 0-1.77-.32 1.6 1.6 0 0 0-1 1.47V21a2 2 0 1 1-4 0v-.11a1.6 1.6 0 0 0-1.05-1.47 1.6 1.6 0 0 0-1.77.32l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.6 1.6 0 0 0 4.6 15a1.6 1.6 0 0 0-1.47-1H3a2 2 0 1 1 0-4h.11A1.6 1.6 0 0 0 4.6 8.9a1.6 1.6 0 0 0-.32-1.77l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.6 1.6 0 0 0 9 4.6a1.6 1.6 0 0 0 1-1.47V3a2 2 0 1 1 4 0v.11a1.6 1.6 0 0 0 1 1.47 1.6 1.6 0 0 0 1.77-.32l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.6 1.6 0 0 0 19.4 9v0a1.6 1.6 0 0 0 1.47 1H21a2 2 0 1 1 0 4h-.11a1.6 1.6 0 0 0-1.47 1Z" />
    </svg>
  ),
  Search: (p: P) => (
    <svg {...base(p)}>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.6-3.6" />
    </svg>
  ),
  Plus: (p: P) => (
    <svg {...base(p)}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  ),
  Check: (p: P) => (
    <svg {...base(p)}>
      <path d="m4.5 12.5 5 5 10-11" />
    </svg>
  ),
  X: (p: P) => (
    <svg {...base(p)}>
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  ),
  ChevronDown: (p: P) => (
    <svg {...base(p)}>
      <path d="m6 9.5 6 6 6-6" />
    </svg>
  ),
  ChevronRight: (p: P) => (
    <svg {...base(p)}>
      <path d="m9.5 6 6 6-6 6" />
    </svg>
  ),
  ChevronLeft: (p: P) => (
    <svg {...base(p)}>
      <path d="m14.5 6-6 6 6 6" />
    </svg>
  ),
  ArrowLeft: (p: P) => (
    <svg {...base(p)}>
      <path d="M19 12H5M11 6l-6 6 6 6" />
    </svg>
  ),
  More: (p: P) => (
    <svg {...base(p)}>
      <circle cx="5" cy="12" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="19" cy="12" r="1.4" fill="currentColor" stroke="none" />
    </svg>
  ),
  Grid: (p: P) => (
    <svg {...base(p)}>
      <rect x="3" y="3" width="7.6" height="7.6" rx="2" />
      <rect x="13.4" y="3" width="7.6" height="7.6" rx="2" />
      <rect x="3" y="13.4" width="7.6" height="7.6" rx="2" />
      <rect x="13.4" y="13.4" width="7.6" height="7.6" rx="2" />
    </svg>
  ),
  List: (p: P) => (
    <svg {...base(p)}>
      <path d="M8.5 6h12M8.5 12h12M8.5 18h12" />
      <circle cx="4.2" cy="6" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="4.2" cy="12" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="4.2" cy="18" r="1.3" fill="currentColor" stroke="none" />
    </svg>
  ),
  Board: (p: P) => (
    <svg {...base(p)}>
      <rect x="3" y="4" width="5" height="16" rx="1.8" />
      <rect x="9.5" y="4" width="5" height="11" rx="1.8" />
      <rect x="16" y="4" width="5" height="14" rx="1.8" />
    </svg>
  ),
  Timeline: (p: P) => (
    <svg {...base(p)}>
      <path d="M4 6.5h9M4 12h16M4 17.5h11" />
      <circle cx="19" cy="6.5" r="2.2" />
      <circle cx="16.5" cy="17.5" r="2.2" />
    </svg>
  ),
  Star: ({ filled, ...p }: P & { filled?: boolean }) => (
    <svg {...base(p)} fill={filled ? 'currentColor' : 'none'}>
      <path d="m12 3.6 2.6 5.3 5.9.86-4.25 4.14 1 5.86L12 17l-5.25 2.76 1-5.86L3.5 9.76l5.9-.86L12 3.6Z" />
    </svg>
  ),
  Pin: ({ filled, ...p }: P & { filled?: boolean }) => (
    <svg {...base(p)}>
      <path
        d="M9 3.5h6l-.8 5.2 3.3 3.1H6.5l3.3-3.1L9 3.5ZM12 11.8V20.5"
        fill={filled ? 'currentColor' : 'none'}
      />
    </svg>
  ),
  Trash: (p: P) => (
    <svg {...base(p)}>
      <path d="M4 7h16M9.5 7V5.2A1.2 1.2 0 0 1 10.7 4h2.6a1.2 1.2 0 0 1 1.2 1.2V7" />
      <path d="M6 7.5 6.8 19a1.6 1.6 0 0 0 1.6 1.5h7.2A1.6 1.6 0 0 0 17.2 19L18 7.5" />
      <path d="M10.5 11v6M13.5 11v6" />
    </svg>
  ),
  Edit: (p: P) => (
    <svg {...base(p)}>
      <path d="M16.5 4.5a2.1 2.1 0 0 1 3 3L8.5 18.5 4 20l1.5-4.5L16.5 4.5Z" />
    </svg>
  ),
  Folder: (p: P) => (
    <svg {...base(p)}>
      <path d="M3.5 7.2A1.7 1.7 0 0 1 5.2 5.5h3.4l2 2.4h8.2a1.7 1.7 0 0 1 1.7 1.7v7.7a1.7 1.7 0 0 1-1.7 1.7H5.2a1.7 1.7 0 0 1-1.7-1.7V7.2Z" />
    </svg>
  ),
  Link: (p: P) => (
    <svg {...base(p)}>
      <path d="M10.5 13.5a3.6 3.6 0 0 0 5.2.3l2.4-2.4a3.7 3.7 0 0 0-5.2-5.2l-1.4 1.3" />
      <path d="M13.5 10.5a3.6 3.6 0 0 0-5.2-.3l-2.4 2.4a3.7 3.7 0 0 0 5.2 5.2l1.3-1.3" />
    </svg>
  ),
  Tag: (p: P) => (
    <svg {...base(p)}>
      <path d="M3.8 11.2V5.4a1.6 1.6 0 0 1 1.6-1.6h5.8a1.6 1.6 0 0 1 1.14.47l7.6 7.6a1.6 1.6 0 0 1 0 2.28l-5.8 5.8a1.6 1.6 0 0 1-2.28 0l-7.6-7.6a1.6 1.6 0 0 1-.46-1.14Z" />
      <circle cx="7.8" cy="7.8" r="1.3" fill="currentColor" stroke="none" />
    </svg>
  ),
  Code: (p: P) => (
    <svg {...base(p)}>
      <path d="m8.5 8.5-4 3.5 4 3.5M15.5 8.5l4 3.5-4 3.5M13.5 5.5l-3 13" />
    </svg>
  ),
  Clock: (p: P) => (
    <svg {...base(p)}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.2V12l3.2 2" />
    </svg>
  ),
  Timer: (p: P) => (
    <svg {...base(p)}>
      <circle cx="12" cy="13.5" r="7.5" />
      <path d="M12 9.5v4l2.5 1.8M9.5 2.5h5M18.8 6.4l1.4-1.4" />
    </svg>
  ),
  Zap: (p: P) => (
    <svg {...base(p)}>
      <path d="M13.2 2.5L4.8 13.2h5.4l-.8 8.3 8.4-10.7h-5.4l.8-8.3z" />
    </svg>
  ),
  Sun: (p: P) => (
    <svg {...base(p)}>
      <circle cx="12" cy="12" r="4.2" />
      <path d="M12 2.5v2.2M12 19.3v2.2M4.2 4.2l1.6 1.6M18.2 18.2l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.2 19.8l1.6-1.6M18.2 5.8l1.6-1.6" />
    </svg>
  ),
  Moon: (p: P) => (
    <svg {...base(p)}>
      <path d="M20 14.4A8.4 8.4 0 0 1 9.6 4a8.5 8.5 0 1 0 10.4 10.4Z" />
    </svg>
  ),
  Download: (p: P) => (
    <svg {...base(p)}>
      <path d="M12 3.5v11M7.5 10.5 12 15l4.5-4.5M4 19.5h16" />
    </svg>
  ),
  Upload: (p: P) => (
    <svg {...base(p)}>
      <path d="M12 15.5v-11M7.5 8.5 12 4l4.5 4.5M4 19.5h16" />
    </svg>
  ),
  Refresh: (p: P) => (
    <svg {...base(p)}>
      <path d="M20 11.5A8 8 0 0 0 6.3 6.3L4 8.5M4 12.5a8 8 0 0 0 13.7 5.2L20 15.5" />
      <path d="M4 4.5v4h4M20 19.5v-4h-4" />
    </svg>
  ),
  Fire: (p: P) => (
    <svg {...base(p)}>
      <path d="M12 21c3.9 0 6.5-2.4 6.5-6 0-3.9-3-5.6-3.4-9.4C12.8 7 10.5 8.6 10.5 11c0-1-.6-1.8-1.2-2.4C8.6 10 5.5 12 5.5 15c0 3.6 2.6 6 6.5 6Z" />
    </svg>
  ),
  Flag: (p: P) => (
    <svg {...base(p)}>
      <path d="M5.5 21V4.2M5.5 5.2h11l-2 3.6 2 3.6h-11" />
    </svg>
  ),
  Book: (p: P) => (
    <svg {...base(p)}>
      <path d="M4 5.2A1.7 1.7 0 0 1 5.7 3.5H19v14.8H5.7A1.7 1.7 0 0 0 4 20v-14.8Z" />
      <path d="M4 18.3A1.7 1.7 0 0 1 5.7 16.6H19v3.9H5.7A1.7 1.7 0 0 1 4 18.3Z" />
    </svg>
  ),
  Chart: (p: P) => (
    <svg {...base(p)}>
      <path d="M4 20V4M4 20h16" />
      <path d="M8 20v-6M12.7 20V9M17.3 20v-8.5" />
    </svg>
  ),
  Alert: (p: P) => (
    <svg {...base(p)}>
      <path d="M12 3.8 21 19.5H3L12 3.8Z" />
      <path d="M12 10v4M12 17h.01" />
    </svg>
  ),
  Info: (p: P) => (
    <svg {...base(p)}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5M12 8h.01" />
    </svg>
  ),
  Command: (p: P) => (
    <svg {...base(p)}>
      <path d="M9 6a2.5 2.5 0 1 0-2.5 2.5H9V6ZM9 6v12M15 6a2.5 2.5 0 1 1 2.5 2.5H15V6ZM15 6v12" />
      <path d="M6.5 9v6a2.5 2.5 0 1 0 2.5 2.5V15H6.5ZM17.5 9v6A2.5 2.5 0 1 1 15 17.5V15h2.5Z" />
    </svg>
  ),
  Play: (p: P) => (
    <svg {...base(p)}>
      <path d="M7 4.8v14.4l12-7.2-12-7.2Z" fill="currentColor" />
    </svg>
  ),
  Pause: (p: P) => (
    <svg {...base(p)}>
      <rect x="6.5" y="4.5" width="4" height="15" rx="1.4" fill="currentColor" />
      <rect x="13.5" y="4.5" width="4" height="15" rx="1.4" fill="currentColor" />
    </svg>
  ),
  Rotate: (p: P) => (
    <svg {...base(p)}>
      <path d="M4 12a8 8 0 1 1 2.5 5.8" />
      <path d="M4 19v-5h5" />
    </svg>
  ),
  Bell: (p: P) => (
    <svg {...base(p)}>
      <path d="M18 9a6 6 0 1 0-12 0c0 5-2 6.5-2 6.5h16S18 14 18 9Z" />
      <path d="M13.7 19.5a2 2 0 0 1-3.4 0" />
    </svg>
  ),
  Note: (p: P) => (
    <svg {...base(p)}>
      <path d="M5 4.5h14v11l-4 4H5v-15Z" />
      <path d="M15 19.5v-4h4M8.5 9h7M8.5 12.5h4.5" />
    </svg>
  ),
  Milestone: (p: P) => (
    <svg {...base(p)}>
      <path d="M5 21V4M5 5h12l-2 3.5L17 12H5" />
    </svg>
  ),
  Inbox: (p: P) => (
    <svg {...base(p)}>
      <path d="M3.5 13.5h4l1.5 3h6l1.5-3h4" />
      <path d="M5.6 5.2h12.8l2.1 8.3v3.3a2 2 0 0 1-2 2H5.5a2 2 0 0 1-2-2v-3.3l2.1-8.3Z" />
    </svg>
  ),
  Filter: (p: P) => (
    <svg {...base(p)}>
      <path d="M3.5 5.5h17l-6.6 7.8v5.4l-3.8 2v-7.4L3.5 5.5Z" />
    </svg>
  ),
  Sort: (p: P) => (
    <svg {...base(p)}>
      <path d="M7 4.5v15M7 19.5 4 16M7 19.5l3-3.5M17 19.5v-15M17 4.5l-3 3.5M17 4.5l3 3.5" />
    </svg>
  ),
  Copy: (p: P) => (
    <svg {...base(p)}>
      <rect x="8.5" y="8.5" width="12" height="12" rx="2.2" />
      <path d="M15.5 5.6A2.2 2.2 0 0 0 13.4 4H5.7A2.2 2.2 0 0 0 3.5 6.2v7.7a2.2 2.2 0 0 0 1.6 2.1" />
    </svg>
  ),
  External: (p: P) => (
    <svg {...base(p)}>
      <path d="M14 4.5h5.5V10M19 5l-8 8" />
      <path d="M18 14v4.5a2 2 0 0 1-2 2H5.5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2H10" />
    </svg>
  ),
  Keyboard: (p: P) => (
    <svg {...base(p)}>
      <rect x="2.5" y="6" width="19" height="12" rx="2.4" />
      <path d="M6.5 9.5h.01M10 9.5h.01M13.5 9.5h.01M17 9.5h.01M8 14.5h8" />
    </svg>
  ),
  Database: (p: P) => (
    <svg {...base(p)}>
      <ellipse cx="12" cy="6" rx="8" ry="3" />
      <path d="M4 6v12c0 1.66 3.58 3 8 3s8-1.34 8-3V6M4 12c0 1.66 3.58 3 8 3s8-1.34 8-3" />
    </svg>
  ),
  Sparkle: (p: P) => (
    <svg {...base(p)}>
      <path d="M12 3.5 13.7 9l5.5 1.7-5.5 1.8L12 18l-1.7-5.5L4.8 10.7 10.3 9 12 3.5Z" />
      <path d="M18.5 16.5l.7 2.1 2.1.7-2.1.7-.7 2.1-.7-2.1-2.1-.7 2.1-.7.7-2.1Z" />
    </svg>
  ),
  Layout: (p: P) => (
    <svg {...base(p)}>
      <rect x="3" y="4" width="18" height="16" rx="2.4" />
      <path d="M9 4v16M9 9.5h12" />
    </svg>
  ),
  Save: (p: P) => (
    <svg {...base(p)}>
      <path d="M4.5 6.5a2 2 0 0 1 2-2h9.6l3.4 3.4v9.6a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2v-11Z" />
      <path d="M8 4.5v4.8h6.5V4.5M7.5 19.5v-5h9v5" />
    </svg>
  )
}

export type IconName = keyof typeof Icon
