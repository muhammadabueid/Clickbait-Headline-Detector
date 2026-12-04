import { Eraser, Info, Loader2, ScanSearch } from 'lucide-react'
import { useState } from 'react'
import { ErrorBanner, LabelBadge, PageHeader } from '../components/ui'
import { useI18n } from '../context/I18nContext'
import { cn, fmtDate } from '../lib'
import { api, ApiError } from '../services/api'
import type { PredictionResult } from '../types/api'

const MAX = 500

export default function Analyze() {
  const { t, locale } = useI18n()
  const [text, setText] = useState('')
  const [save, setSave] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [res, setRes] = useState<PredictionResult | null>(null)

  const submit = async () => {
    setError(null)
    if (!text.trim()) return setFieldError(t('an.empty'))
    if (text.length > MAX) return setFieldError(t('an.tooLong'))
    setFieldError(null); setBusy(true)
    try { setRes(await api.predict(text, save)) }
    catch (e) { setRes(null); setError(e instanceof ApiError ? e.message : t('common.unknownError')) }
    finally { setBusy(false) }
  }
  const clear = () => { setText(''); setRes(null); setError(null); setFieldError(null) }
  const cb = res?.prediction === 1

  return (
    <>
      <PageHeader title={t('an.title')} sub={t('an.sub')} />
      <div className="grid gap-6 lg:grid-cols-5">
        <section className="card p-5 lg:col-span-3">
          <label htmlFor="headline" className="sr-only">{t('common.headline')}</label>
          <textarea id="headline" dir="auto" rows={5} value={text} maxLength={MAX + 100} placeholder={t('an.placeholder')} aria-invalid={!!fieldError}
            onChange={(e) => { setText(e.target.value); setFieldError(null) }}
            onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') void submit() }}
            className={cn('input resize-y text-base', fieldError && 'border-rose-400')} />
          <div className="mt-2 flex items-center justify-between text-xs">
            {fieldError ? <span className="text-rose-600" role="alert">{fieldError}</span> : <span />}
            <span className={cn(text.length > MAX ? 'text-rose-600' : 'text-slate-400')}>{text.length} / {MAX} {t('an.chars')}</span>
          </div>
          <label className="mt-3 flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" checked={save} onChange={(e) => setSave(e.target.checked)} className="h-4 w-4 accent-electric" />{t('an.save')}</label>
          <div className="mt-4 flex gap-3">
            <button className="btn-primary" onClick={() => void submit()} disabled={busy}>{busy ? <><Loader2 size={16} className="animate-spin" />{t('an.analyzing')}</> : <><ScanSearch size={16} />{t('an.analyze')}</>}</button>
            <button className="btn-secondary" onClick={clear} disabled={busy || (!text && !res)}><Eraser size={16} />{t('an.clear')}</button>
          </div>
          {error && <div className="mt-4"><ErrorBanner message={error} onRetry={() => void submit()} /></div>}
        </section>

        <section className="lg:col-span-2" aria-live="polite">
          {res ? (
            <div className="card overflow-hidden">
              <div className={cn('p-5 text-white', cb ? 'bg-gradient-to-br from-orange-500 to-rose-600' : 'bg-gradient-to-br from-emerald-500 to-electric')}>
                <div className="text-xs font-semibold uppercase tracking-widest opacity-80">{t('an.result')}</div>
                <div className="mt-1 text-2xl font-bold">{cb ? t('common.clickbait').split(' (')[0] : t('common.nonClickbait')}</div>
                <p className="mt-2 text-sm opacity-95">{cb ? t('an.cb.msg') : t('an.ncb.msg')}</p>
              </div>
              <div className="space-y-4 p-5 text-sm">
                <blockquote dir="auto" className="rounded-lg bg-slate-50 p-3 text-slate-700">“{res.headline}”</blockquote>
                <dl className="grid grid-cols-2 gap-3">
                  <div><dt className="text-xs text-slate-500">{t('common.prediction')}</dt><dd className="mt-0.5"><LabelBadge prediction={res.prediction} /></dd></div>
                  <div><dt className="text-xs text-slate-500">{t('common.model')}</dt><dd className="font-medium">{res.model_name}</dd></div>
                  <div><dt className="text-xs text-slate-500">{t('common.confidence')}</dt><dd className="font-mono text-lg font-semibold text-navy" dir="ltr">{res.confidence.toFixed(2)}%</dd></div>
                  <div><dt className="text-xs text-slate-500">{t('an.at')}</dt><dd className="font-medium">{fmtDate(res.created_at, locale)}</dd></div>
                </dl>
                <div>
                  <div className="mb-1.5 text-xs font-semibold text-slate-500">{t('an.terms')}</div>
                  {res.top_terms.length ? <div className="flex flex-wrap gap-1.5">{res.top_terms.map((x) => <span key={x.term} dir="ltr" className={cn('rounded-md px-2 py-0.5 text-xs font-medium', cb ? 'bg-orange-50 text-orange-700' : 'bg-emerald-50 text-emerald-700')}>{x.term}</span>)}</div> : <span className="text-xs text-slate-400">{t('an.terms.none')}</span>}
                </div>
                <div className="flex gap-2 rounded-lg bg-blue-50 p-3 text-xs text-blue-900"><Info size={16} className="mt-0.5 shrink-0" /><div><b>{t('an.confidence.t')}.</b> {t('an.confidence.d')}</div></div>
                <p className="text-xs text-slate-400">{t('an.limit')}</p>
              </div>
            </div>
          ) : (
            <div className="card grid h-full min-h-48 place-items-center p-8 text-center text-sm text-slate-400"><div><ScanSearch className="mx-auto mb-2" size={28} />{t('an.sub')}</div></div>
          )}
        </section>
      </div>
    </>
  )
}
