// Convert the device sample rate to mono 16 kHz in 100 ms packets.
class LivePCM extends AudioWorkletProcessor {
  frame = new Int16Array(1600);
  pos = 0;
  phase = 0;
  sum = 0;
  count = 0;
  constructor() {
    super();
    this.port.onmessage = () => {
      if (this.pos) this.port.postMessage(this.frame.slice(0, this.pos).buffer);
      this.port.postMessage(null);
    };
  }
  process(inputs) {
    for (const value of inputs[0][0] || []) {
      this.sum += value;
      this.count++;
      this.phase += 16000;
      if (this.phase >= sampleRate) {
        this.phase -= sampleRate;
        this.frame[this.pos++] = Math.round(
          Math.max(-1, Math.min(1, this.sum / this.count)) * 32767,
        );
        this.count = this.sum = 0;
        if (this.pos === 1600) {
          this.port.postMessage(this.frame.buffer);
          this.pos = 0;
        }
      }
    }
    return true;
  }
}
registerProcessor("live-pcm", LivePCM);
