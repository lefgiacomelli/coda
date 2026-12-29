// ---------- Melodia ----------
// Toca a cadência e, depois de uma pausa, o que vier. Devolve a duração total.
function depoisDaCadencia(t,modo,tocar){const d=cadencia(t,modo)+.35;return d+tocar(d)}
// Rótulos dos graus cromáticos (em semitons acima da tônica).
const CROMATICOS={0:'1 · dó',1:'♭2',2:'2 · ré',3:'♭3',4:'3 · mi',5:'4 · fá',6:'♯4',7:'5 · sol',8:'♭6',9:'6 · lá',10:'♭7',11:'7 · si'};
const LETRA_DO_GRAU=[0,1,1,2,2,3,3,4,5,5,6,6];
const rotuloGrau=(g,modo)=>`${g+1} · ${SILABAS[modo][g]}`;
const GRAUS=[{graus:[0,2,4],modo:'M'},{graus:[0,1,2,3,4],modo:'M'},{graus:[0,1,2,3,4,5,6],modo:'M'},{graus:[0,1,2,3,4,5,6],modo:'m'},{cromatico:true,modo:'M'}];
const NIVEIS_GRAU=['Graus 1, 3 e 5','Graus 1 a 5','Escala maior','Escala menor','Com cromáticos'];

function alvoDeGrau(n,tom,t){
  const cfg=GRAUS[n];
  if(cfg.cromatico){
    const s=sortearNovo([0,1,2,3,4,5,6,7,8,9,10,11],'cro');
    const nota=somar({l:tom.l,a:tom.a,o:oitavaDe(tom,t)},LETRA_DO_GRAU[s],s);
    return{midi:t+s,indice:s,rotulos:Object.values(CROMATICOS),nome:CROMATICOS[s],nota};
  }
  const g=sortearNovo(cfg.graus,'grau'+n);
  const midi=t+PASSOS[cfg.modo][g]+(cfg.modo==='m'&&g===6?1:0);
  return{midi,indice:cfg.graus.indexOf(g),rotulos:cfg.graus.map(x=>rotuloGrau(x,cfg.modo)),nome:ORDINAL(g),nota:grau(tom,g,oitavaDe(tom,t),true)};
}
const tomParaGrau=n=>sorteioDeTom([-3,-2,-1,0,1,2,3],GRAUS[n].modo);

// Intervalo diatônico entre dois MIDI, pelo nome das notas.
function qualIntervalo(a,b){
  const [x,y]=passoDe(a)<=passoDe(b)?[a,b]:[b,a];
  const g=passoDe(y)-passoDe(x),s=midiDe(y)-midiDe(x);
  const chave=Object.keys(INTERVALOS).find(k=>INTERVALOS[k].g===g&&INTERVALOS[k].s===s);
  return{g,s,nome:s===6?'trítono':chave?INTERVALOS[chave].nome:`${g+1}ª`};
}
const INT_NIVEL=[
  {graus:[1,2],direcao:1},{graus:[1,2,3,4],direcao:1},{graus:[1,2,3,4,5,6,7],direcao:1},{graus:[1,2,3,4,5,6,7],direcao:-1},{graus:[1,2,3,4,5,6,7],direcao:0,qualidade:true}
];
const QUALIDADES=['2ª menor','2ª maior','3ª menor','3ª maior','4ª justa','trítono','5ª justa','6ª menor','6ª maior','7ª menor','7ª maior','8ª'];

const DITADO=[
  {notas:3,saltos:[-1,1],tons:[0],modo:'M'},
  {notas:4,saltos:[-2,-1,1,2],tons:[0],modo:'M'},
  {notas:5,saltos:[-4,-3,-2,-1,1,2,3,4],tons:[0],modo:'M'},
  {notas:5,saltos:[-4,-3,-2,-1,1,2,3,4],tons:[-2,-1,1,2],modo:'M'},
  {notas:5,saltos:[-4,-2,-1,1,2,4],tons:[0,-1,1],modo:'m'}
];
function melodiaDiatonica(tom,oitava,{notas,saltos,inicio=[0,2,4],min=-2,max=8}){
  for(;;){
    const g=[sortear(inicio)];
    while(g.length<notas){const x=g[g.length-1]+sortear(saltos);if(x>=min&&x<=max)g.push(x)}
    if(new Set(g).size<Math.min(3,notas))continue;
    return g.map(x=>grau(tom,x,oitava,true));
  }
}

