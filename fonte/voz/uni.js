// Sintetizador único: vogais (modelo fonte-filtro de vogal.js) + consoantes (diferença em 24 faixas sobre a vogal)
import {parametros, harmonicos, BORDAS_RUIDO, TETO} from './vogal.js';

export const SR = 48000, HOP = 128, NF = 512, NB = 24;
const mel = f => 2595*Math.log10(1+f/700), imel = m => 700*(10**(m/2595)-1);
export const ED = Array.from({length: 21}, (_, i) => imel(mel(80)+(mel(11000)-mel(80))*i/20)).concat([13000,15500,18000,20000]);
const CEN = ED.slice(0, NB).map((a, i) => Math.sqrt(a*ED[i+1])), BW = ED.slice(0, NB).map((a, i) => ED[i+1]-a);
const NQ = NF/2, DF = SR/NF, LN10_10 = Math.LN10/10;

// ---------- controles (todos com valor neutro; a interpretação é de quem usa) ----------
export const CONTROLES = {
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
export function prepara(cons, nome, qual = 'real') {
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
export function referencia(voz, vogal) {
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
function fft(re, im) {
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
export function cantar(voz, cons, silabas, ctl = {}, opc = {}) {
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
    re[0] = im[0] = re[NQ] = im[NQ] = 0; fft(re, im);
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
    fft(r, x); for (let i = 0; i < L; i++) { const m = i === 0 || i === L/2 ? 1 : i < L/2 ? 2 : 0; r[i] = r[i]/L*m; x[i] = 0; } fft(r, x);
    for (let q = 0; q < L; q++) { const e = Math.exp(r[q]), f = x[q]; r[q] = e*Math.cos(f); x[q] = -e*Math.sin(f); }
    fft(r, x); for (let i = 0; i < 192; i++) r[i] /= L;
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
export function alturaDe(s) { const m = /^([A-G])([#b]?)(-?\d)$/.exec(s); if (!m) return null; return 12*(+m[3]+1) + NOTA[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); }
// vogais em X-SAMPA: E O = é ó; e o = ê ô; com ~ são nasais
const VOGAL = ['6~','e~','i~','o~','u~','E','O','a','e','i','o','u'];
export function silaba(txt) {                                          // "lo", "kus", "nha": consoantes, vogal, consoantes finais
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
export function partitura(texto, transpor = 0) {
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
