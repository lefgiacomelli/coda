// Sintetizador da voz do repertório: porta para o navegador do sintetiza() feito em Python sobre gravações
// (soprano do VocalSet para as consoantes; vogais de coro). Vogal: filtro de 8 polos e 3 zeros sobre
// harmônicos, com ruído em faixas; consoantes: soantes, fricativas e oclusivas por números. Sem gravação.
export const SR = 44100, SALTO = 220, DT = SALTO/SR;
const NF = 512, HH = NF/2;
const mel = f => 2595*Math.log10(1 + f/700), imel = m => 700*(10**(m/2595) - 1);
const ED24 = Array.from({length: 21}, (_, i) => imel(mel(80) + (mel(11000) - mel(80))*i/20)).concat([13000, 15500, 18000, 20000]);
const CEN24 = ED24.slice(0, 24).map((a, i) => Math.sqrt(a*ED24[i+1]));
const MC = Array.from({length: 24}, (_, b) => Array.from({length: 8}, (_, k) => Math.cos(Math.PI*(b+.5)/24*k)));
const BR = [100,250,500,1000,2000,3000,4000,5000,7000,9000,12000,16000,20000];
const ms = t => Math.round(t*SR/1000);

export function sorteio(semente) {             // uniforme e normal, reproduzível (a conferência com o Python usa o mesmo)
  let s = semente >>> 0 || 1, guardado = null;
  const u = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s/4294967296; };
  const n = () => {
    if (guardado !== null) { const v = guardado; guardado = null; return v; }
    const r = Math.sqrt(-2*Math.log(u() + 1e-12)), a = 2*Math.PI*u(); guardado = r*Math.sin(a); return r*Math.cos(a);
  };
  return {u, n};
}

function interp(x, xs, ys) {                   // como numpy.interp (um ponto)
  const n = xs.length;
  if (x <= xs[0]) return ys[0];
  if (x >= xs[n-1]) return ys[n-1];
  let i = 0, j = n - 1;
  while (j - i > 1) { const m = (i + j) >> 1; if (xs[m] <= x) i = m; else j = m; }
  return ys[i] + (ys[j] - ys[i])*(x - xs[i])/(xs[j] - xs[i]);
}

const GIROS = {};                              // cossenos e senos por tamanho, calculados uma vez
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit;
    if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  const [cs, sn] = GIROS[n] ??= [0, 1].map(q => Float64Array.from({length: n/2}, (_, k) => q ? Math.sin(-2*Math.PI*k/n) : Math.cos(-2*Math.PI*k/n)));
  for (let len = 2; len <= n; len <<= 1) { const h = len >> 1, passo = n/len;
    for (let k = 0; k < h; k++) { const wr = cs[k*passo], wi = sn[k*passo];
      for (let i = k; i < n; i += len) { const j = i + h, vr = re[j]*wr - im[j]*wi, vi = re[j]*wi + im[j]*wr;
        re[j] = re[i] - vr; im[j] = im[i] - vi; re[i] += vr; im[i] += vi; } } }
}
// espectro de um sinal real (n pontos) espelhado -> sinal real
function inversa(re, im) { const n = re.length; for (let i = 0; i < n; i++) im[i] = -im[i]; fft(re, im); for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= -n; } }

function raias(ed) {                           // potência por faixa -> potência por raia
  return ed.slice(0, -1).map((a, j) => {
    const idx = [];
    for (let i = 0; i < HH; i++) { const f = i*SR/NF; if (f >= a && f < ed[j+1]) idx.push(i); }
    if (!idx.length) { const c = (a + ed[j+1])/2; let m = 0; for (let i = 1; i < HH; i++) if (Math.abs(i*SR/NF - c) < Math.abs(m*SR/NF - c)) m = i; idx.push(m); }
    return {idx, w: 1/idx.length};
  });
}
const MR = raias(BR), M24 = raias(ED24);
function espalha(M, pot) {                     // M @ pot
  const P = new Float64Array(HH);
  M.forEach((f, j) => { for (const i of f.idx) if (i) P[i] += f.w*pot[j]; });
  return P;
}

