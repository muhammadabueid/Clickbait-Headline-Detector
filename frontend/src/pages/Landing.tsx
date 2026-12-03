import { ArrowRight, BrainCircuit, Eraser, FileSpreadsheet, Globe2, History, Lightbulb, Gauge, ScanSearch, Sparkles, Boxes, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { LangSwitcher, Logo } from '../components/ui'
import { useI18n } from '../context/I18nContext'
import { useAsync } from '../hooks/useAsync'
import { pct } from '../lib'
import { api } from '../services/api'
import { TECH } from './About'
import type { Key } from '../i18n/en'

const HOW = [{ i: ScanSearch, n: 1 }, { i: Eraser, n: 2 }, { i: Boxes, n: 3 }, { i: BrainCircuit, n: 4 }] as const
const FEAT = [{ i: Gauge, n: 1 }, { i: Lightbulb, n: 2 }, { i: FileSpreadsheet, n: 3 }, { i: History, n: 4 }, { i: ShieldCheck, n: 5 }, { i: Globe2, n: 6 }] as const

export default function Landing() {
  const { t, dir } = useI18n()
  const info = useAsync(api.modelInfo, [])
  const rep = info.data?.notebook_reported
  const svm = rep?.comparison.find((m) => m.model === rep.selected_model)
  const Arrow = () => <ArrowRight size={18} className={dir === 'rtl' ? 'rotate-180' : ''} />
  return (
    <div>
      <header className="absolute inset-x-0 top-0 z-20">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
          <Logo dark />
          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-300 md:flex">
            <a href="#how" className="hover:text-white">{t('landing.how.title')}</a><a href="#features" className="hover:text-white">{t('landing.feat.title')}</a><a href="#performance" className="hover:text-white">{t('landing.perf.title')}</a><Link to="/about" className="hover:text-white">{t('nav.about')}</Link>
          </nav>
          <div className="flex items-center gap-3"><LangSwitcher dark /><Link to="/dashboard" className="btn-primary hidden !py-2 sm:inline-flex">{t('nav.launch')}</Link></div>
        </div>
      </header>

      <section className="relative overflow-hidden bg-navy pb-24 pt-32 text-white">
        <div className="pointer-events-none absolute -top-32 start-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-electric/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 end-0 h-80 w-80 rounded-full bg-violet/30 blur-3xl" />
        <div className="relative mx-auto max-w-4xl px-4 text-center sm:px-6">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1 text-xs font-medium text-cyan"><Sparkles size={14} />{t('landing.badge')}</span>
          <h1 className="mt-6 text-4xl font-extrabold leading-tight tracking-tight sm:text-6xl">{t('landing.title')}</h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-slate-300">{t('landing.subtitle')}</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link to="/analyze" className="btn-primary !px-6 !py-3 text-base">{t('landing.start')}<Arrow /></Link>
            <a href="#how" className="btn border border-white/25 !px-6 !py-3 text-base text-white hover:bg-white/10">{t('landing.learn')}</a>
          </div>
          <p className="mx-auto mt-6 max-w-xl text-xs text-slate-400">{t('landing.disclaimer')}</p>
        </div>
      </section>

      <section id="how" className="mx-auto max-w-6xl scroll-mt-4 px-4 py-20 sm:px-6">
        <div className="mb-10 text-center"><h2 className="text-3xl font-bold text-navy">{t('landing.how.title')}</h2><p className="mt-2 text-slate-500">{t('landing.how.sub')}</p></div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {HOW.map(({ i: Icon, n }) => <div key={n} className="card relative p-6"><span className="absolute end-4 top-3 text-4xl font-black text-slate-100">{n}</span><span className="mb-4 grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-electric to-violet text-white"><Icon size={20} /></span><h3 className="font-semibold text-navy">{t(`landing.how.${n}.t` as Key)}</h3><p className="mt-1 text-sm text-slate-500">{t(`landing.how.${n}.d` as Key)}</p></div>)}
        </div>
      </section>

      <section id="features" className="scroll-mt-4 bg-white py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mb-10 text-center"><h2 className="text-3xl font-bold text-navy">{t('landing.feat.title')}</h2><p className="mt-2 text-slate-500">{t('landing.feat.sub')}</p></div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEAT.map(({ i: Icon, n }) => <div key={n} className="rounded-2xl border border-slate-200 bg-canvas p-6"><Icon className="mb-3 text-electric" size={24} /><h3 className="font-semibold text-navy">{t(`landing.feat.${n}.t` as Key)}</h3><p className="mt-1 text-sm text-slate-500">{t(`landing.feat.${n}.d` as Key)}</p></div>)}
          </div>
        </div>
      </section>

      <section id="performance" className="mx-auto max-w-6xl scroll-mt-4 px-4 py-20 sm:px-6">
        <div className="mb-8 text-center"><h2 className="text-3xl font-bold text-navy">{t('landing.perf.title')}</h2><p className="mx-auto mt-2 max-w-2xl text-slate-500">{t('landing.perf.sub')}</p></div>
        {svm ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {([['common.accuracy', svm.accuracy], ['common.precision', svm.precision], ['common.recall', svm.recall], ['common.f1', svm.f1]] as const).map(([k, v]) => <div key={k} className="card p-6 text-center"><div className="bg-gradient-to-r from-electric to-violet bg-clip-text text-3xl font-extrabold text-transparent">{pct(v)}</div><div className="mt-1 text-sm text-slate-500">{t(k)}</div></div>)}
          </div>
        ) : null}
        <p className="mt-3 text-center text-xs text-slate-400">{t('common.reported')} · {rep?.selected_model}</p>
        <div className="mt-6 text-center"><Link to="/model" className="btn-secondary">{t('landing.perf.details')}</Link></div>
      </section>

      <section className="bg-white py-14">
        <div className="mx-auto max-w-6xl px-4 text-center sm:px-6">
          <h2 className="mb-6 text-2xl font-bold text-navy">{t('landing.tech.title')}</h2>
          <div className="flex flex-wrap justify-center gap-3" dir="ltr">{TECH.map((x) => <span key={x} className="rounded-xl border border-slate-200 bg-canvas px-4 py-2 text-sm font-semibold text-slate-700">{x}</span>)}</div>
        </div>
      </section>

      <footer className="bg-navy py-10 text-center text-sm text-slate-400"><div className="mb-3 flex justify-center"><Logo dark /></div>{t('landing.footer')}<p className="mx-auto mt-2 max-w-md text-xs">{t('landing.disclaimer')}</p></footer>
    </div>
  )
}
