import { Camera, ChevronRight, Download, FileSpreadsheet, HeartPulse, ImagePlus, Import, Plus, Share2, ShieldCheck, Trash2, X } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { ConfirmDialog, EmptyState, Field, Modal } from '../components/UI'
import { compressImage, downloadFile, formatDateCN, readFileText, todayKey, uid } from '../lib/utils'
import { useApp } from '../store/AppStore'
import type { AppData, BodyEntry, WorkoutTemplate } from '../types'
import { APP_VERSION } from '../version'

function Toggle({ label, detail, value, onChange }: { label: string; detail: string; value: boolean; onChange: (value: boolean) => void }) {
  return <button className="setting-row" onClick={() => onChange(!value)} role="switch" aria-checked={value}>
    <span><strong>{label}</strong><small>{detail}</small></span>
    <i className={`switch ${value ? 'on' : ''}`}><b /></i>
  </button>
}

function BodyEntryForm({ initial, onClose }: { initial?: BodyEntry; onClose: () => void }) {
  const { saveBodyEntry } = useApp()
  const [draft, setDraft] = useState<BodyEntry>(() => initial ?? {
    id: uid('body'), date: todayKey(), weight: null, chest: null, waist: null, arm: null, thigh: null, note: '', photos: [],
  })
  const fileInput = useRef<HTMLInputElement>(null)
  const numberField = (key: 'weight' | 'chest' | 'waist' | 'arm' | 'thigh', label: string, unit: string) => (
    <label className="body-number"><span>{label}<small>{unit}</small></span>
      <input type="number" inputMode="decimal" min="0" step="0.1" placeholder="—" value={draft[key] ?? ''}
        onChange={(event) => setDraft((current) => ({ ...current, [key]: event.target.value === '' ? null : Math.max(0, +event.target.value) }))} />
    </label>
  )
  const addPhotos = async (files: FileList | null) => {
    if (!files) return
    const remaining = Math.max(0, 4 - draft.photos.length)
    const selected = Array.from(files).slice(0, remaining)
    const encoded: string[] = []
    for (const file of selected) {
      try { encoded.push(await compressImage(file)) } catch { /* 忽略无法读取的图片 */ }
    }
    if (encoded.length) setDraft((current) => ({ ...current, photos: [...current.photos, ...encoded].slice(0, 4) }))
  }
  return <Modal title="记录身体数据" onClose={onClose} wide>
    <div className="form-stack">
      <Field label="日期"><input type="date" value={draft.date} onChange={(event) => setDraft((current) => ({ ...current, date: event.target.value || todayKey() }))} /></Field>
      <div className="body-number-grid">{numberField('weight', '体重', 'kg')}{numberField('chest', '胸围', 'cm')}{numberField('waist', '腰围', 'cm')}{numberField('arm', '臂围', 'cm')}{numberField('thigh', '腿围', 'cm')}</div>
      <Field label="备注"><input value={draft.note} placeholder="状态、感受或目标" onChange={(event) => setDraft((current) => ({ ...current, note: event.target.value }))} /></Field>
      <div className="photo-section">
        <div className="photo-grid">{draft.photos.map((photo, index) => <span className="photo-tile" key={index}>
          <img src={photo} alt={`对比照片${index + 1}`} />
          <button onClick={() => setDraft((current) => ({ ...current, photos: current.photos.filter((_, i) => i !== index) }))} aria-label="删除照片"><X size={13} /></button>
        </span>)}
          {draft.photos.length < 4 && <button className="photo-add" onClick={() => fileInput.current?.click()}><ImagePlus size={20} /><span>对比照片</span></button>}
        </div>
        <p className="muted-text">照片仅保存在你自己的手机中，不做任何体态分析，最多 4 张。</p>
        <input ref={fileInput} type="file" accept="image/*" multiple hidden onChange={(event) => { void addPhotos(event.target.files); event.target.value = '' }} />
      </div>
      <button className="primary-button full-width" onClick={() => { saveBodyEntry(draft); onClose() }}>保存记录</button>
    </div>
  </Modal>
}

