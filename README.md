# WebMaclock

A full-screen-style pixel desk clock for modern browsers. WebMaclock is a native web port of [BigMaclock Plus](https://github.com/izqrdo/BigMaclock_Plus), the live-weather fork of [Retro-Theory’s original BigMaclock](https://github.com/retrotheory/BigMaclock).

## Use it

**Configuration → Display → Rounded corners** toggles the classic pixel cutouts at all four corners, including in Happy Mac mode. The setting is on by default and stays in effect across palettes and reloads.

In **Configuration → Display → Clock corner complications**, use each corner’s menu to choose Temperature, Weather, Seconds, Day, Date, or **-** for an empty corner. The same readout can appear in more than one corner. The classic arrangement is the default; an existing Show seconds preference carries over to the top-right corner. Happy Mac hides all readouts without clearing your choices.

Right-click or long-press the clock for **Configuration** and **About WebMaclock**. With a keyboard, press `Shift+F10` or the Context Menu key. `I` inverts the display, `H` shows a blinking Happy Mac until reload, `G` toggles the gray pattern, and `A` switches to amber-on-black; press `A` again to return to the underlying palette. The clock fills the page by default. Press `F` to enter or exit browser **Full Screen** where supported. Full Screen is not saved across reloads. The date defaults to `MM.DD`; saved date settings still apply. Save keeps settings in this browser and origin; Cancel, Escape, and clicking outside discard pending changes.

The alarm follows your device’s local time. In **Configuration**, the alarm time follows **Time format**: enter 1 to 12 and choose AM or PM, or enter 00 to 23 in 24-hour mode. Switching formats preserves the alarm time. The enabled bell appears at the far right of the clock’s top row, to the right of any complication in that corner. Happy Mac hides it without disabling the alarm. After opening or reloading, use **Preview / enable sound** next to the sound menu and keep the tab open and device awake. Browsers can block sound until a user gesture and throttle or suspend parked tabs. Click the face or **Dismiss alarm** to stop it. Do not rely on WebMaclock as a wake-up or critical alarm.

To show current weather, turn on **Live weather** and save a recognized five-digit US or Puerto Rico ZIP code. Assign **Temperature** or **Weather** to at least one corner. Temperature defaults to Fahrenheit; choose Celsius with the **Temperature unit** menu. With live weather off, Temperature shows a decorative `20.5°C` and Weather stays blank. With live weather on, `--` means no usable temperature; a blank Weather corner means no known condition. Settings and ZIP stay in your browser; [wttr.in](https://wttr.in/) receives the ZIP’s approximate coordinates and the normal connection metadata. No app-maintained key or proxy is needed. See [weather behavior and provider limits](docs/parity.md#weather-behavior-and-provider-limits). The app is not a PWA and is not guaranteed to load offline.

## Develop and self-host

Use Node.js 24 and npm. The clock needs no environment variables, account, or app-maintained API key. Review the provider’s current usage rules before offering live weather on a hosted service.

```sh
npm ci
npm run dev
```

Open `http://localhost:3000`. The app is configured for a static export: `npm run build` writes the site to `out/`. On Vercel, import the repository root with the Next.js preset, use Node 24, and leave the Output Directory override unset. Or serve the contents of `out/` at the origin root with any static host. Do not use `next start` for the static export. To preview locally, bind the static server to loopback:

```sh
npm run build
python3 -m http.server 3100 --bind 127.0.0.1 --directory out
```

Mounting under a URL subpath requires configuring asset and ZIP-data URLs consistently. See the [Next.js static export guide](https://nextjs.org/docs/app/guides/static-exports) and [Vercel build settings](https://vercel.com/docs/builds/configure-a-build).

## Verify

```sh
npx playwright install chromium webkit
npm run lint
npm run typecheck
npm run test:unit
npm run build
PW_STATIC=1 npm run test:e2e
```

Static E2E needs Python 3 and port 3100 free. Linux may need browser system libraries. The [browser tests](tests/e2e/) mock weather requests; they do not verify live-provider availability or audible hardware playback. See [parity and asset provenance](docs/parity.md) for port differences, browser limits, and source credits.

## Credits

- [Retro-Theory](https://github.com/retrotheory) created the original clock face and Macintosh app.
- [Jeff Geerling’s VCF Midwest video](https://www.youtube.com/watch?v=oW-Hp8-DAB0) introduced BigMaclock to iZQRDO; Jeff also contributed [seconds support and fixes](https://github.com/retrotheory/BigMaclock/pull/6).
- [Wells Riley’s Macintosh Mini conversion](https://github.com/wr/macintosh-mini) inspired the Plus fork and desk-clock project. WebMaclock needs no hardware conversion.
- [GeoNames](https://www.geonames.org/) supplies the bundled postal data ([CC BY 4.0 attribution](public/zipdata/ATTRIBUTION.txt)); [wttr.in](https://wttr.in/) supplies live weather.

App code and derived original graphics retain their [MIT notices](LICENSE). Postal data is licensed separately as noted above.
