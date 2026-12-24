/** The few node:crypto calls the app makes, for the browser. Checked against Node in tests/demo.test.ts. */
class Bytes extends Uint8Array<ArrayBuffer> {
  override toString(as?: string): string {
    if (as === "hex") return Array.from(this, (b) => b.toString(16).padStart(2, "0")).join("");
    if (as === "base64url") return btoa(String.fromCharCode(...this)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    throw new Error(`No ${as} here`);
  }
}

export const randomUUID = () => crypto.randomUUID();
export const randomBytes = (n: number) => crypto.getRandomValues(new Bytes(new ArrayBuffer(n)));

export function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) throw new RangeError("Input buffers must have the same byte length");
  return a.reduce((d, x, i) => d | (x ^ b[i]), 0) === 0;
}

const primes: number[] = [];
for (let n = 2; primes.length < 64; n++) if (primes.every((p) => n % p)) primes.push(n);
const fraction = (x: number) => ((x - Math.floor(x)) * 2 ** 32) | 0;
const START = primes.slice(0, 8).map((p) => fraction(Math.sqrt(p)));
const K = primes.map((p) => fraction(Math.cbrt(p)));
const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

/** SHA-256 (FIPS 180-4). The page's own version is async and the callers are not. */
function sha256(msg: Uint8Array): Bytes {
  const data = new Uint8Array(((msg.length + 72) >> 6) << 6);
  data.set(msg);
  data[msg.length] = 0x80;
  const view = new DataView(data.buffer);
  view.setUint32(data.length - 8, Math.floor((msg.length * 8) / 2 ** 32));
  view.setUint32(data.length - 4, msg.length * 8);
  const h = [...START];
  const w = new Int32Array(64);
  for (let at = 0; at < data.length; at += 64) {
    for (let i = 0; i < 64; i++) {
      if (i < 16) w[i] = view.getInt32(at + i * 4);
      else {
        const a = w[i - 15];
        const b = w[i - 2];
        w[i] = w[i - 16] + (rotr(a, 7) ^ rotr(a, 18) ^ (a >>> 3)) + w[i - 7] + (rotr(b, 17) ^ rotr(b, 19) ^ (b >>> 10));
      }
    }
    let [a, b, c, d, e, f, g, x] = h;
    for (let i = 0; i < 64; i++) {
      const t1 = (x + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
      const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      [x, g, f, e, d, c, b, a] = [g, f, e, (d + t1) | 0, c, b, a, (t1 + t2) | 0];
    }
    [a, b, c, d, e, f, g, x].forEach((v, i) => (h[i] = (h[i] + v) | 0));
  }
  const out = new Bytes(new ArrayBuffer(32));
  h.forEach((v, i) => new DataView(out.buffer).setInt32(i * 4, v));
  return out;
}

export function createHash(kind: string) {
  if (kind !== "sha256") throw new Error(`No ${kind} here`);
  let text = "";
  return {
    update(s: string) {
      text += s;
      return this;
    },
    digest: () => sha256(new TextEncoder().encode(text)),
  };
}
