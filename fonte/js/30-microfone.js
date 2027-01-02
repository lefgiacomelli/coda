// ---------- Microfone ----------
// O som é analisado no próprio aparelho: nada é gravado nem enviado.
let mic=null;

// Filtro passa-baixa ou passa-alta de 2ª ordem (receita RBJ), aplicado numa cópia do sinal.
function filtrar(x,taxa,corte,alta){
  const w=2*Math.PI*corte/taxa,c=Math.cos(w),al=Math.sin(w)/Math.SQRT2,a0=1+al;
  const b0=(alta?1+c:1-c)/2/a0,b1=(alta?-(1+c):1-c)/a0,a1=-2*c/a0,a2=(1-al)/a0;
  const y=new Float32Array(x.length);let x1=0,x2=0,y1=0,y2=0;
  for(let i=0;i<x.length;i++){const v=b0*x[i]+b1*x1+b0*x2-a1*y1-a2*y2;x2=x1;x1=x[i];y2=y1;y1=v;y[i]=v}
  return y;
}
function detectarAltura(x,taxa){
  // Tira o ronco e os agudos (ruído e harmônicos altos) e reduz para perto de 16 kHz.
  const passo=Math.max(1,Math.round(taxa/16000)),f=filtrar(filtrar(x,taxa,60,true),taxa,1400);
  const s=new Float32Array(Math.floor(f.length/passo));for(let i=0;i<s.length;i++)s[i]=f[i*passo];
  const t2=taxa/passo,min=Math.floor(t2/1100),max=Math.ceil(t2/65),n=Math.min(1024,s.length-max);
  const ini=s.length-n-max; // usa o trecho mais recente
  let energia=0;for(let i=ini;i<ini+n;i++)energia+=s[i]*s[i];
  const nivel=Math.sqrt(energia/n);
  if(nivel<.0003)return{hz:null,nivel,clareza:0};
  const d=new Float32Array(max+1);let soma=0;d[0]=1;
  for(let t=1;t<=max;t++){
    let q=0;for(let i=ini;i<ini+n;i++){const v=s[i]-s[i+t];q+=v*v}
    soma+=q;d[t]=soma?q*t/soma:1;
  }
  // Primeiro vale claro; se a voz for soprosa ou houver ruído, o menor vale.
  let t=min;while(t<max&&d[t]>=.15)t++;
  if(t>=max){t=min;for(let k=min;k<max;k++)if(d[k]<d[t])t=k;
    // o menor vale pode ser o dobro do período: prefere o primeiro quase tão fundo
    for(let k=min+1;k<t;k++)if(d[k]<d[k-1]&&d[k]<=d[k+1]&&d[k]<d[t]+.1){t=k;break}}
  else while(t+1<max&&d[t+1]<d[t])t++;
  const clareza=1-d[t];
  if(clareza<.55||t<=min||t>=max-1)return{hz:null,nivel,clareza};
  const a=d[t-1],b=d[t],c=d[t+1],curva=a-2*b+c;
  return{hz:t2/(curva?t+(a-c)/(2*curva):t),nivel,clareza};
}
// Separa a voz do ruído do ambiente. Primeiro calibrar() com o ambiente, antes de pedir para cantar;
// depois ouvir() devolve a altura (MIDI) só quando há um som firme e mais forte que o ambiente.
function filtroDeVoz(){
  const amostras=[],ultimas=[];let piso=null;
  return{
    calibrar({nivel}){amostras.push(nivel);piso=mediana(amostras)},
    ouvir({hz,nivel,clareza}){
      if(piso==null)piso=nivel;else if(nivel<piso)piso=piso*.9+nivel*.1;
      // O teto evita descartar a voz se o ambiente medido já era alto (ou se a pessoa começou a cantar cedo).
      const forte=nivel>=Math.min(piso*2.2,.01);
      ultimas.push(hz&&forte&&clareza>=.7&&hz>=75?midiDeHz(hz):null);if(ultimas.length>7)ultimas.shift();
      const v=ultimas.filter(x=>x!=null),agora=ultimas.at(-1);
      if(agora==null||v.length<6)return null;
      // A voz fica em torno de uma nota (com vibrato); o ruído salta.
      const meio=mediana(v),junto=v.filter(x=>Math.abs(x-meio-12*Math.round((x-meio)/12))<=.9).length;
      return junto>=6?agora:null;
    }
  };
}
// Distância em cents até a frequência alvo, aceitando qualquer oitava (de −600 a +600).
const desvioDe=(hz,alvo)=>{const c=1200*Math.log2(hz/alvo);return c-1200*Math.round(c/1200)};
const midiDeHz=hz=>69+12*Math.log2(hz/440);
const mediana=v=>{const o=[...v].sort((a,b)=>a-b);return o[o.length>>1]};
// Média sem os extremos: o vibrato se anula e um estalo isolado não conta.
function mediaAparada(v,corte=.15){const o=[...v].sort((a,b)=>a-b),k=Math.floor(o.length*corte),m=o.slice(k,o.length-k);return m.reduce((s,x)=>s+x,0)/m.length}
// Afinação de um trecho cantado: cents em relação ao alvo e quanto do trecho ficou junto da média.
function avaliarTrecho(midis,alvoHz){
  const alvo=midiDeHz(alvoHz),c=midis.map(m=>{const x=(m-alvo)*100;return x-1200*Math.round(x/1200)});
  const centro=mediana(c),junto=c.map(x=>centro+(x-centro)-1200*Math.round((x-centro)/1200));
  let cents=mediaAparada(junto);cents-=1200*Math.round(cents/1200);
  return{cents,firmeza:junto.filter(x=>Math.abs(x-mediaAparada(junto))<=120).length/junto.length};
}
// Linha suavizada: a média dos últimos instantes, que segue a voz sem tremer com o vibrato.
function alturaSuave(pontos,t,janela=.4){
  const v=[];for(let i=pontos.length-1;i>=0&&pontos[i].t>t-janela;i--)if(pontos[i].m!=null)v.push(pontos[i].m);
  return v.length<3?null:mediaAparada(v,.2);
}

