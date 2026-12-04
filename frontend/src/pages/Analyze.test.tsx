import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { I18nProvider } from '../context/I18nContext'
import { api, ApiError } from '../services/api'
import Analyze from './Analyze'

const wrap = () => render(<I18nProvider><Analyze /></I18nProvider>)
afterEach(() => vi.restoreAllMocks())

describe('Analyze page', () => {
  it('validates empty input without calling the API', async () => {
    const spy = vi.spyOn(api, 'predict')
    wrap()
    fireEvent.click(screen.getByRole('button', { name: /^analyze$/i }))
    expect(await screen.findByText('Enter a headline to analyze.')).toBeInTheDocument()
    expect(spy).not.toHaveBeenCalled()
  })

  it('shows confidence and explains how it is calculated', async () => {
    vi.spyOn(api, 'predict').mockResolvedValue({ id: 1, headline: 'You Won’t Believe This', prediction: 1, label: 'Clickbait', score: 1.234, confidence: 77.45, top_terms: [{ term: 'you', weight: 0.5 }], model_name: 'Linear SVM', created_at: new Date().toISOString() })
    wrap()
    fireEvent.change(screen.getByLabelText('Headline'), { target: { value: 'You Won’t Believe This' } })
    fireEvent.click(screen.getByRole('button', { name: /^analyze$/i }))
    expect(await screen.findByText('77.45%')).toBeInTheDocument()
    expect(screen.getByText('Linear SVM')).toBeInTheDocument()
    expect(screen.getByText(/not a calibrated probability/i)).toBeInTheDocument()
    expect(screen.queryByText('+1.234')).not.toBeInTheDocument()
  })

  it('surfaces API errors', async () => {
    vi.spyOn(api, 'predict').mockRejectedValue(new ApiError(503, 'model_unavailable', 'Model unavailable.'))
    wrap()
    fireEvent.change(screen.getByLabelText('Headline'), { target: { value: 'Some headline' } })
    fireEvent.click(screen.getByRole('button', { name: /^analyze$/i }))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Model unavailable.'))
  })
})
