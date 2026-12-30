// ---------- Ouvir ----------
// Grau e intervalo juntos: soa o tom, depois o dó e uma segunda nota. Qual é ela?
function perguntaGrau(){
  const tonal=tonalidade(sortear([0,1,-1,2,-2]),'M'),t=tonicaNaFaixa(tonal,57,69);
  const g=sortearNovo([1,2,3,4,5,6,7],'graub'),midi=t+[0,2,4,5,7,9,11,12][g];
  const tocarTudo=()=>depoisDaCadencia(t,'M',d=>{nota(t,d,.9,.34);nota(midi,d+1,1.3,.36);return 2.3});
  return{t,g,midi,tonal,tocarTudo,par:()=>{nota(t,0,.9,.34);nota(midi,1,1.2,.36)},
    texto:`Era ${['','a 2ª maior','a 3ª maior','a 4ª justa','a 5ª justa','a 6ª maior','a 7ª maior','a 8ª'][g]}: dó → ${SILABAS.M[g%7]}.`};
}
BANCADA.push({id:'grau',cat:'harmonia',icone:'grau',nome:'Que nota soou?',junta:'intervalo · grau da escala',variantes:[
  {nome:'Nomes',dica:'Responde pelo nome do intervalo.',montar(c){
    const q=perguntaGrau();
    c.por(botaoTocar(q.tocarTudo,'Ouvir','ouvir grande'),escolhas(c,['2ª','3ª','4ª','5ª','6ª','7ª','8ª'],q.g-1,(i,ok)=>c.fim(ok,q.texto,botaoTocar(q.par,'As duas notas')),4));
    tocar(q.tocarTudo);
  }},
  {nome:'Escada',dica:'O dó está embaixo. Toque no degrau que soou.',montar(c){
    const q=perguntaGrau();let feito=false;
    const degraus=[0,1,2,3,4,5,6,7].map(k=>{
      const b=h('button',{type:'button',className:'degrau'+(k===0?' base':'')},SILABAS.M[k%7]);
      b.style.marginLeft=k*7+'%';
      b.onclick=()=>{
        if(feito||k===0)return;feito=true;
        b.classList.add(k===q.g?'certa':'errada');degraus[q.g].classList.add('certa');
        c.fim(k===q.g,q.texto,botaoTocar(q.par,'As duas notas'));
      };
      return b;
    });
    c.por(botaoTocar(q.tocarTudo,'Ouvir','ouvir grande'),h('div',{className:'escada'},[...degraus].reverse()));
    tocar(q.tocarTudo);
  }},
  {nome:'Teclado',dica:'A primeira nota está marcada. Toque a segunda.',montar(c){
    const q=perguntaGrau(),de=somarBranca(q.t,-1),ate=somarBranca(q.t+12,1);let feito=false;
    const piano=teclado({de,ate,marcas:{[q.t]:true},aoTocar:m=>{
      if(feito)return;feito=true;parar();
      c.fim(m===q.midi,q.texto+` A nota era ${nomeMidi(q.midi)}.`,botaoTocar(q.par,'As duas notas'));
    }});
    piano.classList.add('grande');
    c.por(botaoTocar(q.tocarTudo,'Ouvir','ouvir grande'),piano);
    tocar(q.tocarTudo);
  }}
]});
// Tecla branca vizinha (o teclado começa e termina em branca).
function somarBranca(m,dir){let x=m+dir;while([1,3,6,8,10].includes(mod(x,12)))x+=dir;return x}

