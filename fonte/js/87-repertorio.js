// ---------- Repertório ----------
// Cada peça é uma partitura de uma linha só, gerada por ferramentas/partitura.py: o SVG traz em
// cada nota a voz, o momento e a duração (em semínimas), a altura e o andamento. O cursor e o som saem dali.
// O repositório é público e o acervo tem harmonizações protegidas: ferramentas/acervo.py publica tudo cifrado
// em acervo/. A chave não está no repositório nem no banco: o maestro a cola e a manda aos cantores.
// Quais peças o coro vê fica em codigos/_repertorio (só os nomes internos).
const NAIPES={soprano:'S',contralto:'C',tenor:'T',baixo:'B'};
const OUVIR={juntas:'Juntas',so:'Só a minha',sem:'Sem a minha'};

const chaveDoAcervo=()=>guardado.ler('acervo.chave','');
async function abrirCifrado(arquivo){
  const r=await fetch(`acervo/${arquivo}?v={{VERSAO}}`);if(!r.ok)throw new Error('rede');
  const dados=await r.arrayBuffer();
  const resumo=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(chaveDoAcervo().toUpperCase().replace(/[^A-Z0-9]/g,'')));
  const chave=await crypto.subtle.importKey('raw',resumo,'AES-GCM',false,['decrypt']);
  const claro=await crypto.subtle.decrypt({name:'AES-GCM',iv:dados.slice(0,12)},chave,dados.slice(12)); // chave errada: falha aqui
  return new Response(new Blob([claro]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
}

// O iPhone não deixa um app travar a posição: com o aparelho em pé, a tela de estudo se desenha deitada.
const girada=matchMedia('(orientation:portrait) and (max-width:600px)');
const filtro={busca:'',momento:'',formacao:'',autor:'',coro:false};
let indiceDoAcervo=null;

function pedirChave(erro){
  const campo=h('input',{placeholder:'Chave do repertório',autocapitalize:'characters',autocomplete:'off',spellcheck:false});
  mostrar(quemSimulo(),h('form',{onsubmit:ev=>{ev.preventDefault();if(!campo.value.trim())return;guardado.gravar('acervo.chave',campo.value.trim());indiceDoAcervo=null;telaRepertorio()}},
    aviso(app.modo==='regente'?'Cole a chave do repertório. É só uma vez neste aparelho.':'Cole a chave do repertório que o maestro mandou. É só uma vez.'),
    campo,erro&&h('p',{className:'erro'},erro),h('button',{type:'submit',className:'principal'},'Abrir o repertório')));
}

async function telaRepertorio(){
  marcarAba('repertorio');
  const maestro=app.modo==='regente'&&!app.simulando;
  if(!maestro&&!app.repertorio.length)return mostrar(quemSimulo(),aviso('Em breve: as músicas do coro, para cada um estudar a sua voz.'));
  if(!chaveDoAcervo())return pedirChave();
  if(!indiceDoAcervo){
    mostrar(quemSimulo(),aviso('Abrindo…'));
    try{indiceDoAcervo=JSON.parse(await abrirCifrado('indice.bin'))}
    catch(e){
      console.error(e);if(app.aba!=='repertorio')return;
      return e.name==='OperationError'?pedirChave('A chave não confere.'):mostrar(quemSimulo(),aviso('Sem conexão para abrir o repertório.'),botao('Tentar de novo',telaRepertorio,'largo'));
    }
    if(app.aba!=='repertorio')return;
  }
  const noCoro=p=>app.repertorio.includes(p.id);
  const todas=maestro?indiceDoAcervo:indiceDoAcervo.filter(noCoro);
  const lista=h('div',{});
  const semAcento=t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  function desenhar(){
    const q=semAcento(filtro.busca);
    const vistas=todas.filter(p=>(!q||semAcento(p.titulo+' '+p.autor).includes(q))&&(!filtro.momento||p.momento===filtro.momento)
      &&(!filtro.formacao||p.formacao===filtro.formacao)&&(!filtro.autor||p.autores.includes(filtro.autor))&&(!maestro||!filtro.coro||noCoro(p)));
    lista.replaceChildren(aviso(`${vistas.length} ${vistas.length===1?'música':'músicas'}`+(maestro?` · ${app.repertorio.length} no coro`:'')),
      ...vistas.map(p=>h('div',{className:'peca'},
        h('button',{type:'button',className:'cartao',onclick:()=>telaPeca(p)},h('b',{},p.titulo),
          h('small',{},[p.autor,p.formacao,maestro&&p.revisar&&'a conferir'].filter(Boolean).join(' · '))),
        maestro&&escolha(p))));
  }
  function escolha(p){
    const b=botao(noCoro(p)?'✓ Coro':'+ Coro',async()=>{
      const nova=noCoro(p)?app.repertorio.filter(x=>x!==p.id):[...app.repertorio,p.id];
      b.disabled=true;
      try{await banco.escolher(nova);app.repertorio=nova;guardarCopia();desenhar()}
      catch(e){console.error(e);b.disabled=false;b.textContent='Falhou'}
    },noCoro(p)?'marcado':'');
    b.setAttribute('aria-pressed',noCoro(p));return b;
  }
  const escolher=(campo,rotulo,valores)=>{
    const s=h('select',{onchange:ev=>{filtro[campo]=ev.target.value;desenhar()}},h('option',{value:''},rotulo),[...new Set(valores)].sort((a,b)=>a.localeCompare(b,'pt-BR')).map(v=>h('option',{value:v},v)));
    s.value=filtro[campo];if(s.value!==filtro[campo])filtro[campo]='';s.ariaLabel=rotulo;return s;
  };
  const busca=h('input',{type:'search',placeholder:'Buscar',value:filtro.busca,oninput:ev=>{filtro.busca=ev.target.value;desenhar()}});
  const so=h('input',{type:'checkbox',checked:filtro.coro,onchange:ev=>{filtro.coro=ev.target.checked;desenhar()}});
  const copiar=botao('Copiar a chave para os cantores',async()=>{
    try{await navigator.clipboard.writeText(chaveDoAcervo());copiar.textContent='Copiada'}catch{copiar.textContent=chaveDoAcervo()}
  },'link');
  mostrar(quemSimulo(),(maestro||todas.length>5)&&[busca,h('div',{className:'filtros'},
      escolher('momento','Momento',todas.map(p=>p.momento)),escolher('formacao','Formação',todas.map(p=>p.formacao)),escolher('autor','Autor',todas.flatMap(p=>p.autores))),
    maestro&&h('label',{},so,'Só as do coro')],lista,maestro&&copiar,aviso('A música abre deitada.'));
  desenhar();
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
  const silabas=[...svgEl.querySelectorAll('g.s[data-v]')].map(g=>({v:g.dataset.v,t:+g.dataset.t,x:g.dataset.x,f:g.dataset.f,h:!!g.dataset.h}));
  return{notas,sons,silabas,fim:Math.max(...notas.map(n=>n.t+n.d)),bpm:notas[0].bpm};
}

async function telaPeca(peca){
  // Em comparação: o maestro escolhe entre a partitura pronta e a montada aqui, a partir do texto da peça.
  const podeMontar=!!peca.texto&&app.modo==='regente'&&!app.simulando,montada=podeMontar&&guardado.ler('rep.desenho','')==='app';
  let partitura,levou=0;
  try{
    if(montada){
      const texto=await abrirCifrado(peca.texto);await carregarVerovio();
      const t0=performance.now();partitura=await montarPartitura(texto);levou=Math.round(performance.now()-t0);
    }else partitura=document.importNode(new DOMParser().parseFromString(await abrirCifrado(peca.arquivo),'image/svg+xml').documentElement,true);
  }catch(e){
    console.error(e);
    if(montada)guardado.gravar('rep.desenho','');
    return mostrar(botao('‹ Repertório',telaRepertorio,'link'),aviso(montada?`Não deu para montar a partitura (${e.message}).`:'Sem conexão para abrir a partitura.'));
  }
  // A pauta da voz da própria pessoa fica marcada; ela pode ouvir as outras.
  const minhaVoz=vozDoCantor();
  // Quais vozes a peça tem. "melodia" (uníssono, antífona) é de todos: vale sempre como a própria voz.
  const presentes=new Set([...partitura.querySelectorAll('g.n')].map(g=>g.dataset.v)),coro=Object.keys(NAIPES).filter(v=>presentes.has(v));
  let voz=coro.includes(vozEscolhida())?vozEscolhida():coro[0]||'melodia',ouvir=guardado.ler('rep.ouvir','juntas'),ritmo=guardado.ler('rep.ritmo',100);
  // A voz que canta a letra está em experiência: só o maestro a vê; o coro ouve o som de sempre.
  const maestro=app.modo==='regente'&&!app.simulando;
  let comVoz=maestro&&guardado.ler('rep.som','')==='voz',cantor=null;
  let alturaNatural=0,dados,pontos=[],areas=[],camera=null,faixa=0,inicio=0,tocando=null; // "faixa": momento em semínimas; "inicio": de onde o ▶ parte

  const realce=h('i',{className:'realce'}),cursor=h('i',{className:'cursor'}),
    folha=h('div',{className:'musica'},realce,partitura,cursor),rolo=h('div',{className:'rolo'},folha);
  let tamanho=guardado.ler('rep.tamanho',100);
  const tocar=botao('▶',()=>tocando?pausar():comecar(),'tocar');
  // Muda o ponto da música: parado, fica ali; tocando, segue dali.
  const saltar=t=>{const ia=!!tocando;pausar();irPara(t);if(ia)comecar()};
  // Partes da peça (estrofes e refrão, sempre em sequência): um bloquinho leva ao começo de cada uma.
  const partes=(partitura.dataset.partes||'').split(',').filter(Boolean).map(p=>{const[nome,t]=p.split('=');return{nome,t:+t}});
  // O ⏮ só aparece quando nenhuma estrofe já leva ao começo.
  const doComeco=partes.some(p=>p.nome!=='R'&&p.t<1e-3);
  const atalhos=h('div',{className:'grupo-partes'},!doComeco&&botao('⏮',()=>saltar(0)),[...new Set(partes.map(p=>p.nome))].sort((a,b)=>(a==='R')-(b==='R')||a-b).map(nome=>botao(nome,()=>{
    // O refrão repete: vai ao próximo a partir de onde está.
    const iguais=partes.filter(p=>p.nome===nome);saltar((iguais.find(p=>p.t>faixa+1e-3)||iguais[0]).t);
  })));
  const voltar=botao('⟲',()=>saltar(pontoAtras()));
  voltar.setAttribute('aria-label','Voltar um pouco');
  // À mão durante o estudo: ouvir junto, só a própria voz ou as outras.
  const modo=botao('',()=>{
    const ids=Object.keys(OUVIR);ouvir=ids[(ids.indexOf(ouvir)+1)%ids.length];guardado.gravar('rep.ouvir',ouvir);desenharControles();recomecar()},'modo');
  const tom=botao('Tom',()=>{pausar();acordar();const n=dados.sons.find(s=>ehMinha(s.voz)&&s.t+s.d>inicio+1e-3);if(n)nota(n.midi,0,1.2,.35)});
  tom.setAttribute('aria-label','Dar a nota');
  // A própria voz, a um toque.
  const vozes=coro.map(id=>{
    const b=botao(NAIPES[id],()=>{if(voz===id)return;voz=id;if(!minhaVoz)guardado.gravar('voz',id);medir();desenharControles();recomecar()});
    b.setAttribute('aria-label',VOZES[id].nome);return[id,b];
  });
  // O que se escolhe uma vez e se deixa fica a dois toques, num painel.
  const ajustes=h('div',{className:'ajustes',hidden:true});
  const abrir=botao('⚙︎',()=>{ajustes.hidden=!ajustes.hidden;desenharControles()},'engrenagem');
  abrir.setAttribute('aria-label','Ajustes da música');
  // Pensada para o celular deitado e a mão direita: o que se usa cantando fica no canto direito, com
  // voltar e tocar lado a lado; o que se escolhe antes, à esquerda. Nada muda de lugar ao tocar.
  const barra=h('div',{className:'barra'},botao('‹',()=>{fim();telaRepertorio()},'fechar'),abrir,
    coro.length>1&&h('div',{className:'grupo-vozes'},vozes.map(x=>x[1])),tom,
    h('span',{className:'folga'}),coro.length>1&&modo,atalhos,voltar,tocar);
  if(coro.length<2)ouvir='juntas';
  const tela=h('div',{className:'estudo'},rolo,barra,ajustes);

  function linha(nome,opcoes){
    return h('div',{className:'ajuste'},h('span',{},nome),h('div',{},opcoes.map(([rotulo,ligado,fazer,ouvido])=>{
      const b=botao(rotulo,()=>{fazer();desenharControles()},ligado?'marcado':'');
      b.setAttribute('aria-pressed',ligado);if(ouvido)b.setAttribute('aria-label',ouvido);return b;
    })));
  }
  function desenharControles(){
    modo.textContent=OUVIR[ouvir];
    for(const[id,b]of vozes){b.classList.toggle('marcado',id===voz);b.setAttribute('aria-pressed',id===voz)}
    ajustes.replaceChildren(...[
      linha('Andamento',[60,75,90,100,115].map(v=>[v+'%',v===ritmo,()=>{ritmo=v;guardado.gravar('rep.ritmo',v);recomecar()}])),
      linha('Tamanho',[75,100,125,150].map(v=>[v+'%',v===tamanho,()=>{tamanho=v;guardado.gravar('rep.tamanho',v);medir();verMinhaPauta()}])),
      maestro&&linha('Som',[['Piano',!comVoz],['Voz',comVoz]].map(([rotulo,ligado],i)=>[rotulo,ligado,()=>{const ia=!!tocando;pausar();comVoz=!!i;guardado.gravar('rep.som',comVoz?'voz':'');if(ia)comecar()}])),
      podeMontar&&linha('Partitura',[['Pronta',!montada],[montada?`Montada (${levou} ms)`:'Montada',montada]].map(([rotulo,ligado],i)=>[rotulo,ligado,()=>{
        if(ligado)return;fim();guardado.gravar('rep.desenho',i?'app':'');telaPeca(peca)}]))
    ].filter(Boolean));
    abrir.classList.toggle('marcado',!ajustes.hidden);abrir.setAttribute('aria-expanded',!ajustes.hidden);
  }
  const ehMinha=v=>v===voz||v==='melodia';
  const segPorTempo=()=>60/(dados.bpm*ritmo/100);
  // Posições na tela: um ponto por momento em que alguma nota começa.
  function dimensionar(){
    const cabe=rolo.clientHeight-10,h=Math.min(cabe,alturaNatural)*tamanho/100;
    partitura.style.height=h+'px';folha.style.height=Math.max(rolo.clientHeight,h+10)+'px';
    rolo.style.overflowY=h>cabe?'auto':'hidden';
  }
  // Com a partitura ampliada, deixa a pauta da própria voz à vista.
  function verMinhaPauta(){
    const p=partitura.querySelector(`g.pauta[data-v="${presentes.has(minhaVoz)?minhaVoz:voz}"]`);
    if(!p)return;
    tela.classList.add('medindo');
    const topo=p.getBoundingClientRect().top-folha.getBoundingClientRect().top;
    tela.classList.remove('medindo');
    rolo.scrollTop=Math.max(0,topo-rolo.clientHeight*.35);
  }
  function medir(){
    dimensionar();
    tela.classList.add('medindo');
    const base=folha.getBoundingClientRect(),caixa=e=>e.getBoundingClientRect();
    const por=new Map();
    for(const n of dados.notas){
      const x=caixa(n.g.querySelector('.notehead')||n.g).left-base.left; // na montada, a sílaba vem dentro da nota
      if(!por.has(n.t)||x<por.get(n.t))por.set(n.t,x);
      n.g.classList.toggle('outra',!ehMinha(n.voz));
    }
    pontos=[...por].sort((a,b)=>a[0]-b[0]);
    const ultimo=pontos[pontos.length-1];
    pontos.push([dados.fim,Math.min(base.width,ultimo[1]+60)]);
    areas=[0];pontos.forEach(([t,x],i)=>{if(i)areas[i]=areas[i-1]+(x+pontos[i-1][1])/2*(t-pontos[i-1][0])});
    // Destaque da voz: da pauta dela até perto da pauta de baixo, para pegar a letra.
    realce.style.cssText='';
    const marcada=presentes.has(minhaVoz)?minhaVoz:voz,pauta=partitura.querySelector(`g.pauta[data-v="${marcada}"]`);
    realce.classList.toggle('minha',marcada===minhaVoz);
    if(pauta&&partitura.querySelectorAll('g.pauta').length>1){
      const c=caixa(pauta),outras=[...partitura.querySelectorAll('g.pauta')].map(e=>caixa(e).top).filter(y=>y>c.bottom);
      const de=c.top-c.height*.5,ate=outras.length?Math.min(...outras)-c.height*.25:Math.min(base.bottom,c.bottom+c.height*1.4);
      realce.style.cssText=`top:${de-base.top}px;height:${ate-de}px`;
    }
    const p=caixa(partitura);
    cursor.style.top=p.top-base.top+'px';cursor.style.height=p.height+'px';
    tela.classList.remove('medindo');
    // Tocando e a tela mudou de tamanho: a animação é refeita com as medidas novas.
    if(camera)animarCamera(camera.anims[0].currentTime);else irPara(faixa);
  }
  function xDe(t){
    let i=pontos.findIndex(p=>p[0]>t);if(i<0)return pontos[pontos.length-1][1];if(i===0)return pontos[0][1];
    const[a,xa]=pontos[i-1],[b,xb]=pontos[i];return xa+(xb-xa)*(t-a)/(b-a);
  }
  // "Voltar um pouco": à última respiração ou começo de frase da própria voz, uns segundos atrás.
  function pontoAtras(){
    const s=segPorTempo(),minhas=dados.sons.filter(n=>ehMinha(n.voz)).sort((a,b)=>a.t-b.t);
    const fimDeFrase=dados.silabas.filter(x=>ehMinha(x.v)&&/[.;:!?,]\W*$/.test(x.x)).map(x=>x.t);
    const frases=minhas.filter((n,i)=>!i||n.t-(minhas[i-1].t+minhas[i-1].d)>.05||fimDeFrase.some(t=>Math.abs(t-minhas[i-1].t)<1e-2)).map(n=>n.t);
    const ultimo=(lista,ate)=>lista.filter(t=>t<=ate+1e-3).pop();
    const frase=ultimo(frases,faixa-3/s);
    return frase!=null&&faixa-frase<=12/s?frase:ultimo(minhas.map(n=>n.t),faixa-5/s)??0;
  }
  // Rolagem enquanto toca. O cursor anda com as notas, cujo espaçamento na pauta é irregular; a partitura
  // segue a média de 2,5 s antes e depois, para correr em velocidade quase constante. As duas viram uma
  // animação de "transform" montada de uma vez: quem a move é o compositor do aparelho, quadro a quadro,
  // sem o programa redesenhar nada, por mais longa que seja a peça. O relógio do áudio só corrige o passo.
  function area(t){
    const n=pontos.length-1,[t0,x0]=pontos[0],[tn,xn]=pontos[n];
    if(t<=t0)return x0*(t-t0);
    if(t>=tn)return areas[n]+xn*(t-tn);
    const i=pontos.findIndex(p=>p[0]>t)-1;
    return areas[i]+(pontos[i][1]+xDe(t))/2*(t-pontos[i][0]);
  }
  const xSuave=t=>{const m=2.5/segPorTempo();return(area(t+m)-area(t-m))/(2*m)};
  const limiteDaRolagem=()=>({fim:folha.offsetWidth-rolo.clientWidth,recuo:rolo.clientWidth*.3});
  const rolagemPara=(x,l=limiteDaRolagem())=>Math.max(0,Math.min(l.fim,x-l.recuo));
  // Posição da partitura no momento t; "resto" é a distância de onde a pessoa estava, que some aos poucos.
  const posicao=(t,l)=>rolagemPara(xSuave(t),l)+camera.resto*Math.exp(-Math.max(0,t-camera.de)*camera.s/.3);
  function ligarCamera(de,s){
    const pos=rolo.scrollLeft,resto=pos-rolagemPara(xSuave(de));
    // Se a pessoa estava perto, desliza até o lugar certo; se tinha rolado para longe, vai direto.
    camera={de,s,resto:Math.abs(resto)<rolo.clientWidth*.3?resto:0,anims:[],acerto:0};
    rolo.style.overflowX='hidden';rolo.style.touchAction='none';rolo.scrollLeft=0;
    animarCamera(0);
  }
  function animarCamera(ms){
    const{de,s}=camera,l=limiteDaRolagem(),dur=(dados.fim-de)*s;
    // Um quadro-chave a cada décimo de segundo, mais um em cada nota, onde o cursor muda de velocidade.
    const momentos=[];for(let x=de;x<dados.fim;x+=.1/s)momentos.push(x);
    momentos.push(...pontos.map(p=>p[0]).filter(x=>x>de&&x<dados.fim),dados.fim);
    momentos.sort((a,b)=>a-b);
    const quadros=f=>momentos.map(x=>({offset:Math.min(1,(x-de)*s/dur),transform:f(x)}));
    camera.anims.forEach(a=>a.cancel());
    camera.anims=[folha.animate(quadros(x=>`translate3d(${-posicao(x,l)}px,0,0)`),{duration:dur*1000,fill:'both'}),
      cursor.animate(quadros(x=>`translate3d(${xDe(x)}px,0,0)`),{duration:dur*1000,fill:'both'})];
    camera.anims.forEach(a=>a.currentTime=ms);
  }
  // Mantém a animação junto do áudio: diferença pequena se tira mudando de leve a velocidade.
  function acertarCamera(ms,agora){
    const[a]=camera.anims,falta=ms-a.currentTime;
    if(Math.abs(falta)>150)return camera.anims.forEach(x=>x.currentTime=ms);
    if(agora-camera.acerto<500)return;
    camera.acerto=agora;
    const passo=Math.abs(falta)<12?1:1+Math.max(-.05,Math.min(.05,falta/1000));
    if(passo!==a.playbackRate)camera.anims.forEach(x=>x.updatePlaybackRate(passo));
  }
  function desligarCamera(){
    if(!camera)return;
    const pos=posicao(faixa);
    cursor.style.transform=`translateX(${xDe(faixa)}px)`;
    camera.anims.forEach(a=>a.cancel());camera=null;
    rolo.style.overflowX='';rolo.style.touchAction='';rolo.scrollLeft=pos;
  }
  function irPara(t,rolar=true){
    faixa=t;if(!tocando)inicio=t;
    const x=xDe(t);cursor.style.transform=`translateX(${x}px)`;
    if(rolar&&!camera)rolo.scrollLeft=rolagemPara(x);
  }
  function comecar(){
    acordar();parar();cancelAnimationFrame(embalo);
    if(inicio>=dados.fim-1e-3)inicio=0;
    else{
      // Quem arrastou a partitura para longe do ponto marcado começa do que está vendo.
      const x=xDe(inicio),de=rolo.scrollLeft;
      if(x<de-2||x>de+rolo.clientWidth){const alvo=pontos.find(p=>p[1]>=de+rolo.clientWidth*.1);if(alvo)inicio=faixa=alvo[0]}
    }
    const de=inicio,s=segPorTempo();
    const audivel=v=>!(ouvir==='so'&&!ehMinha(v))&&!(ouvir==='sem'&&ehMinha(v));
    // O relógio do áudio pode avançar aos saltos (no iPhone): entre um e outro vale o relógio da tela,
    // corrigido aos poucos na direção do áudio.
    let t0,passado=null,antes=0;
    const andar=quadro=>{
      if(!tocando||!tela.isConnected)return;
      const audio=contexto().currentTime-t0,agora=quadro??performance.now();
      if(passado!=null)passado+=(agora-antes)/1000;
      if(passado==null||Math.abs(audio-passado)>.12)passado=audio;else passado+=(audio-passado)*.05;
      antes=agora;
      const t=de+Math.max(0,passado)/s;
      if(t>=dados.fim){pausar();return irPara(0)}
      // Nada se escreve na tela aqui: a animação anda sozinha.
      faixa=t;acertarCamera(passado*1000,agora);
      tocando.quadro=requestAnimationFrame(andar);
    };
    const botaoTocando=(texto,rotulo)=>{ajustes.hidden=true;abrir.classList.remove('marcado');tocar.textContent=texto;tocar.setAttribute('aria-label',rotulo)};
    if(comVoz&&dados.silabas.length){
      cantor||=criarCantor(dados.notas,dados.silabas,dados.bpm,()=>{pausar();comVoz=false;desenharControles();tocar.setAttribute('aria-label','A voz falhou. Tocar');ajustes.hidden=false});
      const volumes={};
      for(const v of presentes)if(audivel(v))volumes[v]=ehMinha(v)?1:ouvir==='juntas'?.4:.55;
      tocando={};botaoTocando('…','Preparando a voz; toque para cancelar');
      tocando.voz=cantor.cantar(de,ritmo,volumes,quando=>{t0=quando;botaoTocando('❚❚','Pausar');ligarCamera(de,s);andar()},()=>tela.isConnected);
      return;
    }
    t0=contexto().currentTime+.06;
    const fila=dados.sons.filter(n=>n.t+n.d>de+1e-3&&audivel(n.voz));
    // As notas entram aos poucos, só as do próximo segundo e meio: agendar a peça inteira de uma vez
    // cria milhares de nós de áudio e trava o celular.
    let i=0;
    const alimentar=()=>{
      const passado=contexto().currentTime-t0;
      for(;i<fila.length;i++){
        const n=fila[i],ini=(Math.max(n.t,de)-de)*s,fim=(n.t+n.d-de)*s;
        if(ini>passado+1.5)break;
        const atraso=Math.max(0,passado-ini); // o relógio da tela pode ter parado (app em segundo plano)
        const dur=(fim-ini)*.98-atraso;
        if(dur>.05)nota(n.midi,Math.max(0,ini-passado),dur,ehMinha(n.voz)?.3:ouvir==='juntas'?.11:.16);
      }
    };
    alimentar();
    // saindo da tela (outra aba) o mostrar() já calou o som; o relógio precisa parar junto
    const relogio=setInterval(()=>tela.isConnected?alimentar():clearInterval(relogio),200);
    tocando={relogio};botaoTocando('❚❚','Pausar');
    ligarCamera(de,s);andar();
  }
  function pausar(){
    if(tocando){cancelAnimationFrame(tocando.quadro);clearInterval(tocando.relogio);tocando.voz?.parar()}
    tocando=null;desligarCamera();inicio=faixa;parar();tocar.textContent='▶';tocar.setAttribute('aria-label','Tocar');
  }
  function recomecar(){if(tocando){pausar();comecar()}}
  const ajustar=()=>{if(!tela.isConnected)return fim();medir()};
  function fim(){pausar();cantor?.fechar();cantor=null;removeEventListener('resize',ajustar)}
  // O dedo desloca a música. Girada, a tela não rola sozinha na direção certa: o arrasto é feito aqui,
  // com o embalo. Tocando, arrastar para o som e segue o dedo.
  let dedo=null,embalo=0,arrastou=false;
  rolo.addEventListener('pointerdown',ev=>{
    cancelAnimationFrame(embalo);arrastou=false;
    if(ev.pointerType==='mouse'||!(girada.matches||tocando))return;
    dedo={x:ev.clientX,y:ev.clientY,quando:ev.timeStamp,vx:0,vy:0};
  });
  // Do movimento na tela do aparelho para o da partitura.
  const naPartitura=(x,y)=>girada.matches?[y,-x]:[x,y];
  rolo.addEventListener('pointermove',ev=>{
    if(!dedo)return;
    const[dx,dy]=naPartitura(ev.clientX-dedo.x,ev.clientY-dedo.y);
    if(!arrastou){
      if(Math.hypot(dx,dy)<8)return;
      arrastou=true;rolo.setPointerCapture(ev.pointerId);if(tocando)pausar();
    }
    const dt=Math.max(8,ev.timeStamp-dedo.quando);
    rolo.scrollLeft-=dx;rolo.scrollTop-=dy;
    Object.assign(dedo,{x:ev.clientX,y:ev.clientY,quando:ev.timeStamp,vx:dx/dt,vy:dy/dt});
  });
  const soltar=ev=>{
    if(!dedo)return;
    let{vx,vy}=dedo,antes=performance.now(),x=rolo.scrollLeft,y=rolo.scrollTop;
    const parado=ev.timeStamp-dedo.quando>80;dedo=null;
    if(!arrastou||parado)return;
    const seguir=agora=>{
      const dt=Math.max(0,agora-antes);antes=agora;
      x-=vx*dt;y-=vy*dt;rolo.scrollLeft=x;rolo.scrollTop=y;
      const freio=Math.exp(-dt/320);vx*=freio;vy*=freio;
      if(tela.isConnected&&!tocando&&Math.hypot(vx,vy)>.03)embalo=requestAnimationFrame(seguir);
    };
    embalo=requestAnimationFrame(seguir);
  };
  rolo.addEventListener('pointerup',soltar);rolo.addEventListener('pointercancel',()=>{dedo=null});
  // Tocar na partitura leva o começo para a nota mais próxima.
  folha.addEventListener('click',ev=>{
    if(arrastou)return arrastou=false;
    if(!ajustes.hidden){ajustes.hidden=true;return desenharControles()}
    const r=folha.getBoundingClientRect(),x=girada.matches?ev.clientY-r.top:ev.clientX-r.left;
    const[t]=pontos.slice(0,-1).reduce((a,b)=>Math.abs(b[1]-x)<Math.abs(a[1]-x)?b:a);
    const ia=!!tocando;pausar();irPara(t,false);if(ia)comecar();
  });

  mostrar(tela);
  document.body.classList.add('em-exercicio','estudando');
  // A altura que o LilyPond declara pode cortar a última linha de letra: enquadra pelo desenho.
  const c=partitura.getBBox();
  partitura.setAttribute('viewBox',`${c.x-1} ${c.y-1} ${c.width+2} ${c.height+2}`);
  partitura.removeAttribute('width');partitura.removeAttribute('height');
  alturaNatural=(c.height+2)*(+partitura.dataset.escala||8); // peça de uma pauta só não vira letra gigante
  dados=notasDaPartitura(partitura);
  tocar.setAttribute('aria-label','Tocar');
  desenharControles();medir();if(tamanho>100)verMinhaPauta();
  addEventListener('resize',ajustar);
}
