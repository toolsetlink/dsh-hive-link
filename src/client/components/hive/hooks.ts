import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { soundHub } from '../../audio'
import { NS } from '../../i18n'
import type { Translate } from '../../model'
import { SwarmStore } from '../../store'

export interface ClientCtxLike {
  get(name: string): unknown
  locale?: {
    bind(ns: string): Translate
    subscribe?(listener: () => void): () => void
  }
}

export function useClientT(client: ClientCtxLike): Translate {
  const [version, setVersion] = useState(0)
  useEffect(() => {
    const locale = client.locale
    if (locale === undefined || typeof locale.subscribe !== 'function') return
    return locale.subscribe(() => setVersion(value => value + 1))
  }, [client])
  return useMemo(() => {
    const locale = client.locale
    return locale !== undefined && typeof locale.bind === 'function'
      ? locale.bind(NS)
      : (key: string) => key
  }, [client, version])
}

export function useSwarm(client: ClientCtxLike, sessionId: string, priority: number) {
  const t = useClientT(client)
  const store = useMemo(() => new SwarmStore(client, sessionId, t), [client, sessionId, t])
  useEffect(() => {
    store.start()
    return () => { store.dispose() }
  }, [store])
  useEffect(() => soundHub.attach(store, priority), [store, priority])
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot)
  return { snapshot, t }
}

export function useNow(intervalMs: number): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs)
    return () => window.clearInterval(timer)
  }, [intervalMs])
  return now
}

export function useSoundPrefs() {
  return useSyncExternalStore(soundHub.subscribe, soundHub.getSnapshot, soundHub.getSnapshot)
}
