// ---------- Ritmo ----------
// Nível médio: semínimas, colcheias, mínimas e ponto de aumento, sempre em 4/4.
const CEL_MEDIO=[['q',1],['8 8',1],['q. 8',2],['h',2]];
function compassoMedio(){
  const cels=[];let t=0;
  while(t<4){const x=sortear(CEL_MEDIO);if(t+x[1]>4||(x[1]===2&&t%2))continue;cels.push(x[0]);t+=x[1]}
  return cels;
}
function fraseMedia(){
  for(;;){const f=[compassoMedio(),compassoMedio()];if(f.flat().includes('8 8')||f.flat().includes('q. 8'))return f}
}
const BPM=72,TEMPO=60/BPM,S16=TEMPO/4;
function exemploRitmo(){
  const cels=fraseMedia(),compassos=emCompassos(cels),ataques=ataquesDe(compassos);
  return{cels,compassos,ataques,
    // 4 estalos de contagem e o ritmo; devolve quando o ritmo começa (relógio do áudio).
    modelo(){for(let i=0;i<12;i++)estalo(i*TEMPO,i%4===0,i<4?.4:.08);tocarRitmo(compassos,S16,4*TEMPO);return audio.currentTime+.06+4*TEMPO}};
}
// Área de toque que anota os instantes.
function tambor(c,rotulo,aoTocar){
  const b=h('button',{type:'button',className:'pad redondo',disabled:true},rotulo);
  b.addEventListener('pointerdown',ev=>{
    ev.preventDefault();if(!audio||b.disabled)return;
    b.classList.add('apertada');setTimeout(()=>b.classList.remove('apertada'),90);aoTocar(audio.currentTime);
  });
  return b;
}
function julgar(ex,base,toques){
  const esperados=ex.ataques.map(a=>base+a.pos*S16),r=corrigirRitmo(esperados,toques.filter(t=>t>base-TEMPO*.5));
  const certos=r.acertou.filter(Boolean).length;
  return{...r,certos,ok:certos===esperados.length&&!r.sobras,texto:`${certos} de ${esperados.length} no tempo${r.sobras?`, ${r.sobras} a mais`:''}.`};
}
// Linha do tempo: em cima o certo, embaixo os seus toques.
function linhaDoTempo(ex,base,toques,r){
  const total=32*S16,x=t=>Math.max(0,Math.min(100,100*t/total))+'%';
  const ponto=(t,cls)=>{const i=h('i',{className:cls});i.style.left=x(t);return i};
  return h('div',{className:'tempo-l'},
    h('div',{},h('span',{},'certo'),ex.ataques.map((a,i)=>ponto(a.pos*S16,r.acertou[i]?'bom':'ruim'))),
    h('div',{},h('span',{},'você'),toques.map(t=>ponto(t-base-r.atraso,''))));
}

