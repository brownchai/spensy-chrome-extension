import { useState } from 'react'
import { addMonths } from '../../shared/report.ts'
import { query, saveFile, useApp, useData } from './api.ts'
import { ASKING, CHATS, openChat, useRecent } from './chat.ts'
import { Icon } from './icons.tsx'
import { Button, Dialog, ErrorNote, Notice, Segmented, useToast } from './ui.tsx'

interface ForChat { prompt: string; file: string; name: string; payments: number; investments: number }
type Period = 'all' | 'year'
export const useAsking = () => useRecent(ASKING)

/** Opens the way to ask an AI chat about these records. */
export function AskAI({ look }: { look?: 'soft' | 'plain' }) {
  const [open, setOpen] = useState(false)
  return <><Button look={look ?? 'soft'} icon="chat" onClick={() => setOpen(true)}>Ask AI</Button>{open && <AskDialog onClose={() => setOpen(false)} />}</>
}

function AskDialog({ onClose }: { onClose: () => void }) {
  const app = useApp()
  const toast = useToast()
  const [, setAsking] = useAsking()
  const [period, setPeriod] = useState<Period>('all')
  const [sent, setSent] = useState(false)
  // From the first day of a month, so every month in the file is whole.
  const from = period === 'year' ? `${addMonths(app.months[0], -11)}-01` : undefined
  const { data, error } = useData<ForChat>(`/for-chat${query({ from })}`)
  const start = async (chat: string) => {
    try { await navigator.clipboard.writeText(data!.prompt) }
    catch { return toast({ text: 'Your browser did not allow copying. Click the button once more.', bad: true }) }
    save(data!)
    setAsking(true); setSent(true)
    openChat(chat)
  }
  const long = app.months.length > 12
  return (
    <Dialog title="Ask AI about your spending" onClose={onClose}>
      {sent && data ? <><AskSteps /><div className="mt-5 flex justify-end"><Button look="main" onClick={onClose}>Done</Button></div></> : <>
        <p>Chat with Claude or ChatGPT about your records: where to cut back, what a trip really cost, or anything else.</p>
        {long && <div className="mt-4"><Segmented label="Which records" value={period} onChange={setPeriod} options={[['all', 'All records'], ['year', 'Last 12 months']]} /></div>}
        <p className="mt-4 text-muted">{data ? `${data.payments.toLocaleString('en-IN')} payments` : 'Your payments'}, with people, accounts, chapters, goals{data?.investments === 0 ? ' and bills' : ', bills and investments'}, go into one file. You attach it to the chat yourself.</p>
        <div className="mt-4"><Notice>The company behind the chat will see everything in the file. Its privacy settings apply, so check whether it may train on your chats.</Notice></div>
        {error && <div className="mt-4"><ErrorNote error={error} /></div>}
        <div className="mt-5 flex flex-wrap gap-2">{CHATS.map(([name, url]) => <Button key={name} look="soft" disabled={!data} onClick={() => start(url)}>Open {name}</Button>)}</div>
        <p className="mt-2 text-sm text-muted">This saves the file, copies a prompt and opens the chat.</p>
      </>}
    </Dialog>
  )
}
const save = (d: ForChat) => saveFile(new Blob([d.file], { type: 'text/plain;charset=utf-8' }), d.name)

/** What is left to do in the chat. In the dialog, and in the panel beside the chat. */
export function AskSteps() {
  const toast = useToast()
  const { data, error } = useData<ForChat>('/for-chat')
  const step = (n: number, text: string) => <li className="flex gap-3"><span aria-hidden className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent-soft text-sm font-semibold text-accent">{n}</span><span className="pt-0.5">{text}</span></li>
  return <>
    <p className="flex items-center gap-1.5 text-good"><Icon name="check" size={18} />The file is saved and the prompt is copied.</p>
    <ol className="mt-4 space-y-3">
      {step(1, 'In the chat, paste the prompt.')}
      {step(2, `Attach the newest “Spensy records” file from your Downloads folder.`)}
      {step(3, 'Send it, then ask whatever you like.')}
    </ol>
    <ErrorNote error={error} />
    <p className="mt-4 text-sm text-muted">The chat cannot change anything in Spensy. It does not see later changes either: save a new file for that.</p>
    <div className="mt-3 -ml-3.5 flex flex-wrap">
      <Button look="quiet" disabled={!data} onClick={() => navigator.clipboard.writeText(data!.prompt).then(() => toast({ text: 'Prompt copied' }), () => toast({ text: 'Your browser did not allow copying. Click the button once more.', bad: true }))}>Copy the prompt again</Button>
      <Button look="quiet" disabled={!data} onClick={() => save(data!)}>Save all records again</Button>
    </div>
  </>
}
