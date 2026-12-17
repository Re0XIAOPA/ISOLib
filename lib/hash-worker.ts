/**
 * 纯前端本地校验用的 Worker 源码。
 * 同时增量计算 SHA-1 与 SHA-256，按 4MB 分块读取，文件不会上传到服务器。
 * 通过 Blob URL 创建 Worker，避免静态导出时额外路由/路径问题。
 */
export const HASH_WORKER_CODE = String.raw`
const K = new Uint32Array([
  0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
  0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
  0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
  0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
  0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
  0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
  0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
  0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
]);

class Sha1 {
  constructor() {
    this.h = new Int32Array([0x67452301, 0xEFCDAB89, 0x98BADCFE, 0x10325476, 0xC3D2E1F0]);
    this.w = new Int32Array(80);
    this.block = new Uint8Array(64);
    this.blockLen = 0;
    this.total = 0;
  }
  rotl(x, n) { return (x << n) | (x >>> (32 - n)); }
  compress(src, off) {
    const w = this.w;
    for (let i = 0; i < 16; i++) {
      const j = off + i * 4;
      w[i] = (src[j] << 24) | (src[j + 1] << 16) | (src[j + 2] << 8) | src[j + 3];
    }
    for (let i = 16; i < 80; i++) {
      w[i] = this.rotl(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);
    }
    let a = this.h[0], b = this.h[1], c = this.h[2], d = this.h[3], e = this.h[4];
    for (let i = 0; i < 80; i++) {
      let f, k;
      if (i < 20) { f = (b & c) | (~b & d); k = 0x5A827999; }
      else if (i < 40) { f = b ^ c ^ d; k = 0x6ED9EBA1; }
      else if (i < 60) { f = (b & c) | (b & d) | (c & d); k = 0x8F1BBCDC; }
      else { f = b ^ c ^ d; k = 0xCA62C1D6; }
      const t = (this.rotl(a, 5) + f + e + k + w[i]) | 0;
      e = d; d = c; c = this.rotl(b, 30); b = a; a = t;
    }
    this.h[0] = (this.h[0] + a) | 0;
    this.h[1] = (this.h[1] + b) | 0;
    this.h[2] = (this.h[2] + c) | 0;
    this.h[3] = (this.h[3] + d) | 0;
    this.h[4] = (this.h[4] + e) | 0;
  }
  update(bytes) {
    this.total += bytes.length;
    let offset = 0;
    if (this.blockLen > 0) {
      const take = Math.min(64 - this.blockLen, bytes.length);
      this.block.set(bytes.subarray(0, take), this.blockLen);
      this.blockLen += take;
      offset = take;
      if (this.blockLen === 64) { this.compress(this.block, 0); this.blockLen = 0; }
    }
    while (offset + 64 <= bytes.length) { this.compress(bytes, offset); offset += 64; }
    if (offset < bytes.length) {
      this.block.set(bytes.subarray(offset), 0);
      this.blockLen = bytes.length - offset;
    }
  }
  digest() {
    const bitHi = Math.floor(this.total / 0x20000000) >>> 0;
    const bitLo = ((this.total % 0x20000000) * 8) >>> 0;
    const block = this.block, rem = this.blockLen;
    block[rem] = 0x80;
    for (let i = rem + 1; i < 64; i++) block[i] = 0;
    if (rem >= 56) { this.compress(block, 0); block.fill(0); }
    block[56] = (bitHi >>> 24) & 255; block[57] = (bitHi >>> 16) & 255;
    block[58] = (bitHi >>> 8) & 255; block[59] = bitHi & 255;
    block[60] = (bitLo >>> 24) & 255; block[61] = (bitLo >>> 16) & 255;
    block[62] = (bitLo >>> 8) & 255; block[63] = bitLo & 255;
    this.compress(block, 0);
    let out = "";
    for (let i = 0; i < 5; i++) out += (this.h[i] >>> 0).toString(16).padStart(8, "0");
    return out;
  }
}

class Sha256 {
  constructor() {
    this.h = new Uint32Array([
      0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
      0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
    ]);
    this.w = new Uint32Array(64);
    this.block = new Uint8Array(64);
    this.blockLen = 0;
    this.total = 0;
  }
  rotr(x, n) { return (x >>> n) | (x << (32 - n)); }
  compress(src, off) {
    const w = this.w;
    for (let i = 0; i < 16; i++) {
      const j = off + i * 4;
      w[i] = ((src[j] << 24) | (src[j + 1] << 16) | (src[j + 2] << 8) | src[j + 3]) >>> 0;
    }
    for (let i = 16; i < 64; i++) {
      const x = w[i - 15], y = w[i - 2];
      const s0 = (this.rotr(x, 7) ^ this.rotr(x, 18) ^ (x >>> 3)) >>> 0;
      const s1 = (this.rotr(y, 17) ^ this.rotr(y, 19) ^ (y >>> 10)) >>> 0;
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let a = this.h[0], b = this.h[1], c = this.h[2], d = this.h[3];
    let e = this.h[4], f = this.h[5], g = this.h[6], h = this.h[7];
    for (let i = 0; i < 64; i++) {
      const S1 = (this.rotr(e, 6) ^ this.rotr(e, 11) ^ this.rotr(e, 25)) >>> 0;
      const ch = ((e & f) ^ (~e & g)) >>> 0;
      const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = (this.rotr(a, 2) ^ this.rotr(a, 13) ^ this.rotr(a, 22)) >>> 0;
      const maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
      const temp2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + temp1) >>> 0;
      d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }
    this.h[0] = (this.h[0] + a) >>> 0;
    this.h[1] = (this.h[1] + b) >>> 0;
    this.h[2] = (this.h[2] + c) >>> 0;
    this.h[3] = (this.h[3] + d) >>> 0;
    this.h[4] = (this.h[4] + e) >>> 0;
    this.h[5] = (this.h[5] + f) >>> 0;
    this.h[6] = (this.h[6] + g) >>> 0;
    this.h[7] = (this.h[7] + h) >>> 0;
  }
  update(bytes) {
    this.total += bytes.length;
    let offset = 0;
    if (this.blockLen > 0) {
      const take = Math.min(64 - this.blockLen, bytes.length);
      this.block.set(bytes.subarray(0, take), this.blockLen);
      this.blockLen += take;
      offset = take;
      if (this.blockLen === 64) { this.compress(this.block, 0); this.blockLen = 0; }
    }
    while (offset + 64 <= bytes.length) { this.compress(bytes, offset); offset += 64; }
    if (offset < bytes.length) {
      this.block.set(bytes.subarray(offset), 0);
      this.blockLen = bytes.length - offset;
    }
  }
  digest() {
    const bitHi = Math.floor(this.total / 0x20000000) >>> 0;
    const bitLo = ((this.total % 0x20000000) * 8) >>> 0;
    const block = this.block, rem = this.blockLen;
    block[rem] = 0x80;
    for (let i = rem + 1; i < 64; i++) block[i] = 0;
    if (rem >= 56) { this.compress(block, 0); block.fill(0); }
    block[56] = (bitHi >>> 24) & 255; block[57] = (bitHi >>> 16) & 255;
    block[58] = (bitHi >>> 8) & 255; block[59] = bitHi & 255;
    block[60] = (bitLo >>> 24) & 255; block[61] = (bitLo >>> 16) & 255;
    block[62] = (bitLo >>> 8) & 255; block[63] = bitLo & 255;
    this.compress(block, 0);
    let out = "";
    for (let i = 0; i < 8; i++) out += (this.h[i] >>> 0).toString(16).padStart(8, "0");
    return out;
  }
}

self.onmessage = async function (event) {
  const file = event.data && event.data.file;
  if (!file) return;
  const sha1 = new Sha1();
  const sha256 = new Sha256();
  const CHUNK = 4 * 1024 * 1024;
  let offset = 0;
  try {
    while (offset < file.size) {
      const end = Math.min(offset + CHUNK, file.size);
      const buf = await file.slice(offset, end).arrayBuffer();
      const bytes = new Uint8Array(buf);
      sha1.update(bytes);
      sha256.update(bytes);
      offset = end;
      self.postMessage({ type: "progress", loaded: offset, total: file.size });
    }
    const sha1Hex = sha1.digest();
    const sha256Hex = sha256.digest();
    self.postMessage({ type: "done", sha1: sha1Hex, sha256: sha256Hex });
  } catch (err) {
    self.postMessage({ type: "error", message: String(err && err.message ? err.message : err) });
  }
};
`;