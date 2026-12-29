// ---------- Harmonia ----------
const VOZES_SATB=['Soprano','Contralto','Tenor','Baixo'];
const TOM_MIDI=()=>55+rnd(8); // tônica entre Sol3 e Ré4
// Aberturas a quatro vozes [baixo, tenor, contralto, soprano], em semitons sobre a tônica do acorde.
const ABERTURAS={M:[[-12,-5,4,12],[-12,4,7,12],[-12,-5,0,4],[-12,0,4,7]],m:[[-12,-5,3,12],[-12,3,7,12],[-12,-5,0,3],[-12,0,3,7]]};
function acordeSATB(){
  const modo=sortear(['M','M','m']),t=TOM_MIDI()+rnd(3),abertura=sortear(ABERTURAS[modo]);
  return{modo,t,midis:abertura.map(s=>t+s)};
}
const ACORDES={
  M:{nome:'Maior',s:[0,4,7]},m:{nome:'Menor',s:[0,3,7]},d:{nome:'Diminuto',s:[0,3,6]},a:{nome:'Aumentado',s:[0,4,8]},
  '7':{nome:'Maior com 7ª (dominante)',s:[0,4,7,10]},maj7:{nome:'Maior com 7ª maior',s:[0,4,7,11]},m7:{nome:'Menor com 7ª',s:[0,3,7,10]}
};
const CAD_ACORDES={
  M:{I:[-12,0,4,7],IV:[-7,0,5,9],V:[-5,-1,2,7],vi:[-3,0,4,9]},
  m:{i:[-12,0,3,7],iv:[-7,0,5,8],V:[-5,-1,2,7],VI:[-4,0,3,8]}
};
const CADENCIAS={
  M:{aut:{nome:'Autêntica',p:['I','IV','V','I']},pla:{nome:'Plagal',p:['I','V','IV','I']},meia:{nome:'Meia cadência',p:['I','vi','IV','V']},int:{nome:'Interrompida',p:['I','IV','V','vi']}},
  m:{aut:{nome:'Autêntica',p:['i','iv','V','i']},pla:{nome:'Plagal',p:['i','V','iv','i']},meia:{nome:'Meia cadência',p:['i','VI','iv','V']},int:{nome:'Interrompida',p:['i','iv','V','VI']}}
};
// Razões da afinação justa sobre a tônica.
const DESAFINO=[50,30,20,12];
const SUSTENTADO=TIMBRES.suave;
function soarJusto(freqs,quando,dur,timbre){freqs.forEach(f=>tom(f,quando,dur,.11,timbre))}

