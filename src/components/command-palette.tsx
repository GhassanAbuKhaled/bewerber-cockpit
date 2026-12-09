import { Command } from 'cmdk'
import {
  BriefcaseMedicalIcon,
  Building2Icon,
  ClipboardCheckIcon,
  Columns3Icon,
  LayoutListIcon,
  LogInIcon,
  LogOutIcon,
  RadioIcon,
  SearchIcon,
  ShieldCheckIcon,
  type LucideIcon,
} from 'lucide-react'
import { Dialog } from 'radix-ui'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { ScoreRing } from '@/components/score-ring'
import { StatusChip } from '@/components/status-select'
import { fullName } from '@/lib/applicant'
import { useAuth } from '@/lib/auth-context'
import { useApplications, useProfile } from '@/lib/queries'
import { supabase } from '@/lib/supabase'

const ITEM_CLASS =
  'flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-[0.9375rem] outline-none data-[selected=true]:bg-petrol-50 data-[selected=true]:text-petrol-900'

function isApple(): boolean {
  return typeof navigator !== 'undefined' && /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent)
}

/**
 * Search field in the header plus the palette behind it (Cmd/Ctrl + K):
 * find an applicant by name, or jump to a page.
 */
export function CommandPalette({ tone = 'petrol' }: { tone?: 'petrol' | 'light' }) {
  const [open, setOpen] = useState(false)
  const [shortcut] = useState(() => (isApple() ? '⌘K' : 'Strg K'))
  const { session } = useAuth()
  const profile = useProfile(session?.user.id)
  const navigate = useNavigate()
  const isAgency = profile.data?.role === 'agentur'
  const seesApplications = Boolean(session && profile.data && !isAgency)

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault()
        setOpen((current) => !current)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  function go(to: string) {
    setOpen(false)
    navigate(to)
  }

  async function signOut() {
    setOpen(false)
    await supabase.auth.signOut()
    navigate('/', { replace: true })
  }

  const pages: Array<{ label: string; to: string; icon: LucideIcon; keywords?: string[]; show: boolean }> = [
    { label: 'Live-Demo', to: '/live', icon: RadioIcon, keywords: ['handy', 'vorführung'], show: true },
    {
      label: 'Bewerbungen als Liste',
      to: '/dashboard',
      icon: LayoutListIcon,
      keywords: ['cockpit'],
      show: seesApplications,
    },
    {
      label: 'Bewerbungen als Pipeline',
      to: '/dashboard?ansicht=pipeline',
      icon: Columns3Icon,
      keywords: ['board', 'kanban', 'status'],
      show: seesApplications,
    },
    {
      label: 'Leads',
      to: '/dashboard/leads',
      icon: Building2Icon,
      keywords: ['arbeitgeber', 'personalbedarf'],
      show: isAgency,
    },
    {
      label: 'Onboarding',
      to: '/dashboard/onboarding',
      icon: ClipboardCheckIcon,
      keywords: ['kundendaten', 'fragebogen', 'transkript', 'kampagne'],
      show: isAgency,
    },
    { label: 'Offene Stellen', to: '/stellen', icon: BriefcaseMedicalIcon, keywords: ['jobs', 'bewerben'], show: true },
    { label: 'Datenschutzhinweise', to: '/datenschutz', icon: ShieldCheckIcon, keywords: ['dsgvo'], show: true },
    { label: 'Anmelden', to: '/', icon: LogInIcon, keywords: ['login', 'start'], show: !session },
  ]

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button
          type="button"
          aria-label={`Suchen (${shortcut})`}
          className={
            tone === 'petrol'
              ? // In the top bar only from lg on as a wide field: below that the areas need the room.
                'focus-ring flex h-9 cursor-pointer items-center gap-2 rounded-lg bg-white/10 px-2.5 text-sm text-chalk-muted transition-colors hover:bg-white/15 hover:text-chalk lg:w-52 lg:px-3'
              : 'focus-ring flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-linen-300 bg-card px-3 text-sm text-muted-foreground transition-colors hover:border-petrol-300 hover:bg-petrol-50 sm:w-52'
          }
        >
          <SearchIcon className="size-4 shrink-0" aria-hidden="true" />
          <span className={tone === 'petrol' ? 'hidden flex-1 text-left lg:block' : 'hidden flex-1 text-left sm:block'}>
            Suchen
          </span>
          <kbd
            className={
              tone === 'petrol'
                ? 'hidden font-sans text-xs opacity-80 lg:block'
                : 'hidden font-sans text-xs opacity-80 sm:block'
            }
          >
            {shortcut}
          </kbd>
        </button>
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[70] bg-petrol-950/40 duration-150 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed top-[12vh] left-1/2 z-[70] w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-2xl bg-popover text-foreground shadow-float ring-1 ring-petrol-900/10 duration-150 outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-98 data-closed:animate-out data-closed:fade-out-0"
        >
          <Dialog.Title className="sr-only">Suche</Dialog.Title>
          <Command loop label="Bewerbungen und Seiten durchsuchen">
            <div className="flex items-center gap-3 border-b border-linen-300 px-4">
              <SearchIcon className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
              <Command.Input
                placeholder={seesApplications ? 'Name oder Seite suchen' : 'Seite suchen'}
                className="h-14 w-full bg-transparent text-base outline-none placeholder:text-muted-foreground/80"
              />
            </div>
            <Command.List className="scrollbar-quiet max-h-[min(60vh,26rem)] overflow-y-auto p-2 [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:pb-1.5 [&_[cmdk-group-heading]]:text-[0.8125rem] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground">
              <Command.Empty className="px-3 py-10 text-center text-sm text-muted-foreground">
                Nichts gefunden. Suchen Sie nach einem Namen oder einer Seite.
              </Command.Empty>

              {seesApplications && <ApplicantItems onSelect={(id) => go(`/dashboard/bewerbung/${id}`)} />}

              <Command.Group heading="Seiten">
                {pages
                  .filter((page) => page.show)
                  .map((page) => (
                    <Command.Item
                      key={page.to}
                      value={page.label}
                      keywords={page.keywords}
                      onSelect={() => go(page.to)}
                      className={ITEM_CLASS}
                    >
                      <page.icon className="size-4.5 shrink-0 text-petrol-700" aria-hidden="true" />
                      {page.label}
                    </Command.Item>
                  ))}
              </Command.Group>

              {session && (
                <Command.Group heading="Konto">
                  <Command.Item
                    value="Abmelden"
                    keywords={['logout']}
                    onSelect={() => void signOut()}
                    className={ITEM_CLASS}
                  >
                    <LogOutIcon className="size-4.5 shrink-0 text-petrol-700" aria-hidden="true" />
                    Abmelden
                  </Command.Item>
                </Command.Group>
              )}
            </Command.List>
          </Command>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** Applicants of the user's own facility: the same RLS-protected list the cockpit shows. */
function ApplicantItems({ onSelect }: { onSelect: (id: string) => void }) {
  const applications = useApplications()
  if (!applications.data || applications.data.length === 0) return null

  return (
    <Command.Group heading="Bewerbungen">
      {applications.data.map((application) => (
        <Command.Item
          key={application.id}
          // The id keeps two applicants with the same name apart; cmdk needs unique values.
          value={`${fullName(application)} ${application.id}`}
          keywords={[application.job?.title ?? '']}
          onSelect={() => onSelect(application.id)}
          className={ITEM_CLASS}
        >
          <ScoreRing
            score={application.scoring_status === 'done' ? application.score : null}
            recommendation={application.ai_recommendation}
            size="sm"
          />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium">{fullName(application)}</span>
            <span className="block truncate text-[0.8125rem] text-muted-foreground">{application.job?.title}</span>
          </span>
          <StatusChip status={application.status} />
        </Command.Item>
      ))}
    </Command.Group>
  )
}