// os 27 números (8 polos, larguras, 3 zeros, larguras, 2 de inclinação, 3 da fonte) nos harmônicos até "teto"
function filtro(v, p, f0, teto) {
  const K = Math.floor(teto/f0), db = new Float64Array(K), ph = new Float64Array(K);
  for (let n = 0; n < K; n++) {
    const k = n + 1, f = k*f0; let re = 1, im = 0;
    for (let i = 0; i < 8; i++) { const F = p[i], b = p[8+i]/2, dr = b*b - (f-F)*(f+F), di = 2*b*f, g = (F*F + b*b)/(dr*dr + di*di);
      const nr = g*dr, ni = -g*di, t = re*nr - im*ni; im = re*ni + im*nr; re = t; }
    for (let i = 0; i < 3; i++) { const Z = p[16+i], b = p[19+i]/2, g = 1/(Z*Z + b*b), dr = g*(b*b - (f-Z)*(f+Z)), di = g*2*b*f;
      const t = re*dr - im*di; im = re*di + im*dr; re = t; }
    db[n] = 20*Math.log10(Math.hypot(re, im)) + p[22]*Math.log2(f/500) + p[23]*f/1000 + (k <= 3 ? p[23+k] : 0);
    ph[n] = Math.atan2(im, re) + v.fase_fonte[Math.min(k, 64) - 1];
  }
  for (let n = K - 1; n >= 0; n--) ph[n] -= (n+1)*ph[0];
  return {db, ph};
}

// a vogal perto de uma consoante desliza F1-F3 (equação de locus)
function transicao(v, p, conss, t) {
  const d = [0, 0, 0];
  for (const e of conss) {
    const dep = (t - e.b)*1000, ant = (e.a - t)*1000;
    const lado = dep >= 0 && dep < 100 ? 'cv' : ant >= 0 && ant < 100 ? 'vc' : null;
    const L = lado && v.locus[e.c + ' ' + lado];
    if (!L) continue;
    const g = Math.exp(-(lado === 'cv' ? dep : ant)/L.tau);
    for (let i = 0; i < 3; i++) d[i] += g*(L.P[i][0] - L.P[i][1]*(Math.log(p[i]) - Math.log(v.ref_hz[i])));
  }
  const q = Float64Array.from(p);
  for (let i = 0; i < 3; i++) q[i] *= Math.exp(Math.max(-.3, Math.min(.3, d[i])));
  return q;
}
function nivelCons(e, lado, m) {               // dB da vogal a m ms da consoante
  const v = e['niv_' + lado];
  if (!v) return 0;
  return interp(m, [10,20,30,45,60,80,100], v)*Math.min(1, Math.max(0, (100 - m)/20));
}

function faseMinima(dens) {                    // resposta de fase mínima com a densidade pedida (por faixa)
  const n = 2048, H = new Float64Array(n/2 + 1); let max = 0;
  for (let i = 0; i <= n/2; i++) { const f = i*SR/n; H[i] = f >= 80 && f <= 20000 ? Math.sqrt(interp(f, CEN24, dens)) : 0; if (H[i] > max) max = H[i]; }
  const re = new Float64Array(n), im = new Float64Array(n);
  for (let i = 0; i < n; i++) re[i] = Math.log(H[i <= n/2 ? i : n - i] + max*1e-3);
  inversa(re, im);
  for (let i = 0; i < n; i++) { re[i] *= i === 0 || i === n/2 ? 1 : i < n/2 ? 2 : 0; im[i] = 0; }
  fft(re, im);
  for (let i = 0; i < n; i++) { const a = Math.exp(re[i]), f = im[i]; re[i] = a*Math.cos(f); im[i] = a*Math.sin(f); }
  inversa(re, im);
  return re;
}
const BOR = [0,1,2,3,5,7,10,14,20,28,40,56,76];
function estouro(e, Pv, rng) {                 // o estouro de uma oclusiva: clique, envoltória e três espectros
  const pot = co => co.map(v => 10**(v/10)), vt = Math.min(e.vot + 4, 76), n = Math.max(Math.trunc(vt*SR/1000), 440), o = new Float64Array(n);
  const L = Math.trunc(.01*SR), h = faseMinima(pot(e.Ec)).slice(0, L);
  for (let i = 0; i < 88; i++) h[L - 88 + i] *= 1 - i/87;
  let s = 0; for (const x of h) s += x*x;
  const g0 = Math.sqrt(10**(e.cl/10)*Pv*(e.jan ?? ms(1))/s);
  for (let i = 0; i < L; i++) o[i] += h[i]*g0;
  const z = ['E1', 'E2'].map(c => {
    const imp = faseMinima(pot(e[c])), x = new Float64Array(n + 1024), y = new Float64Array(n);
    for (let i = 0; i < x.length; i++) x[i] = rng.n();
    let m = 0;
    for (let i = 0; i < n; i++) { let a = 0; for (let k = 0; k < 1024; k++) a += imp[k]*x[1024 + i - k]; y[i] = a; m += a; }
    m /= n; let q = 0; for (const a of y) q += (a - m)*(a - m);
    const dp = Math.sqrt(q/n); return y.map(a => a/dp);
  });
  const centros = BOR.slice(0, -1).map((a, i) => (a + BOR[i+1])/2), lim = (x, a, b) => Math.max(a, Math.min(b, x));
  for (let i = 0; i < n; i++) {
    const t = i/SR*1000, w = lim((t - 8)/8, 0, 1), g = interp(t, centros, e.env);
    o[i] += (z[0][i]*Math.sqrt(1 - w) + z[1][i]*Math.sqrt(w))*Math.sqrt(Pv*10**(g/10))*lim((t - 2)/1, 0, 1)*lim((vt - t)/3, 0, 1);
  }
  return o;
}

