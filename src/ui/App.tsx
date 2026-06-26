import { useState, useCallback, useMemo, useRef } from 'react';
import type { FlowFrame, PrototypeFlow } from '../types';
import { FlowList } from './components/FlowList';
import { RecordingSettings } from './components/RecordingSettings';
import { ExportScreen } from './components/ExportScreen';
import { usePluginMessages, sendToPlugin } from './hooks/usePluginMessages';
import { useRecording } from './hooks/useRecording';
import { useSettings } from './hooks/useSettings';

type Screen = 'flows' | 'settings' | 'recording' | 'export';

const STEP_LABELS: Record<Screen, string> = {
  flows: 'Select Flow',
  settings: 'Settings',
  recording: 'Recording',
  export: 'Export',
};
const STEPS = Object.keys(STEP_LABELS) as Screen[];

export function App() {
  const [screen, setScreen] = useState<Screen>('flows');
  const [flows, setFlows] = useState<PrototypeFlow[]>([]);
  const [selectedFlow, setSelectedFlow] = useState<PrototypeFlow | null>(null);
  const [frames, setFrames] = useState<FlowFrame[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoadingFlows, setIsLoadingFlows] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);

  const [config, updateConfig] = useSettings();
  const recording = useRecording();

  const didAutoDetect = useRef(false);
  if (!didAutoDetect.current) {
    didAutoDetect.current = true;
    setIsLoadingFlows(true);
    setTimeout(() => sendToPlugin({ type: 'DETECT_FLOWS' }), 0);
  }

  const pluginHandlers = useMemo(
    () => ({
      onFlowsDetected: (detected: PrototypeFlow[]) => {
        setFlows(detected);
        setIsLoadingFlows(false);
        setError(null);
      },
      onFramesExported: (exported: FlowFrame[]) => {
        setFrames(exported);
        setExportProgress(0);
        setIsLoadingFlows(false);
        setScreen('settings');
      },
      onFrameExportProgress: (current: number, total: number) => {
        setExportProgress(Math.round((current / total) * 100));
      },
      onError: (msg: string) => {
        setError(msg);
        setIsLoadingFlows(false);
      },
    }),
    [],
  );

  usePluginMessages(pluginHandlers);

  const handleRefresh = useCallback(() => {
    setIsLoadingFlows(true);
    setError(null);
    sendToPlugin({ type: 'DETECT_FLOWS' });
  }, []);

  const handleFlowSelected = useCallback((flow: PrototypeFlow) => {
    setSelectedFlow(flow);
    setIsLoadingFlows(true);
    setExportProgress(0);
    sendToPlugin({ type: 'EXPORT_FRAMES', flowId: flow.id, startNodeId: flow.startNodeId });
  }, []);

  const handleRecord = useCallback(() => {
    setScreen('recording');
    recording.startRecording(frames, config);
  }, [frames, config, recording]);

  const handleCancel = useCallback(() => {
    recording.cancelRecording();
    setScreen('settings');
  }, [recording]);

  if (screen === 'recording' && recording.status === 'done') {
    setScreen('export');
  }
  if (screen === 'recording' && recording.status === 'error') {
    setError(recording.error ?? 'Recording failed.');
    setScreen('settings');
  }

  const handleRecordAgain = useCallback(() => {
    recording.reset();
    setScreen('settings');
  }, [recording]);

  const handleBack = useCallback(() => {
    setSelectedFlow(null);
    setFrames([]);
    setScreen('flows');
  }, []);

  const handleClose = useCallback(() => sendToPlugin({ type: 'CLOSE' }), []);

  const currentIdx = STEPS.indexOf(screen);

  return (
    <div className="plugin-container">
      <div className="header">
        <span className="header-title">Prototype Recorder</span>
        <button className="btn btn-ghost btn-sm btn-icon" onClick={handleClose} title="Close">
          ✕
        </button>
      </div>

      <div className="steps">
        {STEPS.map((key, idx) => (
          <span key={key} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            {idx > 0 && <span className="step-sep">›</span>}
            <span
              className={`step${idx === currentIdx ? ' active' : idx < currentIdx ? ' done' : ''}`}
            >
              {STEP_LABELS[key]}
            </span>
          </span>
        ))}
      </div>

      {screen === 'flows' && (
        <FlowList
          flows={flows}
          onSelect={handleFlowSelected}
          onRefresh={handleRefresh}
          isLoading={isLoadingFlows}
          exportProgress={exportProgress}
          error={error}
        />
      )}

      {screen === 'settings' && selectedFlow && (
        <RecordingSettings
          flow={selectedFlow}
          frames={frames}
          config={config}
          onChange={updateConfig}
          onRecord={handleRecord}
          onBack={handleBack}
        />
      )}

      {screen === 'recording' && (
        <div className="recording-stage">
          <div className="recording-pulse" />
          <div className="recording-label">Recording…</div>
          <div className="recording-sublabel">
            Rendering {frames.length} screen{frames.length !== 1 ? 's' : ''} to video
          </div>
          <div style={{ width: '100%', maxWidth: 240 }}>
            <div className="progress-bar">
              <div className="progress-fill" style={{ width: `${recording.progress}%` }} />
            </div>
            <div className="progress-label">{recording.progress}%</div>
          </div>
          <button className="btn btn-danger btn-sm" onClick={handleCancel}>
            ✕ Cancel
          </button>
        </div>
      )}

      {screen === 'export' && recording.result && selectedFlow && (
        <ExportScreen
          flow={selectedFlow}
          result={recording.result}
          onRecordAgain={handleRecordAgain}
          onClose={handleClose}
        />
      )}
    </div>
  );
}
