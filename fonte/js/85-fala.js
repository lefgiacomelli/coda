// ---------- Letra cantada ----------
// Transforma as sílabas da partitura (português do Brasil ou latim eclesiástico) nos sons do sintetizador.
// Cada sílaba vira {cons, vogal, coda}. Vogais em X-SAMPA: E O (é, ó), e o (ê, ô), 6~ e~ i~ o~ u~ (nasais).
const VOGAIS='aeiou';
const semAcentos=t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const linguaDe=textos=>/[ãõçâêôà]/i.test(textos.join(' '))?'pt':'la';

// Escolhe a vogal que sustenta a nota; as outras viram semivogais.
function nucleo(grupo){
  const com=[...grupo].findIndex(c=>c!==semAcentos(c));
  if(com>=0)return com;
  const fortes=[...grupo].map((c,i)=>'aeo'.includes(c)?i:-1).filter(i=>i>=0); // duas fortes: elisão, fica a última
  return fortes.length?fortes[fortes.length-1]:0;
}

// Uma palavra (lista de sílabas como estão na partitura) em sons.
function palavraEmSons(silabas,lingua){
  const limpas=silabas.map(s=>s.toLowerCase().replace(/æ|ǽ|œ/g,'e').normalize('NFC').replace(/[^a-záàâãéêíóôõúüçñ]/g,''));
  const palavra=limpas.join(''),plano=semAcentos(palavra.replace(/ç/g,'ss'));
  // Posições na palavra inteira, para as regras que olham a sílaba vizinha.
  const pt=lingua==='pt';
  const vogalEm=i=>i>=0&&i<palavra.length&&VOGAIS.includes(semAcentos(palavra[i]));
  // Em português, o "e" e o "o" átonos do fim soam "i" e "u".
  const monossilabo=silabas.length===1;
  const atonaFinal=pt&&(monossilabo?/^(de|que|se|me|te|lhe|e|o|os|do|dos|no|nos)$/.test(palavra)
    :/[eo]s?$/.test(palavra)&&!/[áéíóúâêô]/.test(limpas[limpas.length-1])); // "próximo" sim, "também" não
  // Sem a pronúncia da partitura: latim abre o "e" e o "o"; em português só abrem com acento agudo.
  // Nasal: til, ou "m"/"n" que fecha a sílaba, ou "a" antes de "nh".
  const somDaVogal=(x,v,i)=>{
    if(!pt)return x==='e'?'E':x==='o'?'O':x;
    const d=palavra[i+1]||'',e=palavra[i+2]||'';
    if('ãõ'.includes(v)||/[mn]/.test(d)&&e!=='h'&&!vogalEm(i+2)||x==='a'&&d==='n'&&e==='h')return x==='a'?'6~':x+'~';
    return v==='é'?'E':v==='ó'?'O':x;
  };
  let ini=0,lido=0; // "lido": letras já consumidas por um dígrafo que atravessa a sílaba
  return limpas.map((sil,n)=>{
    const a=ini,b=ini+sil.length;ini=b;
    const cons=[],coda=[];let vogal=null;
    for(let i=Math.max(a,lido);i<b;){
      const c=palavra[i],d=palavra[i+1]||'',e=palavra[i+2]||'',ant=palavra[i-1]||'',lado=vogal?coda:cons;
      const partido=i+1===b; // a letra seguinte já é da outra sílaba
      const fraca=semAcentos(c);
      if(VOGAIS.includes(fraca)){
        // o grupo de vogais desta sílaba
        let j=i;while(j<b&&vogalEm(j))j++;
        const grupo=palavra.slice(i,j),k=nucleo(grupo);
        [...grupo].forEach((v,m)=>{
          let x=semAcentos(v);
          if(!pt&&'ao'.includes(x)&&grupo[m+1]==='e')return; // "ae" e "oe" soam "e"
          const final=atonaFinal&&n===silabas.length-1;
          if(final&&x==='e')x='i';else if(final&&x==='o')x='u';
          if(!vogal&&m>=k)vogal=somDaVogal(x,v,i+m);else if(x!=='a')(vogal?coda:cons).push(x==='i'||x==='e'?'j':'w');
        });
        i=j;continue;
      }
      const prox=semAcentos(d),antV=vogalEm(i-1),proxV=vogalEm(i+1),frente=/^[ei]/.test(prox)||!pt&&/^(ae|oe)/.test(semAcentos(d+e));
      let som=null,passo=1;
      if(c==='ç')som='s';
      else if(c==='c'){
        if(d==='h'){som=pt?'ʃ':'k';passo=2}
        else if(frente)som=pt?'s':ant==='s'?'ʃ':'tʃ';
        else if(!pt&&d==='c'&&/^([ei]|ae|oe)/.test(semAcentos(e+(palavra[i+3]||''))))som='t';
        else som='k';
      }else if(c==='g'){
        if(!pt&&d==='n'){if(!partido){som='ɲ';passo=2}}
        else if(pt&&d==='u'&&/^[ei]/.test(semAcentos(e))){som='g';passo=2}
        else if(frente)som=pt?'ʒ':'dʒ';
        else som='g';
      }else if(c==='q'){
        som='k';
        if(d==='u'){passo=2;if(!pt||!/^[ei]/.test(semAcentos(e))){lado.push(som);som='w'}}
      }else if(c==='l'){
        if(pt&&d==='h'){som='ʎ';passo=2}else som=pt&&!proxV?'w':'l';
      }else if(c==='n'){
        if(pt&&d==='h'){som='ɲ';passo=2}
        else if(!pt&&ant==='g')som='ɲ';
        else if(pt&&!proxV)som=/^[kgqc]/.test(d)?'ŋ':'n';
        else som='n';
      }else if(c==='m'){
        som=pt&&!proxV&&!/^[pb]/.test(d)?'ŋ':'m';
      }else if(c==='r'){
        if(d==='r'){if(!partido){som='r';passo=2}}
        else if(ant==='r')som='r';
        else som=(i===0||pt&&/[nls]/.test(ant))?'r':'ɾ';
      }else if(c==='s'){
        if(d==='s'){if(!partido){som='s';passo=2}}
        else if(d==='c'&&/^([ei]|ae|oe)/.test(semAcentos(e+(palavra[i+3]||'')))){if(!partido){som=pt?'s':'ʃ';passo=2}}
        else if(ant==='s')som='s';
        else if(pt&&antV&&proxV)som='z';
        else som=pt&&/^[bdgvzmnlr]/.test(d)?'z':'s';
      }else if(c==='t'){
        if(d==='h'){som='t';passo=2}
        else if(pt&&(prox==='i'||atonaFinal&&/^es?$/.test(palavra.slice(i+1))))som='tʃ';
        else if(!pt&&prox==='i'&&vogalEm(i+2)&&!/[stx]/.test(ant))som='ts';
        else som='t';
      }else if(c==='d'){
        som=pt&&(prox==='i'||atonaFinal&&/^es?$/.test(palavra.slice(i+1)))?'dʒ':'d';
      }else if(c==='x'){
        if(!pt){if(ant==='e'&&proxV){lado.push('g');som='z'}else if(d==='c'&&/^[ei]/.test(semAcentos(e))){lado.push('k');som='ʃ';passo=2}else{lado.push('k');som='s'}}
        else if(i===1&&ant==='e')som=proxV?'z':'s';
        else som=/(pro|ma|au)$/.test(plano.slice(0,i))?'s':'ʃ';
      }else if(c==='p'&&d==='h'){som='f';passo=2}
      else if(c==='j')som=pt?'ʒ':'j';
      else if(c==='y')som='j';
      else if(c==='z')som=pt&&!proxV?'s':'z';
      else if(c==='h')som=null;
      else if('bfkpvw'.includes(c))som=c;
      else if(c==='ñ')som='ɲ';
      if(som)(vogal?coda:cons).push(som);
      i+=passo;lido=i;
    }
    return{cons,vogal,coda};
  });
}

