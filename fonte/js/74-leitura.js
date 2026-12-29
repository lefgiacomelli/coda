// ---------- Leitura ----------
// Posições na pauta (passo = oitava*7 + letra, como escrito na clave).
const PAUTA={treble:[30,38],tenor:[30,38],bass:[18,26]};
const deslocamento=clave=>clave==='tenor'?7:0; // o tenor canta uma oitava abaixo do escrito
const notaDoPasso=(p,clave,a=0)=>{const q=p-deslocamento(clave);return{l:mod(q,7),a,o:Math.floor(q/7)}};
const entre=(a,b)=>a+rnd(b-a+1);
const NIVEIS_NOTA=['Na pauta, na sua clave','Com linhas suplementares','Clave de fá','Duas claves misturadas','Com acidentes'];

function perguntaNota(n,{voz}){
  let clave=voz.clave;
  if(n===2)clave='bass';
  if(n===3||n===4)clave=sortear(['treble','bass']);
  const [lo,hi]=PAUTA[clave],folga=n===1||n===3?4:0;
  const p=sortearNovo(Array.from({length:hi-lo+1+2*folga},(_,i)=>lo-folga+i),'nota'+n);
  const a=n===4?sortear([-1,0,1]):0,x=notaDoPasso(p,clave,a);
  let opcoes,certa;
  if(n===4){
    const outra=a===0?sortear([-1,1]):0;
    const lista=embaralhar([x,{...x,a:outra},somar(x,1,0),somar(x,-1,0)].map((y,i)=>i<2?y:{l:y.l,a:sortear([-1,0,1]),o:y.o}));
    opcoes=lista.map(nomeDe);certa=lista.findIndex(y=>y.l===x.l&&y.a===x.a);
  }else{opcoes=NOMES;certa=x.l}
  return{tipo:'escolha',enunciado:'Que nota é esta?',colunas:4,opcoes,certa,item:`${nomeDe(x)} (${clave==='bass'?'clave de fá':'clave de sol'})`,
    visual:pauta({notas:[{n:x,d:'w'}],clave,largura:220}),explicacao:`Era ${nomeDe(x)}.`,
    aoAcertar:()=>nota(midiDe(x),0,.8,.3)};
}
const NOMES_M=q=>tonalidade(q,'M').nome,NOMES_m=q=>tonalidade(q,'m').nome;
function melodiaEscrita(tom,clave,{notas,saltos},faixa){
  // Começa numa nota do acorde de tônica e fica perto da pauta.
  const [lo,hi]=faixa||PAUTA[clave];
  for(;;){
    const inicio=lo-1+rnd(6);
    if(![0,2,4].includes(mod(inicio-tom.l,7)))continue;
    const ps=[inicio];
    while(ps.length<notas){const x=ps[ps.length-1]+sortear(saltos);if(x>=lo-2&&x<=hi)ps.push(x)}
    if(new Set(ps).size<3)continue;
    return ps.map(p=>{const q=p-deslocamento(clave),g=mod(q-tom.l,7),o=Math.floor((q-tom.l)/7);return grau(tom,g,o)});
  }
}
// Armadura que afeta uma letra: +1, −1 ou 0.
const acidenteDaArmadura=(tom,l)=>grau(tom,mod(l-tom.l,7),4).a;
// Troca a nota i por outra vizinha, continuando no tom.
function alterar(mel,i,tom,clave,passos){
  for(;;){
    const d=sortear(passos),p=passoDe(mel[i])+d,l=mod(p,7);
    const nova={l,a:acidenteDaArmadura(tom,l),o:Math.floor(p/7)};
    const pp=p+deslocamento(clave);
    if(pp<PAUTA[clave][0]-3||pp>PAUTA[clave][1]+2)continue;
    const c=mel.slice();c[i]=nova;return c;
  }
}
const tonicaDe=(tom,mel)=>{const m=midiDe(mel[0]);const pc=mod(SEMI[tom.l]+tom.a,12);let t=m;while(mod(t,12)!==pc)t--;return t};
const tocarNotas=mel=>melodia(mel.map(midiDe),.65,0,.36);
const ERRO=[
  {notas:6,saltos:[-1,1],tons:[0],passos:[-2,-1,1,2]},
  {notas:7,saltos:[-4,-2,-1,1,2,4],tons:[0],passos:[-2,-1,1,2]},
  {notas:7,saltos:[-2,-1,1,2],tons:[-3,-2,-1,1,2,3],passos:[-2,-1,1,2]},
  {notas:7,saltos:[-2,-1,1,2,3],tons:[-2,-1,0,1,2],passos:[-1,1],modo:'m'}
];
const QUAL=[
  {notas:4,saltos:[-1,1],tons:[0]},{notas:5,saltos:[-2,-1,1,2],tons:[0]},
  {notas:6,saltos:[-4,-3,-2,-1,1,2,3,4],tons:[0]},{notas:6,saltos:[-2,-1,1,2,4],tons:[-2,-1,1,2]}
];
const SOLFEJO=[
  {notas:4,saltos:[-1,1],tons:[0]},{notas:4,saltos:[-2,-1,1,2],tons:[0]},
  {notas:4,saltos:[-2,-1,1,2],tons:[-3,-2,-1,1,2,3]},{notas:5,saltos:[-4,-3,-2,-1,1,2,3,4],tons:[-2,-1,0,1,2]}
];

