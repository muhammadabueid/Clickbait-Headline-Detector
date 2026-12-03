import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { Spinner } from './components/ui'
import AppLayout from './layouts/AppLayout'
import About from './pages/About'
import Analyze from './pages/Analyze'
import Batch from './pages/Batch'
import HistoryPage from './pages/HistoryPage'
import Landing from './pages/Landing'

const Dashboard = lazy(() => import('./pages/Dashboard'))
const ModelPage = lazy(() => import('./pages/ModelPage'))

export default function App() {
  return (
    <Suspense fallback={<Spinner />}>
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route element={<AppLayout />}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/analyze" element={<Analyze />} />
        <Route path="/batch" element={<Batch />} />
        <Route path="/history" element={<HistoryPage />} />
        <Route path="/model" element={<ModelPage />} />
        <Route path="/about" element={<About />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </Suspense>
  )
}