// ---------- Pronúncia escrita na partitura (X-SAMPA, data-f) ----------
// Quando a peça traz a pronúncia, vale ela e as regras acima ficam de reserva.
const SOM_DO_SIMBOLO={S:'ʃ',Z:'ʒ',tS:'tʃ',dZ:'dʒ',J:'ɲ',N:'ŋ',L:'ʎ','4':'ɾ',R:'ʁ',dz:'z','j~':'j','w~':'w'};
const VOGAL_DO_SIMBOLO=new Set(['a','E','e','i','O','o','u','6~','e~','i~','o~','u~']);

const ATONA_FINAL={'6':'a',I:'i',U:'u'}; // o sintetizador não as distingue

// O texto de uma nota em sílabas de som: quase sempre uma; várias na recitação e em "pe~lo".
function deXsampa(texto){
  return texto.split(/[ .]+/).filter(Boolean).map(t=>{
    const cons=[],coda=[];let vogal=null;
    for(const x of t.replace('"','').match(/tS|dZ|ts|dz|[6eiouwj]~|./g)||[]){
      const v=ATONA_FINAL[x]||x;
      if(!vogal&&VOGAL_DO_SIMBOLO.has(v))vogal=v;
      else(vogal?coda:cons).push(SOM_DO_SIMBOLO[x]||v);
    }
    return{cons,vogal,coda};
  });
}