EXERCICIOS.push(
  {id:'lei-nota',cat:'leitura',nome:'Nome da nota',resumo:'Leia a nota na pauta (dó fixo).',rodadas:15,niveis:NIVEIS_NOTA,gerar:perguntaNota},
  {id:'lei-armadura',cat:'leitura',nome:'Que tonalidade é?',resumo:'Leia a armadura de clave.',rodadas:10,
   niveis:['Até 2 acidentes','Até 4 acidentes','Todas as armaduras','Tonalidades menores'],
   gerar(n,{voz}){
     const max=[2,4,7,4][n],menor=n===3,q=sortearNovo(Array.from({length:2*max+1},(_,i)=>i-max),'arm'+n);
     const nome=menor?NOMES_m:NOMES_M,outras=embaralhar([-3,-2,-1,1,2,3].map(d=>q+d).filter(x=>Math.abs(x)<=Math.max(max,3)&&Math.abs(x)<=7)).slice(0,3);
     const ops=embaralhar([q,...outras]),tom=tonalidade(q,menor?'m':'M');
     const qtd=q===0?'Sem acidentes':`${Math.abs(q)} ${q>0?(q>1?'sustenidos':'sustenido'):(q<-1?'bemóis':'bemol')}`;
     return{tipo:'escolha',enunciado:menor?'Qual é o tom menor desta armadura?':'Qual é o tom maior desta armadura?',colunas:2,
       opcoes:ops.map(nome),certa:ops.indexOf(q),item:tom.nome,
       visual:pauta({notas:[],clave:voz.clave,tom,largura:220}),explicacao:`${qtd}: ${tom.nome}.`,
       aoAcertar:()=>cadencia(tonicaNaFaixa(tom,55,70),tom.modo)};
   }},
  {id:'lei-erro',cat:'leitura',nome:'Ache a nota errada',resumo:'Acompanhe a partitura e ache o que soou diferente.',rodadas:8,
   niveis:['Grau conjunto','Com saltos','Com armadura','Modo menor'],
   gerar(n,{voz}){
     const cfg=ERRO[n],tom=tonalidade(sortear(cfg.tons),cfg.modo||'M'),clave=voz.clave;
     const mel=melodiaEscrita(tom,clave,cfg),i=1+rnd(mel.length-1),tocada=alterar(mel,i,tom,clave,cfg.passos);
     return{tipo:'erro',enunciado:`Uma nota soa diferente da escrita (${tom.nome}). Qual?`,
       pauta:{notas:mel.map(x=>({n:x})),clave,tom},indice:i,item:`${tom.nome}, ${i+1}ª nota`,
       explicacao:`Na ${i+1}ª nota estava escrito ${nomeDe(mel[i])} e soou ${nomeDe(tocada[i])}.`,
       tocar:()=>depoisDaCadencia(tonicaNaFaixa(tom,53,67),tom.modo,d=>melodia(tocada.map(midiDe),.65,d,.36))};
   }},
  {id:'lei-partitura',cat:'leitura',nome:'Qual partitura você ouviu?',resumo:'Escolha a escrita que corresponde ao que soou.',rodadas:8,
   niveis:['4 notas','5 notas','6 notas, com saltos','Outras tonalidades'],
   gerar(n,{voz}){
     const cfg=QUAL[n],tom=tonalidade(sortear(cfg.tons),'M'),clave=voz.clave,certa=melodiaEscrita(tom,clave,cfg);
     const chave=m=>m.map(midiDe).join(),ops=[certa],vistas=new Set([chave(certa)]);
     while(ops.length<3){const v=alterar(certa,1+rnd(certa.length-1),tom,clave,[-2,-1,1,2]);if(!vistas.has(chave(v))){vistas.add(chave(v));ops.push(v)}}
     const ordem=embaralhar(ops);
     return{tipo:'escolha',enunciado:'Qual partitura corresponde ao que você ouviu?',colunas:1,
       opcoes:ordem.map(m=>pauta({notas:m.map(x=>({n:x})),clave,tom,largura:300})),certa:ordem.indexOf(certa),item:`${cfg.notas} notas`,
       explicacao:`Soou ${certa.map(nomeDe).join(', ')}.`,
       tocar:()=>tocarNotas(certa)};
   }},
  {id:'lei-solfejo',cat:'leitura',nome:'Solfejo cantado',resumo:'Ouça só o tom e cante o que está escrito.',mic:true,rodadas:4,
   niveis:['Grau conjunto','Com terças','Outras tonalidades','Com saltos'],
   gerar(n,{voz}){
     const cfg=SOLFEJO[n],tom=tonalidade(sortear(cfg.tons),'M'),clave=voz.clave,mel=melodiaEscrita(tom,clave,cfg,voz.canta);
     const t=tonicaDe(tom,mel);
     return{tipo:'canto',enunciado:`Em ${tom.nome}. Cante a melodia, nota por nota.`,tolerancia:40,sustentar:.6,limite:14,
       visual:atual=>pauta({notas:mel.map(x=>({n:x})),clave,tom,cores:Object.fromEntries(mel.map((_,i)=>[i,i<atual?'var(--certo)':i===atual?'var(--destaque)':null]))}),
       // Primeiro a cadência, depois a primeira nota, para dar o ponto de partida.
       referencia:()=>depoisDaCadencia(t,'M',d=>{nota(midiDe(mel[0]),d,1,.36);return 1}),
       alvos:mel.map(x=>({f:frequencia(midiDe(x))})),item:tom.nome,
       explicacao:`As notas eram ${mel.map(nomeDe).join(', ')}.`,gabarito:()=>tocarNotas(mel)};
   }}
);
