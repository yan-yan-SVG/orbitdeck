import React, { useState } from 'react'
import type { AppState, AccentName, ViewMode } from '../types'
import { ACCENTS } from '../types'
import { Icon } from '../components/icons'
import { Segmented, Tooltip, Confirm } from '../components/ui'
import { Logo } from '../components/TitleBar'

export function SettingsPage({
  state,
  appInfo,
  onSettings,
  onExport,
  onImport,
  onBackup,
  onReset,
  onClearLogs,
  onShortcuts
}: {
  state: AppState
  appInfo: Record<string, any>
  onSettings: (patch: Partial<AppState['settings']>) => void
  onExport: (kind: 'json' | 'markdown' | 'csv-tasks' | 'csv-projects') => void
  onImport: () => void
  onBackup: () => void
  onReset: () => void
  onClearLogs: () => void
  onShortcuts: () => void
}) {
  const s = state.settings
  // 主进程按系统版本给出支持情况（Win10 为 false）；Web 预览无 appInfo，按「不干预」处理
  const micaUnsupported = appInfo?.micaSupported === false
  const [confirmReset, setConfirmReset] = useState(false)
  const [confirmLogs, setConfirmLogs] = useState(false)

  return (
    <div className="scroll-area p-6">
      <div className="max-w-[780px] mx-auto space-y-4 stagger">
        <div className="mb-5">
          <h2 className="t-title text-[16px] mb-1">设置</h2>
          <p className="text-[12.5px] t-mute">个性化外观、数据管理与快捷键</p>
        </div>

        {/* 外观 */}
        <Section icon={<Icon.Sun size={15} />} title="外观">
          <Row label="主题模式" desc="深色更适合长时间编码时的专注环境">
            <Segmented
              value={s.theme}
              onChange={(v) => onSettings({ theme: v })}
              options={[
                { value: 'dark' as const, label: '深色', icon: <Icon.Moon size={13} /> },
                { value: 'light' as const, label: '浅色', icon: <Icon.Sun size={13} /> }
              ]}
            />
          </Row>

          <Row label="强调色" desc="用于进度条、按钮、选中态等高亮元素">
            <div className="flex items-center gap-1.5 flex-wrap justify-end">
              {(Object.keys(ACCENTS) as AccentName[]).map((k) => (
                <Tooltip key={k} label={ACCENTS[k].label}>
                  <button
                    onClick={() => onSettings({ accent: k })}
                    className="w-7 h-7 rounded-[9px] transition-all hover:scale-110"
                    style={{
                      background: ACCENTS[k].hex,
                      boxShadow:
                        s.accent === k
                          ? `0 0 0 2px var(--bg-panel), 0 0 0 4px ${ACCENTS[k].hex}`
                          : 'none'
                    }}
                    aria-label={ACCENTS[k].label}
                  />
                </Tooltip>
              ))}
              <div className="relative ml-1">
                <input
                  type="color"
                  value={s.accentCustom}
                  onChange={(e) => onSettings({ accentCustom: e.target.value })}
                  className="absolute inset-0 opacity-0 cursor-pointer w-7 h-7"
                  title="自定义颜色"
                />
                <span
                  className="w-7 h-7 rounded-[9px] grid place-items-center pointer-events-none"
                  style={{
                    background: `conic-gradient(from 0deg, #f43f5e, #f59e0b, #10b981, #0ea5e9, #a855f7, #f43f5e)`
                  }}
                >
                  <Icon.Plus size={12} style={{ color: '#fff' }} />
                </span>
              </div>
            </div>
          </Row>

          <Row label="默认视图" desc="打开「全部项目」时使用的视图">
            <Segmented
              value={s.view}
              onChange={(v) => onSettings({ view: v as ViewMode })}
              options={[
                { value: 'grid' as const, label: '网格' },
                { value: 'list' as const, label: '列表' },
                { value: 'board' as const, label: '看板' },
                { value: 'timeline' as const, label: '时间线' }
              ]}
            />
          </Row>
        </Section>

        {/* 番茄钟 */}
        <Section icon={<Icon.Timer size={15} />} title="番茄钟">
          <Row label="专注时长" desc="一次专注的分钟数">
            <NumberInput
              value={s.pomodoro.work}
              onChange={(v) => onSettings({ pomodoro: { ...s.pomodoro, work: v } })}
              suffix="分钟"
            />
          </Row>
          <Row label="短休息" desc="每个番茄钟之间的休息">
            <NumberInput
              value={s.pomodoro.shortBreak}
              onChange={(v) => onSettings({ pomodoro: { ...s.pomodoro, shortBreak: v } })}
              suffix="分钟"
            />
          </Row>
          <Row label="长休息" desc="完成一轮后的长休息">
            <NumberInput
              value={s.pomodoro.longBreak}
              onChange={(v) => onSettings({ pomodoro: { ...s.pomodoro, longBreak: v } })}
              suffix="分钟"
            />
          </Row>
          <Row label="轮次数量" desc="多少个番茄钟后进入长休息">
            <NumberInput
              value={s.pomodoro.rounds}
              min={1}
              max={12}
              onChange={(v) => onSettings({ pomodoro: { ...s.pomodoro, rounds: v } })}
              suffix="个"
            />
          </Row>
        </Section>

        {/* 桌面集成 */}
        <Section icon={<Icon.Layers size={15} />} title="桌面集成">
          <Row
            label="全局快速记录"
            desc="在任何应用里按 Ctrl+Shift+A，直接唤起快速记录录入（默认关闭）"
          >
            <div className="flex items-center gap-3">
              <span className="kbd">Ctrl Shift A</span>
              <Toggle
                checked={!!s.globalQuickAdd}
                onChange={(v) => onSettings({ globalQuickAdd: v })}
              />
            </div>
          </Row>
          <Row label="开机自启" desc="登录 Windows 后静默启动到托盘，不弹窗口打扰">
            <Toggle
              checked={!!s.launchAtLogin}
              onChange={(v) => onSettings({ launchAtLogin: v })}
            />
          </Row>
          <Row
            label="窗口材质"
            desc={
              micaUnsupported
                ? '云母材质仅 Windows 11 支持，当前系统不可用，将保持默认背景'
                : 'Windows 11 云母（Mica）背景，让窗口与桌面融为一体'
            }
          >
            <Segmented
              value={s.windowMaterial || 'default'}
              onChange={(v) => onSettings({ windowMaterial: v as 'default' | 'mica' })}
              options={[
                { value: 'default' as const, label: '默认' },
                { value: 'mica' as const, label: '云母', disabled: micaUnsupported }
              ]}
            />
          </Row>
        </Section>

        {/* 数据 */}
        <Section icon={<Icon.Database size={15} />} title="数据管理">
          <Row label="自动备份" desc="每 6 小时自动备份一次，最多保留 30 份">
            <Toggle
              checked={s.autoBackup}
              onChange={(v) => onSettings({ autoBackup: v })}
            />
          </Row>
          <Row
            label="上次备份"
            desc={s.lastBackupAt ? new Date(s.lastBackupAt).toLocaleString('zh-CN') : '尚未备份'}
          >
            <button className="btn btn-outline !h-8" onClick={onBackup}>
              <Icon.Save size={13} />
              立即备份
            </button>
          </Row>
          <Row label="导出" desc="支持 JSON 备份、Markdown 报告、CSV 表格（可用 Excel 打开）">
            <div className="flex gap-1.5 flex-wrap justify-end">
              <button className="btn btn-outline !h-8" onClick={() => onExport('json')}>
                <Icon.Download size={13} />
                JSON
              </button>
              <button className="btn btn-outline !h-8" onClick={() => onExport('markdown')}>
                <Icon.Note size={13} />
                Markdown
              </button>
              <button className="btn btn-outline !h-8" onClick={() => onExport('csv-tasks')}>
                <Icon.Chart size={13} />
                任务 CSV
              </button>
              <button className="btn btn-outline !h-8" onClick={() => onExport('csv-projects')}>
                <Icon.Chart size={13} />
                项目 CSV
              </button>
            </div>
          </Row>
          <Row label="导入" desc="从 OrbitDeck JSON 备份恢复，可选择覆盖或合并">
            <button className="btn btn-outline !h-8" onClick={onImport}>
              <Icon.Upload size={13} />
              选择文件
            </button>
          </Row>
          <Row label="打开数据目录" desc="备份文件保存在应用数据目录的 backups 文件夹">
            <button
              className="btn btn-outline !h-8"
              onClick={() => appInfo?.dataPath && window.api?.app.revealPath(appInfo.dataPath)}
            >
              <Icon.Folder size={13} />
              打开
            </button>
          </Row>
        </Section>

        {/* 维护 */}
        <Section icon={<Icon.Settings size={15} />} title="维护">
          <Row label="清空动态日志" desc={`当前记录 ${state.logs.length} 条，仅清除历史，不影响项目与任务`}>
            <button className="btn btn-danger !h-8" onClick={() => setConfirmLogs(true)}>
              <Icon.Trash size={13} />
              清空日志
            </button>
          </Row>
          <Row label="重置所有数据" desc="清空全部项目、任务与设置，恢复到初始状态">
            <button className="btn btn-danger !h-8" onClick={() => setConfirmReset(true)}>
              <Icon.Alert size={13} />
              重置
            </button>
          </Row>
        </Section>

        {/* 关于 */}
        <Section icon={<Icon.Info size={15} />} title="关于">
          <div className="flex items-center gap-4 py-1">
            <Logo size={40} />
            <div className="flex-1">
              <div className="text-[15px] font-bold">OrbitDeck</div>
              <div className="text-[12px] t-mute">开发者项目指挥中心 · v{appInfo?.version || '1.0.0'}</div>
            </div>
            <button className="btn btn-outline !h-8" onClick={onShortcuts}>
              <Icon.Keyboard size={13} />
              快捷键
            </button>
          </div>
          <div className="grid grid-cols-4 gap-2 pt-2">
            <InfoCell label="Electron" value={appInfo?.electron || '—'} />
            <InfoCell label="Chromium" value={appInfo?.chrome || '—'} />
            <InfoCell label="Node.js" value={appInfo?.node || '—'} />
            <InfoCell label="系统" value={appInfo?.osVersion || '—'} />
          </div>
          <p className="text-[11px] t-mute leading-relaxed">
            数据完全存储在本机，不上传任何服务器。所有修改即时保存，关闭窗口不丢数据。
          </p>
        </Section>
      </div>

      <Confirm
        open={confirmLogs}
        title="清空动态日志？"
        message={`将删除全部 ${state.logs.length} 条历史动态记录。项目、任务与进度均不受影响，此操作不可撤销。`}
        confirmText="清空"
        danger
        onCancel={() => setConfirmLogs(false)}
        onConfirm={() => {
          onClearLogs()
          setConfirmLogs(false)
        }}
      />
      <Confirm
        open={confirmReset}
        title="重置所有数据？"
        message="将删除全部项目、任务、动态记录并恢复默认设置。建议先做一次备份，此操作不可撤销。"
        confirmText="确认重置"
        danger
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          onReset()
          setConfirmReset(false)
        }}
      />
    </div>
  )
}

