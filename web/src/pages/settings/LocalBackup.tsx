import { useQuery } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { client, saveFile, showTime, useSaveOnce } from '../../api.ts'
import { Icon } from '../../icons.tsx'
import { local } from '../../local.ts'
import { useStatus } from '../../LocalNotices.tsx'
import { Button, Cancel, Dialog, ErrorNote, List, Row, useToast } from '../../ui.tsx'

type Source = { name: string; bytes?: Uint8Array; copy?: string }
const WHY: Record<string, string> = { 'before-import': 'Before an import', 'before-import-undo': 'Before undoing an import', 'before-restore': 'Before opening a backup', 'before-update': 'Before an update', 'by-hand': 'Made by you' }

/** Opens the file dialog for a backup, and asks before it takes the place of what is here. */
export function OpenBackup({ children, look, replaces }: { children: string; look?: 'plain' | 'quiet'; /** There are records of their own to lose. */ replaces: boolean }) {
  const file = useRef<HTMLInputElement>(null)
  const toast = useToast()
  const [from, setFrom] = useState<Source | null>(null)
  const open = async (f: File) => {
    const bytes = new Uint8Array(await f.arrayBuffer())
    if (replaces) return setFrom({ name: f.name, bytes })
    local!.run('restore', { bytes }).catch(e => toast({ text: e.message, bad: true }))
  }
  return <>
    <input ref={file} type="file" accept=".db" className="hidden" aria-label="Backup file" onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) open(f) }} />
    <Button look={look} onClick={() => file.current!.click()}>{children}</Button>
    {from && <AskRestore from={from} onClose={() => setFrom(null)} />}
  </>
}
function AskRestore({ from, onClose }: { from: Source; onClose: () => void }) {
  const go = useSaveOnce(() => local!.run('restore', { bytes: from.bytes, copy: from.copy }))
  return <Dialog title="Replace your records?" onClose={onClose}>
    <p>Everything in Spensy now is replaced with {from.copy ? 'the records as they were' : 'the records in'} <strong className="wrap-anywhere">{from.name}</strong>. Spensy first keeps a copy of what you have now, under “Earlier copies”.</p>
    <div className="mt-3 empty:hidden"><ErrorNote error={go.error} /></div>
    <div className="mt-5 flex justify-end gap-2"><Cancel look="quiet" /><Button look="danger" disabled={go.isPending} onClick={() => go.mutate(undefined)}>{go.isPending ? 'Replacing…' : 'Replace'}</Button></div>
  </Dialog>
}

/** Backups of the browser extension: a folder the person chose, a file by hand, and copies inside the browser. */
export function LocalBackup() {
  const toast = useToast()
  const { data: status } = useStatus()
  const { data: copies } = useQuery({ queryKey: ['local-copies'], queryFn: () => local!.run<{ name: string; at: string; size: number }[]>('copies') })
  const [from, setFrom] = useState<Source | null>(null)
  if (!status) return null
  const { state, folder, at, error } = status.folder
  const act = async (f: () => Promise<unknown>, text: string) => { try { if (await f() !== false) { await client.invalidateQueries(); toast({ text }) } } catch (e) { await client.invalidateQueries(); toast({ text: `The backup was not saved. ${(e as Error).message}`, bad: true }) } }
  const last = at ? `Last saved ${showTime(at)}` : 'Not saved yet'
  const note = { none: 'Not set up. Spensy saves a file there after every change.', on: `To “${folder}”. ${last}.`, paused: `Paused: the browser asks for your permission to use “${folder}” again. ${last}.`, failed: `The last one to “${folder}” did not work: ${error} ${last}.` }[state]
  const download = async () => { const f = await local!.run<{ name: string; bytes: Uint8Array<ArrayBuffer> }>('file'); saveFile(new Blob([f.bytes], { type: 'application/vnd.sqlite3' }), f.name) }
  return <div className="mb-4 space-y-4">
    <List label="Backups">
      <Row title="Automatic backups" note={status.sample ? 'Not for the sample records.' : note} action={status.sample ? undefined : state === 'on' ? <span className="flex gap-1"><Button look="quiet" onClick={() => act(local!.chooseFolder, 'Backups go to the new folder')}>Change folder</Button><Button onClick={() => act(() => local!.run('save'), 'Backup made')}>Back up now</Button></span>
        : state === 'none' ? <Button onClick={() => act(local!.chooseFolder, 'Backups are on')}>Choose a folder</Button> : <Button onClick={() => act(local!.resumeFolder, 'Backups are on')}>Turn on again</Button>} />
      <Row title="A backup file" note="To keep somewhere else, or to move to another computer" action={<Button icon="download" aria-label="Download a backup file" onClick={() => act(download, 'Backup downloaded')}>Download</Button>} />
      <Row title="Open a backup" note="Replaces everything in Spensy. Backups of the Mac app work too." action={<OpenBackup replaces={!status.sample}>Choose a file</OpenBackup>} />
    </List>
    {copies && copies.length > 0 && <details className="group panel"><summary className="flex min-h-12 list-none items-center gap-3 px-4 font-medium hover:bg-sunken focus-visible:outline-offset-[-3px] md:px-5 [&::-webkit-details-marker]:hidden"><span className="flex-1">Earlier copies in this browser ({copies.length})</span><Icon name="down" size={18} className="text-muted group-open:rotate-180" /></summary>
      <div className="border-t border-line"><List label="Earlier copies" bare>{copies.map(c => <Row key={c.name} title={WHY[c.name.replace(/^\S+ (.*)\.db$/, '$1')] ?? 'Copy'} note={showTime(c.at)} action={<Button look="quiet" aria-label={`Go back to ${showTime(c.at)}`} onClick={() => setFrom({ name: showTime(c.at), copy: c.name })}>Go back to this</Button>} />)}</List></div></details>}
    {from && <AskRestore from={from} onClose={() => setFrom(null)} />}
  </div>
}
