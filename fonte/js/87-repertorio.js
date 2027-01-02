// ---------- Repertório ----------
// Cada peça é uma partitura de uma linha só, gerada por ferramentas/partitura.py: o SVG traz em
// cada nota a voz, o momento e a duração (em semínimas), a altura e o andamento. O cursor e o som saem dali.
// O repositório é público: aqui só peça em domínio público ou de exemplo.
const PECAS=[
  {id:'ave-verum',titulo:'Ave verum corpus',sub:'harmonização de exemplo'}
];
const NAIPES={soprano:'S',contralto:'C',tenor:'T',baixo:'B'};
const OUVIR={juntas:'Juntas',so:'Só a minha',sem:'Sem a minha'};

function telaRepertorio(){
  marcarAba('repertorio');
  if(app.modo!=='regente'&&!app.simulando)return mostrar(quemSimulo(),aviso('Em breve: as músicas do coro, para cada um estudar a sua voz.'));
  mostrar(quemSimulo(),PECAS.map(p=>h('button',{type:'button',className:'cartao',onclick:()=>telaPeca(p)},h('b',{},p.titulo,!app.simulando&&emValidacao()),h('small',{},p.sub))),
    aviso('Abra a música e deite o celular.'));
}

// Lê as notas do SVG já na tela e junta as ligadas.
function notasDaPartitura(svgEl){
  const notas=[...svgEl.querySelectorAll('g.n')].map(g=>({g,voz:g.dataset.v,t:+g.dataset.t,d:+g.dataset.d,midi:+g.dataset.m,bpm:+g.dataset.b,liga:!!g.dataset.liga}))
    .sort((a,b)=>a.t-b.t);
  const sons=[],aberto={};
  for(const n of notas){
    const antes=aberto[n.voz+n.midi];
    if(n.liga&&antes&&Math.abs(antes.t+antes.d-n.t)<1e-3)antes.d+=n.d;
    else sons.push(aberto[n.voz+n.midi]={voz:n.voz,t:n.t,d:n.d,midi:n.midi});
  }
  return{notas,sons,fim:Math.max(...notas.map(n=>n.t+n.d)),bpm:notas[0].bpm};
}