// ---------- Acordes ----------
function perguntaAcorde(){
  const q=sortearNovo(['M','m','d','a'],'acb'),raiz=55+rnd(9),midis=ACORDES[q].s.map(s=>raiz+s);
  return{q,raiz,midis,soar:()=>{acorde(midis,0,1.8,.34)},
    arpejo:()=>{melodia(midis,.45);acorde(midis,1.45,1.5,.34)}};
}
const pilha=s=>{const el=h('span',{className:'pilha'});for(const x of s){const d=h('i');d.style.bottom=x*5+'px';el.append(d)}return el};
BANCADA.push({id:'acorde',cat:'harmonia',icone:'acorde',nome:'Que acorde?',junta:'maior · menor · diminuto · aumentado',variantes:[
  {nome:'Cartões',dica:'O desenho mostra a distância entre as notas.',montar(c){
    const p=perguntaAcorde(),tipos=['M','m','d','a'];
    c.por(botaoTocar(p.soar,'Ouvir','ouvir grande'),escolhas(c,tipos.map(k=>h('span',{className:'cartaz'},pilha(ACORDES[k].s),h('b',{},ACORDES[k].nome))),tipos.indexOf(p.q),
      (i,ok)=>c.fim(ok,ACORDES[p.q].nome+'.',botaoTocar(p.arpejo,'Arpejado')),2));
    tocar(p.soar);
  }},
  {nome:'Monte',dica:'Escolha a 3ª e a 5ª até soar igual.',montar(c){
    const p=perguntaAcorde();let t3=null,t5=null;
    const meu=()=>[p.raiz,p.raiz+t3,p.raiz+t5];
    const linha=(rotulo,ops,por)=>{
      const bs=ops.map(([n,v])=>botao(n,()=>{por(v);bs.forEach(b=>b.classList.toggle('marcado',b.textContent===n));atualizar();if(t3!=null&&t5!=null)tocar(()=>acorde(meu(),0,1.4,.34))}));
      return h('div',{className:'monte'},h('span',{},rotulo),bs);
    };
    const conferir=botao('Conferir',()=>{
      const s=ACORDES[p.q].s,ok=t3===s[1]&&t5===s[2];conferir.hidden=true;
      c.fim(ok,`${ACORDES[p.q].nome}: ${p.midis.map(nomeMidi).join(', ')}.`,botaoTocar(p.arpejo,'Arpejado'));
    },'principal');
    const atualizar=()=>conferir.disabled=t3==null||t5==null;atualizar();
    c.por(h('div',{className:'dupla'},botaoTocar(p.soar,'O acorde'),botaoTocar(()=>{if(t3!=null&&t5!=null)acorde(meu(),0,1.6,.34)},'O meu')),
      linha('5ª',[['diminuta',6],['justa',7],['aumentada',8]],v=>t5=v),linha('3ª',[['menor',3],['maior',4]],v=>t3=v),
      h('p',{className:'mute centro'},'Fundamental: '+nomeMidi(p.raiz)),conferir);
    tocar(p.soar);
  }},
  {nome:'Compare',dica:'Ouça os quatro e escolha o igual ao misterioso.',montar(c){
    const p=perguntaAcorde(),tipos=['M','m','d','a'];let escolhido=null;
    const bs=tipos.map((k,i)=>botao('▶',()=>{
      if(c.feito)return tocar(()=>acorde(ACORDES[k].s.map(s=>p.raiz+s),0,1.6,.34));
      escolhido=i;bs.forEach((b,j)=>b.classList.toggle('marcado',j===i));ok.disabled=false;
      tocar(()=>acorde(ACORDES[k].s.map(s=>p.raiz+s),0,1.6,.34));
    },'amostra'));
    const ok=botao('É este',()=>{
      const certa=tipos.indexOf(p.q);ok.hidden=true;
      bs[escolhido].classList.add(escolhido===certa?'certa':'errada');bs[certa].classList.add('certa');
      bs.forEach((b,i)=>b.textContent=ACORDES[tipos[i]].nome);
      c.fim(escolhido===certa,ACORDES[p.q].nome+'.');
    },'principal');ok.disabled=true;
    c.por(botaoTocar(p.soar,'O misterioso','ouvir grande'),h('div',{className:'dupla'},bs),ok);
    tocar(p.soar);
  }}
]});

