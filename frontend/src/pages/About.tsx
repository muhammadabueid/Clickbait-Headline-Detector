import type { ReactNode } from 'react'
import { PageHeader } from '../components/ui'
import { useI18n } from '../context/I18nContext'
import type { Key } from '../i18n/en'

export const TECH = ['Python', 'scikit-learn', 'FastAPI', 'SQLite', 'React', 'TypeScript', 'Vite', 'Tailwind CSS', 'Recharts']

const Sec = ({ title, children }: { title: string; children: ReactNode }) => <section className="card p-5"><h2 className="mb-2 font-semibold text-navy">{title}</h2><div className="text-sm leading-relaxed text-slate-600">{children}</div></section>

export default function About() {
  const { t } = useI18n()
  const list = (keys: Key[]) => <ul className="list-disc space-y-1 ps-5">{keys.map((k) => <li key={k}>{t(k)}</li>)}</ul>
  return (
    <>
      <PageHeader title={t('ab.title')} />
      <div className="grid gap-4 md:grid-cols-2">
        <Sec title={t('ab.overview.t')}>{t('ab.overview.d')}</Sec>
        <Sec title={t('ab.problem.t')}>{t('ab.problem.d')}</Sec>
        <Sec title={t('ab.obj.t')}>{list(['ab.obj.1', 'ab.obj.2', 'ab.obj.3'])}</Sec>
        <Sec title={t('ab.how.t')}>{t('ab.how.d')}</Sec>
        <Sec title={t('ab.ml.t')}>{t('ab.ml.d')}</Sec>
        <Sec title={t('ab.data.t')}>{t('ab.data.d')}</Sec>
        <Sec title={t('ab.tech.t')}><div className="flex flex-wrap gap-2" dir="ltr">{TECH.map((x) => <span key={x} className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">{x}</span>)}</div></Sec>
        <Sec title={t('ab.lim.t')}>{list(['ab.lim.1', 'ab.lim.2', 'ab.lim.3', 'ab.lim.4'])}</Sec>
        <Sec title={t('ab.fut.t')}>{list(['ab.fut.1', 'ab.fut.2', 'ab.fut.3', 'ab.fut.4'])}</Sec>
      </div>
    </>
  )
}
