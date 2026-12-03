import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { I18nProvider } from '../context/I18nContext'
import { api } from '../services/api'
import type { HistoryPage as Page } from '../types/api'
import HistoryPage from './HistoryPage'

const item = { id: 7, headline: 'You Won’t Believe This', prediction: 1 as const, label: 'Clickbait', score: 1.5, model_name: 'Linear SVM', source: 'single', created_at: new Date().toISOString() }
const page = (items = [item]): Page => ({ items, total: items.length, page: 1, page_size: 10, pages: 1 })
const wrap = () => render(<I18nProvider><HistoryPage /></I18nProvider>)
afterEach(() => vi.restoreAllMocks())

describe('History page', () => {
  it('shows an empty state when there is no history', async () => {
    vi.spyOn(api, 'history').mockResolvedValue(page([]))
    wrap()
    expect(await screen.findByText('No history')).toBeInTheDocument()
  })

  it('deletes a single record', async () => {
    vi.spyOn(api, 'history').mockResolvedValue(page())
    const del = vi.spyOn(api, 'deleteHistoryItem').mockResolvedValue(undefined)
    wrap()
    fireEvent.click(await screen.findByRole('button', { name: /^Delete: You Won/ }))
    await waitFor(() => expect(del).toHaveBeenCalledWith(7))
    expect(await screen.findByText('Record deleted.')).toBeInTheDocument()
  })

  it('clears history only after confirmation', async () => {
    vi.spyOn(api, 'history').mockResolvedValue(page())
    const clear = vi.spyOn(api, 'clearHistory').mockResolvedValue({ deleted: 1 })
    wrap()
    await screen.findByText('You Won’t Believe This')
    fireEvent.click(screen.getByRole('button', { name: /clear history/i }))
    const dlg = await screen.findByRole('alertdialog')
    fireEvent.click(within(dlg).getByRole('button', { name: 'Cancel' }))
    expect(clear).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: /clear history/i }))
    fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: /clear history/i }))
    await waitFor(() => expect(clear).toHaveBeenCalledTimes(1))
  })

  it('passes search and filter to the API', async () => {
    const h = vi.spyOn(api, 'history').mockResolvedValue(page())
    wrap()
    await screen.findByText('You Won’t Believe This')
    fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'cat' } })
    fireEvent.change(screen.getByLabelText('Prediction'), { target: { value: '1' } })
    await waitFor(() => expect(h).toHaveBeenLastCalledWith(expect.objectContaining({ q: 'cat', label: '1' })))
  })
})
