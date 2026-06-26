// btoa is available in Figma's plugin runtime but absent from the es2020 lib typings.
declare function btoa(s: string): string;

import type { FlowFrame, PluginMessage, PrototypeFlow, TransitionKind, UIMessage } from '../types';

figma.showUI(__html__, {
  width: 380,
  height: 580,
  title: 'Prototype Recorder',
});

figma.ui.onmessage = async (msg: UIMessage) => {
  switch (msg.type) {
    case 'DETECT_FLOWS':
      await detectFlows();
      break;
    case 'EXPORT_FRAMES':
      await exportFrames(msg.startNodeId);
      break;
    case 'CLOSE':
      figma.closePlugin();
      break;
  }
};

// ── Flow Detection ──────────────────────────────────────────────────────────

async function detectFlows(): Promise<void> {
  try {
    const fps = figma.currentPage.flowStartingPoints;

    if (fps.length === 0) {
      send({ type: 'FLOWS_DETECTED', flows: [] });
      return;
    }

    const flows: PrototypeFlow[] = [];

    for (const fp of fps) {
      const startNode = figma.getNodeById(fp.nodeId);
      if (!startNode || !isFrameLike(startNode)) continue;

      const frameIds = collectReachableFrameIds(startNode as FrameNode);
      let thumbnailBase64: string | null = null;

      try {
        const bytes = await (startNode as FrameNode).exportAsync({
          format: 'PNG',
          constraint: { type: 'SCALE', value: 0.25 },
        });
        thumbnailBase64 = bytesToBase64(bytes);
      } catch {
        // Thumbnail is optional.
      }

      flows.push({
        id: fp.nodeId,
        name: fp.name,
        startNodeId: fp.nodeId,
        frameCount: frameIds.length,
        thumbnailBase64,
      });
    }

    send({ type: 'FLOWS_DETECTED', flows });
  } catch (err) {
    send({ type: 'ERROR', message: `Flow detection failed: ${String(err)}` });
  }
}

// ── Frame Export ────────────────────────────────────────────────────────────

async function exportFrames(startNodeId: string): Promise<void> {
  try {
    const startNode = figma.getNodeById(startNodeId);
    if (!startNode || !isFrameLike(startNode)) {
      send({ type: 'ERROR', message: 'Starting frame not found.' });
      return;
    }

    const frameIds = collectReachableFrameIds(startNode as FrameNode);
    const frames: FlowFrame[] = [];

    for (let i = 0; i < frameIds.length; i++) {
      const node = figma.getNodeById(frameIds[i]);
      if (!node || !isFrameLike(node)) continue;

      const frameNode = node as FrameNode;

      send({ type: 'FRAME_EXPORT_PROGRESS', current: i + 1, total: frameIds.length });

      const bytes = await frameNode.exportAsync({
        format: 'PNG',
        constraint: { type: 'SCALE', value: 2 },
      });

      const { transitionType, transitionDurationMs, autoAdvanceMs } =
        analyzeReactions(frameNode);

      frames.push({
        id: frameNode.id,
        name: frameNode.name,
        imageBase64: bytesToBase64(bytes),
        width: frameNode.width,
        height: frameNode.height,
        transitionType,
        transitionDurationMs,
        autoAdvanceMs,
      });
    }

    send({ type: 'FRAMES_EXPORTED', frames });
  } catch (err) {
    send({ type: 'ERROR', message: `Frame export failed: ${String(err)}` });
  }
}

// ── Prototype Graph Traversal ───────────────────────────────────────────────

function collectReachableFrameIds(startNode: FrameNode): string[] {
  const visited = new Set<string>();
  const ordered: string[] = [];
  const queue: string[] = [startNode.id];

  while (queue.length > 0) {
    const nodeId = queue.shift()!;
    if (visited.has(nodeId)) continue;
    visited.add(nodeId);

    const node = figma.getNodeById(nodeId);
    if (!node || !isFrameLike(node)) continue;

    ordered.push(nodeId);

    for (const reaction of (node as FrameNode).reactions) {
      if (!reaction.actions) continue;
      for (const action of reaction.actions) {
        if (
          action.type === 'NODE' &&
          action.destinationId &&
          !visited.has(action.destinationId)
        ) {
          queue.push(action.destinationId);
        }
      }
    }
  }

  return ordered;
}

// ── Reaction Analysis ───────────────────────────────────────────────────────

interface ReactionInfo {
  transitionType: TransitionKind;
  transitionDurationMs: number;
  autoAdvanceMs: number | null;
}

function analyzeReactions(frameNode: FrameNode): ReactionInfo {
  let transitionType: TransitionKind = 'INSTANT';
  let transitionDurationMs = 0;
  let autoAdvanceMs: number | null = null;

  for (const reaction of frameNode.reactions) {
    const trigger = reaction.trigger;
    const actions = reaction.actions ?? [];

    for (const action of actions) {
      if (action.type !== 'NODE') continue;

      if (transitionType === 'INSTANT' && action.transition) {
        transitionType = action.transition.type as TransitionKind;
        transitionDurationMs = Math.round(action.transition.duration * 1000);
      }

      if (trigger?.type === 'AFTER_TIMEOUT') {
        autoAdvanceMs = Math.round(trigger.timeout * 1000);
      }
    }
  }

  return { transitionType, transitionDurationMs, autoAdvanceMs };
}

// ── Helpers ─────────────────────────────────────────────────────────────────

function isFrameLike(node: BaseNode): boolean {
  return node.type === 'FRAME' || node.type === 'COMPONENT' || node.type === 'INSTANCE';
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function send(msg: PluginMessage): void {
  figma.ui.postMessage(msg);
}
