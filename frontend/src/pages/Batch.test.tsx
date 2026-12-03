import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { I18nProvider } from '../context/I18nContext'
import { api, ApiError } from '../services/api'
import type { BatchResponse } from '../types/api'
import Batch from './Batch'

const wrap = () => render(<I18nProvider><Batch /></I18nProvider>)
const file = () => new File(['id,headline\n1,a\n'], 'h.csv', { type: 'text/csv' })
const result: BatchResponse = {
  model_name: 'Linear SVM', created_at: new Date().toISOString(), column: 'headline', total_rows: 3, analyzed: 2, skipped_count: 1,
  clickbait_count: 1, non_clickbait_count: 1, saved_to_history: true,
  skipped: [{ row: 2, reason: 'Missing or empty headline', value: null }],
  results: [{ row: 1, headline: 'You Won’t Believe This', prediction: 1, label: 'Clickbait', score: 1.5 }, { row: 3, headline: 'Bank keeps rates unchanged', prediction: 0, label: 'Non-Clickbait', score: -1.2 }],
}
afterEach(() => vi.restoreAllMocks())

describe('Batch page', () => {
  it('detects the column, analyzes, reports skipped rows and filters results', async () => {
    vi.spyOn(api, 'inspectCsv').mockResolvedValue({ filename: 'h.csv', columns: ['id', 'headline'], detected_column: 'headline', row_count: 3, preview: [{ id: '1', headline: 'x' }] })
    const run = vi.spyOn(api, 'predictCsv').mockResolvedValue(result)
    const { container } = wrap()
    fireEvent.change(container.querySelector('input[type=file]')!, { target: { files: [file()] } })
    expect(await screen.findByText('Detected automatically')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /analyze file/i }))
    expect(await screen.findByText('Rows that could not be analyzed')).toBeInTheDocument()
    expect(run).toHaveBeenCalledWith(expect.any(File), 'headline', true)
    expect(screen.getByText(/Row 2: Missing or empty headline/)).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'bank' } })
    expect(screen.queryByText('You Won’t Believe This')).not.toBeInTheDocument()
    expect(screen.getByText('Bank keeps rates unchanged')).toBeInTheDocument()
  })

  it('lets the user choose a column when none is detected', async () => {
    vi.spyOn(api, 'inspectCsv').mockResolvedValue({ filename: 'h.csv', columns: ['a', 'b'], detected_column: null, row_count: 1, preview: [] })
    const { container } = wrap()
    fireEvent.change(container.querySelector('input[type=file]')!, { target: { files: [file()] } })
    await screen.findByText('Select the column that contains the headlines')
    expect(screen.getByRole('button', { name: /analyze file/i })).toBeDisabled()
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'b' } })
    expect(screen.getByRole('button', { name: /analyze file/i })).toBeEnabled()
  })

  it('shows server validation errors for bad files', async () => {
    vi.spyOn(api, 'inspectCsv').mockRejectedValue(new ApiError(415, 'not_csv', 'Only .csv files are accepted.'))
    const { container } = wrap()
    fireEvent.change(container.querySelector('input[type=file]')!, { target: { files: [file()] } })
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Only .csv files are accepted.'))
  })
})
