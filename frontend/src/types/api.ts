export interface TermWeight { term: string; weight: number }
export interface PredictionResult {
  id: number | null; headline: string; prediction: 0 | 1; label: string; score: number; confidence: number
  top_terms: TermWeight[]; model_name: string; created_at: string
}
export interface SkippedRow { row: number; reason: string; value: string | null }
export interface BatchRow { row: number; headline: string; prediction: 0 | 1; label: string; score: number }
export interface BatchResponse {
  model_name: string; created_at: string; column: string | null; total_rows: number; analyzed: number
  skipped_count: number; clickbait_count: number; non_clickbait_count: number; saved_to_history: boolean
  skipped: SkippedRow[]; results: BatchRow[]
}
export interface InspectResponse { filename: string; columns: string[]; detected_column: string | null; row_count: number; preview: Record<string, string>[] }
export interface HistoryItem { id: number; headline: string; prediction: 0 | 1; label: string; score: number; model_name: string; source: string; created_at: string }
export interface HistoryPage { items: HistoryItem[]; total: number; page: number; page_size: number; pages: number }
export interface Statistics {
  total: number; clickbait: number; non_clickbait: number; clickbait_rate: number | null
  daily: { date: string; clickbait: number; non_clickbait: number }[]; recent: HistoryItem[]
}
export interface Health { status: 'ok' | 'degraded'; model_loaded: boolean; model_name: string | null; installed_sklearn_version: string; model_error: string | null }
export interface ComparisonRow { model: string; accuracy: number; precision: number; recall: number; f1: number }
export interface MeasuredMetrics {
  measured_at: string; artifact_sha256: string; sklearn_version: string; evaluation_set: string; n_test: number
  accuracy: number; precision: number; recall: number; f1: number; caveat: string
  confusion_matrix: { labels: string[]; matrix: number[][] }
}
export interface ModelInfo {
  artifact: {
    loaded: boolean; error: string | null; model_name: string | null; artifact_file: string; artifact_sha256: string | null
    serialized_sklearn_version: string | null; installed_sklearn_version: string; load_warnings: string[]
    classifier?: string; vocabulary_size?: number
    vectorizer_params?: { ngram_range: number[]; max_features: number; sublinear_tf: boolean; lowercase: boolean }
    provenance: { verified_original: boolean; status: string }
  }
  notebook_reported: { source: string; selected_model: string; selection_criterion: string; split: { train: number; test: number }; comparison: ComparisonRow[] } | null
  measured: MeasuredMetrics | null
  dataset: { name: string; total: number; non_clickbait: number; clickbait: number } | null
  methodology: Record<string, string> | null
  top_features: { clickbait: TermWeight[]; non_clickbait: TermWeight[] }
}
