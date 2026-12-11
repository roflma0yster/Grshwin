// Browser-only live microphone stream for "Wait for me". Call only from a user gesture (the Start listening button).
// Audio is analysed in memory frame by frame and never recorded, stored or uploaded.
import { openMicStream, MicError } from "@/lib/mic-recorder";

export type MicStream = { sampleRate: number; stop: () => void };

const WORKLET = `class PcmStream extends AudioWorkletProcessor {
  process(inputs) { const ch = inputs[0] && inputs[0][0]; if (ch) this.port.postMessage(ch.slice(0)); return true; }
}
registerProcessor("pcm-stream", PcmStream);`;

/** Streams small blocks of mono audio to `onBlock` until stopped. Releases the microphone on stop. */
export async function startMicStream(onBlock: (block: Float32Array) => void): Promise<MicStream> {
  const stream = await openMicStream();
  const ctx = new AudioContext();
  let done = false;
  const nodes: AudioNode[] = [];
  const stop = () => {
    if (done) return; done = true;
    stream.getTracks().forEach((t) => t.stop());
    nodes.forEach((n) => n.disconnect());
    void ctx.close().catch(() => {});
  };
  try {
    const url = URL.createObjectURL(new Blob([WORKLET], { type: "application/javascript" }));
    try { await ctx.audioWorklet.addModule(url); } finally { URL.revokeObjectURL(url); }
    await ctx.resume();
    const source = ctx.createMediaStreamSource(stream);
    const node = new AudioWorkletNode(ctx, "pcm-stream");
    node.port.onmessage = (e: MessageEvent<Float32Array>) => { if (!done) onBlock(e.data); };
    const mute = ctx.createGain(); mute.gain.value = 0;
    source.connect(node); node.connect(mute); mute.connect(ctx.destination);
    nodes.push(source, node, mute);
    // The microphone being unplugged or revoked ends the tracks.
    stream.getTracks().forEach((t) => t.addEventListener("ended", stop));
  } catch {
    stop();
    throw new MicError("failed", "The microphone could not be started. Please try again.");
  }
  return { sampleRate: ctx.sampleRate, stop };
}
