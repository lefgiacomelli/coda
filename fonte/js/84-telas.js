// ---------- Telas ----------
// "app" é preenchido na entrada: {modo:'cantor'|'regente', cantor, treinos, registrar(reg), sair()}.
const app={modo:null,cantor:null,treinos:[],categoria:'ritmo',aba:null};
const $tela=document.getElementById('tela'),$abas=document.getElementById('abas'),$titulo=document.getElementById('titulo');

function mostrar(...filhos){
  parar();fecharMic();
  document.body.classList.remove('em-exercicio');
  $tela.replaceChildren(...filhos.flat(9).filter(f=>f!=null&&f!==false));scrollTo(0,0);
}
const ICONES={
  hoje:'M4 7h16v13H4zM4 11h16M8 4v4M16 4v4M9 15.5l2 2 4-4',
  treinos:'M4 5h16M4 12h16M4 19h16',
  progresso:'M5 20v-7M12 20V5M19 20v-11',
  ajustes:'M4 8h9M17 8h3M4 16h3M11 16h9M15 6v4M9 14v4',
  cantores:'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 5.5a3 3 0 0 1 0 5.8M17 14.5c2.4.6 4 2.6 4 5.5'
};
function abas(){
  const lista=app.modo==='regente'?[['cantores','Cantores',telaCantores],['treinos','Treinos',telaTreinos],['ajustes','Ajustes',telaAjustes]]
    :[['hoje','Hoje',telaHoje],['treinos','Treinos',telaTreinos],['progresso','Progresso',telaProgresso],['ajustes','Ajustes',telaAjustes]];
  $abas.replaceChildren(...lista.map(([id,nome,abrir])=>{
    const i=svg('svg',{viewBox:'0 0 24 24','aria-hidden':'true'},svg('path',{d:ICONES[id]}));
    const b=h('button',{type:'button',onclick:()=>abrir()},i,h('span',{},nome));b.dataset.aba=id;return b;
  }));
  $abas.hidden=false;
}
function marcarAba(id){app.aba=id;for(const b of $abas.children)b.classList.toggle('ativa',b.dataset.aba===id)}

const vozEscolhida=()=>guardado.ler('voz',app.cantor?.voz||null);
const ambiente=()=>({voz:VOZES[vozEscolhida()]||VOZES.soprano});
function escolherVoz(depois){
  const atual=vozEscolhida();
  return h('div',{className:'linha-botoes'},Object.entries(VOZES).map(([id,v])=>
    botao(v.nome,()=>{guardado.gravar('voz',id);depois()},id===atual?'marcado':'')));
}

