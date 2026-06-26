import type { FlowFrame, PrototypeFlow, RecordingConfig, Resolution, PlaybackSpeed } from '../../types';

interface Props {
  flow: PrototypeFlow;
  frames: FlowFrame[];
  config: RecordingConfig;
  onChange: (update: Partial<RecordingConfig>) => void;
  onRecord: () => void;
  onBack: () => void;
}

function isFullyAutoAdvancing(frames: FlowFrame[]): boolean {
  return frames.length > 0 && frames.every((f) => f.autoAdvanceMs !== null);
}

export function RecordingSettings({ flow, frames, config, onChange, onRecord, onBack }: Props) {
  const autoAdvancing = isFullyAutoAdvancing(frames);

  const estimatedSeconds = Math.round(
    frames.reduce((acc, f) => {
      const hold = (f.autoAdvanceMs ?? config.screenDurationMs) / config.playbackSpeed;
      const trans = Math.max(80, f.transitionDurationMs) / config.playbackSpeed / 1000;
      return acc + hold / 1000 + trans;
    }, 0),
  );

  return (
    <>
      <div className="content">
        <div className="selected-badge">
          <span className="selected-badge-icon">▶</span>
          <div className="selected-badge-info">
            <div className="selected-badge-label">Selected flow</div>
            <div className="selected-badge-name">{flow.name}</div>
          </div>
          <span className="selected-badge-count">{flow.frameCount} screens</span>
        </div>

        {autoAdvancing && (
          <div className="info-box">
            ✦ This flow uses <strong>AFTER_TIMEOUT</strong> triggers — screen timing is pulled
            automatically from the prototype. The hold duration below applies only to screens
            without a timeout.
          </div>
        )}

        <div className="divider" />

        <div className="field">
          <div className="section-label">Resolution</div>
          <div className="radio-group">
            {(['720p', '1080p'] as Resolution[]).map((r) => (
              <RadioOption
                key={r}
                label={r}
                selected={config.resolution === r}
                onClick={() => onChange({ resolution: r })}
              />
            ))}
          </div>
        </div>

        <div className="field">
          <div className="section-label">Frame Rate</div>
          <div className="radio-group">
            <RadioOption label="30 FPS" selected onClick={() => undefined} />
          </div>
        </div>

        <div className="field">
          <div className="section-label">Playback Speed</div>
          <div className="radio-group">
            {([1, 1.5, 2] as PlaybackSpeed[]).map((s) => (
              <RadioOption
                key={s}
                label={`${s}×`}
                selected={config.playbackSpeed === s}
                onClick={() => onChange({ playbackSpeed: s })}
              />
            ))}
          </div>
        </div>

        <div className="field">
          <div className="section-label">
            Hold Duration {autoAdvancing ? <span className="dim">(fallback)</span> : ''}
          </div>
          <div className="radio-group">
            {[
              { label: '1s', value: 1000 },
              { label: '2s', value: 2000 },
              { label: '3s', value: 3000 },
              { label: '5s', value: 5000 },
            ].map(({ label, value }) => (
              <RadioOption
                key={value}
                label={label}
                selected={config.screenDurationMs === value}
                onClick={() => onChange({ screenDurationMs: value })}
              />
            ))}
          </div>
        </div>

        <div className="field">
          <div className="section-label">Cursor</div>
          <div className="toggle-row">
            <span className="toggle-label">Show cursor overlay</span>
            <label className="toggle">
              <input
                type="checkbox"
                checked={config.showCursor}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  onChange({ showCursor: e.target.checked })
                }
              />
              <span className="toggle-track" />
              <span className="toggle-thumb" />
            </label>
          </div>
        </div>

        <div className="info-box estimate">
          ~{estimatedSeconds}s · {flow.frameCount} screens · {config.resolution}
        </div>
      </div>

      <div className="footer">
        <button className="btn btn-secondary" onClick={onBack}>
          ← Back
        </button>
        <button className="btn btn-primary btn-full" onClick={onRecord}>
          ⏺ Record
        </button>
      </div>
    </>
  );
}

function RadioOption({
  label,
  selected,
  onClick,
}: {
  label: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <div
      role="button"
      tabIndex={0}
      className={`radio-option${selected ? ' selected' : ''}`}
      onClick={onClick}
      onKeyDown={(e) => e.key === 'Enter' && onClick()}
    >
      {label}
    </div>
  );
}
