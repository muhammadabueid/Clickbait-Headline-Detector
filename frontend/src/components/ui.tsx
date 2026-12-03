import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, Globe, Loader2, Inbox, ShieldCheck, X } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import { useI18n } from '../context/I18nContext'
import { cn } from '../lib'

export function Logo({ dark = false }: { dark?: boolean }) {
  const { t } = useI18n()
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-electric to-violet text-white shadow-md"><ShieldCheck size={20} /></span>
      <span className="leading-tight">
        <span className={cn('block text-base font-bold tracking-tight', dark ? 'text-white' : 'text-navy')}>ClickGuard <span className="text-cyan">AI</span></span>
        <span className={cn('block text-[10px] font-medium uppercase tracking-widest', dark ? 'text-slate-400' : 'text-slate-500')}>{t('brand.tagline')}</span>
      </span>
    </div>
  )
}

export function LangSwitcher({ dark = false }: { dark?: boolean }) {
  const { lang, setLang, t } = useI18n()
  return (
    <button type="button" aria-label={t('common.language')} onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}
      className={cn('inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium transition', dark ? 'border-white/20 text-white hover:bg-white/10' : 'border-slate-300 text-slate-700 hover:bg-slate-50')}>
      <Globe size={16} />{lang === 'en' ? 'العربية' : 'English'}
    </button>
  )
}

export function LabelBadge({ prediction }: { prediction: 0 | 1 }) {
  const { t } = useI18n()
  return prediction === 1
    ? <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-orange-100 px-2.5 py-0.5 text-xs font-semibold text-orange-700"><AlertTriangle size={12} />{t('common.clickbait').split(' (')[0]}</span>
    : <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-700"><CheckCircle2 size={12} />{t('common.nonClickbait')}</span>
}

export function PageHeader({ title, sub, action }: { title: string; sub?: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-2xl font-bold tracking-tight text-navy sm:text-3xl">{title}</h1>{sub && <p className="mt-1 text-sm text-slate-500">{sub}</p>}</div>
      {action}
    </div>
  )
}

export function StatCard({ label, value, icon, tone = 'blue' }: { label: string; value: ReactNode; icon: ReactNode; tone?: 'blue' | 'orange' | 'green' | 'violet' }) {
  const tones = { blue: 'bg-blue-50 text-electric', orange: 'bg-orange-50 text-orange-600', green: 'bg-emerald-50 text-emerald-600', violet: 'bg-violet-50 text-violet' }
  return (
    <div className="card flex items-center gap-4 p-5">
      <span className={cn('grid h-12 w-12 shrink-0 place-items-center rounded-xl', tones[tone])}>{icon}</span>
      <div><div className="text-2xl font-bold text-navy">{value}</div><div className="text-sm text-slate-500">{label}</div></div>
    </div>
  )
}

export function Spinner({ label }: { label?: string }) {
  return <div role="status" className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500"><Loader2 className="animate-spin" size={18} />{label}</div>
}

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <span className="mb-3 grid h-12 w-12 place-items-center rounded-full bg-slate-100 text-slate-400"><Inbox size={22} /></span>
      <h3 className="font-semibold text-navy">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm text-slate-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function ErrorBanner({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { t } = useI18n()
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
      <AlertTriangle size={18} className="shrink-0" /><span className="flex-1">{message}</span>
      {onRetry && <button className="font-semibold underline" onClick={onRetry}>{t('common.retry')}</button>}
    </div>
  )
}

export function Notice({ tone = 'amber', children }: { tone?: 'amber' | 'green' | 'blue'; children: ReactNode }) {
  const tones = { amber: 'border-amber-200 bg-amber-50 text-amber-900', green: 'border-emerald-200 bg-emerald-50 text-emerald-900', blue: 'border-blue-200 bg-blue-50 text-blue-900' }
  return <div className={cn('rounded-xl border px-4 py-3 text-sm', tones[tone])}>{children}</div>
}

export function ConfirmDialog({ open, title, description, confirmLabel, onConfirm, onCancel }: { open: boolean; title: string; description: string; confirmLabel: string; onConfirm: () => void; onCancel: () => void }) {
  const { t } = useI18n()
  useEffect(() => {
    if (!open) return
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onCancel()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [open, onCancel])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-navy/60 p-4 backdrop-blur-sm" onClick={onCancel}>
      <div role="alertdialog" aria-modal="true" aria-labelledby="dlg-t" className="card w-full max-w-md p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3"><h2 id="dlg-t" className="text-lg font-bold text-navy">{title}</h2><button aria-label={t('common.close')} onClick={onCancel}><X size={18} className="text-slate-400" /></button></div>
        <p className="mt-2 text-sm text-slate-600">{description}</p>
        <div className="mt-6 flex justify-end gap-2"><button className="btn-secondary" onClick={onCancel}>{t('common.cancel')}</button><button className="btn-danger" onClick={onConfirm}>{confirmLabel}</button></div>
      </div>
    </div>
  )
}

export function Pagination({ page, pages, total, onPage }: { page: number; pages: number; total: number; onPage: (p: number) => void }) {
  const { t, dir } = useI18n()
  const Prev = dir === 'rtl' ? ChevronRight : ChevronLeft
  const Next = dir === 'rtl' ? ChevronLeft : ChevronRight
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-sm text-slate-500">
      <span>{total.toLocaleString()} {t('common.results')} · {t('common.page')} {page} {t('common.of')} {pages}</span>
      <div className="flex gap-2">
        <button className="btn-secondary !px-3 !py-1.5" disabled={page <= 1} onClick={() => onPage(page - 1)}><Prev size={16} />{t('common.prev')}</button>
        <button className="btn-secondary !px-3 !py-1.5" disabled={page >= pages} onClick={() => onPage(page + 1)}>{t('common.next')}<Next size={16} /></button>
      </div>
    </div>
  )
}
