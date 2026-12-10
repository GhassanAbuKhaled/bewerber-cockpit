/**
 * Where the campaign records live in the prototype: the browser's
 * localStorage, so the Cockpit, the landing page in its own tab and the
 * preview in the phone frame all read the same record. No database migration
 * for the demo; in production this file becomes a table `campaigns`.
 */
import { useSyncExternalStore } from 'react'
import type { Kampagne } from './record'

const KEY = 'bewerber-cockpit.kampagnen.v1'
const CHANGED = 'kampagnen-geaendert'

type Records = Record<string, Kampagne>

let cachedRaw: string | null = null
let cached: Records = {}

/** Parses only when the stored text changed, so React gets the same object back. */
function readAll(): Records {
  const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(KEY)
  if (raw !== cachedRaw) {
    cachedRaw = raw
    try {
      cached = raw ? (JSON.parse(raw) as Records) : {}
    } catch {
      cached = {}
    }
  }
  return cached
}

function writeAll(records: Records) {
  localStorage.setItem(KEY, JSON.stringify(records))
  // Other tabs and the preview frame hear the "storage" event; this page hears its own.
  window.dispatchEvent(new Event(CHANGED))
}

export function getCampaign(id: string): Kampagne | null {
  return readAll()[id] ?? null
}

export function latestCampaign(): Kampagne | null {
  return Object.values(readAll()).sort((a, b) => b.erstelltAm.localeCompare(a.erstelltAm))[0] ?? null
}

export function saveCampaign(campaign: Kampagne) {
  writeAll({ ...readAll(), [campaign.id]: campaign })
}

export function updateCampaign(id: string, change: (campaign: Kampagne) => Kampagne) {
  const current = getCampaign(id)
  if (current) saveCampaign(change(current))
}

function subscribe(onChange: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === KEY || event.key === null) onChange()
  }
  window.addEventListener('storage', onStorage)
  window.addEventListener(CHANGED, onChange)
  return () => {
    window.removeEventListener('storage', onStorage)
    window.removeEventListener(CHANGED, onChange)
  }
}

/** The record with this id, or the newest one when no id is given; null when there is none. */
export function useCampaign(id?: string | null): Kampagne | null {
  return useSyncExternalStore(
    subscribe,
    () => (id ? getCampaign(id) : latestCampaign()),
    () => null,
  )
}
