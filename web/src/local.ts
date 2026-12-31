/** What the browser extension can do that the installed app does outside its pages. Undefined in the installed app. */
export interface FolderState { state: 'none' | 'on' | 'paused' | 'failed'; folder?: string; at?: string; error?: string }
export interface Status { sample: boolean; folder: FolderState; records: number }
export interface Local {
  /** In the narrow panel beside another page. */
  panel: boolean
  ask: (path: string, init: { method?: string; headers?: Record<string, string>; body?: string }) => Promise<Response>
  /** Asks the engine for one of its tasks: status, save, copies, file, restore, sample, clearSample. */
  run: <T = void>(task: string, arg?: unknown) => Promise<T>
  /** Must follow a click. False when the person changed their mind. */
  chooseFolder: () => Promise<boolean>
  resumeFolder: () => Promise<boolean>
  /** Opens a page of Spensy in a tab of its own. */
  openTab: (path: string) => void
  /** Opens an AI chat in a new tab, with Spensy's panel beside it. Must follow a click. */
  openChat: (url: string) => void
  /** Calls back when another page changed the records, or a backup was written. */
  onChange: (f: () => void) => () => void
}
export const local = (globalThis as { spensyLocal?: Local }).spensyLocal

/** The address inside Spensy. In the extension it stands after the #, because an extension has files and no server. */
export const here = (): { pathname: string; search: string } => (local ? new URL(location.hash.slice(1) || '/', 'http://spensy') : location)
