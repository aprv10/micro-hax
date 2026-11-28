import { useEffect, useRef, useState } from 'react'
import type { QueryClient } from '@tanstack/react-query'
import type { ProjectInput } from '../lib/api'
import { readRecord, removeRecord, writeRecord } from './device'

const MAX_AGE = 7 * 24 * 60 * 60 * 1000
const allowed = new Set(['profile', 'projects', 'project', 'team-plan'])

type Entry = { key: readonly unknown[]; data: unknown; updatedAt: number }
type Snapshot = { version: 1; savedAt: number; entries: Entry[] }

function cacheKey(account: string) { return 'formation.offline.' + account }
function draftKey(account: string) { return 'formation.draft.' + account }

export function useOnline() {
  const [online, set] = useState(navigator.onLine)
  useEffect(() => {
    const listener = () => set(navigator.onLine)
    window.addEventListener('online', listener)
    window.addEventListener('offline', listener)
    listener()
    return () => {
      window.removeEventListener('online', listener)
      window.removeEventListener('offline', listener)
    }
  }, [])
  return online
}

export function useOfflineCache(client: QueryClient, account?: string) {
  const [ready, setReady] = useState<string | undefined>()
  const [lastSync, setLastSync] = useState(0)
  const cancel = useRef<(() => void) | undefined>(undefined)
  const writer = useRef<Promise<void>>(Promise.resolve())

  useEffect(() => {
    if (!account) return
    let disposed = false
    let timer: ReturnType<typeof setTimeout> | undefined
    let unsubscribe: (() => void) | undefined
    setLastSync(0)
    const stop = () => {
      disposed = true
      clearTimeout(timer)
      unsubscribe?.()
    }
    cancel.current = stop
    const key = cacheKey(account)
    function persist() {
      const now = Date.now()
      const entries: Entry[] = client.getQueryCache().getAll()
        .filter(query => allowed.has(String(query.queryKey[0])) && query.state.data !== undefined
          && now - query.state.dataUpdatedAt < MAX_AGE)
        .sort((a, b) => b.state.dataUpdatedAt - a.state.dataUpdatedAt)
        .slice(0, 35).map(query => ({
          key: query.queryKey, data: query.state.data, updatedAt: query.state.dataUpdatedAt,
        }))
      const snapshot: Snapshot = { version: 1, entries, savedAt: Math.max(0, ...entries.map(entry => entry.updatedAt)) }
      while (JSON.stringify(snapshot).length > 380_000 && entries.length > 1) entries.pop()
      writer.current = writer.current.catch(() => {}).then(async () => {
        if (disposed) return
        await writeRecord(key, JSON.stringify(snapshot))
        if (!disposed) setLastSync(snapshot.savedAt)
      }).catch(() => {})
    }
    void readRecord(key).then(raw => {
      if (disposed || !raw) return
      const saved = JSON.parse(raw) as Snapshot
      if (saved.version !== 1 || !Array.isArray(saved.entries) || Date.now() - saved.savedAt > MAX_AGE) return
      for (const entry of saved.entries) {
        if (Array.isArray(entry.key) && allowed.has(String(entry.key[0])) && Date.now() - entry.updatedAt < MAX_AGE) {
          client.setQueryData(entry.key, entry.data, { updatedAt: entry.updatedAt })
        }
      }
      setLastSync(saved.savedAt)
    }).catch(() => {}).finally(() => {
      if (disposed) return
      setReady(account)
      unsubscribe = client.getQueryCache().subscribe(event => {
        if (event.type === 'updated' && event.action.type === 'success' && navigator.onLine
          && allowed.has(String(event.query.queryKey[0]))) {
          clearTimeout(timer)
          const type = event.query.queryKey[0]
          if (event.action.manual || type === 'profile' || type === 'project') persist()
          else timer = setTimeout(persist, 230)
        }
      })
    })
    return stop
  }, [client, account])

  return {
    ready: !account || account === ready,
    lastSync,
    clear: async () => {
      cancel.current?.()
      await writer.current
      if (account) await Promise.allSettled([removeRecord(cacheKey(account)), removeRecord(draftKey(account))])
    },
  }
}

export function saveProjectDraft(account: string, project: ProjectInput) {
  return writeRecord(draftKey(account), JSON.stringify(project))
}

export async function readProjectDraft(account: string) {
  const raw = await readRecord(draftKey(account))
  return raw ? JSON.parse(raw) as ProjectInput : null
}

export function clearProjectDraft(account: string) {
  return removeRecord(draftKey(account))
}
