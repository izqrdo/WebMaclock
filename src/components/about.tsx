import Image from 'next/image'
import { Button } from '@/components/ui/button'
import { CardContent, CardFooter, CardHeader } from '@/components/ui/card'
import { DialogClose, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Kbd } from '@/components/ui/kbd'

const credits = [
  ['Retro-Theory', 'https://github.com/retrotheory/BigMaclock'],
  ['Jeff Geerling’s VCF Midwest video', 'https://www.youtube.com/watch?v=oW-Hp8-DAB0'],
  ['Wells Riley’s Macintosh Mini', 'https://github.com/wr/macintosh-mini'],
  ['Jose Izqrdo’s BigMaclock Plus', 'https://github.com/izqrdo/BigMaclock_Plus'],
  ['WebMaclock on GitHub', 'https://github.com/izqrdo/WebMaclock'],
  ['GeoNames postal data', 'https://www.geonames.org/'],
  ['Open-Meteo weather', 'https://open-meteo.com/'],
] as const
const shortcuts = [['I', 'Invert screen'], ['H', 'Toggle Happy Mac'], ['G', 'Toggle gray background'], ['A', 'Toggle Amber Type'], ['F', 'Full Screen']] as const

export function About() {
  return <>
    <CardHeader className="justify-items-center text-center">
      <Image unoptimized src="/icon.png" className="[image-rendering:pixelated]" width={64} height={64} alt="BigMaclock Plus icon" />
      <DialogTitle>About WebMaclock</DialogTitle>
      <DialogDescription>A classic Macintosh desk clock, rebuilt for the web.</DialogDescription>
    </CardHeader>
    <CardContent className="space-y-3 text-sm">
      <p>Retro-Theory’s BigMaclock caught Jose’s eye in Jeff Geerling’s VCF Midwest video. Wells Riley’s Macintosh Mini conversion inspired Jose to put the clock back inside a converted Maclock and add live weather. WebMaclock brings that Plus edition to any modern browser, no vintage Mac required.</p>
      <ul className="grid gap-x-4 gap-y-1 min-[480px]:grid-cols-2" aria-label="Credits">
        {credits.map(([label, href]) => <li key={href}><a className="underline underline-offset-2" href={href} target="_blank" rel="noreferrer">{label}</a></li>)}
      </ul>
      <dl className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2" aria-label="Clock keyboard shortcuts">
        {shortcuts.map(([key, meaning]) => <div className="contents" key={key}><dt><Kbd>{key}</Kbd></dt><dd>{meaning}</dd></div>)}
      </dl>
    </CardContent>
    <CardFooter className="justify-center"><DialogClose asChild><Button>Close</Button></DialogClose></CardFooter>
  </>
}
