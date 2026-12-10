/**
 * The job landing page: a fixed layout whose slots the confirmed facts fill.
 * A section without its facts is not rendered. Mobile first: most visitors
 * come from an ad on their phone.
 */
import {
  BikeIcon,
  CalendarCheckIcon,
  ChevronDownIcon,
  ClockIcon,
  CoinsIcon,
  GraduationCapIcon,
  HeartPulseIcon,
  MapPinIcon,
  PiggyBankIcon,
  PlusIcon,
  SunIcon,
  SunriseIcon,
  TramFrontIcon,
  UtensilsIcon,
  type LucideIcon,
} from 'lucide-react'
import {
  animate,
  AnimatePresence,
  m,
  useInView,
  useReducedMotion,
  useScroll,
  useTransform,
  type MotionValue,
} from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { KranichMark, SceneLayer, Wordmark } from '@/components/campaign/brand'
import { BRAND, hasBrand, SCENE_DEPTHS } from '@/components/campaign/brand-tokens'
import { CTA_PAGE, type BenefitIcon, type LandingContent } from '@/lib/campaign/content'
import { PAGE_WORDS } from '@/lib/campaign/patterns'
import type { Testbewerbung } from '@/lib/campaign/record'
import { ApplyForm } from './apply-form'
import { Q } from './sources'

const EASE = [0.2, 0, 0, 1] as const

const ICONS: Record<BenefitIcon, LucideIcon> = {
  urlaub: SunIcon,
  vorsorge: PiggyBankIcon,
  fortbildung: GraduationCapIcon,
  fahrrad: BikeIcon,
  geld: CoinsIcon,
  gesundheit: HeartPulseIcon,
  mobil: TramFrontIcon,
  essen: UtensilsIcon,
  plus: PlusIcon,
}

const RAHMEN_ICONS: Record<string, LucideIcon> = {
  Arbeitszeit: ClockIcon,
  Dienste: SunriseIcon,
  Beginn: CalendarCheckIcon,
}

const NUMBER = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 })

export function DemoBanner() {
  return (
    <p role="note" className="bg-demo px-4 py-1 text-center text-[0.8125rem] leading-5 font-semibold text-moor">
      Demo – fiktiver Kunde, fiktive Daten
    </p>
  )
}

/** The main action: always the same words, always to the form. */
function Cta({ className = '', size = 'lg' }: { className?: string; size?: 'lg' | 'md' }) {
  return (
    <m.a
      href="#bewerben"
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.98 }}
      transition={{ duration: 0.15, ease: EASE }}
      className={`inline-flex items-center justify-center gap-3 rounded-full bg-moor font-bold text-morgen shadow-[0_14px_30px_-14px_rgb(22_54_44/0.75)] transition-colors hover:bg-wiese ${
        size === 'lg' ? 'h-15 px-8 text-lg' : 'h-13 px-6 text-[1.0625rem]'
      } ${className}`}
    >
      {CTA_PAGE}
    </m.a>
  )
}

/** A section that rises into place once, the first time it scrolls into view. */
function Reveal({ children, className, id }: { children: ReactNode; className?: string; id?: string }) {
  return (
    <m.section
      id={id}
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -12% 0px' }}
      transition={{ duration: 0.4, ease: EASE }}
      className={className}
    >
      {children}
    </m.section>
  )
}

function Heading({ children }: { children: ReactNode }) {
  return <h2 className="display text-[2.125rem] sm:text-[2.75rem]">{children}</h2>
}

/** Counts up the last stretch to an amount the first time it is seen. */
function CountUp({ to }: { to: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, { once: true, margin: '0px 0px -10% 0px' })
  const reduced = useReducedMotion()
  const [value, setValue] = useState(to)

  useEffect(() => {
    if (!inView || reduced) return
    // The last 18 % only, so the number settles instead of racing up from zero.
    const controls = animate(Math.round(to * 0.82), to, {
      duration: 0.7,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (latest) => setValue(Math.round(latest)),
    })
    return () => controls.stop()
  }, [inView, reduced, to])

  return <span ref={ref}>{NUMBER.format(value)}</span>
}

function ParallaxLayer({ index, scrollY }: { index: number; scrollY: MotionValue<number> }) {
  const reduced = useReducedMotion()
  const depth = SCENE_DEPTHS[index]
  const y = useTransform(scrollY, [0, 800], [0, reduced ? 0 : depth * 260])
  // Outer box: the parallax. Inner box: the entrance. Each moves "y" on its own.
  return (
    <m.div
      // On a phone the hills are shown larger (less empty sky); the sky itself keeps its full height,
      // so its top blends into the page.
      className={`absolute inset-y-0 will-change-transform ${index === 0 ? 'inset-x-0' : '-inset-x-[35%] lg:inset-x-0'}`}
      style={{ y }}
    >
      <m.div
        className="absolute inset-0"
        variants={{
          hidden: { opacity: 0, y: 10 + index * 4 },
          show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE } },
        }}
      >
        <SceneLayer index={index} />
      </m.div>
    </m.div>
  )
}

