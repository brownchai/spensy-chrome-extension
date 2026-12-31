import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { readAnswer } from '../../shared/answer.ts'
import { api, useData, useSaveOnce } from './api.ts'
import { ChatButtons, EnterKey, Now, PasteKey, useInChat, useTake } from './chat.tsx'
import { Button, Dialog, ErrorNote } from './ui.tsx'

/** Opens the way to add a statement, wherever records are missing. */
export function AddStatement({ look = 'soft' }: { look?: 'soft' | 'plain' | 'main' }) {
  const [open, setOpen] = useState(false)
  return <><Button look={look} icon="upload" onClick={() => setOpen(true)}>Add statement</Button>
    {open && <Dialog title="Add a statement" dirty={false} onClose={() => setOpen(false)}><StatementFlow /></Dialog>}</>
}

/** From a statement to rows to check, one thing at a time: open the chat, then bring its answer back. */
export function StatementFlow() {
  const navigate = useNavigate()
  const take = useTake()
  const file = useRef<HTMLInputElement>(null)
  const [now, setNow] = useInChat()
  const [has, setHas] = useState(false)
  const [text, setText] = useState('')
  const { data: guide, error: noGuide } = useData<{ text: string }>('/import-guide')
  const read = useSaveOnce(async (answer: string) => api<{ id: number }>('/imports', 'POST', { name: 'Statement', data: readAnswer(answer) }))
  const send = (answer: string) => read.mutate(answer, { onSuccess: r => { setText(''); setNow(undefined); navigate(`/import/${r.id}`) } })
  const taken = now?.what === 'statement' ? now : undefined, back = Boolean(taken) || has
  // An answer can be pasted anywhere here, without aiming for the box.
  const paste = useRef(send)
  paste.current = send
  useEffect(() => {
    const pasted = (e: ClipboardEvent) => {
      const got = e.clipboardData?.getData('text/plain') ?? ''
      if (e.defaultPrevented || !got.trim() || (e.target instanceof HTMLTextAreaElement ? e.target.value.trim() : !got.includes('"transactions"'))) return
      e.preventDefault(); setHas(true); setText(got); paste.current(got)
    }
    document.addEventListener('paste', pasted)
    return () => document.removeEventListener('paste', pasted)
  }, [])
  const chooser = <input ref={file} type="file" accept=".json,.txt,.md,application/json" className="hidden" aria-label="The AI’s answer as a file"
    onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) send(await f.text()) }} />

  if (!back) return <>
    <p>Your AI chat turns a PDF, screenshot or CSV into rows, and you check them.</p>
    <div className="mt-5"><ChatButtons ready={Boolean(guide)} onTake={chat => { void take(guide!.text, { what: 'statement', chat }) }} more={[{ label: 'I have the answer', onSelect: () => setHas(true) }]} /></div>
    {noGuide && <div className="mt-3"><ErrorNote error={noGuide} /></div>}
  </>
  return <>
    {taken && <Now>In {taken.chat ?? 'your chat'}, <PasteKey />, attach your statement, then <EnterKey />.</Now>}
    <label className={`block font-medium ${taken ? 'mt-5' : ''}`}>{taken ? 'Then copy its answer and paste it here' : 'Paste the answer here'}
      <textarea key={taken ? 'taken' : 'has'} autoFocus data-autofocus placeholder="Paste here" aria-label="The AI’s answer" className="field mt-2 block !h-24 w-full resize-none border-dashed py-2 font-mono text-sm font-normal" value={text} spellCheck={false} disabled={read.isPending} onChange={e => setText(e.target.value)} /></label>
    {read.error && <div className="mt-2.5"><ErrorNote error={read.error} /></div>}
    <div className="mt-3 flex flex-wrap gap-2">
      {(text.trim() || read.isPending) && <Button look="main" disabled={read.isPending} onClick={() => send(text)}>{read.isPending ? 'Reading…' : 'Check the rows'}</Button>}
      {chooser}<Button look="quiet" className={text.trim() ? '' : '-ml-3.5'} onClick={() => file.current!.click()}>Open a file</Button>
      <Button look="quiet" onClick={() => { setNow(undefined); setHas(false); setText(''); read.reset() }}>Start again</Button>
    </div>
  </>
}
