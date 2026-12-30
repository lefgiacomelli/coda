// ---------- Som ----------
// Tudo é sintetizado no aparelho (nada para baixar) e a altura é exata, o que permite a afinação justa.
// Para trocar ou acrescentar um timbre, basta um novo item em TIMBRES.
const TIMBRES={
  suave:{nome:'Suave',tocar:sintetizar([1,.38,.2,.09,.05],{ataque:.04,solta:.12,corte:4200,ganho:.62})},
  voz:{nome:'Voz',tocar:cantarVogal},
  piano:{nome:'Piano',tocar:sintetizar([1,.55,.32,.18,.12,.07,.04],{ataque:.006,solta:.18,corte:5200,ganho:.8,decai:true})}
};
let audio=null,saida=null,soando=new Set(),gravando=false,micUsado=false;
// No iPhone o som pode sair sujo depois que o microfone foi usado: dentro de um toque, começa um contexto novo.
function renovarSom(){
  if(!micUsado||gravando||!audio||navigator.userActivation?.isActive===false)return;
  audio.close().catch(()=>{});audio=null;soando.clear();micUsado=false;
}
const ondas=new WeakMap();

function contexto(){
  if(!audio){
    audio=new (window.AudioContext||window.webkitAudioContext)();
    const comp=audio.createDynamicsCompressor();
    comp.threshold.value=-10;comp.knee.value=6;comp.ratio.value=4;comp.attack.value=.004;comp.release.value=.2;
    saida=audio.createGain();saida.gain.value=1.7;saida.connect(comp);comp.connect(audio.destination);
  }
  return audio;
}
// Chamar dentro de um toque: o iPhone só libera o som assim. "playback" toca mesmo com a chave de silêncio.
function acordar(){
  try{if(navigator.audioSession)navigator.audioSession.type=gravando?'play-and-record':'playback'}catch{}
  const c=contexto();if(c.state!=='running')c.resume().catch(()=>{});
  return c;
}
function registrarFonte(fontes,fim,ganho){
  const item={fontes,ganho};soando.add(item);
  fontes[0].onended=()=>soando.delete(item);
  fontes.forEach(f=>f.stop(fim));
}
function parar(){
  if(!audio)return;
  const t=audio.currentTime;
  for(const{fontes,ganho}of soando){
    try{ganho.gain.cancelScheduledValues(t);ganho.gain.setTargetAtTime(0,t,.015);fontes.forEach(f=>f.stop(t+.08))}catch{}
  }
  soando.clear();
}
function envelope(c,t,dur,vol,ataque,solta,decai){
  const g=c.createGain();
  g.gain.setValueAtTime(0,t);
  g.gain.linearRampToValueAtTime(vol,t+ataque);
  const corpo=Math.max(t+ataque,t+dur-solta);
  if(decai)g.gain.exponentialRampToValueAtTime(vol*.28,corpo);else g.gain.setValueAtTime(vol,corpo);
  g.gain.linearRampToValueAtTime(0,t+dur);
  return g;
}
function sintetizar(harmonicos,{ataque,solta,corte,ganho,decai}){
  return(c,destino,f,t,dur,vol)=>{
    let onda=ondas.get(harmonicos);
    if(!onda||onda.c!==c){onda={c,p:c.createPeriodicWave(new Float32Array(harmonicos.length+1),new Float32Array([0,...harmonicos]))};ondas.set(harmonicos,onda)}
    const o=c.createOscillator(),lp=c.createBiquadFilter(),g=envelope(c,t,dur,vol*ganho,ataque,solta,decai);
    o.setPeriodicWave(onda.p);o.frequency.value=f;
    lp.type='lowpass';lp.frequency.value=Math.min(corte,c.sampleRate/2.2);
    o.connect(lp).connect(g).connect(destino);o.start(t);
    registrarFonte([o],t+dur+.02,g);
  };
}
// Voz sintética simples: dente de serra filtrado por três formantes, com um vibrato discreto.
function cantarVogal(c,destino,f,t,dur,vol){
  const o=c.createOscillator(),lfo=c.createOscillator(),prof=c.createGain();
  o.type='sawtooth';o.frequency.value=f;
  lfo.frequency.value=5.2;prof.gain.setValueAtTime(0,t);prof.gain.linearRampToValueAtTime(f*.003,t+.4);
  lfo.connect(prof).connect(o.frequency);
  const g=envelope(c,t,dur,vol*1.5,.09,.14);
  const soma=c.createBiquadFilter();soma.type='lowpass';soma.frequency.value=4200;
  for(const[fm,q,gn]of[[720,5,1],[1180,8,.55],[2600,9,.22]]){
    const bp=c.createBiquadFilter(),gf=c.createGain();
    bp.type='bandpass';bp.frequency.value=fm;bp.Q.value=q;gf.gain.value=gn;
    o.connect(bp).connect(gf).connect(soma);
  }
  const corpo=c.createGain();corpo.gain.value=.16;o.connect(corpo).connect(soma); // a fundamental não some nas notas graves
  soma.connect(g).connect(destino);
  o.start(t);lfo.start(t);
  registrarFonte([o,lfo],t+dur+.02,g);
}
const timbreAtual=()=>TIMBRES[guardado.ler('timbre','suave')]||TIMBRES.suave;
// Toca uma frequência daqui a "quando" segundos.
function tom(f,quando=0,dur=1,vol=.3,timbre=timbreAtual()){
  const c=contexto();timbre.tocar(c,saida,f,c.currentTime+.06+quando,dur,vol);
}
const nota=(midi,quando,dur,vol,timbre)=>tom(frequencia(midi),quando,dur,vol,timbre);
// Acordes usam um timbre quase puro e mais baixo: com muitos harmônicos, as notas juntas soam embaralhadas.
const LIMPO={tocar:sintetizar([1,.16,.05],{ataque:.03,solta:.14,corte:3000,ganho:.62})};
const acorde=(midis,quando=0,dur=1.4,vol=.3)=>midis.forEach(m=>nota(m,quando,dur,vol*1.3/(midis.length+1),LIMPO));
// Melodia: lista de MIDI, uma nota por "passo" segundos. Devolve a duração total.
function melodia(midis,passo=.7,quando=0,vol=.3){midis.forEach((m,i)=>nota(m,quando+i*passo,passo*.96,vol));return midis.length*passo}
// Acordes da cadência I–IV–V–I em torno da tônica (MIDI), maior ou menor.
function acordesDaCadencia(t,modo='M'){
  const t3=modo==='M'?4:3,t6=modo==='M'?9:8;
  return[[t-12,t,t+t3,t+7],[t-7,t,t+5,t+t6],[t-5,t-1,t+2,t+7],[t-12,t,t+t3,t+7]];
}
function cadencia(t,modo='M',quando=0,passo=.62){acordesDaCadencia(t,modo).forEach((a,i)=>acorde(a,quando+i*passo,i===3?passo*1.5:passo,.34));return passo*4.5}
// Estalo seco para metrônomo e ritmo.
function estalo(quando,agudo=false,vol=.35){
  const c=contexto(),t=c.currentTime+.06+quando,o=c.createOscillator(),g=c.createGain();
  o.type='triangle';o.frequency.value=agudo?1760:1175;
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.002);g.gain.exponentialRampToValueAtTime(.001,t+.06);
  o.connect(g).connect(saida);o.start(t);
  registrarFonte([o],t+.07,g);
}
