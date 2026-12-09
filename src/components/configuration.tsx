'use client'
import { useEffect, useRef, useState, type FormEvent, type RefObject } from 'react'
import { Button } from '@/components/ui/button'
import { CardHeader, CardContent, CardFooter } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { DialogClose, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { COMPLICATIONS, CORNERS, FLIPS, SOUNDS, ZIP_PATTERN, pad, readAlarmField, stepField, type AlarmFieldLimit, type Complication, type Corner, type Settings, type Sound } from '@/lib/settings'
import { lookupZip } from '@/lib/zip'

function Check({ id, label, value, onChange }: { id: string; label: string; value: boolean; onChange: (value: boolean) => void }) {
  return <div className="flex items-center gap-3"><Checkbox id={id} checked={value} onCheckedChange={state => onChange(state === true)} /><Label htmlFor={id}>{label}</Label></div>
}

function AlarmField({ name, limit, value, set, error, inputRef }: {
  name: 'hour' | 'minute'; limit: AlarmFieldLimit; value: string; set: (value: string) => void;
  error: boolean; inputRef: RefObject<HTMLInputElement | null>;
}) {
  const id = `alarm-${name}`
  return <div className="space-y-2">
    <Label htmlFor={id}>Alarm {name}</Label>
    <div className="flex gap-1">
      <Button type="button" variant="outline" size="icon" aria-label={`Decrease alarm ${name}`} onClick={() => set(stepField(value, -1, limit))}>−</Button>
      <Input ref={inputRef} id={id} className="min-w-0 text-center tabular-nums" type="text" inputMode="numeric" maxLength={2}
        value={value} onChange={event => set(event.target.value)} aria-invalid={error || undefined} aria-describedby={error ? 'config-error' : undefined}
        onKeyDown={event => {
          if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
          event.preventDefault()
          set(stepField(value, event.key === 'ArrowUp' ? 1 : -1, limit))
        }} />
      <Button type="button" variant="outline" size="icon" aria-label={`Increase alarm ${name}`} onClick={() => set(stepField(value, 1, limit))}>+</Button>
    </div>
  </div>
}

type ZipPreview = { zip: string; kind: 'found' | 'unknown' | 'error'; label?: string }
type Failure = { field: 'hour' | 'minute' | 'zip' | 'storage'; message: string }
const cornerNames: Record<Corner, string> = {
  'top-left': 'Top left', 'top-right': 'Top right', 'bottom-left': 'Bottom left', 'bottom-right': 'Bottom right',
}
const complicationNames: Record<Complication, string> = {
  none: '-', temperature: 'Temperature', weather: 'Weather', seconds: 'Seconds', day: 'Day', date: 'Date',
}

function formatAlarmHour(hour: number, hour24: boolean) {
  return hour24 ? pad(hour) : String(hour % 12 || 12)
}

export function Configuration({ prefs, happy, audioReady, onPreview, onSave }: {
  prefs: Settings; happy: boolean; audioReady: boolean;
  onPreview: (sound: Sound, allowActivation?: boolean) => void;
  onSave: (prefs: Settings, happy: boolean) => boolean;
}) {
  const [draft, setDraft] = useState(prefs)
  const [face, setFace] = useState(happy)
  const [hour, setHour] = useState(() => formatAlarmHour(prefs.alarmHour, prefs.hour24))
  const [minute, setMinute] = useState(pad(prefs.alarmMinute))
  const [failure, setFailure] = useState<Failure | null>(null)
  const [preview, setPreview] = useState<ZipPreview | null>(null)
  const hourRef = useRef<HTMLInputElement>(null), minuteRef = useRef<HTMLInputElement>(null), zipRef = useRef<HTMLInputElement>(null)
  const { live, zip } = draft
  const hourLimit = draft.hour24 ? 24 : 12
  const meridiem = draft.alarmHour < 12 ? 'AM' : 'PM'
  const checked = preview?.zip === zip ? preview : null

  useEffect(() => {
    if (!live || !ZIP_PATTERN.test(zip)) return
    const controller = new AbortController()
    void lookupZip(zip, controller.signal).then(place => {
      if (!controller.signal.aborted) setPreview(place ? { zip, kind: 'found', label: place.label } : { zip, kind: 'unknown' })
    }).catch(() => { if (!controller.signal.aborted) setPreview({ zip, kind: 'error' }) })
    return () => controller.abort()
  }, [live, zip])

  function change<K extends keyof Settings>(key: K, value: Settings[K]) {
    setDraft(previous => ({ ...previous, [key]: value }))
    setFailure(null)
  }
  function editHour(value: string) {
    setHour(value)
    const parsed = readAlarmField(value, hourLimit)
    if (parsed === null) { setFailure(null); return }
    change('alarmHour', draft.hour24 ? parsed : parsed % 12 + (meridiem === 'PM' ? 12 : 0))
  }

  function changeHourFormat(value: string) {
    const hour24 = value === '24'
    setHour(formatAlarmHour(draft.alarmHour, hour24))
    change('hour24', hour24)
  }

  const zipMessage = !ZIP_PATTERN.test(zip) ? 'Enter a five-digit ZIP code.'
    : checked?.kind === 'found' ? '' : checked?.kind === 'unknown' ? 'ZIP not found.'
    : checked?.kind === 'error' ? 'ZIP data unavailable. Re-enter the ZIP to retry.' : 'Checking ZIP…'

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const m = readAlarmField(minute, 60)
    if (readAlarmField(hour, hourLimit) === null) {
      setFailure({ field: 'hour', message: draft.hour24 ? 'Enter an hour from 00 to 23.' : 'Enter an hour from 1 to 12.' })
      hourRef.current?.focus()
      return
    }
    if (m === null) { setFailure({ field: 'minute', message: 'Enter a minute from 00 to 59.' }); minuteRef.current?.focus(); return }
    if (live && checked?.kind !== 'found') { setFailure({ field: 'zip', message: zipMessage }); zipRef.current?.focus(); return }
    if (!onSave({ ...draft, zip: live ? zip : prefs.zip, alarmMinute: m }, face)) {
      setFailure({ field: 'storage', message: 'Browser storage is unavailable. Changes were not saved.' })
    }
  }

  return <form onSubmit={submit} className="space-y-5">
    <CardHeader><DialogTitle>Configuration</DialogTitle><DialogDescription>Clock, alarm and weather preferences.</DialogDescription></CardHeader>
    <CardContent className="space-y-5">
      <fieldset className="space-y-3">
        <legend className="mb-3 font-semibold">Alarm</legend>
        <Check id="alarm-enabled" label="Enable alarm" value={draft.alarmEnabled} onChange={value => change('alarmEnabled', value)} />
        <div className={`grid grid-cols-1 gap-3 min-[360px]:grid-cols-2${draft.hour24 ? '' : ' min-[440px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_5rem]'}`}>
          <AlarmField name="hour" limit={hourLimit} value={hour} set={editHour} error={failure?.field === 'hour'} inputRef={hourRef} />
          <AlarmField name="minute" limit={60} value={minute} set={value => { setMinute(value); setFailure(null) }} error={failure?.field === 'minute'} inputRef={minuteRef} />
          {!draft.hour24 && <div className="min-w-0 space-y-2">
            <Label htmlFor="alarm-meridiem">AM or PM</Label>
            <Select value={meridiem} onValueChange={value => {
              if ((value === 'AM' || value === 'PM') && value !== meridiem) {
                change('alarmHour', draft.alarmHour + (value === 'PM' ? 12 : -12))
              }
            }}>
              <SelectTrigger id="alarm-meridiem" className="w-full min-w-0"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="AM">AM</SelectItem>
                <SelectItem value="PM">PM</SelectItem>
              </SelectContent>
            </Select>
          </div>}
        </div>
        <div className="grid grid-cols-2 items-center gap-2 min-[400px]:grid-cols-[minmax(0,1fr)_auto]">
          <Label htmlFor="alarm-sound" className="col-span-2">Alarm sound</Label>
          <Select value={draft.sound} onValueChange={value => {
              const sound = SOUNDS.find(option => option === value)
              if (!sound) return
              change('sound', sound)
              onPreview(sound, false)
          }}>
            <SelectTrigger id="alarm-sound" className="w-full min-w-0 max-[359px]:text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>{SOUNDS.map(sound => <SelectItem key={sound} value={sound}>{sound}</SelectItem>)}</SelectContent>
          </Select>
          <Button type="button" variant="outline" className="h-auto min-h-8 min-w-0 whitespace-normal py-1 leading-tight" onClick={() => onPreview(draft.sound)}>Preview / enable sound</Button>
        </div>
        <p role="status" className="text-sm text-muted-foreground">{audioReady ? 'Sound ready for this page.' : 'Use Preview once per page load to enable sound. Keep this tab open and the device awake.'}</p>
      </fieldset>
      <fieldset className="space-y-3 border-t pt-2">
        <legend className="pr-2 font-semibold">Display</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-2"><p id="time-format" className="text-sm">Time format</p>
            <RadioGroup aria-labelledby="time-format" className="grid-cols-2" value={draft.hour24 ? '24' : '12'} onValueChange={changeHourFormat}>
              <div className="flex items-center gap-2"><RadioGroupItem id="fmt12" value="12" /><Label htmlFor="fmt12">12 Hour</Label></div>
              <div className="flex items-center gap-2"><RadioGroupItem id="fmt24" value="24" /><Label htmlFor="fmt24">24 Hour</Label></div>
            </RadioGroup>
          </div>
          <div className="space-y-2"><p id="date-order" className="text-sm">Date order</p>
            <RadioGroup aria-labelledby="date-order" className="grid-cols-2" value={draft.monthFirst ? 'md' : 'dm'} onValueChange={value => change('monthFirst', value === 'md')}>
              <div className="flex items-center gap-2"><RadioGroupItem id="dm" value="dm" /><Label htmlFor="dm">DD.MM</Label></div>
              <div className="flex items-center gap-2"><RadioGroupItem id="md" value="md" /><Label htmlFor="md">MM.DD</Label></div>
            </RadioGroup>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
          <Check id="inverse" label="Invert display" value={draft.inverted} onChange={value => change('inverted', value)} />
          <Check id="gray" label="Gray background" value={draft.gray} onChange={value => change('gray', value)} />
          <Check id="amber" label="Amber Type" value={draft.amber} onChange={value => change('amber', value)} />
          <Check id="happy" label="Happy Mac" value={face} onChange={setFace} />
          <Check id="rounded-corners" label="Rounded corners" value={draft.roundedCorners} onChange={value => change('roundedCorners', value)} />
        </div>
        <div className="space-y-2"><Label htmlFor="flip">Flip colors</Label>
          <Select value={String(draft.flip)} onValueChange={value => {
            const minutes = FLIPS.find(option => String(option) === value)
            if (minutes !== undefined) change('flip', minutes)
          }}>
            <SelectTrigger id="flip" className="min-w-36"><SelectValue /></SelectTrigger>
            <SelectContent>{FLIPS.map(value => <SelectItem key={value} value={String(value)}>{value ? `${value} min` : 'Never'}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <fieldset className="min-w-0 rounded-lg border border-border px-2 pb-2 pt-1">
          <legend className="px-1 text-sm font-medium">Clock corner complications</legend>
          <div className="grid grid-cols-2 gap-x-2 gap-y-6">
            {CORNERS.map(corner => {
              const id = `complication-${corner}`
              const labelId = `${id}-label`
              return <div key={corner} className="min-w-0 space-y-1">
                <Label id={labelId} htmlFor={id} className="text-xs">{cornerNames[corner]}</Label>
                <Select value={draft.complications[corner]} onValueChange={value => {
                  const choice = COMPLICATIONS.find(option => option === value)
                  if (choice !== undefined) change('complications', { ...draft.complications, [corner]: choice })
                }}>
                  <SelectTrigger id={id} aria-labelledby={labelId} className="w-full min-w-0 gap-1 px-1.5 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent align={corner.endsWith('right') ? 'end' : 'start'}>
                    {COMPLICATIONS.map(choice => <SelectItem key={choice} value={choice}>{complicationNames[choice]}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            })}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Choose - for an empty corner. Weather needs Live weather. Complications are hidden on Happy Mac.</p>
        </fieldset>
      </fieldset>
      <fieldset className="space-y-3 border-t pt-2">
        <legend className="pr-2 font-semibold">Weather</legend>
        <Check id="weather-live" label="Live weather" value={live} onChange={value => { setPreview(null); change('live', value) }} />
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(9.5rem,1fr)] gap-x-3 gap-y-2">
          <div className="min-w-0 space-y-2"><Label htmlFor="weather-zip">Weather ZIP</Label>
            <Input id="weather-zip" ref={zipRef} inputMode="numeric" autoComplete="postal-code" maxLength={5} disabled={!live} value={zip}
              aria-describedby={failure?.field === 'zip' ? 'zip-preview config-error' : 'zip-preview'} aria-invalid={failure?.field === 'zip' || undefined}
              onChange={event => { setPreview(null); change('zip', event.target.value) }} />
          </div>
          <div className="min-w-0 space-y-2"><Label htmlFor="temperature-unit">Temperature unit</Label>
            <Select disabled={!live} value={draft.temperatureUnit} onValueChange={value => {
              if (live && (value === 'celsius' || value === 'fahrenheit')) change('temperatureUnit', value)
            }}>
              <SelectTrigger id="temperature-unit" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="fahrenheit">Fahrenheit (°F)</SelectItem>
                <SelectItem value="celsius">Celsius (°C)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <p id="zip-preview" role="status" className="col-span-2 text-sm text-muted-foreground">{live ? checked?.label || zipMessage : 'Temperature shows a fixed 20.5°C. No weather requests.'}</p>
        </div>
      </fieldset>
      {failure && <p id="config-error" role="alert" className="text-sm text-destructive">{failure.message}</p>}
    </CardContent>
    <CardFooter className="flex-row justify-between gap-3">
      <DialogClose asChild><Button type="button" variant="outline">Cancel</Button></DialogClose>
      <Button type="submit">Save</Button>
    </CardFooter>
  </form>
}
