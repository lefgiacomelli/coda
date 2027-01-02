// ---------- Telas ----------
// "app" é preenchido na entrada: {modo:'cantor'|'regente', cantor, treinos, registrar(reg), sair()}.
// "liberados": exercícios que o maestro já validou; os outros estão em validação e o cantor não vê.
// "simulando": o maestro olhando o app como um cantor (nada é gravado).
const app={modo:null,cantor:null,treinos:[],aba:null,liberados:[],repertorio:[],simulando:false};
const liberado=id=>app.liberados.includes(id);
const visivel=id=>app.modo==='regente'||liberado(id);
const emValidacao=()=>{const i=h('span',{className:'validar'},'!');i.setAttribute('role','img');i.setAttribute('aria-label','em validação');return i};
const $tela=document.getElementById('tela'),$abas=document.getElementById('abas'),$titulo=document.getElementById('titulo');

function mostrar(...filhos){
  parar();fecharMic();
  document.body.classList.remove('em-exercicio','sub','estudando');
  $tela.replaceChildren(...filhos.flat(9).filter(f=>f!=null&&f!==false));scrollTo(0,0);
}
const ICONES={
  hoje:'M4 7h16v13H4zM4 11h16M8 4v4M16 4v4M9 15.5l2 2 4-4',
  treinos:'M4 5h16M4 12h16M4 19h16',
  progresso:'M5 20v-7M12 20V5M19 20v-11',
  ajustes:'M4 8h9M17 8h3M4 16h3M11 16h9M15 6v4M9 14v4',
  testes:'M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3M7.5 15h9',
  repertorio:'M9 18a3 2.4 0 1 1-6 0 3 2.4 0 0 1 6 0M9 18V5l11-2v13M20 16a3 2.4 0 1 1-6 0 3 2.4 0 0 1 6 0',
  cantores:'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 5.5a3 3 0 0 1 0 5.8M17 14.5c2.4.6 4 2.6 4 5.5'
};
function abas(){
  const lista=app.modo==='regente'?[['cantores','Coro',telaCantores],['treinos','Exercícios',telaTreinos],['repertorio','Repertório',telaRepertorio],['testes','Testes',()=>location.href='bancada/'],['ajustes','Ajustes',telaAjustes]]
    :[['hoje','Hoje',telaHoje],['treinos','Exercícios',telaTreinos],['repertorio','Repertório',telaRepertorio],['progresso','Progresso',telaProgresso],['ajustes','Ajustes',telaAjustes]];
  trocaDeVisao();
  $abas.replaceChildren(...lista.map(([id,nome,abrir])=>{
    const i=svg('svg',{viewBox:'0 0 24 24','aria-hidden':'true'},svg('path',{d:ICONES[id]}));
    const b=h('button',{type:'button',onclick:()=>abrir()},i,h('span',{},nome));b.dataset.aba=id;return b;
  }));
  $abas.hidden=false;
}
function marcarAba(id){
  app.aba=id;pintar(id==='repertorio'?'repertorio':'app');
  for(const b of $abas.children){const sim=b.dataset.aba===id;b.classList.toggle('ativa',sim);if(sim)$titulo.textContent=b.textContent}
}

// Chave no alto, só para o maestro: o app dele ou o app como um cantor vê.
function trocaDeVisao(){
  const chave=document.getElementById('visao'),maestro=app.modo==='regente'||app.simulando;
  chave.hidden=!maestro;
  if(!maestro)return chave.replaceChildren();
  chave.replaceChildren(...[['Maestro',false,()=>voltarAoMaestro()],['Cantor',true,()=>verComoCantor()]].map(([nome,sim,abrir])=>{
    const b=botao(nome,()=>{if(app.simulando!==sim)abrir()},app.simulando===sim?'marcado':'');b.setAttribute('aria-pressed',app.simulando===sim);return b;
  }));
}
function verComoCantor(c){
  app.modo='cantor';app.simulando=true;
  app.cantor=c?{...c}:{id:'',nome:'Cantor novo',trilha:[]};app.treinos=c?[...c.treinos]:[];
  abas();telaHoje();
}
function voltarAoMaestro(){app.modo='regente';app.simulando=false;app.cantor=null;app.treinos=[];abas();telaCantores()}
function quemSimulo(){
  if(!app.simulando)return null;
  const s=h('select',{onchange:ev=>verComoCantor(listaDeCantores?.find(c=>c.id===ev.target.value))},
    h('option',{value:''},'Cantor novo'),(listaDeCantores||[]).map(c=>h('option',{value:c.id},c.nome)));
  s.value=app.cantor.id;s.ariaLabel='Ver como';return s;
}

