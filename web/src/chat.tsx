import { useEffect, useState, type ReactNode } from 'react'
import { local } from './local.ts'
import { Button, Menu, useToast, type MenuItem } from './ui.tsx'

/** Nothing about the person is ever put in these addresses. What the chat needs goes by the clipboard. */
const CHATS = { Claude: 'https://claude.ai/new', ChatGPT: 'https://chatgpt.com/' } as const
export type Chat = keyof typeof CHATS
const NAMES = Object.keys(CHATS) as Chat[]
const LAST = 'spensy-chat', NOW = 'spensy-in-chat', FRESH = 30 * 60_000
/** The chat used last. It comes first the next time. */
export const lastChat = () => NAMES.find(n => n === localStorage.getItem(LAST))

/** What was taken to a chat a short while ago. The panel beside the chat, and Spensy when the person comes back, go on from there. */
export interface InChat { what: 'statement' | 'ask'; chat?: Chat; question?: string; at: number }
const look = (): InChat | undefined => { try { const v = JSON.parse(localStorage.getItem(NOW)!); return Date.now() - v.at < FRESH ? v : undefined } catch { return undefined } }
export function useInChat() {
  const [now, set] = useState(look)
  useEffect(() => { const again = () => set(look()); addEventListener('storage', again); return () => removeEventListener('storage', again) }, [])
  return [now, (v: Omit<InChat, 'at'> | undefined) => {
    if (v) localStorage.setItem(NOW, JSON.stringify({ ...v, at: Date.now() })); else localStorage.removeItem(NOW)
    dispatchEvent(new StorageEvent('storage', { key: NOW })) // the browser only tells the other pages
  }] as const
}

/** Copies first: without it, the chat is of no use. */
export function useTake() {
  const toast = useToast()
  const [, setNow] = useInChat()
  /** `stay`: it is in that chat already, so only copy. */
  return async (text: string, to: Omit<InChat, 'at'>, stay?: Chat) => {
    try { await navigator.clipboard.writeText(text) }
    catch { toast({ text: 'Your browser did not allow copying. Click the button once more.', bad: true }); return false }
    setNow({ ...to, chat: to.chat ?? stay })
    if (to.chat) { localStorage.setItem(LAST, to.chat); if (local) local.openChat(CHATS[to.chat]); else window.open(CHATS[to.chat], '_blank', 'noopener') }
    return true
  }
}

/** Where to take it. The chat used last comes first; what is rarely needed is behind the dots. */
export function ChatButtons({ ready, onTake, more = [] }: { ready: boolean; onTake: (chat?: Chat) => void; more?: MenuItem[] }) {
  const last = lastChat(), names = [...NAMES].sort((a, b) => Number(b === last) - Number(a === last))
  return <div className="flex flex-wrap gap-2">{names.map(n => <Button key={n} look={n === last ? 'main' : 'soft'} disabled={!ready} onClick={() => onTake(n)}>Open {n}</Button>)}
    <Menu label="More" align="start" items={[{ label: 'Copy for another chat', disabled: !ready, onSelect: () => onTake() }, ...more]} /></div>
}

const Key = ({ children }: { children: ReactNode }) => <kbd className="mx-0.5 inline-block rounded-md border border-line-strong bg-surface px-1.5 font-sans text-sm font-medium whitespace-nowrap text-ink">{children}</kbd>
export const PasteKey = () => (matchMedia('(pointer: coarse)').matches ? <>paste</> : <>press <Key>{/mac|iphone|ipad/i.test(navigator.platform) ? '⌘ V' : 'Ctrl V'}</Key></>)
export const EnterKey = () => (matchMedia('(pointer: coarse)').matches ? <>send</> : <Key>Enter</Key>)
/** The one thing to do now, where the eye lands. */
export const Now = ({ children }: { children: ReactNode }) => <p role="status" className="rounded-xl bg-accent-soft px-4 py-3 leading-7">{children}</p>
