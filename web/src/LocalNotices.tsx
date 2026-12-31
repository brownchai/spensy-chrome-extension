import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { client } from './api.ts'
import { local, type Status } from './local.ts'
import { Button, Cancel, Dialog, ErrorNote, Notice, useToast } from './ui.tsx'

export const useStatus = () => useQuery({ queryKey: ['local-status'], queryFn: () => local!.run<Status>('status'), enabled: Boolean(local) })

/** Keeps this page's figures the same as in every other open page of Spensy. */
export function useOtherPages() {
  useEffect(() => local?.onChange(() => { client.invalidateQueries() }), [])
}

/** Above every page: that these are sample records, or that the backups need the person. */
export function LocalNotices() {
  const { data } = useStatus()
  const { pathname } = useLocation()
  const toast = useToast()
  const [asking, setAsking] = useState(false)
  const [error, setError] = useState<Error | null>(null)
  const [later, setLater] = useState(false)
  if (!data) return null
  const act = async (f: () => Promise<boolean>) => { try { if (await f()) { await client.invalidateQueries(); toast({ text: 'Backups are on' }) } } catch (e) { toast({ text: `The backup was not saved. ${(e as Error).message}`, bad: true }) } }
  const { state, folder } = data.folder
  const notice = data.sample ? <Notice action={<Button onClick={() => setAsking(true)}>Start with my own</Button>}>These are sample records, for an invented household. Try anything.</Notice>
    : local!.panel || pathname === '/settings' ? null
    : state === 'paused' ? <Notice tone="warn" action={<Button onClick={() => act(local!.resumeFolder)}>Turn on again</Button>}>Backups to “{folder}” are paused, because the browser asks for your permission again. Choose “Allow on every visit” if it offers that.</Notice>
    : state === 'failed' ? <Notice tone="warn" action={<Button to="/settings">See backups</Button>}>The last backup to “{folder}” did not work.</Notice>
    : state === 'none' && data.records > 0 && !later ? <Notice tone="warn" action={<span className="flex gap-1"><Button look="quiet" onClick={() => setLater(true)}>Later</Button><Button onClick={() => act(local!.chooseFolder)}>Choose a folder</Button></span>}>Your records are only inside this browser. Choose a folder for automatic backups.</Notice>
    : null
  return <>
    {notice && <div className="mx-auto max-w-[1144px] px-4 pt-4 md:px-8">{notice}</div>}
    {asking && <Dialog title="Start with your own records?" onClose={() => setAsking(false)}>
      <p>The sample records are removed, with anything you added to them.</p><ErrorNote error={error} />
      <div className="mt-5 flex justify-end gap-2"><Cancel look="quiet" /><Button look="main" onClick={() => local!.run('clearSample').catch(setError)}>Remove the sample</Button></div></Dialog>}
  </>
}
