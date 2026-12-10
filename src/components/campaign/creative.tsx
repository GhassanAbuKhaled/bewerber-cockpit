/**
 * The ad creatives: three angles (salary, team, flexibility) in three sizes.
 * Fixed layouts in real pixels (1080 wide), filled with the confirmed facts.
 * The same component renders scaled down in the gallery and at full size for
 * the PNG export (scripts/creatives.mjs).
 *
 * Stories and reels keep the top 250 px and the bottom 340 px free of text,
 * where the app puts its own controls.
 */
import '@fontsource-variable/besley/wght.css'
import '@fontsource-variable/figtree/wght.css'
import type { CSSProperties, ReactNode } from 'react'
import type { CreativeContent, Format } from '@/lib/campaign/content'
import { MeadowScene, Wordmark } from './brand'
import { BRAND } from './brand-tokens'

const SAFE_STORY = { top: 250, bottom: 340 }
const PAD = 84

function Tag({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <span
      style={{
        position: 'absolute',
        padding: '8px 18px',
        borderRadius: 999,
        background: 'rgb(22 54 44 / 0.72)',
        color: BRAND.morgen,
        fontSize: 24,
        fontWeight: 600,
        letterSpacing: '0.01em',
        whiteSpace: 'nowrap',
        ...style,
      }}
    >
      {children}
    </span>
  )
}

function Button({ children, dark = true, size = 44 }: { children: ReactNode; dark?: boolean; size?: number }) {
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        height: size * 2.3,
        padding: `0 ${size * 1.25}px`,
        borderRadius: 999,
        background: dark ? BRAND.moor : BRAND.halm,
        color: dark ? BRAND.morgen : BRAND.moor,
        fontSize: size,
        fontWeight: 700,
        whiteSpace: 'nowrap',
        boxShadow: dark ? '0 18px 40px -18px rgb(22 54 44 / 0.8)' : 'none',
      }}
    >
      {children}
    </span>
  )
}

const SAMPLE = 'Beispielbild'

/** A window in the shape of the logo's arch, with the meadow in it. */
function ArchWindow({
  width,
  height,
  crop = [0.9, 0.25],
  style,
}: {
  width: number
  height: number
  /** How far the picture reaches past the window, left and right, as a share of its width: picks the part with house and cranes. */
  crop?: [number, number]
  style?: CSSProperties
}) {
  return (
    <div
      style={{
        position: 'absolute',
        width,
        height,
        borderRadius: `${width / 2}px ${width / 2}px 0 0`,
        overflow: 'hidden',
        ...style,
      }}
    >
      <MeadowScene
        align="xMidYMax"
        style={{ position: 'absolute', inset: 0, left: -width * crop[0], right: -width * crop[1] }}
      />
      <Tag style={{ left: '50%', top: width * 0.3, transform: 'translateX(-50%)' }}>{SAMPLE}</Tag>
    </div>
  )
}

function titleLine(content: CreativeContent): string {
  return content.ort ? `${content.titel.text} in ${content.ort.text}` : content.titel.text
}

/** Top edge of the text: stories keep their top band free. */
function topOf(format: Format): number {
  return format.id === '9x16' ? SAFE_STORY.top : PAD
}

function bottomOf(format: Format): number {
  return format.id === '9x16' ? SAFE_STORY.bottom : PAD
}

function SalaryCreative({ content, format }: { content: CreativeContent; format: Format }) {
  const story = format.id === '9x16'
  const sceneHeight = { '1x1': 430, '4x5': 720, '9x16': 1100 }[format.id]
  const big = { '1x1': 196, '4x5': 216, '9x16': 210 }[format.id]
  const [ab, ...rest] = content.gross.text.split(' ')
  return (
    <>
      <MeadowScene
        fadeTop={BRAND.morgen}
        // The tall story picture moves left a little so the house stays in frame.
        style={{ position: 'absolute', left: story ? -160 : 0, right: 0, bottom: 0, height: sceneHeight }}
      />
      <div style={{ position: 'absolute', left: PAD, right: PAD, top: topOf(format) }}>
        <Wordmark name={content.einrichtung.text} size={78} />
        <p
          style={{
            margin: `${story ? 170 : 56}px 0 0`,
            fontSize: story ? 48 : 42,
            fontWeight: 600,
            color: BRAND.wiese,
            lineHeight: 1.2,
          }}
        >
          {titleLine(content)}
        </p>
        <p
          style={{
            margin: '18px 0 0',
            fontFamily: BRAND.display,
            fontWeight: 700,
            fontSize: big,
            lineHeight: 0.95,
            letterSpacing: '-0.03em',
            whiteSpace: 'nowrap',
          }}
        >
          {ab === 'ab' ? (
            <>
              <span style={{ fontSize: '0.36em', fontWeight: 600, marginRight: '0.45em', letterSpacing: 0 }}>ab</span>
              {rest.join(' ')}
            </>
          ) : (
            content.gross.text
          )}
        </p>
        {content.zusatz && (
          <p
            style={{
              margin: '22px 0 0',
              fontFamily: BRAND.display,
              fontWeight: 600,
              fontSize: story ? 62 : 56,
              lineHeight: 1.1,
            }}
          >
            {content.zusatz.text}
          </p>
        )}
      </div>
      <div style={{ position: 'absolute', left: PAD, bottom: bottomOf(format) }}>
        <Button>{content.cta}</Button>
      </div>
      <Tag style={{ right: 24, bottom: 24 }}>{SAMPLE}</Tag>
    </>
  )
}