// ---------- A voz que canta a letra ----------
// O sintetizador (voz.js: vogais por fonte e filtro, consoantes sobre elas, sem gravação) roda fora da tela,
// trecho a trecho, cada voz separada. O som começa quando os primeiros segundos estão prontos.
const TIMBRE_DA_VOZ={soprano:'f5',contralto:'f4',tenor:'m1',baixo:'m8',melodia:'f4'};

// Divide o que uma voz canta em trechos curtos, cortando nas pausas e no fim das frases.
function trechosDaVoz(notas,silabas,voz,lingua,seg){
  const chave=t=>t.toFixed(2),daVoz=silabas.filter(s=>s.v===voz).sort((a,b)=>a.t-b.t),som=new Map();
  for(let i=0;i<daVoz.length;){
    let j=i;while(j<daVoz.length-1&&daVoz[j].h)j++;
    const palavra=daVoz.slice(i,j+1);
    palavraEmSons(palavra.map(s=>s.x),lingua).forEach((p,n)=>som.set(chave(palavra[n].t),{...p,fimDePalavra:n===palavra.length-1,pontua:/[,.;:!?]\W*$/.test(palavra[n].x)}));
    i=j+1;
  }
  for(const s of daVoz)if(s.f){ // a pronúncia da peça manda
    const partes=deXsampa(s.f),antes=som.get(chave(s.t));
    if(partes.length)som.set(chave(s.t),{...partes[0],partes,fimDePalavra:antes.fimDePalavra,pontua:antes.pontua});
  }
  const linha=[];
  for(const n of notas.filter(n=>n.voz===voz).sort((a,b)=>a.t-b.t||b.midi-a.midi)){
    const ant=linha[linha.length-1],s=som.get(chave(n.t));
    if(ant&&Math.abs(ant.t-n.t)<1e-3)continue; // divisão na mesma voz: canta a de cima
    if(ant&&n.liga&&!s&&ant.midi===n.midi&&Math.abs(ant.t+ant.d-n.t)<1e-3){ant.d+=n.d;continue}
    linha.push({t:n.t,d:n.d,midi:n.midi,s});
  }
  const trechos=[];let trecho=null,vogal='a',coda=[],antes=null,dura=0;
  linha.forEach((n,i)=>{
    const pausa=antes&&n.t-(antes.t+antes.d)>.05,frase=n.s&&antes&&antes.fecha;
    if(!trecho||pausa||dura>=12||frase&&(frase.pontua&&dura>=2.5||dura>=6)){trecho={voz,t:n.t,fim:n.t,silabas:[]};trechos.push(trecho);dura=0}
    if(n.s){vogal=n.s.vogal||vogal;coda=n.s.coda}
    const prox=linha[i+1],ultima=!prox||prox.s||prox.t-(n.t+n.d)>.05; // a consoante final vai na última nota da sílaba
    const total=(prox?Math.min(n.d,prox.t-n.t):n.d)*seg,cons=n.s?n.s.cons:[];
    const fecho=ultima&&coda.length?Math.min(total*.4,.09*coda.length):0;
    const partes=n.s?.partes;
    if(partes?.length>1){ // várias sílabas numa nota só: dividem o tempo por igual
      const cada=total/partes.length;
      partes.forEach((p,k)=>{
        const f=p.coda.length&&(k<partes.length-1||ultima)?Math.min(cada*.4,.09*p.coda.length):0;
        trecho.silabas.push({cons:p.cons,vogal:p.vogal||vogal,midi:n.midi,dur:cada-f});
        if(f)trecho.silabas.push({cons:p.coda,vogal:null,midi:n.midi,dur:f,coda:true});
      });
      vogal=partes[partes.length-1].vogal||vogal;coda=partes[partes.length-1].coda;
    }else{
    trecho.silabas.push({cons,vogal,midi:n.midi,dur:total-fecho});
    if(fecho)trecho.silabas.push({cons:coda,vogal:null,midi:n.midi,dur:fecho,coda:true});
    }
    const atual=n.s||antes?.s;
    antes={t:n.t,d:n.d,s:atual,fecha:prox?.s&&atual?.fimDePalavra?atual:null};
    trecho.fim=n.t+n.d;dura+=total;
  });
  return trechos;
}

