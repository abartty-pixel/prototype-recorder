import { useCallback, useRef, useState } from 'react';
import type { RecordingResult } from '../services/videoService';
import type { PrototypeFlow } from '../../types';

interface Props {
  flow: PrototypeFlow;
  result: RecordingResult;
  onRecordAgain: () => void;
  onClose: () => void;
}

export function ExportScreen({ flow, result, onRecordAgain, onClose }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [copied, setCopied] = useState(false);

  const ext = result.mimeType.includes('webm') ? 'webm' : 'mp4';
  const formatLabel = result.mimeType.includes('webm') ? 'WebM' : 'MP4';
  const fileName = `${flow.name.replace(/\s+/g, '-').toLowerCase()}-prototype.${ext}`;

  const handleDownload = useCallback(() => {
    const a = document.createElement('a');
    a.href = result.url;
    a.download = fileName;
    a.click();
  }, [result.url, fileName]);

  const mockShareLink = `https://figma.com/proto/recording/${flow.id.slice(0, 8)}`;

  const handleCopyLink = useCallback(() => {
    navigator.clipboard.writeText(mockShareLink).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    });
  }, [mockShareLink]);

  return (
    <>
      <div className="content">
        <div className="video-wrap">
          <video
            ref={videoRef}
            className="video-preview"
            src={result.url}
            controls
            autoPlay
            loop
            muted
            playsInline
          />
        </div>

        <div className="meta-strip">
          <span className="meta-name">{flow.name}</span>
          <span className="meta-dot">·</span>
          <span>{flow.frameCount} screens</span>
          <span className="meta-dot">·</span>
          <span>{formatDuration(result.durationSeconds)}</span>
          <span className="meta-dot">·</span>
          <span>{formatLabel}</span>
        </div>

        <div className="divider" />

        <div className="section-label">Export</div>

        <button className="btn btn-primary btn-full" onClick={handleDownload}>
          ↓ Download Video
        </button>

        <button className="btn btn-secondary btn-full" onClick={handleCopyLink}>
          🔗 Copy Share Link
        </button>

        {copied && (
          <div className="copy-banner">
            <span>✓</span>
            <span>Link copied to clipboard</span>
          </div>
        )}

        <div className="info-box" style={{ fontSize: 10 }}>
          <strong>Note:</strong> Video is encoded as {formatLabel} — browser-native, no backend
          required. For MP4, convert with HandBrake or{' '}
          <code>ffmpeg -i recording.webm recording.mp4</code>. Share link is a demo (upload
          requires a cloud backend).
        </div>
      </div>

      <div className="footer">
        <button className="btn btn-secondary" onClick={onRecordAgain}>
          ↩ Record Again
        </button>
        <button className="btn btn-ghost" onClick={onClose}>
          Close
        </button>
      </div>
    </>
  );
}

function formatDuration(s: number): string {
  const m = Math.floor(s / 60);
  const sec = Math.round(s % 60);
  return m > 0 ? `${m}m ${sec}s` : `${sec}s`;
}