/* ------------------------------------------------------------ 组件 */

function Section({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <section className="panel overflow-hidden">
      <div
        className="flex items-center gap-2 px-4 py-3 border-b"
        style={{ borderColor: 'var(--line)', background: 'var(--bg-panel-2)' }}
      >
        <span style={{ color: 'var(--accent-fg)' }}>{icon}</span>
        <h3 className="text-[13px] font-bold">{title}</h3>
      </div>
      <div className="divide-y" style={{ borderColor: 'var(--line)' }}>
        {children}
      </div>
    </section>
  )
}

function Row({
  label,
  desc,
  children
}: {
  label: string
  desc?: string
  children: React.ReactNode
}) {
  return (
    <div className="flex items-center gap-4 px-4 py-3">
      <div className="flex-1 min-w-0">
        <div className="text-[12.5px] font-semibold">{label}</div>
        {desc && <div className="text-[11.5px] t-mute mt-0.5 leading-relaxed">{desc}</div>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  )
}

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      onClick={() => onChange(!checked)}
      className="relative w-[42px] h-[24px] rounded-full transition-colors duration-200"
      style={{ background: checked ? 'var(--accent)' : 'var(--bg-active)' }}
      role="switch"
      aria-checked={checked}
    >
      <span
        className="absolute top-[3px] w-[18px] h-[18px] rounded-full bg-white transition-all duration-200 shadow-sm"
        style={{ left: checked ? 21 : 3 }}
      />
    </button>
  )
}

function NumberInput({
  value,
  onChange,
  suffix,
  min = 1,
  max = 180
}: {
  value: number
  onChange: (v: number) => void
  suffix?: string
  min?: number
  max?: number
}) {
  return (
    <div className="flex items-center gap-1.5">
      <input
        type="number"
        className="field !w-[74px] t-num text-center"
        value={value}
        min={min}
        max={max}
        onChange={(e) => onChange(Math.max(min, Math.min(max, Number(e.target.value) || min)))}
      />
      {suffix && <span className="text-[11.5px] t-mute">{suffix}</span>}
    </div>
  )
}

function InfoCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg px-3 py-2" style={{ background: 'var(--bg-panel-2)', border: '1px solid var(--line)' }}>
      <div className="text-[10px] t-mute">{label}</div>
      <div className="text-[12px] font-semibold t-num font-mono">{value}</div>
    </div>
  )
}
