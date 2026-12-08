'use client'
import { useEffect, useState, type ComponentProps } from 'react'
import { ZIP_PATTERN } from '@/lib/settings'
import { formatTemperature, watchWeather, type WeatherReading } from '@/lib/weather'
import { lookupZip } from '@/lib/zip'
import { ClockFace } from './clock-face'

type Props = Omit<ComponentProps<typeof ClockFace>, 'temperature' | 'weather'>
export function WeatherFace(props: Props) {
  const needed = Object.values(props.settings.complications).some(choice => choice === 'temperature' || choice === 'weather')
  const zip = props.settings.live && needed ? props.settings.zip : null
  return <Reading key={zip ?? 'off'} zip={zip} face={props} />
}

function Reading({ zip, face }: { zip: string | null; face: Props }) {
  const [reading, setReading] = useState<WeatherReading | null>(null)
  useEffect(() => {
    if (!zip || !ZIP_PATTERN.test(zip)) return
    const activeZip = zip
    const controller = new AbortController()
    let stop: (() => void) | undefined
    let retry: ReturnType<typeof setTimeout> | undefined
    function resolveZip() {
      void lookupZip(activeZip, controller.signal).then(place => {
        if (place && !controller.signal.aborted) stop = watchWeather(place, setReading)
      }).catch(() => {
        if (!controller.signal.aborted) retry = setTimeout(resolveZip, 60000)
      })
    }
    resolveZip()
    return () => { controller.abort(); stop?.(); clearTimeout(retry) }
  }, [zip])
  const temperature = !face.settings.live ? '20.5°C'
    : reading === null ? '--' : formatTemperature(reading.fahrenheit, face.settings.temperatureUnit)
  return <ClockFace {...face} temperature={temperature} weather={reading?.condition ?? null} />
}
