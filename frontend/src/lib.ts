import type { Locale } from './types/locale'
export const cn = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')
export const pct = (x: number) => `${(x * 100).toFixed(2)}%`
export const fmtDate = (iso: string, locale: Locale) =>
  new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso))
export const fmtNum = (n: number, locale: Locale) => new Intl.NumberFormat(locale).format(n)