function criarCantor(notas,silabas,bpm,aoFalhar){
  const lingua=linguaDe(silabas.map(s=>s.x)),prontos=new Map(),feitos=new Map();
  let trabalhador=null,sessao=null;
  function ligar(){
    trabalhador=new Worker('voz.js?v={{VERSAO}}');
    trabalhador.onerror=e=>{console.error(e.message);aoFalhar()};
    trabalhador.onmessage=({data:{id,y,erro}})=>{
      if(erro){console.error(erro);return aoFalhar()}
      const buffer=contexto().createBuffer(1,y.length,48000);buffer.getChannelData(0).set(y);
      prontos.set(id,buffer);sessao?.chegou(id);
    };
  }
  function trechos(ritmo){
    if(!feitos.has(ritmo)){
      feitos.clear();prontos.clear(); // guarda o som de um andamento só, para não pesar na memória
      const seg=60/(bpm*ritmo/100),vozes=[...new Set(notas.map(n=>n.voz))];
      feitos.set(ritmo,vozes.flatMap((v,k)=>trechosDaVoz(notas,silabas,v,lingua,seg).map((x,i)=>({...x,id:`${ritmo}|${v}|${i}`,semente:7+k*31+i}))).sort((a,b)=>a.t-b.t));
    }
    return feitos.get(ritmo);
  }
  // Canta a partir da semínima "de". volumes: por voz; voz ausente não soa. aoComecar(t0) recebe o instante do contexto.
  function cantarDesde(de,ritmo,volumes,aoComecar,naTela){
    const seg=60/(bpm*ritmo/100),c=contexto();
    const lista=trechos(ritmo).filter(x=>x.fim>de+1e-3&&volumes[x.voz]);
    const ganhos={};let t0=null,viva=true;
    const soar=x=>{
      const buffer=prontos.get(x.id);let g=ganhos[x.voz];
      if(!g){g=ganhos[x.voz]=c.createGain();g.gain.value=volumes[x.voz];g.connect(saida)}
      const inicio=t0+(x.t-de)*seg-.25,quando=Math.max(inicio,t0-.06,c.currentTime+.02),pulo=quando-inicio;
      if(pulo>=buffer.duration)return;
      const f=c.createBufferSource();f.buffer=buffer;f.connect(g);f.start(quando,pulo);
      registrarFonte([f],quando+buffer.duration-pulo+.05,g);
    };
    const comecarSePronto=()=>{
      // espera os primeiros seis segundos de todas as vozes
      if(t0!==null||lista.some(x=>x.t<de+6/seg&&!prontos.has(x.id)))return;
      t0=c.currentTime+.3;lista.filter(x=>prontos.has(x.id)).forEach(soar);aoComecar(t0);
    };
    sessao={chegou(id){
      if(!naTela())return fechar(); // saiu da partitura por outra aba: nada mais soa
      const x=lista.find(x=>x.id===id);if(!viva||!x)return;
      if(t0===null)comecarSePronto();else soar(x);
    }};
    if(!trabalhador)ligar();
    trabalhador.postMessage(lista.filter(x=>!prontos.has(x.id)).map(x=>({id:x.id,voz:TIMBRE_DA_VOZ[x.voz],silabas:x.silabas,semente:x.semente})));
    const esta=sessao;
    queueMicrotask(()=>{if(viva&&sessao===esta&&naTela())comecarSePronto()});
    return{parar(){viva=false;if(sessao===esta){sessao=null;trabalhador?.postMessage([])}}};
  }
  function fechar(){sessao=null;trabalhador?.terminate();trabalhador=null;prontos.clear();feitos.clear()}
  return{cantar:cantarDesde,fechar};
}
