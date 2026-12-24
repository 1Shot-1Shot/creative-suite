# Creative Suite

**Live: https://1shot-1shot.github.io/creative-suite/**

A photo editor and a multi-track video editor that run entirely in the browser. No server, account or API key: media never leaves the computer.

```
npm install
npm run dev      # develop
npm test         # timeline logic
npm run build    # static site in dist/, any static host will do

```

## Phone layout

`Home` picks files straight from the gallery. `PhoneVideo` / `PhoneTimeline` keep the playhead centred and the main track gapless; `PhonePhoto` puts the tools in one labelled bar.
The interface is in Hebrew on Hebrew devices and in English elsewhere (`ui/i18n.ts`).

## Install as an app

The site has a manifest and a service worker (`src/sw.js`): browsers offer to install it, and it opens without internet. The video encoder is kept after the first export.

## Structure

```
src/
  lib/      types, store (document + undo history), assets (import, object URLs), fx (WebGL2 filters)
  photo/    rasters (pixel storage), render (compositor), actions, Stage (canvas and tools), panels, export
  video/    timeline (pure maths, tested), render (frame compositor), player, audio, export (WebCodecs + FFmpeg.wasm), panels
  ui/       top bar, asset bin, effects and history panels, shared controls, layout preferences
  shortcuts.ts, App.tsx, main.tsx
```

All document changes go through `edit()` in `lib/store.ts`; that is what makes them undoable.
Preview and export draw with the same `drawSequence()`, so they cannot drift apart.

## Saving

Every project is saved automatically to this browser's IndexedDB, one database per project, and listed on the home screen (`lib/persist.ts`).
Undo history is not kept. Clearing the site's data deletes the projects, so export anything that matters.

## Shortcuts

| Both | Photo | Video |
|---|---|---|
| Ctrl+Z / Ctrl+Shift+Z undo, redo | V move, M marquee, L lasso, C crop, I eyedropper | V move, C razor, S snapping |
| Delete removes the selection | B brush, E eraser, [ ] brush size, T text, U rectangle, O ellipse | Space play/pause, Shift+Delete ripple delete |
| ? lists the shortcuts | | Ctrl+K split at the playhead, Ctrl+D duplicate |
| Ctrl+wheel zoom | Ctrl+J duplicate, Ctrl+D deselect, Ctrl+[ ] layer order | arrows step a frame, Home/End |

## Licences

Everything is free and open source. The app's libraries are MIT or ISC, except `@ffmpeg/core`, which is GPL-2.0-or-later.
Using it is free, commercially too; if you distribute the app, the GPL's source-sharing terms apply to that component
(source: https://github.com/ffmpegwasm/ffmpeg.wasm).
