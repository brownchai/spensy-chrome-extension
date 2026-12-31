import { useEffect, useState } from 'react'
import { Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import type { ImportBatch } from '../../../shared/types.ts'
import { StatementFlow } from '../AddStatement.tsx'
import { AskFlow } from '../AskAI.tsx'
import { useApp, useData } from '../api.ts'
import { useInChat, type InChat } from '../chat.tsx'
import { local } from '../local.ts'
import { LocalNotices } from '../LocalNotices.tsx'
import { Button, List, Page, Row, Segmented } from '../ui.tsx'
import { ImportReview } from './Import.tsx'

/** The narrow panel beside an AI chat: adding a statement, or asking about the records. */
export function Panel() {
  return <>
    <header className="sticky top-0 z-10 flex items-center gap-2 border-b border-line bg-surface px-4 py-2">
      <img src="/icon.svg" alt="" width="24" height="24" /><span className="flex-1 font-semibold">Spensy</span>
      <Button look="quiet" className="-mr-3" onClick={() => local!.openTab('/')}>Open Spensy</Button>
    </header>
    <main><LocalNotices />
      <Routes>
        <Route path="/import/:id" element={<ImportReview />} />
        <Route path="/transactions" element={<Added />} />
        <Route path="*" element={<Start />} />
      </Routes></main>
  </>
}
function Start() {
  const app = useApp()
  const { data } = useData<ImportBatch[]>('/imports')
  const waiting = data?.filter(b => b.status === 'staged') ?? []
  const [now] = useInChat()
  const asked = useLocation().state as { ask?: boolean } | null
  const [view, setView] = useState<InChat['what']>(now?.what ?? (asked?.ask ? 'ask' : 'statement'))
  // The full page may have begun something else meanwhile.
  useEffect(() => { if (now) setView(now.what) }, [now?.at])
  const ask = view === 'ask' && app.lastDate
  return <div className="px-4 pt-4 pb-10">
    <h1 className="sr-only">{ask ? 'Ask about your money' : 'Add a statement'}</h1>
    {app.lastDate && <div className="mb-5"><Segmented label="What to do" value={view} onChange={setView} options={[['statement', 'Add statement'], ['ask', 'Ask AI']]} /></div>}
    {ask ? <AskFlow resume /> : <>
      {waiting.length > 0 && <div className="mb-6"><List label="Waiting for you">{waiting.map(b => <Row key={b.id} to={`/import/${b.id}`} title={b.name} note="Waiting for you to check" amount={`${b.rows} ${b.rows === 1 ? 'row' : 'rows'}`} />)}</List></div>}
      <StatementFlow />
      {app.lastDate && <p className="mt-6 text-sm text-muted">Your latest record is from {new Date(`${app.lastDate}T00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'long' })}.</p>}
    </>}
  </div>
}
/** Where a finished import leads: the list of its payments, which needs the full page. */
function Added() {
  const { search } = useLocation()
  const navigate = useNavigate()
  return <Page title="Added to your records">
    <p className="text-muted">Spensy looks for duplicates, transfers and refunds among them. See whether something is waiting in Review.</p>
    <div className="mt-5 flex flex-wrap gap-2"><Button look="main" onClick={() => local!.openTab(`/transactions${search}`)}>See them in Spensy</Button><Button to="/">Add another</Button><Button look="quiet" icon="chat" onClick={() => navigate('/', { state: { ask: true } })}>Ask AI</Button></div>
  </Page>
}
