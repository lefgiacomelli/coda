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
    const el=h('div',{},botaoOuvir(q.tocar),lugar);
    tocarLogo(q.tocar);
    return{el};
  },

  // A barrinha enche enquanto a pessoa canta; vale a afinação média do trecho final.
  canto(q,api){
    const fone=guardado.ler('fone',false),encher=q.encher||2,pontos=[],notas=[];
    let estado='parado',relogio=null,atual=0,voz=[],cantado=0,antes=0,silencio=0,ouvirDe=0,semVoz=0,anterior=null,feito=false,vez=0;
    const dica=h('p',{className:'dica'}),lugar=h('div'),graf=graficoDeAltura(),cheio=h('i'),barra=h('div',{className:'sustento'},cheio);
    dica.setAttribute('aria-live','polite');
    const passos=q.alvos.length>1;
    const desenharVisual=()=>{if(q.visual)lugar.replaceChildren(q.visual(atual,notas))};
    const agora=()=>performance.now()/1000;
    const zerar=()=>{voz=[];cantado=0;cheio.style.width='0'};
    const esperar=seg=>new Promise(ok=>setTimeout(ok,seg*1000));
    const vivo=v=>v===vez&&el.isConnected&&!feito;
    // Toca a referência com o microfone desligado (o iPhone abaixa o som enquanto ele está ligado) e depois ouve.
    async function ciclo(){
      const v=++vez;clearInterval(relogio);estado='tocando';erro.textContent='';
      comecarB.hidden=true;corpo.hidden=false;zerar();pontos.length=0;graf.desenhar(pontos,agora(),{});
      try{
        if(fone){await abrirMic();if(!vivo(v))return fecharMic()}else fecharMic();
        acordar();parar();
        dica.textContent='Ouça…';
        const dur=q.referencia(fone);
        await esperar(dur+.15);if(!vivo(v))return;
        await abrirMic();if(!vivo(v))return fecharMic();
      }catch(e){console.error(e);if(!vivo(v))return;erro.textContent=erroDoMic(e);corpo.hidden=true;comecarB.hidden=false;comecarB.disabled=false;return}
      estado='cantando';ouvirDe=agora()+.1;antes=0;semVoz=0;silencio=0;
      dica.textContent='Cante';relogio=setInterval(medir,45);
    }
    function medir(){
      if(!el.isConnected){clearInterval(relogio);return}
      const t=agora();if(!mic||t<ouvirDe)return;
      const passo=antes?Math.min(t-antes,.15):0;antes=t;
      const{hz}=mic.ler(),m=hz?midiDeHz(hz):null,alvo=q.alvos[atual];
      pontos.push({t,m});if(pontos.length>400)pontos.shift();
      graf.desenhar(pontos,t,{alvo:midiDeHz(alvo.f),tolerancia:q.tolerancia});
      // Na melodia, a nota seguinte só conta depois de a voz mudar ou parar.
      if(anterior!=null){
        const mudou=m==null||Math.abs(desvioDe(hz,frequencia(anterior)))>80;
        if(!mudou&&t<ouvirDe+1)return;anterior=null;
      }
      if(m==null){
        silencio+=passo;semVoz+=passo;
        if(silencio>1.5&&cantado){zerar();dica.textContent='Cante de novo'}
        if(semVoz>5){dica.textContent='Não estou ouvindo. Chegue mais perto.'}
        return;
      }
      silencio=0;semVoz=0;cantado+=passo;voz.push({t:cantado,m});
      dica.textContent='Segure';
      cheio.style.width=Math.min(100,100*cantado/encher)+'%';
      if(cantado>=encher)fecharNota();
    }
    function fecharNota(){
      // Ignora o começo (o ataque e o caminho até a nota).
      const fim=voz.filter(p=>p.t>cantado*.4).map(p=>p.m),r=avaliarTrecho(fim,q.alvos[atual].f);
      if(r.firmeza<.5){zerar();dica.textContent='Segure uma nota só';return}
      notas.push({cents:Math.round(r.cents),certa:Math.abs(r.cents)<=q.tolerancia});
      anterior=mediaAparada(fim);atual++;zerar();ouvirDe=agora()+.25;antes=0;
      desenharVisual();
      if(atual>=q.alvos.length)return terminar();
      contar();
    }
    const sinal=c=>c===0?'0':(c>0?'+':'−')+Math.abs(c);
    function terminar(pulou){
      if(feito)return;feito=true;vez++;clearInterval(relogio);parar();fecharMic();
      ouvir.hidden=pular.hidden=barra.hidden=true;dica.textContent='';
      const certo=!pulou&&notas.length===q.alvos.length&&notas.every(n=>n.certa);
      const media=notas.length?Math.round(notas.reduce((s,n)=>s+n.cents,0)/notas.length):null;
      const afina=pulou?'':passos?notas.map(n=>sinal(n.cents)).join(' · ')+' cents.':`${sinal(media)} cents.`;
      api.responder(certo,{item:q.item,texto:[afina,q.explicacao].filter(Boolean).join(' '),cents:pulou?null:media});
      if(!certo&&q.gabarito){acordar();q.gabarito()}
    }
    const contar=()=>{if(passos)ordem.textContent=`${Math.min(atual+1,q.alvos.length)} de ${q.alvos.length}`};
    // A primeira permissão precisa vir de um toque.
    async function comecar(){
      comecarB.disabled=true;erro.textContent='';
      try{await abrirMic()}catch(e){console.error(e);erro.textContent=erroDoMic(e);comecarB.disabled=false;return}
      guardado.gravar('micOk',true);
      if(!el.isConnected)return fecharMic();
      ciclo();
    }
    const erro=h('p',{className:'erro'}),ordem=h('p',{className:'mute'});
    const comecarB=botao('Cantar',comecar,'principal');comecarB.prepend(iconeMic());
    const ouvir=botaoOuvir(()=>{if(estado!=='tocando')ciclo()});
    const pular=botao('Pular',()=>terminar(true),'link');
    const corpo=h('div',{hidden:true},passos&&ordem,graf.el,barra,dica,ouvir,pular);
    const el=h('div',{},lugar,comecarB,erro,corpo);
    const escondeu=()=>{
      if(!document.hidden||feito)return;
      vez++;clearInterval(relogio);parar();fecharMic();estado='parado';
      comecarB.hidden=false;comecarB.disabled=false;corpo.hidden=true;
    };
    document.addEventListener('visibilitychange',escondeu);
    contar();desenharVisual();
    // Depois da primeira pergunta, segue sozinho.
    if(api.seguinte&&guardado.ler('micOk',false))queueMicrotask(ciclo);
    return{el,parar(){vez++;clearInterval(relogio);document.removeEventListener('visibilitychange',escondeu)}};
  },

  ritmo(q,api){
    const composto=q.formula.endsWith('/8');
    const porTempo=composto?6:4,s16=60/q.bpm/porTempo,tempo=60/q.bpm;
    const figuras=q.compassos.flat(),ataques=ataquesDe(q.compassos);
    const total=q.compassos.length*Number(q.formula.split('/')[0])*16/Number(q.formula.split('/')[1]);
    const temposTotais=total/porTempo,porCompasso=temposTotais/q.compassos.length;
    let toques=null,base=0,fimT=null,feito=false;
    const lugar=h('div'),dica=h('p',{className:'dica'});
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
      dica.textContent='Contagem…';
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
    const ouvir=q.oculto?botaoOuvir(ouvirRitmo,'Ouvir'):null;
    const valer=botao(q.oculto?'Minha vez':'Começar',comecar,'principal');
    if(q.oculto){valer.disabled=true;queueMicrotask(ouvirRitmo)}
    const el=h('div',{},ouvir,lugar,dica,valer,pad);
    return{el,parar(){clearTimeout(fimT);toques=null}};
  },

  pulso(q,api){
    const tempo=60/q.bpm;let toques=null,base=0,fimT=null,fase=null,feito=false;
    const dica=h('p',{className:'dica'},'Continue quando o som sumir.');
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
