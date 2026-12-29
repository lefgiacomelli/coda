// ---------- Formas de responder ----------
// Cada exercício devolve uma pergunta com um "tipo"; aqui está como cada tipo aparece e é corrigido.
// api: responder(certo,{item,texto,cents}) uma única vez por pergunta.
const botaoOuvir=(tocar,rotulo='Ouvir de novo')=>botao('▶  '+rotulo,()=>{acordar();parar();tocar()},'ouvir');
function tocarLogo(tocar){acordar();parar();tocar()}

const RESPOSTAS={
  escolha(q,api){
    let feito=false;
    const botoes=q.opcoes.map((o,i)=>{
      const conteudo=o instanceof Node?o:typeof o==='object'?[h('b',{},o.rotulo),o.sub&&h('small',{},o.sub)]:o;
      const b=h('button',{type:'button',className:'opcao'},conteudo);
      b.onclick=()=>{
        if(feito)return;feito=true;
        const certo=i===q.certa;
        b.classList.add(certo?'certa':'errada');botoes[q.certa].classList.add('certa');
        api.responder(certo,{item:q.item,texto:q.explicacao});
        const depois=certo?q.aoAcertar:q.aoErrar;
        if(depois){acordar();parar();depois()}
      };
      return b;
    });
    const el=h('div',{},q.visual,q.tocar&&botaoOuvir(q.tocar),h('div',{className:'opcoes'+(q.colunas===1?' uma':q.colunas===3?' tres':q.colunas===4?' quatro':'')},botoes));
    if(q.tocar)tocarLogo(q.tocar);
    return{el};
  },

  teclado(q,api){
    const tocadas=[];let feito=false;
    const casas=q.esperado.map(()=>h('span',{className:'casa'}));
    const mostrar=()=>casas.forEach((c,i)=>c.textContent=tocadas[i]!=null?nomeMidi(tocadas[i]):'');
    const apagar=botao('⌫ Apagar',()=>{if(!feito){tocadas.pop();mostrar()}},'link');
    const piano=teclado({de:q.de,ate:q.ate,marcas:{[q.esperado[0]]:true},aoTocar:m=>{
      if(feito||tocadas.length>=q.esperado.length)return;
      tocadas.push(m);mostrar();
      if(tocadas.length===q.esperado.length){
        feito=true;const certo=tocadas.every((v,i)=>v===q.esperado[i]);
        casas.forEach((c,i)=>c.classList.add(tocadas[i]===q.esperado[i]?'certa':'errada'));
        api.responder(certo,{item:q.item,texto:q.explicacao});
      }
    }});
    const el=h('div',{},botaoOuvir(q.tocar),h('div',{className:'casas'},casas),piano,apagar);
    tocarLogo(q.tocar);
    return{el};
  },

  erro(q,api){
    let feito=false;
    const lugar=h('div');
    const desenhar=cores=>lugar.replaceChildren(pauta({...q.pauta,cores,aoTocar:i=>{
      if(feito)return;feito=true;
      const certo=i===q.indice;
      desenhar({[q.indice]:'var(--certo)',...(certo?{}:{[i]:'var(--errado)'})});
      api.responder(certo,{item:q.item,texto:q.explicacao});
    }}));
    desenhar({});
    const el=h('div',{},botaoOuvir(q.tocar),lugar,aviso('Toque na nota que soou diferente.'));
    tocarLogo(q.tocar);
    return{el};
  },

  canto(q,api){
    let relogio=null,ouvirDe=0,atual=0,firme=0,antes=0,passado=0,feito=false,recentes=[],desvios=[],todos=[];
    const dica=h('p',{className:'dica'},''),med=medidor(q.tolerancia*2),lugar=h('div');
    dica.setAttribute('aria-live','polite');
    const fone=guardado.ler('fone',false);
    const desenharVisual=()=>{if(q.visual)lugar.replaceChildren(q.visual(atual))};
    const sustentar=q.sustentar||1,limite=q.limite||12;
    const passos=q.alvos.length>1?h('p',{className:'mute'},''):null;
    function tocarReferencia(){
      acordar();parar();
      const dur=q.referencia(fone);
      ouvirDe=performance.now()+dur*1000+250;recentes=[];firme=0;
    }
    function fim(certo,extra){
      if(feito)return;feito=true;clearInterval(relogio);parar();
      med.mostrar(null);ouvir.hidden=pular.hidden=true;
      const media=todos.length?Math.round(todos.reduce((s,v)=>s+v,0)/todos.length):null;
      const afina=media==null?'':media===0?'Afinação em cheio. ':`Você ficou em média ${Math.abs(media)} cents ${media>0?'acima':'abaixo'}. `;
      dica.textContent='';
      api.responder(certo,{item:q.item,texto:(extra?extra+' ':'')+(certo?afina:'')+(q.explicacao||''),cents:certo?media:null});
      if(!certo&&q.gabarito){acordar();q.gabarito()}
    }
    function medir(){
      if(!el.isConnected){clearInterval(relogio);return}
      const agora=performance.now();
      if(!mic)return;
      if(agora<ouvirDe){dica.textContent='Ouça…';antes=0;med.mostrar(null);return}
      const passo=antes?Math.min((agora-antes)/1000,.15):0;antes=agora;passado+=passo;
      if(passado>limite)return fim(false,'Tempo esgotado.');
      const hz=mic.ler(),alvo=q.alvos[atual];
      if(hz==null){recentes=[];firme=Math.max(0,firme-passo);med.mostrar(null);dica.textContent='Cante!'}
      else{
        // Mediana das últimas leituras, para o ponteiro não tremer.
        recentes.push(desvioDe(hz,alvo.f));if(recentes.length>5)recentes.shift();
        const c=[...recentes].sort((a,b)=>a-b)[recentes.length>>1];
        med.mostrar(c);
        if(Math.abs(c)<=q.tolerancia){firme+=passo;desvios.push(c);dica.textContent='Aí! Segure.'}
        else{
          firme=Math.max(0,firme-2*passo);if(!firme)desvios=[];
          dica.textContent=c<0?(c<-100?'Bem mais agudo ↑':'Suba um pouco ↑'):(c>100?'Bem mais grave ↓':'Desça um pouco ↓');
        }
      }
      med.encher(firme/sustentar);
      if(firme>=sustentar){
        todos.push(...desvios);atual++;firme=0;passado=0;desvios=[];recentes=[];
        if(atual>=q.alvos.length){med.encher(1);return fim(true)}
        ouvirDe=performance.now()+350;contar();desenharVisual();
      }
    }
    const contar=()=>{if(passos)passos.textContent=`Nota ${atual+1} de ${q.alvos.length}`};
    async function comecar(){
      erro.textContent='';comecarB.disabled=true;
      try{await abrirMic()}catch(e){console.error(e);erro.textContent=erroDoMic(e);comecarB.disabled=false;return}
      if(!el.isConnected)return fecharMic();
      comecarB.hidden=true;corpo.hidden=false;
      tocarReferencia();clearInterval(relogio);relogio=setInterval(medir,50);
    }
    const erro=h('p',{className:'erro'});
    const comecarB=botao('🎤  Começar a cantar',comecar,'principal');
    const ouvir=botaoOuvir(tocarReferencia);
    const pular=botao('Não consegui, pular',()=>fim(false,'Pulou.'),'link');
    const corpo=h('div',{hidden:true},ouvir,passos,med.el,dica,pular);
    const el=h('div',{},lugar,comecarB,erro,corpo);
    const escondeu=()=>{
      if(!document.hidden||feito)return;
      clearInterval(relogio);parar();fecharMic();antes=0;
      comecarB.textContent='🎤  Continuar';comecarB.hidden=false;comecarB.disabled=false;corpo.hidden=true;
    };
    document.addEventListener('visibilitychange',escondeu);
    contar();desenharVisual();
    if(mic)queueMicrotask(comecar);
    return{el,parar(){clearInterval(relogio);document.removeEventListener('visibilitychange',escondeu)}};
  },

  ritmo(q,api){
    const composto=q.formula.endsWith('/8');
    const porTempo=composto?6:4,s16=60/q.bpm/porTempo,tempo=60/q.bpm;
    const figuras=q.compassos.flat(),ataques=ataquesDe(q.compassos);
    const total=q.compassos.length*Number(q.formula.split('/')[0])*16/Number(q.formula.split('/')[1]);
    const temposTotais=total/porTempo,porCompasso=temposTotais/q.compassos.length;
    let toques=null,base=0,fimT=null,feito=false;
    const lugar=h('div'),dica=h('p',{className:'dica'},q.oculto?'Ouça o ritmo quantas vezes quiser e depois repita.':'Leia, conte e toque quando estiver pronto.');
    const desenhar=cores=>lugar.replaceChildren(pautaRitmo({compassos:q.compassos,formula:q.formula,cores}));
    if(!q.oculto)desenhar({});
    const pad=h('button',{type:'button',className:'pad',disabled:true},'Toque aqui');
    pad.addEventListener('pointerdown',ev=>{
      ev.preventDefault();if(!toques||!audio)return;
      toques.push(audio.currentTime);pad.classList.add('apertada');setTimeout(()=>pad.classList.remove('apertada'),90);
      tom(233,-.06,.09,.3,TIMBRES.piano);
    });
    const ouvirRitmo=()=>{
      acordar();parar();clearTimeout(fimT);toques=null;pad.disabled=true;valer.disabled=false;
      for(let i=0;i<porCompasso;i++)estalo(i*tempo,i===0,.3);
      const ini=porCompasso*tempo;
      for(let i=0;i<temposTotais;i++)estalo(ini+i*tempo,i%porCompasso===0,.09);
      tocarRitmo(q.compassos,s16,ini);
    };
    function comecar(){
      acordar();parar();clearTimeout(fimT);
      const contagem=Math.max(4,porCompasso);
      for(let i=0;i<contagem+temposTotais;i++)estalo(i*tempo,i%porCompasso===0,i<contagem?.45:.12);
      base=audio.currentTime+.06+contagem*tempo;toques=[];
      pad.disabled=false;valer.disabled=true;if(ouvir)ouvir.disabled=true;
      dica.textContent='Contagem… entre depois dos estalos fortes.';
      fimT=setTimeout(corrigir,(contagem+temposTotais+.7)*tempo*1000);
    }
    function corrigir(){
      if(!el.isConnected||feito)return;
      const dados=toques.filter(t=>t>base-tempo*.5);toques=null;
      const esperado=ataques.map(a=>({...a,t:base+a.pos*s16}));
      const r=corrigirRitmo(esperado.map(e=>e.t),dados);
      feito=true;pad.hidden=valer.hidden=true;if(ouvir)ouvir.hidden=true;
      const cores={};esperado.forEach((e,i)=>e.figuras.forEach(f=>cores[f]=r.acertou[i]?'var(--certo)':'var(--errado)'));
      desenhar(cores);
      const certos=r.acertou.filter(Boolean).length,certo=certos===esperado.length&&!r.sobras;
      dica.textContent='';
      api.responder(certo,{item:q.item,texto:`${certos} de ${esperado.length} no tempo${r.sobras?`, ${r.sobras} toque(s) a mais`:''}.`});
    }
    const ouvir=q.oculto?botaoOuvir(ouvirRitmo,'Ouvir o ritmo'):null;
    const valer=botao(q.oculto?'Agora é minha vez':'Começar',comecar,'principal');
    if(q.oculto){valer.disabled=true;queueMicrotask(ouvirRitmo)}
    const el=h('div',{},ouvir,lugar,dica,valer,pad);
    return{el,parar(){clearTimeout(fimT);toques=null}};
  },

  pulso(q,api){
    const tempo=60/q.bpm;let toques=null,base=0,fimT=null,fase=null,feito=false;
    const dica=h('p',{className:'dica'},`Toque junto com os ${q.comSom} estalos e continue no mesmo pulso quando eles sumirem.`);
    const pad=h('button',{type:'button',className:'pad',disabled:true},'Toque o pulso');
    pad.addEventListener('pointerdown',ev=>{
      ev.preventDefault();if(!toques||!audio)return;
      toques.push(audio.currentTime);pad.classList.add('apertada');setTimeout(()=>pad.classList.remove('apertada'),90);
    });
    function comecar(){
      acordar();parar();clearTimeout(fimT);clearInterval(fase);
      for(let i=0;i<q.comSom;i++)estalo(i*tempo,i%4===0,.45);
      const volta=q.comSom+q.silencio;
      for(let i=volta;i<volta+2;i++)estalo(i*tempo,true,.45);
      base=audio.currentTime+.06;toques=[];pad.disabled=false;valer.disabled=true;
      fase=setInterval(()=>{
        if(!el.isConnected)return clearInterval(fase);
        const n=(audio.currentTime-base)/tempo;
        dica.textContent=n<q.comSom-.5?'Com o metrônomo…':n<volta-.5?'Silêncio. Continue!':'Voltou.';
      },80);
      fimT=setTimeout(corrigir,(volta+2)*tempo*1000);
    }
    function corrigir(){
      clearInterval(fase);
      if(!el.isConnected||feito)return;
      feito=true;const dados=toques;toques=null;pad.hidden=valer.hidden=true;
      const r=corrigirPulso(dados,base,tempo,q.comSom,q.silencio);
      dica.textContent='';
      const texto=r.faltaram>0?`Faltaram ${r.faltaram} batidas no silêncio.`
        :Math.abs(r.deriva)<.04?'Você voltou em cima do pulso.'
        :`No fim do silêncio você estava ${Math.round(Math.abs(r.deriva)*1000)} ms ${r.deriva<0?'adiantado':'atrasado'} (${r.deriva<0?'correu':'arrastou'}).`;
      api.responder(r.certo,{item:q.item,texto});
    }
    const valer=botao('Começar',comecar,'principal');
    const el=h('div',{},dica,valer,pad);
    return{el,parar(){clearTimeout(fimT);clearInterval(fase);toques=null}};
  }
};

