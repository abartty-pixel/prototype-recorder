import { useState, useCallback, useRef } from 'react';
import type { FlowFrame, RecordingConfig } from '../../types';
import { createVideo, type RecordingResult } from '../services/videoService';

export type RecordingStatus = 'idle' | 'recording' | 'done' | 'error';

interface UseRecordingReturn {
  status: RecordingStatus;
  progress: number;
  result: RecordingResult | null;
  error: string | null;
  startRecording: (frames: FlowFrame[], config: RecordingConfig) => void;
  cancelRecording: () => void;
  reset: () => void;
}

export function useRecording(): UseRecordingReturn {
  const [status, setStatus] = useState<RecordingStatus>('idle');
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<RecordingResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const prevUrlRef = useRef<string | null>(null);

  const startRecording = useCallback((frames: FlowFrame[], config: RecordingConfig) => {
    if (prevUrlRef.current) {
      URL.revokeObjectURL(prevUrlRef.current);
      prevUrlRef.current = null;
    }

    const controller = new AbortController();
    abortRef.current = controller;

    setStatus('recording');
    setProgress(0);
    setError(null);
    setResult(null);

    createVideo(frames, config, controller.signal, (pct) => setProgress(pct))
      .then((res) => {
        prevUrlRef.current = res.url;
        setResult(res);
        setStatus('done');
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') {
          setStatus('idle');
          setProgress(0);
          return;
        }
        setError(err instanceof Error ? err.message : String(err));
        setStatus('error');
      });
  }, []);

  const cancelRecording = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    if (prevUrlRef.current) {
      URL.revokeObjectURL(prevUrlRef.current);
      prevUrlRef.current = null;
    }
    setStatus('idle');
    setProgress(0);
    setResult(null);
    setError(null);
  }, []);

  return { status, progress, result, error, startRecording, cancelRecording, reset };
}