// f0[q] Hz; nivel[q] dB (NaN = sem vogal); filtros(q) -> {p (27), r (12 faixas de ruído)}; conss: eventos com os números
export function sintetiza(v, {f0, nivel, filtros, conss, teto = 16000, semente = 1}) {
  const rng = sorteio(semente), nq = f0.length, N = nq*SALTO;
  const A = new Array(nq), PH = new Array(nq), R = new Array(nq);
  for (let q = 0; q < nq; q++) {
    const t = q*DT, e = conss.find(e => e.a <= t && t < e.b);
    if (!e) {
      if (!Number.isFinite(nivel[q])) continue;
      const {p, r} = filtros(q), {db, ph} = filtro(v, transicao(v, p, conss, t), f0[q], teto);
      let L = nivel[q];
      for (const c of conss) {
        const dep = (t - c.b)*1000, ant = (c.a - t)*1000;
        if (dep >= 0 && dep < 100) L += nivelCons(c, 'cv', Math.max(10, dep));
        else if (ant >= 0 && ant < 100) L += nivelCons(c, 'vc', Math.max(10, ant));
      }
      let soma = 0; for (const d of db) soma += 10**(d/10);
      const g = L - 10*Math.log10(soma), amp = db.map(d => Math.SQRT2*10**((d + g)/20));
      for (const c of conss) if (c.tipo === 'plosiva' || c.tipo === 'africada' || c.tipo === 'fricativa') {
        const dep = (t - c.b)*1000;
        if (dep >= 0 && dep < 12) { const a = Math.max(.1, Math.sin(dep/12*Math.PI/2)**2); for (let i = 0; i < amp.length; i++) amp[i] *= a; }
      }
      A[q] = amp; PH[q] = ph; R[q] = espalha(MR, r.map(x => 10**(L/10)*10**(x/10)));
    } else {
      let u = (t - e.a)/Math.max(1e-3, e.b - e.a); const Pv = 10**(e.Pv_db/10), tp = e.tipo;
      if (tp === 'soante') {
        const n = e.co.length, x = Math.max(0, Math.min(n - 1, u*n - .5)), i = Math.trunc(Math.min(x, n - 2)), w = x - i;
        const env = MC.map(linha => linha.reduce((s, c, k) => s + c*(e.co[i][k]*(1 - w) + e.co[i+1][k]*w), 0));
        const K = Math.floor(19500/f0[q]), db = new Float64Array(K), lv = interp(x, [...Array(n).keys()], e.lv);
        let soma = 0; for (let k = 0; k < K; k++) { db[k] = interp((k+1)*f0[q], CEN24, env); soma += 10**(db[k]/10); }
        const g = lv - 10*Math.log10(soma), {ph} = filtro(v, filtros(q).p, f0[q], 19500), m = Math.min(K, ph.length);
        A[q] = new Float64Array(m); for (let k = 0; k < m; k++) A[q][k] = Math.sqrt(2*Pv*10**((db[k] + g)/10));
        PH[q] = ph;
      } else if (tp === 'fricativa' || tp === 'africada') {
        if (tp === 'africada') { if (t < e.tb) continue; u = (t - e.tb)/Math.max(1e-3, e.b - e.tb); }
        const n = e.B.length/24, x = Math.max(0, Math.min(n - 1, u*n - .5)), i = Math.trunc(Math.min(x, n - 2)), w = x - i;
        const ini = tp === 'africada' ? e.tb : e.a, dur = e.b - ini, tt = t - ini;
        const env = Math.max(0, Math.min(1, tt/.012))*Math.max(0, Math.min(1, (dur - tt)/.012));
        R[q] = espalha(M24, Array.from({length: 24}, (_, b) => Pv*10**((e.B[i*24+b]*(1 - w) + e.B[(i+1)*24+b]*w)/10)*env*(e.sonora ? .35 : 1)));
      }
    }
  }
  // harmônicos: amplitude linear e fase interpolada de um quadro ao seguinte
  const y = new Float32Array(N), fase1 = new Float64Array(nq), VOLTA = 2*Math.PI;
  const enrola = a => a - VOLTA*Math.round(a/VOLTA);
  let ph0 = 0;
  for (let q = 0; q < nq; q++) {
    const fa = f0[q], fb = q + 1 < nq && f0[q+1] > 0 ? f0[q+1] : fa, dphi = VOLTA*(fa + fb)/2*SALTO/SR;
    fase1[q] = ph0;
    const a = A[q], b = q + 1 < nq ? A[q+1] : undefined, K = Math.max(a?.length ?? 0, b?.length ?? 0);
    for (let k = 0; k < K; k++) {
      const av = a?.[k] ?? 0, bv = b?.[k] ?? 0;
      if (!(av > 0 || bv > 0)) continue;
      const h0 = av > 0 ? PH[q][k] : PH[Math.min(q+1, nq-1)][k], h1 = bv > 0 ? PH[Math.min(q+1, nq-1)][k] : PH[q][k];
      const w = ((k+1)*dphi + enrola(h1 - h0))/SALTO, ini = (k+1)*ph0 + h0, cw = Math.cos(w), sw = Math.sin(w), passo = (bv - av)/SALTO;
      let c = Math.cos(ini), s = Math.sin(ini), amp = av;
      for (let i = q*SALTO, fim = i + SALTO; i < fim; i++) { y[i] += amp*c; amp += passo; const t = c*cw - s*sw; s = c*sw + s*cw; c = t; }
    }
    ph0 = (ph0 + dphi)%VOLTA;
  }
  // ruído, em blocos sobrepostos
  const ru = new Float64Array(N + 2*NF), re = new Float64Array(NF), im = new Float64Array(NF);
  const jan = Float64Array.from({length: NF}, (_, n) => Math.sin(Math.PI*n/NF));
  for (let ini = -HH; ini < N; ini += HH) {
    const P = R[Math.min(nq - 1, Math.max(0, Math.round((ini + HH)/SALTO)))];
    if (!P || !P.some(x => x)) continue;
    re.fill(0); im.fill(0);
    for (let i = 0; i < HH; i++) {
      const f = rng.u(); if (!i) continue;
      const m = Math.sqrt(2*P[i])*NF/2, a = VOLTA*f;
      re[i] = re[NF - i] = m*Math.cos(a); im[i] = m*Math.sin(a); im[NF - i] = -im[i];
    }
    inversa(re, im);
    for (let n = 0; n < NF; n++) ru[ini + NF + n] += re[n]*jan[n];
  }
  const mo = v.modulacao;
  for (let q = 0; q < nq; q++) {
    if (!A[q]) continue;
    for (let n = 0; n < SALTO; n++) ru[NF + q*SALTO + n] *= Math.sqrt(1 + mo.profundidade*Math.cos(fase1[q] + VOLTA*f0[q]/SR*n + mo.fase));
  }
  for (let i = 0; i < N; i++) y[i] += ru[NF + i];
  // o fecho das oclusivas não é silêncio digital: fica o nível medido, grave
  const k700 = Math.tan(Math.PI*700/SR), bz = k700/(1 + k700), a1 = (k700 - 1)/(1 + k700);
  const rampa = (i, n, passo) => Math.max(0, Math.min(1, Math.min(i, n)/passo));
  for (const e of conss) {
    if (e.tipo !== 'plosiva' && e.tipo !== 'africada') continue;
    const i0 = Math.max(0, Math.trunc(e.a*SR)), i1 = Math.min(N, Math.trunc(e.tb*SR));
    if (i1 - i0 < 200 || ('bdɡ'.includes(e.c) && e.Lr === undefined)) continue;
    const z = new Float64Array(i1 - i0); let x0 = 0, y0 = 0, m = 0;
    for (let i = 0; i < z.length; i++) { const x = rng.n(); y0 = bz*x + bz*x0 - a1*y0; x0 = x; z[i] = y0; m += y0; }
    m /= z.length; let s = 0; for (const a of z) s += (a - m)*(a - m);
    const g = Math.sqrt(10**((e.Pv_db + (e.Lr ?? e.Lc ?? -30))/10))/Math.sqrt(s/z.length);
    for (let i = 0; i < z.length; i++) y[i0 + i] += z[i]*g*rampa(i, z.length - i, 220);
  }
  // barra de vozeamento (oclusivas e fricativas sonoras) e estouros
  for (const e of conss) {
    const oclusiva = e.tipo === 'plosiva' || e.tipo === 'africada';
    if (!oclusiva && !e.sonora) continue;
    const Pv = 10**(e.Pv_db/10), i0 = Math.max(0, Math.trunc(e.a*SR)), ib = Math.min(N, Math.trunc((oclusiva ? e.tb : e.b)*SR));
    if (('bdɡ'.includes(e.c) || e.sonora) && ib > i0 + 200) {
      const amp = Math.sqrt(2*Pv*10**((e.Lc ?? -16)/10)); let ph = 0;
      for (let i = i0; i < ib; i++) { ph += VOLTA*f0[Math.min(nq - 1, Math.trunc(i/SALTO))]/SR;
        y[i] += amp*(.9*Math.cos(ph) + .3*Math.cos(2*ph))*Math.max(0, Math.min(1, Math.min(i - i0, ib + 240 - i)/480)); }
    }
    if (e.tipo === 'plosiva') {
      const o = estouro(e, Pv, rng), j = Math.min(o.length, N - ib), g = e.ganho ?? 1;
      for (let i = 0; i < j; i++) y[ib + i] += o[i]*g;
    }
  }
  return y;
}

