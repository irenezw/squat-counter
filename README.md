# Squat Counter

A one-button squat tracker: tap **+10** for each set, and a monthly calendar shows how many
squats you did each day. A drawing advances one frame per set and bounces on every tap.
Forgot to log a day? Tap any past day on the calendar to adjust its count.

A rest timer shows how long ago your last set was. Pick a reminder interval next to it and
the app nudges you — with a notification, if you allow them — when it is time for another
set. **Pop out** (Chrome and Edge) floats a mini counter in an always-on-top
picture-in-picture window, so the count and the timer stay in a corner of the screen while
you work. Reminders fire while the app, or its floating window, is open.

Built with TypeScript, React and Vite.

## Run it

You need [Node.js](https://nodejs.org) 20 or newer.

```sh
npm install      # once
npm run dev      # start the app at http://localhost:5173
```

Other commands:

| Command             | What it does                                   |
| ------------------- | ---------------------------------------------- |
| `npm test`          | Runs the tests                                 |
| `npm run typecheck` | Checks the TypeScript types                    |
| `npm run build`     | Type-checks, then builds the app into `dist/`  |
| `npm run preview`   | Serves the built `dist/` folder                |

## Where the counts are saved

The app picks its storage from where it is running:

- **In a browser** (including `npm run dev`): the browser's local storage. Clearing site data
  clears the counts.
- **In the installed Claude desktop app**: a plain file at
  `~/Documents/Squat Counter/squats.json`, one line per day. You can edit it by hand; the app
  re-reads it when its window regains focus.

The desktop features come from `window.claude`, which only exists when the page runs inside
Claude. In a normal browser it is missing, and the app quietly uses local storage instead.

Either way, **Export counts** downloads the log as a JSON file, and **Import** merges such a
file back in, keeping the higher count for each day. That is also how you move counts between
browsers or computers.

The hosted app is also an installable PWA: after the first visit it keeps working offline,
and **Install the app** (on an iPhone: Share, then "Add to Home Screen") puts it on the
home screen, where browsers also treat its stored counts as more durable.

## How the code is organised

```
index.html               Page shell (also holds the desktop permission manifest)
public/
  manifest.webmanifest   PWA manifest: name, colors, icons
  sw.js                  Service worker: caches the app so it works offline
  icons/                 Home-screen icons (the "+10" tile at several sizes)
src/
  main.tsx               Starts React
  App.tsx                Wires the counter and the calendar together
  styles.css             All styling, with light and dark themes
  components/
    Counter.tsx          Today's number, the +10 button, undo
    ProgressArt.tsx      The drawing: shows a frame, plays the bounce
    Calendar.tsx         The month grid, and the editor for past days
    TimerRow.tsx         "Last set ... ago", the reminder picker, Pop out
    MiniCounter.tsx      What the floating picture-in-picture window shows
    StorageNote.tsx      "Where are my counts saved" line and its button
    Backup.tsx           The Export and Import buttons
    InstallHint.tsx      "Keep this app on your device" line
  hooks/
    useSquatLog.ts       The log itself: loading, saving, file access
    useToday.ts          Today's date, rolling over at midnight
    useRestTimer.ts      Time since the last set, and the reminder
    usePictureInPicture.ts  Opens the floating window (where supported)
    usePwaInstall.ts     Whether and how the page can be installed
  lib/
    log.ts               Pure logic: adding, merging, calendar maths, file format
    rest.ts              Rest-timer logic: minutes since, "12 min ago" labels
    dates.ts             Day keys ("2026-12-02")
    bounce.ts            The bounce animation (pixel warp on a canvas)
    frames.ts            Finds the frame images
    fileStore.ts         Reads and writes squats.json
    localStore.ts        Browser local storage
    claude.ts            Types and helpers for the Claude desktop runtime
    accountImport.ts     One-time move of counts from the first, account-based version
    appIcon.ts           Draws the desktop app's icon
  assets/frames/         The drawing's frames, 1.png to 7.png
```

Good places to start reading: `App.tsx`, then `hooks/useSquatLog.ts` and `lib/log.ts`.

## Things you might change

- **Squats per tap**: `STEP` in `src/lib/log.ts`.
- **More frames**: add `8.png`, `9.png`... to `src/assets/frames/`. They are picked up
  automatically, in number order. Frames are 640x640 PNGs: black lines on a transparent
  background.
- **Bounce feel**: the constants at the top of `src/lib/bounce.ts`.
- **Colors and fonts**: the `:root` block at the top of `src/styles.css`.

## Hosting it for free

The app builds to plain static files, so any static host works. A GitHub Pages deploy is
included: push the repository to GitHub, open the repository's **Settings › Pages** and set
**Source** to **GitHub Actions**, and every push to `main` then tests, builds and deploys the
app (see `.github/workflows/deploy.yml`). Asset paths are relative (`base: "./"` in
`vite.config.ts`), so the same build also works on Netlify, Cloudflare Pages, or a plain
folder.

There is no server and no account: every visitor's counts stay on their own machine.

## License

[MIT](LICENSE).
