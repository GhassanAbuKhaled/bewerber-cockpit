/**
 * Supabase Realtime for the cockpit: a new application or a finished scoring
 * shows up without a reload.
 *
 * The event is used as a signal only. Its payload is ignored; the list is
 * re-read through the normal query, so Row Level Security decides what the
 * user sees, exactly as before. Realtime itself also checks the SELECT policy
 * per subscriber (see the migration that adds the table to the publication).
 *
 * Without Realtime nothing breaks: the list keeps polling while a scoring is
 * open, and the live demo refreshes right after its own submit.
 */
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { supabase } from './supabase'

/** Subscribes while `enabled`. Returns true once the channel is connected. */
export function useApplicationsRealtime(enabled: boolean): boolean {
  const queryClient = useQueryClient()
  const [connected, setConnected] = useState(false)

  useEffect(() => {
    if (!enabled) return

    const refresh = () => {
      void queryClient.invalidateQueries({ queryKey: ['applications'] })
    }

    // A fresh topic per subscription: React mounts effects twice in development.
    const channel = supabase
      .channel(`applications:${crypto.randomUUID()}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'applications' }, refresh)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'applications' }, refresh)
      .subscribe((status) => setConnected(status === 'SUBSCRIBED'))

    return () => {
      setConnected(false)
      void supabase.removeChannel(channel)
    }
  }, [enabled, queryClient])

  return connected
}
