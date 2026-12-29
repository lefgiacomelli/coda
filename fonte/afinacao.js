// Exercícios de canto com microfone. O som é analisado no próprio aparelho: nada é gravado nem enviado.
// Ajustes: tolerância em cents (100 = meio tom), tempo afinado para acertar e tempo máximo por nota, em segundos.
const AFINACAO={tolerancia:30,sustentar:1,tempo:12,rodadas:10};
const NOTAS=['Dó','Dó♯','Ré','Ré♯','Mi','Fá','Fá♯','Sol','Sol♯','Lá','Lá♯','Si'];
const nomeNota=m=>NOTAS[((m%12)+12)%12];
const frequencia=m=>440*2**((m-69)/12);

// Altura da voz em Hz (método YIN), ou null quando não há nota clara.
function detectarAltura(x,taxa){
  const min=Math.floor(taxa/1100),max=Math.ceil(taxa/65),n=Math.min(2048,x.length-max);
  let energia=0;for(let i=0;i<n;i++)energia+=x[i]*x[i];
  if(Math.sqrt(energia/n)<.006)return null;
  const d=new Float32Array(max+1);let soma=0;d[0]=1;
  for(let t=1;t<=max;t++){
    let s=0;for(let i=0;i<n;i++){const v=x[i]-x[i+t];s+=v*v}
    soma+=s;d[t]=soma?s*t/soma:1;
  }
  let t=min;while(t<max&&d[t]>=.15)t++;
  if(t>=max)return null;
  while(t+1<max&&d[t+1]<d[t])t++;
  const a=d[t-1],b=d[t],c=d[t+1],curva=a-2*b+c;
  return taxa/(curva?t+(a-c)/(2*curva):t);
}
// Distância em cents até a nota alvo, aceitando qualquer oitava (de -600 a +600).
function desvio(hz,alvo){const s=69+12*Math.log2(hz/440)-alvo;return (s-12*Math.round(s/12))*100}

const ESTILO_AFINACAO=`.medidor{position:relative;height:56px;margin:16px 0;border-radius:12px;background:var(--faixa);overflow:hidden}
.medidor .faixa-certa{position:absolute;top:0;bottom:0;background:#34c75955}
.medidor .ponteiro{position:absolute;top:6px;bottom:6px;width:6px;margin-left:-3px;border-radius:3px;background:var(--ink)}
.sustento{height:10px;border-radius:5px;background:var(--faixa);overflow:hidden;margin:0 0 12px}.sustento i{display:block;height:100%;width:0;background:#34c759}
.dica{font:400 22px/1.3 var(--d);min-height:58px}.marcado{outline:2px solid var(--ink)}`;

