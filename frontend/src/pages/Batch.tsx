import { Download, FileUp, Loader2, RotateCcw, Search } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { EmptyState, ErrorBanner, LabelBadge, Notice, PageHeader, Pagination, StatCard } from '../components/ui'
import { useI18n } from '../context/I18nContext'
import { cn, fmtNum } from '../lib'
import { api, ApiError } from '../services/api'
import type { BatchResponse, InspectResponse } from '../types/api'
import { AlertTriangle, CheckCircle2, ListChecks, SkipForward } from 'lucide-react'

const PAGE = 10

/** Escape for CSV and neutralise spreadsheet formula injection in text cells. */
const cell = (v: string) => {
  const s = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v
  return `"${s.replace(/"/g, '""')}"`
}
const exportCsv = (r: BatchResponse) => {
  const lines = ['row,headline,prediction,label,model_score', ...r.results.map((x) => [x.row, cell(x.headline), x.prediction, cell(x.label), x.score].join(','))]
  const url = URL.createObjectURL(new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a'); a.href = url; a.download = 'clickguard_results.csv'; a.click(); URL.revokeObjectURL(url)
}

export default function Batch() {
  const { t, locale } = useI18n()
  const fileRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [info, setInfo] = useState<InspectResponse | null>(null)
  const [column, setColumn] = useState('')
  const [save, setSave] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [res, setRes] = useState<BatchResponse | null>(null)
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<'all' | '0' | '1'>('all')
  const [page, setPage] = useState(1)

  const reset = () => { setFile(null); setInfo(null); setColumn(''); setRes(null); setError(null); setQ(''); setFilter('all'); setPage(1); if (fileRef.current) fileRef.current.value = '' }

  const pick = async (f: File | undefined) => {
    if (!f) return
    reset(); setFile(f); setBusy(true)
    try { const i = await api.inspectCsv(f); setInfo(i); setColumn(i.detected_column ?? '') }
    catch (e) { setFile(null); setError(e instanceof ApiError ? e.message : t('common.unknownError')) }
    finally { setBusy(false) }
  }
  const run = async () => {
    if (!file || !column) return
    setBusy(true); setError(null)
    try { setRes(await api.predictCsv(file, column, save)); setPage(1) }
    catch (e) { setError(e instanceof ApiError ? e.message : t('common.unknownError')) }
    finally { setBusy(false) }
  }

  const rows = useMemo(() => (res?.results ?? []).filter((r) => (filter === 'all' || String(r.prediction) === filter) && r.headline.toLowerCase().includes(q.trim().toLowerCase())), [res, q, filter])
  const pages = Math.max(1, Math.ceil(rows.length / PAGE))
  const view = rows.slice((page - 1) * PAGE, page * PAGE)

  return (
    <>
      <PageHeader title={t('ba.title')} sub={t('ba.sub')} action={res || info ? <button className="btn-secondary" onClick={reset}><RotateCcw size={16} />{t('ba.reset')}</button> : undefined} />
      {error && <ErrorBanner message={error} />}

      {!res && (
        <div className="card p-5">
          {!info ? (
            <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-slate-300 px-6 py-12 text-center transition hover:border-electric hover:bg-blue-50/40">
              {busy ? <Loader2 className="animate-spin text-electric" size={28} /> : <FileUp className="text-electric" size={28} />}
              <span className="font-semibold text-navy">{t('ba.drop')}</span><span className="text-sm text-slate-500">{t('ba.hint')}</span>
              <input ref={fileRef} type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => void pick(e.target.files?.[0])} />
            </label>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm"><span className="font-semibold text-navy">{info.filename}</span><span className="text-slate-500">{fmtNum(info.row_count, locale)} {t('ba.rows')}</span></div>
              <div className="max-w-sm">
                <label htmlFor="col" className="mb-1 block text-sm font-medium text-slate-700">{info.detected_column ? t('ba.column') : t('ba.pick')}</label>
                <select id="col" className="input" value={column} onChange={(e) => setColumn(e.target.value)}>
                  {!column && <option value="">—</option>}
                  {info.columns.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                {info.detected_column && column === info.detected_column && <p className="mt-1 text-xs text-emerald-600">{t('ba.detected')}</p>}
              </div>
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-sm"><thead className="bg-slate-50"><tr>{info.columns.map((c) => <th key={c} className={cn('th', c === column && 'text-electric')}>{c}</th>)}</tr></thead>
                  <tbody>{info.preview.map((r, i) => <tr key={i} className="border-t border-slate-100">{info.columns.map((c) => <td key={c} className={cn('td max-w-xs truncate', c === column && 'bg-blue-50/50')}>{r[c]}</td>)}</tr>)}</tbody></table>
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" checked={save} onChange={(e) => setSave(e.target.checked)} className="h-4 w-4 accent-electric" />{t('ba.save')}</label>
              <button className="btn-primary" disabled={!column || busy} onClick={() => void run()}>{busy ? <Loader2 size={16} className="animate-spin" /> : <ListChecks size={16} />}{t('ba.run')}</button>
            </div>
          )}
        </div>
      )}

      {res && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label={t('ba.total')} value={fmtNum(res.total_rows, locale)} icon={<ListChecks size={22} />} />
            <StatCard label={t('common.clickbait').split(' (')[0]} value={fmtNum(res.clickbait_count, locale)} icon={<AlertTriangle size={22} />} tone="orange" />
            <StatCard label={t('common.nonClickbait')} value={fmtNum(res.non_clickbait_count, locale)} icon={<CheckCircle2 size={22} />} tone="green" />
            <StatCard label={t('ba.skipped')} value={fmtNum(res.skipped_count, locale)} icon={<SkipForward size={22} />} tone="violet" />
          </div>
          {res.skipped_count > 0 && (
            <Notice tone="amber">
              <b>{t('ba.skipped.t')}</b> — {t('ba.skipped.d')}
              <ul className="mt-2 max-h-40 space-y-0.5 overflow-auto text-xs">{res.skipped.slice(0, 200).map((s) => <li key={s.row}>{t('common.row')} {s.row}: {s.reason}{s.value ? ` — “${s.value}”` : ''}</li>)}</ul>
              {res.skipped.length > 200 && <p className="mt-1 text-xs">… +{res.skipped.length - 200}</p>}
            </Notice>
          )}
          <div className="card overflow-hidden">
            <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
              <div className="relative min-w-48 flex-1"><Search size={16} className="pointer-events-none absolute start-3 top-3 text-slate-400" /><input className="input ps-9" placeholder={t('ba.filter')} value={q} onChange={(e) => { setQ(e.target.value); setPage(1) }} aria-label={t('common.search')} /></div>
              <select className="input !w-auto" value={filter} onChange={(e) => { setFilter(e.target.value as 'all' | '0' | '1'); setPage(1) }} aria-label={t('common.prediction')}>
                <option value="all">{t('common.all')}</option><option value="1">{t('common.clickbait').split(' (')[0]}</option><option value="0">{t('common.nonClickbait')}</option>
              </select>
              <button className="btn-secondary" onClick={() => exportCsv(res)} disabled={!res.results.length}><Download size={16} />{t('common.export')}</button>
            </div>
            {view.length ? (
              <div className="overflow-x-auto"><table className="w-full"><thead className="bg-slate-50"><tr><th className="th w-16">#</th><th className="th">{t('common.headline')}</th><th className="th">{t('common.prediction')}</th><th className="th">{t('common.score')}</th></tr></thead>
                <tbody>{view.map((r) => <tr key={r.row} className="border-t border-slate-100 hover:bg-slate-50/60"><td className="td text-slate-400">{r.row}</td><td className="td" dir="auto">{r.headline}</td><td className="td"><LabelBadge prediction={r.prediction} /></td><td className="td font-mono text-xs" dir="ltr">{r.score.toFixed(3)}</td></tr>)}</tbody></table></div>
            ) : <EmptyState title={t('ba.none')} />}
            <Pagination page={page} pages={pages} total={rows.length} onPage={setPage} />
          </div>
        </>
      )}
    </>
  )
}