BANCADA.push({id:'bater',cat:'ritmo',icone:'bater',nome:'Bata o ritmo',junta:'lendo · de ouvido (eco)',variantes:[
  {nome:'Partitura',dica:'Leia e bata. As luzes marcam o tempo.',montar(c){
    const ex=exemploRitmo(),lugar=h('div'),luzes=h('div',{className:'luzes'},[0,1,2,3].map(()=>h('i')));
    let base=null,toques=[];
    const desenhar=cores=>lugar.replaceChildren(pautaRitmo({compassos:ex.compassos,cores}));
    const pad=tambor(c,'Bata',t=>toques.push(t));
    const ir=botao('▶  Começar',()=>{
      acordar();parar();ir.hidden=true;pad.disabled=false;toques=[];
      for(let i=0;i<12;i++)estalo(i*TEMPO,i%4===0,i<4?.45:.12);
      base=audio.currentTime+.06+4*TEMPO;
      c.quadro(()=>{
        const n=Math.floor((audio.currentTime-base)/TEMPO);
        [...luzes.children].forEach((l,i)=>l.className=i===mod(n,4)&&n<8?(n<0?'conta':'vale'):'');
        if(audio.currentTime<base+8.6*TEMPO)return;
        const r=julgar(ex,base,toques),cores={};
        ex.ataques.forEach((a,i)=>a.figuras.forEach(f=>cores[f]=r.acertou[i]?'var(--certo)':'var(--errado)'));
        desenhar(cores);pad.hidden=true;c.fim(r.ok,r.texto,linhaDoTempo(ex,base,toques,r));return false;
      });
    },'principal');
    desenhar({});c.por(lugar,luzes,pad,ir);
  }},
  {nome:'Pista',dica:'Bata quando cada bloco chegar na linha.',montar(c){
    const ex=exemploRitmo(),PX=110,linha=h('i',{className:'linha-agora'}),trilha=h('div',{className:'correndo'});
    const blocos=ex.ataques.map(a=>{const b=h('i',{className:'bloco-r'});b.style.left=a.pos*S16*PX+'px';b.style.width=Math.max(14,a.dur*S16*PX-5)+'px';return b});
    trilha.append(...blocos);
    const pista=h('div',{className:'pista'},trilha,linha);
    let base=null,toques=[];
    const pad=tambor(c,'Bata',t=>{
      toques.push(t);
      // Acende na hora o bloco que está na linha.
      const i=ex.ataques.findIndex(a=>Math.abs(t-.05-base-a.pos*S16)<.14);
      if(i>=0)blocos[i].classList.add('bom');
    });
    const ir=botao('▶  Começar',()=>{
      acordar();parar();ir.hidden=true;pad.disabled=false;toques=[];
      for(let i=0;i<12;i++)estalo(i*TEMPO,i%4===0,i<4?.45:.12);
      base=audio.currentTime+.06+4*TEMPO;
      c.quadro(()=>{
        trilha.style.transform=`translateX(${(base-audio.currentTime)*PX}px)`;
        if(audio.currentTime<base+8.6*TEMPO)return;
        const r=julgar(ex,base,toques);
        blocos.forEach((b,i)=>b.className='bloco-r '+(r.acertou[i]?'bom':'ruim'));
        pad.hidden=pista.hidden=true;c.fim(r.ok,r.texto,linhaDoTempo(ex,base,toques,r),pautaRitmo({compassos:ex.compassos}));return false;
      });
    },'principal');
    c.por(pista,pad,ir);trilha.style.transform='translateX(10px)';
  }},
  {nome:'Eco',dica:'Sem partitura: ouça e repita.',montar(c){
    const ex=exemploRitmo();let base=null,toques=[],ouviu=false;
    const dica=h('p',{className:'dica'}),pad=tambor(c,'Bata',t=>{toques.push(t);if(toques.length===1){
      // O primeiro toque marca o começo; daí valem as distâncias.
      base=t-ex.ataques[0].pos*S16;
      c.depois(8.6*TEMPO,()=>{const r=julgar(ex,base,toques);pad.hidden=ouvir.hidden=true;dica.textContent='';
        c.fim(r.ok,r.texto,linhaDoTempo(ex,base,toques,r),pautaRitmo({compassos:ex.compassos}))});
    }});
    const ouvir=botao('▶  Ouvir',()=>{
      acordar();parar();toques=[];pad.disabled=true;dica.textContent='Ouça…';
      const ini=ex.modelo();
      c.depois(ini-audio.currentTime+8*TEMPO,()=>{pad.disabled=false;dica.textContent='Sua vez, quando quiser.'});
    },'ouvir grande');
    c.por(ouvir,dica,pad);
  }}
]});