// intervalo: quantos semitons acima da nota tocada o cantor deve cantar.
function exercicioDeCanto(intervalo,pedido){
  return function abrir(caixa,terminar){
    const A=AFINACAO;
    let ctx,mic,analisador,amostras,quadro,sessao=0;
    let rodada=0,acertos=0,nota,fase='parado',ouvirAte=0,afinado=0,cantado=0,antes=0,recentes=[],somaDesvios=[];
    const el=(tag,props,...f)=>{const e=Object.assign(document.createElement(tag),props);e.append(...f);return e};
    const bt=(t,onclick,className='')=>el('button',{type:'button',onclick,className},t);
    if(!document.getElementById('estilo-afinacao'))document.head.append(el('style',{id:'estilo-afinacao'},ESTILO_AFINACAO));

    const contador=el('p',{className:'mute'}),titulo=el('p',{}),dica=el('p',{className:'dica'});
    dica.setAttribute('aria-live','polite');
    const ponteiro=el('i',{className:'ponteiro',hidden:true}),certa=el('i',{className:'faixa-certa'});
    certa.style.left=(50-A.tolerancia/2)+'%';certa.style.width=A.tolerancia+'%';
    const medidor=el('div',{className:'medidor'},certa,ponteiro);
    const cheio=el('i',{}),barra=el('div',{className:'sustento'},cheio);
    const repetir=bt('Ouvir de novo',()=>tocarReferencia()),pular=bt('Pular',()=>errar('Pulou.'));
    const seguir=bt('Próxima',()=>proxima());
    const treino=el('div',{},contador,titulo,medidor,barra,dica,repetir,pular,seguir);

    // Voz grave ou aguda muda só a região em que a nota é tocada.
    const chaveVoz='percepcao.voz';
    let voz=localStorage.getItem(chaveVoz)||'aguda';
    const vozes=[['grave','Voz grave'],['aguda','Voz aguda']].map(([v,t])=>{
      const b=bt(t,()=>{voz=v;localStorage.setItem(chaveVoz,v);marcarVoz()});b.dataset.voz=v;return b});
    const marcarVoz=()=>vozes.forEach(b=>{b.className=b.dataset.voz===voz?'marcado':'';b.setAttribute('aria-pressed',b.dataset.voz===voz)});
    marcarVoz();
    const erro=el('p',{className:'erro'});
    const comecar=bt('Começar',()=>ligar(),'cheio');
    const inicio=el('div',{},el('p',{},pedido),
      el('p',{className:'mute'},`${A.rodadas} notas. Acerte segurando a nota por ${A.sustentar} segundo. Pode cantar na oitava que for confortável. Procure um lugar silencioso.`),
      ...vozes,erro,comecar);
    caixa.replaceChildren(inicio);

    async function ligar(){
      const minha=++sessao;
      comecar.disabled=true;erro.textContent='';
      try{
        if(navigator.audioSession)navigator.audioSession.type='play-and-record';
        // O iPhone só libera o som se o contexto nascer dentro do toque.
        ctx=new (window.AudioContext||window.webkitAudioContext)();
        ctx.resume();
        const fluxo=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
        if(minha!==sessao||!caixa.isConnected){fluxo.getTracks().forEach(t=>t.stop());return desligar()}
        mic=fluxo;
        analisador=ctx.createAnalyser();analisador.fftSize=4096;
        amostras=new Float32Array(analisador.fftSize);
        ctx.createMediaStreamSource(mic).connect(analisador);
      }catch(e){
        console.error(e);desligar();comecar.disabled=false;
        erro.textContent=e.name==='NotAllowedError'
          ?'O microfone está bloqueado. Feche o app, abra de novo e toque em Permitir quando ele pedir o microfone.'
          :'Não consegui usar o microfone. Feche o app e abra de novo.';
        return;
      }
      comecar.disabled=false;
      caixa.replaceChildren(treino);
      if(nota==null||fase==='fim-rodada')proxima();else prepararNota();
      quadro=requestAnimationFrame(medir);
    }
    function desligar(){
      cancelAnimationFrame(quadro);
      mic?.getTracks().forEach(t=>t.stop());mic=null;
      ctx?.close().catch(()=>{});ctx=null;
      if(navigator.audioSession)navigator.audioSession.type='auto';
    }
    // Ao sair do app no meio, solta o microfone e espera o cantor voltar.
    function escondeu(){
      if(!caixa.isConnected)return document.removeEventListener('visibilitychange',escondeu);
      if(!document.hidden||!ctx)return;
      sessao++;desligar();
      comecar.textContent='Continuar';
      caixa.replaceChildren(inicio);
    }
    document.addEventListener('visibilitychange',escondeu);

    function tocar(midi,segundos=1.4){
      const t=ctx.currentTime+.05,volume=ctx.createGain();
      volume.gain.setValueAtTime(0,t);volume.gain.linearRampToValueAtTime(.8,t+.03);
      volume.gain.setValueAtTime(.8,t+segundos-.25);volume.gain.linearRampToValueAtTime(0,t+segundos);
      volume.connect(ctx.destination);
      [.6,.25,.12].forEach((g,i)=>{
        const o=ctx.createOscillator(),parte=ctx.createGain();
        o.frequency.value=frequencia(midi)*(i+1);parte.gain.value=g;
        o.connect(parte).connect(volume);o.start(t);o.stop(t+segundos);
      });
      // Enquanto a nota soa, o microfone não conta.
      ouvirAte=performance.now()+segundos*1000+300;
      recentes=[];
    }
    function tocarReferencia(){if(ctx&&fase==='cantando'){ctx.resume();tocar(nota)}}
    function proxima(){
      if(rodada>=A.rodadas){desligar();document.removeEventListener('visibilitychange',escondeu);return terminar(acertos,A.rodadas)}
      rodada++;
      const base=voz==='grave'?48:60;
      let nova;do nova=base+Math.floor(Math.random()*10);while(nova===nota);
      nota=nova;prepararNota();
    }
    function prepararNota(){
      fase='cantando';afinado=cantado=antes=0;somaDesvios=[];
      contador.textContent=`Nota ${rodada} de ${A.rodadas} · ${acertos} ${acertos===1?'acerto':'acertos'}`;
      titulo.textContent=`Tocando: ${nomeNota(nota)}. ${pedido}`;
      dica.textContent='Ouça…';cheio.style.width='0';ponteiro.hidden=true;
      repetir.hidden=pular.hidden=false;seguir.hidden=true;
      tocar(nota);
    }
    function encerrar(texto){
      fase='fim-rodada';repetir.hidden=pular.hidden=true;dica.textContent=texto;
    }
    function errar(motivo){
      if(fase!=='cantando')return;
      encerrar(`${motivo} A nota certa era ${nomeNota(nota+intervalo)}.`);
      seguir.hidden=false;seguir.textContent=rodada>=A.rodadas?'Ver resultado':'Próxima';
      if(ctx)tocar(nota+intervalo);
    }
    function acertar(){
      acertos++;
      const media=Math.round(somaDesvios.reduce((s,v)=>s+v,0)/somaDesvios.length);
      encerrar(`✓ Afinado! ${nomeNota(nota+intervalo)}, `+(media?`${Math.abs(media)} cents ${media>0?'acima':'abaixo'}.`:'em cheio.'));
      cheio.style.width='100%';
      const minha=sessao,atual=rodada;
      setTimeout(()=>{if(minha===sessao&&rodada===atual&&caixa.isConnected&&ctx)proxima()},1500);
    }
    function medir(agora){
      if(!caixa.isConnected){sessao++;document.removeEventListener('visibilitychange',escondeu);return desligar()}
      quadro=requestAnimationFrame(medir);
      if(fase!=='cantando'||agora<ouvirAte){antes=0;return}
      const passo=antes?Math.min((agora-antes)/1000,.1):0;antes=agora;
      cantado+=passo;
      if(cantado>A.tempo)return errar('Tempo esgotado.');
      analisador.getFloatTimeDomainData(amostras);
      const hz=detectarAltura(amostras,ctx.sampleRate);
      if(hz==null){
        recentes=[];afinado=Math.max(0,afinado-passo);ponteiro.hidden=true;dica.textContent='Cante!';
      }else{
        // Mediana das últimas leituras, para o ponteiro não tremer.
        recentes.push(desvio(hz,nota+intervalo));if(recentes.length>5)recentes.shift();
        const c=[...recentes].sort((a,b)=>a-b)[recentes.length>>1];
        ponteiro.hidden=false;ponteiro.style.left=(50+Math.max(-100,Math.min(100,c))/2)+'%';
        if(Math.abs(c)<=A.tolerancia){afinado+=passo;somaDesvios.push(c);dica.textContent='Aí! Segure.'}
        else{
          afinado=Math.max(0,afinado-2*passo);if(!afinado)somaDesvios=[];
          dica.textContent=c<0?(c<-100?'Bem mais agudo ↑':'Suba um pouco ↑'):(c>100?'Bem mais grave ↓':'Desça um pouco ↓');
        }
      }
      cheio.style.width=Math.min(100,100*afinado/A.sustentar)+'%';
      if(afinado>=A.sustentar)acertar();
    }
  };
}
