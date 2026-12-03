import { BarChart3, BrainCircuit, FileSpreadsheet, History, Info, LayoutDashboard, Menu, ScanSearch, X } from 'lucide-react'
import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { LangSwitcher, Logo, Notice } from '../components/ui'
import { useI18n } from '../context/I18nContext'
import { useAsync } from '../hooks/useAsync'
import { api } from '../services/api'
import { cn } from '../lib'
import type { Key } from '../i18n/en'

const NAV: { to: string; key: Key; icon: typeof BarChart3 }[] = [
  { to: '/dashboard', key: 'nav.dashboard', icon: LayoutDashboard }, { to: '/analyze', key: 'nav.analyze', icon: ScanSearch },
  { to: '/batch', key: 'nav.batch', icon: FileSpreadsheet }, { to: '/history', key: 'nav.history', icon: History },
  { to: '/model', key: 'nav.model', icon: BrainCircuit }, { to: '/about', key: 'nav.about', icon: Info },
]

export default function AppLayout() {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const health = useAsync(api.health, [])
  const links = (
    <nav className="flex flex-col gap-1">
      {NAV.map(({ to, key, icon: Icon }) => (
        <NavLink key={to} to={to} onClick={() => setOpen(false)}
          className={({ isActive }) => cn('flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition', isActive ? 'bg-gradient-to-r from-electric/90 to-violet/90 text-white shadow' : 'text-slate-300 hover:bg-white/10')}>
          <Icon size={18} />{t(key)}
        </NavLink>
      ))}
    </nav>
  )
  return (
    <div className="min-h-screen lg:flex">
      <aside className="hidden w-64 shrink-0 flex-col bg-gradient-to-b from-navy to-navy-800 p-5 lg:flex lg:sticky lg:top-0 lg:h-screen">
        <NavLink to="/" className="mb-8"><Logo dark /></NavLink>
        {links}
        <div className="mt-auto"><LangSwitcher dark /></div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur lg:hidden">
          <NavLink to="/"><Logo /></NavLink>
          <div className="flex items-center gap-2"><LangSwitcher /><button aria-label={t('nav.open')} className="btn-secondary !p-2" onClick={() => setOpen(true)}><Menu size={20} /></button></div>
        </header>
        {open && (
          <div className="fixed inset-0 z-40 bg-navy/60 lg:hidden" onClick={() => setOpen(false)}>
            <div className="h-full w-72 max-w-[85%] bg-navy p-5" onClick={(e) => e.stopPropagation()}>
              <div className="mb-6 flex items-center justify-between"><Logo dark /><button aria-label={t('nav.close')} onClick={() => setOpen(false)}><X className="text-white" /></button></div>
              {links}
            </div>
          </div>
        )}
        <main className="mx-auto w-full max-w-6xl flex-1 space-y-4 px-4 py-6 sm:px-6 lg:py-8">
          {health.error && <Notice tone="amber">{t('health.offline')}</Notice>}
          {health.data && !health.data.model_loaded && <Notice tone="amber">{t('health.noModel')} <code className="text-xs">{health.data.model_error}</code></Notice>}
          <Outlet />
        </main>
      </div>
    </div>
  )
}
