'use client'

import { useEffect, useRef, useState } from 'react'
import { clockText, layout, palette, smallWidth, stringWidth } from '../lib/clock'
import { colonBitmap, digits, faceBitmap, smallBell, smallDegree, smallDigits, smallDot, smallDash, smallLetters } from '../lib/glyphs'
import type { Complication, Corner, Settings } from '../lib/settings'
import { WEATHER_LABELS, type WeatherKind } from '../lib/weather'
import { WEATHER_GLYPHS } from '../lib/weather-glyphs'

function pixels(rows: readonly number[], columns: number, pitch: number, x = 0, y = 0) {
  let d = ''
  const side = pitch - 2
  rows.forEach((bits, row) => {
    for (let col = 0; col < columns; col++) {
      if (bits & (1 << (columns - 1 - col))) d += `M${x + col * pitch + 1} ${y + row * pitch + 1}h${side}v${side}h${-side}Z`
    }
  })
  return d
}

function small(value: string, pitch: number, x = 0, y = 0) {
  let d = ''
  for (const character of value) {
    const mask = character === '°' ? smallDegree : character === '.' ? smallDot : character === '-' ? smallDash
      : /^[0-9]$/.test(character) ? smallDigits[Number(character)] : smallLetters[character.charCodeAt(0) - 65]
    if (mask) d += pixels(mask, 5, pitch, x, y)
    x += (smallWidth(character) + 1) * pitch
  }
  return d
}

function Slot({ id, position, x, y, width, height, d, scale = 1 }: {
  id: string; position?: Corner; x: number; y: number; width: number; height: number; d: string; scale?: number;
}) {
  return <g transform={`translate(${x} ${y}) scale(${scale})`}>
    <rect data-testid={id} data-complication-corner={position} width={width} height={height} fill="transparent" />
    <path d={d} />
  </g>
}

// The eye cells share rows 4–7 with the nose; clear only columns 4–5 and 17–18.
const happyFrames = [0, 1, 2, 3].map(hidden => pixels(faceBitmap.map((row, i) =>
  i >= 4 && i < 4 + hidden ? row & ~0x0c0060 : row), 24, 12))
const blinkSteps = [1, 2, 3, 2, 1, 0]
const blinkFrameMs = 35

function HappyMac({ x, y }: { x: number; y: number }) {
  const [hidden, setHidden] = useState(0)
  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let timer: ReturnType<typeof setTimeout> | undefined
    function blink(step = 0) {
      setHidden(blinkSteps[step])
      if (step < blinkSteps.length - 1) timer = setTimeout(() => blink(step + 1), blinkFrameMs)
      else schedule(step * blinkFrameMs)
    }
    function schedule(elapsed = 0) {
      timer = setTimeout(blink, 5000 + Math.random() * 3000 - elapsed)
    }
    function updateMotion() {
      clearTimeout(timer)
      if (motion.matches) setHidden(0)
      else schedule()
    }
    if (!motion.matches) schedule()
    motion.addEventListener('change', updateMotion)
    return () => {
      clearTimeout(timer)
      motion.removeEventListener('change', updateMotion)
    }
  }, [])
  return <Slot id="happy-slot" x={x} y={y} width={288} height={288} d={happyFrames[hidden]} />
}

export function useClock() {
  const [now, setNow] = useState<Date | null>(null)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    function tick() {
      clearTimeout(timer)
      const next = new Date()
      setNow(next)
      timer = setTimeout(tick, 1000 - next.getMilliseconds())
    }
    timer = setTimeout(tick, 0)
    document.addEventListener('visibilitychange', tick)
    window.addEventListener('focus', tick)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', tick)
      window.removeEventListener('focus', tick)
    }
  }, [])
  return now
}

