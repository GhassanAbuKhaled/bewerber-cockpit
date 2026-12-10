/**
 * The short application on the landing page: contact details and three quick
 * questions from the data, no CV. In the demo a sent form is saved as a test
 * application in the campaign record; nothing leaves the browser.
 */
import { CheckIcon } from 'lucide-react'
import { AnimatePresence, m } from 'motion/react'
import { useId, useState, type FormEvent, type ReactNode } from 'react'
import type { LandingContent } from '@/lib/campaign/content'
import { PAGE_WORDS } from '@/lib/campaign/patterns'
import type { Testbewerbung } from '@/lib/campaign/record'
import { Q } from './sources'

type Errors = Partial<Record<string, string>>

const EASE = [0.2, 0, 0, 1] as const

function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-semibold">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${id}-fehler`} className="mt-1.5 text-[0.9375rem] font-semibold text-krone">
          {error}
        </p>
      )}
    </div>
  )
}

const INPUT =
  'block h-12 w-full rounded-xl border-[1.5px] border-moor/35 bg-white px-3.5 text-[1.0625rem] text-moor transition-colors outline-none placeholder:text-grau/70 hover:border-moor/60 focus-visible:border-wiese focus-visible:outline-3 focus-visible:outline-offset-0 focus-visible:outline-wiese/30 aria-invalid:border-krone'

