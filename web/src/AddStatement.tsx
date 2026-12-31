import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { readAnswer } from '../../shared/answer.ts'
import { api, useData, useSaveOnce } from './api.ts'
import { Icon } from './icons.tsx'
import { local } from './local.ts'
import { Button, ErrorNote, useToast } from './ui.tsx'

/** The prompt is never put in these addresses: it holds the names of people and accounts. It goes by the clipboard. */
const CHATS = [['Claude', 'https://claude.ai/new'], ['ChatGPT', 'https://chatgpt.com/']] as const

/** When the prompt was last copied, so the panel that opens beside the chat knows that the first step is done. */
const COPIED = 'spensy-prompt-copied', FRESH = 30 * 60_000
const copiedLately = () => Date.now() - Number(localStorage.getItem(COPIED) ?? 0) < FRESH
function useCopied() {
  const [copied, set] = useState(copiedLately)
  useEffect(() => { const look = () => set(copiedLately()); addEventListener('storage', look); return () => removeEventListener('storage', look) }, [])
  return [copied, (yes: boolean) => { if (yes) localStorage.setItem(COPIED, String(Date.now())); else localStorage.removeItem(COPIED); set(yes) }] as const
}

const Step = ({ n, title, state, children }: { n: number; title: string; state?: 'now' | 'done'; children: ReactNode }) => (
  <li className="flex gap-3" aria-current={state === 'now' ? 'step' : undefined}>
    <span aria-hidden className={`flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold tabular-nums ${state === 'now' ? 'bg-accent text-on-accent' : 'bg-accent-soft text-accent'}`}>{state === 'done' ? <Icon name="check" size={16} /> : n}</span>
    <div className="min-w-0 flex-1 pt-0.5"><h3 className="font-medium">{title}</h3>{children}</div></li>
)

/** From a statement to rows to check: take the prompt to an AI chat, and bring the answer back. `across` puts the steps side by side where there is room. */
export function AddStatement({ across }: { across?: boolean }) {
  const toast = useToast()
  const navigate = useNavigate()
  const file = useRef<HTMLInputElement>(null)
  const [text, setText] = useState('')
  const [copied, setCopied] = useCopied()
  const { data: guide, error: noGuide } = useData<{ text: string }>('/import-guide')
  /** Copies first: without the prompt, the chat is of no use. */
  const start = async (chat?: string) => {
    try { await navigator.clipboard.writeText(guide!.text) }
    catch { return toast({ text: 'Your browser did not allow copying. Click the button once more.', bad: true }) }
    setCopied(true)
    if (chat && local) local.openChat(chat); else if (chat) window.open(chat, '_blank', 'noopener')
  }
  const read = useSaveOnce(async (answer: string) => api<{ id: number }>('/imports', 'POST', { name: 'Statement', data: readAnswer(answer) }))
  const send = (answer: string) => read.mutate(answer, { onSuccess: r => { setText(''); setCopied(false); navigate(`/import/${r.id}`) } })
  // In the panel a chat is usually open already, so the prompt is all it needs.
  const beside = Boolean(local?.panel)
  return <>
    <ol className={across ? 'grid gap-x-8 gap-y-6 lg:grid-cols-3' : 'space-y-6'}>
      <Step n={1} title={beside ? 'Copy the prompt' : 'Open your AI chat'} state={copied ? 'done' : 'now'}>
        <p className="mb-2.5 text-muted">{beside ? 'It tells the AI how to read a statement, with the names you use here.' : 'This also copies a prompt that tells it what to do.'}</p>
        <div className={beside ? '' : 'space-y-1'}>
          {!beside && <div className="flex flex-wrap gap-2">{CHATS.map(([name, url]) => <Button key={name} look="soft" disabled={!guide} aria-label={`Copy the prompt and open ${name}`} onClick={() => start(url)}>{name}</Button>)}</div>}
          <Button className={beside ? '' : '-ml-3.5'} look={!beside ? 'quiet' : copied ? 'plain' : 'main'} icon={copied ? 'check' : undefined} disabled={!guide} onClick={() => start()}>{copied ? 'Copied' : beside ? 'Copy prompt' : 'Copy for another chat'}</Button>
        </div>
        <ErrorNote error={noGuide} />
      </Step>
      <Step n={2} title="Paste it, with your statement" state={copied ? 'now' : undefined}>
        <p className="text-muted">In the chat, paste the prompt and attach the PDF, screenshot or CSV. Say whose account it is, then send.</p>
        <span role="status" className="sr-only">{copied && 'The prompt is copied. Paste it into your AI chat.'}</span>
      </Step>
      <Step n={3} title="Paste the answer here">
        <p className="mb-2.5 text-muted">Copy the AI’s whole answer. You check every row before it counts.</p>
        <textarea aria-label="The AI’s answer" className={`field block w-full resize-y py-2 font-mono text-sm ${across ? '!h-11' : '!h-28'}`} placeholder="Paste the answer" value={text} spellCheck={false} disabled={read.isPending}
          onChange={e => setText(e.target.value)}
          onPaste={e => { const pasted = e.clipboardData.getData('text/plain'); if (!text.trim() && pasted.trim()) { e.preventDefault(); setText(pasted); send(pasted) } }} />
        {read.error && <div className="mt-2.5"><ErrorNote error={read.error} /></div>}
        <div className="mt-2.5 flex flex-wrap gap-2 empty:hidden">
          {(text.trim() || read.isPending) && <Button look="main" disabled={read.isPending} onClick={() => send(text)}>{read.isPending ? 'Reading…' : 'Check the rows'}</Button>}
          <input ref={file} type="file" accept=".json,.txt,.md,application/json" className="hidden" aria-label="The AI’s answer as a file"
            onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) send(await f.text()) }} />
          <Button look="quiet" className={text.trim() ? '' : '-ml-3.5'} onClick={() => file.current!.click()}>Or open a file</Button>
        </div>
      </Step>
    </ol>
    <p className="mt-5 max-w-[80ch] text-sm text-muted">The AI chat sees the statement you attach and the names in the prompt. Spensy itself sends nothing.</p>
  </>
}