// A voz do cantor é a que o regente definiu. Sem definição (cadastros antigos), vale a escolha no aparelho.
const vozDoCantor=()=>VOZES[app.cantor?.voz]?app.cantor.voz:null;
const vozEscolhida=()=>vozDoCantor()||guardado.ler('voz',null);
const ambiente=()=>({voz:VOZES[vozEscolhida()]||VOZES.soprano});
function escolherVoz(depois){
  if(vozDoCantor())return h('p',{},VOZES[vozDoCantor()].nome+' ',h('span',{className:'mute'},'· definida pelo regente'));
  const atual=vozEscolhida();
  return h('div',{className:'linha-botoes vozes'},Object.entries(VOZES).map(([id,v])=>
    botao(v.nome,ev=>{
      guardado.gravar('voz',id);
      for(const b of ev.currentTarget.parentNode.children)b.classList.toggle('marcado',b===ev.currentTarget);
      depois?.();
    },id===atual?'marcado':'')));
}

// Abre um exercício. No modo regente nada é registrado.
function abrirExercicio(ex,nivel,extra){
  marcarAba(app.aba);
  if(app.modo==='cantor')guardado.gravar('nivel.'+ex.id,nivel);
  rodar($tela,{ex,nivel,env:ambiente(),registrar:app.modo==='cantor'&&!app.simulando?app.registrar:null,dono:{cantorId:app.cantor?.id},...extra});
}

// ---------- Trilha ----------
const TRILHA_INICIAL=[{ex:'rit-ler',nivel:1},{ex:'mel-grau',nivel:1},{ex:'har-voz',nivel:1},{ex:'lei-nota',nivel:1},{ex:'mel-igual',nivel:1}].map(b=>({...b,vezes:3}));
const blocosValidos=t=>(t||[]).filter(b=>exercicio(b.ex)&&b.nivel>=1&&b.nivel<=exercicio(b.ex).niveis.length);
const rodadasDe=b=>b.rodadas||exercicio(b.ex).rodadas;
function situacao(b){
  const feitos=app.treinos.filter(t=>t.ex===b.ex&&t.nivel===b.nivel&&t.total>=rodadasDe(b));
  const semana=daSemana(feitos).length;
  return{semana,hoje:feitos.some(t=>t.dia===diaAntes(0))};
}

