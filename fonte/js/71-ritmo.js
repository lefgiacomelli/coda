// ---------- Ritmo ----------
const fig=t=>t.split(' ').map(x=>({d:x.replace(/[r~]/g,''),pausa:x.includes('r'),ligada:x.includes('~')}));
// Células: [figuras, tempos que ocupam]. "r" = pausa, "~" = ligada à seguinte.
const CELULAS={
  0:[['q',1],['q',1],['q',1],['h',2],['qr',1]],
  1:[['q',1],['8 8',1],['8 8',1],['8 8',1],['h',2],['qr',1]],
  2:[['q',1],['8 8',1],['q. 8',2],['q. 8',2],['h.',3],['8 8~ q',2],['h',2]],
  3:[['q',1],['8 8',1],['16 16 16 16',1],['8 16 16',1],['16 16 8',1],['8. 16',1]],
  4:[['q',1],['8 8',1],['8 q 8',2],['8 q 8',2],['8r 8',1],['8 8~ 8 8',2],['16 8 16',1]],
  5:[['q.',1],['8 8 8',1],['q 8',1],['q 8',1],['8 q',1],['q.r',1]]
};
// Células que o nível precisa treinar (pelo menos uma aparece).
const ESSENCIAIS={0:null,1:['8 8'],2:['q. 8','8 8~ q'],3:['16 16 16 16','8 16 16','16 16 8','8. 16'],4:['8 q 8','8r 8','8 8~ 8 8','16 8 16'],5:null};
const NIVEIS_RITMO=['Semínimas, mínimas e pausas','Colcheias','Ponto de aumento e ligadura','Semicolcheias','Síncope e contratempo','Compasso composto (6/8)'];
const ANDAMENTO=[76,72,70,60,66,56];
const formulaDe=n=>n===5?'6/8':'4/4';
const temposDe=n=>n===5?2:4;

function compassoRitmo(n,primeiro){
  const total=temposDe(n),celulas=[];let t=0;
  while(t<total){
    const c=sortear(CELULAS[n]);
    if(t+c[1]>total)continue;
    if(c[1]>=2&&t%2&&c[0]!=='h.')continue;          // células de 2 tempos começam no 1º ou 3º
    if(c[0]==='h.'&&t>1)continue;
    if(primeiro&&t===0&&c[0].split(' ')[0].includes('r'))continue;
    celulas.push(c[0]);t+=c[1];
  }
  return celulas;
}
function frase(n){
  for(;;){
    const cels=[compassoRitmo(n,true),compassoRitmo(n)];
    const todas=cels.flat();
    if(ESSENCIAIS[n]&&!todas.some(c=>ESSENCIAIS[n].includes(c)))continue;
    if(todas.filter(c=>c.includes('r')).length>2)continue;
    return cels;
  }
}
const emCompassos=cels=>cels.map(c=>c.flatMap(fig));
const assinatura=cels=>ataquesDe(emCompassos(cels)).map(a=>a.pos+':'+a.dur).join(',');
// Uma variação: troca uma ou duas células por outras do mesmo tamanho.
function variar(cels,n){
  for(let tentativa=0;tentativa<80;tentativa++){
    const novo=cels.map(c=>[...c]);
    const k=rnd(2),i=rnd(novo[k].length),tam=CELULAS[n].find(c=>c[0]===novo[k][i])[1];
    const op=CELULAS[n].filter(c=>c[1]===tam&&c[0]!==novo[k][i]);
    if(op.length)novo[k][i]=sortear(op)[0];
    else if(novo[k].length>1){const j=rnd(novo[k].length);[novo[k][i],novo[k][j]]=[novo[k][j],novo[k][i]]}
    if(assinatura(novo)!==assinatura(cels))return novo;
  }
  return frase(n);
}

EXERCICIOS.push(
  {id:'rit-ler',cat:'ritmo',nome:'Leia e bata',resumo:'Leia o ritmo e toque na tela no tempo.',rodadas:5,niveis:NIVEIS_RITMO,
   gerar(n){return{tipo:'ritmo',enunciado:'Toque este ritmo.',compassos:emCompassos(frase(n)),formula:formulaDe(n),bpm:ANDAMENTO[n],item:NIVEIS_RITMO[n].toLowerCase()}}},
  {id:'rit-eco',cat:'ritmo',nome:'Eco rítmico',resumo:'Ouça e repita, sem ver a partitura.',rodadas:5,niveis:NIVEIS_RITMO,
   gerar(n){return{tipo:'ritmo',oculto:true,enunciado:'Ouça e repita.',compassos:emCompassos(frase(n)),formula:formulaDe(n),bpm:ANDAMENTO[n],item:NIVEIS_RITMO[n].toLowerCase()}}},
  {id:'rit-qual',cat:'ritmo',nome:'Qual ritmo você ouviu?',resumo:'Escolha a partitura que corresponde ao que soou.',rodadas:6,niveis:NIVEIS_RITMO,
   gerar(n){
     const certa=frase(n),vistas=new Set([assinatura(certa)]),ops=[certa];
     for(let i=0;ops.length<3&&i<60;i++){const v=variar(i%2?certa:ops[ops.length-1],n),a=assinatura(v);if(!vistas.has(a)){vistas.add(a);ops.push(v)}}
     const ordem=embaralhar(ops),bpm=ANDAMENTO[n],composto=n===5,s16=60/bpm/(composto?6:4),tempo=60/bpm;
     return{tipo:'escolha',enunciado:'Qual destes ritmos você ouviu?',colunas:1,
       opcoes:ordem.map(c=>pautaRitmo({compassos:emCompassos(c),formula:formulaDe(n),largura:320})),
       certa:ordem.indexOf(certa),item:NIVEIS_RITMO[n].toLowerCase(),
       explicacao:'',
       tocar(){const p=temposDe(n);for(let i=0;i<p;i++)estalo(i*tempo,i===0,.3);
         for(let i=0;i<p*2;i++)estalo((p+i)*tempo,i%p===0,.09);
         tocarRitmo(emCompassos(certa),s16,p*tempo)}};
   }},
  {id:'rit-pulso',cat:'ritmo',nome:'Pulso interno',resumo:'Mantenha o pulso quando o metrônomo some.',rodadas:3,
   niveis:['Silêncio de 4 tempos','Silêncio de 8 tempos','Silêncio de 16 tempos','Andamento variado, 8 tempos'],
   gerar(n){
     const silencio=[4,8,16,8][n],bpm=n===3?sortear([52,60,96,108,120,132]):sortear([72,80,88,96]);
     return{tipo:'pulso',enunciado:`Andamento ${bpm}.`,bpm,comSom:8,silencio,item:`${silencio} tempos a ${bpm}`};
   }}
);