export function MyPage({ onClose }: { onClose: () => void }) {
  const { data, exercises, updateData, updateSettings, importData, saveTemplate } = useApp()
  const [editingEntry, setEditingEntry] = useState<BodyEntry | null>(null)
  const [bodyForm, setBodyForm] = useState(false)
  const [confirmAction, setConfirmAction] = useState<{ kind: 'restore'; payload: AppData } | { kind: 'clear' } | null>(null)
  const [message, setMessage] = useState('')
  const restoreInput = useRef<HTMLInputElement>(null)
  const templateInput = useRef<HTMLInputElement>(null)

  const sortedEntries = useMemo(() => [...data.bodyEntries].sort((a, b) => b.date.localeCompare(a.date)), [data.bodyEntries])
  const latestWeight = sortedEntries.find((entry) => entry.weight !== null)?.weight ?? null
  const backupAge = data.settings.lastBackupAt
    ? Math.floor((Date.now() - new Date(data.settings.lastBackupAt).getTime()) / 86400000)
    : null
  const backupDue = backupAge === null ? data.sessions.length > 0 : backupAge >= data.settings.backupReminderDays

  const notify = (text: string) => { setMessage(text); window.setTimeout(() => setMessage(''), 2600) }

  const exportBackup = () => {
    downloadFile(JSON.stringify({ app: 'yugan-training', ...data }, null, 2), `鱼干训练备份-${todayKey()}.json`)
    updateSettings({ lastBackupAt: new Date().toISOString() })
    notify('备份文件已下载，请妥善保存')
  }
  const restoreBackup = async (file: File) => {
    try {
      const parsed = JSON.parse(await readFileText(file)) as AppData
      if (parsed.version !== 1 || !Array.isArray(parsed.sessions)) throw new Error('bad')
      setConfirmAction({ kind: 'restore', payload: parsed })
    } catch { notify('备份文件无法识别，未做任何修改') }
  }
  const exportCsv = () => {
    const header = '日期,训练名称,动作,组数,重量kg,次数,RIR,热身组'
    const rows = data.sessions.flatMap((session) => session.exercises.flatMap((item) => {
      const name = exercises.find((exercise) => exercise.id === item.exerciseId)?.name ?? item.exerciseId
      return item.sets.map((set, index) => [localDateKeyCsv(session.endedAt), csvCell(session.name), csvCell(name), index + 1, set.weight, set.reps, set.rir ?? '', set.warmup ? '是' : '否'].join(','))
    }))
    downloadFile('﻿' + [header, ...rows].join('\n'), `鱼干训练记录-${todayKey()}.csv`, 'text/csv;charset=utf-8') // 前置 BOM 保证 Excel 正确识别中文
    notify(`已导出 ${rows.length} 行训练数据`)
  }
  const shareTemplate = (template: WorkoutTemplate) => {
    downloadFile(JSON.stringify({ kind: 'yugan-template', template }, null, 2), `训练模板-${template.name}.json`)
    notify(`模板“${template.name}”已导出，可直接发给训练搭子`)
  }
  const importTemplate = async (file: File) => {
    try {
      const parsed = JSON.parse(await readFileText(file)) as { kind?: string; template?: WorkoutTemplate }
      if (parsed.kind !== 'yugan-template' || !parsed.template?.name) throw new Error('bad')
      saveTemplate({ ...parsed.template, id: uid('template'), updatedAt: new Date().toISOString() })
      notify(`已导入模板“${parsed.template.name}”`)
    } catch { notify('模板文件无法识别，未做任何修改') }
  }

  return <div className="my-page">
    <header className="page-header my-header">
      <div><p className="eyebrow">PROFILE</p><h1>我的</h1></div>
      <button className="icon-button" onClick={onClose} aria-label="返回"><X size={21} /></button>
    </header>

    {backupDue && <div className="backup-reminder"><ShieldCheck size={18} /><p>{backupAge === null ? '你还没有备份过训练数据，建议先导出一份完整备份。' : `距离上次备份已经 ${backupAge} 天，建议导出一份新备份。`}</p><button onClick={exportBackup}>立即备份</button></div>}

    <section className="my-card">
      <h2>个人信息</h2>
      <Field label="称呼"><input value={data.settings.displayName} placeholder="例如：鱼干" onChange={(event) => updateSettings({ displayName: event.target.value })} /></Field>
    </section>

    <section className="my-card">
      <h2>训练设置</h2>
      <Toggle label="组间休息计时" detail="完成正式组后自动开始倒计时" value={data.settings.restTimerEnabled} onChange={(value) => updateSettings({ restTimerEnabled: value })} />
      <Toggle label="训练时保持屏幕常亮" detail="训练中防止手机自动锁屏" value={data.settings.keepScreenOn} onChange={(value) => updateSettings({ keepScreenOn: value })} />
      <Field label="备份提醒间隔（天）"><input type="number" min="1" max="90" value={data.settings.backupReminderDays} onChange={(event) => updateSettings({ backupReminderDays: Math.max(1, +event.target.value || 14) })} /></Field>
    </section>

    <section className="my-card">
      <div className="my-card-heading"><h2><HeartPulse size={18} /> 身体数据</h2><button className="icon-text-button" onClick={() => { setEditingEntry(null); setBodyForm(true) }}><Plus size={15} /> 记录</button></div>
      {latestWeight !== null && <p className="body-latest">最近体重 <strong>{latestWeight} kg</strong> · {formatDateCN(sortedEntries[0].date)}</p>}
      {sortedEntries.length ? <div className="body-entry-list">{sortedEntries.slice(0, 6).map((entry) => <button className="body-entry" key={entry.id} onClick={() => { setEditingEntry(entry); setBodyForm(true) }}>
        <span className="date-tile small"><strong>{new Date(`${entry.date}T12:00:00`).getDate()}</strong><small>{new Date(`${entry.date}T12:00:00`).getMonth() + 1}月</small></span>
        <span className="body-entry-main"><strong>{entry.weight !== null ? `${entry.weight} kg` : '围度记录'}</strong>
          <small>{[entry.chest && `胸${entry.chest}`, entry.waist && `腰${entry.waist}`, entry.arm && `臂${entry.arm}`, entry.thigh && `腿${entry.thigh}`].filter(Boolean).join(' · ') || '未填写围度'}{entry.photos.length ? ` · ${entry.photos.length}张照片` : ''}</small></span>
        <ChevronRight size={16} />
      </button>)}</div> : <EmptyState icon={<Camera size={24} />} title="还没有身体数据" detail="记录体重、围度和对比照片，只保存在你自己的手机中。" />}
    </section>

    <section className="my-card">
      <h2>数据与分享</h2>
      <button className="setting-row" onClick={exportBackup}><span><strong>导出完整备份</strong><small>包含训练记录、计划、身体数据与照片</small></span><Download size={18} /></button>
      <button className="setting-row" onClick={() => restoreInput.current?.click()}><span><strong>恢复备份</strong><small>换手机或误删后，用备份文件恢复</small></span><Import size={18} /></button>
      <button className="setting-row" onClick={exportCsv} disabled={!data.sessions.length}><span><strong>导出 Excel/CSV</strong><small>逐组训练数据，可用 Excel 打开</small></span><FileSpreadsheet size={18} /></button>
      <input ref={restoreInput} type="file" accept="application/json,.json" hidden onChange={(event) => { const file = event.target.files?.[0]; if (file) void restoreBackup(file); event.target.value = '' }} />
    </section>

    <section className="my-card">
      <div className="my-card-heading"><h2><Share2 size={18} /> 模板分享</h2><button className="icon-text-button" onClick={() => templateInput.current?.click()}><Import size={15} /> 导入</button></div>
      <p className="muted-text">导出的是模板文件，不包含你的任何训练记录；搭子导入后即可使用。</p>
      {data.templates.map((template) => <button className="setting-row" key={template.id} onClick={() => shareTemplate(template)}>
        <span><strong>{template.name}</strong><small>{template.exercises.length} 个动作</small></span><Download size={17} />
      </button>)}
      <input ref={templateInput} type="file" accept="application/json,.json" hidden onChange={(event) => { const file = event.target.files?.[0]; if (file) void importTemplate(file); event.target.value = '' }} />
    </section>

    <section className="my-card danger-zone">
      <h2>危险操作</h2>
      <button className="setting-row danger-text" onClick={() => setConfirmAction({ kind: 'clear' })}>
        <span><strong>清空训练记录</strong><small>请先导出备份</small></span><Trash2 size={17} />
      </button>
    </section>

    <p className="my-footer">鱼干训练 {APP_VERSION} · 数据只保存在本机，离线可用</p>
    {message && <div className="toast-message">{message}</div>}
    {bodyForm && <BodyEntryForm initial={editingEntry ?? undefined} onClose={() => setBodyForm(false)} />}
    {confirmAction?.kind === 'restore' && <ConfirmDialog title="恢复备份？" detail="恢复备份会覆盖当前手机里的全部数据（训练记录、计划、身体数据、照片与动作笔记），确定继续吗？" confirmLabel="覆盖并恢复" cancelLabel="取消" danger
      onConfirm={() => { importData(confirmAction.payload); notify('备份已恢复'); setConfirmAction(null) }}
      onCancel={() => setConfirmAction(null)} />}
    {confirmAction?.kind === 'clear' && <ConfirmDialog title="清空训练记录？" detail="会删除全部历史训练记录和未完成的训练草稿；训练计划、身体数据和动作笔记会保留。此操作不可撤销，建议先导出备份。" confirmLabel="清空训练记录" cancelLabel="取消" danger
      onConfirm={() => { updateData((current) => ({ ...current, sessions: [], draft: null })); notify('训练记录已清空'); setConfirmAction(null) }}
      onCancel={() => setConfirmAction(null)} />}
  </div>
}

const localDateKeyCsv = (value: string) => {
  const date = new Date(value)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
const csvCell = (value: string) => `"${value.replace(/"/g, '""')}"`
