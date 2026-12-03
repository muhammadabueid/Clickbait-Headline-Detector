import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ar } from '../i18n/ar'
import { en, type Key } from '../i18n/en'

export type Lang = 'en' | 'ar'
interface Ctx { lang: Lang; dir: 'ltr' | 'rtl'; setLang: (l: Lang) => void; t: (k: Key) => string; locale: string }
const I18n = createContext<Ctx | null>(null)

const initial = (): Lang => {
  try { const s = localStorage.getItem('lang'); if (s === 'en' || s === 'ar') return s } catch { /* storage unavailable */ }
  return 'en'
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initial)
  const dir: 'ltr' | 'rtl' = lang === 'ar' ? 'rtl' : 'ltr'
  useEffect(() => { document.documentElement.lang = lang; document.documentElement.dir = dir }, [lang, dir])
  const setLang = useCallback((l: Lang) => { setLangState(l); try { localStorage.setItem('lang', l) } catch { /* ignore */ } }, [])
  const t = useCallback((k: Key) => (lang === 'ar' ? ar[k] : en[k]), [lang])
  const value = useMemo(() => ({ lang, dir, setLang, t, locale: lang === 'ar' ? 'ar' : 'en-US' }), [lang, dir, setLang, t])
  return <I18n.Provider value={value}>{children}</I18n.Provider>
}

export function useI18n() {
  const c = useContext(I18n)
  if (!c) throw new Error('useI18n must be used within I18nProvider')
  return c
}
