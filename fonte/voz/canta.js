// A partir das notas e sílabas de um trecho: movimento de altura e volume, lugar de cada consoante e o som.
import {SR, DT, sintetiza, eventos, vogalNaAltura, mistura, sorteio} from './motor.js';

// Movimento: a nota troca sem portamento (pedido do maestro), em 45 ms com queda de 4 dB, ou no fecho de uma oclusiva
// (regras medidas em coro gregoriano); vibrato e flutuação pequenos, de coro.
const M = {vib_hz: 5.5, vib_cents: 9, vib_inicio_s: .20, vib_subida_s: .40, vib_var_hz: .06, vib_var_cents: .3,
  deriva_cents: 12, deriva_tau_s: .35, flutuacao_cents: 4.5, flutuacao_tau_s: .02, entrada_cents: -40, entrada_tau_s: .05,
  ataque_s: .095, soltura_s: .145, subida_db: 3, subida_s: .3, db_por_oitava: 11, nivel: -31};
const FOLGA = .25;   // s antes da primeira nota, para as consoantes dela
const GANHO = 3.5;   // leva a vogal a ~0,1 de valor eficaz
const cos01 = x => x <= 0 ? 0 : x >= 1 ? 1 : .5 - .5*Math.cos(Math.PI*x);

// notas: [{ini, dur, midi, passa:{centro, dur, queda}}] em ordem -> f0 (Hz) e nível (dB, NaN = silêncio) por quadro
export function movimento(notas, nq, semente) {
  const {u, n: gauss} = sorteio(semente), f0 = new Float64Array(nq), nivel = new Float64Array(nq).fill(NaN);
  const meio = notas.map(n => n.midi).sort((a, b) => a - b)[notas.length >> 1];
  const junta = (a, b) => a && b && b.ini - (a.ini + a.dur) < .08;
  let der = gauss(), flu = gauss(), fase = u()*2*Math.PI, rv = 0, re = 0, desde = 0, i = 0;
  const ad = Math.exp(-DT/M.deriva_tau_s), af = Math.exp(-DT/M.flutuacao_tau_s), ar = Math.exp(-DT/.5);
  for (let q = 0; q < nq; q++) {
    const t = q*DT;
    der = ad*der + Math.sqrt(1 - ad*ad)*gauss(); flu = af*flu + Math.sqrt(1 - af*af)*gauss();
    rv = ar*rv + Math.sqrt(1 - ar*ar)*gauss(); re = ar*re + Math.sqrt(1 - ar*ar)*gauss();
    while (i < notas.length - 1 && t >= notas[i+1].ini) i++;
    const n = notas[i], ant = notas[i-1], pro = notas[i+1], lig = junta(ant, n), segue = junta(n, pro);
    let c = 100*n.midi;
    // a troca de nota acontece no instante escolhido para a consoante daquela sílaba
    for (const [a, b] of [[ant, n], [n, pro]]) {
      if (!junta(a, b) || a.midi === b.midi) continue;
      const c0 = b.passa.centro - b.passa.dur/2, c1 = c0 + b.passa.dur;
      if (t >= c0 && t < c1) c = 100*a.midi + 100*(b.midi - a.midi)*cos01((t - c0)/b.passa.dur);
      else if (b === n && t < c0) c = 100*a.midi;
      else if (a === n && t >= c1) c = 100*b.midi;
    }
    if (!lig) c += M.entrada_cents*Math.exp(-Math.max(0, t - n.ini)/M.entrada_tau_s);
    fase += 2*Math.PI*M.vib_hz*(1 + M.vib_var_hz*rv)*DT;
    const vib = cos01((t - n.ini - M.vib_inicio_s)/M.vib_subida_s)*M.vib_cents*Math.max(0, 1 + M.vib_var_cents*re)*Math.sin(fase);
    f0[q] = 440*2**((c + M.deriva_cents*der + vib + M.flutuacao_cents*flu - 6900)/1200);
    if (t < n.ini || t >= n.ini + n.dur && !segue) continue;
    if (!lig && t - n.ini < DT) desde = n.entra ?? n.ini;   // o ataque começa na consoante, quando há uma
    let L = M.nivel + Math.max(-6, Math.min(6, M.db_por_oitava*(c - 100*meio)/1200)) - M.subida_db*(1 - cos01((t - desde)/M.subida_s));
    if (t - desde < M.ataque_s) L -= 20*(1 - cos01((t - desde)/M.ataque_s));
    const resta = n.ini + n.dur - t;
    if (!segue && resta < M.soltura_s) L -= 20*(1 - cos01(resta/M.soltura_s));
    for (const b of [n, pro]) if (b?.passa?.queda) { const x = (t - b.passa.centro)/.08 + .5; if (x > 0 && x < 1) L -= b.passa.queda*Math.sin(Math.PI*x)**2; }
    nivel[q] = L;
  }
  return {f0, nivel};
}

// Sons que o sintetizador ainda não tem, feitos com o mais próximo.
const VOGAL = {a:{a:1}, e:{e:1}, i:{i:1}, o:{o:1}, u:{u:1}, E:{e:.7, a:.3}, O:{o:.7, a:.3},
  '6~':{a:1}, 'e~':{e:1}, 'i~':{i:1}, 'o~':{o:1}, 'u~':{u:1}};