// ---------- Cadência ----------
function perguntaCadencia(){
  const tipos=['aut','pla','meia','int'],k=sortearNovo(tipos,'cadb'),cad=CADENCIAS.M[k],t=57+rnd(5);
  const soar=graus=>()=>graus.forEach((g,i)=>acorde(CAD_ACORDES.M[g].map(s=>t+s),i*.85,i===3?1.5:.82,.34));
  return{tipos,k,cad,soar,tocarTudo:soar(cad.p),texto:`${cad.nome}: ${cad.p.join(' – ')}.`};
}
BANCADA.push({id:'cadencia',cat:'harmonia',icone:'cadencia',nome:'Cadência',junta:'como a frase termina',variantes:[
  {nome:'Nomes',dica:'Cada cartão mostra o final da frase.',montar(c){
    const q=perguntaCadencia();
    c.por(botaoTocar(q.tocarTudo,'Ouvir','ouvir grande'),escolhas(c,q.tipos.map(k=>{const x=CADENCIAS.M[k];return h('span',{className:'cartaz'},h('b',{},x.nome),h('small',{},x.p.slice(2).join(' → ')))}),
      q.tipos.indexOf(q.k),(i,ok)=>c.fim(ok,q.texto),2));
    tocar(q.tocarTudo);
  }},
  {nome:'Complete',dica:'São quatro acordes. O primeiro é o I.',montar(c){
    const q=perguntaCadencia(),meu=['I',null,null,null];let casa=1;
    const casas=meu.map((_,i)=>botao('',()=>{if(i&&!c.feito){casa=i;desenhar()}},'acorde-casa'));
    const desenhar=()=>{casas.forEach((b,i)=>{b.textContent=meu[i]||'?';b.classList.toggle('marcado',i===casa&&!c.feito)});conferir.disabled=meu.includes(null)};
    const fichas=['I','IV','V','vi'].map(g=>botao(g,()=>{
      if(c.feito)return;meu[casa]=g;tocar(()=>acorde(CAD_ACORDES.M[g].map(s=>60+s),0,.8,.34));casa=Math.min(3,casa+1);desenhar();
    }));
    const conferir=botao('Conferir',()=>{
      conferir.hidden=true;c.feito=false;
      const ok=meu.every((g,i)=>g===q.cad.p[i]);
      casas.forEach((b,i)=>b.classList.add(meu[i]===q.cad.p[i]?'certa':'errada'));
      c.fim(ok,q.texto);desenhar();
    },'principal');
    desenhar();
    c.por(h('div',{className:'dupla'},botaoTocar(q.tocarTudo,'A frase'),botaoTocar(()=>{if(!meu.includes(null))q.soar(meu)()},'A minha')),
      h('div',{className:'quatro-c'},casas),h('div',{className:'quatro-c fichas'},fichas),conferir);
    tocar(q.tocarTudo);
  }}
]});

