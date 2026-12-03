import type { BatchResponse, Health, HistoryPage, InspectResponse, ModelInfo, PredictionResult, Statistics } from '../types/api'

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public extra?: Record<string, unknown>) { super(message) }
}

const BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? ''

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response
  try { res = await fetch(`${BASE}${path}`, init) }
  catch { throw new ApiError(0, 'network', 'Cannot reach the server. Make sure the backend is running.') }
  if (res.status === 204) return undefined as T
  const body = await res.json().catch(() => null)
  if (!res.ok) {
    const d = body?.detail
    if (typeof d === 'string') throw new ApiError(res.status, 'error', d)
    if (Array.isArray(d)) throw new ApiError(res.status, 'validation', d.map((e: { msg?: string }) => e.msg).join('; '))
    throw new ApiError(res.status, d?.code ?? 'error', d?.message ?? `Request failed (${res.status})`, d)
  }
  return body as T
}

const json = (method: string, body: unknown): RequestInit => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
const form = (file: File, extra: Record<string, string> = {}) => {
  const f = new FormData(); f.append('file', file); Object.entries(extra).forEach(([k, v]) => f.append(k, v)); return { method: 'POST', body: f }
}

export const api = {
  health: () => request<Health>('/api/health'),
  predict: (headline: string, save = true) => request<PredictionResult>('/api/predict', json('POST', { headline, save })),
  inspectCsv: (file: File) => request<InspectResponse>('/api/batch/inspect', form(file)),
  predictCsv: (file: File, column: string, save: boolean) => request<BatchResponse>('/api/predict/batch/upload', form(file, { column, save: String(save) })),
  history: (p: { page: number; page_size: number; q: string; label: string; sort: string; order: string }) => {
    const qs = new URLSearchParams({ page: String(p.page), page_size: String(p.page_size), q: p.q, sort: p.sort, order: p.order })
    if (p.label !== '') qs.set('label', p.label)
    return request<HistoryPage>(`/api/history?${qs}`)
  },
  deleteHistoryItem: (id: number) => request<void>(`/api/history/${id}`, { method: 'DELETE' }),
  clearHistory: () => request<{ deleted: number }>('/api/history?confirm=true', { method: 'DELETE' }),
  statistics: () => request<Statistics>('/api/statistics'),
  modelInfo: () => request<ModelInfo>('/api/model-info'),
}
