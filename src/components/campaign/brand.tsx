/**
 * Brand of the invented customer "Haus Kranichwiese" (a care home in the
 * demo data of step 3). Logo and picture are drawn for this demo: a standing
 * crane in the arch of a door, with the red crown of the common crane. In
 * production this is the material the customer uploads in step 1.
 *
 * Plain SVG and inline colours, no Tailwind classes: the same pieces render
 * in the landing page bundle, in the Cockpit and on the 1080 px creatives.
 */
import { useId, type CSSProperties, type ReactNode } from 'react'
import { BRAND, hasBrand } from './brand-tokens'

/** The crane, drawn in a 64 × 76 box. */
function Crane({ fill }: { fill: string }) {
  return (
    <g fill={fill}>
      <path d="M38.8 42.2C36.4 38.4 27.6 37.6 21.4 41.4C17.6 43.8 15.4 49 15.6 55.8C18.4 52.2 21.8 50.6 25.2 50.1C31.2 49.4 36.6 47.8 38.8 44.4Z" />
      <path d="M34.8 44C38.2 35.4 38.4 28.2 39.5 21.6L42.5 21.9C41.7 28.4 41.4 35.6 38.6 45.4Z" />
      <ellipse cx="41.1" cy="19.9" rx="2.8" ry="2.45" />
      <path d="M43.3 18.9L50.8 21.7L43.1 21.5Z" />
      <path
        d="M27.2 49.8L26.4 61.6M31.4 49.4L32.4 61.2"
        stroke={fill}
        strokeWidth="1.6"
        strokeLinecap="round"
        fill="none"
      />
    </g>
  )
}

/** The mark: a door arch, the meadow, the crane and its red crown. */
export function KranichMark({
  className,
  style,
  title,
  onDark = false,
}: {
  className?: string
  style?: CSSProperties
  title?: string
  /** On a dark green surface the arch turns lighter, so it does not vanish. */
  onDark?: boolean
}) {
  return (
    <svg
      viewBox="0 0 64 76"
      className={className}
      style={style}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <path d="M6 76V32A26 26 0 0 1 58 32V76Z" fill={onDark ? BRAND.wiese : BRAND.moor} />
      <path d="M6 64C14 58.5 22 58 30 60.5C38 63 48 60.5 58 56.5V76H6Z" fill={onDark ? BRAND.wieseHell : BRAND.wiese} />
      <Crane fill={BRAND.morgen} />
      <circle cx="40.5" cy="17.9" r="1.45" fill={BRAND.krone} />
    </svg>
  )
}

/** Mark and name side by side. Without the customer's logo: the name alone. */
export function Wordmark({
  name,
  size = 40,
  color = BRAND.moor,
  onDark = false,
  className,
}: {
  name: string
  size?: number
  color?: string
  onDark?: boolean
  className?: string
}) {
  const branded = hasBrand(name)
  const words = name.split(' ')
  return (
    <span className={className} style={{ display: 'inline-flex', alignItems: 'center', gap: size * 0.3, color }}>
      {branded && <KranichMark onDark={onDark} style={{ width: size * 0.84, height: size }} />}
      <span
        style={{
          fontFamily: BRAND.display,
          fontWeight: 600,
          fontSize: size * 0.42,
          lineHeight: 1.02,
          letterSpacing: '-0.01em',
        }}
      >
        {branded && words.length === 2 ? (
          <>
            {words[0]}
            <br />
            {words[1]}
          </>
        ) : (
          name
        )}
      </span>
    </span>
  )
}

// ---------------------------------------------------------------------------
// The picture: a meadow at dawn with the house and two cranes
// ---------------------------------------------------------------------------