function Hero({ content, ctaRef }: { content: LandingContent; ctaRef: React.RefObject<HTMLDivElement | null> }) {
  const { scrollY } = useScroll()
  const { hero } = content
  const container = { hidden: {}, show: { transition: { staggerChildren: 0.07, delayChildren: 0.05 } } }
  const item = {
    hidden: { opacity: 0, y: 14 },
    show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: EASE } },
  }

  return (
    <m.section
      initial="hidden"
      animate="show"
      variants={container}
      className="relative isolate flex flex-col overflow-hidden bg-himmel lg:min-h-[max(46rem,calc(100svh-1.75rem))]"
    >
      <div className="relative z-10 mx-auto w-full max-w-6xl px-5 pt-5 sm:px-8 lg:px-10">
        <m.div variants={item}>
          {content.einrichtung && (
            <Q t={content.einrichtung}>
              <Wordmark name={content.einrichtung.text} size={44} />
            </Q>
          )}
        </m.div>

        <div className="mt-9 max-w-xl pb-6 sm:mt-14 lg:mt-[9vh]">
          {hero.absender && (
            <m.p variants={item} className="text-[1.0625rem] font-semibold text-wiese">
              <Q t={hero.absender} />
            </m.p>
          )}
          <m.h1 variants={item} className="display mt-2 text-[2.75rem] sm:text-[4rem] lg:text-[4.75rem]">
            <Q t={hero.titel} />
          </m.h1>
          {hero.ort && (
            <m.p variants={item} className="mt-3 flex items-center gap-2 text-lg font-medium text-moor/85">
              <MapPinIcon className="size-5 text-wiese" aria-hidden="true" />
              <span>
                in <Q t={hero.ort} />
              </span>
            </m.p>
          )}
          {hero.zeile && (
            <m.p
              variants={item}
              className="mt-6 inline-block rounded-2xl bg-papier/85 px-4 py-2.5 font-display text-[1.375rem] leading-snug font-semibold shadow-[0_1px_0_rgb(22_54_44/0.06)] ring-1 ring-moor/8 backdrop-blur-sm sm:text-2xl"
            >
              <Q t={hero.zeile} />
            </m.p>
          )}
          <m.div variants={item} ref={ctaRef} className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
            <Cta className="w-full sm:w-auto" />
            <span className="text-[0.9375rem] font-medium text-grau">Ohne Lebenslauf</span>
          </m.div>
        </div>
      </div>

      {/* Phone: the picture under the text. Desktop: behind it, the text sits on the sky. */}
      <m.div
        variants={{ hidden: {}, show: { transition: { staggerChildren: 0.06, delayChildren: 0.15 } } }}
        className="relative -mt-10 h-[19rem] sm:h-[24rem] lg:absolute lg:inset-0 lg:-z-10 lg:mt-0 lg:h-auto"
        aria-hidden="true"
      >
        {SCENE_DEPTHS.map((_, index) => (
          <ParallaxLayer key={index} index={index} scrollY={scrollY} />
        ))}
      </m.div>
      <span className="absolute right-3 bottom-3 z-10 rounded-full bg-moor/70 px-2.5 py-1 text-xs font-semibold text-morgen backdrop-blur-sm">
        Beispielbild
      </span>
    </m.section>
  )
}

function Benefits({ content }: { content: LandingContent }) {
  if (content.benefits.length === 0) return null
  return (
    <Reveal className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-28 lg:px-10">
      <Heading>{PAGE_WORDS[content.anrede].benefits}</Heading>
      <ul className="mt-9 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 md:grid-cols-3">
        {content.benefits.map((benefit, index) => {
          const Icon = ICONS[benefit.icon]
          const featured = index === 0
          return (
            <m.li
              key={benefit.text.text}
              whileHover={{ y: -3 }}
              transition={{ duration: 0.2, ease: EASE }}
              className={`flex gap-4 rounded-[1.5rem] p-5 sm:min-h-44 sm:flex-col sm:justify-between sm:gap-6 sm:p-6 ${
                featured
                  ? 'min-h-36 flex-col justify-between gap-6 bg-moor text-morgen sm:col-span-2'
                  : 'items-center bg-papier ring-1 ring-moor/10 transition-shadow hover:shadow-[0_18px_40px_-24px_rgb(22_54_44/0.5)] sm:items-start'
              }`}
            >
              <span
                className={`flex size-12 shrink-0 items-center justify-center rounded-full ${featured ? 'bg-wiese text-halm' : 'bg-halm text-moor'}`}
              >
                <Icon className="size-6" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <p
                className={`font-display leading-[1.15] font-semibold sm:hyphens-auto ${featured ? 'text-[1.75rem] sm:text-[2.25rem]' : 'text-[1.25rem] sm:text-[1.5rem]'}`}
              >
                <Q t={benefit.text} />
              </p>
            </m.li>
          )
        })}
      </ul>
    </Reveal>
  )
}

