import React, { useState, useEffect, useMemo } from 'react'
import type { Project, Priority, ProjectStatus, ProjectLink } from '../types'
import { STATUS_META, PRIORITY_META, PROJECT_COLORS, STACK_PRESETS, DEFAULT_TAGS } from '../types'
import { Icon } from './icons'
import { Modal } from './ui'
import { todayKey, formatDate } from '../lib/utils'

function Field({
  label,
  children,
  hint,
  span
}: {
  label: string
  children: React.ReactNode
  hint?: string
  span?: number
}) {
  return (
    <div className={span === 2 ? 'col-span-2' : ''}>
      <label className="t-label block mb-1.5">{label}</label>
      {children}
      {hint && <p className="text-[11px] t-mute mt-1">{hint}</p>}
    </div>
  )
}

export function ProjectForm({
  open,
  project,
  onClose,
  onSave,
  onDelete,
  onDuplicate,
  onReveal
}: {
  open: boolean
  project: Project
  onClose: () => void
  onSave: (patch: Partial<Project>) => void
  onDelete?: () => void
  onDuplicate?: () => void
  onReveal?: () => void
}) {
  const [draft, setDraft] = useState<Project>(project)
  const [tagInput, setTagInput] = useState('')
  const [stackInput, setStackInput] = useState('')
  const [tab, setTab] = useState<'basic' | 'detail' | 'links'>('basic')

  useEffect(() => {
    if (open) {
      setDraft(project)
      setTagInput('')
      setStackInput('')
      setTab('basic')
    }
  }, [open, project])

  const set = <K extends keyof Project>(key: K, value: Project[K]) =>
    setDraft((d) => ({ ...d, [key]: value }))

  const availableTags = useMemo(() => {
    const all = new Set([...DEFAULT_TAGS, ...draft.tags])
    return Array.from(all)
  }, [draft.tags])

  const submit = () => {
    onSave({
      name: draft.name.trim() || '未命名项目',
      summary: draft.summary.trim(),
      description: draft.description,
      status: draft.status,
      priority: draft.priority,
      color: draft.color,
      progress: draft.progress,
      tags: draft.tags,
      stack: draft.stack,
      links: draft.links,
      path: draft.path,
      repoUrl: draft.repoUrl.trim(),
      demoUrl: draft.demoUrl.trim(),
      startDate: draft.startDate,
      dueDate: draft.dueDate,
      estimateHours: Number(draft.estimateHours) || 0,
      loggedHours: Number(draft.loggedHours) || 0,
      completedAt: draft.status === 'done' ? draft.completedAt || new Date().toISOString() : null
    })
    onClose()
  }

  const addTag = (t: string) => {
    const v = t.trim()
    if (!v || draft.tags.includes(v)) return
    set('tags', [...draft.tags, v])
    setTagInput('')
  }

  const addStack = (v: string) => {
    const s = v.trim()
    if (!s || draft.stack.includes(s)) return
    set('stack', [...draft.stack, s])
    setStackInput('')
  }

  const addLink = () =>
    set('links', [...draft.links, { id: `lnk_${Date.now()}`, label: '链接', url: '' }])

  const updateLink = (id: string, patch: Partial<ProjectLink>) =>
    set('links', draft.links.map((l) => (l.id === id ? { ...l, ...patch } : l)))

  const removeLink = (id: string) => set('links', draft.links.filter((l) => l.id !== id))

  return (
    <Modal
      open={open}
      onClose={onClose}
      width={720}
      title={project.name === '未命名项目' ? '新建项目' : '项目设置'}
      subtitle="配置项目信息、进度与链接"
      icon={<Icon.Layers size={18} />}
      footer={
        <>
          {onDelete && (
            <button
              className="btn btn-danger mr-auto"
              onClick={() => {
                onDelete()
                onClose()
              }}
            >
              <Icon.Trash size={14} />
              删除项目
            </button>
          )}
          {onDuplicate && (
            <button className="btn btn-outline mr-auto" onClick={onDuplicate}>
              <Icon.Copy size={14} />
              创建副本
            </button>
          )}
          <button className="btn btn-ghost" onClick={onClose}>
            取消
          </button>
          <button className="btn btn-primary" onClick={submit}>
            <Icon.Save size={14} />
            保存
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {/* Tab 切换 */}
        <div
          className="inline-flex items-center gap-0.5 p-0.5 rounded-[10px]"
          style={{ background: 'var(--bg-hover)' }}
        >
          {([
            ['basic', '基本信息'],
            ['detail', '进度与标签'],
            ['links', '链接与路径']
          ] as const).map(([k, label]) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className="h-7 px-3 rounded-lg text-[12px] font-semibold transition-all"
              style={{
                background: tab === k ? 'var(--bg-panel)' : 'transparent',
                color: tab === k ? 'var(--text)' : 'var(--text-3)'
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'basic' && (
          <div className="grid grid-cols-2 gap-x-4 gap-y-3.5 animate-fade-in">
            <Field label="项目名称" span={2}>
              <input
                className="field"
                value={draft.name}
                onChange={(e) => set('name', e.target.value)}
                placeholder="例如：OrbitDeck 项目指挥中心"
                autoFocus
              />
            </Field>

            <Field label="一句话简介" span={2} hint="用一句话说清这个项目是做什么的">
              <input
                className="field"
                value={draft.summary}
                onChange={(e) => set('summary', e.target.value)}
                placeholder="个人项目全栈开发管理工具"
              />
            </Field>

            <Field label="状态">
              <div className="grid grid-cols-3 gap-1.5">
                {(Object.keys(STATUS_META) as ProjectStatus[]).map((s) => (
                  <button
                    key={s}
                    onClick={() => set('status', s)}
                    className="h-[36px] rounded-[10px] text-[11.5px] font-semibold transition-all border flex items-center justify-center gap-1.5"
                    style={{
                      background: draft.status === s ? STATUS_META[s].bg : 'var(--bg-base)',
                      borderColor: draft.status === s ? STATUS_META[s].border : 'var(--line)',
                      color: draft.status === s ? STATUS_META[s].text.split(' ')[1] : 'var(--text-3)'
                    }}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${STATUS_META[s].dot}`} />
                    {STATUS_META[s].label}
                  </button>
                ))}
              </div>
            </Field>

            <Field label="优先级">
              <div className="grid grid-cols-4 gap-1.5">
                {(Object.keys(PRIORITY_META) as Priority[]).map((p) => (
                  <button
                    key={p}
                    onClick={() => set('priority', p)}
                    className="h-[36px] rounded-[10px] text-[11.5px] font-semibold transition-all border"
                    style={{
                      // bg/text 是 Tailwind class，拼进 style 无效 —— 用 META 的 color 原值
                      background: draft.priority === p ? `color-mix(in srgb, ${PRIORITY_META[p].color} 14%, transparent)` : 'var(--bg-base)',
                      borderColor: draft.priority === p ? `color-mix(in srgb, ${PRIORITY_META[p].color} 34%, transparent)` : 'var(--line)',
                      color: draft.priority === p ? PRIORITY_META[p].color : 'var(--text-3)'
                    }}
                  >
                    {PRIORITY_META[p].label}
                  </button>
                ))}
              </div>
            </Field>

            <Field label="标识色" span={2}>
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                {PROJECT_COLORS.map((c) => (
                  <button
                    key={c}
                    onClick={() => set('color', c)}
                    className="w-7 h-7 rounded-[9px] transition-all hover:scale-110 grid place-items-center"
                    style={{
                      background: c,
                      boxShadow: draft.color === c ? `0 0 0 2px var(--bg-panel), 0 0 0 4px ${c}` : 'none'
                    }}
                    aria-label={c}
                  >
                    {draft.color === c && <Icon.Check size={13} style={{ color: '#fff' }} />}
                  </button>
                ))}
              </div>
            </Field>

            <Field label="开始日期">
              <input
                type="date"
                className="field"
                value={draft.startDate || ''}
                onChange={(e) => set('startDate', e.target.value || null)}
              />
            </Field>

            <Field label="截止日期" hint={draft.dueDate ? `剩余 ${daysLeft(draft.dueDate)}` : '不设置则按需估算'}>
              <input
                type="date"
                className="field"
                value={draft.dueDate || ''}
                min={todayKey()}
                onChange={(e) => set('dueDate', e.target.value || null)}
              />
            </Field>

            <Field label="详细描述" span={2}>
              <textarea
                className="field"
                rows={4}
                value={draft.description}
                onChange={(e) => set('description', e.target.value)}
                placeholder="项目目标、技术方案、待解决问题…"
              />
            </Field>
          </div>
        )}

        {tab === 'detail' && (
          <div className="space-y-4 animate-fade-in">
            <Field label={`当前进度　${draft.progress}%`}>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={draft.progress}
                  onChange={(e) => set('progress', Number(e.target.value))}
                  className="flex-1 h-1.5 cursor-pointer"
                  style={{ accentColor: draft.color }}
                />
                <input
                  type="number"
                  className="field !w-[68px] t-num"
                  min={0}
                  max={100}
                  value={draft.progress}
                  onChange={(e) => set('progress', Math.max(0, Math.min(100, Number(e.target.value))))}
                />
              </div>
              <div className="flex gap-1.5 mt-2">
                {[0, 25, 50, 75, 100].map((v) => (
                  <button
                    key={v}
                    onClick={() => set('progress', v)}
                    className="chip flex-1 justify-center hover:opacity-80"
                    style={{
                      color: draft.progress === v ? draft.color : undefined,
                      borderColor: draft.progress === v ? draft.color : undefined
                    }}
                  >
                    {v}%
                  </button>
                ))}
              </div>
            </Field>

            <div className="grid grid-cols-2 gap-x-4">
              <Field label="预估工时（小时）">
                <input
                  type="number"
                  min={0}
                  step={0.5}
                  className="field t-num"
                  value={draft.estimateHours || ''}
                  onChange={(e) => set('estimateHours', Number(e.target.value))}
                  placeholder="0"
                />
              </Field>
              <Field label="已投入工时（小时）">
                <input
                  type="number"
                  min={0}
                  step={0.5}
                  className="field t-num"
                  value={draft.loggedHours || ''}
                  onChange={(e) => set('loggedHours', Number(e.target.value))}
                  placeholder="0"
                />
              </Field>
            </div>

            <Field label="技术栈">
              <div className="flex flex-wrap gap-1.5 mb-2">
                {draft.stack.map((s) => (
                  <span key={s} className="chip" style={{ color: draft.color, borderColor: `color-mix(in srgb, ${draft.color} 30%, transparent)` }}>
                    {s}
                    <button onClick={() => set('stack', draft.stack.filter((x) => x !== s))} className="opacity-60 hover:opacity-100">
                      <Icon.X size={9} />
                    </button>
                  </span>
                ))}
                {!draft.stack.length && <span className="text-[11.5px] t-mute">未添加技术栈</span>}
              </div>
              <input
                className="field"
                value={stackInput}
                onChange={(e) => setStackInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    addStack(stackInput)
                  }
                }}
                placeholder="输入后回车添加，如：React + TypeScript"
              />
              <div className="flex flex-wrap gap-1 mt-2">
                {STACK_PRESETS.filter((s) => !draft.stack.includes(s)).slice(0, 14).map((s) => (
                  <button key={s} onClick={() => addStack(s)} className="chip hover:opacity-70">
                    + {s}
                  </button>
                ))}
              </div>
            </Field>

            <Field label="标签">
              <div className="flex flex-wrap gap-1.5 mb-2">
                {draft.tags.map((t) => (
                  <span key={t} className="chip">
                    <Icon.Tag size={10} />
                    {t}
                    <button onClick={() => set('tags', draft.tags.filter((x) => x !== t))} className="opacity-60 hover:opacity-100">
                      <Icon.X size={9} />
                    </button>
                  </span>
                ))}
                {!draft.tags.length && <span className="text-[11.5px] t-mute">未添加标签</span>}
              </div>
              <input
                className="field"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    addTag(tagInput)
                  }
                }}
                placeholder="输入后回车添加标签"
              />
              <div className="flex flex-wrap gap-1 mt-2">
                {availableTags.filter((t) => !draft.tags.includes(t)).slice(0, 12).map((t) => (
                  <button key={t} onClick={() => addTag(t)} className="chip hover:opacity-70">
                    + {t}
                  </button>
                ))}
              </div>
            </Field>
          </div>
        )}

        {tab === 'links' && (
          <div className="space-y-4 animate-fade-in">
            <Field label="本地项目路径" hint="点击右侧按钮直接在文件管理器中打开">
              <div className="flex gap-2">
                <input
                  className="field font-mono !text-[12px]"
                  value={draft.path}
                  onChange={(e) => set('path', e.target.value)}
                  placeholder="D:\projects\my-app"
                />
                {onReveal && draft.path && (
                  <button className="btn btn-outline shrink-0" onClick={onReveal} title="在文件夹中打开">
                    <Icon.Folder size={14} />
                  </button>
                )}
              </div>
            </Field>

            <Field label="仓库地址">
              <input
                className="field"
                value={draft.repoUrl}
                onChange={(e) => set('repoUrl', e.target.value)}
                placeholder="https://github.com/you/project"
              />
            </Field>

            <Field label="演示 / 线上地址">
              <input
                className="field"
                value={draft.demoUrl}
                onChange={(e) => set('demoUrl', e.target.value)}
                placeholder="https://your-demo.vercel.app"
              />
            </Field>

            <Field label="自定义链接">
              <div className="space-y-2">
                {draft.links.map((l) => (
                  <div key={l.id} className="flex gap-2">
                    <input
                      className="field !w-[120px]"
                      value={l.label}
                      onChange={(e) => updateLink(l.id, { label: e.target.value })}
                      placeholder="名称"
                    />
                    <input
                      className="field font-mono !text-[12px]"
                      value={l.url}
                      onChange={(e) => updateLink(l.id, { url: e.target.value })}
                      placeholder="https://"
                    />
                    <button
                      className="btn btn-danger shrink-0 !px-2.5"
                      onClick={() => removeLink(l.id)}
                    >
                      <Icon.X size={14} />
                    </button>
                  </div>
                ))}
                <button className="btn btn-outline w-full" onClick={addLink}>
                  <Icon.Plus size={14} />
                  添加链接
                </button>
              </div>
            </Field>
          </div>
        )}
      </div>
    </Modal>
  )
}

function daysLeft(due: string): string {
  const d = new Date(due)
  const diff = Math.round(
    (new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() -
      new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()).getTime()) /
      86400000
  )
  if (diff < 0) return `已逾期 ${Math.abs(diff)} 天`
  if (diff === 0) return '今天截止'
  return `还剩 ${diff} 天`
}
