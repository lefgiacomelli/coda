// Gerado por fonte/gerar.py a partir de fonte/voz/. Parâmetros ajustados sobre VocalSet, CRPIH UVigo GL Voices e emoUERJ (CC BY 4.0).
// Modelo de vogais cantadas: fonte-filtro (8 polos + 3 zeros), fase e ruído gerados. Sem gravação e sem rede neural.
// Uso: import { renderiza, harmonicos, bandas } from './vogal.js';  voz = JSON de vozes/<id>.json
const TETO = 9000;            // acima disto não há harmônicos, só ruído
const BORDAS_RUIDO = [100,250,500,1000,2000,3000,4000,5000,7000,9000,12000,16000,20000];
const LN10 = Math.LN10;

// Vogais com nome X-SAMPA. E e O (é, ó) são o "e" e o "o" que os cantores gravaram (abertos).
// As outras saem de uma delas: fatores em F1, F2 e na largura de F1 e, nas nasais, um par polo + antirressonância
// [Fp, Bp, Fz, Bz] x 2. Os mesmos números servem a todas as vozes.
const ORAL = [500, 100, 500, 100, 2000, 300, 2000, 300];   // polo e antirressonância iguais se cancelam
const DERIVADAS = {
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
function parametros(voz, vogal) {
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
function harmonicos(voz, p, f0, amp, fase, teto = TETO) {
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
function bandas(voz, vogal, f0, bordas) {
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
function renderiza(voz, vogais, f0, potencia, {sr = 48000, salto = 240, semente = 1, comRuido = true} = {}) {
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
function nota(voz, vogal, hz, dur, mov, {sr = 48000, rms = 0.1, semente = 1} = {}) {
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

// Sintetizador único: vogais (modelo fonte-filtro de vogal.js) + consoantes (diferença em 24 faixas sobre a vogal)

const SR = 48000, HOP = 128, NF = 512, NB = 24;
const mel = f => 2595*Math.log10(1+f/700), imel = m => 700*(10**(m/2595)-1);
const ED = Array.from({length: 21}, (_, i) => imel(mel(80)+(mel(11000)-mel(80))*i/20)).concat([13000,15500,18000,20000]);
const CEN = ED.slice(0, NB).map((a, i) => Math.sqrt(a*ED[i+1])), BW = ED.slice(0, NB).map((a, i) => ED[i+1]-a);
const NQ = NF/2, DF = SR/NF, LN10_10 = Math.LN10/10;

// ---------- controles (todos com valor neutro; a interpretação é de quem usa) ----------
const CONTROLES = {
  vibrato_hz: 5.2, vibrato_cents: 30, vibrato_inicio: 0.15, deriva_cents: 5,
  ataque: 0.08, final: 0.08, entrada_cents: -40, ligadura: 0.06,      // s: deslize de uma nota à outra
  articulacao: 0,          // s de silêncio entre sílabas (0 = legato)
  antecipacao: 1,          // 1 = a consoante termina no tempo; 0 = começa no tempo
  duracao_consoante: 1, forca_consoante: 0,                          // escala; dB
  transicao_vogal: 0.09, brilho: 0,                                  // s; dB por oitava acima de 500 Hz
};

// ---------- consoantes ----------
const COS = {};
const cosseno = K => COS[K] || (COS[K] = Array.from({length: NB}, (_, b) => Array.from({length: K}, (_, k) => Math.cos(Math.PI*(b+.5)/NB*k))));
const SOA = ['m','n','ɲ','ŋ','l','ʎ','j','w','ɾ','r'];
function prepara(cons, nome, qual = 'real') {
  const c = cons[nome], n = c[qual] || c.real, M = cosseno(n.c[0].length);
  const D = n.c.map(co => Float32Array.from(M, linha => linha.reduce((s, v, k) => s + v*co[k], 0)));
  const v = SOA.includes(nome) ? n.v.map(() => 1) : n.v;
  const dur = n.t[n.t.length-1] - 80;                                // ms até a entrada da vogal
  let corte = dur - 8; for (let i = 0; i < n.t.length; i++) if (n.w[i] > .3) { corte = Math.min(corte, n.t[Math.max(0, i-1)]); break; }
  const o = {corte, nome, t: n.t, D, v, w: n.w, dur, surto: c.surto, soa: SOA.includes(nome), tb: n.tb, clique: n.cl, trina: null};
  if (nome === 'r') o.trina = {n: 3, T: 24, db: 14};
  if (nome === 'ɾ') o.trina = {n: 1, T: 0, db: 9};
  return o;
}
function noInstante(c, ms, out) {                                    // preenche out.D; devolve [voz, peso da vogal, queda]
  const t = c.t, n = t.length; let i = 0; while (i < n-2 && ms > t[i+1]) i++;
  let u = (ms-t[i])/((t[i+1]-t[i]) || 1); u = u < 0 ? 0 : u > 1 ? 1 : u;
  const fim = t[n-1], depois = Math.min(1, Math.max(0, (ms-fim)/30));
  for (let b = 0; b < NB; b++) out[b] = (c.D[i][b]*(1-u) + c.D[i+1][b]*u)*(1-depois);
  const w = (c.w[i]*(1-u) + c.w[i+1]*u)*(1-depois) + depois;
  let v = (c.v[i]*(1-u) + c.v[i+1]*u - .35)/.45; v = v < 0 ? 0 : v > 1 ? 1 : v;
  let queda = 0;
  if (c.trina) for (let k = 0; k < c.trina.n; k++) { const x = (ms - c.dur/2 - (k-(c.trina.n-1)/2)*c.trina.T)/12; if (x > -.5 && x < .5) queda = c.trina.db*Math.cos(Math.PI*x); }
  return [v*(1-depois) + depois, w, queda];
}

// ---------- envoltória de referência da vogal nas 24 faixas (lisa: não depende da nota) ----------
function referencia(voz, vogal) {
  const p = parametros(voz, vogal), f0 = 110, amp = new Float64Array(256), fase = new Float64Array(256);
  const K = harmonicos(voz, p, f0, amp, fase);
  let tot = 0; const db = []; for (let k = 0; k < K; k++) { const e = amp[k]*amp[k]/2; tot += e; db.push(10*Math.log10(e+1e-30)); }
  const x = Math.log2(Math.min(Math.max(f0, voz.f0_min), voz.f0_max)/220);
  const P = new Float64Array(NB);
  for (let b = 0; b < NB; b++) {
    const m = 8; for (let s = 0; s < m; s++) {                        // densidade espectral integrada na faixa
      const f = ED[b] + BW[b]*(s+.5)/m;
      if (f < TETO) { const h = Math.min(K-1, Math.max(0, f/f0-1)), i = Math.floor(h), j = Math.min(K-1, i+1);
        P[b] += 10**((db[i] + (db[j]-db[i])*(h-i))/10)/f0*BW[b]/m; }
      for (let r = 0; r < 12; r++) if (f >= BORDAS_RUIDO[r] && f < BORDAS_RUIDO[r+1])
        P[b] += tot*10**((p.ruido[r] + voz.ruido_por_oitava[r]*x)/10)/(BORDAS_RUIDO[r+1]-BORDAS_RUIDO[r])*BW[b]/m;
    }
  }
  const s = P.reduce((a, v) => a+v, 0);
  return Float32Array.from(P, v => Math.max(-45, 10*Math.log10(v/s+1e-12)));
}

// ---------- utilidades ----------
function fftU(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit;
    if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let len = 2; len <= n; len <<= 1) { const a = 2*Math.PI/len, wr = Math.cos(a), wi = Math.sin(a), h = len >> 1;
    for (let i = 0; i < n; i += len) { let cr = 1, ci = 0;
      for (let k = i; k < i+h; k++) { const vr = re[k+h]*cr - im[k+h]*ci, vi = re[k+h]*ci + im[k+h]*cr;
        re[k+h] = re[k]-vr; im[k+h] = im[k]-vi; re[k] += vr; im[k] += vi; const t = cr*wr - ci*wi; ci = cr*wi + ci*wr; cr = t; } } }
}
// frequência -> faixas vizinhas, calculado uma vez
const faixaDe = f => { if (f <= CEN[0]) return [0, 0]; if (f >= CEN[NB-1]) return [NB-2, 1]; let i = 0; while (CEN[i+1] < f) i++; return [i, (f-CEN[i])/(CEN[i+1]-CEN[i])]; };
const QI = new Int8Array(NQ), QU = new Float32Array(NQ), QBW = new Float32Array(NQ), QR = new Int8Array(NQ), NR = new Array(12).fill(0);
for (let q = 1; q < NQ; q++) { const f = q*DF, [i, u] = faixaDe(f); QI[q] = i; QU[q] = u; let b = 0; while (b < NB-1 && ED[b+1] < f) b++; QBW[q] = DF/BW[b];
  QR[q] = -1; for (let r = 0; r < 12; r++) if (f >= BORDAS_RUIDO[r] && f < BORDAS_RUIDO[r+1]) QR[q] = r; if (QR[q] >= 0) NR[QR[q]]++; }

// ---------- linha melódica ----------
// silabas: [{cons:['s','t'], vogal:'e' | null, midi, dur (s), dinamica (0..1)}]; midi null = pausa
function cantar(voz, cons, silabas, ctl = {}, opc = {}) {
  const c = {...CONTROLES, ...ctl}, qual = opc.qual || 'real', rms = opc.rms ?? 0.1;
  const cache = {}, pc = n => cache[n] || (cache[n] = prepara(cons, n, qual));
  // 1) linha do tempo
  const notas = [], trechos = []; let T = 0.25;                       // folga para a consoante inicial
  let ultimaVogal = 'a';
  const totalDe = s => (s && s.cons || []).map(pc).reduce((a, k) => a + k.dur*c.duracao_consoante/1000, 0);
  for (let ns = 0; ns < silabas.length; ns++) {
    const s = silabas[ns], prox = silabas[ns+1];
    const lista = (s.cons || []).map(pc), durs = lista.map(k => k.dur*c.duracao_consoante/1000);
    const total = durs.reduce((a, v) => a+v, 0);
    if (s.midi == null) { T += s.dur; continue; }
    // consoante final: termina onde começa o que vem depois
    const fimCoda = s.coda ? T + s.dur - (prox && prox.midi != null ? totalDe(prox)*c.antecipacao : 0) : 0;
    let ini = s.coda ? fimCoda - total : T - total*c.antecipacao;
    const vogal = s.vogal || ultimaVogal;
    lista.forEach((k, j) => { trechos.push({k, ini, d: durs[j], ultimo: j === lista.length-1 && s.vogal != null, vogal, coda: !!s.coda, segura: !!s.coda && j === lista.length-1 && (!prox || prox.midi == null)}); ini += durs[j]; });
    const entra = s.coda ? fimCoda - total : T - total*c.antecipacao;   // a nota nova começa com a consoante
    const fimFrase = !prox || prox.midi == null;
    notas.push({t: entra, vogalEm: entra + total, fim: s.coda ? fimCoda : T + s.dur - c.articulacao, coda: !!s.coda, midi: s.midi, vogal, din: s.dinamica ?? 1, temVogal: s.vogal != null, cons: total});
    ultimaVogal = vogal; T += s.dur;
  }
  const fimTotal = T + 0.25, nq = Math.ceil(fimTotal*SR/HOP), N = nq*HOP, y = new Float32Array(N), ru = new Float32Array(N);
  // 2) quadro a quadro
  const KM = 256, a0 = new Float64Array(KM), h0 = new Float64Array(KM), a1 = new Float64Array(KM), h1 = new Float64Array(KM);
  const ampB = new Float64Array(KM), faseB = new Float64Array(KM), amp2 = new Float64Array(KM), fase2 = new Float64Array(KM);
  const re = new Float64Array(NF), im = new Float64Array(NF), jan = Float64Array.from({length: NF}, (_, n) => Math.sin(Math.PI*n/NF)/Math.SQRT2);
  const G = new Float32Array(NB), D = new Float32Array(NB), yb = new Float32Array(NB), pn = new Float64Array(NQ), zeros = new Float32Array(NB);
  const refs = {}, pars = {};
  const nome = m => typeof m === 'string' ? m : Object.entries(m).map(([k, v]) => k + v.toFixed(2)).join('');
  const par = m => pars[nome(m)] || (pars[nome(m)] = parametros(voz, m));
  const ref = m => refs[nome(m)] || (refs[nome(m)] = referencia(voz, m));
  let s = (opc.semente ?? 7) >>> 0 || 1;
  const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s/4294967296; };
  const gauss = () => { let g = 0; for (let i = 0; i < 12; i++) g += rnd(); return g-6; };
  const dt = HOP/SR, ad = Math.exp(-dt/0.25); let deriva = 0, fiv = 0, Phi = 0, K0 = 0, iN = 0, iT = 0, f0ant = 0;
  const mod = voz.modulacao;
  let normaNota = -1, norma = 1;
  function altura(t) {                                               // f0 (Hz) no instante t
    while (iN < notas.length-1 && t >= notas[iN+1].t - c.ligadura/2) iN++;
    const n = notas[iN], ant = notas[iN-1]; let m = n.midi;
    const inicioFrase = !ant || n.t - ant.fim > 0.05;
    if (!inicioFrase) { const u = Math.min(1, Math.max(0, (t - (n.t - c.ligadura/2))/c.ligadura)); m = ant.midi + (n.midi - ant.midi)*u*u*(3-2*u); }
    let cents = inicioFrase ? c.entrada_cents*Math.exp(-Math.max(0, t - n.vogalEm)/0.05) : 0;
    const desde = t - n.vogalEm, rampa = Math.min(1, Math.max(0, (desde - c.vibrato_inicio)/0.3));
    fiv += 2*Math.PI*c.vibrato_hz*(1 + 0.05*deriva)*dt;
    cents += rampa*c.vibrato_cents*Math.sin(fiv) + c.deriva_cents*deriva;
    return 440*2**((m - 69 + cents/100)/12);
  }
  function nivel(t) {                                                // envelope de intensidade
    const n = notas[iN]; let din = n.din; const ant = notas[iN-1], prox = notas[iN+1];
    let ini = n.t, fim = n.fim, i = iN; while (i > 0 && notas[i].t - notas[i-1].fim <= 0.05) i--; ini = notas[i].t;
    i = iN; while (i < notas.length-1 && notas[i+1].t - notas[i].fim <= 0.05) i++; fim = notas[i].fim;
    if (t < ini || t > fim) return 0;
    if (ant) din = ant.din + (n.din - ant.din)*Math.min(1, Math.max(0, (t - n.t)/0.08));
    const a = notas[i].coda ? 0.025 : c.final;
    const env = Math.min(1, (t - ini)/Math.max(0.005, n.cons > 0 && ini === n.t ? 0.02 : c.ataque), (fim - t)/a);
    return rms*din*Math.sin(Math.max(0, env)*Math.PI/2);
  }
  // mistura de vogais no instante t (transição entre sílabas sem consoante)
  function vogalEm(t) {
    const n = notas[iN], ant = notas[iN-1], prox = notas[iN+1], d = c.transicao_vogal;
    const mix = (a, b, u) => { u = Math.round(u*16)/16; return u <= 0 ? a : u >= 1 ? b : {[a]: 1-u, [b]: u}; };
    if (ant && n.cons === 0 && ant.vogal !== n.vogal && t < n.t + d/2) return mix(ant.vogal, n.vogal, (t - n.t + d/2)/d);
    if (prox && prox.cons === 0 && prox.vogal !== n.vogal && t > prox.t - d/2) return mix(n.vogal, prox.vogal, (t - prox.t + d/2)/d);
    return n.vogal;
  }
  // espectro de um quadro: amplitudes e fases dos harmônicos, e potência de ruído por faixa de frequência
  function quadro(t, amp, fase, ruido) {
    const f0 = altura(t), A = nivel(t), vm = vogalEm(t);
    deriva = ad*deriva + Math.sqrt(1-ad*ad)*gauss();
    const p = par(vm);
    const K = harmonicos(voz, p, f0, amp, fase);
    const chave = iN + nome(vm);                                   // refaz também quando a vogal muda dentro da nota
    if (normaNota !== chave) { normaNota = chave; const Kn = harmonicos(voz, p, 440*2**((notas[iN].midi-69)/12), amp2, fase2); let z = 0; for (let k = 0; k < Kn; k++) z += amp2[k]*amp2[k]/2; norma = z; }
    const Pv = A*A, g = Math.sqrt(Pv/(norma+1e-30));
    for (let k = 0; k < K; k++) { amp[k] *= g; if (c.brilho) { const o = Math.log2((k+1)*f0/500); if (o > 0) amp[k] *= 10**(c.brilho*o/20); } }
    amp.fill(0, K);
    const x = Math.log2(Math.min(Math.max(f0, voz.f0_min), voz.f0_max)/220);
    // consoante ativa?
    while (iT < trechos.length) { const a = trechos[iT], b = trechos[iT+1]; const fim = a.ini + a.d + (a.ultimo ? 0.11 : a.segura ? 0.2 : 0.025);
      if (t > fim || (b && !a.ultimo && t >= b.ini)) iT++; else break; }
    const prim = iT < trechos.length ? trechos[iT] : null, ant0 = trechos[iT-1];
    const tr = prim && t >= prim.ini - (ant0 && !ant0.ultimo && Math.abs(ant0.ini + ant0.d - prim.ini) < 0.002 ? 0 : 0.02) ? prim : null;
    let vz = 1, w = 1, mistura = 1, V = null;
    if (tr) {
      const ms = (t - tr.ini)*1000/c.duracao_consoante;
      const [v_, w_, queda] = noInstante(tr.k, tr.ultimo ? ms : Math.min(ms, tr.k.corte), D);
      vz = v_; w = w_; V = ref(tr.vogal);
      const vig = tr.ultimo ? 1 - Math.max(0, Math.min(1, (ms - tr.k.dur - 40)/60)) : 1;
      for (let b = 0; b < NB; b++) {
        const y0 = (D[b] + w*V[b])*vig + V[b]*(1-vig) + c.forca_consoante*(1-w) - queda;
        let g = (y0 < -44 && w < .5 ? -90 : y0) - V[b];
        g = Math.max(g, -90*(1-w) - 14*w);                       // depois da entrada da vogal a diferença é limitada
        if (V[b] < -34) g = g*(1-w);                             // faixa em que a vogal é quase nula: medida sem sentido
        G[b] = g; yb[b] = V[b] + g;
      }
      const ant = trechos[iT-1], emGrupo = ant && !ant.ultimo && Math.abs(ant.ini + ant.d - tr.ini) < 0.002;   // dentro de um grupo não há vogal entre elas
      mistura = emGrupo ? 1 : Math.min(1, Math.max(0, (t - (tr.ini - 0.02))/0.025));
      if (!tr.ultimo && !tr.segura && t > tr.ini + tr.d) mistura *= Math.max(0, 1 - (t - tr.ini - tr.d)/0.025);
    }
    ruido.fill(0);
    let somaH = 0; for (let k = 0; k < K; k++) somaH += amp[k]*amp[k]/2;
    for (let q = 1; q < NQ; q++) {                                    // ruído da vogal
      const r = QR[q]; if (r >= 0) ruido[q] = somaH*10**((p.ruido[r] + voz.ruido_por_oitava[r]*x)/10)/NR[r];
    }
    if (tr) {
      for (let k = 0; k < K; k++) {                                   // harmônicos seguem a consoante
        const [i, u] = faixaDe((k+1)*f0), g2 = Math.min(4, Math.exp((G[i]*(1-u) + G[i+1]*u)*LN10_10))*vz;
        const alvo = Math.sqrt(g2); amp[k] *= 1 - mistura + mistura*alvo;
      }
      if (tr.k.soa) {                                                // nasal, lateral ou semivogal não passa da vogal
        let h = 0; for (let k = 0; k < K; k++) h += amp[k]*amp[k]/2;
        if (h > somaH && h > 0) { const r = Math.sqrt(somaH/h); for (let k = 0; k < K; k++) amp[k] *= r; }
      }
      for (let q = 1; q < NQ; q++) {
        const i = QI[q], u = QU[q], f = q*DF; if (f < 100 || f > 20000) continue;
        const gdb = G[i]*(1-u) + G[i+1]*u, yy = yb[i]*(1-u) + yb[i+1]*u, g2 = Math.min(4, Math.exp(gdb*LN10_10));
        const vogalR = ruido[q]*g2;
        // o que os harmônicos não entregam, a consoante entrega como ruído
        const razao = Math.exp(gdb*LN10_10), entregue = f < TETO ? vz*Math.min(1, 4/razao) : 0;
        const consR = yy > -60 ? Pv*Math.exp(yy*LN10_10)*QBW[q]*(1 - entregue)*(1 - w) : 0;
        ruido[q] = ruido[q]*(1-mistura) + mistura*(vogalR + consR);
      }
    }
    return {K, f0, Pv, vz, tr};
  }
  let est = quadro(0, a0, h0, pn); K0 = est.K; f0ant = est.f0;
  const ruidoQuadro = (q, fase1, prof) => {                          // um pedaço de ruído com fase sorteada
    for (let i = 1; i < NQ; i++) {
      const P = pn[i]; if (P <= 0) { re[i] = re[NF-i] = im[i] = im[NF-i] = 0; continue; }
      const A = Math.sqrt(2*P)/2, th = 6.283185307179586*rnd(); re[i] = re[NF-i] = A*Math.cos(th); im[i] = A*Math.sin(th); im[NF-i] = -im[i];
    }
    re[0] = im[0] = re[NQ] = im[NQ] = 0; fftU(re, im);
    const ini = q*HOP - NF/2, w = 2*Math.PI*f0ant/SR;
    for (let n = 0; n < NF; n++) { const j = ini+n; if (j >= 0 && j < N) ru[j] += re[n]*jan[n]*(prof ? Math.sqrt(1 + prof*Math.cos(fase1 + w*(n-NF/2) + mod.fase)) : 1); }
  };
  ruidoQuadro(0, 0, 0);
  for (let q = 0; q < nq; q++) {
    const prox = quadro((q+1)*dt, a1, h1, pn);
    const f0 = est.f0, f1 = prox.f0, dPhi = 2*Math.PI*(f0+f1)/2*HOP/SR, K = Math.max(K0, prox.K), off = q*HOP;
    for (let k = 0; k < K; k++) {
      if (a0[k] < 1e-7 && a1[k] < 1e-7) continue;
      const ha = k < K0 ? h0[k] : h1[k], hb = k < prox.K ? h1[k] : h0[k];
      let dh = hb - ha; dh -= 2*Math.PI*Math.round(dh/(2*Math.PI));
      const th = (k+1)*Phi + ha, w = ((k+1)*dPhi + dh)/HOP;
      let zr = Math.cos(th), zi = Math.sin(th); const cr = Math.cos(w), ci = Math.sin(w);
      let A = a0[k]; const dA = (a1[k]-a0[k])/HOP;
      for (let n = 0; n < HOP; n++) { y[off+n] += A*zr; A += dA; const t = zr*cr - zi*ci; zi = zr*ci + zi*cr; zr = t; }
    }
    Phi = (Phi + dPhi) % (2*Math.PI); a0.set(a1); h0.set(h1); K0 = prox.K; est = prox; f0ant = f1;
    if (q+1 < nq) ruidoQuadro(q+1, Phi + h1[0], mod.profundidade*prox.vz);
  }
  for (let i = 0; i < N; i++) y[i] += ru[i];
  // 3) estalo da soltura das plosivas
  for (const tr of trechos) {
    const k = tr.k; if (!k.surto) continue;
    const t = tr.ini + k.tb*c.duracao_consoante/1000, V = ref(tr.vogal);
    while (iN > 0 && notas[iN].t > t) iN--; while (iN < notas.length-1 && t >= notas[iN+1].t - c.ligadura/2) iN++;
    const A = rms*notas[iN].din, Pv = A*A;
    noInstante(k, k.tb + 2, D);
    const L = 512, r = new Float64Array(L), x = new Float64Array(L);
    for (let q = 0; q <= L/2; q++) { const f = Math.min(20000, Math.max(100, q*SR/L)), [i, u] = faixaDe(f); let b = 0; while (b < NB-1 && ED[b+1] < f) b++;
      const db = Math.max(-60, D[i]*(1-u) + D[i+1]*u); r[q] = .5*Math.log(10**(db/10)/BW[b] + 1e-12); if (q > 0 && q < L/2) r[L-q] = r[q]; }
    fftU(r, x); for (let i = 0; i < L; i++) { const m = i === 0 || i === L/2 ? 1 : i < L/2 ? 2 : 0; r[i] = r[i]/L*m; x[i] = 0; } fftU(r, x);
    for (let q = 0; q < L; q++) { const e = Math.exp(r[q]), f = x[q]; r[q] = e*Math.cos(f); x[q] = -e*Math.sin(f); }
    fftU(r, x); for (let i = 0; i < 192; i++) r[i] /= L;
    const ex = new Float64Array(192), h = new Float64Array(192); for (let i = 0; i < 192; i++) ex[i] = (2*rnd()-1)*Math.exp(-i/48)*(i ? 1 : 2);
    let en = 0; for (let i = 0; i < 192; i++) { for (let j = 0; j <= i; j++) h[i] += ex[j]*r[i-j]; if (i > 144) h[i] *= (192-i)/48; en += h[i]*h[i]; }
    const g = Math.sqrt(Pv*10**((k.clique + c.forca_consoante - (tr.coda ? 6 : 0))/10)*144/(en+1e-20)), ini = Math.round(t*SR);
    for (let i = 0; i < 192; i++) { const j = ini+i; if (j >= 0 && j < N) y[j] += g*h[i]; }
  }
  return y;
}

// ---------- texto -> sílabas ----------
const TOK = [['tch','tʃ'],['dj','dʒ'],['ts','ts'],['nh','ɲ'],['lh','ʎ'],['ch','ʃ'],['rr','r'],['ng','ŋ'],['th','θ'],
  ['p','p'],['b','b'],['t','t'],['d','d'],['k','k'],['g','g'],['f','f'],['v','v'],['s','s'],['z','z'],['j','ʒ'],['x','ʃ'],['h',null],
  ['m','m'],['n','n'],['l','l'],['r','ɾ'],['R','ʁ'],['y','j'],['w','w']];
const NOTA = {C:0, D:2, E:4, F:5, G:7, A:9, B:11};
function alturaDe(s) { const m = /^([A-G])([#b]?)(-?\d)$/.exec(s); if (!m) return null; return 12*(+m[3]+1) + NOTA[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); }
// vogais em X-SAMPA: E O = é ó; e o = ê ô; com ~ são nasais
const VOGAL = ['6~','e~','i~','o~','u~','E','O','a','e','i','o','u'];
function silaba(txt) {                                          // "lo", "kus", "nha": consoantes, vogal, consoantes finais
  const cons = [], coda = []; let vogal = null, i = 0;
  while (i < txt.length) {
    if (txt.startsWith('j~', i) || txt.startsWith('w~', i)) { (vogal ? coda : cons).push(txt[i]); i += 2; continue; }
    const v = VOGAL.find(x => txt.startsWith(x, i));
    if (v) {                                                           // ditongos: i/u viram semivogal
      const depois = VOGAL.some(x => txt.startsWith(x, i + v.length));
      if (!vogal && (v === 'i' || v === 'u') && depois) cons.push(v === 'i' ? 'j' : 'w');
      else if (!vogal) vogal = v;
      else coda.push(v === 'i' || v === 'e' ? 'j' : 'w');
      i += v.length; continue; }
    const t = TOK.find(([a]) => txt.startsWith(a, i));
    if (!t) { i++; continue; }
    if (t[1]) (vogal ? coda : cons).push(t[1]); i += t[0].length;
  }
  return {cons, vogal, coda};
}
// linhas "sílaba nota duração" ou "- duração" (pausa)
function partitura(texto, transpor = 0) {
  const out = [];
  for (const linha of texto.split('\n')) {
    const p = linha.trim().split(/\s+/); if (!p[0]) continue;
    if (p[0] === '-') { out.push({midi: null, dur: parseFloat(p[1]) || .5, cons: []}); continue; }
    const m = alturaDe(p[1] || ''), dur = parseFloat(p[2]) || .6; if (m == null) continue;
    const s = silaba(p[0]);
    if (!s.vogal && !s.cons.length) continue;
    if (s.coda.length && s.vogal) {                                  // consoante final: no fim da própria nota
      const d = Math.min(dur*.4, .09*s.coda.length);
      out.push({cons: s.cons, vogal: s.vogal, midi: m + transpor, dur: dur - d});
      out.push({cons: s.coda, vogal: null, midi: m + transpor, dur: d, coda: true});
    } else out.push({cons: s.cons, vogal: s.vogal, midi: m + transpor, dur});
  }
  return out;
}

const VOZES={"f5":{"id":"f5","sexo":"f","variante":"A","f0_min":257.0,"f0_max":805.8,"comum":{"F":[3871.9,4100.0,6307.7,7552.4,7939.1],"B":[323.4,897.9,900.0,411.5,900.0],"m":[0.029,0.244,0.09,-0.035,0.5],"Z":[180.1,5406.0,7288.5],"BZ":[1000.0,777.6,479.9],"inclinacao":[-25.397,14.441],"fonte":[-17.42,20.95,-0.38,0.98,-7.76,8.76]},"vogais":{"a":{"F":[685.7,1055.2,3293.9],"B":[131.0,93.8,234.4],"m":[0.469,0.161,-0.029]},"e":{"F":[616.0,1598.2,2423.7],"B":[83.5,75.2,293.9],"m":[0.5,0.05,0.154]},"i":{"F":[220.0,2322.9,3205.0],"B":[228.0,185.2,900.0],"m":[-0.167,0.078,-0.336]},"o":{"F":[648.4,894.7,3313.1],"B":[196.4,121.2,290.2],"m":[0.5,0.299,-0.053]},"u":{"F":[250.0,927.6,2383.6],"B":[615.8,81.6,900.0],"m":[-0.5,0.392,0.113]}},"fase_fonte":[-1.61,-1.014,1.875,-2.777,-0.667,0.918,2.564,-1.881,-0.309,1.332,2.855,-1.957,-0.341,1.225,2.608,-1.67,-0.526,0.614,2.314,-2.133,-0.733,-0.047,1.883,2.886,-1.517,-0.656,1.202,3.058,-2.075,-0.192,1.523,2.819,-1.732,-0.111,1.808,-3.024,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0],"ruido":{"a":[-55.4,-49.0,-43.8,-40.0,-54.8,-39.0,-43.6,-58.4,-55.0,-35.6,-46.5,-49.3],"e":[-50.4,-44.0,-40.5,-36.9,-41.6,-38.7,-43.7,-55.9,-49.9,-31.9,-45.1,-44.0],"i":[-57.2,-44.8,-58.3,-60.9,-45.2,-47.9,-47.0,-61.1,-53.8,-36.0,-46.9,-51.3],"o":[-54.0,-46.5,-42.1,-42.9,-54.1,-39.5,-43.1,-60.5,-52.5,-36.5,-46.8,-52.3],"u":[-52.4,-41.8,-48.6,-44.3,-57.7,-53.8,-59.8,-62.6,-54.5,-34.7,-47.6,-52.0]},"ruido_por_oitava":[-12.0,-12.0,-2.8,-3.1,-2.9,-5.7,-5.9,2.5,-1.2,-2.7,-0.8,-3.8],"modulacao":{"profundidade":0.531,"fase":1.423},"erro_dB":3.77},"f4":{"id":"f4","sexo":"f","variante":"A","f0_min":248.5,"f0_max":613.2,"comum":{"F":[3474.7,4100.0,5520.7,7087.0,8833.5],"B":[172.6,316.6,575.8,714.3,426.8],"m":[0.006,0.079,0.038,-0.048,-0.027],"Z":[2087.1,4207.3,5741.6],"BZ":[1000.0,162.5,791.0],"inclinacao":[0.463,2.523],"fonte":[19.67,-1.74,10.88,-8.38,-2.51,3.47]},"vogais":{"a":{"F":[764.7,1161.2,2693.0],"B":[224.0,94.2,238.8],"m":[0.314,0.048,0.113]},"e":{"F":[603.3,1503.3,2453.9],"B":[171.8,92.8,173.9],"m":[0.448,0.055,0.065]},"i":{"F":[220.0,2279.4,2462.1],"B":[376.4,144.2,318.3],"m":[-0.5,-0.226,-0.009]},"o":{"F":[613.0,931.8,2743.2],"B":[310.1,87.8,216.4],"m":[0.494,0.235,0.083]},"u":{"F":[250.0,765.0,2446.9],"B":[720.4,61.3,390.6],"m":[-0.5,0.386,0.256]}},"fase_fonte":[-1.158,-0.599,0.914,1.627,2.314,3.092,-2.711,-2.217,-1.758,-1.292,-0.559,0.155,0.607,1.064,1.481,1.981,2.752,-2.93,-2.62,-2.18,-1.072,-1.27,-0.128,1.029,1.032,1.694,2.044,2.628,2.798,1.253,-1.184,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0],"ruido":{"a":[-42.4,-43.4,-38.1,-36.7,-39.5,-37.2,-55.3,-58.2,-58.1,-47.7,-44.5,-40.1],"e":[-40.1,-41.1,-40.0,-38.5,-36.5,-36.9,-56.9,-52.3,-50.5,-47.0,-42.5,-38.2],"i":[-42.6,-41.6,-52.0,-49.7,-36.6,-41.4,-58.5,-62.1,-53.8,-42.1,-43.7,-41.0],"o":[-42.5,-42.3,-38.6,-42.8,-44.0,-40.4,-62.9,-60.7,-59.8,-47.6,-48.1,-41.0],"u":[-42.6,-41.4,-44.1,-53.2,-52.7,-47.1,-68.5,-58.9,-54.3,-49.6,-50.5,-41.5]},"ruido_por_oitava":[-12.0,-7.0,0.0,4.7,-1.2,-0.8,5.2,5.1,-3.3,1.2,-3.4,-11.3],"modulacao":{"profundidade":0.422,"fase":0.808},"erro_dB":3.57},"m1":{"id":"m1","sexo":"m","variante":"A","f0_min":119.4,"f0_max":391.5,"comum":{"F":[2637.5,3245.0,4554.0,7737.0,8271.7],"B":[155.5,329.7,900.0,900.0,819.7],"m":[0.039,0.029,0.137,0.025,-0.176],"Z":[1160.7,2637.7,4235.8],"BZ":[529.8,758.2,473.6],"inclinacao":[-8.662,6.926],"fonte":[-9.92,4.17,1.63,3.73,0.32,-1.04]},"vogais":{"a":{"F":[702.5,1029.2,2492.4],"B":[177.9,89.9,126.6],"m":[0.199,0.122,0.048]},"e":{"F":[547.8,1547.8,2409.0],"B":[145.5,68.4,139.4],"m":[0.456,-0.032,0.062]},"i":{"F":[345.5,1741.3,2781.2],"B":[108.1,59.9,266.6],"m":[0.411,-0.04,-0.042]},"o":{"F":[591.7,873.6,2509.5],"B":[428.1,104.3,110.0],"m":[0.367,0.239,0.026]},"u":{"F":[361.7,840.0,2423.8],"B":[438.3,167.4,87.3],"m":[0.5,0.181,0.036]}},"fase_fonte":[-2.69,-1.67,-1.847,-1.355,-0.929,-0.685,-0.34,-0.219,-0.072,0.056,0.205,0.278,0.341,0.393,0.4,0.395,0.511,0.571,0.585,0.652,0.721,0.753,0.72,0.686,0.668,0.7,0.667,0.555,0.558,0.483,0.335,0.33,0.444,0.518,0.401,0.381,0.444,0.409,0.488,0.81,1.115,1.176,1.015,1.104,1.352,1.569,1.784,1.691,1.6,1.476,1.122,0.907,0.819,0.853,0.914,0.961,0.909,0.814,0.464,0.503,0.58,1.256,1.618,2.05],"ruido":{"a":[-59.3,-50.3,-38.2,-44.7,-30.8,-46.8,-63.2,-60.2,-48.1,-46.9,-50.5,-55.2],"e":[-56.3,-45.7,-46.8,-36.5,-29.9,-38.6,-58.6,-58.4,-47.4,-42.0,-45.6,-52.0],"i":[-50.9,-43.8,-52.3,-37.7,-27.3,-33.3,-57.8,-52.0,-46.4,-42.0,-47.2,-48.6],"o":[-56.9,-46.0,-38.8,-52.1,-33.5,-47.0,-66.0,-59.2,-53.7,-48.9,-50.8,-53.0],"u":[-52.6,-42.0,-42.3,-55.1,-34.8,-49.2,-66.8,-57.0,-53.5,-51.7,-51.2,-50.4]},"ruido_por_oitava":[-8.7,-9.9,-1.1,0.5,-1.4,0.2,6.0,6.0,6.0,2.0,2.0,-7.3],"modulacao":{"profundidade":0.454,"fase":1.483},"erro_dB":3.9},"m8":{"id":"m8","sexo":"m","variante":"A","f0_min":87.4,"f0_max":303.5,"comum":{"F":[2747.8,4078.8,5227.1,7001.9,7882.8],"B":[311.5,900.0,900.0,793.1,900.0],"m":[-0.053,0.114,-0.056,-0.097,-0.164],"Z":[1282.0,3936.7,5073.5],"BZ":[406.7,282.7,860.2],"inclinacao":[1.673,2.791],"fonte":[4.75,-6.7,5.64,-4.68,1.2,-1.41]},"vogais":{"a":{"F":[639.4,1039.6,2181.5],"B":[54.4,92.2,383.2],"m":[0.004,-0.065,-0.03]},"e":{"F":[547.9,1363.6,2045.8],"B":[49.4,51.7,262.0],"m":[0.199,-0.104,-0.047]},"i":{"F":[332.8,1659.7,2234.4],"B":[50.9,74.1,576.7],"m":[0.232,-0.135,-0.165]},"o":{"F":[567.1,897.1,2179.2],"B":[109.5,143.4,216.6],"m":[0.235,0.007,-0.104]},"u":{"F":[449.1,898.0,2197.5],"B":[207.5,152.8,123.0],"m":[0.32,-0.045,-0.017]}},"fase_fonte":[3.055,-1.799,-1.228,-0.854,-0.486,-0.435,-0.119,0.005,0.018,0.182,0.4,0.272,0.279,0.308,0.3,0.179,0.298,0.226,0.371,0.336,0.191,0.41,0.303,0.211,0.274,0.154,0.121,-0.079,-0.051,-0.034,-0.394,-0.629,-0.579,-0.544,-0.667,-0.959,-0.73,-0.776,-0.775,-1.478,-1.859,-2.45,-2.845,2.951,2.704,2.651,2.709,2.732,2.469,2.232,1.962,1.372,0.681,-0.089,-0.655,-0.901,-1.075,-1.257,-1.434,-1.714,-0.433,-0.776,-1.12,-1.285],"ruido":{"a":[-64.1,-57.8,-40.2,-45.6,-39.6,-58.2,-65.0,-57.4,-54.5,-48.5,-60.2,-60.4],"e":[-61.8,-50.2,-46.6,-39.2,-36.2,-54.3,-67.4,-57.2,-50.5,-42.3,-55.3,-56.9],"i":[-57.8,-53.6,-63.9,-39.9,-37.0,-47.3,-65.4,-50.7,-50.7,-43.4,-53.5,-54.0],"o":[-61.2,-50.6,-40.2,-52.7,-41.4,-56.5,-68.7,-59.2,-57.3,-51.2,-57.6,-57.6],"u":[-58.1,-50.2,-46.5,-54.2,-42.1,-58.5,-72.4,-57.0,-60.6,-56.2,-58.8,-54.0]},"ruido_por_oitava":[-5.2,-3.6,0.6,-2.5,-4.9,-8.6,5.3,3.7,-0.6,0.3,-5.2,-10.1],"modulacao":{"profundidade":0.827,"fase":2.403},"erro_dB":3.88}};
const CONS={"p":{"classe":"plosivas surdas (p t k)","surto":true,"af":false,"real":{"t":[-20.0,38.1,71.1,75.1,155.2],"c":[[-36.0,13.7,5.8,1.2,0.6,0.6,0.2,-0.4],[-45.3,-0.3,1.0,2.9,2.8,1.4,1.0,1.0],[-32.6,15.7,1.9,-2.2,-0.7,-0.6,-0.9,-0.5],[-0.6,1.4,3.1,-0.4,-4.6,-4.4,-1.5,1.0],[-2.4,-3.4,0.3,2.7,2.1,1.4,0.9,-0.9]],"v":[0.64,0.27,0.38,0.66,0.62],"w":[0.0,0.0,0.12,1.0,1.0],"tb":57.1,"cl":1.3},"curto":{"t":[-20.0,70.1,75.1,155.2],"c":[[-41.0,6.4,4.8,3.0,1.9,1.3],[-37.2,10.6,1.0,-0.8,0.5,0.0],[-0.9,3.2,3.3,-0.8,-4.7,-4.4],[-2.3,-4.2,0.2,2.8,2.2,1.4]],"v":[0.55,0.3,0.67,0.61],"w":[0.0,0.0,1.0,1.0],"tb":57.1,"cl":1.3},"media":{"t":[-20.0,44.1,80.2,84.6,164.6],"c":[[-35.2,14.7,5.9,1.7,1.8,1.2,-0.6,-1.1],[-44.2,2.2,3.6,4.5,3.2,1.8,1.5,0.8],[-30.7,17.4,2.2,-1.1,0.8,0.1,-0.7,-0.5],[0.6,1.5,2.5,0.1,-1.9,-1.2,-0.4,-0.6],[-4.8,-5.6,0.1,2.1,1.0,0.8,1.1,0.7]],"v":[0.63,0.41,0.36,0.66,0.56],"w":[0.0,0.0,0.12,1.0,1.0],"tb":66.2,"cl":5.2}},"t":{"classe":"plosivas surdas (p t k)","surto":true,"af":false,"real":{"t":[-20.0,38.5,91.0,100.0,180.1],"c":[[-37.0,12.9,8.7,6.0,3.9,1.2,-0.9,-1.4],[-44.2,4.1,4.4,3.6,2.6,2.0,1.2,0.6],[-30.0,11.5,-3.2,1.1,2.8,0.0,0.6,-0.4],[0.6,-1.4,0.3,-1.2,0.1,0.7,0.4,1.4],[-4.5,-3.2,1.1,1.6,1.0,0.5,-0.6,-0.8]],"v":[0.67,0.66,0.13,0.74,0.9],"w":[0.0,0.0,0.12,1.0,1.0],"tb":77.0,"cl":5.9},"curto":{"t":[-20.0,90.0,100.0,180.1],"c":[[-42.5,8.4,9.9,6.1,3.5,2.0],[-32.9,10.1,-2.8,1.2,2.7,0.2],[0.4,-1.1,0.3,-1.1,0.3,0.8],[-4.4,-3.3,1.1,1.5,0.9,0.5]],"v":[0.82,0.19,0.71,0.91],"w":[0.0,0.0,1.0,1.0],"tb":77.0,"cl":5.9},"media":{"t":[-20.0,30.7,75.3,82.0,162.1],"c":[[-34.2,13.8,3.5,2.5,4.2,1.8,-0.8,-1.2],[-44.9,3.7,6.2,4.8,2.7,2.1,1.5,0.6],[-29.1,13.6,-4.4,-0.6,3.8,0.2,-0.5,0.1],[0.0,-1.6,1.1,0.5,-0.4,-0.0,0.1,-0.1],[-4.5,-3.7,1.4,1.5,-0.4,0.1,0.8,0.0]],"v":[0.57,0.49,0.27,0.6,0.67],"w":[0.0,0.0,0.12,1.0,1.0],"tb":61.3,"cl":7.1}},"k":{"classe":"plosivas surdas (p t k)","surto":true,"af":false,"real":{"t":[-20.0,21.8,65.3,70.3,150.4],"c":[[-41.3,6.9,5.0,3.6,2.3,1.1,0.2,-0.2],[-44.0,2.3,4.2,4.0,3.1,2.6,1.6,0.7],[-33.0,14.4,-1.8,-2.7,0.5,-1.3,-0.6,2.0],[-9.2,-8.2,0.4,1.1,0.1,-0.1,-0.4,0.8],[-2.2,-2.0,3.0,2.3,0.9,1.8,0.7,-0.8]],"v":[0.75,0.57,0.28,0.22,0.86],"w":[0.0,0.0,0.0,1.0,1.0],"tb":52.3,"cl":6.3},"curto":{"t":[-20.0,65.3,70.3,150.4],"c":[[-45.5,1.8,6.6,5.7,3.4,2.7],[-34.5,12.5,-1.2,-1.9,0.9,-0.7],[-9.0,-7.9,0.3,0.9,0.1,-0.2],[-2.3,-2.2,3.0,2.3,0.9,1.8]],"v":[0.78,0.29,0.22,0.86],"w":[0.0,0.0,1.0,1.0],"tb":52.3,"cl":6.3},"media":{"t":[-20.0,21.3,64.1,72.2,152.2],"c":[[-34.3,14.6,3.9,0.9,2.4,1.3,-0.8,-1.3],[-44.6,3.1,5.6,4.8,2.9,2.1,1.4,0.4],[-31.8,14.7,-0.1,-1.0,0.9,-1.2,-1.4,0.1],[-1.5,-3.3,1.7,1.5,-0.4,-0.8,-0.3,0.1],[-3.8,-3.1,0.7,1.1,0.3,0.7,0.9,0.1]],"v":[0.55,0.45,0.35,0.54,0.7],"w":[0.0,0.0,0.0,1.0,1.0],"tb":51.1,"cl":7.0}},"b":{"classe":"plosivas sonoras (b d g)","surto":true,"af":false,"real":{"t":[-20.0,14.8,38.4,43.4,123.5],"c":[[-35.4,15.0,6.2,1.8,2.1,1.9,-0.2,-1.4],[-42.3,5.0,5.3,4.1,2.7,2.1,1.4,0.3],[-28.5,23.7,3.7,-3.0,-1.3,-2.9,-4.9,-1.9],[0.0,3.4,2.0,-1.4,-4.8,-4.9,-1.6,1.7],[-5.1,-6.7,1.8,4.5,2.7,2.2,1.4,-1.6]],"v":[1.0,0.34,0.41,0.74,0.74],"w":[0.0,0.0,0.0,1.0,1.0],"tb":25.4,"cl":8.6},"curto":{"t":[-20.0,38.4,43.4,123.5],"c":[[-42.5,5.1,6.5,5.1,3.8,3.9],[-32.4,18.3,3.9,-1.2,-0.4,-1.9],[0.6,4.3,2.0,-1.7,-4.9,-5.1],[-5.4,-7.1,1.8,4.6,2.8,2.2]],"v":[0.83,0.29,0.76,0.73],"w":[0.0,0.0,1.0,1.0],"tb":25.4,"cl":8.6},"media":{"t":[-20.0,21.1,49.2,55.2,135.2],"c":[[-39.2,10.3,7.1,4.1,2.6,1.3,-0.4,-1.4],[-41.8,5.8,5.7,5.1,3.7,2.4,1.7,0.9],[-30.5,19.1,2.7,-0.7,2.5,1.2,-1.7,-2.1],[1.5,1.0,1.8,0.6,-0.6,-0.5,-0.6,-1.3],[-4.8,-4.3,1.3,1.2,-0.6,0.1,1.1,0.6]],"v":[0.85,0.56,0.49,0.77,0.62],"w":[0.0,0.0,0.0,1.0,1.0],"tb":36.2,"cl":4.9}},"d":{"classe":"plosivas sonoras (b d g)","surto":true,"af":false,"real":{"t":[-20.0,13.6,41.1,45.1,125.1],"c":[[-37.1,14.3,11.0,6.4,2.1,-0.2,-1.5,-2.2],[-41.4,5.8,3.5,3.4,3.6,2.2,0.8,0.7],[-32.0,16.4,2.9,1.0,2.8,0.6,-1.2,-0.9],[-1.1,-1.0,0.3,1.0,0.8,-0.2,0.2,0.5],[-3.0,-2.4,1.6,-0.1,-1.5,-0.4,0.2,0.3]],"v":[1.0,0.55,0.47,0.78,1.0],"w":[0.0,0.0,0.12,1.0,1.0],"tb":27.1,"cl":-4.5},"curto":{"t":[-20.0,40.1,45.1,125.1],"c":[[-41.2,7.7,8.9,6.4,2.8,1.0],[-35.3,13.3,2.1,1.1,3.3,1.3],[-1.7,0.4,0.6,1.0,0.8,-0.3],[-2.7,-3.0,1.5,-0.1,-1.5,-0.3]],"v":[0.96,0.41,0.78,1.0],"w":[0.0,0.0,1.0,1.0],"tb":27.1,"cl":-4.5},"media":{"t":[-20.0,15.4,44.7,49.9,129.9],"c":[[-35.2,14.9,7.2,3.0,2.8,2.0,-0.5,-2.2],[-40.9,8.5,7.2,5.5,3.3,1.4,0.2,-0.4],[-28.0,17.0,-1.6,-0.2,4.2,0.9,-0.7,-0.4],[1.5,0.4,2.1,0.4,-0.5,0.1,-0.2,-0.8],[-5.3,-4.5,1.0,1.3,-0.2,0.3,0.8,0.4]],"v":[0.91,0.44,0.43,0.7,0.51],"w":[0.0,0.0,0.12,1.0,1.0],"tb":30.7,"cl":6.8}},"g":{"classe":"plosivas sonoras (b d g)","surto":true,"af":false,"real":{"t":[-20.0,16.1,45.2,53.2,134.2],"c":[[-36.3,13.0,6.1,3.5,3.5,1.7,-1.7,-2.5],[-39.0,10.2,5.9,2.7,2.0,0.7,-0.9,-1.3],[-33.7,13.3,2.4,2.3,2.5,1.0,-0.4,-2.2],[-1.4,-0.3,2.6,0.1,-4.0,-3.1,-0.2,-0.6],[-4.5,-5.0,1.3,3.4,2.8,2.5,1.3,-0.7]],"v":[1.0,0.6,0.31,0.51,0.75],"w":[0.0,0.0,0.0,1.0,1.0],"tb":32.2,"cl":-8.1},"curto":{"t":[-20.0,45.2,53.2,134.2],"c":[[-39.1,11.1,7.3,3.4,2.8,1.3],[-34.9,12.5,3.0,2.3,2.2,0.8],[-1.2,-0.1,2.6,0.1,-3.9,-3.1],[-4.6,-5.1,1.3,3.4,2.8,2.5]],"v":[1.0,0.3,0.51,0.75],"w":[0.0,0.0,1.0,1.0],"tb":32.2,"cl":-8.1},"media":{"t":[-20.0,16.8,46.7,53.0,134.2],"c":[[-37.8,12.0,7.0,3.9,2.8,1.0,-1.5,-2.2],[-39.8,9.2,7.3,4.9,2.8,1.1,-0.5,-1.5],[-33.0,15.8,2.9,1.2,2.1,-0.7,-1.7,-0.4],[-2.4,-0.8,3.4,1.8,-0.9,-1.3,-1.1,-0.8],[-3.7,-3.9,0.8,0.9,0.1,1.0,1.3,0.2]],"v":[0.92,0.56,0.48,0.72,0.63],"w":[0.0,0.0,0.0,1.0,1.0],"tb":33.6,"cl":2.7}},"β":{"classe":"β ð ɣ","surto":false,"af":false,"real":{"t":[-20.0,17.3,36.1,47.7,129.2],"c":[[-31.3,18.7,3.3,-2.5,2.5,6.2,2.2,-3.4],[-36.5,14.1,7.7,2.0,-0.6,-0.7,-0.2,0.0],[-34.7,16.6,7.6,0.3,-1.4,-0.1,0.2,-0.7],[-0.5,-0.1,0.9,0.6,0.0,0.4,0.5,-0.4],[-0.2,-0.4,-0.4,-0.1,-0.0,-0.2,-0.2,0.1]],"v":[0.85,0.7,0.78,0.71,0.8],"w":[0.0,0.0,0.0,1.0,1.0]},"curto":{"t":[-20.0,34.7,49.1,129.2],"c":[[-32.7,16.6,4.1,-0.9,2.2,4.5],[-36.6,15.3,8.4,1.6,-1.6,-1.3],[0.7,-0.2,0.6,0.3,0.1,0.6],[-0.7,-0.4,-0.2,0.0,-0.1,-0.3]],"v":[0.79,0.74,0.71,0.8],"w":[0.0,0.0,1.0,1.0]},"media":{"t":[-20.0,15.4,32.1,42.4,123.7],"c":[[-28.2,21.2,2.2,-1.8,2.0,1.2,-1.2,-1.3],[-36.2,14.4,7.2,1.8,0.6,1.1,0.4,-0.5],[-34.1,16.1,5.7,0.8,1.2,1.3,-0.0,-0.8],[-0.2,1.0,2.2,0.4,-1.3,-0.7,-0.0,-0.1],[-1.9,-2.8,-0.7,0.7,0.9,0.7,0.6,0.3]],"v":[0.75,0.64,0.68,0.8,0.61],"w":[0.0,0.0,0.0,1.0,1.0]}},"ð":{"classe":"β ð ɣ","surto":false,"af":false,"real":{"t":[-20.0,16.2,28.9,38.2,119.4],"c":[[-33.1,15.9,3.3,0.9,4.9,3.6,-1.2,-1.1],[-33.4,14.1,1.4,0.9,4.4,1.5,-1.2,0.9],[-33.3,15.1,2.6,0.4,2.6,1.0,-0.4,1.0],[-1.4,-0.7,2.3,1.9,0.5,0.8,0.6,-0.5],[-0.9,-0.9,0.3,0.1,-0.8,-0.5,0.4,0.8]],"v":[0.91,0.82,0.74,0.87,0.73],"w":[0.0,0.0,0.0,1.0,1.0]},"curto":{"t":[-20.0,28.9,38.2,119.4],"c":[[-33.2,15.2,2.5,1.2,5.5,3.5],[-33.4,14.5,1.9,0.6,3.2,0.9],[-1.4,-0.6,2.4,1.8,0.4,0.8],[-0.9,-0.9,0.2,0.1,-0.7,-0.5]],"v":[0.93,0.76,0.87,0.73],"w":[0.0,0.0,1.0,1.0]},"media":{"t":[-20.0,18.2,32.5,42.9,124.2],"c":[[-27.6,20.7,1.1,-0.6,2.8,0.2,-1.2,-0.5],[-33.9,14.7,3.2,1.1,3.3,1.6,-0.3,0.3],[-32.8,15.2,2.0,0.7,3.6,1.5,-0.4,0.3],[0.1,0.4,0.6,0.4,0.1,-0.0,0.1,0.2],[-2.1,-2.4,0.2,0.4,-0.2,0.3,0.7,0.2]],"v":[0.7,0.68,0.69,0.8,0.59],"w":[0.0,0.0,0.0,1.0,1.0]}},"ɣ":{"classe":"β ð ɣ","surto":false,"af":false,"real":{"t":[-20.0,22.6,37.6,49.7,131.2],"c":[[-29.4,19.3,2.1,-1.2,1.4,2.0,1.5,-1.9],[-35.6,13.1,4.0,1.5,2.6,2.1,0.9,-0.4],[-35.0,14.1,4.5,0.9,1.3,0.8,0.3,-0.4],[-0.5,-1.0,-0.9,-0.3,0.0,-0.2,0.0,0.3],[-1.0,-1.1,0.6,1.4,1.1,0.6,0.5,0.4]],"v":[0.53,0.77,0.66,0.62,0.88],"w":[0.0,0.0,0.0,1.0,1.0]},"curto":{"t":[-20.0,36.1,51.2,131.2],"c":[[-30.0,17.9,2.1,-0.7,2.0,2.5],[-36.6,13.1,4.6,1.5,2.1,1.4],[0.6,-1.0,-1.0,-0.4,-0.2,-0.4],[-1.5,-1.1,0.7,1.5,1.2,0.7]],"v":[0.6,0.74,0.6,0.89],"w":[0.0,0.0,1.0,1.0]},"media":{"t":[-20.0,22.4,37.3,49.2,130.7],"c":[[-29.1,19.8,1.5,-1.8,2.6,2.0,-0.7,-1.2],[-35.7,13.4,4.8,2.0,2.4,0.9,-0.6,-0.1],[-34.7,14.4,4.7,1.9,2.2,0.2,-1.2,-0.2],[-0.5,-0.5,0.7,1.2,0.4,-0.4,-0.4,0.0],[-1.6,-1.8,0.2,0.5,0.3,0.8,0.9,0.1]],"v":[0.72,0.72,0.67,0.77,0.68],"w":[0.0,0.0,0.0,1.0,1.0]}},"f":{"classe":"fricativas surdas (f θ s ʃ)","surto":false,"af":false,"real":{"t":[-20.0,21.3,66.4,90.3,170.4],"c":[[-31.6,20.7,7.0,-1.7,0.5,2.7,0.5,-1.6],[-34.0,8.3,-5.2,0.8,3.6,1.1,1.1,-0.7],[-32.7,6.9,-8.0,-1.6,-0.3,-2.9,-0.6,-0.2],[-0.6,-2.8,-0.3,-0.4,-0.4,0.4,0.6,-0.3],[-1.1,-0.7,0.0,1.1,1.2,0.7,0.5,0.7]],"v":[0.54,0.33,0.29,0.39,0.72],"w":[0.0,0.0,0.0,1.0,1.0]},"curto":{"t":[-20.0,63.8,90.3,170.4],"c":[[-32.4,16.7,3.8,-0.1,2.9,3.5],[-34.1,5.4,-9.7,-0.7,1.0,-2.5],[-1.1,-2.2,-0.1,-0.6,-0.6,0.3],[-0.9,-0.9,-0.1,1.3,1.3,0.8]],"v":[0.47,0.27,0.38,0.72],"w":[0.0,0.0,1.0,1.0]},"media":{"t":[-20.0,19.1,59.5,81.0,161.0],"c":[[-31.3,18.3,3.8,0.4,3.2,1.7,-0.5,-0.4],[-35.2,8.4,-3.1,0.6,2.1,0.5,0.9,-0.1],[-32.2,7.8,-7.6,-1.5,0.5,-1.1,0.5,-0.7],[0.2,-1.0,1.0,-0.3,-0.9,-0.5,-0.1,0.3],[-2.3,-2.2,-0.3,0.9,0.7,0.7,0.7,0.2]],"v":[0.56,0.3,0.25,0.52,0.7],"w":[0.0,0.0,0.0,1.0,1.0]}},"v":{"classe":"fricativas sonoras (v z ʒ)","surto":false,"af":false,"real":{"t":[-20.0,64.6,85.3,107.9,167.9],"c":[[-36.9,14.5,6.9,2.1,-0.4,-3.0,-3.2,-1.7],[-39.5,-3.6,3.0,4.3,-0.0,4.0,0.7,1.8],[-5.1,-4.1,2.3,0.8,0.1,2.9,4.6,4.4],[-1.7,-1.6,0.9,0.9,0.9,1.7,0.8,-1.0],[0.4,-0.3,-1.1,-0.1,0.3,-0.1,0.3,0.8]],"v":[0.72,0.53,0.77,0.95,0.91],"w":[0.0,0.0,1.0,1.0,1.0]},"curto":{"t":[-20.0,64.6,87.8,167.9],"c":[[-37.0,14.6,6.9,2.1,-0.4,-3.0],[-39.2,-3.7,3.1,4.3,-0.0,4.1],[-2.6,-3.3,2.0,0.8,0.4,2.5],[0.4,0.2,-1.3,0.1,0.6,-0.2]],"v":[0.73,0.52,0.85,0.96],"w":[0.0,0.0,1.0,1.0]},"media":{"t":[-20.0,53.3,70.4,92.5,152.5],"c":[[-37.7,10.8,4.2,1.8,1.4,0.8,-1.2,-1.0],[-38.5,2.9,4.2,2.5,0.4,3.1,-0.3,1.5],[-5.0,-4.6,1.2,0.8,0.4,2.5,3.1,0.8],[0.0,0.3,0.6,0.2,0.0,0.3,0.0,-0.4],[-0.7,-0.9,-0.2,0.1,-0.0,-0.1,0.2,0.4]],"v":[0.71,0.55,0.63,0.93,0.91],"w":[0.0,0.0,1.0,1.0,1.0]}},"θ":{"classe":"fricativas surdas (f θ s ʃ)","surto":false,"af":false,"real":{"t":[-20.0,18.5,66.1,89.8,169.9],"c":[[-36.4,13.4,5.1,2.3,6.3,5.7,0.6,-1.9],[-35.7,2.5,-9.7,2.8,6.0,0.4,1.3,0.8],[-34.2,2.8,-11.5,-0.7,2.6,-1.0,1.2,0.1],[-4.3,-7.8,-0.4,2.7,2.2,1.9,1.4,-0.2],[0.6,2.4,1.3,-0.2,-1.1,-0.7,-0.1,-0.1]],"v":[0.71,0.33,0.27,0.49,1.0],"w":[0.0,0.0,0.0,1.0,1.0]},"curto":{"t":[-20.0,60.8,94.8,169.9],"c":[[-36.0,9.2,0.5,3.6,7.3,4.2],[-35.5,1.2,-13.8,0.0,3.2,-1.6],[-2.7,-6.7,0.7,2.3,1.9,2.0],[-0.1,1.9,0.9,-0.1,-1.1,-0.8]],"v":[0.6,0.2,0.56,1.0],"w":[0.0,0.0,1.0,1.0]},"media":{"t":[-20.0,18.6,66.3,90.1,170.2],"c":[[-31.8,17.8,3.8,-0.2,2.6,1.8,-0.0,-0.3],[-35.4,6.6,-4.2,2.8,3.9,0.1,1.0,0.1],[-33.3,4.1,-10.1,0.8,3.5,-1.0,0.3,-0.7],[-1.2,-4.1,-1.1,0.5,1.1,0.7,0.3,0.3],[-1.4,0.2,1.6,0.5,-0.9,-0.4,0.2,0.0]],"v":[0.58,0.29,0.27,0.49,0.82],"w":[0.0,0.0,0.0,1.0,1.0]}},"s":{"classe":"fricativas surdas (f θ s ʃ)","surto":false,"af":false,"real":{"t":[-20.0,28.5,59.4,80.8,160.9],"c":[[-29.8,18.4,1.9,1.7,6.3,2.1,-2.1,-0.4],[-30.1,6.0,-12.9,1.7,4.3,-0.8,1.1,-0.5],[-30.1,3.9,-13.5,2.8,4.6,-2.1,0.6,-0.0],[1.6,-2.5,-3.1,1.4,3.5,0.7,-0.0,1.3],[-5.5,-3.1,3.5,0.9,-0.1,1.7,-0.7,-1.8]],"v":[0.57,0.21,0.25,0.51,0.73],"w":[0.0,0.0,0.0,1.0,1.0]},"curto":{"t":[-20.0,54.7,85.8,160.9],"c":[[-29.4,16.5,-0.6,1.2,5.7,2.0],[-31.1,2.9,-15.8,2.5,4.4,-2.1],[2.8,-2.1,-1.8,1.3,3.0,0.7],[-6.4,-3.5,3.2,1.0,0.1,1.8]],"v":[0.49,0.18,0.55,0.71],"w":[0.0,0.0,1.0,1.0]},"media":{"t":[-20.0,28.8,59.9,81.5,161.5],"c":[[-30.4,20.2,3.9,-1.2,3.4,2.5,-0.6,-0.4],[-28.6,7.1,-12.4,3.8,5.4,-1.0,1.3,-0.5],[-28.9,5.8,-13.0,2.1,4.4,-1.2,0.6,-0.9],[0.5,-2.1,-1.2,-0.1,0.9,0.4,0.1,0.6],[-2.6,-1.7,1.0,1.1,-0.2,0.1,0.5,0.1]],"v":[0.62,0.23,0.25,0.52,0.73],"w":[0.0,0.0,0.0,1.0,1.0]}},"z":{"classe":"fricativas sonoras (v z ʒ)","surto":false,"af":false,"real":{"t":[-20.0,67.6,89.2,116.9,171.9],"c":[[-31.8,9.3,7.2,8.0,-1.5,0.5,0.3,0.8],[-28.9,-0.2,4.6,11.1,-2.1,1.3,-0.1,3.1],[-1.4,-1.0,-1.1,3.2,2.2,0.8,3.8,-0.6],[0.5,0.6,-0.6,0.1,0.6,-0.5,0.3,-0.4],[-0.4,-0.9,0.7,-0.2,-0.9,0.6,-0.1,0.5]],"v":[0.81,0.78,0.82,0.79,0.99],"w":[0.0,0.0,1.0,1.0,1.0]},"curto":{"t":[-20.0,64.9,91.9,171.9],"c":[[-31.5,9.5,7.2,7.8,-1.5,0.4],[-29.5,-0.2,4.8,11.4,-2.1,1.4],[-0.0,-0.2,-1.3,2.1,2.0,0.2],[-0.1,-0.3,0.8,-0.9,-1.2,0.1]],"v":[0.8,0.78,0.79,0.96],"w":[0.0,0.0,1.0,1.0]},"media":{"t":[-20.0,52.5,69.3,96.4,151.4],"c":[[-27.2,13.1,3.5,5.1,0.4,2.9,-1.0,-0.4],[-31.0,1.4,3.5,7.9,-1.1,3.9,0.2,0.6],[-1.3,-4.9,0.2,3.6,-0.2,1.4,1.2,0.4],[1.3,0.7,0.0,0.4,-0.2,0.1,-0.2,-0.4],[-2.8,-1.3,0.6,-0.4,0.6,-0.1,0.5,0.6]],"v":[0.97,0.44,0.62,0.86,0.74],"w":[0.0,0.0,1.0,1.0,1.0]}},"ʃ":{"classe":"fricativas surdas (f θ s ʃ)","surto":false,"af":false,"real":{"t":[-20.0,32.5,73.8,100.3,180.4],"c":[[-31.9,18.0,4.1,0.2,3.9,2.4,-1.2,-2.7],[-31.4,7.4,-10.6,0.3,5.5,0.9,-0.1,-0.3],[-29.3,3.9,-16.7,-0.2,5.3,-0.2,0.3,-0.2],[0.5,-5.0,-4.7,1.8,4.3,1.2,-0.8,-0.4],[-1.5,1.5,2.9,-0.7,-2.2,-0.6,0.4,0.4]],"v":[0.63,0.27,0.28,0.33,0.89],"w":[0.0,0.0,0.0,1.0,1.0]},"curto":{"t":[-20.0,67.9,105.3,180.4],"c":[[-31.8,16.6,2.9,0.4,4.2,2.5],[-30.9,3.4,-17.7,-0.1,5.8,-0.1],[1.5,-4.4,-3.6,1.7,3.8,1.2],[-2.0,1.2,2.5,-0.8,-2.1,-0.6]],"v":[0.55,0.22,0.38,0.88],"w":[0.0,0.0,1.0,1.0]},"media":{"t":[-20.0,32.5,73.8,100.3,180.4],"c":[[-31.9,16.9,2.6,0.5,4.8,3.3,-0.0,-0.9],[-30.5,6.3,-12.9,1.4,6.9,1.0,0.4,-1.0],[-29.7,6.1,-13.5,-0.7,4.6,0.1,0.4,-1.3],[0.0,-2.7,-1.3,-0.0,1.1,0.8,0.1,0.1],[-2.3,-1.0,1.4,0.9,-0.5,-0.1,0.5,0.2]],"v":[0.54,0.28,0.32,0.49,0.76],"w":[0.0,0.0,0.0,1.0,1.0]}},"ʒ":{"classe":"fricativas sonoras (v z ʒ)","surto":false,"af":false,"real":{"t":[-20.0,47.9,63.2,90.1,145.1],"c":[[-47.0,3.2,3.2,-2.1,0.9,0.1,-0.6,-0.0],[-34.1,1.5,-2.1,13.3,4.4,0.5,2.8,1.1],[-8.2,-9.2,3.9,11.2,0.5,1.9,6.8,-2.3],[-1.7,0.7,2.0,1.1,1.2,1.2,-0.7,-1.1],[0.0,-0.9,-0.7,-1.2,-1.5,-1.0,0.6,0.3]],"v":[0.64,0.63,0.73,0.9,0.92],"w":[0.0,0.0,1.0,1.0,1.0]},"curto":{"t":[-20.0,46.0,65.1,145.1],"c":[[-46.6,3.3,3.2,-2.5,0.8,0.2],[-35.0,1.3,-2.0,13.4,4.4,0.4],[-5.8,-6.3,3.8,8.4,0.9,2.1],[1.3,2.1,-0.9,-3.6,-0.9,-0.9]],"v":[0.64,0.62,0.78,0.96],"w":[0.0,0.0,1.0,1.0]},"media":{"t":[-20.0,53.0,70.0,97.1,152.1],"c":[[-45.5,3.7,2.0,-0.5,1.4,0.3,0.6,-0.1],[-32.0,2.8,-3.2,8.4,3.9,2.2,0.6,0.8],[-4.7,-7.0,0.3,4.6,1.8,2.1,2.8,0.1],[-0.0,0.6,0.8,0.0,0.3,0.6,0.0,-0.5],[-0.8,-1.0,-0.1,0.2,-0.2,-0.5,-0.0,0.4]],"v":[0.45,0.48,0.65,0.93,0.85],"w":[0.0,0.0,1.0,1.0,1.0]}},"ts":{"classe":"africadas (ts tʃ dʒ)","surto":false,"af":true,"real":{"t":[-20.0,70.6,153.0,210.0,280.0],"c":[[-33.7,15.2,5.4,0.8,0.7,0.8,-0.2,-0.9],[-36.6,15.2,7.1,4.0,2.2,-0.3,-0.5,-1.4],[-33.2,-12.0,-5.4,10.6,-4.2,2.6,3.7,0.3],[-0.9,-8.0,-1.5,2.4,0.7,0.9,4.2,2.6],[-1.1,2.6,2.3,-0.3,-0.7,0.5,0.2,0.1]],"v":[0.97,1.0,0.04,0.79,1.0],"w":[0.0,0.0,0.12,1.0,1.0]},"curto":{"t":[-20.0,147.1,210.0,280.0],"c":[[-34.7,22.0,8.8,-0.3,2.7,-0.1],[-35.7,-5.1,-1.9,9.8,-2.5,1.7],[-1.0,-9.8,-2.5,2.7,0.2,1.2],[-1.0,3.5,2.8,-0.4,-0.5,0.3]],"v":[1.0,0.27,0.72,1.0],"w":[0.0,0.0,1.0,1.0]},"media":{"t":[-20.0,70.6,153.0,210.0,280.0],"c":[[-32.3,16.3,2.9,-1.3,2.2,3.0,-0.2,-2.3],[-35.8,14.3,6.1,3.2,1.3,1.3,-0.1,-2.1],[-31.2,-12.9,0.1,9.6,-4.6,4.2,1.2,1.0],[-0.1,-3.5,1.0,2.7,2.5,2.1,2.7,0.4],[1.0,3.3,0.5,-0.9,-1.1,-0.8,-0.9,0.1]],"v":[0.99,1.0,0.03,0.89,1.0],"w":[0.0,0.0,0.12,1.0,1.0]}},"tʃ":{"classe":"africadas (ts tʃ dʒ)","surto":false,"af":true,"real":{"t":[-20.0,32.5,70.8,100.3,180.4],"c":[[-29.5,14.6,-2.6,2.8,5.7,1.9,1.4,-1.3],[-44.5,4.8,8.2,5.0,3.6,3.8,2.5,2.0],[-31.1,7.4,-9.6,5.7,8.0,0.7,1.4,1.2],[0.1,-3.2,-2.8,1.1,3.8,2.3,0.0,-0.2],[-5.1,-1.1,6.4,1.3,-2.0,0.3,0.8,1.0]],"v":[0.5,0.51,0.2,0.49,0.49],"w":[0.0,0.0,0.0,1.0,1.0]},"curto":{"t":[-20.0,44.3,105.3,180.4],"c":[[-30.4,12.2,1.5,2.6,4.5,2.7],[-45.9,6.6,2.4,6.0,5.5,2.7],[-0.1,-1.2,-7.1,1.6,4.9,1.4],[-5.3,-2.1,8.5,1.1,-2.6,0.7]],"v":[0.57,0.37,0.41,0.52],"w":[0.0,0.0,1.0,1.0]},"media":{"t":[-20.0,32.3,70.5,99.9,179.9],"c":[[-29.7,17.1,-0.0,0.9,4.5,1.8,-0.4,-1.3],[-43.0,5.1,6.0,4.3,3.3,1.7,-0.1,-0.0],[-28.7,8.2,-13.4,2.6,6.6,-0.2,0.3,-0.9],[-0.4,-3.0,-1.9,-0.1,0.7,0.5,0.1,-0.5],[-4.1,-2.9,2.4,1.5,-0.7,-0.4,0.3,0.3]],"v":[0.6,0.39,0.24,0.5,0.74],"w":[0.0,0.0,0.0,1.0,1.0]}},"dʒ":{"classe":"africadas (ts tʃ dʒ)","surto":false,"af":true,"real":{"t":[-20.0,129.4,182.4,215.0,280.0],"c":[[-35.4,12.6,5.0,1.3,1.9,2.3,0.3,-1.3],[-48.4,-0.9,0.1,0.5,0.8,0.8,0.6,0.5],[-16.7,-16.8,-9.6,7.4,0.8,-1.4,0.7,-0.7],[-5.1,-6.9,3.1,5.8,2.9,-0.4,1.9,2.3],[2.7,3.1,-2.1,-2.8,-1.3,0.1,-1.0,-0.9]],"v":[0.84,0.5,0.17,0.83,1.0],"w":[0.0,0.0,0.75,1.0,1.0]},"curto":{"t":[-20.0,129.4,200.0,280.0],"c":[[-35.5,13.1,5.8,1.3,2.0,2.3],[-48.1,-2.1,-1.7,0.7,0.4,0.7],[-7.9,-14.3,-3.1,8.1,2.3,-1.3],[3.1,5.6,1.1,-3.1,-0.7,0.5]],"v":[0.87,0.43,0.48,1.0],"w":[0.0,0.0,1.0,1.0]},"media":{"t":[-20.0,129.4,182.4,215.0,280.0],"c":[[-38.3,9.2,4.4,1.0,1.2,1.3,-0.1,-1.5],[-47.2,-1.3,-1.4,0.9,0.7,0.2,-0.0,0.2],[-14.6,-15.6,-7.8,9.5,1.1,0.1,1.9,0.8],[-2.3,-3.1,2.3,2.6,2.6,1.1,1.0,0.6],[1.2,1.5,-1.2,-1.4,-1.4,-0.5,-0.4,-0.2]],"v":[0.84,0.3,0.2,0.94,0.98],"w":[0.0,0.0,0.75,1.0,1.0]}},"m":{"classe":"nasais (m n ɲ ŋ)","surto":false,"af":false,"real":{"t":[-20.0,8.3,41.6,55.0,136.7],"c":[[-28.4,22.4,4.0,-3.6,-2.0,-1.0,-1.2,-0.8],[-35.1,15.3,6.1,0.4,0.5,2.0,1.4,-0.3],[-32.3,17.2,3.9,0.1,2.6,1.9,-0.2,0.3],[0.6,1.4,1.1,-0.4,-1.8,-1.1,0.6,0.6],[-2.2,-3.4,-0.8,1.6,2.7,2.0,0.4,-0.3]],"v":[0.51,0.64,0.78,0.62,0.7],"w":[0.0,0.0,0.0,1.0,1.0]},"curto":{"t":[-20.0,40.0,56.6,136.7],"c":[[-31.9,18.5,5.7,-1.8,-1.8,0.2],[-34.3,16.1,4.7,0.8,2.7,2.5],[1.7,1.3,0.9,-0.6,-1.9,-1.3],[-2.8,-3.4,-0.7,1.8,2.8,2.1]],"v":[0.51,0.78,0.61,0.7],"w":[0.0,0.0,1.0,1.0]},"media":{"t":[-20.0,9.6,47.9,63.2,145.1],"c":[[-28.4,21.0,2.7,-1.3,1.4,0.2,-1.5,-1.4],[-33.4,16.6,5.3,0.6,1.5,1.7,0.2,-0.6],[-32.8,16.6,3.9,0.4,2.7,2.4,0.2,-0.2],[-0.5,0.8,2.4,0.5,-1.3,-0.7,-0.1,-0.2],[-2.0,-2.9,-0.6,0.9,1.2,1.1,0.8,0.3]],"v":[0.74,0.6,0.93,0.62,0.71],"w":[0.0,0.0,0.0,1.0,1.0]}},"n":{"classe":"nasais (m n ɲ ŋ)","surto":false,"af":false,"real":{"t":[-20.0,39.3,51.9,83.4,133.4],"c":[[-30.9,17.9,3.1,-0.3,1.7,2.6,0.9,-2.3],[-34.5,14.7,3.7,0.2,2.3,2.5,0.9,-0.4],[-2.9,-1.9,1.6,0.3,0.8,2.3,1.2,-0.0],[-0.6,-0.5,0.6,0.4,-0.1,0.4,0.1,-0.2],[-1.1,-0.6,0.2,-0.2,0.4,-0.1,-0.4,0.2]],"v":[0.7,0.96,0.53,0.9,0.91],"w":[0.0,0.0,1.0,1.0,1.0]},"curto":{"t":[-20.0,39.3,51.9,133.4],"c":[[-30.8,18.0,3.1,-0.3,1.6,2.6],[-34.5,14.6,3.7,0.1,2.3,2.5],[-2.3,-1.6,1.5,0.4,0.5,1.9],[-0.3,-0.2,-0.0,-0.1,0.1,-0.6]],"v":[0.7,0.95,0.61,1.0],"w":[0.0,0.0,1.0,1.0]},"media":{"t":[-20.0,37.6,49.6,81.1,131.2],"c":[[-31.0,18.4,3.3,-0.8,2.0,1.8,-0.9,-1.9],[-33.3,16.2,4.7,0.8,1.9,2.3,0.9,-0.7],[-0.5,-0.2,0.5,-0.0,-0.0,0.9,1.0,0.0],[0.7,1.1,0.5,-0.3,-0.6,-0.3,-0.1,-0.2],[-2.6,-3.4,-0.2,1.2,1.0,0.8,0.8,0.6]],"v":[0.64,0.85,0.64,0.88,0.64],"w":[0.0,0.0,1.0,1.0,1.0]}},"ɲ":{"classe":"nasais (m n ɲ ŋ)","surto":false,"af":false,"real":{"t":[-20.0,24.6,61.6,81.3,163.7],"c":[[-31.6,14.8,1.8,5.2,7.1,2.1,-1.8,-3.8],[-34.3,15.5,5.5,1.8,2.4,1.4,0.1,0.1],[-33.6,14.1,3.0,3.5,5.2,1.4,-1.9,-2.5],[0.3,-1.6,-1.8,2.4,3.7,1.1,-1.0,-2.2],[-0.7,-0.1,1.1,-0.2,-1.6,-1.1,0.3,1.0]],"v":[0.78,0.95,0.77,0.66,0.86],"w":[0.0,0.0,0.0,1.0,1.0]},"curto":{"t":[-20.0,56.6,83.7,163.7],"c":[[-31.5,15.2,3.4,3.7,5.0,1.9],[-35.8,15.1,4.7,2.5,3.6,1.3],[0.7,-1.6,-2.2,2.5,3.9,1.1],[-0.9,-0.1,1.3,-0.3,-1.8,-1.1]],"v":[0.88,0.86,0.65,0.87],"w":[0.0,0.0,1.0,1.0]},"media":{"t":[-20.0,26.5,66.1,87.3,169.9],"c":[[-26.3,19.5,-1.1,1.7,5.0,1.3,-0.9,-2.3],[-33.5,16.2,6.0,3.2,2.9,1.0,-0.2,-0.3],[-32.0,15.7,3.0,3.4,5.0,1.6,-1.3,-1.7],[0.8,0.0,-0.8,1.2,2.3,0.9,-1.1,-1.8],[-2.2,-1.7,1.2,0.0,-1.1,-0.3,0.8,1.1]],"v":[0.7,0.88,0.82,0.8,0.69],"w":[0.0,0.0,0.0,1.0,1.0]}},"ŋ":{"classe":"nasais (m n ɲ ŋ)","surto":false,"af":false,"real":{"t":[-20.0,42.5,56.0,97.7,137.7],"c":[[-32.1,18.3,5.3,-0.3,0.6,0.8,-0.9,-1.3],[-31.1,17.1,1.1,-0.9,3.4,1.5,-2.5,-2.2],[-0.4,-1.1,0.3,2.2,0.2,-1.7,0.6,1.0],[2.0,1.9,-0.9,-1.0,-0.1,0.0,-0.5,-0.4],[-10.9,-10.8,5.4,7.1,1.4,0.9,2.9,1.6]],"v":[0.84,0.89,0.65,0.73,0.29],"w":[0.0,0.0,1.0,1.0,1.0]},"curto":{"t":[-20.0,42.5,56.0,137.7],"c":[[-32.0,18.5,5.2,-0.4,0.6,0.8],[-31.4,16.8,1.2,-0.7,3.5,1.5],[1.8,1.2,-0.8,0.5,-0.1,-1.6],[-6.6,-6.4,3.3,3.9,0.9,1.2]],"v":[0.84,0.88,0.72,0.44],"w":[0.0,0.0,1.0,1.0]},"media":{"t":[-20.0,44.2,58.4,100.1,140.2],"c":[[-29.8,19.8,4.2,0.5,1.3,-0.0,-1.2,-1.6],[-32.0,17.2,3.7,0.6,3.2,1.7,-1.8,-2.0],[-1.2,-0.4,1.9,1.0,-0.4,0.0,0.4,-0.2],[0.5,1.0,0.6,-0.2,-0.6,-0.3,-0.0,-0.1],[-4.0,-5.5,-1.2,1.3,1.8,1.8,1.3,0.7]],"v":[0.83,0.91,0.74,0.78,0.43],"w":[0.0,0.0,1.0,1.0,1.0]}},"l":{"classe":"laterais (l ʎ)","surto":false,"af":false,"real":{"t":[-20.0,22.2,29.2,55.1,110.1],"c":[[-29.7,19.0,1.2,-1.7,3.0,2.4,-0.9,-1.5],[-31.1,19.6,4.4,-2.7,-0.4,2.0,0.6,-1.0],[0.6,1.0,-0.6,-2.2,-0.4,2.9,2.3,-1.0],[1.4,1.4,-0.9,-1.4,-0.5,0.1,-0.0,-0.2],[-3.2,-3.2,1.9,3.0,1.0,-0.0,0.2,0.1]],"v":[0.66,0.85,0.81,0.96,0.71],"w":[0.0,0.0,1.0,1.0,1.0]},"curto":{"t":[-20.0,22.2,29.2,110.1],"c":[[-29.6,19.0,1.1,-1.8,3.0,2.3],[-31.2,19.5,4.4,-2.7,-0.3,2.1],[1.4,1.7,-1.0,-2.5,-0.6,2.2],[-2.3,-2.4,1.4,2.6,0.7,-0.8]],"v":[0.67,0.84,0.88,0.78],"w":[0.0,0.0,1.0,1.0]},"media":{"t":[-20.0,35.1,46.3,72.7,127.7],"c":[[-28.5,21.0,2.2,-2.2,1.4,1.3,-0.7,-1.1],[-31.4,18.6,3.9,-1.0,2.5,3.6,0.8,-0.8],[0.7,1.3,0.3,-0.9,-0.5,0.8,0.6,-0.2],[1.3,1.8,0.3,-0.5,-0.3,0.0,-0.1,-0.4],[-3.9,-4.9,-0.0,1.3,0.3,0.1,0.8,0.8]],"v":[0.61,0.8,0.67,0.84,0.49],"w":[0.0,0.0,1.0,1.0,1.0]}},"ʎ":{"classe":"laterais (l ʎ)","surto":false,"af":false,"real":{"t":[-20.0,30.8,51.3,67.7,149.7],"c":[[-25.5,21.4,-1.3,-2.0,1.2,-0.4,0.3,-1.4],[-36.4,11.2,3.3,3.9,5.7,3.1,0.7,-1.0],[-34.3,12.3,1.2,3.2,5.9,2.4,0.4,-0.2],[2.0,-0.7,-3.4,2.0,3.4,0.3,-0.6,-0.9],[-3.6,-1.5,3.6,-0.0,-1.7,0.2,0.2,0.5]],"v":[0.53,0.64,0.78,0.68,0.82],"w":[0.0,0.0,0.0,1.0,1.0]},"curto":{"t":[-20.0,43.1,74.7,149.7],"c":[[-25.5,19.8,-0.5,-1.3,1.5,0.1],[-38.8,11.3,3.1,4.2,6.4,3.2],[4.4,-0.6,-3.8,1.4,2.8,-0.1],[-5.0,-1.7,4.1,0.2,-1.5,0.4]],"v":[0.5,0.72,0.69,0.82],"w":[0.0,0.0,1.0,1.0]},"media":{"t":[-20.0,31.1,51.9,68.5,150.6],"c":[[-26.4,20.4,-1.2,-0.4,4.8,2.0,-0.3,-1.3],[-37.1,10.3,2.5,3.0,6.8,4.7,-0.2,-1.3],[-33.0,12.9,-0.8,1.9,7.2,3.9,-0.5,-1.4],[0.7,0.0,-1.1,0.7,2.5,1.8,-0.1,-1.1],[-2.5,-2.0,1.4,0.4,-1.3,-0.7,0.3,0.7]],"v":[0.67,0.62,0.59,0.76,0.65],"w":[0.0,0.0,0.0,1.0,1.0]}},"ɾ":{"classe":"erres (ɾ r ʁ)","surto":false,"af":false,"real":{"t":[-20.0,22.1,29.2,55.0,110.0],"c":[[-30.8,18.9,3.9,-1.6,-1.0,0.4,0.6,-2.1],[-33.3,15.5,2.5,-0.7,2.6,2.8,0.3,-1.2],[-1.0,-2.8,-2.4,0.1,1.2,1.1,0.6,0.0],[1.8,1.7,-0.5,-0.5,-0.5,-0.7,-0.3,-0.2],[-6.3,-6.1,3.0,2.9,-0.3,0.7,2.1,0.5]],"v":[0.88,0.58,0.81,0.95,0.64],"w":[0.0,0.0,1.0,1.0,1.0]},"curto":{"t":[-20.0,22.1,29.2,110.0],"c":[[-30.6,19.1,3.9,-1.7,-1.0,0.3],[-33.4,15.2,2.5,-0.6,2.7,2.9],[0.7,-0.7,-2.3,-0.5,0.7,0.4],[-4.4,-3.7,3.1,2.3,-0.9,0.0]],"v":[0.89,0.58,0.89,0.72],"w":[0.0,0.0,1.0,1.0]},"media":{"t":[-20.0,25.2,33.2,59.2,114.2],"c":[[-31.2,17.7,2.0,-1.8,1.7,1.6,-0.7,-1.2],[-32.9,16.9,3.7,-2.0,0.4,2.8,1.7,-0.6],[-0.9,-0.3,1.0,-0.5,-0.9,0.9,1.4,-0.1],[0.5,1.0,0.8,-0.2,-0.7,-0.2,0.1,-0.3],[-4.8,-5.8,0.4,2.3,0.9,0.3,0.4,0.2]],"v":[0.62,0.5,0.67,0.84,0.62],"w":[0.0,0.0,1.0,1.0,1.0]}},"r":{"classe":"erres (ɾ r ʁ)","surto":false,"af":false,"real":{"t":[-20.0,6.0,50.0,66.0,148.1],"c":[[-30.9,21.0,6.3,-3.6,-4.5,-1.2,1.6,2.0],[-34.2,13.8,1.1,-2.6,-0.0,1.0,0.6,0.3],[-32.4,18.4,5.4,-2.1,-2.8,-1.1,0.9,1.0],[-0.1,0.4,0.3,-1.0,-1.6,-1.3,0.4,1.9],[-4.4,-4.7,1.8,3.4,2.2,1.3,-0.4,-1.7]],"v":[0.53,0.16,0.95,0.78,0.59],"w":[0.0,0.0,0.0,1.0,1.0]},"curto":{"t":[-20.0,48.0,68.0,148.1],"c":[[-32.8,15.7,2.3,-3.2,-1.3,0.6],[-33.6,17.1,4.2,-2.0,-1.9,-0.6],[0.8,0.3,0.5,-0.9,-1.7,-1.3],[-4.9,-4.7,1.7,3.5,2.3,1.3]],"v":[0.09,0.81,0.8,0.58],"w":[0.0,0.0,1.0,1.0]},"media":{"t":[-20.0,6.0,50.0,66.0,148.1],"c":[[-30.2,20.6,5.1,-1.6,-0.9,-0.8,-1.1,-0.6],[-34.7,13.9,2.6,-1.5,0.2,1.2,0.9,0.6],[-31.9,17.4,2.7,-2.5,-0.4,1.0,1.2,0.8],[0.3,1.2,1.1,-0.8,-1.9,-0.4,1.2,0.7],[-4.4,-5.6,0.1,2.5,1.4,0.0,-0.4,0.0]],"v":[0.81,0.28,0.45,0.7,0.6],"w":[0.0,0.0,0.0,1.0,1.0]}},"ʁ":{"classe":"erres (ɾ r ʁ)","surto":false,"af":false,"real":{"t":[-20.0,45.8,60.5,87.3,142.3],"c":[[-32.3,13.9,1.8,-0.1,-0.3,0.3,0.7,1.4],[-34.4,10.4,1.8,2.6,1.5,0.4,0.7,1.9],[-1.9,-3.2,-0.5,2.3,2.5,2.6,1.3,-1.2],[-0.8,-0.1,1.5,-0.5,-0.9,1.1,0.9,-0.8],[0.5,0.3,-1.0,0.2,0.2,-0.8,-0.0,0.2]],"v":[0.82,0.92,0.77,0.98,0.92],"w":[0.0,0.0,1.0,1.0,1.0]},"curto":{"t":[-20.0,45.8,60.5,142.3],"c":[[-32.3,14.0,1.8,-0.2,-0.4,0.3],[-34.5,10.4,1.7,2.7,1.6,0.4],[-1.8,-2.4,0.3,1.5,1.4,2.5],[0.6,1.1,-0.1,-0.7,-0.9,-0.9]],"v":[0.83,0.92,0.84,0.99],"w":[0.0,0.0,1.0,1.0]},"media":{"t":[-20.0,48.5,64.0,91.0,146.0],"c":[[-29.1,15.4,0.6,0.1,-0.3,-0.1,-0.6,0.9],[-34.8,11.6,2.4,1.6,1.3,0.6,0.3,0.9],[-2.4,-2.5,0.5,0.9,0.5,0.9,1.0,0.2],[0.1,0.3,0.2,-0.1,-0.3,-0.1,0.1,-0.1],[-0.6,-0.7,0.1,0.3,0.3,0.2,0.1,0.1]],"v":[0.79,0.7,0.79,0.96,0.93],"w":[0.0,0.0,1.0,1.0,1.0]}},"j":{"classe":"semivogais (j w)","surto":false,"af":false,"real":{"t":[-20.0,6.4,32.1,42.4,123.6],"c":[[-42.1,1.5,-4.0,-1.8,3.5,3.1,-0.0,-0.7],[-29.8,16.3,-0.2,2.2,6.3,3.9,0.7,-2.6],[-29.2,19.1,-0.5,-2.6,5.6,4.7,-1.6,-3.0],[2.4,1.0,-3.8,-1.7,3.5,4.4,1.5,-1.1],[-2.7,-1.9,2.8,2.8,-0.0,-2.1,-2.3,-0.6]],"v":[0.09,0.6,0.89,0.69,0.5],"w":[0.0,0.0,0.0,1.0,1.0]},"curto":{"t":[-20.0,32.1,42.4,123.6],"c":[[-37.4,6.4,-2.3,1.9,4.9,3.1],[-27.4,20.9,0.2,-1.2,6.1,4.7],[2.1,0.7,-3.9,-2.0,3.4,4.4],[-2.5,-1.8,2.9,2.9,-0.0,-2.1]],"v":[0.17,0.92,0.69,0.5],"w":[0.0,0.0,1.0,1.0]},"media":{"t":[-20.0,6.4,32.0,42.3,123.6],"c":[[-32.9,8.8,-7.1,-0.5,4.9,1.5,0.5,-0.2],[-30.3,16.3,-0.5,1.1,6.8,4.3,0.2,-1.7],[-27.7,18.9,-1.1,0.3,6.3,3.9,0.0,-2.2],[2.1,1.4,-1.8,-0.3,2.1,1.7,0.2,-0.8],[-2.9,-2.6,1.6,1.1,-0.8,-0.5,0.3,0.4]],"v":[0.32,0.58,0.77,0.74,0.71],"w":[0.0,0.0,0.0,1.0,1.0]}},"w":{"classe":"semivogais (j w)","surto":false,"af":false,"real":{"t":[-20.0,44.4,58.6,90.3,140.4],"c":[[-30.1,18.7,3.7,1.6,1.5,-2.1,-3.4,-1.7],[-31.0,18.4,4.7,2.0,1.5,-3.2,-5.6,-2.8],[-0.2,0.2,1.1,0.9,0.1,-0.3,-0.2,-0.0],[0.1,-0.0,-0.4,-0.3,-0.3,-0.3,0.0,0.2],[-0.7,-0.7,0.6,0.6,0.3,0.3,0.0,-0.4]],"v":[0.83,0.97,0.77,0.95,0.98],"w":[0.0,0.0,1.0,1.0,1.0]},"curto":{"t":[-20.0,44.4,58.6,140.4],"c":[[-30.0,18.7,3.7,1.6,1.5,-2.1],[-31.0,18.4,4.8,2.0,1.5,-3.2],[0.0,0.3,0.6,0.5,-0.0,-0.4],[-0.5,-0.6,-0.0,0.1,0.0,0.1]],"v":[0.83,0.97,0.8,1.0],"w":[0.0,0.0,1.0,1.0]},"media":{"t":[-20.0,39.5,52.2,83.7,133.7],"c":[[-30.0,19.7,4.3,1.1,2.6,-0.5,-3.2,-1.6],[-30.9,19.6,6.4,2.7,2.7,-1.4,-4.5,-2.2],[-0.0,1.5,3.0,1.4,-0.9,-1.6,-1.3,-0.6],[0.5,1.1,1.0,0.1,-0.6,-0.5,-0.2,-0.1],[-3.7,-5.0,-1.0,0.7,0.9,1.6,1.6,0.4]],"v":[0.82,0.9,0.85,0.7,0.45],"w":[0.0,0.0,1.0,1.0,1.0]}}};
const CONS_F={"p":{"classe":"plosivas surdas (p t k)","surto":true,"af":false,"real":{"t":[-20.0,50.0,74.0,77.7,158.1],"c":[[-33.7,16.6,5.7,1.1,2.0,0.9,-2.1,-2.7],[-46.6,-2.7,0.3,2.3,1.1,0.4,0.3,0.2],[-31.4,18.2,4.0,-1.4,-1.6,-1.7,-1.3,0.6],[-2.4,1.3,2.5,0.2,-0.5,-0.2,0.1,0.2],[2.5,-0.5,-3.3,-1.1,0.1,-0.1,-0.4,0.4]],"v":[0.92,0.41,0.53,0.86,1.0],"w":[0.0,0.0,0.12,1.0,1.0],"tb":60.0,"cl":-10.4}},"t":{"classe":"plosivas surdas (p t k)","surto":true,"af":false,"real":{"t":[-20.0,40.0,62.0,69.0,150.1],"c":[[-36.5,13.0,8.0,5.9,4.8,1.7,-2.5,-3.2],[-45.2,-0.2,0.1,0.7,0.4,1.0,1.4,1.5],[-31.7,11.2,1.7,-0.1,1.4,2.1,-1.7,-0.6],[-0.1,0.9,1.6,-2.2,-1.9,-0.3,-0.7,-0.2],[-0.2,-0.9,0.2,1.7,0.7,-0.6,-0.8,0.1]],"v":[0.91,0.09,0.49,0.87,0.98],"w":[0.0,0.0,0.12,1.0,1.0],"tb":48.0,"cl":-9.4}},"k":{"classe":"plosivas surdas (p t k)","surto":true,"af":false,"real":{"t":[-20.0,28.0,67.0,90.0,170.1],"c":[[-33.1,16.1,6.3,1.6,2.5,3.8,-0.3,-1.5],[-45.5,0.5,1.7,2.0,1.0,-0.0,0.1,0.2],[-39.1,1.8,-3.1,-1.5,-0.2,2.7,0.2,-0.4],[-1.6,-2.0,4.9,3.2,0.5,0.6,0.2,-1.1],[-2.0,0.1,0.9,0.1,-0.8,1.1,1.2,-0.1]],"v":[0.97,0.59,0.2,0.95,0.96],"w":[0.0,0.0,0.0,1.0,1.0],"tb":56.0,"cl":-8.3}},"b":{"classe":"plosivas sonoras (b d g)","surto":true,"af":false,"real":{"t":[-20.0,23.3,44.0,49.0,129.1],"c":[[-38.1,12.1,7.0,2.3,0.1,0.2,1.1,1.2],[-39.7,8.9,7.2,4.4,2.1,1.5,1.7,1.4],[-32.8,19.7,4.6,-4.0,-4.9,-4.1,-2.9,-0.3],[-2.9,0.0,2.3,0.0,-2.2,-1.2,0.1,0.2],[0.3,-0.3,0.9,1.3,1.1,0.6,-0.5,-1.4]],"v":[1.0,0.69,0.66,0.9,0.9],"w":[0.0,0.0,0.0,1.0,1.0],"tb":31.0,"cl":-5.0}},"d":{"classe":"plosivas sonoras (b d g)","surto":true,"af":false,"real":{"t":[-20.0,14.0,35.0,39.0,119.0],"c":[[-34.5,17.1,8.0,2.2,2.3,2.6,0.7,-1.8],[-38.8,10.1,7.6,5.6,3.0,2.2,1.3,-0.4],[-26.9,18.7,0.5,-1.2,-0.8,-0.8,-2.1,-0.9],[1.1,-2.0,0.7,2.0,-0.4,0.1,-1.0,0.4],[-3.0,-1.2,0.7,0.3,1.3,0.1,0.2,-0.2]],"v":[1.0,0.66,0.67,0.88,0.99],"w":[0.0,0.0,0.12,1.0,1.0],"tb":21.0,"cl":0.6}},"g":{"classe":"plosivas sonoras (b d g)","surto":true,"af":false,"real":{"t":[-20.0,16.0,37.0,42.0,122.0],"c":[[-40.9,8.4,6.4,3.7,1.1,-0.3,-0.5,-0.7],[-39.4,8.5,6.0,3.3,1.7,0.6,-0.7,-1.0],[-33.8,16.2,3.0,-2.3,-2.5,-2.5,-1.4,-0.1],[-2.0,-1.7,0.8,3.0,0.8,-1.8,-0.4,0.4],[-0.9,-0.6,0.4,-0.5,-0.7,0.7,0.2,-0.4]],"v":[1.0,0.77,0.89,0.87,1.0],"w":[0.0,0.0,0.0,1.0,1.0],"tb":24.0,"cl":-9.9}},"β":{"classe":"β ð ɣ","surto":false,"af":false,"real":{"t":[-20.0,24.7,44.1,58.3,140.1],"c":[[-27.7,19.6,0.0,-3.3,1.0,1.5,-3.1,-2.9],[-40.6,9.4,7.9,4.2,1.5,0.9,1.8,1.4],[-36.2,14.6,7.6,1.6,-1.1,-0.9,0.0,0.8],[0.1,1.4,0.8,0.2,-1.0,-1.1,-0.1,-0.3],[-1.0,-1.4,0.9,1.1,0.4,0.9,0.1,-0.6]],"v":[0.96,0.86,0.67,0.88,0.99],"w":[0.0,0.0,0.0,1.0,1.0]}},"ð":{"classe":"β ð ɣ","surto":false,"af":false,"real":{"t":[-20.0,19.1,36.8,48.6,130.1],"c":[[-31.2,15.1,0.3,2.7,6.5,2.0,-2.8,-2.5],[-38.1,9.8,2.9,1.2,3.7,4.1,2.3,0.7],[-31.4,16.9,1.5,-0.6,2.5,0.6,-1.8,-1.8],[0.9,0.7,-0.0,-0.7,-0.7,-0.7,-0.2,0.8],[-1.8,-1.9,0.7,1.2,1.2,1.5,0.8,-0.4]],"v":[1.0,0.75,0.8,1.0,0.91],"w":[0.0,0.0,0.0,1.0,1.0]}},"ɣ":{"classe":"β ð ɣ","surto":false,"af":false,"real":{"t":[-20.0,26.8,47.8,63.1,145.1],"c":[[-30.5,18.3,2.6,-3.5,-1.2,0.2,-1.2,-0.3],[-38.8,9.5,4.3,1.8,2.7,3.3,1.3,-1.2],[-33.1,15.2,2.6,-0.3,1.0,-0.3,-0.9,-0.5],[-0.1,-0.7,-0.3,1.1,1.7,0.4,-1.1,-1.0],[-1.7,-0.4,2.1,0.9,-1.0,-0.6,0.8,0.4]],"v":[0.97,0.84,0.85,1.0,0.92],"w":[0.0,0.0,0.0,1.0,1.0]}},"f":{"classe":"fricativas surdas (f θ s ʃ)","surto":false,"af":false,"real":{"t":[-20.0,34.4,66.2,95.0,170.1],"c":[[-32.6,20.4,8.4,1.6,0.2,1.4,-0.8,0.8],[-34.4,-6.6,-2.8,3.0,-0.9,3.5,-2.9,1.2],[-36.4,-4.2,-3.6,1.9,-0.5,2.5,-0.9,1.2],[0.6,-2.3,3.7,3.9,1.2,-0.2,0.7,-0.7],[-1.7,0.8,-0.5,-0.7,-0.6,0.1,-0.4,-0.2]],"v":[1.0,0.15,0.17,0.95,0.94],"w":[0.0,0.0,0.0,1.0,1.0]}},"v":{"classe":"fricativas sonoras (v z ʒ)","surto":false,"af":false,"real":{"t":[-20.0,51.5,68.0,90.1,150.1],"c":[[-35.0,11.0,-0.6,1.4,4.0,0.5,-3.2,-1.8],[-43.9,3.3,6.8,4.2,3.1,2.7,2.6,1.2],[-7.1,-2.9,6.3,1.9,0.0,4.7,3.0,-2.4],[1.4,1.7,1.0,-1.4,0.1,2.0,-0.0,-0.1],[-2.2,-2.2,0.1,1.9,-0.2,-2.1,-0.3,-0.3]],"v":[0.92,0.99,0.78,1.0,0.93],"w":[0.0,0.0,1.0,1.0,1.0]}},"θ":{"classe":"fricativas surdas (f θ s ʃ)","surto":false,"af":false,"real":{"t":[-20.0,29.4,73.6,105.0,180.1],"c":[[-30.5,20.6,6.1,2.4,2.6,1.6,-2.3,-2.1],[-40.8,-2.4,1.9,2.4,0.1,2.5,-1.5,0.4],[-39.0,-4.5,-3.5,1.1,-1.2,2.0,0.4,1.5],[-0.1,-3.9,2.6,2.4,0.0,1.1,0.1,-0.2],[-0.8,1.5,0.0,0.0,-0.4,-1.5,-0.5,0.4]],"v":[1.0,0.23,0.12,0.96,0.96],"w":[0.0,0.0,0.0,1.0,1.0]}},"s":{"classe":"fricativas surdas (f θ s ʃ)","surto":false,"af":false,"real":{"t":[-20.0,35.3,70.6,105.0,180.1],"c":[[-32.9,16.2,4.5,5.5,5.0,-0.5,-1.0,-0.7],[-32.4,-11.1,-5.9,11.0,-2.8,3.7,0.2,1.7],[-36.0,-7.3,-7.4,6.5,-3.5,0.5,0.8,-1.0],[-2.6,-2.8,6.3,3.1,0.3,1.2,-0.0,-0.6],[0.3,0.9,-1.9,-0.4,0.3,-1.1,-0.0,0.4]],"v":[1.0,0.13,0.16,0.88,1.0],"w":[0.0,0.0,0.0,1.0,1.0]}},"z":{"classe":"fricativas sonoras (v z ʒ)","surto":false,"af":false,"real":{"t":[-20.0,22.1,29.2,55.0,110.0],"c":[[-39.9,5.1,0.9,0.9,2.1,1.3,0.0,-0.4],[-34.9,-4.1,-1.9,6.8,0.1,0.3,-0.8,3.0],[-7.9,6.1,2.3,2.7,0.9,-1.4,0.5,-0.3],[0.5,-1.5,2.5,1.4,-0.3,0.7,1.4,-0.0],[-1.6,2.1,-2.5,-1.6,-0.1,-1.0,-1.6,-0.2]],"v":[0.37,0.16,0.15,0.18,0.2],"w":[0.0,0.0,1.0,1.0,1.0]}},"ʃ":{"classe":"fricativas surdas (f θ s ʃ)","surto":false,"af":false,"real":{"t":[-20.0,40.6,81.2,120.0,195.1],"c":[[-32.4,18.2,3.3,2.3,5.1,0.4,-2.3,-3.2],[-33.9,-10.2,-5.1,12.9,-2.0,1.0,0.7,2.3],[-37.3,-7.7,-7.0,7.4,-1.0,-0.3,-0.7,-1.0],[0.2,-2.2,2.6,1.6,1.2,0.7,-0.8,0.0],[-3.5,-1.1,1.5,0.9,-0.1,0.3,0.9,0.0]],"v":[1.0,0.19,0.18,0.94,0.9],"w":[0.0,0.0,0.0,1.0,1.0]}},"ʒ":{"classe":"fricativas sonoras (v z ʒ)","surto":false,"af":false,"real":{"t":[-20.0,47.9,63.2,90.1,145.1],"c":[[-47.0,3.2,3.2,-2.1,0.9,0.1,-0.6,-0.0],[-34.1,1.5,-2.1,13.3,4.4,0.5,2.8,1.1],[-8.2,-9.2,3.9,11.2,0.5,1.9,6.8,-2.3],[-1.7,0.7,2.0,1.1,1.2,1.2,-0.7,-1.1],[0.0,-0.9,-0.7,-1.2,-1.5,-1.0,0.6,0.3]],"v":[0.64,0.63,0.73,0.9,0.92],"w":[0.0,0.0,1.0,1.0,1.0]}},"ts":{"classe":"africadas (ts tʃ dʒ)","surto":false,"af":true,"real":{"t":[-20.0,70.6,153.0,215.0,280.0],"c":[[-32.1,15.7,1.3,-0.8,4.8,3.2,-3.1,-4.4],[-33.5,17.4,5.2,2.8,3.9,1.1,-4.7,-6.1],[-33.0,-16.4,-0.1,7.5,-6.1,3.7,1.7,1.4],[3.0,2.1,7.0,5.3,2.2,0.8,1.6,-0.5],[4.5,8.1,1.8,0.3,0.0,-0.4,-0.1,1.6]],"v":[0.96,1.0,0.0,0.99,1.0],"w":[0.0,0.0,0.12,1.0,1.0]}},"tʃ":{"classe":"africadas (ts tʃ dʒ)","surto":false,"af":true,"real":{"t":[-20.0,35.3,84.7,125.0,200.1],"c":[[-31.1,14.7,5.3,7.1,4.0,1.2,-4.3,-5.0],[-46.3,2.7,3.8,1.1,1.2,0.9,1.4,0.7],[-31.7,-7.8,-7.3,6.7,-4.6,0.5,-1.9,-0.3],[-2.6,-5.5,0.1,2.2,2.1,0.1,-0.5,-0.3],[-2.2,-0.1,1.8,0.4,-0.4,-0.7,-0.5,0.4]],"v":[0.96,0.55,0.03,0.63,0.98],"w":[0.0,0.0,0.0,1.0,1.0]}},"dʒ":{"classe":"africadas (ts tʃ dʒ)","surto":false,"af":true,"real":{"t":[-20.0,129.4,182.4,210.0,280.0],"c":[[-41.5,4.1,3.6,2.6,1.0,0.3,-0.1,-1.1],[-47.6,0.3,-1.0,-1.5,0.1,0.0,-0.5,0.0],[-14.9,-18.7,-7.0,12.5,-0.0,0.3,2.1,1.2],[-4.4,-3.6,3.1,4.1,3.1,0.7,3.1,-0.8],[1.6,1.2,-1.2,-1.6,-1.5,-0.1,-1.1,-0.1]],"v":[1.0,0.43,0.1,0.99,0.96],"w":[0.0,0.0,0.75,1.0,1.0]}},"m":{"classe":"nasais (m n ɲ ŋ)","surto":false,"af":false,"real":{"t":[-20.0,16.5,51.5,68.0,150.1],"c":[[-33.2,18.4,9.2,3.1,-1.3,-4.3,-3.8,-0.9],[-35.2,15.3,7.2,2.5,1.7,2.2,2.5,2.1],[-34.7,16.0,7.0,1.6,1.3,3.0,3.6,2.4],[-1.8,0.8,3.6,1.6,-0.9,-3.6,-0.8,1.5],[0.5,-0.8,-1.2,0.1,0.7,1.4,-0.5,-1.2]],"v":[0.9,0.96,0.95,0.84,1.0],"w":[0.0,0.0,0.0,1.0,1.0]}},"n":{"classe":"nasais (m n ɲ ŋ)","surto":false,"af":false,"real":{"t":[-20.0,19.1,47.8,63.1,145.1],"c":[[-27.3,18.1,2.3,-1.4,0.0,0.6,-5.1,-1.9],[-36.9,13.9,7.4,3.6,3.7,3.8,2.8,-0.8],[-34.5,15.0,5.4,2.2,3.0,2.9,2.1,0.4],[2.2,-0.1,-2.1,-0.9,1.3,1.2,-0.8,-0.4],[-3.6,-2.1,2.9,2.7,0.6,-0.1,0.4,-0.2]],"v":[0.91,0.99,0.87,0.89,0.89],"w":[0.0,0.0,0.0,1.0,1.0]}},"ɲ":{"classe":"nasais (m n ɲ ŋ)","surto":false,"af":false,"real":{"t":[-20.0,37.2,84.6,111.7,195.1],"c":[[-22.3,17.3,0.1,-1.8,-0.2,0.1,-5.8,3.5],[-39.0,14.4,11.5,7.5,3.9,1.6,2.5,-0.4],[-27.0,13.5,2.5,2.8,2.2,0.5,-5.7,2.3],[2.3,-1.1,-0.4,2.3,1.8,-0.1,-3.2,-0.4],[-2.3,-0.3,1.5,-0.6,-1.4,0.1,1.6,0.3]],"v":[0.91,1.0,0.9,0.8,0.75],"w":[0.0,0.0,0.0,1.0,1.0]}},"ŋ":{"classe":"nasais (m n ɲ ŋ)","surto":false,"af":false,"real":{"t":[-20.0,47.8,63.1,105.0,145.1],"c":[[-30.1,17.8,3.2,0.7,-0.1,-3.1,-1.5,4.4],[-33.0,16.3,4.6,2.3,2.0,-0.5,0.9,1.9],[-1.9,-0.7,3.0,2.3,-0.1,-3.0,0.8,3.1],[1.0,0.4,-1.0,-0.8,-0.4,0.3,0.0,0.1],[-3.0,-1.2,2.6,1.5,1.2,0.3,-0.4,-1.5]],"v":[0.96,0.97,0.93,1.0,0.87],"w":[0.0,0.0,1.0,1.0,1.0]}},"l":{"classe":"laterais (l ʎ)","surto":false,"af":false,"real":{"t":[-20.0,55.2,72.8,110.0,155.1],"c":[[-27.8,19.4,1.3,-2.2,2.0,0.1,-3.9,-2.2],[-31.8,15.9,1.6,2.9,6.2,-0.1,-3.9,-0.3],[0.8,0.2,-0.3,0.9,0.7,-0.3,-1.2,-1.0],[0.8,0.0,-1.4,-0.6,0.5,0.3,0.2,0.5],[-2.1,-0.7,3.3,1.4,-1.3,-0.5,0.1,-0.4]],"v":[0.75,0.91,0.65,0.87,0.91],"w":[0.0,0.0,1.0,1.0,1.0]}},"ʎ":{"classe":"laterais (l ʎ)","surto":false,"af":false,"real":{"t":[-20.0,30.7,69.9,92.2,175.1],"c":[[-23.5,19.5,-3.6,-2.9,2.8,-1.5,-5.8,0.2],[-40.0,7.8,5.2,5.0,5.0,2.9,-0.1,-1.1],[-26.4,14.6,-3.7,1.7,5.9,-0.5,-5.8,-0.0],[0.9,0.4,-2.3,0.8,1.1,-1.6,-0.8,-1.3],[-2.0,-1.0,2.0,0.1,-0.1,1.5,0.9,0.6]],"v":[0.87,0.76,0.91,0.98,0.93],"w":[0.0,0.0,0.0,1.0,1.0]}},"ɾ":{"classe":"erres (ɾ r ʁ)","surto":false,"af":false,"real":{"t":[-20.0,25.2,33.1,43.7,125.0],"c":[[-28.8,17.3,0.8,-1.8,1.8,2.3,-4.2,-3.4],[-36.5,13.1,4.8,0.7,1.4,2.1,1.4,-0.9],[-30.1,19.0,2.2,-2.0,1.4,0.7,-2.3,-2.4],[1.3,-0.7,-1.5,0.9,3.0,3.3,-1.2,-2.4],[-1.9,0.5,3.0,1.4,-0.8,-3.3,-0.0,1.9]],"v":[0.93,0.78,0.96,0.96,0.89],"w":[0.0,0.0,0.0,1.0,1.0]}},"r":{"classe":"erres (ɾ r ʁ)","surto":false,"af":false,"real":{"t":[-20.0,13.2,66.2,87.4,170.1],"c":[[-25.7,20.7,-0.7,-4.8,-0.1,-0.3,-3.6,-1.7],[-33.8,15.7,3.5,-1.7,-0.5,-0.2,-1.2,-0.2],[-33.8,15.7,4.3,-1.0,-1.1,-1.0,-0.5,1.4],[-1.7,0.5,3.2,0.7,0.3,0.5,-0.5,-1.8],[0.4,-0.3,-1.0,-0.4,-0.1,0.1,0.4,0.8]],"v":[1.0,0.77,0.82,1.0,0.97],"w":[0.0,0.0,0.0,1.0,1.0]}},"ʁ":{"classe":"erres (ɾ r ʁ)","surto":false,"af":false,"real":{"t":[-20.0,48.0,63.3,85.2,145.3],"c":[[-32.2,13.1,0.4,1.6,0.8,-1.3,0.4,1.3],[-32.7,10.6,-1.9,1.1,1.9,0.2,1.4,4.0],[-3.8,-4.4,0.4,5.1,4.7,0.0,0.5,0.8],[-1.8,-0.9,2.7,1.2,-1.3,-0.0,1.4,0.9],[0.7,0.4,-1.2,-0.8,0.7,0.2,-1.0,-0.7]],"v":[0.68,0.65,0.84,0.91,0.99],"w":[0.0,0.0,1.0,1.0,1.0]}},"j":{"classe":"semivogais (j w)","surto":false,"af":false,"real":{"t":[-20.0,7.1,44.1,58.3,140.1],"c":[[-45.0,-2.2,-4.4,-0.1,2.6,0.3,-0.1,-1.0],[-32.2,13.2,3.6,6.6,7.1,2.2,-4.3,-1.3],[-26.3,16.6,-2.7,0.8,4.2,-0.1,-5.9,-1.6],[1.2,0.4,1.3,2.0,2.0,2.6,-3.3,-3.1],[-2.5,-1.6,0.0,-0.7,-1.4,-1.3,2.0,1.9]],"v":[0.16,0.89,0.89,1.0,0.61],"w":[0.0,0.0,0.0,1.0,1.0]}},"w":{"classe":"semivogais (j w)","surto":false,"af":false,"real":{"t":[-20.0,16.5,58.8,77.7,160.1],"c":[[-38.7,5.3,-0.7,1.9,2.2,0.9,-0.0,1.0],[-36.9,15.3,11.4,5.4,1.0,-1.0,-1.2,-0.0],[-33.2,18.0,7.7,1.5,-2.3,-4.9,-3.0,1.4],[-0.9,0.9,4.0,-0.0,-2.8,-2.8,-2.5,-0.1],[-1.3,-1.5,-0.4,1.7,2.2,1.7,1.0,-1.2]],"v":[0.44,1.0,0.88,0.87,0.93],"w":[0.0,0.0,0.0,1.0,1.0]}}};
// Fila de trechos a cantar, um por vez, fora da tela principal. Uma fila nova substitui a anterior.
let fila=[],ocupado=false;
onmessage=e=>{fila=e.data;if(!ocupado)proximo()};
function proximo(){
  const item=fila.shift();ocupado=!!item;if(!item)return;
  try{
    const voz=VOZES[item.voz],y=cantar(voz,voz.sexo==='f'?CONS_F:CONS,item.silabas,{},{semente:item.semente,rms:.1});
    postMessage({id:item.id,y},[y.buffer]);
  }catch(e){postMessage({id:item.id,erro:String(e&&e.message||e)})}
  setTimeout(proximo,0); // deixa chegar uma fila nova
}