function Alltag({ content }: { content: LandingContent }) {
  if (!content.alltag) return null
  return (
    <Reveal
      id="alltag"
      className="mx-auto grid max-w-6xl gap-6 px-5 pb-20 sm:px-8 sm:pb-28 lg:grid-cols-[18rem_1fr] lg:gap-16 lg:px-10"
    >
      <Heading>{PAGE_WORDS[content.anrede].alltag}</Heading>
      <p className="max-w-[34ch] font-display text-[1.5rem] leading-[1.42] font-[450] text-moor sm:text-[2rem]">
        <Q t={content.alltag} />
      </p>
    </Reveal>
  )
}

function Salary({ content }: { content: LandingContent }) {
  const { gehalt, rahmen } = content
  if (!gehalt && rahmen.length === 0) return null
  return (
    <div className="bg-halm-hell">
      <Reveal className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-28 lg:px-10">
        <Heading>Gehalt und Rahmen</Heading>
        <div className="mt-10 grid gap-12 lg:grid-cols-[1.1fr_1fr] lg:items-end lg:gap-16">
          {gehalt && (
            <div>
              <p className="display text-[3.75rem] leading-[0.95] font-[680] sm:text-[6rem]">
                <Q t={gehalt.text}>
                  {gehalt.von !== null ? (
                    <>
                      {gehalt.bis === null && <span className="mr-3 text-[0.45em] font-semibold">ab</span>}
                      <CountUp to={gehalt.von} />
                      &nbsp;€
                      {gehalt.bis !== null && (
                        <span className="mt-2 block">
                          <span className="mr-3 text-[0.45em] font-semibold">bis</span>
                          <CountUp to={gehalt.bis} />
                          &nbsp;€
                        </span>
                      )}
                    </>
                  ) : (
                    gehalt.text.text
                  )}
                </Q>
              </p>
              <p className="mt-4 text-lg font-semibold text-grau">brutto im Monat</p>
            </div>
          )}
          {rahmen.length > 0 && (
            <dl className="divide-y divide-moor/12 border-y border-moor/12">
              {rahmen.map((item) => {
                const Icon = RAHMEN_ICONS[item.label] ?? ClockIcon
                return (
                  // Only dt and dd inside a group of a dl: the icon belongs to the term.
                  <div key={item.label} className="relative py-5 pl-10">
                    <dt className="text-[0.9375rem] font-semibold text-grau">
                      <Icon
                        className="absolute top-5.5 left-0 size-6 text-wiese"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      {item.label}
                    </dt>
                    <dd className="mt-0.5 text-[1.1875rem] font-semibold">
                      <Q t={item.text} />
                    </dd>
                  </div>
                )
              })}
            </dl>
          )}
        </div>
      </Reveal>
    </div>
  )
}

function Quote({ content }: { content: LandingContent }) {
  const { zitat } = content
  if (!zitat) return null
  return (
    <div id="zitat" className="relative overflow-hidden bg-moor text-morgen">
      <Reveal className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-28 lg:px-10">
        <figure className="relative max-w-3xl">
          {/* German quotation marks; the opening one hangs in the margin so the words line up. */}
          <blockquote className="display -indent-[0.42em] text-[2rem] leading-[1.18] font-[520] sm:text-[3rem]">
            „<Q t={{ text: zitat.text, keys: zitat.keys }} />“
          </blockquote>
          <figcaption className="mt-7 flex items-center gap-3 text-[1.0625rem]">
            <span className="h-px w-8 bg-halm/60" aria-hidden="true" />
            <span>
              <span className="font-semibold">{zitat.sprecher}</span>
              {zitat.rolle && <span className="text-halm/80">, {zitat.rolle}</span>}
            </span>
          </figcaption>
        </figure>
      </Reveal>
      {/* The crane of the logo, large and quiet, at the edge. */}
      <KranichMark className="pointer-events-none absolute -right-10 -bottom-6 hidden h-96 w-auto opacity-[0.08] md:block" />
    </div>
  )
}