// Duas âncoras por vogal (grave e aguda): o filtro e o ruído na altura f0
export function vogalNaAltura(v, vogal, f0) {
  const A = v.vogais[vogal], a = A[0], b = A[A.length - 1], la = Math.log2(a.hz), lb = Math.log2(b.hz);
  const u = A.length > 1 ? Math.max(0, Math.min(1, (Math.log2(f0) - la)/(lb - la + 1e-9))) : 0;
  return {p: a.p.map((x, i) => i < 22 ? Math.exp((1 - u)*Math.log(x) + u*Math.log(b.p[i])) : (1 - u)*x + u*b.p[i]),
          r: a.r.map((x, i) => (1 - u)*x + u*b.r[i])};
}
export function mistura(x, y, w) {             // passagem entre duas vogais
  return {p: x.p.map((a, i) => i < 22 ? Math.exp((1 - w)*Math.log(a) + w*Math.log(y.p[i])) : (1 - w)*a + w*y.p[i]),
          r: x.r.map((a, i) => (1 - w)*a + w*y.r[i])};
}
// marcas {c, a, b, tb?} -> eventos com os números de cada consoante
export function eventos(v, marcas, nivel) {
  return marcas.map(m => {
    const c = v.cons[m.c], e = {...c, c: m.c, a: m.a, b: m.b, Pv_db: nivel(m), sonora: m.sonora};
    const g = v.ganho[m.c] ?? 0;
    if (e.tipo === 'plosiva') {
      const vt = e.vot/1000; e.tb = m.tb ?? m.b - vt; e.b = e.tb + vt; e.a = Math.min(m.a, e.tb - .03);
      e.ganho = 10**(g/20); e.jan = ms(3); e.Lr = e.Lc + (v.ganho[m.c + 'fecho'] ?? 0);
    } else {
      e.Pv_db += g;
      if (e.tipo === 'africada') e.tb = m.tb ?? m.a + .03;
    }
    return e;
  }).sort((a, b) => a.a - b.a);
}
