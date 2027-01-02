// ---------- Formas de responder ----------
// Cada exercício devolve uma pergunta com um "tipo"; aqui está como cada tipo aparece e é corrigido.
// api: responder(certo,{item,texto,cents}) uma única vez por pergunta.
const botaoOuvir=(tocar,rotulo='Repetir')=>botao('▶  '+rotulo,()=>{acordar();parar();tocar()},'ouvir');
function tocarLogo(tocar){acordar();parar();tocar()}

const RESPOSTAS={
  escolha(q,api){
    if(q.layout==='escada')return RESPOSTAS.escada(q,api);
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
    const el=h('div',{},q.visual,q.tocar&&botaoOuvir(q.tocar),h('div',{className:'opcoes'+(q.layout==='cartoes'?' cartoes':'')+(q.colunas===1?' uma':q.colunas===3?' tres':q.colunas===4?' quatro':'')},botoes));
    if(q.tocar)tocarLogo(q.tocar);
    return{el};
  },

  // Dois botões grandes sobre um par de notas. Na primeira vez no aparelho, antes vem um exemplo.
  pares(q,api){
    const el=h('div',{}),chave='exemplo.'+q.enunciado;let feito=false;
    const montar=aoEscolher=>{
      const bs=q.opcoes().map(([v,conteudo])=>{const b=h('button',{type:'button',className:'par',onclick:()=>aoEscolher?.(v,bs)},conteudo);b.dataset.v=v;return b});
      return{bs,el:h('div',{className:'duas'},bs)};
    };
    const marcar=(bs,certa,escolhida)=>bs.forEach(b=>{b.disabled=true;if(+b.dataset.v===certa)b.classList.add('certa');else if(+b.dataset.v===escolhida)b.classList.add('errada')});
    const valendo=()=>{
      const s=montar((v,bs)=>{
        if(feito)return;feito=true;marcar(bs,q.certa,v);
        api.responder(v===q.certa,{item:q.item,texto:q.explicacao});
      });
      el.replaceChildren(botaoOuvir(q.tocar),s.el);
      tocarLogo(q.tocar);
    };
    if(api.seguinte||guardado.ler(chave,false))valendo();
    else{
      const s=montar();
      if(q.exemplo.marcada!=null)marcar(s.bs,q.exemplo.marcada);else s.bs.forEach(b=>b.disabled=true);
      // O "Começar" troca o conteúdo inteiro, então o botão de ouvir o exemplo, já no rodapé, sai junto.
      el.replaceChildren(h('p',{className:'rotulo-ex'},'Exemplo resolvido'),q.exemplo.ouvir(),s.el,h('p',{className:'dica'},q.exemplo.frase),
        botao('Começar',()=>{guardado.gravar(chave,true);el.closest('.exercicio').querySelector('.rodape').replaceChildren();acordar();valendo()},'principal'));
    }
    return{el};
  },

  // Os graus como degraus: o primeiro rótulo fica embaixo.
  escada(q,api){
    let feito=false;
    const degraus=q.opcoes.map((o,i)=>{
      const b=h('button',{type:'button',className:'degrau'},o);
      b.style.marginLeft=i*49/Math.max(1,q.opcoes.length-1)+'%';
      b.onclick=()=>{
        if(feito)return;feito=true;
        b.classList.add(i===q.certa?'certa':'errada');degraus[q.certa].classList.add('certa');
        api.responder(i===q.certa,{item:q.item,texto:q.explicacao});
        if(i!==q.certa&&q.aoErrar){acordar();parar();q.aoErrar()}
      };
      return b;
    });
    const el=h('div',{},botaoOuvir(q.tocar),h('div',{className:'escada'+(degraus.length>8?' longa':'')},[...degraus].reverse()));
    tocarLogo(q.tocar);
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

  // Uma nota: o anel enche e a altura aparece no fim. Várias (solfejo): uma de cada vez, com a barrinha.
  canto(q,api){
    const fone=guardado.ler('fone',false),uma=q.alvos.length===1,encher=q.encher||(uma?2:1.1),notas=[];
    let relogio=null,voz=[],cantado=0,antes=0,silencio=0,espera=0,desde=0,vale=0,anterior=null,filtro=null;
    let atual=0,feito=false,vez=0,meta=0,cheio=0,animando=false;
    const dica=h('p',{className:'dica'}),erro=h('p',{className:'erro'}),lugar=h('div'),depois=h('div',{className:'canto-acoes'});
    dica.setAttribute('aria-live','polite');
    const a=uma?anel():null,linha=h('i'),barra=!uma&&h('div',{className:'sustento'},linha);
    const desenharVisual=()=>{if(q.visual)lugar.replaceChildren(q.visual(atual,notas))};
    const mostrarCheio=v=>{if(uma)a.encher(v);else linha.style.width=v*100+'%'};
    const encherAte=(v,jaa)=>{meta=v;if(jaa){cheio=v;mostrarCheio(v)}};
    // A barrinha anima a 60 quadros por segundo; a voz é medida mais devagar.
    function animar(){
      if(animando)return;animando=true;let ultimo=performance.now();
      const passo=t=>{
        if(!el.isConnected||feito){animando=false;return}
        cheio+=(meta-cheio)*(1-Math.exp(-Math.max(0,Math.min(50,t-ultimo))/50));ultimo=t;mostrarCheio(cheio);
        requestAnimationFrame(passo);
      };
      requestAnimationFrame(passo);
    }
    const agora=()=>performance.now()/1000;
    const zerar=()=>{voz=[];cantado=0;encherAte(0,true)};
    const vivo=v=>v===vez&&el.isConnected&&!feito;
    // Toca a referência com o microfone desligado (o iPhone abaixa o som enquanto ele está ligado) e depois ouve.
    async function ciclo(){
      const v=++vez;clearInterval(relogio);erro.textContent='';microfone.disabled=true;microfone.classList.remove('ouvindo');repetir.disabled=true;zerar();
      try{
        if(fone){await abrirMic();if(!vivo(v))return fecharMic()}else fecharMic();
        renovarSom();acordar();parar();
        dica.textContent='Ouça…';
        const dur=q.referencia(fone);
        await new Promise(ok=>setTimeout(ok,(dur+.15)*1000));if(!vivo(v))return;
        await abrirMic();if(!vivo(v))return fecharMic();
      }catch(e){console.error(e);if(!vivo(v))return;desistir(erroDoMic(e));return}
      ouvir();
    }
    function ouvir(){
      desde=agora()+.1;vale=desde+(filtro?0:CALIBRA);antes=0;silencio=0;espera=0;anterior=null;
      dica.textContent=filtro?'Cante':'Silêncio…';filtro||=filtroDeVoz();
      repetir.hidden=false;repetir.disabled=false;animar();relogio=setInterval(medir,45);
    }
    // Para sem dar nota: a pessoa pode tentar de novo.
    function desistir(motivo){
      clearInterval(relogio);parar();fecharMic();filtro=null;zerar();
      erro.textContent=motivo;dica.textContent='';microfone.disabled=false;microfone.classList.remove('ouvindo');repetir.hidden=true;
    }
    function medir(){
      if(!el.isConnected){clearInterval(relogio);return}
      const t=agora();if(!mic||t<desde)return;
      const passo=antes?Math.min(t-antes,.15):0;antes=t;
      const leitura=mic.ler();
      if(t<vale){filtro.calibrar(leitura);return}
      if(!microfone.classList.contains('ouvindo')){microfone.classList.add('ouvindo');dica.textContent=uma?'Cante e segure':'Cante a nota destacada'}
      const m=filtro.ouvir(leitura);
      espera=uma||m==null?espera+passo:0;
      if(espera>(uma?12:8))return desistir(NAO_OUVI);
      // Na melodia, a nota seguinte só conta depois de a voz mudar ou parar.
      if(anterior!=null){
        if(m!=null&&Math.abs(desvioDe(frequencia(m),frequencia(anterior)))<=80&&t<desde+1)return;
        anterior=null;
      }
      if(m==null){
        silencio+=passo;
        if(uma&&silencio>1.2&&cantado){zerar();dica.textContent='Cante de novo'}
        return;
      }
      silencio=0;cantado+=passo;voz.push({t:cantado,m});
      encherAte(Math.min(1,cantado/encher));
      if(cantado>=encher)fecharNota();
    }
    function fecharNota(){
      // Vale a média do trecho final; o ataque fica de fora.
      const trecho=voz.filter(p=>p.t>cantado*.4).map(p=>p.m),f=q.alvos[atual].f,r=avaliarTrecho(trecho,f);
      if(uma&&r.firmeza<.65){zerar();dica.textContent='Segure uma nota só';return}
      const cents=Math.round(r.cents),oit=oitavasDe(trecho,f,r.cents),afinada=Math.abs(cents)<=q.tolerancia;
      notas.push({cents,oit,afinada,certa:afinada&&(!oit||oitavaLivre())});
      anterior=mediaAparada(trecho);atual++;zerar();desde=agora()+.25;antes=0;
      desenharVisual();
      if(atual>=q.alvos.length)terminar();
    }
    function terminar(pulou){
      if(feito)return;feito=true;vez++;clearInterval(relogio);parar();fecharMic();
      microfone.hidden=repetir.hidden=pular.hidden=true;dica.textContent=erro.textContent='';
      const certo=!pulou&&notas.length===q.alvos.length&&notas.every(n=>n.certa);
      const media=notas.length?Math.round(notas.reduce((s,n)=>s+n.cents,0)/notas.length):null;
      let frase='';
      if(uma){
        encherAte(1,true);
        a.el.append(h('b',{className:'no-anel '+(certo?'bom':'ruim')},certo?'✓':'✗'));
        const n=notas[0];
        if(n){
          const d=Math.abs(n.cents),lado=n.cents>0?'acima':'abaixo';
          frase=n.afinada&&!certo?'Nota certa, oitava errada.':certo?(d<8?'No centro.':`Afinado, ${d} cents ${lado}.`):`${d} cents ${n.cents>0?'alto':'baixo'}.`;
          depois.append(n.oit?selo8(quantas(n.oit)):'',regua(n.cents,q.tolerancia));
        }
      }else if(!pulou){
        frase=`${notas.filter(n=>n.certa).length} de ${notas.length} notas certas.`;
        const fora=notas.filter(n=>n.oit);
        if(fora.length)depois.append(selo8(fora.length===notas.length&&fora.every(n=>n.oit===fora[0].oit)?'Tudo '+quantas(fora[0].oit)
          :`${fora.length} ${fora.length>1?'notas':'nota'} em outra oitava`));
      }
      const tocarDepois=f=>()=>{renovarSom();acordar();parar();f()};
      const acoes=[uma&&botao('▶  Nota base',tocarDepois(()=>q.referencia(false)),'ouvir'),
        q.gabarito&&botao(uma?'▶  Resposta':'▶  Ouvir a melodia',tocarDepois(q.gabarito),'ouvir')].filter(Boolean);
      api.responder(certo,{item:q.item,texto:[frase,q.explicacao].filter(Boolean).join(' '),cents:pulou?null:media,detalhe:[...depois.childNodes],acoes});
    }
    // A primeira permissão precisa vir de um toque.
    async function comecar(){
      microfone.disabled=true;erro.textContent='';renovarSom();acordar();
      try{await abrirMic()}catch(e){console.error(e);erro.textContent=erroDoMic(e);microfone.disabled=false;return}
      guardado.gravar('micOk',true);
      if(!el.isConnected)return fecharMic();
      ciclo();
    }
    const microfone=h('button',{type:'button',className:'bola-mic',onclick:comecar},iconeMic(),h('span',{},'Ouvir e cantar'));
    const repetir=botao(uma?'▶  Repetir a nota base':'▶  Repetir o tom e a 1ª nota',()=>ciclo(),'ouvir repetir');repetir.hidden=true;
    const pular=botao('Pular',()=>terminar(true),'link');
    if(uma)a.el.append(microfone);
    const el=h('div',{},lugar,uma?a.el:[barra,microfone],dica,erro,repetir,pular);
    const escondeu=()=>{if(document.hidden&&!feito){vez++;desistir('')}};
    document.addEventListener('visibilitychange',escondeu);
    desenharVisual();
    // Depois da primeira pergunta, segue sozinho.
    if(api.seguinte&&guardado.ler('micOk',false))queueMicrotask(ciclo);
    return{el,parar(){vez++;clearInterval(relogio);feito=true;document.removeEventListener('visibilitychange',escondeu)}};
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