// Ícone de cada exercício (traços num quadro de 24 × 24).
const DESENHOS={
  'rit-ler':'M9 18a3 2.4 0 1 1-6 0 3 2.4 0 0 1 6 0M9 18V5l11-2v13M20 16a3 2.4 0 1 1-6 0 3 2.4 0 0 1 6 0',
  'rit-eco':'M4 11V9a4 4 0 0 1 4-4h11M16 2l3 3-3 3M20 13v2a4 4 0 0 1-4 4H5M8 22l-3-3 3-3',
  'rit-qual':'M3 7h7M13 7h3M19 7h2M3 12h3M9 12h8M20 12h1M3 17h11M17 17h4',
  'rit-pulso':'M8 3h8l3 18H5zM12 15l6-9M7 16h10',
  'mel-direcao':'M7 20V4M3 8l4-4 4 4M17 4v16M13 16l4 4 4-4',
  'mel-passo':'M3 18h6v-4h6v-8h6',
  'mel-grau':'M2 20h5v-5h5v-5h5V5h5',
  'mel-intervalo':'M8 18a2.6 2.1 0 1 1-5.2 0 2.6 2.1 0 0 1 5.2 0M8 18V8M21 10a2.6 2.1 0 1 1-5.2 0 2.6 2.1 0 0 1 5.2 0M21 10V2',
  'mel-ditado':'M3 5h18v14H3zM9 13v6M15 13v6M7.5 5v8h3V5M13.5 5v8h3V5',
  'mel-igual':'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3',
  'mel-cantar-intervalo':'M8 4a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V7a3 3 0 0 0-3-3M2.5 12a5.5 5.5 0 0 0 11 0M8 18v3M19 15V4M16 7l3-3 3 3',
  'mel-cantar-grau':'M7 4a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V7a3 3 0 0 0-3-3M1.5 12a5.5 5.5 0 0 0 11 0M7 18v3M14 17h3v-5h3V7h3',
  'har-voz':'M3 5h18M3 11h6l4-3h8M3 15h18M3 20h18',
  'har-acorde':'M13 18.5a4 2.5 0 1 1-8 0 4 2.5 0 0 1 8 0M13 13a4 2.5 0 1 1-8 0 4 2.5 0 0 1 8 0M13 7.5a4 2.5 0 1 1-8 0 4 2.5 0 0 1 8 0M13 18.5V2',
  'har-cadencia':'M3 12h11M10 8l4 4-4 4M18 4v16M21.5 4v16',
  'har-afinado':'M8 3v8a4 4 0 0 0 8 0V3M12 15v6',
  'har-completar':'M10 18a3.5 2.4 0 1 1-7 0 3.5 2.4 0 0 1 7 0M10 12a3.5 2.4 0 1 1-7 0 3.5 2.4 0 0 1 7 0M17 4v10M12.5 9h9',
  'lei-nota':'M3 6h18M3 10h18M3 14h3M17 14h4M3 18h18M14 14a3 2.3 0 1 1-6 0 3 2.3 0 0 1 6 0M14 14V3',
  'lei-armadura':'M9 3v18M15 2v18M5 10l14-3M5 17l14-3',
  'lei-erro':'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14M16 16l5 5M11 7.5v4M11 14.5v.2',
  'lei-partitura':'M6 2h9l4 4v16H6zM9 9h7M9 13h7M9 17h4',
  'lei-solfejo':'M2 7h8M2 12h8M2 17h8M17 4a2.5 2.5 0 0 0-2.5 2.5v5a2.5 2.5 0 0 0 5 0v-5A2.5 2.5 0 0 0 17 4M12.5 11.5a4.5 4.5 0 0 0 9 0M17 16v4',
  afinador:'M8 3v8a4 4 0 0 0 8 0V3M12 15v6',
  teclado:'M3 5h18v14H3zM9 13v6M15 13v6M7.5 5v8h3V5M13.5 5v8h3V5',
  metronomo:'M8 3h8l3 18H5zM12 15l6-9M7 16h10'
};
const desenho=id=>svg('svg',{viewBox:'0 0 24 24','aria-hidden':'true'},svg('path',{d:DESENHOS[id]}));
// Círculo colorido pelo grupo do exercício.
const bola=(id,grupo)=>h('span',{className:'bola '+grupo},desenho(id));
const atalho=(id,grupo,nome,abrir,aviso)=>{const b=h('button',{type:'button',className:'atalho',onclick:abrir},bola(id,grupo),h('span',{},nome),aviso);b.dataset.id=id;return b};

function telaHoje(){
  marcarAba('hoje');
  const c=app.cantor,propria=blocosValidos(c.trilha),trilha=(propria.length?propria:TRILHA_INICIAL).filter(b=>liberado(b.ex));
  const semana=daSemana(app.treinos),feitosNaSemana=new Set(semana.map(t=>t.dia));
  const hoje=new Date(),segunda=(hoje.getDay()+6)%7;
  const bolinhas=h('div',{className:'semana'},['S','T','Q','Q','S','S','D'].map((l,i)=>{
    const dia=diaAntes(segunda-i);
    return h('div',{className:(feitosNaSemana.has(dia)?'feito':'')+(i===segunda?' hoje':'')},h('i',{},feitosNaSemana.has(dia)?'✓':''),h('span',{},l));
  }));
  const pendentes=trilha.filter(b=>{const s=situacao(b);return!s.hoje&&s.semana<(b.vezes||3)});
  const seguir=(lista,i)=>{
    const b=lista[i],prox=lista[i+1];
    abrirExercicio(exercicio(b.ex),b.nivel,{rodadas:rodadasDe(b),aoSair:telaHoje,
      seguinte:prox&&{nome:exercicio(prox.ex).nome,abrir:()=>seguir(lista,i+1)}});
  };
  mostrar(
    quemSimulo(),
    !trilha.length&&aviso('Nenhum exercício liberado para este treino ainda.'),
    trilha.length>0&&!vozEscolhida()&&h('div',{className:'cartao'},h('p',{},h('b',{},'Sua voz')),escolherVoz(telaHoje)),
    pendentes.length?botao('Começar · '+exercicio(pendentes[0].ex).nome,()=>{acordar();seguir(pendentes,0)},'principal comecar')
      :trilha.length>0&&h('p',{className:'parabens'},'✓ Em dia'),
    bolinhas,
    trilha.map(b=>{
      const ex=exercicio(b.ex),s=situacao(b),vezes=b.vezes||3,feitas=Math.min(s.semana,vezes);
      const barra=h('i');barra.style.width=100*feitas/vezes+'%';
      const cartao=h('button',{type:'button',className:'cartao bloco '+ex.cat+(s.hoje?' feito':''),onclick:()=>seguir([b],0)},
        bola(ex.id,ex.cat),
        h('span',{className:'meio'},h('b',{},ex.nome),h('span',{className:'trilho'},barra)),
        h('span',{className:'lado'},h('span',{className:'etiqueta'},'Nível '+b.nivel),h('span',{className:'contagem'},s.hoje?'✓':`${feitas}/${vezes}`)));
      cartao.setAttribute('aria-label',`${ex.nome}, nível ${b.nivel}, ${feitas} de ${vezes} nesta semana`);
      return cartao;
    }));
}