// ---------- Qual voz ----------
const NOME_VOZ=['Soprano','Contralto','Tenor','Baixo']; // de cima para baixo; no acorde o índice é 3−i
function perguntaMudanca(){
  let a,b,i,d;
  do{a=acordeSATB().midis;i=rnd(4);d=sortear([-2,-1,1,2]);b=a.slice();b[3-i]+=d}while(b.some((m,k)=>k&&m<=b[k-1]));
  return{a,b,i,d,antes:()=>{acorde(a,0,1.6,.34)},depois:()=>{acorde(b,0,1.6,.34)},
    ambos:()=>{acorde(a,0,1.6,.34);acorde(b,2,1.8,.34)},
    texto:`O ${NOME_VOZ[i].toLowerCase()} ${d>0?'subiu':'desceu'} ${Math.abs(d)===1?'meio tom':'um tom'}.`,
    soVoz:()=>{nota(a[3-i],0,1,.34);nota(b[3-i],1.1,1.2,.34)}};
}
// Acorde que soa sem parar e pode ser reafinado enquanto toca.
function sustentar(freqs){
  const c=acordar(),g=c.createGain(),onda=c.createPeriodicWave(new Float32Array(5),new Float32Array([0,1,.38,.2,.09]));
  g.gain.value=0;g.gain.setTargetAtTime(.13,c.currentTime,.08);g.connect(saida);
  const os=freqs.map(f=>{const o=c.createOscillator();o.setPeriodicWave(onda);o.frequency.value=f;o.connect(g);o.start();return o});
  return{mudar:(i,f)=>os[i].frequency.setTargetAtTime(f,c.currentTime,.02),
    parar(){g.gain.setTargetAtTime(0,c.currentTime,.03);os.forEach(o=>o.stop(c.currentTime+.2))}};
}
BANCADA.push({id:'voz',cat:'harmonia',icone:'vozes',nome:'Ouça as vozes',junta:'voz que muda · voz desafinada',variantes:[
  {nome:'Pauta viva',dica:'Dois acordes. Toque na voz que se mexeu.',montar(c){
    const q=perguntaMudanca();let feito=false;
    const faixas=NOME_VOZ.map((n,i)=>{
      const b=h('button',{type:'button',className:'faixa-voz'},h('b',{},n),h('i'));
      b.onclick=()=>{
        if(feito)return;feito=true;
        faixas[q.i].classList.add('certa',q.d>0?'sobe':'desce');if(i!==q.i)b.classList.add('errada');
        c.fim(i===q.i,q.texto,botaoTocar(q.soVoz,'Só essa voz'));
      };
      return b;
    });
    c.por(botaoTocar(q.ambos,'Ouvir','ouvir grande'),h('div',{className:'faixas'},faixas));
    tocar(q.ambos);
  }},
  {nome:'Antes e depois',dica:'Compare quantas vezes quiser. Diga quem foi e para onde.',montar(c){
    const q=perguntaMudanca();let feito=false;
    const linhas=NOME_VOZ.map((n,i)=>h('div',{className:'monte'},h('span',{},n),[1,-1].map(dir=>{
      const b=botao(dir>0?'↑':'↓',()=>{
        if(feito)return;feito=true;
        const ok=i===q.i&&dir===Math.sign(q.d);
        b.classList.add(ok?'certa':'errada');linhas[q.i].querySelectorAll('button')[q.d>0?0:1].classList.add('certa');
        c.fim(ok,q.texto,botaoTocar(q.soVoz,'Só essa voz'));
      },'seta');b.ariaLabel=`${n} ${dir>0?'subiu':'desceu'}`;return b;
    })));
    c.por(h('div',{className:'dupla'},botaoTocar(q.antes,'Antes','ouvir grande'),botaoTocar(q.depois,'Depois','ouvir grande')),linhas);
    tocar(q.ambos);
  }},
  {nome:'Afine',dica:'Uma voz está fora. Arraste até o acorde ficar limpo, sem batimento.',montar(c){
    const t=frequencia(55+rnd(4)),puro=[t/2,t*3/4,t*5/4,t*2],i=rnd(4),fora=sortear([-1,1])*(25+rnd(20));
    let som=null;const centsDe=()=>fora+Number(desliza.value)*.6,freq=()=>puro[3-i]*2**(centsDe()/1200);
    const desliza=h('input',{type:'range',min:-100,max:100,value:0,className:'grosso',oninput:()=>som?.mudar(3-i,freq())});
    desliza.ariaLabel='Afinação da voz';
    const desligar=()=>{som?.parar();som=null;liga.textContent='▶  Soar o acorde'};
    const liga=botao('▶  Soar o acorde',()=>{if(som)return desligar();const f=puro.slice();f[3-i]=freq();som=sustentar(f);liga.textContent='■  Parar'},'ouvir grande');
    c.aoSair(desligar);
    const pronto=botao('Está afinado',()=>{
      const erro=Math.round(centsDe()),ok=Math.abs(erro)<=8;desligar();pronto.hidden=true;desliza.disabled=true;
      c.fim(ok,Math.abs(erro)<=3?'Afinação justa.':`Ficou ${Math.abs(erro)} cents ${erro>0?'alto':'baixo'}.`,regua(erro,8));
    },'principal');
    c.por(liga,h('p',{className:'titulao'},h('b',{},NOME_VOZ[i])),desliza,h('div',{className:'pontas'},h('span',{},'mais grave'),h('span',{},'mais agudo')),pronto);
  }}
]});