function Faq({ content }: { content: LandingContent }) {
  if (content.faq.length === 0) return null
  return (
    <Reveal className="mx-auto max-w-6xl px-5 pb-20 sm:px-8 sm:pb-28 lg:grid lg:grid-cols-[18rem_1fr] lg:gap-16 lg:px-10">
      <Heading>Häufige Fragen</Heading>
      <div className="mt-8 border-t border-moor/15 lg:mt-0">
        {content.faq.map((item) => (
          <details key={item.frage} className="group border-b border-moor/15">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 font-display text-[1.3125rem] font-semibold [&::-webkit-details-marker]:hidden">
              {item.frage}
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-halm transition-transform duration-300 ease-calm group-open:rotate-180">
                <ChevronDownIcon className="size-5" aria-hidden="true" />
              </span>
            </summary>
            <p className="max-w-prose pb-6 text-[1.0625rem] leading-relaxed text-moor/85">
              <Q t={item.antwort} />
            </p>
          </details>
        ))}
      </div>
    </Reveal>
  )
}

function Footer({ content }: { content: LandingContent }) {
  return (
    <footer id="datenschutz" className="bg-moor text-morgen">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-5 py-12 sm:px-8 md:flex-row md:items-end md:justify-between lg:px-10">
        <div>
          {content.einrichtung && <Wordmark name={content.einrichtung.text} size={44} color={BRAND.morgen} onDark />}
          {content.adresse && (
            <p className="mt-4 text-morgen/80">
              <Q t={content.adresse} />
            </p>
          )}
        </div>
        <nav aria-label="Rechtliches" className="flex flex-wrap gap-x-6 gap-y-2 text-[0.9375rem]">
          <a href="#impressum" className="underline-offset-4 hover:underline">
            Impressum (Platzhalter)
          </a>
          <a href="#datenschutz" className="underline-offset-4 hover:underline">
            Datenschutz (Platzhalter)
          </a>
        </nav>
      </div>
      <p className="border-t border-morgen/10 px-5 py-4 text-center text-sm text-morgen/60">
        Demo mit fiktivem Kunden. Logo und Bilder sind für diese Demo gezeichnet.
      </p>
    </footer>
  )
}

/** Slides in on a phone once the hero button is gone, and leaves when the form is on screen. */
function StickyCta({
  heroCta,
  form,
}: {
  heroCta: React.RefObject<HTMLElement | null>
  form: React.RefObject<HTMLElement | null>
}) {
  const heroVisible = useInView(heroCta)
  const formVisible = useInView(form, { margin: '0px 0px -30% 0px' })
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 240)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const show = scrolled && !heroVisible && !formVisible
  return (
    <AnimatePresence>
      {show && (
        <m.div
          initial={{ y: '110%' }}
          animate={{ y: 0 }}
          exit={{ y: '110%' }}
          transition={{ duration: 0.3, ease: EASE }}
          className="fixed inset-x-0 bottom-0 z-30 bg-gradient-to-t from-morgen via-morgen/95 to-morgen/0 px-4 pt-6 pb-[max(1rem,env(safe-area-inset-bottom))] md:hidden"
        >
          <Cta size="md" className="w-full" />
        </m.div>
      )}
    </AnimatePresence>
  )
}

export function LandingPage({
  content,
  onApply,
  savedNote,
}: {
  content: LandingContent
  onApply: (application: Testbewerbung) => void
  savedNote: string
}) {
  const heroCta = useRef<HTMLDivElement>(null)
  const formRef = useRef<HTMLElement>(null)
  const words = PAGE_WORDS[content.anrede]

  return (
    <div className="min-h-svh overflow-x-clip">
      <DemoBanner />
      <main>
        <Hero content={content} ctaRef={heroCta} />
        <Benefits content={content} />
        <Alltag content={content} />
        <Salary content={content} />
        <Quote content={content} />

        <section
          id="bewerben"
          ref={formRef}
          className="mx-auto grid max-w-6xl scroll-mt-6 gap-8 px-5 py-20 sm:px-8 sm:py-28 lg:grid-cols-[1fr_1.15fr] lg:gap-16 lg:px-10"
        >
          <div className="lg:sticky lg:top-10 lg:self-start">
            <h2 className="display text-[2.375rem] sm:text-[3.25rem]">{CTA_PAGE}</h2>
            <p className="mt-4 max-w-sm text-lg leading-relaxed text-moor/85">{words.formIntro}</p>
            {hasBrand(content.einrichtung?.text) && <KranichMark className="mt-10 hidden h-28 w-auto lg:block" />}
          </div>
          <ApplyForm content={content} onSend={onApply} saved={savedNote} />
        </section>

        <Faq content={content} />
      </main>
      <Footer content={content} />
      <StickyCta heroCta={heroCta} form={formRef} />
    </div>
  )
}
