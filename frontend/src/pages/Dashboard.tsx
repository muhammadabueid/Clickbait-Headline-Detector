import { AlertTriangle, BarChart3, CheckCircle2, ScanSearch } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { EmptyState, ErrorBanner, LabelBadge, PageHeader, Spinner, StatCard } from '../components/ui'
import { useI18n } from '../context/I18nContext'
import { useAsync } from '../hooks/useAsync'
import { fmtDate, fmtNum, pct } from '../lib'
import { api } from '../services/api'

export default function Dashboard() {
  const { t, locale } = useI18n()
  const stats = useAsync(api.statistics, [])
  const info = useAsync(api.modelInfo, [])
  const s = stats.data
  const cbLabel = t('common.clickbait').split(' (')[0]
  const svm = info.data?.notebook_reported?.comparison.find((m) => m.model === info.data?.notebook_reported?.selected_model)
  const pie = s ? [{ name: cbLabel, value: s.clickbait, c: '#F97316' }, { name: t('common.nonClickbait'), value: s.non_clickbait, c: '#10B981' }] : []

  return (
    <>
      <PageHeader title={t('dash.title')} sub={t('dash.sub')} action={<Link to="/analyze" className="btn-primary"><ScanSearch size={16} />{t('dash.quick')}</Link>} />
      {stats.error ? <ErrorBanner message={stats.error} onRetry={stats.reload} /> : !s ? <Spinner label={t('common.loading')} /> : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label={t('dash.total')} value={fmtNum(s.total, locale)} icon={<BarChart3 size={22} />} />
            <StatCard label={t('dash.cb')} value={fmtNum(s.clickbait, locale)} icon={<AlertTriangle size={22} />} tone="orange" />
            <StatCard label={t('dash.ncb')} value={fmtNum(s.non_clickbait, locale)} icon={<CheckCircle2 size={22} />} tone="green" />
          </div>
          {s.total === 0 ? (
            <div className="card"><EmptyState title={t('dash.empty.t')} description={t('dash.empty.d')} action={<Link to="/analyze" className="btn-primary">{t('an.analyze')}</Link>} /></div>
          ) : (
            <div className="grid gap-6 lg:grid-cols-5">
              <div className="card p-5 lg:col-span-2">
                <h2 className="mb-1 font-semibold text-navy">{t('dash.dist')}</h2>
                <p className="mb-2 text-xs text-slate-500">{t('dash.rate')}: <b>{s.clickbait_rate !== null ? pct(s.clickbait_rate) : '—'}</b></p>
                <div className="h-56" dir="ltr"><ResponsiveContainer><PieChart><Pie data={pie} dataKey="value" innerRadius={55} outerRadius={85} paddingAngle={3}>{pie.map((p) => <Cell key={p.name} fill={p.c} />)}</Pie><Tooltip /><Legend /></PieChart></ResponsiveContainer></div>
              </div>
              <div className="card p-5 lg:col-span-3">
                <h2 className="mb-3 font-semibold text-navy">{t('dash.activity')}</h2>
                <div className="h-56" dir="ltr"><ResponsiveContainer><BarChart data={s.daily.map((d) => ({ ...d, day: d.date.slice(5) }))}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="day" fontSize={11} /><YAxis allowDecimals={false} fontSize={11} width={30} /><Tooltip /><Bar dataKey="clickbait" name={cbLabel} stackId="a" fill="#F97316" /><Bar dataKey="non_clickbait" name={t('common.nonClickbait')} stackId="a" fill="#10B981" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div>
              </div>
            </div>
          )}
          <div className="grid gap-6 lg:grid-cols-5">
            <div className="card lg:col-span-3">
              <div className="flex items-center justify-between p-5 pb-2"><h2 className="font-semibold text-navy">{t('dash.recent')}</h2><Link to="/history" className="text-sm font-medium text-electric">{t('dash.viewAll')}</Link></div>
              {s.recent.length ? <ul className="divide-y divide-slate-100">{s.recent.map((r) => <li key={r.id} className="flex items-center justify-between gap-3 px-5 py-3"><div className="min-w-0"><p dir="auto" className="truncate text-sm">{r.headline}</p><p className="text-xs text-slate-400">{fmtDate(r.created_at, locale)}</p></div><LabelBadge prediction={r.prediction} /></li>)}</ul> : <EmptyState title={t('hi.empty.t')} description={t('hi.empty.d')} />}
            </div>
            <div className="card p-5 lg:col-span-2">
              <h2 className="mb-1 font-semibold text-navy">{t('dash.model')}</h2>
              <p className="mb-4 text-xs text-slate-500">{info.data?.artifact.model_name} · {t('common.reported')}</p>
              {svm ? <dl className="grid grid-cols-2 gap-3">{([['common.accuracy', svm.accuracy], ['common.precision', svm.precision], ['common.recall', svm.recall], ['common.f1', svm.f1]] as const).map(([k, v]) => <div key={k} className="rounded-xl bg-slate-50 p-3"><dt className="text-xs text-slate-500">{t(k)}</dt><dd className="text-lg font-bold text-navy">{pct(v)}</dd></div>)}</dl> : info.error ? <ErrorBanner message={info.error} onRetry={info.reload} /> : <Spinner />}
              <Link to="/model" className="mt-4 inline-block text-sm font-medium text-electric">{t('landing.perf.details')} →</Link>
            </div>
          </div>
        </>
      )}
    </>
  )
}
