// ---------- Microfone ----------
// O som é analisado no próprio aparelho: nada é gravado nem enviado.
let mic=null;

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
// Distância em cents até a frequência alvo, aceitando qualquer oitava (de −600 a +600).
const desvioDe=(hz,alvo)=>{const c=1200*Math.log2(hz/alvo);return c-1200*Math.round(c/1200)};

async function abrirMic(){
  if(mic)return mic;
  gravando=true;const c=acordar();
  try{
    const fluxo=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
    const fonte=c.createMediaStreamSource(fluxo),an=c.createAnalyser();an.fftSize=4096;fonte.connect(an);
    const buf=new Float32Array(an.fftSize);
    mic={ler(){an.getFloatTimeDomainData(buf);return detectarAltura(buf,c.sampleRate)},
      fechar(){fonte.disconnect();fluxo.getTracks().forEach(t=>t.stop());mic=null;gravando=false;acordar()}};
    return mic;
  }catch(e){gravando=false;acordar();throw e}
}
const fecharMic=()=>mic?.fechar();
const erroDoMic=e=>e?.name==='NotAllowedError'
  ?'O microfone está bloqueado. Feche o app, abra de novo e toque em Permitir quando ele pedir o microfone.'
  :'Não consegui usar o microfone. Feche o app, abra de novo e tente outra vez.';

// Ponteiro de afinação. mostrar(cents) com null apaga o ponteiro.
function medidor(tolerancia){
  const ponteiro=h('i',{className:'ponteiro',hidden:true}),certa=h('i',{className:'faixa-certa'}),cheio=h('i');
  certa.style.left=(50-tolerancia/2)+'%';certa.style.width=tolerancia+'%';
  const el=h('div',{},h('div',{className:'medidor'},certa,h('i',{className:'centro'}),ponteiro),
    h('div',{className:'escala'},h('span',{},'grave'),h('span',{},'agudo')),h('div',{className:'sustento'},cheio));
  return{el,
    mostrar(c){ponteiro.hidden=c==null;if(c!=null)ponteiro.style.left=(50+Math.max(-100,Math.min(100,c))/2)+'%'},
    encher(p){cheio.style.width=Math.min(100,100*p)+'%'}};
}
