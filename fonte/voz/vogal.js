// Modelo de vogais cantadas: fonte-filtro (8 polos + 3 zeros), fase e ruído gerados. Sem gravação e sem rede neural.
// Uso: import { renderiza, harmonicos, bandas } from './vogal.js';  voz = JSON de vozes/<id>.json
export const TETO = 9000;            // acima disto não há harmônicos, só ruído
export const BORDAS_RUIDO = [100,250,500,1000,2000,3000,4000,5000,7000,9000,12000,16000,20000];
const LN10 = Math.LN10;

// Vogais com nome X-SAMPA. E e O (é, ó) são o "e" e o "o" que os cantores gravaram (abertos).
// As outras saem de uma delas: fatores em F1, F2 e na largura de F1 e, nas nasais, um par polo + antirressonância
// [Fp, Bp, Fz, Bz] x 2. Os mesmos números servem a todas as vozes.
const ORAL = [500, 100, 500, 100, 2000, 300, 2000, 300];   // polo e antirressonância iguais se cancelam
export const DERIVADAS = {
  'E': {de:'e'},
  'O': {de:'o'},
  'e': {de:'e',F1:0.77,F2:1.07},
  'o': {de:'o',F1:0.78,F2:0.9},
  '6~': {de:'a',F1:0.92,F2:1.0,B1:1.32,NP:[245,119,285,125,1716,858,1866,300]},
  'e~': {de:'e',F1:0.75,F2:1.08,B1:1.08,NP:[262,119,289,124,1394,535,1433,338]},
  'i~': {de:'i',F1:0.83,F2:1.08,B1:1.53,NP:[306,117,271,131,1606,757,2048,1232]},
  'o~': {de:'o',F1:0.74,F2:0.9,B1:1.2,NP:[254,119,287,125,1546,677,1635,318]},
  'u~': {de:'u',F1:0.83,B1:1.53,NP:[306,117,271,131,1606,757,2048,1232]},
};
const resolve = (voz, v) => {
  const d = DERIVADAS[v];
  if (!d) return {v, s: [1, 1, 1], NP: ORAL};
  return {v: d.de, s: [d.F1 || 1, d.F2 || 1, d.B1 || 1], NP: d.NP || ORAL};
};

// junta os números da pessoa (comuns) com os da vogal. vogal: 'a' ou mistura {a:0.3, i:0.7}
// Na variante A a vogal traz só F1-F3 (F, B, m); na variante B traz os 8 polos, zeros, inclinação e fonte próprios.
export function parametros(voz, vogal) {
  const mix = typeof vogal === 'string' ? {[vogal]: 1} : vogal, c = voz.comum || {};
  const F = new Array(8).fill(0), B = new Array(8).fill(0), m = new Array(8).fill(0), r = new Array(12).fill(0);
  const NP = [0,0,0,0,0,0,0,0];
  const Z = [0,0,0], BZ = [0,0,0], t = [0,0], src = [0,0,0,0,0,0];
  let soma = 0;
  for (const [v, w] of Object.entries(mix)) {
    const dv = resolve(voz, v), q = voz.vogais[dv.v]; soma += w;
    const qF = q.F.concat(c.F || []), qB = q.B.concat(c.B || []), qm = q.m.concat(c.m || []);
    for (let i = 0; i < 8; i++) { F[i] += w*Math.log(qF[i]*(i < 2 ? dv.s[i] : 1)); B[i] += w*Math.log(qB[i]*(i === 0 ? dv.s[2] : 1)); m[i] += w*qm[i]; }
    for (let i = 0; i < 8; i++) NP[i] += w*Math.log(dv.NP[i]);
    for (let i = 0; i < 3; i++) { Z[i] += w*Math.log((q.Z || c.Z)[i]); BZ[i] += w*Math.log((q.BZ || c.BZ)[i]); }
    for (let i = 0; i < 2; i++) t[i] += w*(q.inclinacao || c.inclinacao)[i];
    for (let i = 0; i < 6; i++) src[i] += w*(q.fonte || c.fonte)[i];
    for (let j = 0; j < 12; j++) r[j] += w*voz.ruido[dv.v][j];
  }
  const e = x => Math.exp(x/soma), d = x => x/soma;
  return {F: F.map(e), B: B.map(e), m: m.map(d), Z: Z.map(e), BZ: BZ.map(e), t: t.map(d), src: src.map(d), ruido: r.map(d), NP: NP.map(e)};
}