/** The meadow on top, a dark panel with the text below; the panel is as tall as its text. */
function TeamCreative({ content, format }: { content: CreativeContent; format: Format }) {
  const story = format.id === '9x16'
  const headline = { '1x1': 76, '4x5': 92, '9x16': 100 }[format.id]
  const overlap = 56
  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column' }}>
      <div style={{ position: 'relative', flex: 1, marginBottom: -overlap }}>
        <MeadowScene style={{ position: 'absolute', inset: 0 }} />
        <div style={{ position: 'absolute', left: PAD, top: topOf(format) }}>
          <Wordmark name={content.einrichtung.text} size={78} />
        </div>
        <Tag style={{ right: 24, bottom: overlap + 24 }}>{SAMPLE}</Tag>
      </div>
      <div
        style={{
          position: 'relative',
          background: BRAND.moor,
          color: BRAND.morgen,
          borderRadius: '56px 56px 0 0',
          padding: `${PAD - 12}px ${PAD}px ${bottomOf(format)}px`,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
        }}
      >
        <span
          style={{
            padding: '10px 24px',
            borderRadius: 999,
            background: BRAND.wiese,
            color: BRAND.halm,
            fontSize: story ? 36 : 32,
            fontWeight: 700,
          }}
        >
          {content.titel.text}
        </span>
        <p
          style={{
            margin: `${story ? 36 : 26}px 0 0`,
            fontFamily: BRAND.display,
            fontWeight: 620,
            fontSize: headline,
            lineHeight: 1.04,
            letterSpacing: '-0.02em',
            textWrap: 'balance',
          }}
        >
          {content.gross.text}
        </p>
        {content.zusatz && (
          <p
            style={{
              margin: `${story ? 28 : 20}px 0 0`,
              fontSize: format.id === '1x1' ? 32 : 36,
              lineHeight: 1.35,
              color: 'rgb(220 231 195 / 0.88)',
              maxWidth: 860,
            }}
          >
            {content.zusatz.text}
          </p>
        )}
        <div style={{ marginTop: story ? 56 : 36 }}>
          <Button dark={false}>{content.cta}</Button>
        </div>
      </div>
    </div>
  )
}

function FlexCreative({ content, format }: { content: CreativeContent; format: Format }) {
  const story = format.id === '9x16'
  const big = { '1x1': 96, '4x5': 112, '9x16': 112 }[format.id]
  const arch = { '1x1': { w: 300, h: 360 }, '4x5': { w: 380, h: 520 }, '9x16': { w: 400, h: 860 } }[format.id]
  return (
    <>
      <div style={{ position: 'absolute', left: PAD, right: PAD, top: topOf(format) }}>
        <Wordmark name={content.einrichtung.text} size={78} />
        <p
          style={{
            margin: `${story ? 100 : 60}px 0 0`,
            fontFamily: BRAND.display,
            fontWeight: 650,
            fontSize: big,
            lineHeight: 1.02,
            letterSpacing: '-0.025em',
            textWrap: 'balance',
          }}
        >
          {content.gross.text}
        </p>
        {content.zusatz && (
          <p style={{ margin: '30px 0 0', fontSize: 44, fontWeight: 600, color: BRAND.wiese }}>{content.zusatz.text}</p>
        )}
      </div>
      {/* The picture may run into the story's bottom band; only text keeps out of it. */}
      <ArchWindow
        width={arch.w}
        height={arch.h}
        crop={story ? [1.08, 0] : undefined}
        style={{ right: PAD, bottom: 0 }}
      />
      <div
        style={{
          position: 'absolute',
          left: PAD,
          bottom: bottomOf(format),
          maxWidth: format.width - PAD * 2 - arch.w - 60,
        }}
      >
        <p style={{ margin: '0 0 28px', fontSize: 38, fontWeight: 600, lineHeight: 1.25 }}>{titleLine(content)}</p>
        <Button>{content.cta}</Button>
      </div>
    </>
  )
}

const BACKGROUND = { gehalt: BRAND.morgen, team: BRAND.morgen, flexibel: BRAND.halm } as const

/** One creative at its real size. Scale it from outside (CSS transform) to show it smaller. */
export function Creative({ content, format }: { content: CreativeContent; format: Format }) {
  return (
    <div
      data-creative={`${content.angle}-${format.id}`}
      style={{
        position: 'relative',
        width: format.width,
        height: format.height,
        overflow: 'hidden',
        background: BACKGROUND[content.angle],
        color: BRAND.moor,
        fontFamily: BRAND.sans,
        // Set here, so a button around a thumbnail does not centre the texts.
        textAlign: 'left',
        WebkitFontSmoothing: 'antialiased',
      }}
    >
      {content.angle === 'gehalt' && <SalaryCreative content={content} format={format} />}
      {content.angle === 'team' && <TeamCreative content={content} format={format} />}
      {content.angle === 'flexibel' && <FlexCreative content={content} format={format} />}
      {/* Same row as the logo, inside the safe area. */}
      <Tag style={{ right: PAD, top: topOf(format) + 14 }}>Demo – fiktiver Kunde</Tag>
    </div>
  )
}

/** A creative shrunk to a given width, keeping its layout. */
export function ScaledCreative({
  content,
  format,
  width,
}: {
  content: CreativeContent
  format: Format
  width: number
}) {
  const scale = width / format.width
  return (
    <div style={{ width, height: format.height * scale, overflow: 'hidden', flexShrink: 0 }}>
      <div style={{ transform: `scale(${scale})`, transformOrigin: 'top left', width: format.width }}>
        <Creative content={content} format={format} />
      </div>
    </div>
  )
}
