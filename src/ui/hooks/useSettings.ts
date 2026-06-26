import { useState, useCallback } from 'react';
import type { RecordingConfig } from '../../types';

const STORAGE_KEY = 'prototype-recorder:config';

const DEFAULTS: RecordingConfig = {
  resolution: '1080p',
  fps: 30,
  playbackSpeed: 1,
  showCursor: true,
  screenDurationMs: 2000,
};

function loadFromStorage(): RecordingConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULTS;
    const parsed = JSON.parse(raw) as Partial<RecordingConfig>;
    return { ...DEFAULTS, ...parsed };
  } catch {
    return DEFAULTS;
  }
}

function saveToStorage(config: RecordingConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Storage might be unavailable; fail silently.
  }
}

export function useSettings(): [RecordingConfig, (update: Partial<RecordingConfig>) => void] {
  const [config, setConfig] = useState<RecordingConfig>(loadFromStorage);

  const updateConfig = useCallback((update: Partial<RecordingConfig>) => {
    setConfig((prev) => {
      const next = { ...prev, ...update };
      saveToStorage(next);
      return next;
    });
  }, []);

  return [config, updateConfig];
}