// amplitude (linear, sem ganho) e fase (rad) dos harmônicos k = 1..K na altura f0
export function harmonicos(voz, p, f0, amp, fase, teto = TETO) {
  // fora da extensão gravada, polos e fonte ficam parados no último valor medido
  const x = Math.log2(Math.min(Math.max(f0, voz.f0_min), voz.f0_max) / 220);
  const Fe = p.F.map((F, i) => F * Math.pow(2, x*p.m[i]));
  const K = Math.min(amp.length, Math.floor(teto / f0));
  for (let k = 1; k <= K; k++) {
    const f = k*f0;
    let re = 1, im = 0;              // H(f) complexo: produto das ressonâncias / produto das antirressonâncias
    for (let i = 0; i < 8; i++) {
      const b = p.B[i]/2, F = Fe[i];
      const dr = b*b - (f - F)*(f + F), di = b*((f - F) + (f + F));
      const g = (F*F + b*b) / (dr*dr + di*di), nr = g*dr, ni = -g*di;
      const t = re*nr - im*ni; im = re*ni + im*nr; re = t;
    }
    for (let i = 0; i < 3; i++) {
      const b = p.BZ[i]/2, F = p.Z[i];
      const g = 1/(F*F + b*b), dr = g*(b*b - (f - F)*(f + F)), di = g*b*((f - F) + (f + F));
      const t = re*dr - im*di; im = re*di + im*dr; re = t;
    }
    for (let j = 0; j < 8; j += 4) {                 // acoplamento nasal: dois pares polo + antirressonância
      if (p.NP[j] === p.NP[j+2] && p.NP[j+1] === p.NP[j+3]) continue;
      let b = p.NP[j+1]/2, F = p.NP[j];
      let dr = b*b - (f - F)*(f + F), di = b*((f - F) + (f + F));
      let g = (F*F + b*b) / (dr*dr + di*di), t = re*g*dr + im*g*di; im = im*g*dr - re*g*di; re = t;
      b = p.NP[j+3]/2; F = p.NP[j+2]; g = 1/(F*F + b*b); dr = g*(b*b - (f - F)*(f + F)); di = g*b*((f - F) + (f + F));
      t = re*dr - im*di; im = re*di + im*dr; re = t;
    }
    let dB = 10*Math.log10(re*re + im*im) + p.t[0]*Math.log2(f/500) + p.t[1]*f/1000;
    if (k <= 3) dB += p.src[2*k-2] + p.src[2*k-1]*x;
    amp[k-1] = Math.exp(dB*LN10/20);
    fase[k-1] = Math.atan2(im, re) + voz.fase_fonte[Math.min(k, voz.fase_fonte.length) - 1];
  }
  return K;
}

// envoltória nas mesmas faixas de potência da síntese de consoantes (bordas em Hz), em dB relativos ao total
export function bandas(voz, vogal, f0, bordas) {
  const p = parametros(voz, vogal), amp = new Float64Array(256), fase = new Float64Array(256);
  const K = harmonicos(voz, p, f0, amp, fase);
  const P = new Float64Array(bordas.length - 1);
  let ph = 0;
  for (let k = 0; k < K; k++) {
    const f = (k+1)*f0, e = amp[k]*amp[k]/2; ph += e;
    for (let j = 0; j < P.length; j++) if (f >= bordas[j] && f < bordas[j+1]) P[j] += e;
  }
  const x = Math.log2(Math.min(Math.max(f0, voz.f0_min), voz.f0_max) / 220);
  for (let r = 0; r < 12; r++) {
    const a = BORDAS_RUIDO[r], b = BORDAS_RUIDO[r+1], e = ph*Math.pow(10, (p.ruido[r] + voz.ruido_por_oitava[r]*x)/10);
    for (let j = 0; j < P.length; j++) {
      const o = Math.min(b, bordas[j+1]) - Math.max(a, bordas[j]);
      if (o > 0) P[j] += e*o/(b - a);
    }
  }
  const tot = P.reduce((s, v) => s + v, 0);
  return Array.from(P, v => 10*Math.log10(v/tot + 1e-12));
}

