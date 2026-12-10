// SHA-256 compression/padding, FIPS 180-4 sections 5 and 6.2.
// Keeps one 64-byte block and a 64-word schedule; never retains input chunks.
const K = new Uint32Array([
  0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
  0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
  0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
  0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
  0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
  0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
  0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
  0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2,
]);
const rotate = (value: number, bits: number): number => (value >>> bits) | (value << (32 - bits));

export class StreamingSha256 {
  private readonly state = new Uint32Array([
    0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19,
  ]);
  private readonly block = new Uint8Array(64);
  private readonly words = new Uint32Array(64);
  private buffered = 0;
  private bytes = 0;
  private finished = false;

  update(input: Uint8Array): void {
    if (this.finished) throw new Error('SHA-256 has already finished');
    const bytes = this.bytes + input.byteLength;
    if (!Number.isSafeInteger(bytes)) throw new RangeError('SHA-256 input length exceeds supported precision');
    this.bytes = bytes;
    let offset = 0;
    if (this.buffered) {
      const count = Math.min(64 - this.buffered, input.byteLength);
      this.block.set(input.subarray(0, count), this.buffered);
      this.buffered += count; offset += count;
      if (this.buffered === 64) { this.compress(this.block, 0); this.buffered = 0; }
    }
    while (offset + 64 <= input.byteLength) { this.compress(input, offset); offset += 64; }
    if (offset < input.byteLength) {
      this.block.set(input.subarray(offset), 0);
      this.buffered = input.byteLength - offset;
    }
  }

  digestHex(): string {
    if (this.finished) throw new Error('SHA-256 has already finished');
    this.finished = true;
    let used = this.buffered;
    this.block[used++] = 0x80;
    if (used > 56) { this.block.fill(0, used); this.compress(this.block, 0); used = 0; }
    this.block.fill(0, used, 56);
    const length = new DataView(this.block.buffer);
    length.setUint32(56, Math.floor(this.bytes / 0x20000000), false);
    length.setUint32(60, (this.bytes * 8) >>> 0, false);
    this.compress(this.block, 0);
    return Array.from(this.state, word => word.toString(16).padStart(8, '0')).join('');
  }

  private compress(input: Uint8Array, offset: number): void {
    const w = this.words;
    for (let i = 0; i < 16; i++) {
      const at = offset + i * 4;
      w[i] = ((input[at] << 24) | (input[at + 1] << 16) | (input[at + 2] << 8) | input[at + 3]) >>> 0;
    }
    for (let i = 16; i < 64; i++) {
      const x = w[i - 15], y = w[i - 2];
      w[i] = (w[i - 16] + (rotate(x, 7) ^ rotate(x, 18) ^ (x >>> 3)) + w[i - 7] +
        (rotate(y, 17) ^ rotate(y, 19) ^ (y >>> 10))) >>> 0;
    }
    let [a,b,c,d,e,f,g,h] = this.state;
    for (let i = 0; i < 64; i++) {
      const first = (h + (rotate(e, 6) ^ rotate(e, 11) ^ rotate(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) >>> 0;
      const second = ((rotate(a, 2) ^ rotate(a, 13) ^ rotate(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      h=g; g=f; f=e; e=(d+first)>>>0; d=c; c=b; b=a; a=(first+second)>>>0;
    }
    const next = [a,b,c,d,e,f,g,h];
    for (let i = 0; i < 8; i++) this.state[i] = (this.state[i] + next[i]) >>> 0;
  }
}
