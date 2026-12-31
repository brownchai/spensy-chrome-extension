// Takes the place of server/backup.ts, for the same callers.
import { keepCopy } from './store.ts'
export const localDate = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const eventBackup = (db: any, event: string) => keepCopy(db.bytes(), `before-${event}`)
export const backup = (db: any) => keepCopy(db.bytes(), 'by-hand')
export const listBackups = () => []
