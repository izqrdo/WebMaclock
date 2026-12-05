'use client'
import { useEffect, useRef, useState } from 'react'
import { alarmKey, createAudio } from '../lib/alarm'
import type { Settings, Sound } from '../lib/settings'

export function useAlarm(now: Date | null, p: Settings | null) {
  const audio = useRef<ReturnType<typeof createAudio> | null>(null)
  const seen = useRef({ day: '', minutes: new Set<number>() })
  const active = useRef(false)
  const lastAudioSecond = useRef(-1)
  const [ringing, setRinging] = useState(false)
  const [audioReady, setAudioReady] = useState(false)
  const enabled = p?.alarmEnabled ?? false, hour = p?.alarmHour ?? 0, minute = p?.alarmMinute ?? 0
  const sound = p?.sound ?? 'Simple Beep'

  function dismiss() {
    active.current = false
    audio.current?.stop()
    setRinging(false)
  }
  async function preview(selection: Sound, allowActivation = true) {
    if (!allowActivation && !audio.current?.ready) return
    try {
      const player = audio.current ??= createAudio(setAudioReady)
      const ready = player.ready || (allowActivation && await player.activate())
      if (audio.current !== player) return
      setAudioReady(player.ready)
      if (ready) player.play(selection)
    } catch { setAudioReady(false) }
  }

  useEffect(() => {
    if (!now || !enabled) return
    const job = setTimeout(() => {
      const occurrence = alarmKey(now, { alarmEnabled: enabled, alarmHour: hour, alarmMinute: minute })
      if (occurrence) {
        if (seen.current.day !== occurrence.day) seen.current = { day: occurrence.day, minutes: new Set() }
        if (!seen.current.minutes.has(occurrence.minute)) {
          seen.current.minutes.add(occurrence.minute)
          active.current = true
          setRinging(true)
        }
      }
      const second = Math.floor(now.getTime() / 1000)
      if (active.current && second !== lastAudioSecond.current) {
        lastAudioSecond.current = second
        const player = audio.current
        if (player?.ready) {
          try { player.play(sound); setAudioReady(true) }
          catch { setAudioReady(false) }
        }
      }
    }, 0)
    return () => clearTimeout(job)
  }, [now, enabled, hour, minute, sound])

  useEffect(() => () => { audio.current?.close(); audio.current = null }, [])
  return { ringing, audioReady, dismiss, preview }
}