export function ApplyForm({
  content,
  onSend,
  saved,
}: {
  content: LandingContent
  onSend: (application: Testbewerbung) => void
  /** Where a sent form ends up, said after sending. */
  saved: string
}) {
  const uid = useId()
  const du = content.anrede === 'du'
  const words = PAGE_WORDS[content.anrede]
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [errors, setErrors] = useState<Errors>({})
  const [sent, setSent] = useState(false)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const name = String(form.get('name') ?? '').trim()
    const telefon = String(form.get('telefon') ?? '').trim()
    const email = String(form.get('email') ?? '').trim()
    const next: Errors = {}
    for (const question of content.fragen) {
      if (!answers[question.id]) next[question.id] = du ? 'Bitte wähle eine Antwort.' : 'Bitte wählen Sie eine Antwort.'
    }
    if (name.length < 2) next.name = du ? 'Bitte gib deinen Namen ein.' : 'Bitte geben Sie Ihren Namen ein.'
    if (telefon.replace(/\D/g, '').length < 6)
      next.telefon = du ? 'Bitte gib eine Telefonnummer ein.' : 'Bitte geben Sie eine Telefonnummer ein.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      next.email = du
        ? 'Bitte gib eine gültige E-Mail-Adresse ein.'
        : 'Bitte geben Sie eine gültige E-Mail-Adresse ein.'
    if (!form.get('einwilligung'))
      next.einwilligung = du ? 'Bitte stimme der Verarbeitung zu.' : 'Bitte stimmen Sie der Verarbeitung zu.'
    setErrors(next)
    if (Object.keys(next).length > 0) {
      const first = Object.keys(next)[0]
      document.getElementById(`${uid}-${first}`)?.focus()
      return
    }
    onSend({ am: new Date().toISOString(), name, telefon, email, antworten: answers })
    setSent(true)
  }

  const facility = content.einrichtung?.text ?? 'die Einrichtung'

  return (
    <div className="rounded-[1.75rem] bg-papier p-5 ring-1 ring-moor/10 sm:p-8">
      <AnimatePresence mode="wait" initial={false}>
        {sent ? (
          <m.div
            key="danke"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: EASE }}
            className="py-6 text-center"
            role="status"
          >
            <m.span
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.35, ease: EASE, delay: 0.05 }}
              className="mx-auto flex size-16 items-center justify-center rounded-full bg-wiese text-morgen"
            >
              <CheckIcon className="size-8" strokeWidth={2.5} aria-hidden="true" />
            </m.span>
            <p className="display mt-5 text-[1.75rem]">{words.danke}</p>
            <p className="mx-auto mt-3 max-w-sm text-grau">{saved}</p>
          </m.div>
        ) : (
          <m.form key="formular" onSubmit={submit} noValidate exit={{ opacity: 0 }} className="space-y-6">
            {content.fragen.map((question) => (
              <fieldset
                key={question.id}
                aria-describedby={errors[question.id] ? `${uid}-${question.id}-fehler` : undefined}
              >
                <legend className="mb-2.5 font-semibold">
                  <Q t={question.text} />
                  {question.hinweis && <span className="ml-2 font-normal text-grau">({question.hinweis})</span>}
                </legend>
                <div className="flex flex-wrap gap-2">
                  {question.optionen.map((option, index) => (
                    <m.label
                      key={option}
                      whileTap={{ scale: 0.97 }}
                      className="relative flex h-12 cursor-pointer items-center rounded-full border-[1.5px] border-moor/30 bg-white px-5 font-semibold transition-colors select-none hover:border-moor/60 has-checked:border-moor has-checked:bg-moor has-checked:text-morgen has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-wiese"
                    >
                      <input
                        id={index === 0 ? `${uid}-${question.id}` : undefined}
                        type="radio"
                        name={question.id}
                        value={option}
                        checked={answers[question.id] === option}
                        onChange={() => setAnswers((current) => ({ ...current, [question.id]: option }))}
                        className="sr-only"
                      />
                      {option}
                    </m.label>
                  ))}
                </div>
                {errors[question.id] && (
                  <p id={`${uid}-${question.id}-fehler`} className="mt-1.5 text-[0.9375rem] font-semibold text-krone">
                    {errors[question.id]}
                  </p>
                )}
              </fieldset>
            ))}

            <div className="grid gap-5 border-t border-moor/10 pt-6">
              <Field id={`${uid}-name`} label="Vor- und Nachname" error={errors.name}>
                <input
                  id={`${uid}-name`}
                  name="name"
                  autoComplete="name"
                  aria-invalid={Boolean(errors.name)}
                  aria-describedby={errors.name ? `${uid}-name-fehler` : undefined}
                  className={INPUT}
                />
              </Field>
              <Field id={`${uid}-telefon`} label="Telefonnummer" error={errors.telefon}>
                <input
                  id={`${uid}-telefon`}
                  name="telefon"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  aria-invalid={Boolean(errors.telefon)}
                  aria-describedby={errors.telefon ? `${uid}-telefon-fehler` : undefined}
                  className={INPUT}
                />
              </Field>
              <Field id={`${uid}-email`} label="E-Mail-Adresse" error={errors.email}>
                <input
                  id={`${uid}-email`}
                  name="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  aria-invalid={Boolean(errors.email)}
                  aria-describedby={errors.email ? `${uid}-email-fehler` : undefined}
                  className={INPUT}
                />
              </Field>
            </div>

            <div>
              <label className="flex cursor-pointer gap-3 text-[0.9375rem] leading-relaxed">
                <input
                  id={`${uid}-einwilligung`}
                  name="einwilligung"
                  type="checkbox"
                  aria-invalid={Boolean(errors.einwilligung)}
                  className="mt-1 size-5 shrink-0 accent-moor"
                />
                <span>
                  Ich bin einverstanden, dass {facility} meine Angaben speichert, um mich zu meiner Bewerbung zu
                  kontaktieren. Mehr dazu in der{' '}
                  <a href="#datenschutz" className="font-semibold underline underline-offset-2">
                    Datenschutzerklärung
                  </a>
                  .
                </span>
              </label>
              {errors.einwilligung && (
                <p className="mt-1.5 text-[0.9375rem] font-semibold text-krone">{errors.einwilligung}</p>
              )}
            </div>

            <m.button
              type="submit"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.98 }}
              transition={{ duration: 0.15 }}
              className="flex h-14 w-full items-center justify-center rounded-full bg-moor text-lg font-bold text-morgen shadow-[0_10px_24px_-10px_rgb(22_54_44/0.6)] transition-colors hover:bg-wiese"
            >
              Bewerbung absenden
            </m.button>
          </m.form>
        )}
      </AnimatePresence>
    </div>
  )
}
