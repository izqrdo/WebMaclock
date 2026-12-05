import { pad, type Settings } from './settings'

const days = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'] as const
const shifts = [[0, 0], [4, 3], [-3, 5], [5, -3], [-5, -4], [2, -5], [-4, 2], [3, 4]] as const

export function clockText(now: Date, settings: Pick<Settings, 'hour24' | 'monthFirst'>) {
  const hour = now.getHours(), minute = now.getMinutes(), second = now.getSeconds()
  const day = now.getDate(), month = now.getMonth() + 1
  return {
    hour: settings.hour24 ? pad(hour) : String(hour % 12 || 12).padStart(2, ' '),
    minute: pad(minute), second: pad(second), blink: second % 2 === 0,
    meridiem: settings.hour24 ? '' : hour < 12 ? 'AM' : 'PM',
    day: days[now.getDay()], date: settings.monthFirst ? `${month}.${day}` : `${day}.${month}`,
  }
}

export function palette(now: Date, settings: Pick<Settings, 'flip' | 'inverted' | 'gray' | 'amber'>) {
  const step = settings.flip === 0 ? 0 : Math.floor((now.getHours() * 60 + now.getMinutes()) / settings.flip)
  const invert = settings.inverted !== (step % 2 === 1)
  return {
    mode: settings.amber ? 'amber' : invert ? 'inverted' : settings.gray ? 'gray' : 'light',
    shift: shifts[step % shifts.length],
  } as const
}

export function layout(w: number, h: number, meridiem: boolean) {
  const aspect = w / h
  const compact = Math.min(1, Math.max(0, (aspect - 4 / 3) / (512 / 342 - 4 / 3)))
  const scale = Math.min(w / (800 - 288 * compact), h / (600 - 258 * compact))
  const width = w / scale, height = h / scale
  const pitch = 10 - compact * 2, gap = 32 - compact * 8
  const timeWidth = 47 * pitch + 4 * gap + (meridiem ? pitch : 0)
  // Leave the classic compact face alone, then ease in extra space around the wide-screen time.
  const timeScale = 1 - 0.16 * Math.min(1, Math.max(0, (aspect - 1.5) / (1.6 - 1.5)))
  return { scale, width, height, pitch, gap, timeWidth, timeScale, left: (width - timeWidth * timeScale) / 2,
    top: (height - 18 * pitch * timeScale) / 2 }
}

export const smallWidth = (character: string) => character === '.' ? 2 : ' °'.includes(character) ? 3 : 5
export function stringWidth(value: string, pitch: number) {
  if (!value) return 0
  return ([...value].reduce((cells, character) => cells + smallWidth(character) + 1, 0) - 1) * pitch
}
