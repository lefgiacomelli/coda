// ---------- Música ----------
// Uma nota escrita é {l: letra 0–6 (dó–si), a: alteração, o: oitava}. Dó4 = MIDI 60.
const NOMES=['Dó','Ré','Mi','Fá','Sol','Lá','Si'];
const SEMI=[0,2,4,5,7,9,11];
const SINAIS={'-2':'𝄫','-1':'♭','0':'','1':'♯','2':'𝄪'};
const mod=(a,n)=>((a%n)+n)%n;
const midiDe=n=>12*(n.o+1)+SEMI[n.l]+n.a;
const nomeDe=n=>NOMES[n.l]+SINAIS[n.a];
const passoDe=n=>n.o*7+n.l; // posição na pauta
const frequencia=(m,la=440)=>la*2**((m-69)/12);
// Transpõe contando graus (nome da nota) e semitons (altura), para grafar certo.
function somar(n,graus,semitons){const p=passoDe(n)+graus,l=mod(p,7),o=Math.floor(p/7);return{l,o,a:midiDe(n)+semitons-(12*(o+1)+SEMI[l])}}
// Nome de um número MIDI quando não há tonalidade (teclado e afinador).
const nomeMidi=m=>['Dó','Dó♯','Ré','Mi♭','Mi','Fá','Fá♯','Sol','Lá♭','Lá','Si♭','Si'][mod(m,12)];
const comOitava=m=>nomeMidi(m)+(Math.floor(m/12)-1);

const INTERVALOS={
  '2m':{g:1,s:1,nome:'2ª menor'},'2M':{g:1,s:2,nome:'2ª maior'},'3m':{g:2,s:3,nome:'3ª menor'},'3M':{g:2,s:4,nome:'3ª maior'},
  '4J':{g:3,s:5,nome:'4ª justa'},'4A':{g:3,s:6,nome:'4ª aumentada'},'5J':{g:4,s:7,nome:'5ª justa'},'6m':{g:5,s:8,nome:'6ª menor'},
  '6M':{g:5,s:9,nome:'6ª maior'},'7m':{g:6,s:10,nome:'7ª menor'},'7M':{g:6,s:11,nome:'7ª maior'},'8J':{g:7,s:12,nome:'8ª'}
};

// Tonalidade pelo número de sustenidos (+) ou bemóis (−) da armadura.
function tonalidade(q,modo='M'){
  let l=mod(q*4,7),a=mod(q*7-SEMI[l]+6,12)-6;
  if(modo==='m'){const t=somar({l,a,o:4},-2,-3);l=t.l;a=t.a}
  const vex='CDEFGAB'[l]+(a===1?'#':a===-1?'b':'')+(modo==='m'?'m':'');
  return{q,modo,l,a,vex,nome:NOMES[l]+SINAIS[a]+(modo==='m'?' menor':' maior')};
}
const PASSOS={M:[0,2,4,5,7,9,11],m:[0,2,3,5,7,8,10]};
// Grau 0–6 (pode passar de 6 ou ser negativo) a partir da tônica na oitava dada. "harmonica" sobe a sensível no menor.
function grau(tom,g,oitava=4,harmonica=false){
  const i=mod(g,7),voltas=Math.floor(g/7);
  let s=PASSOS[tom.modo][i]+12*voltas;
  if(harmonica&&tom.modo==='m'&&i===6)s+=1;
  return somar({l:tom.l,a:tom.a,o:oitava},g,s);
}
// Tônica (MIDI) dentro de uma faixa de vozes, com espaço para a oitava acima.
function tonicaNaFaixa(tom,lo,hi){
  const pc=mod(SEMI[tom.l]+tom.a,12);
  let m=lo;while(mod(m,12)!==pc)m++;
  while(m+12>hi&&m-12>=lo-5)m-=12;
  return m;
}
// Oitava escrita que põe a tônica no MIDI dado.
const oitavaDe=(tom,midi)=>Math.round((midi-SEMI[tom.l]-tom.a)/12)-1;

// lo/hi: faixa confortável em MIDI. canta: posições escritas na pauta para o solfejo.
const VOZES={
  soprano:{nome:'Soprano',lo:60,hi:76,clave:'treble',canta:[29,37]},
  contralto:{nome:'Contralto',lo:55,hi:72,clave:'treble',canta:[28,34]},
  tenor:{nome:'Tenor',lo:48,hi:67,clave:'tenor',canta:[29,36]},
  baixo:{nome:'Baixo',lo:41,hi:60,clave:'bass',canta:[18,24]}
};