// ---------- Ditado melódico ----------
function perguntaDitado(){
  const tonal=tonalidade(0,'M'),t=60;let g;
  do{g=[sortear([0,2,4])];while(g.length<4){const x=g.at(-1)+sortear([-2,-1,1,2]);if(x>=0&&x<=7)g.push(x)}}while(new Set(g).size<3);
  const midiG=x=>midiDe(grau(tonal,x,4)),midis=g.map(midiG);
  return{g,midis,midiG,tocarTudo:()=>depoisDaCadencia(t,'M',d=>melodia(midis,.75,d,.36)),so:()=>melodia(midis,.75,0,.36),
    texto:`Era ${g.map(x=>SILABAS.M[x%7]).join(', ')}.`};
}
BANCADA.push({id:'ditado',cat:'harmonia',icone:'ditado',nome:'Ditado melódico',junta:'tocar o que ouviu · qual partitura',variantes:[
  {nome:'Grade',dica:'Uma coluna por nota. Ouça a sua antes de conferir.',montar(c){
    const q=perguntaDitado(),meu=[q.g[0],null,null,null],celulas=[];
    const grade=h('div',{className:'grade-ditado'},[7,6,5,4,3,2,1,0].map(x=>[h('span',{},SILABAS.M[x%7]),[0,1,2,3].map(col=>{
      const b=botao('',()=>{if(c.feito)return;meu[col]=x;tocar(()=>nota(q.midiG(x),0,.5,.34));desenhar()});
      b.ariaLabel=`nota ${col+1}, ${SILABAS.M[x%7]}`;celulas.push({b,x,col});return b;
    })]));
    const conferir=botao('Conferir',()=>{
      conferir.hidden=true;const ok=meu.every((x,i)=>x===q.g[i]);
      celulas.forEach(({b,x,col})=>{if(q.g[col]===x)b.classList.add('certa');else if(meu[col]===x)b.classList.add('errada')});
      c.fim(ok,q.texto);
    },'principal');
    const desenhar=()=>{celulas.forEach(({b,x,col})=>b.classList.toggle('cheia',meu[col]===x));conferir.disabled=meu.includes(null)};
    desenhar();
    c.por(h('div',{className:'dupla'},botaoTocar(q.tocarTudo,'A melodia'),botaoTocar(()=>{if(!meu.includes(null))melodia(meu.map(q.midiG),.6,0,.34)},'A minha')),grade,conferir);
    tocar(q.tocarTudo);
  }},
  {nome:'Teclado',dica:'A primeira nota está marcada. Toque as quatro.',montar(c){
    const q=perguntaDitado(),tocadas=[],casas=q.midis.map(()=>h('span',{className:'casa'}));
    const mostrar=()=>casas.forEach((x,i)=>x.textContent=tocadas[i]!=null?nomeMidi(tocadas[i]):'');
    const piano=teclado({de:59,ate:74,marcas:{[q.midis[0]]:true},aoTocar:m=>{
      if(c.feito||tocadas.length>=4)return;tocadas.push(m);mostrar();
      if(tocadas.length<4)return;
      casas.forEach((x,i)=>x.classList.add(tocadas[i]===q.midis[i]?'certa':'errada'));
      c.fim(tocadas.every((v,i)=>v===q.midis[i]),q.texto,botaoTocar(q.so,'A melodia'));
    }});piano.classList.add('grande');
    c.por(botaoTocar(q.tocarTudo,'Ouvir','ouvir grande'),h('div',{className:'casas'},casas),piano,botao('⌫ Apagar',()=>{if(!c.feito){tocadas.pop();mostrar()}},'link'));
    tocar(q.tocarTudo);
  }},
  {nome:'Partituras',dica:'Três partituras, uma é a que soou.',montar(c){
    const v=vozAtual(),tonal=tonalidade(sortear([0,1,-1]),'M'),certa=melodiaEscrita(tonal,v.clave,{notas:5,saltos:[-2,-1,1,2]});
    const chave=m=>m.map(midiDe).join(),ops=[certa],vistas=new Set([chave(certa)]);
    while(ops.length<3){const x=alterar(certa,1+rnd(certa.length-1),tonal,v.clave,[-2,-1,1,2]);if(!vistas.has(chave(x))){vistas.add(chave(x));ops.push(x)}}
    const ordem=embaralhar(ops),soar=()=>tocarNotas(certa);
    c.por(botaoTocar(soar,'Ouvir','ouvir grande'),escolhas(c,ordem.map(m=>pauta({notas:m.map(n=>({n})),clave:v.clave,tom:tonal,largura:300})),ordem.indexOf(certa),
      (i,ok)=>c.fim(ok,`Soou ${certa.map(nomeDe).join(', ')}.`),1));
    tocar(soar);
  }}
]});