function fft(re, im) {               // radix-2, no lugar
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit;
    if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const a = 2*Math.PI/len, wr = Math.cos(a), wi = Math.sin(a), h = len >> 1;
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = i; k < i + h; k++) {
        const ur = re[k], ui = im[k], vr = re[k+h]*cr - im[k+h]*ci, vi = re[k+h]*ci + im[k+h]*cr;
        re[k] = ur + vr; im[k] = ui + vi; re[k+h] = ur - vr; im[k+h] = ui - vi;
        const t = cr*wr - ci*wi; ci = cr*wi + ci*wr; cr = t;
      }
    }
  }
}

// quadros: f0[] em Hz e potencia[] (potência média dos harmônicos, amplitude^2/2), um valor a cada `salto` amostras.
// vogais: uma vogal/mistura fixa, ou função (quadro) => vogal/mistura, para passar de uma a outra.
export function renderiza(voz, vogais, f0, potencia, {sr = 48000, salto = 240, semente = 1, comRuido = true} = {}) {
  const nq = f0.length, N = nq*salto, y = new Float32Array(N), KMAX = 256;
  const porQuadro = typeof vogais === 'function';
  const a0 = new Float64Array(KMAX), h0 = new Float64Array(KMAX), a1 = new Float64Array(KMAX), h1 = new Float64Array(KMAX);
  const fase1 = new Float64Array(nq), ruidoDb = [], ph = new Float64Array(nq);
  let p = porQuadro ? null : parametros(voz, vogais);
  let Phi = 0, K0 = 0;
  const prepara = (q, a, h) => {
    if (porQuadro) p = parametros(voz, vogais(q));
    const K = harmonicos(voz, p, f0[q], a, h);
    let s = 0; for (let k = 0; k < K; k++) s += a[k]*a[k]/2;
    const g = Math.sqrt(potencia[q] / (s + 1e-30));
    for (let k = 0; k < K; k++) a[k] *= g;
    a.fill(0, K); ph[q] = potencia[q];
    const x = Math.log2(Math.min(Math.max(f0[q], voz.f0_min), voz.f0_max) / 220);
    ruidoDb[q] = p.ruido.map((v, j) => v + voz.ruido_por_oitava[j]*x);
    return K;
  };
  K0 = prepara(0, a0, h0);
  for (let q = 0; q < nq; q++) {
    const prox = Math.min(q + 1, nq - 1);
    const K1 = prepara(prox, a1, h1);
    const dPhi = 2*Math.PI*(f0[q] + f0[prox])/2*salto/sr;
    fase1[q] = Phi + h0[0];
    const K = Math.max(K0, K1);
    for (let k = 0; k < K; k++) {
      if ((k+1)*Math.max(f0[q], f0[prox]) > 0.49*sr) break;
      const ha = k < K0 ? h0[k] : h1[k], hb = k < K1 ? h1[k] : h0[k];
      let dh = hb - ha; dh -= 2*Math.PI*Math.round(dh/(2*Math.PI));
      const th = (k+1)*Phi + ha, w = ((k+1)*dPhi + dh)/salto;
      let zr = Math.cos(th), zi = Math.sin(th); const cr = Math.cos(w), ci = Math.sin(w);
      let A = a0[k]; const dA = (a1[k] - a0[k])/salto, off = q*salto;
      for (let n = 0; n < salto; n++) {
        y[off+n] += A*zr; A += dA;
        const t = zr*cr - zi*ci; zi = zr*ci + zi*cr; zr = t;
      }
    }
    Phi = (Phi + dPhi) % (2*Math.PI);
    a0.set(a1); h0.set(h1); K0 = K1;
  }
  if (comRuido) somaRuido(voz, y, f0, fase1, ph, ruidoDb, sr, salto, semente);
  return y;
}

