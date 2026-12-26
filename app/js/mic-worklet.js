// Hands the microphone's sound to the app in small pieces (about 40 ms each).
registerProcessor('mic-pieces', class extends AudioWorkletProcessor {
  piece = new Float32Array(2048);
  used = 0;
  process([[channel]]) {
    if (!channel) return true;
    this.piece.set(channel, this.used);
    this.used += channel.length;
    if (this.used >= this.piece.length) {
      this.port.postMessage(this.piece, [this.piece.buffer]);
      this.piece = new Float32Array(2048);
      this.used = 0;
    }
    return true;
  }
});