export function ClockFace({ now, settings, happy, temperature, weather }: {
  now: Date | null; settings: Settings; happy: boolean; temperature: string; weather: WeatherKind | null;
}) {
  const frame = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState<[number, number]>([0, 0])
  useEffect(() => {
    if (!frame.current) return
    const observer = new ResizeObserver(([entry]) => setSize([entry.contentRect.width, entry.contentRect.height]))
    observer.observe(frame.current)
    return () => observer.disconnect()
  }, [])
  const [w, h] = size
  const paint = now ? palette(now, settings) : null
  const text = now ? clockText(now, settings) : null
  const l = w > 0 && h > 0 ? layout(w, h, !settings.hour24) : null
  const selected = Object.values(settings.complications)
  const corner = 'M0 0h8v1H6v1H4v1H3v1H2v2H1v2H0Z'
  let art = null
  if (text && l && paint) {
    const { pitch: p, width, height, left, top, timeWidth, timeScale, gap, scale } = l
    const start = text.meridiem ? p : 0
    const stride = 11 * p + gap
    const colonX = start + 2 * stride
    const minuteX = colonX + 3 * p + gap
    const timePath = [text.hour[0], text.hour[1], text.minute[0], text.minute[1]]
      .map((n, i) => n === ' ' ? '' : pixels(digits[Number(n)], 11, p,
        [start, start + stride, minuteX, minuteX + stride][i])).join('')
      + (text.blink ? pixels(colonBitmap, 3, p, colonX) : '')
      + (text.meridiem ? small(text.meridiem[0], p, 0, 2 * p - 4) + small('M', p, 0, 9 * p + 4) : '')
    const slotHeight = 7 * p
    const ink: Record<Complication, { id: string; width: number; d: string } | null> = {
      none: null,
      temperature: { id: 'temp-slot', width: stringWidth(temperature, p), d: small(temperature, p) },
      weather: weather ? { id: 'weather-slot', width: 11 * p, d: pixels(WEATHER_GLYPHS[weather], 11, p) } : null,
      seconds: { id: 'seconds-slot', width: 11 * p, d: small(text.second, p) },
      day: { id: 'day-slot', width: stringWidth(text.day, p), d: small(text.day, p) },
      date: { id: 'date-slot', width: stringWidth(text.date, p), d: small(text.date, p) },
    }
    function row(leftCorner: Corner, rightCorner: Corner, topRow: boolean, bell: boolean) {
      const a = ink[settings.complications[leftCorner]], b = ink[settings.complications[rightCorner]]
      const leftWidth = a?.width ?? 0, rightWidth = b?.width ?? 0
      const mark = bell ? 5 * p : 0
      const inset = 20
      const ratio = Math.min(1, (width - 2 * inset - (bell ? mark + 2 * p : p)) / (leftWidth + rightWidth || 1))
      const y = topRow ? 34 : height - inset - slotHeight * ratio
      const rightX = width - inset - rightWidth * ratio
      const bellX = Math.min(rightX - p - mark, Math.max(inset + leftWidth * ratio + p, (width + timeWidth) / 2 - mark))
      return <>
        {a && <Slot {...a} position={leftCorner} x={inset} y={y} height={slotHeight} scale={ratio} />}
        {b && <Slot {...b} position={rightCorner} x={rightX} y={y} height={slotHeight} scale={ratio} />}
        {bell && <Slot id="bell-slot" x={bellX} y={y} width={mark} height={slotHeight} d={pixels(smallBell, 5, p)} />}
      </>
    }
    const group = `scale(${scale}) translate(${paint.shift[0]} ${paint.shift[1]})`
    art = <svg data-testid="clock-svg" aria-hidden="true" viewBox={`0 0 ${w} ${h}`} width="100%" height="100%" shapeRendering="crispEdges">
      <g transform={group} fill="currentColor">
        {happy ? <HappyMac x={(width - 288) / 2} y={(height - 288) / 2} /> : <>
          {row('top-left', 'top-right', true, settings.alarmEnabled)}
          <Slot id="time-slot" x={left} y={top} width={timeWidth} height={18 * p} d={timePath} scale={timeScale} />
          {row('bottom-left', 'bottom-right', false, false)}
        </>}
      </g>
    </svg>
  }
  return <div className="clock-face" data-testid="clock-face" data-palette={paint?.mode ?? 'light'}>
    {settings.roundedCorners && ['top-left', 'top-right', 'bottom-left', 'bottom-right'].map(position =>
      <svg key={position} className="clock-corner" data-corner={position} width="8" height="8" aria-hidden="true"><path d={corner} /></svg>
    )}
    <div className="clock-frame" ref={frame}>{art}</div>
    {happy ? <span className="sr-only">Happy Mac</span> : text && now && <div className="sr-only">
      <time dateTime={now.toISOString()} data-testid="readable-time">{`${text.hour.trim()}:${text.minute}${selected.includes('seconds') ? `:${text.second}` : ''}${text.meridiem ? ` ${text.meridiem}` : ''}`}</time>
      {selected.includes('day') && <span> <span data-testid="readable-day">{text.day}</span>.</span>}
      {selected.includes('date') && <span> <span data-testid="readable-date">{text.date}</span>.</span>}
      {selected.includes('temperature') && <span> Temperature: <span data-testid="readable-temperature">{temperature}</span>.</span>}
      {selected.includes('weather') && weather && <span data-testid="readable-weather">Weather: {WEATHER_LABELS[weather]}</span>}
      {settings.alarmEnabled && <span> Alarm enabled.</span>}
    </div>}
  </div>
}
