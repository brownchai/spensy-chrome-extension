import { useRef, useState } from 'react'
import { saveFile, showMonth, useApp, useData } from './api.ts'
import { ChatButtons, EnterKey, lastChat, Now, PasteKey, useInChat, useTake, type Chat, type InChat } from './chat.tsx'
import { Button, Dialog, ErrorNote, Menu, useToast } from './ui.tsx'

interface ForChat { text: string; file: string; name: string; chapter?: string }
const ANY = 'Show me the three most useful things you see in my spending, then suggest three questions I could ask.'

/** Opens the way to ask an AI chat about these records. */
export function AskAI() {
  const [open, setOpen] = useState(false)
  return <><Button look="soft" icon="chat" onClick={() => setOpen(true)}>Ask AI</Button>
    {open && <Dialog title="Ask about your money" dirty={false} onClose={() => setOpen(false)}><AskFlow /></Dialog>}</>
}

/** A question, then the chat. The question and the records travel together, so pasting once is all there is to do. `resume` goes on with what another page began. */
export function AskFlow({ resume }: { resume?: boolean }) {
  const app = useApp()
  const take = useTake()
  const toast = useToast()
  const [now, setNow] = useInChat()
  const [here, setHere] = useState(false)
  const [question, setQuestion] = useState('')
  const box = useRef<HTMLTextAreaElement>(null), buttons = useRef<HTMLDivElement>(null)
  const { data, error } = useData<ForChat>('/for-chat')
  const asked = now?.what === 'ask' && (resume || here) ? now : undefined
  // One line: the records below it are counted from the top.
  const whole = (q: string, records: string) => `${q.replace(/\s+/g, ' ').trim() || ANY}\n${records}`
  const go = async (chat?: Chat) => { if (data && await take(whole(question, data.text), { what: 'ask', chat, question })) setHere(true) }

  const copyAgain = async (a: InChat) => { if (data && await take(whole(a.question ?? '', data.text), { what: 'ask', question: a.question }, a.chat)) toast({ text: 'Copied' }) }

  if (asked) return <>
    <Now>In {asked.chat ?? 'your chat'}, <PasteKey />, then <EnterKey />.</Now>
    <p className="mt-3 text-muted">Your question and your records are copied. Keep asking there for as long as you like.</p>
    <div className="mt-5 flex flex-wrap gap-2">
      <Button onClick={() => { setNow(undefined); setHere(false); setQuestion('') }}>Ask something else</Button>
      <Menu label="More" align="start" items={[
        { label: 'Copy again', disabled: !data, onSelect: () => { void copyAgain(asked) } },
        { label: 'Save as a file', disabled: !data, onSelect: () => { void saveFile(new Blob([whole(asked.question ?? '', data!.file)], { type: 'text/plain;charset=utf-8' }), data!.name) } }]} />
    </div>
  </>
  const ideas = ['Where can I cut back?', app.months[0] && `What changed in ${showMonth(app.months[0]).split(' ')[0]}?`, data?.chapter && `What did ${data.chapter} cost in all?`, 'Which subscriptions could I cancel?'].filter(x => !!x).slice(0, 3) as string[]
  return <>
    <textarea ref={box} data-autofocus aria-label="Your question" rows={2} maxLength={1000} className="field block !h-auto w-full resize-none py-2.5" placeholder="Ask anything" value={question} onChange={e => setQuestion(e.target.value)}
      onKeyDown={e => {
        if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return
        e.preventDefault()
        const last = lastChat()
        if (last) void go(last); else buttons.current?.querySelector('button')?.focus()
      }} />
    <div className="mt-2.5 flex flex-wrap gap-2" role="group" aria-label="Ideas">{ideas.map(q => <button key={q} type="button" className="min-h-11 rounded-full border border-line-strong px-3 text-left hover:bg-sunken md:min-h-8" onClick={() => { setQuestion(q); box.current?.focus() }}>{q}</button>)}</div>
    <div className="mt-5" ref={buttons}><ChatButtons ready={Boolean(data)} onTake={go} /></div>
    {error && <div className="mt-3"><ErrorNote error={error} /></div>}
  </>
}
