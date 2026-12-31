import { useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { readAnswer } from '../../shared/answer.ts'
import { api, useData, useSaveOnce } from './api.ts'
import { Button, ErrorNote, useToast } from './ui.tsx'

const Step = ({ n, title, children }: { n: number; title: string; children: ReactNode }) => (
  <li className="flex gap-3"><span aria-hidden className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent-soft text-sm font-semibold text-accent tabular-nums">{n}</span>
    <div className="min-w-0 flex-1 pt-0.5"><h3 className="font-medium">{title}</h3>{children}</div></li>
)

/** From a statement to rows to check: copy the prompt, take it to an AI chat, and bring the answer back. */
export function AddStatement() {
  const toast = useToast()
  const navigate = useNavigate()
  const file = useRef<HTMLInputElement>(null)
  const [text, setText] = useState('')
  const [copied, setCopied] = useState(false)
  const { data: guide, error: noGuide } = useData<{ text: string }>('/import-guide')
  const copy = async () => {
    try { await navigator.clipboard.writeText(guide!.text); setCopied(true) }
    catch { toast({ text: 'Your browser did not allow copying. Click the button once more.', bad: true }) }
  }
  const read = useSaveOnce(async (answer: string) => api<{ id: number }>('/imports', 'POST', { name: 'Statement', data: readAnswer(answer) }))
  const send = (answer: string) => read.mutate(answer, { onSuccess: r => { setText(''); navigate(`/import/${r.id}`) } })
  return <>
    <ol className="space-y-6">
      <Step n={1} title="Copy the prompt">
        <p className="mb-2.5 text-muted">It tells the AI how to read a statement, with the names you use here.</p>
        <Button look={copied ? 'plain' : 'main'} icon={copied ? 'check' : undefined} disabled={!guide} onClick={copy}>{copied ? 'Copied' : 'Copy prompt'}</Button>
        <span role="status" className="ml-3 text-muted">{copied && 'Now go to your AI chat.'}</span>
        <ErrorNote error={noGuide} />
      </Step>
      <Step n={2} title="Paste it into your AI chat, with the statement">
        <p className="text-muted">Any chat that reads files will do, such as Claude or ChatGPT. Attach the PDF, screenshot or CSV, and say whose account it is.</p>
      </Step>
      <Step n={3} title="Paste the answer here">
        <p className="mb-2.5 text-muted">Copy the AI’s whole answer. You check every row before it counts.</p>
        <textarea aria-label="The AI’s answer" className="field block !h-28 w-full resize-y py-2 font-mono text-sm" placeholder="Paste the answer" value={text} spellCheck={false} disabled={read.isPending}
          onChange={e => setText(e.target.value)}
          onPaste={e => { const pasted = e.clipboardData.getData('text/plain'); if (!text.trim() && pasted.trim()) { e.preventDefault(); setText(pasted); send(pasted) } }} />
        {read.error && <div className="mt-2.5"><ErrorNote error={read.error} /></div>}
        <div className="mt-2.5 flex flex-wrap gap-2">
          <Button look={copied ? 'main' : 'plain'} disabled={!text.trim() || read.isPending} onClick={() => send(text)}>{read.isPending ? 'Reading…' : 'Check the rows'}</Button>
          <input ref={file} type="file" accept=".json,.txt,.md,application/json" className="hidden" aria-label="The AI’s answer as a file"
            onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) send(await f.text()) }} />
          <Button look="quiet" onClick={() => file.current!.click()}>Or open a file</Button>
        </div>
      </Step>
    </ol>
    <p className="mt-5 max-w-[65ch] text-sm text-muted">The AI chat sees the statement you attach and the names in the prompt. Spensy itself sends nothing.</p>
  </>
}