/** Each layer gets an id prefix, so several pictures on one page keep their own gradients. */
const SCENE_LAYERS: Array<(id: string) => ReactNode> = [
  // Sky with the sun and a far flight of cranes.
  (id) => (
    <>
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#EEF2EA" />
          <stop offset=".55" stopColor="#F6E6D3" />
          <stop offset=".8" stopColor="#F3CDA8" />
        </linearGradient>
        <radialGradient id={`${id}-sun`} cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#FBE3C6" />
          <stop offset=".55" stopColor="#F6CFA6" />
          <stop offset="1" stopColor="#F6CFA6" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="1440" height="900" fill={`url(#${id}-sky)`} />
      <circle cx="1120" cy="610" r="230" fill={`url(#${id}-sun)`} />
      <circle cx="1120" cy="610" r="84" fill="#F9DDBB" />
      <g fill="none" stroke="#7E8F87" strokeWidth="2.4" strokeLinecap="round" opacity=".55">
        <path d="M1110 300q9-7 18 0q9-7 18 0" />
        <path d="M1150 322q8-6 16 0q8-6 16 0" />
        <path d="M1078 326q8-6 16 0q8-6 16 0" />
        <path d="M1185 346q7-5 14 0q7-5 14 0" />
        <path d="M1048 350q7-5 14 0q7-5 14 0" />
      </g>
    </>
  ),
  // Far hills.
  () => (
    <path d="M0 640C180 600 330 610 470 632C640 658 760 596 930 590C1100 584 1260 622 1440 600V900H0Z" fill="#C3D5B6" />
  ),
  // The hill with the house.
  () => (
    <>
      <path
        d="M0 712C160 680 300 668 470 690C640 712 760 690 900 668C1040 646 1180 640 1300 652C1370 659 1410 664 1440 668V900H0Z"
        fill="#94B486"
      />
      <g transform="translate(1010 588)">
        <circle cx="-54" cy="44" r="30" fill="#6F9A69" />
        <circle cx="-80" cy="56" r="22" fill="#638F5F" />
        <rect x="0" y="28" width="104" height="58" fill="#F4EBDD" />
        <path d="M-10 32L52-14L114 32Z" fill={BRAND.moor} />
        <rect x="14" y="46" width="16" height="18" rx="2" fill="#F2B866" />
        <rect x="44" y="46" width="16" height="18" rx="2" fill="#F2B866" />
        <rect x="74" y="46" width="16" height="40" rx="2" fill={BRAND.wiese} />
        <circle cx="150" cy="52" r="34" fill="#6F9A69" />
      </g>
    </>
  ),
  // Near meadow.
  () => (
    <path
      d="M0 790C200 756 380 752 560 770C740 788 900 770 1060 752C1220 734 1340 742 1440 756V900H0Z"
      fill="#5C9268"
    />
  ),
  // Front: the two cranes in the grass.
  () => (
    <>
      <path
        d="M0 862C220 836 420 840 640 852C860 864 1080 840 1260 836C1340 834 1400 840 1440 846V900H0Z"
        fill={BRAND.wiese}
      />
      <g transform="translate(800 652) scale(3.4)">
        <Crane fill={BRAND.moor} />
        <circle cx="40.5" cy="17.9" r="1.45" fill={BRAND.krone} />
      </g>
      <g transform="translate(760 676) scale(-2.9 2.9)" fill="#24453B">
        <path d="M38.8 42.2C36.4 38.4 27.6 37.6 21.4 41.4C17.6 43.8 15.4 49 15.6 55.8C18.4 52.2 21.8 50.6 25.2 50.1C31.2 49.4 36.6 47.8 38.8 44.4Z" />
        <path d="M35.4 43.6C39 42 42.6 44.6 45.4 50.8L42.8 52C40.6 47.4 38.4 46 36.6 46.6Z" />
        <ellipse cx="45" cy="52.8" rx="2.6" ry="2.3" />
        <path d="M46.2 54.2L49.6 60.6L44.4 55.2Z" />
        <path
          d="M27.2 49.8L26.4 61.6M31.4 49.4L32.4 61.2"
          stroke="#24453B"
          strokeWidth="1.6"
          strokeLinecap="round"
          fill="none"
        />
        <circle cx="44.3" cy="50.9" r="1.35" fill={BRAND.krone} />
      </g>
      <g stroke="#245A41" strokeWidth="3" strokeLinecap="round" fill="none">
        <path d="M700 872q4-26-6-40" />
        <path d="M716 874q-2-22 8-34" />
        <path d="M960 862q4-26-6-38" />
        <path d="M976 864q-3-20 9-32" />
        <path d="M1180 858q2-20-6-30" />
        <path d="M420 866q3-22-5-34" />
      </g>
    </>
  ),
]

/** One layer of the picture, filling its box; the bottom edge always shows (the meadow). */
export function SceneLayer({ index, align = 'xMidYMax' }: { index: number; align?: string }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg
      viewBox="0 0 1440 900"
      preserveAspectRatio={`${align} slice`}
      aria-hidden="true"
      style={{ display: 'block', width: '100%', height: '100%' }}
    >
      {SCENE_LAYERS[index](id)}
    </svg>
  )
}

/** The whole picture as one still image, e.g. on a creative. "fadeTop" lets its sky melt into a colour. */
export function MeadowScene({ align, style, fadeTop }: { align?: string; style?: CSSProperties; fadeTop?: string }) {
  return (
    <div style={{ position: 'relative', overflow: 'hidden', ...style }}>
      {SCENE_LAYERS.map((_, index) => (
        <div key={index} style={{ position: 'absolute', inset: 0 }}>
          <SceneLayer index={index} align={align} />
        </div>
      ))}
      {fadeTop && (
        <div
          style={{
            position: 'absolute',
            inset: '0 0 auto',
            height: '45%',
            background: `linear-gradient(to bottom, ${fadeTop}, transparent)`,
          }}
        />
      )}
    </div>
  )
}
