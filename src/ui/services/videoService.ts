import type { FlowFrame, RecordingConfig } from '../../types';

export interface RecordingResult {
  url: string;
  mimeType: string;
  durationSeconds: number;
  frameCount: number;
}

function getSupportedMimeType(): string {
  for (const t of ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']) {
    if (MediaRecorder.isTypeSupported(t)) return t;
  }
  return '';
}

function videoDimensions(r: RecordingConfig['resolution']): { w: number; h: number } {
  return r === '1080p' ? { w: 1920, h: 1080 } : { w: 1280, h: 720 };
}

function loadImage(base64: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = `data:image/png;base64,${base64}`;
  });
}

function drawFrameLetterboxed(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  cw: number,
  ch: number,
): void {
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, cw, ch);
  const scale = Math.min(cw / img.width, ch / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.drawImage(img, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
}

function drawCursor(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.beginPath();
  ctx.arc(x, y, 10, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, 4, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.8)';
  ctx.fill();
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
}

async function crossFade(
  ctx: CanvasRenderingContext2D,
  from: HTMLImageElement,
  to: HTMLImageElement,
  cw: number,
  ch: number,
  durationMs: number,
  fps: number,
  signal: AbortSignal,
  showCursor: boolean,
): Promise<void> {
  const frameMs = 1000 / fps;
  const steps = Math.max(2, Math.round((durationMs / 1000) * fps));
  const off = document.createElement('canvas');
  off.width = cw;
  off.height = ch;
  const offCtx = off.getContext('2d')!;

  for (let i = 0; i <= steps; i++) {
    if (signal.aborted) return;
    const t = easeInOut(i / steps);
    drawFrameLetterboxed(ctx, from, cw, ch);
    offCtx.clearRect(0, 0, cw, ch);
    drawFrameLetterboxed(offCtx, to, cw, ch);
    ctx.globalAlpha = t;
    ctx.drawImage(off, 0, 0);
    ctx.globalAlpha = 1;
    if (showCursor) drawCursor(ctx, cw / 2, ch / 2);
    await sleep(frameMs);
  }
}

async function slideTransition(
  ctx: CanvasRenderingContext2D,
  from: HTMLImageElement,
  to: HTMLImageElement,
  cw: number,
  ch: number,
  durationMs: number,
  fps: number,
  signal: AbortSignal,
  showCursor: boolean,
): Promise<void> {
  const frameMs = 1000 / fps;
  const steps = Math.max(2, Math.round((durationMs / 1000) * fps));

  for (let i = 0; i <= steps; i++) {
    if (signal.aborted) return;
    const t = easeInOut(i / steps);

    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, cw, ch);

    const fromScale = Math.min(cw / from.width, ch / from.height);
    ctx.drawImage(
      from,
      (cw - from.width * fromScale) / 2 - t * cw,
      (ch - from.height * fromScale) / 2,
      from.width * fromScale,
      from.height * fromScale,
    );

    const toScale = Math.min(cw / to.width, ch / to.height);
    ctx.drawImage(
      to,
      (cw - to.width * toScale) / 2 + (1 - t) * cw,
      (ch - to.height * toScale) / 2,
      to.width * toScale,
      to.height * toScale,
    );

    if (showCursor) drawCursor(ctx, cw / 2, ch / 2);
    await sleep(frameMs);
  }
}

export async function createVideo(
  frames: FlowFrame[],
  config: RecordingConfig,
  signal: AbortSignal,
  onProgress: (pct: number) => void,
): Promise<RecordingResult> {
  if (frames.length === 0) throw new Error('No frames to record.');

  const mimeType = getSupportedMimeType();
  if (!mimeType) throw new Error('No supported video codec found in this browser.');

  const { w: cw, h: ch } = videoDimensions(config.resolution);
  const fps = config.fps;
  const speed = config.playbackSpeed;

  onProgress(5);

  const images = await Promise.all(frames.map((f) => loadImage(f.imageBase64)));
  if (signal.aborted) throw new DOMException('Recording cancelled', 'AbortError');

  onProgress(15);

  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d')!;

  const stream = canvas.captureStream(fps);
  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: config.resolution === '1080p' ? 8_000_000 : 5_000_000,
  });

  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  const startTime = Date.now();

  const result = await new Promise<RecordingResult>((resolve, reject) => {
    signal.addEventListener('abort', () => {
      if (recorder.state !== 'inactive') recorder.stop();
      reject(new DOMException('Recording cancelled', 'AbortError'));
    });

    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: mimeType });
      resolve({
        url: URL.createObjectURL(blob),
        mimeType,
        durationSeconds: (Date.now() - startTime) / 1000,
        frameCount: frames.length,
      });
    };

    recorder.onerror = (e) => reject(e);

    (async () => {
      recorder.start(200);

      for (let i = 0; i < images.length; i++) {
        if (signal.aborted) break;

        const img = images[i];
        const frame = frames[i];

        drawFrameLetterboxed(ctx, img, cw, ch);
        if (config.showCursor) drawCursor(ctx, cw / 2, ch / 2);

        const holdMs =
          (frame.autoAdvanceMs !== null ? frame.autoAdvanceMs : config.screenDurationMs) / speed;
        await sleep(holdMs);

        onProgress(15 + Math.round(((i + 0.5) / images.length) * 80));

        if (i < images.length - 1 && !signal.aborted) {
          const next = images[i + 1];
          const transMs = Math.max(80, frame.transitionDurationMs) / speed;
          const kind = frame.transitionType;

          if (kind === 'DISSOLVE' || kind === 'SMART_ANIMATE' || kind === 'SCROLL_ANIMATE') {
            await crossFade(ctx, img, next, cw, ch, transMs, fps, signal, config.showCursor);
          } else if (kind === 'MOVE_IN' || kind === 'SLIDE_IN' || kind === 'PUSH') {
            await slideTransition(ctx, img, next, cw, ch, transMs, fps, signal, config.showCursor);
          } else {
            drawFrameLetterboxed(ctx, next, cw, ch);
            if (config.showCursor) drawCursor(ctx, cw / 2, ch / 2);
          }
        }

        onProgress(15 + Math.round(((i + 1) / images.length) * 80));
      }

      if (!signal.aborted) await sleep(400);
      if (recorder.state !== 'inactive') recorder.stop();
      onProgress(100);
    })().catch(reject);
  });

  return result;
}
