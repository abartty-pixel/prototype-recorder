import { useState, useCallback, useMemo } from 'react';
import type { PrototypeFlow } from '../../types';

interface Props {
  flows: PrototypeFlow[];
  onSelect: (flow: PrototypeFlow) => void;
  onRefresh: () => void;
  isLoading: boolean;
  exportProgress: number;
  error: string | null;
}

export function FlowList({ flows, onSelect, onRefresh, isLoading, exportProgress, error }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const selectedFlow = useMemo(
    () => flows.find((f) => f.id === selectedId) ?? null,
    [flows, selectedId],
  );

  const handleNext = useCallback(() => {
    if (selectedFlow) onSelect(selectedFlow);
  }, [selectedFlow, onSelect]);

  if (isLoading && exportProgress === 0) {
    return (
      <div className="loading-container">
        <div className="spinner" />
        <span className="loading-text">Scanning prototype flows…</span>
      </div>
    );
  }

  if (isLoading && exportProgress > 0) {
    return (
      <div className="loading-container">
        <div className="spinner" />
        <span className="loading-text">Exporting frames…</span>
        <div style={{ width: '100%', maxWidth: 220 }}>
          <div className="progress-bar">
            <div className="progress-fill" style={{ width: `${exportProgress}%` }} />
          </div>
          <div className="progress-label">{exportProgress}%</div>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="content">
        {error && (
          <div className="error-banner">
            <span>⚠</span>
            <span>{error}</span>
          </div>
        )}

        {flows.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">▶</div>
            <div className="empty-title">No prototype flows found</div>
            <div className="empty-desc">
              Set up prototype connections between frames in Figma, then define a Flow Starting
              Point via the prototype panel. Refresh when ready.
            </div>
            <button className="btn btn-secondary" onClick={onRefresh} style={{ marginTop: 8 }}>
              ↻ Refresh
            </button>
          </div>
        ) : (
          <>
            <div className="list-header">
              <span className="section-label">
                {flows.length} flow{flows.length !== 1 ? 's' : ''} found
              </span>
              <button className="btn btn-ghost btn-sm" onClick={onRefresh}>
                ↻ Refresh
              </button>
            </div>

            <div className="flow-list">
              {flows.map((flow) => (
                <FlowCard
                  key={flow.id}
                  flow={flow}
                  selected={flow.id === selectedId}
                  onClick={() => setSelectedId((prev) => (prev === flow.id ? null : flow.id))}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {flows.length > 0 && (
        <div className="footer">
          <button className="btn btn-primary btn-full" disabled={!selectedFlow} onClick={handleNext}>
            Next →
          </button>
        </div>
      )}
    </>
  );
}

function FlowCard({
  flow,
  selected,
  onClick,
}: {
  flow: PrototypeFlow;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button className={`flow-card${selected ? ' selected' : ''}`} onClick={onClick}>
      <div className="flow-thumbnail">
        {flow.thumbnailBase64 ? (
          <img src={`data:image/png;base64,${flow.thumbnailBase64}`} alt="" />
        ) : (
          <span>▶</span>
        )}
      </div>
      <div className="flow-info">
        <div className="flow-name">{flow.name}</div>
        <div className="flow-meta">{flow.frameCount} screen{flow.frameCount !== 1 ? 's' : ''}</div>
      </div>
      <span className="flow-arrow">{selected ? '✓' : '›'}</span>
    </button>
  );
}