async function telaPeca(peca){
  let texto;
  try{const r=await fetch(`repertorio/${peca.id}.svg?v={{VERSAO}}`);if(!r.ok)throw 0;texto=await r.text()}
  catch{return mostrar(botao('‹ Repertório',telaRepertorio,'link'),aviso('Sem conexão para abrir a partitura.'))}
  const partitura=document.importNode(new DOMParser().parseFromString(texto,'image/svg+xml').documentElement,true);
  // A pauta da voz da própria pessoa fica marcada; ela pode ouvir as outras.
  const minhaVoz=vozDoCantor();
  let voz=NAIPES[vozEscolhida()]?vozEscolhida():'soprano',ouvir=guardado.ler('rep.ouvir','juntas'),ritmo=guardado.ler('rep.ritmo',100);
  let dados,pontos=[],faixa=0,inicio=0,tocando=null; // "faixa": momento em semínimas; "inicio": de onde o ▶ parte

  const realce=h('i',{className:'realce'}),cursor=h('i',{className:'cursor'}),
    folha=h('div',{className:'musica'},realce,partitura,cursor),rolo=h('div',{className:'rolo'},folha);
  const tocar=botao('▶',()=>tocando?pausar():comecar(),'tocar');
  // Partes da peça (estrofes e refrão, sempre em sequência): um bloquinho leva ao começo de cada uma.
  const partes=(partitura.dataset.partes||'').split(',').filter(Boolean).map(p=>{const[nome,t]=p.split('=');return{nome,t:+t}});
  const atalhos=h('div',{className:'grupo-partes'},[...new Set(partes.map(p=>p.nome))].sort((a,b)=>(a==='R')-(b==='R')||a-b).map(nome=>botao(nome,()=>{
    // O refrão repete: vai ao próximo a partir de onde está.
    const iguais=partes.filter(p=>p.nome===nome),alvo=iguais.find(p=>p.t>faixa+1e-3)||iguais[0];
    const ia=!!tocando;pausar();irPara(alvo.t);if(ia)comecar();
  })));
  const naipes=h('div',{className:'grupo-botoes'}),modo=botao('',()=>{
    const ids=Object.keys(OUVIR);ouvir=ids[(ids.indexOf(ouvir)+1)%ids.length];guardado.gravar('rep.ouvir',ouvir);desenharControles();recomecar()});
  const velocidade=botao('',()=>{const v=[60,75,90,100,115];ritmo=v[(v.indexOf(ritmo)+1)%v.length];guardado.gravar('rep.ritmo',ritmo);desenharControles();recomecar()});
  const barra=h('div',{className:'barra'},botao('‹',()=>{fim();telaRepertorio()},'fechar'),
    botao('⏮',()=>{const ia=!!tocando;pausar();irPara(0);if(ia)comecar()}),tocar,
    botao('Tom',()=>{pausar();acordar();const n=dados.sons.find(s=>s.voz===voz&&s.t+s.d>inicio+1e-3);if(n)nota(n.midi,0,1.2,.35)}),
    atalhos,naipes,modo,velocidade);
  const tela=h('div',{className:'estudo'},barra,rolo,h('p',{className:'deitar mute'},'Deite o celular para ver mais música.'));

  function desenharControles(){
    naipes.replaceChildren(...Object.entries(NAIPES).map(([id,letra])=>{
      const b=botao(letra,()=>{voz=id;if(!minhaVoz)guardado.gravar('voz',id);desenharControles();medir();recomecar()},id===voz?'marcado':'');
      b.setAttribute('aria-label',VOZES[id].nome);b.setAttribute('aria-pressed',id===voz);return b;
    }));
    modo.textContent=OUVIR[ouvir];velocidade.textContent=ritmo+'%';
  }
  const segPorTempo=()=>60/(dados.bpm*ritmo/100);
  // Posições na tela: um ponto por momento em que alguma nota começa.
  function medir(){
    const base=folha.getBoundingClientRect(),caixa=e=>e.getBoundingClientRect();
    const por=new Map();
    for(const n of dados.notas){
      const x=caixa(n.g).left-base.left;
      if(!por.has(n.t)||x<por.get(n.t))por.set(n.t,x);
      n.g.classList.toggle('outra',n.voz!==voz);
    }
    pontos=[...por].sort((a,b)=>a[0]-b[0]);
    const ultimo=pontos[pontos.length-1];
    pontos.push([dados.fim,Math.min(base.width,ultimo[1]+60)]);
    // Destaque da voz: da pauta dela até perto da pauta de baixo, para pegar a letra.
    const pauta=partitura.querySelector(`g.pauta[data-v="${minhaVoz||voz}"]`);
    realce.classList.toggle('minha',!!minhaVoz);
    if(pauta){
      const c=caixa(pauta),outras=[...partitura.querySelectorAll('g.pauta')].map(e=>caixa(e).top).filter(y=>y>c.bottom);
      const de=c.top-c.height*.5,ate=outras.length?Math.min(...outras)-c.height*.25:Math.min(base.bottom,c.bottom+c.height*1.4);
      realce.style.cssText=`top:${de-base.top}px;height:${ate-de}px`;
    }
    irPara(faixa);
  }
  function xDe(t){
    let i=pontos.findIndex(p=>p[0]>t);if(i<0)return pontos[pontos.length-1][1];if(i===0)return pontos[0][1];
    const[a,xa]=pontos[i-1],[b,xb]=pontos[i];return xa+(xb-xa)*(t-a)/(b-a);
  }
  function irPara(t,rolar=true){
    faixa=t;if(!tocando)inicio=t;
    const x=xDe(t);cursor.style.transform=`translateX(${x}px)`;
    if(rolar)rolo.scrollLeft=Math.max(0,x-rolo.clientWidth*.3);
  }
  function comecar(){
    acordar();parar();
    if(inicio>=dados.fim-1e-3)inicio=0;
    const de=inicio,s=segPorTempo();
    for(const n of dados.sons){
      if(n.t+n.d<=de+1e-3)continue;
      const minha=n.voz===voz;
      if(ouvir==='so'&&!minha||ouvir==='sem'&&minha)continue;
      const t=Math.max(n.t,de);
      nota(n.midi,(t-de)*s,(n.t+n.d-t)*s*.98,minha?.3:ouvir==='juntas'?.11:.16);
    }
    const t0=contexto().currentTime+.06;
    tocando={};tocar.textContent='❚❚';tocar.setAttribute('aria-label','Pausar');
    const quadro=()=>{
      if(!tocando||!tela.isConnected)return;
      const t=de+Math.max(0,contexto().currentTime-t0)/s;
      if(t>=dados.fim){pausar();return irPara(0)}
      irPara(t);tocando.quadro=requestAnimationFrame(quadro);
    };
    quadro();
  }
  function pausar(){
    if(tocando)cancelAnimationFrame(tocando.quadro);
    tocando=null;inicio=faixa;parar();tocar.textContent='▶';tocar.setAttribute('aria-label','Tocar');
  }
  function recomecar(){if(tocando){pausar();comecar()}}
  const ajustar=()=>{if(!tela.isConnected)return fim();medir()};
  function fim(){pausar();removeEventListener('resize',ajustar)}
  // Tocar na partitura leva o começo para a nota mais próxima.
  folha.addEventListener('click',ev=>{
    const x=ev.clientX-folha.getBoundingClientRect().left;
    const[t]=pontos.slice(0,-1).reduce((a,b)=>Math.abs(b[1]-x)<Math.abs(a[1]-x)?b:a);
    const ia=!!tocando;pausar();irPara(t,false);if(ia)comecar();
  });

  mostrar(tela);
  document.body.classList.add('em-exercicio','estudando');
  // A altura que o LilyPond declara pode cortar a última linha de letra: enquadra pelo desenho.
  const c=partitura.getBBox();
  partitura.setAttribute('viewBox',`${c.x-1} ${c.y-1} ${c.width+2} ${c.height+2}`);
  partitura.removeAttribute('width');partitura.removeAttribute('height');
  dados=notasDaPartitura(partitura);
  tocar.setAttribute('aria-label','Tocar');
  desenharControles();medir();
  addEventListener('resize',ajustar);
}