// Posições (em semicolcheias) em que há ataque, com as figuras que cada ataque cobre (ligaduras).
function ataquesDe(compassos){
  const lista=[];let pos=0,i=0,ligada=false;
  for(const f of compassos.flat()){
    if(ligada){const a=lista[lista.length-1];a.dur+=TICKS[f.d];a.figuras.push(i)}
    else if(!f.pausa)lista.push({pos,dur:TICKS[f.d],figuras:[i]});
    ligada=!!f.ligada;pos+=TICKS[f.d];i++;
  }
  return lista;
}
function tocarRitmo(compassos,s16,quando){
  ataquesDe(compassos).forEach(a=>tom(440,quando+a.pos*s16,Math.max(.09,a.dur*s16*.88),.36,TIMBRES.suave));
}
// Compara toques com os instantes esperados, descontando um atraso constante (celular e fone atrasam o som).
function corrigirRitmo(esperados,toques){
  const iois=esperados.slice(1).map((t,i)=>t-esperados[i]);
  const janela=Math.max(.085,Math.min(.16,.38*Math.min(.45,...iois)));
  const difs=esperados.map(t=>toques.reduce((m,x)=>Math.abs(x-t)<Math.abs(m)?x-t:m,9)).filter(d=>Math.abs(d)<.3).sort((a,b)=>a-b);
  const atraso=difs.length?Math.max(-.06,Math.min(.18,difs[difs.length>>1])):0;
  const usados=new Set();
  const acertou=esperados.map(t=>{
    let j=-1,menor=janela;
    toques.forEach((x,k)=>{const d=Math.abs(x-atraso-t);if(!usados.has(k)&&d<=menor){menor=d;j=k}});
    if(j>=0)usados.add(j);
    return j>=0;
  });
  return{acertou,sobras:toques.length-usados.size,atraso};
}
function corrigirPulso(toques,base,tempo,comSom,silencio){
  const perto=i=>{const t=base+i*tempo;let m=null;for(const x of toques){const d=x-t;if(Math.abs(d)<tempo*.45&&(m==null||Math.abs(d)<Math.abs(m)))m=d}return m};
  const com=[];for(let i=2;i<comSom;i++){const d=perto(i);if(d!=null)com.push(d)}
  com.sort((a,b)=>a-b);
  const atraso=com.length?com[com.length>>1]:0;
  // No silêncio a pessoa pode ir se afastando: segue toque a toque, batida por batida.
  let anterior=base+(comSom-1)*tempo+atraso,faltaram=0,deriva=0,i=comSom;
  const depois=toques.filter(x=>x>anterior+tempo*.5);
  for(const x of depois){
    if(i>=comSom+silencio)break;
    const passos=Math.round((x-anterior)/tempo);
    if(passos<1)continue;
    if(passos>1){faltaram+=Math.min(passos-1,comSom+silencio-i);i+=passos-1}
    if(i>=comSom+silencio)break;
    deriva=x-atraso-(base+i*tempo);anterior=x;i++;
  }
  faltaram+=Math.max(0,comSom+silencio-i);
  return{faltaram,deriva,certo:!faltaram&&Math.abs(deriva)<=Math.max(.12,.012*silencio)};
}
