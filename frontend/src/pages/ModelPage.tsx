import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ErrorBanner, Notice, PageHeader, Spinner } from '../components/ui'
import { useI18n } from '../context/I18nContext'
import { useAsync } from '../hooks/useAsync'
import { cn, fmtDate, fmtNum, pct } from '../lib'
import { api } from '../services/api'
import type { Key } from '../i18n/en'

const M: { k: 'accuracy' | 'precision' | 'recall' | 'f1'; label: Key; color: string }[] = [
  { k: 'accuracy', label: 'common.accuracy', color: '#2563EB' }, { k: 'precision', label: 'common.precision', color: '#06B6D4' },
  { k: 'recall', label: 'common.recall', color: '#7C3AED' }, { k: 'f1', label: 'common.f1', color: '#0B1220' },
]

export default function ModelPage() {
  const { t, locale } = useI18n()
  const { data, error, reload } = useAsync(api.modelInfo, [])
  if (error) return <><PageHeader title={t('mo.title')} /><ErrorBanner message={error} onRetry={reload} /></>
  if (!data) return <Spinner label={t('common.loading')} />
  const { artifact: a, notebook_reported: rep, measured, dataset, methodology } = data
  const chosen = rep?.comparison.find((m) => m.model === rep.selected_model)
  const rows = (v: { accuracy: number; precision: number; recall: number; f1: number }) => (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">{M.map((m) => <div key={m.k} className="rounded-xl bg-slate-50 p-3"><dt className="text-xs text-slate-500">{t(m.label)}</dt><dd className="text-xl font-bold text-navy">{pct(v[m.k])}</dd></div>)}</dl>
  )
  return (
    <>
      <PageHeader title={t('mo.title')} sub={t('mo.sub')} />
      <Notice tone={a.provenance.verified_original ? 'green' : 'amber'}>{a.provenance.verified_original ? t('mo.prov.ok') : t('mo.prov.warn')}</Notice>

      <section className="card p-5">
        <h2 className="mb-3 font-semibold text-navy">{t('mo.artifact')}</h2>
        <dl className="grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
          {([['mo.file', a.artifact_file], ['mo.classifier', `${a.classifier ?? '—'} (${a.model_name ?? '—'})`], ['mo.sk', `${a.serialized_sklearn_version ?? '?'} / ${a.installed_sklearn_version}`], ['mo.vocab', a.vocabulary_size ? fmtNum(a.vocabulary_size, locale) : '—']] as [Key, string][]).map(([k, v]) => <div key={k}><dt className="text-xs text-slate-500">{t(k)}</dt><dd className="font-medium" dir="ltr">{v}</dd></div>)}
          <div className="sm:col-span-2"><dt className="text-xs text-slate-500">{t('mo.sha')}</dt><dd className="break-all font-mono text-xs" dir="ltr">{a.artifact_sha256 ?? '—'}</dd></div>
        </dl>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="font-semibold text-navy">{t('mo.rep.t')}</h2><p className="mb-3 text-xs text-slate-500">{t('mo.rep.d')}</p>
          {chosen ? rows(chosen) : null}
        </section>
        <section className="card border-violet/30 p-5">
          <h2 className="font-semibold text-navy">{t('mo.meas.t')}</h2>
          {measured ? (<><p className="mb-3 text-xs text-slate-500">{t('mo.meas.on')}: {measured.evaluation_set} · {fmtDate(measured.measured_at, locale)}</p>{rows(measured)}<p className="mt-3 text-xs text-slate-500">{measured.caveat}</p></>) : <p className="mt-2 text-sm text-slate-500">{t('mo.meas.none')}</p>}
        </section>
      </div>
      <Notice tone="blue">{t('mo.sep')}</Notice>

      {rep && (
        <section className="card p-5">
          <h2 className="mb-1 font-semibold text-navy">{t('mo.compare')}</h2><p className="mb-4 text-sm text-slate-600">{t('mo.selected')}</p>
          <div className="h-72" dir="ltr"><ResponsiveContainer><BarChart data={rep.comparison}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="model" fontSize={11} /><YAxis domain={[0.94, 0.98]} tickFormatter={(v: number) => `${(v * 100).toFixed(0)}%`} fontSize={11} width={40} /><Tooltip formatter={(v: number) => pct(v)} /><Legend />{M.map((m) => <Bar key={m.k} dataKey={m.k} name={t(m.label)} fill={m.color} radius={[3, 3, 0, 0]} />)}</BarChart></ResponsiveContainer></div>
          <p className="mt-1 text-xs text-slate-400">Y-axis starts at 94%.</p>
          <h3 className="mb-2 mt-5 text-sm font-semibold text-navy">{t('mo.table')}</h3>
          <div className="overflow-x-auto rounded-xl border border-slate-200"><table className="w-full"><thead className="bg-slate-50"><tr><th className="th">{t('common.model')}</th>{M.map((m) => <th key={m.k} className="th">{t(m.label)}</th>)}</tr></thead>
            <tbody>{rep.comparison.map((r) => <tr key={r.model} className={cn('border-t border-slate-100', r.model === rep.selected_model && 'bg-blue-50/60 font-semibold')}><td className="td">{r.model}</td>{M.map((m) => <td key={m.k} className="td">{pct(r[m.k])}</td>)}</tr>)}</tbody></table></div>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {dataset && (
          <section className="card p-5">
            <h2 className="mb-1 font-semibold text-navy">{t('mo.dataset')}</h2><p className="mb-3 text-sm text-slate-500">{fmtNum(dataset.total, locale)} {t('mo.dataset.d')}</p>
            {([[t('common.clickbait').split(' (')[0], dataset.clickbait, 'bg-orange-500'], [t('common.nonClickbait'), dataset.non_clickbait, 'bg-emerald-500']] as [string, number, string][]).map(([l, n, c]) => (
              <div key={l} className="mb-3"><div className="mb-1 flex justify-between text-sm"><span>{l}</span><span className="font-medium">{fmtNum(n, locale)}</span></div><div className="h-2.5 rounded-full bg-slate-100"><div className={cn('h-full rounded-full', c)} style={{ width: `${(n / dataset.total) * 100}%` }} /></div></div>))}
          </section>
        )}
        {measured && (
          <section className="card p-5">
            <h2 className="mb-3 font-semibold text-navy">{t('mo.cm')}</h2>
            <table className="w-full text-center text-sm"><thead><tr><th className="p-2 text-xs text-slate-400">{t('mo.actual')} \ {t('mo.predicted')}</th>{measured.confusion_matrix.labels.map((l) => <th key={l} className="p-2 text-xs font-semibold text-slate-600">{l}</th>)}</tr></thead>
              <tbody>{measured.confusion_matrix.matrix.map((row, i) => <tr key={i}><th className="p-2 text-xs font-semibold text-slate-600">{measured.confusion_matrix.labels[i]}</th>{row.map((v, j) => <td key={j} className={cn('rounded-lg p-3 text-lg font-bold', i === j ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-50 text-rose-700')}>{fmtNum(v, locale)}</td>)}</tr>)}</tbody></table>
          </section>
        )}
      </div>

      <section className="card p-5">
        <h2 className="mb-3 font-semibold text-navy">{t('mo.features')}</h2>
        <div className="grid gap-6 sm:grid-cols-2">
          {([['mo.features.cb', data.top_features.clickbait, 'bg-orange-50 text-orange-700'], ['mo.features.ncb', data.top_features.non_clickbait, 'bg-emerald-50 text-emerald-700']] as [Key, { term: string; weight: number }[], string][]).map(([k, list, c]) => (
            <div key={k}><h3 className="mb-2 text-sm font-semibold text-slate-600">{t(k)}</h3><div className="flex flex-wrap gap-1.5" dir="ltr">{list.map((x) => <span key={x.term} className={cn('rounded-md px-2 py-1 text-xs font-medium', c)}>{x.term}</span>)}</div></div>))}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="card p-5 lg:col-span-1"><h2 className="mb-2 font-semibold text-navy">{t('mo.method')}</h2>
          {methodology && <dl className="space-y-2 text-sm">{Object.entries(methodology).map(([k, v]) => <div key={k}><dt className="text-xs font-semibold uppercase text-slate-400">{k}</dt><dd className="text-slate-700" dir="ltr">{v}</dd></div>)}</dl>}</section>
        <section className="card p-5"><h2 className="mb-2 font-semibold text-navy">{t('mo.tfidf.t')}</h2><p className="text-sm text-slate-600">{t('mo.tfidf.d')}</p></section>
        <section className="card p-5"><h2 className="mb-2 font-semibold text-navy">{t('mo.svm.t')}</h2><p className="text-sm text-slate-600">{t('mo.svm.d')}</p></section>
      </div>
      <p className="text-xs text-slate-400">{t('mo.limit')}</p>
    </>
  )
}
