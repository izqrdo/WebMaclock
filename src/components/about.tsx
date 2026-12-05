import Image from 'next/image'
import { Button } from '@/components/ui/button'
import { CardContent, CardFooter, CardHeader } from '@/components/ui/card'
import { DialogClose, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Kbd } from '@/components/ui/kbd'

const credits = [
  ['Original BigMaclock', 'Retro-Theory', 'https://github.com/retrotheory/BigMaclock'],
  ['VCF Midwest Video', 'Jeff Geerling', 'https://www.youtube.com/watch?v=oW-Hp8-DAB0'],
  ['Macintosh Mini Kit', 'Wells Riley', 'https://github.com/wr/macintosh-mini'],
  ['BigMaclock Plus', 'iZQRDO', 'https://github.com/izqrdo/BigMaclock_Plus'],
  ['Web Port', 'WebMaclock on GitHub', 'https://github.com/izqrdo/WebMaclock'],
  ['Postal Data', 'GeoNames', 'https://www.geonames.org/'],
  ['Live Weather', 'Open-Meteo', 'https://open-meteo.com/'],
] as const
const shortcuts = [['I', 'Invert screen'], ['H', 'Toggle Happy Mac'], ['G', 'Toggle gray background'], ['A', 'Toggle Amber Type'], ['F', 'Full Screen']] as const
const intro = "Retro-Theory’s BigMaclock caught iZQRDO's eye in Jeff Geerling’s VCF Midwest video. He recently built a Macintosh Mini with Wells Riley’s conversion kit, this inspired iZQRDO to put the clock back inside his Macintosh Mini converted Maclock and add live weather. WebMaclock brings iZQRDO's BigMaclock Plus edition to any modern browser, no vintage Mac or emulation required."
const box = 'min-w-0 rounded-lg border border-border px-3 pb-3'
const legend = 'px-1.5 text-xs font-semibold'

export function About() {
  return <>
    <CardHeader className="justify-items-center text-center">
      <Image unoptimized src="/icon.png" className="[image-rendering:pixelated]" width={64} height={64} alt="BigMaclock Plus icon" />
      <DialogTitle>About WebMaclock</DialogTitle>
    </CardHeader>
    <CardContent className="space-y-3 text-sm">
      <DialogDescription className="leading-snug text-foreground">{intro}</DialogDescription>
      <fieldset className={box}>
        <legend className={legend}>Keyboard Shortcuts</legend>
        <dl className="grid gap-x-4 gap-y-1.5 pt-1.5 min-[480px]:grid-cols-2">
          {shortcuts.map(([key, meaning]) => <div className="flex items-center gap-2" key={key}><dt><Kbd>{key}</Kbd></dt><dd>{meaning}</dd></div>)}
        </dl>
      </fieldset>
      <fieldset className={box}>
        <legend className={legend}>Credits</legend>
        <ul className="grid gap-x-3 gap-y-1 pt-1.5 leading-snug min-[480px]:grid-cols-2 min-[480px]:text-xs">
          {credits.map(([work, name, href]) => <li key={href}>{work} - <a className="underline underline-offset-2" href={href} target="_blank" rel="noreferrer">{name}</a></li>)}
        </ul>
      </fieldset>
    </CardContent>
    <CardFooter className="justify-center"><DialogClose asChild><Button>Close</Button></DialogClose></CardFooter>
  </>
}
