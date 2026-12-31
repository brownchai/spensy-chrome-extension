import { useEffect, useState } from 'react'
import { local } from './local.ts'

/** Nothing about the person is ever put in these addresses. What the chat needs goes by the clipboard, or as a file that the person attaches. */
export const CHATS = [['Claude', 'https://claude.ai/new'], ['ChatGPT', 'https://chatgpt.com/']] as const
export const openChat = (url: string) => { if (local) local.openChat(url); else window.open(url, '_blank', 'noopener') }

/** The names of the two things that can be under way in a chat. The panel shows the steps of one of them. */
export const STATEMENT = 'spensy-prompt-copied', ASKING = 'spensy-asking'
const FRESH = 30 * 60_000
/** Whether something was done in the last half hour, on any page of Spensy. The panel that opens beside the chat uses it to go on where the full page stopped. */
export function useRecent(key: string) {
  const look = () => Date.now() - Number(localStorage.getItem(key) ?? 0) < FRESH
  const [recent, set] = useState(look)
  useEffect(() => { const again = () => set(look()); addEventListener('storage', again); return () => removeEventListener('storage', again) }, [key])
  return [recent, (yes: boolean) => { if (yes) localStorage.setItem(key, String(Date.now())); else localStorage.removeItem(key); set(yes) }] as const
}