// Alturas confortáveis para cantar, conforme a voz.
const notaCantavel=(voz,folgaBaixo=2,folgaAlto=4)=>voz.lo+folgaBaixo+rnd(voz.hi-folgaAlto-voz.lo-folgaBaixo+1);
const CENTS=[45,30,20,10];
const CANTAR_INTERVALO=[
  {opcoes:[[1,1]],nome:'Meio tom acima'},
  {opcoes:[[1,1],[1,-1],[2,1],[2,-1]],nome:'Meio tom e tom, acima e abaixo'},
  {opcoes:[[3,1],[4,1],[3,-1],[4,-1]],nome:'Terças'},
  {opcoes:[[5,1],[7,1],[5,-1],[7,-1]],nome:'Quartas e quintas'},
  {opcoes:[1,2,3,4,5,7,8,9,12].flatMap(s=>[[s,1],[s,-1]]),nome:'Qualquer intervalo até a 8ª'}
];
const NOME_SEMITONS={1:'meio tom',2:'um tom',3:'uma 3ª menor',4:'uma 3ª maior',5:'uma 4ª justa',7:'uma 5ª justa',8:'uma 6ª menor',9:'uma 6ª maior',12:'uma 8ª'};
const ouvirNota=(m,dur=1.6)=>{nota(m,0,dur,.34);return dur};