// ---------- Todos os treinos ----------
function telaTreinos(){
  marcarAba('treinos');
  const maestro=app.modo==='regente';
  const grupos=CATEGORIAS.map(([id,nome])=>[id,nome,EXERCICIOS.filter(e=>e.cat===id&&visivel(e.id))]).filter(g=>g[2].length);
  const faltam=EXERCICIOS.filter(e=>!liberado(e.id)).length;
  mostrar(
    quemSimulo(),
    maestro&&faltam>0&&h('p',{className:'legenda'},emValidacao(),`em validação: ${faltam} de ${EXERCICIOS.length}. O coro não vê.`),
    grupos.map(([id,nome,lista])=>[h('h2',{className:'grupo '+id},nome),
      h('div',{className:'grade'},lista.map(e=>atalho(e.id,id,e.nome,()=>telaExercicio(e),maestro&&!liberado(e.id)&&emValidacao())))]),
    !grupos.length&&aviso('Nenhum exercício liberado ainda.'));
}
// Só o maestro: liberar para o coro, ou voltar para a validação.
function liberacao(ex){
  if(app.modo!=='regente')return null;
  const sim=liberado(ex.id),erro=h('p',{className:'erro'});
  const chave=h('input',{type:'checkbox',checked:sim,onchange:async()=>{
    chave.disabled=true;erro.textContent='';
    const nova=chave.checked?[...app.liberados,ex.id]:app.liberados.filter(x=>x!==ex.id);
    try{await banco.liberar(nova);app.liberados=nova;guardarCopia();if(chave.isConnected)telaExercicio(ex)}
    catch(e){console.error(e);chave.checked=sim;chave.disabled=false;erro.textContent='Não salvou. Confira a internet.'}
  }});
  return[h('label',{className:'liberar'},chave,'Liberado para o coro',!sim&&emValidacao()),erro];
}
function telaExercicio(ex){
  marcarAba('treinos');
  const feitos=app.modo==='cantor'?app.treinos.filter(t=>t.ex===ex.id):[];
  let nivel=Math.min(guardado.ler('nivel.'+ex.id,1),ex.niveis.length);
  const lista=h('div',{className:'niveis'}),qual=h('p',{className:'qual'});
  const desenhar=()=>{
    lista.replaceChildren(...ex.niveis.map((nome,i)=>{
      const b=h('button',{type:'button',className:nivel===i+1?'marcado':'',onclick:()=>{nivel=i+1;desenhar()}},String(i+1));
      b.setAttribute('aria-pressed',nivel===i+1);b.setAttribute('aria-label',`Nível ${i+1}: ${nome}`);return b;
    }));
    const p=pctDe(feitos.filter(t=>t.nivel===nivel));
    qual.textContent=ex.niveis[nivel-1]+(p==null?'':` · ${p}%`);
  };
  desenhar();
  mostrar(
    botao('‹ Exercícios',telaTreinos,'link'),
    h('div',{className:'cabeca'},bola(ex.id,ex.cat),h('h2',{},ex.nome)),
    liberacao(ex),
    (ex.mic||ex.id.startsWith('lei'))&&[h('h3',{},'Voz'),escolherVoz()],
    h('h3',{},'Nível'),lista,qual,
    botao('Começar',()=>{acordar();abrirExercicio(ex,nivel,{aoSair:()=>telaExercicio(ex)})},'principal'));
  telaDeDentro();
}

