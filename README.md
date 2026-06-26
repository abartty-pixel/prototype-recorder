# Prototype Recorder

A Figma plugin that detects prototype flows, renders each screen to a canvas animation, and exports a downloadable video — all in the browser with no backend required.

## Architecture

```
src/
  types.ts                    # Shared types (plugin ↔ UI)
  plugin/
    code.ts                   # Figma sandbox: flow detection, frame export, reaction analysis
  ui/
    App.tsx                   # Screen router (flows → settings → recording → export)
    components/
      FlowList.tsx            # Screen 1: list detected flows with thumbnails
      RecordingSettings.tsx   # Screen 2: resolution, speed, cursor, hold duration
      ExportScreen.tsx        # Screen 3: video preview, download, copy link
    hooks/
      usePluginMessages.ts    # postMessage bridge (UI ↔ plugin sandbox)
      useRecording.ts         # Recording state machine with AbortController cancel
      useSettings.ts          # localStorage-persisted recording config
    services/
      videoService.ts         # Canvas animation + MediaRecorder → blob URL
```

## How recording works

The Figma Plugin API cannot directly capture prototype playback (prototypes run in a separate browser context). Instead:

1. **Plugin sandbox** — reads `page.flowStartingPoints`, traverses prototype `reactions` to collect ordered frames, reads AFTER_TIMEOUT trigger timing, exports each frame as 2× PNG via `exportAsync()`.
2. **UI iframe** — loads PNGs as `HTMLImageElement`s, renders them sequentially onto an off-screen `<canvas>`, applies cross-fade or slide transitions matching the Figma prototype settings, and uses `MediaRecorder` to capture the canvas stream as WebM.

### Transitions supported

| Figma type | Rendered as |
|---|---|
| DISSOLVE / SMART_ANIMATE / SCROLL_ANIMATE | Cross-fade |
| MOVE_IN / SLIDE_IN / PUSH | Slide from right |
| INSTANT / MOVE_OUT / SLIDE_OUT | Hard cut |

### AFTER_TIMEOUT support

If a frame has an `AFTER_TIMEOUT` trigger, its delay (in seconds) is used as the screen hold time instead of the manual setting — giving automatic timing that matches the original prototype exactly.

## Output format

Video is encoded as **WebM** (browser-native, no backend or WASM required). To convert to MP4:

```bash
ffmpeg -i recording.webm -c:v libx264 -preset fast recording.mp4
```

Or use [HandBrake](https://handbrake.fr) for a GUI alternative.

## Development

```bash
pnpm install
pnpm run build          # build both plugin code and UI
pnpm run type-check     # run tsc on UI and plugin separately
pnpm run dev            # watch mode
```

To load in Figma: **Plugins → Development → Import plugin from manifest** → select `manifest.json`.