// Abre um exercício. No modo regente nada é registrado.
function abrirExercicio(ex,nivel,extra){
  marcarAba(app.aba);
  if(app.modo==='cantor')guardado.gravar('nivel.'+ex.id,nivel);
  rodar($tela,{ex,nivel,env:ambiente(),registrar:app.modo==='cantor'?app.registrar:null,dono:{cantorId:app.cantor?.id},...extra});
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
const icone_mic=ex=>ex.mic?' 🎤':'';

function telaHoje(){
  marcarAba('hoje');
  const c=app.cantor,propria=blocosValidos(c.trilha),trilha=propria.length?propria:TRILHA_INICIAL;
  const meta=c.meta||4,semana=daSemana(app.treinos),feitosNaSemana=new Set(semana.map(t=>t.dia));
  const hoje=new Date(),segunda=(hoje.getDay()+6)%7;
  const bolinhas=h('div',{className:'semana'},['S','T','Q','Q','S','S','D'].map((l,i)=>{
    const dia=diaAntes(segunda-i);
    return h('div',{className:(feitosNaSemana.has(dia)?'feito':'')+(i===segunda?' hoje':'')},h('i',{},feitosNaSemana.has(dia)?'✓':''),h('span',{},l));
  }));
  const pendentes=trilha.filter(b=>{const s=situacao(b);return!s.hoje&&s.semana<(b.vezes||3)});
  const seguir=(lista,i)=>{
    const b=lista[i],prox=lista[i+1];
    abrirExercicio(exercicio(b.ex),b.nivel,{rodadas:rodadasDe(b),posicao:lista.length>1?`bloco ${i+1} de ${lista.length}`:'',aoSair:telaHoje,
      seguinte:prox&&{nome:exercicio(prox.ex).nome,abrir:()=>seguir(lista,i+1)}});
  };
  mostrar(
    h('p',{className:'ola'},'Olá, '+c.nome+'.'),
    !vozEscolhida()&&h('div',{className:'cartao'},h('p',{},h('b',{},'Qual é a sua voz?'),' Isso ajusta a clave e a altura dos exercícios cantados.'),escolherVoz(telaHoje)),
    bolinhas,
    h('p',{className:'mute'},`Meta: ${meta} dias na semana. ${minutos(somaSeg(semana))} min treinados nesta semana.`),
    h('h2',{},propria.length?'Sua trilha':'Trilha inicial'),
    !propria.length&&aviso('O regente ainda não montou a sua trilha. Comece por esta.'),
    pendentes.length?botao(`Começar o treino de hoje · ${pendentes.length} ${pendentes.length===1?'bloco':'blocos'}`,()=>seguir(pendentes,0),'principal')
      :h('p',{className:'parabens'},'✓ Treino de hoje em dia.'),
    trilha.map(b=>{
      const ex=exercicio(b.ex),s=situacao(b),vezes=b.vezes||3;
      return h('button',{type:'button',className:'cartao bloco'+(s.hoje?' feito':''),onclick:()=>seguir([b],0)},
        h('span',{className:'estado'},s.hoje||s.semana>=vezes?'✓':''),
        h('span',{},h('b',{},ex.nome+icone_mic(ex)),h('small',{},`${ex.niveis[b.nivel-1]} · ${rodadasDe(b)} ${rodadasDe(b)===1?'rodada':'rodadas'}`)),
        h('span',{className:'contagem'},`${Math.min(s.semana,vezes)}/${vezes}`));
    }),
    aviso('O número à direita é quantas vezes você já fez o bloco nesta semana.'));
}

// ---------- Todos os treinos ----------
function telaTreinos(categoria=app.categoria){
  marcarAba('treinos');app.categoria=categoria;
  mostrar(
    h('div',{className:'categorias'},CATEGORIAS.map(([id,nome])=>botao(nome,()=>telaTreinos(id),id===categoria?'marcado':''))),
    EXERCICIOS.filter(e=>e.cat===categoria).map(e=>h('button',{type:'button',className:'cartao exercicio-item',onclick:()=>telaExercicio(e)},
      h('b',{},e.nome+icone_mic(e)),h('small',{},e.resumo))),
    app.modo==='regente'&&aviso('Modo de teste: o que você fizer aqui não entra em nenhum histórico.'));
}
function telaExercicio(ex){
  marcarAba('treinos');
  const feitos=app.modo==='cantor'?app.treinos.filter(t=>t.ex===ex.id):[];
  let nivel=Math.min(guardado.ler('nivel.'+ex.id,1),ex.niveis.length);
  const lista=h('div',{className:'niveis'});
  const desenhar=()=>lista.replaceChildren(...ex.niveis.map((nome,i)=>{
    const p=pctDe(feitos.filter(t=>t.nivel===i+1));
    const b=h('button',{type:'button',className:nivel===i+1?'marcado':'',onclick:()=>{nivel=i+1;desenhar()}},
      h('span',{className:'n'},String(i+1)),h('span',{},nome),h('span',{className:'mute'},p==null?'':p+'%'));
    b.setAttribute('aria-pressed',nivel===i+1);return b;
  }));
  desenhar();
  mostrar(
    botao('‹ Treinos',()=>telaTreinos(),'link'),
    h('h2',{},ex.nome+icone_mic(ex)),aviso(ex.resumo),
    ex.mic&&aviso('Usa o microfone. O som é analisado no aparelho e não é gravado. Procure um lugar silencioso.'),
    (ex.mic||ex.id.startsWith('lei'))&&[h('h3',{},'Sua voz'),escolherVoz(()=>telaExercicio(ex))],
    h('h3',{},'Nível'),lista,
    botao('Começar',()=>{acordar();abrirExercicio(ex,nivel,{aoSair:()=>telaExercicio(ex)})},'principal'));
}

// ---------- Progresso ----------
function telaProgresso(){
  marcarAba('progresso');
  mostrar(relatorio(app.treinos,{meta:app.cantor.meta||4,nome:app.cantor.nome}));
}

// ---------- Ajustes e ferramentas ----------
function telaAjustes(){
  marcarAba('ajustes');
  const timbre=h('div',{className:'linha-botoes'});
  const desenharTimbres=()=>timbre.replaceChildren(...Object.entries(TIMBRES).map(([id,t])=>botao(t.nome,()=>{
    guardado.gravar('timbre',id);desenharTimbres();acordar();parar();[60,64,67].forEach((m,i)=>nota(m,i*.35,.9,.25));
  },timbreAtual()===t?'marcado':'')));
  desenharTimbres();
  const fone=h('input',{type:'checkbox',checked:guardado.ler('fone',false),onchange:ev=>guardado.gravar('fone',ev.target.checked)});
  mostrar(
    h('h2',{},'Sua voz'),escolherVoz(telaAjustes),
    h('h2',{},'Timbre das notas'),timbre,
    h('h2',{},'Fone de ouvido'),h('label',{},fone,'Uso fone: o bordão continua enquanto canto'),
    h('h2',{},'Ferramentas'),
    botao('Afinador',telaAfinador,'largo'),botao('Teclado',telaTeclado,'largo'),botao('Metrônomo',telaMetronomo,'largo'),
    h('h2',{},'Conta'),botao('Sair',()=>app.sair(),'link'),
    h('p',{className:'mute'},'Versão {{VERSAO}}'));
}
const voltarAjustes=()=>botao('‹ Ajustes',telaAjustes,'link');
function telaAfinador(){
  const nome=h('p',{className:'placar'},'–'),cents=h('p',{className:'dica'},''),med=medidor(20),erro=h('p',{className:'erro'});
  let relogio=null;
  const ligar=botao('🎤  Ligar o afinador',async()=>{
    try{await abrirMic()}catch(e){console.error(e);erro.textContent=erroDoMic(e);return}
    if(!nome.isConnected)return fecharMic();
    ligar.hidden=true;
    const recentes=[];
    relogio=setInterval(()=>{
      if(document.hidden)fecharMic();
      if(!nome.isConnected||!mic){ligar.hidden=false;return clearInterval(relogio)}
      const hz=mic.ler();
      if(!hz){recentes.length=0;med.mostrar(null);return}
      recentes.push(69+12*Math.log2(hz/440));if(recentes.length>5)recentes.shift();
      const v=[...recentes].sort((a,b)=>a-b)[recentes.length>>1],m=Math.round(v),c=Math.round((v-m)*100);
      nome.textContent=comOitava(m);med.mostrar(c);cents.textContent=c===0?'Em cheio':`${c>0?'+':'−'}${Math.abs(c)} cents`;
    },60);
  },'principal');
  mostrar(voltarAjustes(),h('h2',{},'Afinador'),nome,med.el,cents,ligar,erro,aviso('Temperamento igual, Lá = 440 Hz.'));
}
function telaTeclado(){
  const tocado=h('p',{className:'placar'},'–');
  let de=48;
  const lugar=h('div');
  const desenhar=()=>lugar.replaceChildren(teclado({de,ate:de+17,aoTocar:m=>tocado.textContent=comOitava(m)}));
  desenhar();
  mostrar(voltarAjustes(),h('h2',{},'Teclado'),tocado,lugar,
    h('div',{className:'linha-botoes'},botao('‹ Mais grave',()=>{de=Math.max(36,de-12);desenhar()}),botao('Mais agudo ›',()=>{de=Math.min(72,de+12);desenhar()})));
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
  const tempos=h('div',{className:'linha-botoes'});
  const desenhar=()=>tempos.replaceChildren(...[2,3,4,6].map(n=>botao(`${n} tempos`,()=>{por=n;batida=0;desenhar()},n===por?'marcado':'')));
  desenhar();
  mostrar(voltarAjustes(),h('h2',{},'Metrônomo'),valor,desliza,tempos,ligar);
}