// ---------- Ache o erro ----------
function perguntaErro(){
  const v=vozAtual(),tonal=tonalidade(sortear([0,1,-1]),'M'),mel=melodiaEscrita(tonal,v.clave,{notas:7,saltos:[-2,-1,1,2]});
  const i=2+rnd(mel.length-2),errada=alterar(mel,i,tonal,v.clave,[-2,-1,1,2]),t=tonicaNaFaixa(tonal,53,67);
  return{v,tonal,mel,i,errada,t,soar:()=>depoisDaCadencia(t,'M',d=>melodia(errada.map(midiDe),.7,d,.36)),
    certaSoar:()=>melodia(mel.map(midiDe),.7,0,.36),texto:`Na ${i+1}ª nota estava escrito ${nomeDe(mel[i])} e soou ${nomeDe(errada[i])}.`};
}
BANCADA.push({id:'erro',cat:'harmonia',icone:'erro',nome:'Ache o erro',junta:'uma nota soa diferente da escrita',variantes:[
  {nome:'Na partitura',dica:'Depois de ouvir, toque na nota errada.',montar(c){
    const q=perguntaErro(),lugar=h('div');let feito=false;
    const desenhar=cores=>lugar.replaceChildren(pauta({notas:q.mel.map(n=>({n})),clave:q.v.clave,tom:q.tonal,cores,aoTocar:k=>{
      if(feito)return;feito=true;
      desenhar({[q.i]:'var(--certo)',...(k===q.i?{}:{[k]:'var(--errado)'})});
      c.fim(k===q.i,q.texto,botaoTocar(q.certaSoar,'Como está escrito'));
    }}));
    desenhar({});c.por(botaoTocar(q.soar,'Ouvir','ouvir grande'),lugar);tocar(q.soar);
  }},
  {nome:'Na hora',dica:'Acompanhe a partitura e aperte assim que ouvir o erro.',montar(c){
    const q=perguntaErro(),lugar=h('div');let inicio=null,passo=0;
    const desenhar=cores=>lugar.replaceChildren(pauta({notas:q.mel.map(n=>({n})),clave:q.v.clave,tom:q.tonal,cores}));
    const agora=h('button',{type:'button',className:'pad redondo',disabled:true},'Agora!');
    const fechar=(ok,texto)=>{
      parar();agora.hidden=ouvir.hidden=true;desenhar({[q.i]:ok?'var(--certo)':'var(--errado)'});
      c.fim(ok,texto,botaoTocar(q.certaSoar,'Como está escrito'));
    };
    agora.addEventListener('pointerdown',ev=>{
      ev.preventDefault();if(inicio==null||c.feito)return;
      const t=audio.currentTime-inicio-q.i*.7,ok=t>=0&&t<=1.3;
      fechar(ok,(ok?'Pegou. ':t<0?'Cedo demais. ':'Tarde demais. ')+q.texto);
    });
    let fimT;
    const ouvir=botao('▶  Começar',()=>{
      acordar();parar();clearTimeout(fimT);const d=q.soar()-q.mel.length*.7;inicio=audio.currentTime+.06+d;agora.disabled=false;
      fimT=c.depois(d+q.mel.length*.7+1,()=>{if(!c.feito)fechar(false,'Passou. '+q.texto)});
    },'ouvir grande');
    desenhar({});c.por(ouvir,lugar,agora);
  }}
]});