EXERCICIOS.push(
  {id:'har-voz',cat:'harmonia',nome:'Qual voz mudou?',resumo:'Dois acordes a quatro vozes: uma voz muda.',rodadas:8,
   niveis:['Soprano ou baixo, um tom','Qualquer voz, um tom','Qualquer voz, meio tom'],
   gerar(n){
     let a,b,quem,d;
     do{
       a=acordeSATB().midis;quem=n===0?sortear([0,3]):rnd(4); // índice em [baixo, tenor, contralto, soprano]
       d=sortear(n===2?[-1,1]:[-2,2]);b=a.slice();b[quem]+=d;
     }while(b.some((m,i)=>i&&m<=b[i-1]));
     const voz=3-quem; // posição na lista Soprano…Baixo
     return{tipo:'escolha',enunciado:'No segundo acorde, qual voz mudou?',colunas:2,opcoes:VOZES_SATB,certa:voz,item:VOZES_SATB[voz].toLowerCase(),
       explicacao:`O ${VOZES_SATB[voz].toLowerCase()} ${d>0?'subiu':'desceu'} ${Math.abs(d)===1?'meio tom':'um tom'}: ${nomeMidi(a[quem])} → ${nomeMidi(b[quem])}.`,
       tocar:()=>{acorde(a,0,1.6,.34);acorde(b,2,1.8,.34);return 3.8}};
   }},
  {id:'har-acorde',cat:'harmonia',nome:'Que acorde é?',resumo:'Reconheça a qualidade ou a inversão.',rodadas:10,
   niveis:['Maior ou menor','Com diminuto e aumentado','Com sétimas','Inversões'],
   gerar(n){
     const raiz=TOM_MIDI()+rnd(5);
     if(n===3){
       const q=sortear(['M','m']),inv=sortearNovo([0,1,2],'inv'),s=ACORDES[q].s;
       const notas=[0,1,2].map(i=>raiz+s[(i+inv)%3]+(i+inv>=3?12:0)),nomes=['Fundamental','1ª inversão','2ª inversão'];
       return{tipo:'escolha',enunciado:'O acorde está em que posição?',colunas:1,opcoes:nomes,certa:inv,item:nomes[inv].toLowerCase(),
         explicacao:`Acorde ${ACORDES[q].nome.toLowerCase()} em ${nomes[inv].toLowerCase()}.`,
         tocar:()=>{acorde(notas,0,1.8,.34);return 1.8},aoErrar:()=>{melodia(notas,.45);acorde(notas,1.5,1.5,.34)}};
     }
     const tipos=[['M','m'],['M','m','d','a'],['M','m','7','maj7','m7']][n],q=sortearNovo(tipos,'ac'+n),notas=ACORDES[q].s.map(s=>raiz+s);
     return{tipo:'escolha',enunciado:'Que acorde você ouviu?',colunas:n===0?2:1,opcoes:tipos.map(k=>ACORDES[k].nome),certa:tipos.indexOf(q),item:ACORDES[q].nome.toLowerCase(),
       explicacao:`${ACORDES[q].nome}: ${notas.map(nomeMidi).join(', ')}.`,
       tocar:()=>{acorde(notas,0,1.8,.34);return 1.8},aoErrar:()=>{melodia(notas,.45);acorde(notas,notas.length*.45+.1,1.5,.34)}};
   }},
  {id:'har-cadencia',cat:'harmonia',nome:'Que cadência é?',resumo:'Reconheça como a frase termina.',rodadas:8,
   niveis:['Autêntica ou plagal','Com meia cadência','Com interrompida','Em tom menor'],
   gerar(n){
     const modo=n===3?'m':'M',tipos=[['aut','pla'],['aut','pla','meia'],['aut','pla','meia','int'],['aut','pla','meia','int']][n];
     const c=sortearNovo(tipos,'cad'+n),cad=CADENCIAS[modo][c],t=TOM_MIDI()+2;
     const acordes=cad.p.map(k=>CAD_ACORDES[modo][k].map(s=>t+s));
     return{tipo:'escolha',enunciado:'Que cadência encerra o trecho?',colunas:1,opcoes:tipos.map(k=>CADENCIAS[modo][k].nome),certa:tipos.indexOf(c),item:cad.nome.toLowerCase(),
       explicacao:`${cad.nome}: ${cad.p.join(' – ')}.`,
       tocar:()=>{acordes.forEach((a,i)=>acorde(a,i*.85,i===3?1.5:.82,.34));return 4},
       aoErrar:()=>{acordes.slice(2).forEach((a,i)=>acorde(a,i*1.1,1.2,.34))}};
   }},
  {id:'har-afinado',cat:'harmonia',nome:'Qual voz desafinou?',resumo:'Ache a voz fora de afinação num acorde.',rodadas:10,
   niveis:DESAFINO.map(c=>`Desvio de ${c} cents`),
   gerar(n){
     const t=frequencia(TOM_MIDI()+rnd(4));
     // Baixo, tenor, contralto e soprano em afinação justa.
     const puro=[t/2,t*3/4,t*5/4,t*2];
     const nenhuma=rnd(5)===0,quem=rnd(4),sinal=sortear([-1,1]),cents=DESAFINO[n];
     const soa=puro.map((f,i)=>!nenhuma&&i===quem?f*2**(sinal*cents/1200):f);
     const certa=nenhuma?4:3-quem;
     return{tipo:'escolha',enunciado:'Alguma voz está desafinada?',colunas:2,opcoes:[...VOZES_SATB,'Nenhuma'],certa,
       item:nenhuma?'acorde afinado':VOZES_SATB[certa].toLowerCase(),
       explicacao:nenhuma?'O acorde estava afinado.':`O ${VOZES_SATB[certa].toLowerCase()} estava ${cents} cents ${sinal>0?'alto':'baixo'}.`,
       tocar:()=>{soarJusto(soa,0,3,SUSTENTADO);return 3},
       aoErrar:()=>{soarJusto(puro,0,2,SUSTENTADO)}};
   }},
  {id:'har-completar',cat:'harmonia',nome:'Complete o acorde',resumo:'Cante a terça ou a quinta em afinação justa.',mic:true,rodadas:6,
   niveis:['A quinta','A terça maior','A terça menor','Terças e quinta misturadas'],
   gerar(n,{voz}){
     const parte=n===3?sortearNovo([0,1,2],'comp'):n;
     const [nomeParte,razao,acompanha]=[['a quinta',3/2,[1,2]],['a terça maior',5/4,[1,3/2]],['a terça menor',6/5,[1,3/2]]][parte];
     // A tônica fica na parte grave da voz, para a nota pedida ser confortável.
     const m=voz.lo+2+rnd(5),f=frequencia(m),alvo=f*razao;
     const bordao=(dur)=>acompanha.forEach(r=>tom(f*r,0,dur,.12,SUSTENTADO));
     return{tipo:'canto',enunciado:`Cante ${nomeParte} do acorde de ${nomeMidi(m)}.`,tolerancia:20,sustentar:1.2,
       // Com fone, o bordão continua soando enquanto canta; sem fone, ele para antes (o microfone ouviria o alto-falante).
       referencia:(fone)=>{bordao(fone?14:2.6);return fone?1.2:2.6},
       alvos:[{f:alvo}],item:nomeParte.replace(/^a /,''),
       explicacao:`${nomeParte[0].toUpperCase()+nomeParte.slice(1)} justa de ${nomeMidi(m)} é ${nomeMidi(Math.round(69+12*Math.log2(alvo/440)))}.`,
       gabarito:()=>{bordao(2.4);tom(alvo,0,2.4,.2,SUSTENTADO)}};
   }}
);
