const K: number[] = [], H0: number[] = []
for (let n = 2; K.length < 64; n++) { let p = true; for (let i = 2; i * i <= n; i++) if (n % i === 0) p = false
  if (p) { if (H0.length < 8) H0.push((n ** .5 % 1) * 2 ** 32 | 0); K.push((n ** (1 / 3) % 1) * 2 ** 32 | 0) } }
export function sha256(s: string) {
  const m = new TextEncoder().encode(s), l = m.length, b = new Uint8Array(((l + 72) >> 6) << 6); b.set(m); b[l] = 128
  const v = new DataView(b.buffer); v.setUint32(b.length - 8, Math.floor(l / 2 ** 29)); v.setUint32(b.length - 4, l << 3)
  const h = [...H0], w = new Int32Array(64), r = (x: number, n: number) => x >>> n | x << 32 - n
  for (let o = 0; o < b.length; o += 64) {
    let [a, c, d, e, f, g, i, j] = h
    for (let t = 0; t < 64; t++) {
      if (t < 16) w[t] = v.getInt32(o + t * 4); else { const x = w[t - 15], y = w[t - 2]; w[t] = (r(y, 17) ^ r(y, 19) ^ y >>> 10) + w[t - 7] + (r(x, 7) ^ r(x, 18) ^ x >>> 3) + w[t - 16] | 0 }
      const t1 = j + (r(f, 6) ^ r(f, 11) ^ r(f, 25)) + (f & g ^ ~f & i) + K[t] + w[t] | 0, t2 = (r(a, 2) ^ r(a, 13) ^ r(a, 22)) + (a & c ^ a & d ^ c & d) | 0
      j = i; i = g; g = f; f = e + t1 | 0; e = d; d = c; c = a; a = t1 + t2 | 0
    }
    ;[a, c, d, e, f, g, i, j].forEach((x, n) => { h[n] = h[n] + x | 0 })
  }
  return h.map(x => (x >>> 0).toString(16).padStart(8, '0')).join('')
}
