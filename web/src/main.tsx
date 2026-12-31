import { QueryClientProvider, useQuery } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import type { Bootstrap } from '../../shared/types.ts'
import { api, client } from './api.ts'
import './index.css'
import { startLayers } from './layers.ts'
import { local } from './local.ts'
import { useOtherPages } from './LocalNotices.tsx'
import { Shell } from './Shell.tsx'
import { Button, Empty, Page, Skeleton, Toasts } from './ui.tsx'
import { Flow } from './pages/Flow.tsx'
import { Chapter, Chapters } from './pages/Chapters.tsx'
import { Goals } from './pages/Goals.tsx'
import { Home } from './pages/Home.tsx'
import { ImportReview, Imports } from './pages/Import.tsx'
import { Investments } from './pages/Investments.tsx'
import { Matches } from './pages/Matches.tsx'
import { Panel } from './pages/Panel.tsx'
import { Recurring } from './pages/Recurring.tsx'
import { Reports } from './pages/Reports.tsx'
import { Review } from './pages/Review.tsx'
import { Settings } from './pages/Settings.tsx'
import { Transactions } from './pages/Transactions.tsx'
import { Welcome } from './pages/Welcome.tsx'

function App() {
  useOtherPages()
  const { data, error, refetch } = useQuery({ queryKey: ['/bootstrap'], queryFn: () => api<Bootstrap>('/bootstrap') })
  if (error && !data) return <Page title="Spensy"><div className="panel"><Empty title="Your records could not be opened" action={<Button look="main" onClick={() => refetch()}>Try again</Button>}>{error.message}</Empty></div></Page>
  if (!data) return <div className="mx-auto max-w-2xl px-4 py-16"><Skeleton figure /></div>
  if (!data.people.length) return <Welcome />
  if (local?.panel) return <Panel />
  return (
    <Shell>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/goals" element={<Goals />} />
        <Route path="/transactions" element={<Transactions />} />
        <Route path="/chapters" element={<Chapters />} />
        <Route path="/chapters/:id" element={<Chapter />} />
        <Route path="/groups/*" element={<Navigate to="/chapters" replace />} />
        <Route path="/matches" element={<Matches />} />
        <Route path="/review" element={<Review />} />
        <Route path="/recurring" element={<Recurring />} />
        <Route path="/reports" element={<Reports />} />
        <Route path="/flow" element={<Flow />} />
        <Route path="/investments" element={<Investments />} />
        <Route path="/import" element={<Imports />} />
        <Route path="/import/:id" element={<ImportReview />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<Page title="Page not found"><div className="panel"><Empty action={<Button to="/">Go to Home</Button>}>There is nothing at this address.</Empty></div></Page>} />
      </Routes>
    </Shell>
  )
}

const Router = local ? HashRouter : BrowserRouter
startLayers()
createRoot(document.getElementById('root')!).render(
  <StrictMode><QueryClientProvider client={client}><Router><Toasts><App /></Toasts></Router></QueryClientProvider></StrictMode>
)