// O microfone tem um contexto de áudio próprio, criado depois que o aparelho entrega o sinal:
// no iPhone a taxa de amostragem pode mudar quando o microfone liga, e um contexto antigo recebe silêncio.
async function abrirMic(){
  if(mic)return mic;
  gravando=true;const principal=acordar();
  let fluxo,c;
  try{
    fluxo=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:true}});
    try{c=new (window.AudioContext||window.webkitAudioContext)();await Promise.race([c.resume(),new Promise(ok=>setTimeout(ok,400))])}catch{c=null}
    if(c?.state!=='running'){c?.close().catch(()=>{});c=principal}
    const fonte=c.createMediaStreamSource(fluxo),an=c.createAnalyser(),mudo=c.createGain();
    an.fftSize=4096;mudo.gain.value=0;fonte.connect(an);an.connect(mudo);mudo.connect(c.destination);
    const buf=new Float32Array(an.fftSize);
    mic={taxa:c.sampleRate,
      ler(){if(c.state!=='running')c.resume().catch(()=>{});an.getFloatTimeDomainData(buf);return detectarAltura(buf,c.sampleRate)},
      fechar(){
        fonte.disconnect();an.disconnect();mudo.disconnect();fluxo.getTracks().forEach(t=>t.stop());
        if(c!==principal)c.close().catch(()=>{});
        mic=null;gravando=false;micUsado=true;acordar();
      }};
    return mic;
  }catch(e){fluxo?.getTracks().forEach(t=>t.stop());gravando=false;acordar();throw e}
}
const fecharMic=()=>mic?.fechar();
const erroDoMic=e=>e?.name==='NotAllowedError'
  ?'Microfone bloqueado. Feche o app, abra de novo e permita.'
  :'Não consegui usar o microfone. Feche o app e abra de novo.';