EXERCICIOS.push(
  {id:'mel-grau',cat:'melodia',nome:'Que grau é este?',resumo:'Depois da cadência, diga o grau da nota.',rodadas:10,niveis:NIVEIS_GRAU,
   gerar(n){
     const tom=tomParaGrau(n),t=tonicaNaFaixa(tom,55,72),alvo=alvoDeGrau(n,tom,t),escr=alvo.nota;
     return{tipo:'escolha',enunciado:'Que grau é a nota que vem depois da cadência?',
       colunas:GRAUS[n].cromatico?4:alvo.rotulos.length>4?4:3,opcoes:alvo.rotulos,certa:alvo.indice,item:alvo.nome,
       explicacao:`Era ${alvo.nome.replace(' · ',', ')}: em ${tom.nome}, a nota ${nomeDe(escr)}.`,
       tocar:()=>depoisDaCadencia(t,tom.modo,d=>{nota(alvo.midi,d,1.6,.36);return 1.6}),
       aoErrar:()=>depoisDaCadencia(t,tom.modo,d=>{nota(alvo.midi,d,1,.36);nota(t,d+1.1,1.2,.3);return 2.3})};
   }},
  {id:'mel-intervalo',cat:'melodia',nome:'Intervalo no tom',resumo:'Nomeie o intervalo dentro de uma tonalidade.',rodadas:10,
   niveis:['2ª ou 3ª','Até a 5ª','Até a 8ª','Descendentes','Todos, maiores e menores'],
   gerar(n){
     const cfg=INT_NIVEL[n],tom=sorteioDeTom([-3,-2,-1,0,1,2,3],n===4&&rnd(3)===0?'m':'M'),t=tonicaNaFaixa(tom,55,72),o=oitavaDe(tom,t);
     const salto=sortearNovo(cfg.graus,'int'+n),dir=cfg.direcao||sortear([1,-1]);
     const de=dir>0?rnd(8-salto):salto+rnd(8-salto);
     // Menor natural quando a resposta pede maior ou menor, para não surgir 2ª aumentada.
     const a=grau(tom,de,o,!cfg.qualidade),b=grau(tom,de+dir*salto,o,!cfg.qualidade),iv=qualIntervalo(a,b);
     const opcoes=cfg.qualidade?QUALIDADES:cfg.graus.map(g=>g===7?'8ª':`${g+1}ª`);
     const rotulo=cfg.qualidade?iv.nome:(salto===7?'8ª':`${salto+1}ª`);
     return{tipo:'escolha',enunciado:'Que intervalo há entre as duas notas depois da cadência?',
       colunas:cfg.qualidade?3:opcoes.length>3?4:2,opcoes,certa:opcoes.indexOf(rotulo),item:iv.nome,
       explicacao:`${nomeDe(a)} → ${nomeDe(b)}, ${iv.nome} ${dir>0?'ascendente':'descendente'} em ${tom.nome}.`,
       tocar:()=>depoisDaCadencia(t,tom.modo,d=>melodia([midiDe(a),midiDe(b)],.85,d,.36))};
   }},
  {id:'mel-ditado',cat:'melodia',nome:'Ditado no teclado',resumo:'Ouça a melodia e toque no teclado.',rodadas:6,
   niveis:['3 notas por grau conjunto','4 notas, com terças','5 notas, com saltos','Outras tonalidades','Modo menor'],
   gerar(n){
     const cfg=DITADO[n],tom=tonalidade(sortear(cfg.tons),cfg.modo),t=tonicaNaFaixa(tom,60,72);
     let notas,midis;
     do{notas=melodiaDiatonica(tom,oitavaDe(tom,t),cfg);midis=notas.map(midiDe)}while(midis.some(m=>m<57||m>77));
     return{tipo:'teclado',enunciado:`Em ${tom.nome}. Toque a melodia inteira; a primeira nota está marcada.`,
       de:57,ate:77,esperado:midis,item:`${cfg.notas} notas em ${tom.nome}`,
       explicacao:`A melodia era ${notas.map(nomeDe).join(', ')}.`,
       tocar:()=>depoisDaCadencia(t,tom.modo,d=>melodia(midis,.75,d,.36))};
   }},
  {id:'mel-igual',cat:'melodia',nome:'Cante a nota',resumo:'Cante a mesma nota que soou.',mic:true,rodadas:6,
   niveis:CENTS.map(c=>`Tolerância de ±${c} cents`),
   gerar(n,{voz}){
     const m=notaCantavel(voz);
     return{tipo:'canto',enunciado:'Ouça e cante a mesma nota.',tolerancia:CENTS[n],sustentar:1,
       referencia:()=>ouvirNota(m),alvos:[{f:frequencia(m)}],item:nomeMidi(m),
       explicacao:`A nota era ${nomeMidi(m)}.`,gabarito:()=>ouvirNota(m)};
   }},
  {id:'mel-cantar-intervalo',cat:'melodia',nome:'Cante o intervalo',resumo:'Cante acima ou abaixo da nota que soou.',mic:true,rodadas:6,
   niveis:CANTAR_INTERVALO.map(c=>c.nome),
   gerar(n,{voz}){
     const [s,dir]=sortearNovo(CANTAR_INTERVALO[n].opcoes,'ci'+n);
     let m;do{m=notaCantavel(voz,0,0)}while(m+dir*s<voz.lo||m+dir*s>voz.hi);
     const pedido=`${NOME_SEMITONS[s]} ${dir>0?'acima':'abaixo'}`,alvo=m+dir*s;
     return{tipo:'canto',enunciado:`Cante ${pedido} da nota que vai soar.`,tolerancia:n===0?30:35,sustentar:1,
       referencia:()=>ouvirNota(m),alvos:[{f:frequencia(alvo)}],item:pedido,
       explicacao:`Soou ${nomeMidi(m)}; ${pedido} é ${nomeMidi(alvo)}.`,gabarito:()=>melodia([m,alvo],.9)};
   }},
  {id:'mel-cantar-grau',cat:'melodia',nome:'Cante o grau',resumo:'Ouça o tom e cante o grau pedido.',mic:true,rodadas:6,
   niveis:['Graus 1, 3 e 5','Escala maior','Escala menor','Com cromáticos'],
   gerar(n,{voz}){
     const nivelGrau=[0,2,3,4][n],tom=sorteioDeTom([-3,-2,-1,0,1,2,3],GRAUS[nivelGrau].modo),t=tonicaNaFaixa(tom,voz.lo+1,voz.hi);
     let alvo;do{alvo=alvoDeGrau(nivelGrau,tom,t)}while(n>0&&alvo.midi===t);
     const nomeAlvo=GRAUS[nivelGrau].cromatico?`o grau ${alvo.nome.replace(' · ',', ')}`:`o ${alvo.nome}`;
     return{tipo:'canto',enunciado:`Cante ${nomeAlvo} de ${tom.nome}.`,tolerancia:35,sustentar:1,
       referencia:()=>cadencia(t,tom.modo),alvos:[{f:frequencia(alvo.midi)}],item:alvo.nome,
       explicacao:`Em ${tom.nome}, era ${nomeDe(alvo.nota)}.`,gabarito:()=>melodia([t,alvo.midi],.9)};
   }}
);
