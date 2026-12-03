import { ArrowDown, ArrowUp, Search, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { ConfirmDialog, EmptyState, ErrorBanner, LabelBadge, PageHeader, Pagination, Spinner } from '../components/ui'
import { useI18n } from '../context/I18nContext'
import { useAsync, useDebounced } from '../hooks/useAsync'
import { cn, fmtDate } from '../lib'
import { api, ApiError } from '../services/api'
import type { Key } from '../i18n/en'

type Sort = 'created_at' | 'headline' | 'label' | 'score'
const COLS: { key: Sort; label: Key }[] = [{ key: 'headline', label: 'common.headline' }, { key: 'label', label: 'common.prediction' }, { key: 'score', label: 'common.score' }, { key: 'created_at', label: 'common.date' }]

export default function HistoryPage() {
  const { t, locale } = useI18n()
  const [page, setPage] = useState(1)
  const [q, setQ] = useState('')
  const [label, setLabel] = useState('')
  const [sort, setSort] = useState<Sort>('created_at')
  const [order, setOrder] = useState<'asc' | 'desc'>('desc')
  const [confirmClear, setConfirmClear] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const dq = useDebounced(q)
  useEffect(() => setPage(1), [dq, label, sort, order])
  const { data, error, loading, reload } = useAsync(() => api.history({ page, page_size: 10, q: dq, label, sort, order }), [page, dq, label, sort, order])

  const toggle = (k: Sort) => { if (k === sort) setOrder(order === 'asc' ? 'desc' : 'asc'); else { setSort(k); setOrder(k === 'headline' ? 'asc' : 'desc') } }
  const act = async (fn: () => Promise<unknown>, msg: string) => {
    setActionError(null)
    try { await fn(); setToast(msg); reload() } catch (e) { setActionError(e instanceof ApiError ? e.message : t('common.unknownError')) }
  }
  useEffect(() => { if (!toast) return; const h = setTimeout(() => setToast(null), 3000); return () => clearTimeout(h) }, [toast])

  const filtering = !!dq || label !== ''
  return (
    <>
      <PageHeader title={t('hi.title')} sub={t('hi.sub')} action={<button className="btn-secondary text-rose-600" disabled={!data?.total && !filtering} onClick={() => setConfirmClear(true)}><Trash2 size={16} />{t('hi.clear')}</button>} />
      {toast && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800">{toast}</div>}
      {actionError && <ErrorBanner message={actionError} />}
      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
          <div className="relative min-w-48 flex-1"><Search size={16} className="pointer-events-none absolute start-3 top-3 text-slate-400" /><input className="input ps-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('hi.search')} aria-label={t('common.search')} /></div>
          <select className="input !w-auto" value={label} onChange={(e) => setLabel(e.target.value)} aria-label={t('common.prediction')}>
            <option value="">{t('common.all')}</option><option value="1">{t('common.clickbait').split(' (')[0]}</option><option value="0">{t('common.nonClickbait')}</option>
          </select>
        </div>
        {error ? <div className="p-4"><ErrorBanner message={error} onRetry={reload} /></div>
          : loading && !data ? <Spinner label={t('common.loading')} />
          : data && data.items.length ? (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-slate-50"><tr>
                  {COLS.map((c) => <th key={c.key} className="th" aria-sort={sort === c.key ? (order === 'asc' ? 'ascending' : 'descending') : 'none'}>
                    <button className={cn('inline-flex items-center gap-1 uppercase', sort === c.key && 'text-electric')} onClick={() => toggle(c.key)}>{t(c.label)}{sort === c.key && (order === 'asc' ? <ArrowUp size={12} /> : <ArrowDown size={12} />)}</button></th>)}
                  <th className="th">{t('common.model')} · {t('hi.source')}</th><th className="th"><span className="sr-only">{t('common.delete')}</span></th>
                </tr></thead>
                <tbody>{data.items.map((i) => (
                  <tr key={i.id} className="border-t border-slate-100 hover:bg-slate-50/60">
                    <td className="td max-w-md" dir="auto">{i.headline}</td><td className="td"><LabelBadge prediction={i.prediction} /></td>
                    <td className="td font-mono text-xs" dir="ltr">{i.score.toFixed(3)}</td><td className="td whitespace-nowrap text-slate-500">{fmtDate(i.created_at, locale)}</td>
                    <td className="td text-xs text-slate-500">{i.model_name} · {i.source === 'batch' ? t('hi.batch') : t('hi.single')}</td>
                    <td className="td"><button aria-label={`${t('common.delete')}: ${i.headline}`} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600" onClick={() => void act(() => api.deleteHistoryItem(i.id), t('hi.deleted'))}><Trash2 size={16} /></button></td>
                  </tr>))}</tbody>
              </table>
            </div>
          ) : <EmptyState title={filtering ? t('hi.noMatch') : t('hi.empty.t')} description={filtering ? undefined : t('hi.empty.d')} />}
        {data && data.total > 0 && <Pagination page={data.page} pages={data.pages} total={data.total} onPage={setPage} />}
      </div>
      <ConfirmDialog open={confirmClear} title={t('hi.clear.t')} description={t('hi.clear.d')} confirmLabel={t('hi.clear')} onCancel={() => setConfirmClear(false)}
        onConfirm={() => { setConfirmClear(false); void act(() => api.clearHistory(), t('hi.cleared')) }} />
    </>
  )
}