const CONSOANTE = {g:['ɡ'], 'ŋ':['n'], 'ʎ':['l','j'], r:['ɾ','ɾ'], 'ʁ':['ɾ'], x:['ʃ'], h:[]};
const SONORA = {z:'s', 'ʒ':'ʃ', 'dʒ':'dʒ'};
const OCLUSIVA = /^(p|b|t|d|k|ɡ|ts|tʃ|dʒ)$/;

const sons = (v, lista) => lista.flatMap(c => SONORA[c] ? [{c: SONORA[c], sonora: true}]
  : (CONSOANTE[c] ?? [c]).filter(x => v.cons[x]).map(x => ({c: x})));

// Trecho: sílabas [{cons, vogal, midi, dur (s), coda?}] -> notas, marcas das consoantes e vogal de cada uma
export function plano(v, silabas) {
  const notas = [], marcas = [];
  let T = FOLGA, vogal = 'a';
  const ataque = s => {                      // consoantes antes da vogal e quanto duram
    const l = s && !s.coda ? sons(v, s.cons || []) : [], d = l.map(x => v.cons[x.c].dur);
    return {l, d, total: d.reduce((a, b) => a + b, 0)};
  };
  silabas.forEach((s, i) => {
    const prox = silabas[i+1];
    if (s.coda) {                            // consoante final: no fim da nota, antes do ataque da seguinte
      const l = sons(v, s.cons), nota = notas.at(-1);
      const fim = T + s.dur - (prox ? Math.min(ataque(prox).total, FOLGA - .01, .6*(nota?.dur ?? 1)) : 0);
      for (const [j, x] of l.entries()) {
        const d = s.dur/l.length, b = fim - d*(l.length - 1 - j);
        marcas.push({...x, a: b - d, b, nota: notas.length - 1});
      }
      if (nota) nota.dur += s.dur;
      T += s.dur; return;
    }
    vogal = s.vogal || vogal;
    const {l, d, total} = ataque(s), anterior = notas.at(-1);
    const limite = Math.min(FOLGA - .01, anterior ? .6*anterior.dur : FOLGA - .01), escala = total > limite ? limite/total : 1;
    let a = T - total*escala;
    l.forEach((x, j) => { marcas.push({...x, a, b: a + d[j]*escala, nota: notas.length}); a += d[j]*escala; });
    // onde a nota troca: no fecho de uma oclusiva; senão no meio da consoante; sem consoante, com queda de volume
    const meus = marcas.filter(m => m.nota === notas.length), ocl = meus.find(m => OCLUSIVA.test(m.c));
    const passa = ocl ? {centro: ocl.a + (ocl.b - ocl.a)*.35, dur: .012}
      : meus.length ? {centro: (meus[0].a + T)/2, dur: .045, queda: 4} : {centro: T, dur: .045, queda: 4};
    notas.push({ini: T, entra: meus.length ? meus[0].a : T, dur: s.dur, midi: s.midi, vogal, passa});
    // vogal nasal sem consoante final: um "n" curto no fim
    const seguinte = prox && !prox.coda ? sons(v, prox.cons || []) : [];
    if (vogal.endsWith('~') && !prox?.coda && !/^[mnɲ]$/.test(seguinte[0]?.c || '') && (!prox || prox.vogal !== vogal)) {
      const dn = Math.min(.07, s.dur*.25), fim = T + s.dur - Math.min(ataque(prox).total, .6*s.dur);
      marcas.push({c: 'n', a: fim - dn, b: fim, nota: notas.length - 1});
    }
    T += s.dur;
  });
  return {notas, marcas: marcas.filter(m => m.b - m.a > .005), fim: T};
}

export function cantar(v, silabas, {semente = 7} = {}) {
  const {notas, marcas, fim} = plano(v, silabas);
  const nq = Math.ceil((fim + FOLGA)/DT), {f0, nivel} = movimento(notas, nq, semente);
  const nivelDe = m => {
    const n = notas[Math.max(0, Math.min(notas.length - 1, m.nota))];
    const x = [...nivel.subarray(Math.round(n.ini/DT), Math.round((n.ini + n.dur)/DT))].filter(Number.isFinite).sort((a, b) => a - b);
    return (x.length ? x[x.length >> 1] : M.nivel) - 2;
  };
  const conss = eventos(v, marcas, nivelDe);
  let i = 0;
  const filtros = q => {
    const t = q*DT;
    while (i > 0 && t < notas[i].ini - .05) i--;
    while (i < notas.length - 1 && t >= notas[i+1].ini - .05) i++;
    const de = n => {
      const pesos = Object.entries(VOGAL[n.vogal] || VOGAL.a);
      let x = vogalNaAltura(v, pesos[0][0], f0[q]);
      if (pesos[1]) x = mistura(x, vogalNaAltura(v, pesos[1][0], f0[q]), pesos[1][1]);
      return x;
    };
    const n = notas[i], ant = notas[i-1], w = cos01((t - (n.ini - .05))/.1);
    return ant && w < 1 && ant.vogal !== n.vogal ? mistura(de(ant), de(n), w) : de(n);
  };
  const y = sintetiza(v, {f0, nivel, filtros, conss, semente});
  let pico = 0;
  for (let k = 0; k < y.length; k++) { y[k] *= GANHO; if (Math.abs(y[k]) > pico) pico = Math.abs(y[k]); }
  if (pico > .97) for (let k = 0; k < y.length; k++) y[k] *= .97/pico;
  return y;
}
