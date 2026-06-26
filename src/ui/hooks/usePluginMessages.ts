import { useEffect } from 'react';
import type { FlowFrame, PluginMessage, PrototypeFlow } from '../../types';

interface Handlers {
  onFlowsDetected: (flows: PrototypeFlow[]) => void;
  onFramesExported: (frames: FlowFrame[]) => void;
  onFrameExportProgress: (current: number, total: number) => void;
  onError: (message: string) => void;
}

export function usePluginMessages(handlers: Handlers): void {
  useEffect(() => {
    const listener = (event: MessageEvent) => {
      const msg = event.data?.pluginMessage as PluginMessage | undefined;
      if (!msg) return;

      switch (msg.type) {
        case 'FLOWS_DETECTED':
          handlers.onFlowsDetected(msg.flows);
          break;
        case 'FRAMES_EXPORTED':
          handlers.onFramesExported(msg.frames);
          break;
        case 'FRAME_EXPORT_PROGRESS':
          handlers.onFrameExportProgress(msg.current, msg.total);
          break;
        case 'ERROR':
          handlers.onError(msg.message);
          break;
      }
    };

    window.addEventListener('message', listener);
    return () => window.removeEventListener('message', listener);
  }, [handlers]);
}

export function sendToPlugin(msg: import('../../types').UIMessage): void {
  parent.postMessage({ pluginMessage: msg }, '*');
}