// ---------- Progresso ----------
function telaProgresso(){
  marcarAba('progresso');
  mostrar(quemSimulo(),relatorio(app.treinos,{meta:app.cantor.meta||4,nome:app.cantor.nome}));
}

// ---------- Ajustes e ferramentas ----------
function telaAjustes(){
  marcarAba('ajustes');
  const timbre=h('div',{className:'linha-botoes'});
  const desenharTimbres=()=>timbre.replaceChildren(...Object.entries(TIMBRES).map(([id,t])=>botao(t.nome,()=>{
    guardado.gravar('timbre',id);desenharTimbres();acordar();parar();[60,64,67].forEach((m,i)=>nota(m,i*.35,.9,.25));
  },timbreAtual()===t?'marcado':'')));
  desenharTimbres();
  const temas=h('div',{});
  const desenharTemas=()=>temas.replaceChildren(...[['Tema do app','tema','app',['escuro','claro']],['Tema do repertório','tema.repertorio','repertorio',['claro','escuro']]].flatMap(([titulo,chave,parte,opcoes])=>[
    h('h3',{},titulo),h('div',{className:'linha-botoes'},opcoes.map(t=>botao(t==='escuro'?'Escuro':'Claro',()=>{guardado.gravar(chave,t);pintar();desenharTemas()},temaDe(parte)===t?'marcado':'')))]));
  desenharTemas();
  const fone=h('input',{type:'checkbox',checked:guardado.ler('fone',false),onchange:ev=>guardado.gravar('fone',ev.target.checked)});
  mostrar(
    quemSimulo(),
    h('div',{className:'grade'},atalho('afinador','ferramenta','Afinador',telaAfinador),atalho('teclado','ferramenta','Teclado',telaTeclado),atalho('metronomo','ferramenta','Metrônomo',telaMetronomo)),
    temas,
    h('h3',{},'Voz'),escolherVoz(),
    h('h3',{},'Timbre'),timbre,
    h('label',{},fone,'Uso fone de ouvido'),
    h('label',{},h('input',{type:'checkbox',checked:oitavaLivre(),onchange:ev=>guardado.gravar('oitavaLivre',ev.target.checked)}),'Aceitar outra oitava'),
    (app.modo==='regente'||app.simulando)&&sugestoesNosAjustes(),
    !app.simulando&&botao('Sair da conta',()=>app.sair(),'link'),
    h('p',{className:'mute'},'Versão {{VERSAO}}'));
}
function sugestoesNosAjustes(){
  const copiar=(rotulo,texto)=>{
    const b=botao(rotulo,async()=>{try{await navigator.clipboard.writeText(texto());b.textContent='Copiado. Cole na conversa.'}catch{area.value=texto();area.hidden=false;area.select()}},'largo');
    return b;
  };
  const area=h('textarea',{hidden:true,readOnly:true,rows:4});
  return[h('h3',{},'Sugestões'),comentariosChegam()?h('p',{className:'mute'},'Os comentários chegam sozinhos.'):copiar('Copiar minhas sugestões',()=>textoDasSugestoes()||'Nada anotado ainda.'),copiar('Copiar o código de envio',codigoDeEnvio),area];
}
// Telas de dentro não repetem o nome da aba no alto.
const telaDeDentro=()=>document.body.classList.add('sub');
function cabecalho(deOnde,voltar,titulo,extra){
  const b=botao('‹',voltar,'voltar');b.ariaLabel='Voltar para '+deOnde;
  return h('div',{className:'cabecalho'},b,h('h2',{},titulo),extra);
}
const voltarAjustes=titulo=>cabecalho('Ajustes',telaAjustes,titulo);
function telaAfinador(){
  const nome=h('p',{className:'placar'},'–'),cents=h('p',{className:'cents'},' '),graf=graficoDeAltura({segundos:6,meia:3});
  const sinal=h('small',{className:'sinal'}),erro=h('p',{className:'erro'}),corpo=h('div',{hidden:true},nome,cents,graf.el,sinal);
  let relogio=null;
  const ligar=botao('Ligar',async()=>{
    erro.textContent='';
    try{await abrirMic()}catch(e){console.error(e);erro.textContent=erroDoMic(e);return}
    if(!nome.isConnected)return fecharMic();
    ligar.hidden=true;corpo.hidden=false;
    const pontos=[];let mudo=0;
    // A voz é medida a cada 45 ms; o gráfico é redesenhado a cada quadro, para correr liso.
    const pintar=()=>{if(!nome.isConnected||!mic)return;graf.desenhar(pontos,performance.now()/1000,{});requestAnimationFrame(pintar)};
    requestAnimationFrame(pintar);
    clearInterval(relogio);
    relogio=setInterval(()=>{
      if(document.hidden)fecharMic();
      if(!nome.isConnected||!mic){ligar.hidden=false;return clearInterval(relogio)}
      const t=performance.now()/1000,{hz,nivel}=mic.ler(),m=hz?midiDeHz(hz):null;
      pontos.push({t,m});if(pontos.length>400)pontos.shift();
      // A nota escrita é a média do último meio segundo: o vibrato não faz o número pular.
      const v=alturaSuave(pontos,t,.8);
      mudo=m==null?mudo+1:0;
      if(v!=null&&mudo<12){
        const n=Math.round(v),c=Math.round((v-n)*100);
        nome.textContent=comOitava(n);cents.textContent=c===0?'0 cents':`${c>0?'+':'−'}${Math.abs(c)} cents`;
        cents.classList.toggle('afinado',Math.abs(c)<=10);
      }else{nome.textContent='–';cents.textContent=' ';cents.classList.remove('afinado')}
      // Linha de diagnóstico: ajuda a descobrir o que o aparelho está entregando.
      if(pontos.length%10===0)sinal.textContent=`sinal ${nivel>0?Math.round(20*Math.log10(nivel)):'−∞'} dB · ${Math.round(mic.taxa/1000)} kHz`;
    },45);
  },'principal');
  ligar.prepend(iconeMic());
  mostrar(voltarAjustes('Afinador'),corpo,ligar,erro);telaDeDentro();
}
function telaTeclado(){
  const tocado=h('p',{className:'placar'},'–');
  let de=48;
  const lugar=h('div');
  const desenhar=()=>lugar.replaceChildren(teclado({de,ate:de+17,aoTocar:m=>tocado.textContent=comOitava(m)}));
  desenhar();
  mostrar(voltarAjustes('Teclado'),tocado,lugar,
    h('div',{className:'linha-botoes'},botao('‹ Mais grave',()=>{de=Math.max(36,de-12);desenhar()}),botao('Mais agudo ›',()=>{de=Math.min(72,de+12);desenhar()})));
  telaDeDentro();
}
function telaMetronomo(){
  let bpm=guardado.ler('bpm',72),por=4,relogio=null,proximo=0,batida=0;
  const valor=h('p',{className:'placar'},String(bpm));
  const desliza=h('input',{type:'range',min:40,max:180,value:bpm,oninput:ev=>{bpm=Number(ev.target.value);valor.textContent=bpm;guardado.gravar('bpm',bpm)}});
  desliza.ariaLabel='Andamento';
  const agendar=()=>{
    if(!valor.isConnected){clearInterval(relogio);return}
    while(proximo<audio.currentTime+.25){estalo(Math.max(0,proximo-audio.currentTime-.06),batida%por===0,.45);batida++;proximo+=60/bpm}
  };
  const ligar=botao('Começar',()=>{
    if(relogio){clearInterval(relogio);relogio=null;parar();ligar.textContent='Começar';return}
    acordar();proximo=audio.currentTime+.15;batida=0;relogio=setInterval(agendar,60);ligar.textContent='Parar';
  },'principal');
  const tempos=h('div',{className:'linha-botoes quatro-iguais'});
  const desenhar=()=>tempos.replaceChildren(...[2,3,4,6].map(n=>botao(`${n} tempos`,()=>{por=n;batida=0;desenhar()},n===por?'marcado':'')));
  desenhar();
  mostrar(voltarAjustes('Metrônomo'),valor,desliza,tempos,ligar);telaDeDentro();
}