// ---------- Gráfico da altura ----------
// Eixo vertical em semitons, horizontal nos últimos segundos. Com alvo (MIDI), mostra a faixa de tolerância.
// Qualquer oitava é dobrada para perto do centro.
function graficoDeAltura({segundos=5,meia=3}={}){
  const tela=h('canvas',{className:'grafico-altura'});
  tela.setAttribute('role','img');tela.setAttribute('aria-label','Altura da sua voz ao longo do tempo');
  let centro=60,zoom=meia,antes=0;
  function desenhar(pontos,agora,{alvo=null,tolerancia=0}={}){
    const L=tela.clientWidth,A=tela.clientHeight,r=window.devicePixelRatio||1;
    if(!L)return;
    if(tela.width!==Math.round(L*r)){tela.width=Math.round(L*r);tela.height=Math.round(A*r)}
    const g=tela.getContext('2d'),css=getComputedStyle(tela),cor=n=>css.getPropertyValue(n).trim();
    g.setTransform(r,0,0,r,0,0);g.clearRect(0,0,L,A);
    const atual=alturaSuave(pontos,agora,.6);
    if(alvo!=null){
      centro=alvo;
      // Longe da nota, o gráfico abre a escala para mostrar onde a voz está; perto, fecha.
      const longe=atual==null?0:Math.abs(atual-alvo-12*Math.round((atual-alvo)/12));
      zoom+=(Math.min(6.5,Math.max(meia,longe+1))-zoom)*(1-Math.pow(.88,Math.min(.2,agora-antes)/.045));
    }else if(atual!=null&&Math.abs(atual-centro)>1.5)centro=Math.round(atual);
    const margem=34,y=m=>A/2-(m-centro)/zoom*(A/2-10);
    const dobrar=m=>alvo==null?m:m-12*Math.round((m-centro)/12);
    const x=t=>margem+(L-margem-6)*(1-(agora-t)/segundos);
    g.font='12px system-ui';g.textBaseline='middle';g.lineWidth=1;
    for(let m=Math.ceil(centro-zoom);m<=Math.floor(centro+zoom);m++){
      g.strokeStyle=cor('--linha');g.beginPath();g.moveTo(margem,y(m));g.lineTo(L,y(m));g.stroke();
      g.fillStyle=cor('--mute');g.fillText(nomeMidi(m),2,y(m));
    }
    if(alvo!=null){
      const t=tolerancia/100;
      g.fillStyle=cor('--certo');g.globalAlpha=.18;g.fillRect(margem,y(alvo+t),L-margem,y(alvo-t)-y(alvo+t));
      g.globalAlpha=1;g.strokeStyle=cor('--certo');g.beginPath();g.moveTo(margem,y(alvo));g.lineTo(L,y(alvo));g.stroke();
    }
    const vivos=pontos.filter(p=>p.t>agora-segundos);
    const preso=v=>Math.max(3,Math.min(A-3,y(v)));
    // Pontos: cada leitura. Linha: a média, que é o que vale.
    g.fillStyle=cor('--mute');g.globalAlpha=.45;
    for(const p of vivos)if(p.m!=null){g.beginPath();g.arc(x(p.t),preso(dobrar(p.m)),1.8,0,7);g.fill()}
    g.globalAlpha=1;g.strokeStyle=cor('--destaque');g.lineWidth=3;g.lineJoin=g.lineCap='round';g.beginPath();
    let solto=true;
    for(const p of vivos){
      const s=p.m==null?null:alturaSuave(pontos,p.t);
      if(s==null){solto=true;continue}
      const py=preso(dobrar(s));if(solto)g.moveTo(x(p.t),py);else g.lineTo(x(p.t),py);solto=false;
    }
    g.stroke();
    antes=agora;
  }
  return{el:tela,desenhar};
}