// ---------- Ditado rítmico ----------
// Figuras soltas, sem pauta, para os blocos.
function figurinha(cel){
  return comVex((V,caixa)=>{
    const{ctx}=tela_svg(V,caixa,90,70);
    const st=new V.Stave(0,-18,90,{left_bar:false,right_bar:false});
    st.setConfigForLines([0,1,2,3,4].map(()=>({visible:false})));st.setContext(ctx).draw();
    const notas=fig(cel).map(f=>{const s=new V.StaveNote({keys:['b/4'],duration:f.d.replace('.',''),dots:f.d.endsWith('.')?1:0,stem_direction:1});if(f.d.endsWith('.'))V.Dot.buildAndAttach([s],{all:true});return s});
    const voz=new V.Voice({num_beats:4,beat_value:4}).setStrict(false).addTickables(notas);
    const barras=V.Beam.generateBeams(notas,{groups:[new V.Fraction(cel==='q. 8'?1:1,4)],stem_direction:1});
    new V.Formatter().joinVoices([voz]).format([voz],Math.min(60,notas.length*30));
    voz.draw(ctx,st);barras.forEach(b=>b.setContext(ctx).draw());
  },90);
}
BANCADA.push({id:'ditadorit',cat:'ritmo',icone:'ritmo',nome:'Ditado rítmico',junta:'qual ritmo soou',variantes:[
  {nome:'Caixinhas',dica:'Cada caixa é uma colcheia. Marque onde há ataque.',montar(c){
    const ex=exemploRitmo(),certo=new Set(ex.ataques.map(a=>a.pos/2)),meu=new Set([0]),caixas=[];
    const meuSom=()=>{for(let i=0;i<8;i++)estalo(i*TEMPO,i%4===0,.1);[...meu].sort((a,b)=>a-b).forEach((p,i,v)=>tom(440,p*TEMPO/2,((v[i+1]??16)-p)*TEMPO/2*.85,.34,TIMBRES.suave))};
    const linha=ini=>h('div',{className:'caixinhas'},[0,1,2,3,4,5,6,7].map(k=>{
      const p=ini+k,b=botao(k%2?'e':String(k/2+1),()=>{if(c.feito)return;meu.has(p)?meu.delete(p):meu.add(p);b.classList.toggle('cheia',meu.has(p))},k%2?'':'forte');
      if(meu.has(p))b.classList.add('cheia');caixas[p]=b;return b;
    }));
    const conferir=botao('Conferir',()=>{
      conferir.hidden=true;let ok=true;
      caixas.forEach((b,p)=>{if(certo.has(p))b.classList.add('certa');else if(meu.has(p))b.classList.add('errada');if(certo.has(p)!==meu.has(p))ok=false});
      c.fim(ok,'O ritmo era este:',pautaRitmo({compassos:ex.compassos}));
    },'principal');
    c.por(h('div',{className:'dupla'},botaoTocar(ex.modelo,'O ritmo'),botaoTocar(meuSom,'O meu')),linha(0),linha(8),conferir);
    tocar(ex.modelo);
  }},
  {nome:'Blocos',dica:'Monte um compasso com as figuras.',montar(c){
    let cels;do cels=compassoMedio();while(!cels.includes('8 8')&&!cels.includes('q. 8'));
    const meu=[],tempos=x=>x.reduce((s,n)=>s+CEL_MEDIO.find(e=>e[0]===n)[1],0);
    const soar=lista=>()=>{for(let i=0;i<8;i++)estalo(i*TEMPO,i%4===0,i<4?.4:.08);if(lista.length)tocarRitmo(emCompassos([lista]),S16,4*TEMPO)};
    const montado=h('div',{className:'montado'});
    const conferir=botao('Conferir',()=>{
      conferir.hidden=true;const ok=assinatura([meu])===assinatura([cels]);
      c.fim(ok,'O compasso era este:',pautaRitmo({compassos:emCompassos([cels])}));
    },'principal');
    const desenhar=()=>{
      montado.replaceChildren(...meu.map((n,i)=>{const b=botao('',()=>{if(!c.feito){meu.splice(i,1);desenhar()}},'peca');b.style.flex=CEL_MEDIO.find(e=>e[0]===n)[1];b.append(figurinha(n));return b}));
      const falta=4-tempos(meu);if(falta){const v=h('span',{className:'vago'});v.style.flex=falta;montado.append(v)}
      conferir.disabled=!!falta;
    };
    desenhar();
    const pecas=h('div',{className:'dupla'},CEL_MEDIO.map(([n,d])=>{const b=botao('',()=>{if(!c.feito&&tempos(meu)+d<=4){meu.push(n);desenhar()}},'peca');b.ariaLabel=n;b.append(figurinha(n));return b}));
    c.por(h('div',{className:'dupla'},botaoTocar(soar(cels),'O ritmo'),botaoTocar(soar(meu),'O meu')),montado,pecas,conferir);
    tocar(soar(cels));
  }},
  {nome:'Partituras',dica:'Três partituras, uma é a que soou.',montar(c){
    const ex=exemploRitmo(),vistas=new Set([assinatura(ex.cels)]),ops=[ex.cels];
    while(ops.length<3){
      const novo=ex.cels.map(x=>[...x]),k=rnd(2),i=rnd(novo[k].length),d=CEL_MEDIO.find(e=>e[0]===novo[k][i])[1];
      novo[k][i]=sortear(CEL_MEDIO.filter(e=>e[1]===d))[0];
      if(!vistas.has(assinatura(novo))){vistas.add(assinatura(novo));ops.push(novo)}
    }
    const ordem=embaralhar(ops);
    c.por(botaoTocar(ex.modelo,'Ouvir','ouvir grande'),escolhas(c,ordem.map(x=>pautaRitmo({compassos:emCompassos(x),largura:320})),ordem.indexOf(ex.cels),(i,ok)=>c.fim(ok,ok?'É esse.':'Era o marcado em verde.'),1));
    tocar(ex.modelo);
  }}
]});

