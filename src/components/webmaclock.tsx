'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Info, Menu, Settings2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from '@/components/ui/context-menu'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { DEFAULTS, readSettings, saveSettings, type Settings } from '@/lib/settings'
import { About } from './about'
import { Configuration } from './configuration'
import { useAlarm } from './use-alarm'
import { WeatherFace } from './weather-face'
import { useClock } from './clock-face'

type Panel = 'configuration' | 'about'

export function WebMaclock() {
  const now = useClock()
  const [prefs, setPrefs] = useState<Settings | null>(null)
  const [happy, setHappy] = useState(false)
  const [panel, setPanel] = useState<Panel | null>(null)
  const [menu, setMenu] = useState(false)
  const [idle, setIdle] = useState(false)
  const [storageError, setStorageError] = useState(false)
  const [fullscreenUnavailable, setFullscreenUnavailable] = useState(false)
  const pendingDialog = useRef(false)
  const stage = useRef<HTMLElement>(null)
  const options = useRef<HTMLButtonElement>(null)
  const hideTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => {
    const job = setTimeout(() => {
      try { setPrefs(readSettings(window.localStorage)) }
      catch { setPrefs(DEFAULTS) }
    }, 0)
    return () => clearTimeout(job)
  }, [])
  useEffect(() => {
    hideTimer.current = setTimeout(() => setIdle(true), 2000)
    return () => clearTimeout(hideTimer.current)
  }, [])

  const commit = useCallback((next: Settings) => {
    try {
      if (saveSettings(window.localStorage, next)) {
        setPrefs(next)
        setStorageError(false)
        return true
      }
    } catch { /* localStorage getter may be blocked too. */ }
    setStorageError(true)
    return false
  }, [])

  const showMenu = useCallback(() => {
    const anchor = options.current?.getBoundingClientRect()
    stage.current?.dispatchEvent(new MouseEvent('contextmenu', {
      bubbles: true, cancelable: true, button: 2,
      clientX: anchor?.left ?? 20, clientY: anchor?.bottom ?? 20,
    }))
  }, [])

  function awaken() {
    clearTimeout(hideTimer.current)
    setIdle(false)
    hideTimer.current = setTimeout(() => setIdle(true), 2000)
  }

  const prefsReady = prefs !== null
  const alarm = useAlarm(now, prefs)
  useEffect(() => {
    async function toggleFullscreen() {
      try {
        if (document.fullscreenElement) await document.exitFullscreen()
        else {
          if (!document.fullscreenEnabled) { setFullscreenUnavailable(true); return }
          await document.documentElement.requestFullscreen()
        }
        setFullscreenUnavailable(false)
      } catch { setFullscreenUnavailable(true) }
    }
    function keydown(event: KeyboardEvent) {
      if (!prefsReady || panel || menu || event.defaultPrevented || event.repeat || event.isComposing ||
        event.altKey || event.ctrlKey || event.metaKey ||
        (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable="true"]'))) return
      if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
        event.preventDefault()
        showMenu()
        return
      }
      const key = event.key.toLowerCase()
      if (key === 'f') { event.preventDefault(); void toggleFullscreen(); return }
      if (key === 'h') { setHappy(value => !value); return }
      const flag = key === 'i' ? 'inverted' : key === 'g' ? 'gray' : key === 'a' ? 'amber' : null
      if (flag && prefs) commit({ ...prefs, [flag]: !prefs[flag] })
    }
    document.addEventListener('keydown', keydown)
    return () => document.removeEventListener('keydown', keydown)
  }, [prefs, prefsReady, panel, menu, commit, showMenu])

  function open(next: Panel) { pendingDialog.current = true; setPanel(next) }

  return <>
    <ContextMenu onOpenChange={value => { setMenu(value); awaken() }}>
      <ContextMenuTrigger asChild>
        <main ref={stage} data-testid="clock-stage" className="clock-stage" tabIndex={-1}
          data-idle={idle && !panel && !menu} onClick={event => {
            if (alarm.ringing && !panel && !menu && event.target instanceof Element && event.currentTarget.contains(event.target) && !event.target.closest('button, a')) alarm.dismiss()
          }} onPointerMove={awaken}
          onPointerDown={() => { awaken(); setFullscreenUnavailable(false) }}>
          <WeatherFace now={prefs ? now : null} settings={prefs ?? DEFAULTS} happy={happy} />
          <Button ref={options} type="button" className="clock-options" size="icon" variant="outline"
            aria-label="Clock options" aria-haspopup="menu" aria-expanded={menu} onClick={showMenu}>
            <Menu aria-hidden="true" />
          </Button>
          {alarm.ringing && <div className="clock-notice flex max-w-[55%] flex-wrap items-center justify-center gap-2">
            <span role="alert">Alarm ringing.{!alarm.audioReady && <span> Sound is not enabled for this page.</span>}</span>
            <Button type="button" size="sm" onClick={alarm.dismiss}>Dismiss alarm</Button>
          </div>}
          {storageError && !panel && <span role="alert" className="clock-notice">Browser storage is unavailable. Changes were not saved.</span>}
          {fullscreenUnavailable && !storageError && !panel && <span role="status" className="clock-notice">Full Screen is unavailable in this browser or view.</span>}
        </main>
      </ContextMenuTrigger>
      <ContextMenuContent onCloseAutoFocus={event => {
        event.preventDefault()
        if (!pendingDialog.current) options.current?.focus({ preventScroll: true })
      }}>
        <ContextMenuItem disabled={!prefsReady} onSelect={() => open('configuration')}><Settings2 aria-hidden="true" />Configuration</ContextMenuItem>
        <ContextMenuItem onSelect={() => open('about')}><Info aria-hidden="true" />About WebMaclock</ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
    <Dialog open={panel !== null} onOpenChange={value => { if (!value) setPanel(null) }}>
      {panel && <DialogContent showCloseButton={false} className="webmaclock-dialog"
        onCloseAutoFocus={event => { event.preventDefault(); pendingDialog.current = false; options.current?.focus({ preventScroll: true }) }}>
        <Card className="border-0 shadow-none">
          {panel === 'about' ? <About /> : prefs && <Configuration prefs={prefs} happy={happy} audioReady={alarm.audioReady}
            onPreview={alarm.preview} onSave={(next, nextHappy) => {
              if (!commit(next)) return false
              if (next.alarmEnabled !== prefs.alarmEnabled || next.alarmHour !== prefs.alarmHour || next.alarmMinute !== prefs.alarmMinute) alarm.dismiss()
              setHappy(nextHappy)
              setPanel(null)
              return true
            }} />}
        </Card>
      </DialogContent>}
    </Dialog>
  </>
}
