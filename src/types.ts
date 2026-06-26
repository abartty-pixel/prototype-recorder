// ── Shared types between plugin sandbox and UI iframe ──────────────────────

export interface PrototypeFlow {
  id: string;
  name: string;
  startNodeId: string;
  frameCount: number;
  /** Base64-encoded PNG thumbnail, or null on failure. */
  thumbnailBase64: string | null;
}

export interface FlowFrame {
  id: string;
  name: string;
  /** Base64-encoded PNG at 2× scale. */
  imageBase64: string;
  width: number;
  height: number;
  transitionType: TransitionKind;
  /** Transition animation duration in ms (from Figma prototype settings). */
  transitionDurationMs: number;
  /**
   * If the frame has an AFTER_TIMEOUT trigger, this is the auto-advance delay
   * in ms. The recording engine uses this instead of the manual screenDurationMs.
   */
  autoAdvanceMs: number | null;
}

export type TransitionKind =
  | 'INSTANT'
  | 'DISSOLVE'
  | 'SMART_ANIMATE'
  | 'MOVE_IN'
  | 'MOVE_OUT'
  | 'PUSH'
  | 'SLIDE_IN'
  | 'SLIDE_OUT'
  | 'SCROLL_ANIMATE';

export type Resolution = '720p' | '1080p';
export type PlaybackSpeed = 1 | 1.5 | 2;

export interface RecordingConfig {
  resolution: Resolution;
  fps: 30;
  playbackSpeed: PlaybackSpeed;
  showCursor: boolean;
  /** How long (ms) each screen is held when there is no AFTER_TIMEOUT trigger. */
  screenDurationMs: number;
}

// ── Plugin → UI messages ────────────────────────────────────────────────────

export type PluginMessage =
  | { type: 'FLOWS_DETECTED'; flows: PrototypeFlow[] }
  | { type: 'FRAME_EXPORT_PROGRESS'; current: number; total: number }
  | { type: 'FRAMES_EXPORTED'; frames: FlowFrame[] }
  | { type: 'ERROR'; message: string };

// ── UI → Plugin messages ────────────────────────────────────────────────────

export type UIMessage =
  | { type: 'DETECT_FLOWS' }
  | { type: 'EXPORT_FRAMES'; flowId: string; startNodeId: string }
  | { type: 'CLOSE' };