// ---------- Pulso ----------
const PULSO_BPM=84,PT=60/PULSO_BPM;
BANCADA.push({id:'pulso',cat:'ritmo',icone:'pulso',nome:'Pulso',junta:'manter o tempo no silêncio',variantes:[
  {nome:'Contínuo',dica:'Bata junto e continue quando o som sumir.',montar(c){
    const com=8,sem=8;let toques=[],base=0;const dica=h('p',{className:'dica'}),farol=h('div',{className:'farol'});
    const pad=tambor(c,'Bata',t=>toques.push(t));
    const ir=botao('▶  Começar',()=>{
      acordar();parar();ir.hidden=true;pad.disabled=false;toques=[];
      for(let i=0;i<com;i++)estalo(i*PT,i%4===0,.45);
      for(let i=com+sem;i<com+sem+2;i++)estalo(i*PT,true,.45);
      base=audio.currentTime+.06;
      c.quadro(()=>{
        const n=(audio.currentTime-base)/PT,mudo=n>com-.5&&n<com+sem-.5;
        farol.style.opacity=mudo?0:n<0?0:1-.8*(n%1);
        dica.textContent=mudo?'Silêncio. Continue!':n<com?'Com o som':'Voltou';
        if(n<com+sem+2)return;
        const r=corrigirPulso(toques,base,PT,com,sem);pad.hidden=true;dica.textContent='';
        c.fim(r.certo,r.faltaram?`Faltaram ${r.faltaram} batidas.`:Math.abs(r.deriva)<.04?'Voltou em cima.':`${Math.round(Math.abs(r.deriva)*1000)} ms ${r.deriva<0?'adiantado':'atrasado'}.`);return false;
      });
    },'principal');
    c.por(farol,dica,pad,ir);
  }},
  {nome:'Um toque',dica:'Conte em silêncio 2 compassos e toque uma vez no próximo 1.',montar(c){
    let base=0,toques=[];const dica=h('p',{className:'dica'}),farol=h('div',{className:'farol'}),alvo=()=>base+16*PT;
    const pad=tambor(c,'1!',t=>{
      if(t<base+12*PT)return;
      const d=Math.round((t-alvo()-.03)*1000);pad.disabled=true;pad.hidden=true;parar();dica.textContent='';
      c.fim(Math.abs(d)<=120,Math.abs(d)<=40?'Exato.':`${Math.abs(d)} ms ${d<0?'antes':'depois'}.`);
    });
    const ir=botao('▶  Começar',()=>{
      acordar();parar();ir.hidden=true;pad.disabled=false;
      for(let i=0;i<8;i++)estalo(i*PT,i%4===0,.45);
      base=audio.currentTime+.06;
      c.quadro(()=>{
        if(c.feito)return false;
        const n=(audio.currentTime-base)/PT;
        farol.style.opacity=n>=0&&n<7.5?1-.8*(n%1):0;
        dica.textContent=n<7.5?'Sinta o pulso':'Silêncio… toque no 1 depois de 2 compassos';
        if(n<22)return;
        pad.hidden=true;dica.textContent='';c.fim(false,'Passou do ponto.');return false;
      });
    },'principal');
    c.por(farol,dica,pad,ir);
  }}
]});