// ruído: fase sorteada, potência por faixa; pulsa uma vez por ciclo das pregas vocais
function somaRuido(voz, y, f0, fase1, ph, ruidoDb, sr, salto, semente) {
  const NF = 512, H = NF/2, N = y.length, nq = f0.length;
  const ru = new Float32Array(N), re = new Float64Array(NF), im = new Float64Array(NF), jan = new Float64Array(NF);
  for (let n = 0; n < NF; n++) jan[n] = Math.sin(Math.PI*n/NF);
  const faixa = new Int8Array(H), nb = new Array(12).fill(0);
  for (let i = 1; i < H; i++) {
    const f = i*sr/NF; let r = -1;
    for (let j = 0; j < 12; j++) if (f >= BORDAS_RUIDO[j] && f < BORDAS_RUIDO[j+1]) r = j;
    faixa[i] = r; if (r >= 0) nb[r]++;
  }
  let s = semente >>> 0 || 1;
  const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  for (let ini = -H; ini < N; ini += H) {
    const q = Math.min(nq - 1, Math.max(0, Math.round((ini + H)/salto)));
    re.fill(0); im.fill(0);
    for (let i = 1; i < H; i++) {
      const r = faixa[i]; if (r < 0) continue;
      const A = Math.sqrt(2*ph[q]*Math.pow(10, ruidoDb[q][r]/10)/nb[r]), t = 2*Math.PI*rnd();
      re[i] = re[NF-i] = A/2*Math.cos(t); im[i] = A/2*Math.sin(t); im[NF-i] = -im[i];
    }
    fft(re, im);                      // espectro hermitiano: a transformada sai real
    for (let n = 0; n < NF; n++) { const j = ini + n; if (j >= 0 && j < N) ru[j] += re[n]*jan[n]; }
  }
  const prof = voz.modulacao.profundidade, fm = voz.modulacao.fase;
  for (let q = 0; q < nq; q++) {
    const w = 2*Math.PI*f0[q]/sr;
    for (let n = 0; n < salto; n++) {
      const j = q*salto + n;
      y[j] += ru[j]*Math.sqrt(1 + prof*Math.cos(fase1[q] + w*n + fm));
    }
  }
}

// nota pronta, com o movimento medido: entrada da altura, ataque, vibrato, deriva e final
export function nota(voz, vogal, hz, dur, mov, {sr = 48000, rms = 0.1, semente = 1} = {}) {
  const salto = Math.round(sr*0.005), nq = Math.ceil(dur*sr/salto), f0 = new Float64Array(nq), pot = new Float64Array(nq);
  let s = semente >>> 0 || 1, deriva = 0, flut = 0;
  const gauss = () => { let g = 0; for (let i = 0; i < 12; i++) { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; g += s/4294967296; } return g - 6; };
  const dt = salto/sr, ad = Math.exp(-dt/0.25), af = Math.exp(-dt/0.02);
  let fi = 0;
  const a = new Float64Array(256), h = new Float64Array(256);
  const soma = (p, f) => { const K = harmonicos(voz, p, f, a, h); let t = 0; for (let k = 0; k < K; k++) t += a[k]*a[k]; return t + 1e-30; };
  for (let q = 0; q < nq; q++) {
    const t = q*dt;
    deriva = ad*deriva + Math.sqrt(1 - ad*ad)*gauss(); flut = af*flut + Math.sqrt(1 - af*af)*gauss();
    const rampaVib = Math.min(1, Math.max(0, (t - mov.vibrato_inicio_s)/mov.vibrato_subida_s));
    fi += 2*Math.PI*mov.vibrato_hz*(1 + 0.05*deriva)*dt;
    const cents = mov.entrada_cents*Math.exp(-t/mov.entrada_tau_s) + rampaVib*mov.vibrato_cents*Math.sin(fi)
                + mov.deriva_cents*deriva + mov.flutuacao_cents*flut;
    f0[q] = hz*Math.pow(2, cents/1200);
    const env = Math.min(1, t/mov.ataque_s, Math.max(0, dur - t)/mov.final_s);
    const e = Math.sin(env*Math.PI/2);
    // a intensidade oscila com o vibrato porque os harmônicos sobem e descem nas ressonâncias
    const pv = parametros(voz, typeof vogal === 'function' ? vogal(q) : vogal);
    pot[q] = rms*rms*e*e*soma(pv, f0[q])/soma(pv, hz);
  }
  return renderiza(voz, vogal, f0, pot, {sr, salto, semente});
}
