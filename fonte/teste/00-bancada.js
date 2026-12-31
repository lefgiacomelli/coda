// ---------- Bancada de teste ----------
// O mesmo exercício com 2 ou 3 interfaces, sempre num exemplo de nível médio. Nada é registrado.
const $tela=document.getElementById('tela'),$titulo=document.getElementById('titulo');
const BANCADA=[]; // {id,cat,nome,junta,icone,variantes:[{nome,dica,montar(c)}]}
const LETRA='ABC';
const vozAtual=()=>VOZES[guardado.ler('voz','soprano')]||VOZES.soprano;

const ICONE={
  cantar:'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3',
  solfejo:'M2 7h8M2 12h8M2 17h8M17 4a2.5 2.5 0 0 0-2.5 2.5v5a2.5 2.5 0 0 0 5 0v-5A2.5 2.5 0 0 0 17 4M12.5 11.5a4.5 4.5 0 0 0 9 0M17 16v4',
  grau:'M2 20h5v-5h5v-5h5V5h5',
  acorde:'M13 18.5a4 2.5 0 1 1-8 0 4 2.5 0 0 1 8 0M13 13a4 2.5 0 1 1-8 0 4 2.5 0 0 1 8 0M13 7.5a4 2.5 0 1 1-8 0 4 2.5 0 0 1 8 0M13 18.5V2',
  cadencia:'M3 12h11M10 8l4 4-4 4M18 4v16M21.5 4v16',
  vozes:'M3 5h18M3 11h6l4-3h8M3 15h18M3 20h18',
  ditado:'M3 5h18v14H3zM9 13v6M15 13v6M7.5 5v8h3V5M13.5 5v8h3V5',
  erro:'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14M16 16l5 5M11 7.5v4M11 14.5v.2',
  bater:'M9 18a3 2.4 0 1 1-6 0 3 2.4 0 0 1 6 0M9 18V5l11-2v13M20 16a3 2.4 0 1 1-6 0 3 2.4 0 0 1 6 0',
  ritmo:'M3 7h7M13 7h3M19 7h2M3 12h3M9 12h8M20 12h1M3 17h11M17 17h4',
  pulso:'M8 3h8l3 18H5zM12 15l6-9M7 16h10',
  nota:'M3 6h18M3 10h18M3 14h3M17 14h4M3 18h18M14 14a3 2.3 0 1 1-6 0 3 2.3 0 0 1 6 0M14 14V3',
  armadura:'M9 3v18M15 2v18M5 10l14-3M5 17l14-3'
};
const bola=e=>h('span',{className:'bola '+e.cat},svg('svg',{viewBox:'0 0 24 24','aria-hidden':'true'},svg('path',{d:ICONE[e.icone]})));

// ---------- Vida de um exemplo ----------
// Tudo o que um exemplo liga (relógios, animação, microfone, som) é desligado quando ele sai da tela.
let limpeza=[],emTela=null;
function desmontar(){document.querySelector('.folha-fundo')?.remove();limpeza.splice(0).forEach(f=>{try{f()}catch(e){console.error(e)}});parar();fecharMic()}
function novaVida(el,outro){
  let viva=true;limpeza.push(()=>viva=false);
  const c={el,
    vivo:()=>viva&&el.isConnected,
    aoSair:f=>limpeza.push(f),
    depois(seg,f){const t=setTimeout(()=>c.vivo()&&f(),seg*1000);limpeza.push(()=>clearTimeout(t));return t},
    cada(ms,f){const t=setInterval(()=>c.vivo()?f():clearInterval(t),ms);limpeza.push(()=>clearInterval(t));return t},
    quadro(f){let id;const passo=()=>{if(c.vivo()&&f()!==false)id=requestAnimationFrame(passo)};id=requestAnimationFrame(passo);limpeza.push(()=>cancelAnimationFrame(id))},
    por(...filhos){el.append(...filhos.flat(9).filter(f=>f!=null&&f!==false))},
    feito:false,
    // Fim do exemplo: certo true/false (ou null para neutro), uma frase e um "outro".
    fim(certo,texto,...mais){
      if(c.feito||!c.vivo())return;c.feito=true;
      const caixa=h('div',{className:'fim '+(certo==null?'':certo?'bom':'ruim')},
        certo!=null&&h('span',{className:'selo'},certo?'✓':'✗'),h('p',{},texto||''),mais,botao('Outro exemplo',outro,'principal'));
      el.append(caixa);caixa.scrollIntoView({block:'nearest',behavior:'smooth'});
    }
  };
  return c;
}
const tocar=f=>{renovarSom();acordar();parar();return f()};
const botaoTocar=(f,rotulo='Ouvir',classe='ouvir')=>botao('▶  '+rotulo,()=>tocar(f),classe);

// Lista de escolhas; devolve o contêiner. aoEscolher(i, certo) uma vez.
function escolhas(c,opcoes,certa,aoEscolher,colunas=2){
  let feito=false;
  const bs=opcoes.map((o,i)=>{
    const b=h('button',{type:'button',className:'opcao'},o);
    b.onclick=()=>{
      if(feito)return;feito=true;
      b.classList.add(i===certa?'certa':'errada');bs[certa].classList.add('certa');
      aoEscolher(i,i===certa);
    };
    return b;
  });
  const el=h('div',{className:'opcoes'},bs);el.style.gridTemplateColumns=`repeat(${colunas},minmax(0,1fr))`;
  return el;
}

// ---------- Telas ----------
const notas=()=>guardado.ler('bancada',{});
function marcar(chave,valor){const m=notas();if(valor)m[chave]=valor;else delete m[chave];guardado.gravar('bancada',m);agendarEnvio()}

// ---------- Envio dos comentários ----------
// Vão para um documento do Firestore cujo nome é um código aleatório deste aparelho (ver firestore.rules).
// Sem o código não dá para ler; o repositório não tem código nenhum. O que não for enviado continua no aparelho.
const BANCO='https://firestore.googleapis.com/v1/projects/percepcao-sacrum-cor/databases/(default)/documents/bancada/';
const CHAVE_WEB='AIzaSyBgL4ob3ALE-YYuVTFfGRwmju5COvcIwZI';
function codigoDeEnvio(){
  let c=guardado.ler('envio',null);
  if(!c){c=Array.from(crypto.getRandomValues(new Uint8Array(24)),n=>'abcdefghjkmnpqrstuvwxyz23456789'[n%31]).join('');guardado.gravar('envio',c)}
  return c;
}
let esperaEnvio;
const agendarEnvio=()=>{clearTimeout(esperaEnvio);esperaEnvio=setTimeout(enviar,2000)};
async function enviar(){
  clearTimeout(esperaEnvio);
  const texto=resumo().slice(0,19000);
  if(texto===guardado.ler('enviado',null))return true;
  if(texto===NADA&&!guardado.ler('enviado',null))return false;
  try{
    const r=await fetch(BANCO+codigoDeEnvio()+'?key='+CHAVE_WEB,{method:'PATCH',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({fields:{texto:{stringValue:texto},quando:{timestampValue:new Date().toISOString()}}})});
    if(r.ok)guardado.gravar('enviado',texto);
    return r.ok;
  }catch{return false}
}
// Botão do canto: abre uma caixa para escrever sobre o que está na tela.
function botaoFeedback(chave,titulo){
  const b=botao('💬',()=>{
    const campo=h('textarea',{rows:5,placeholder:'O que melhorar?',value:notas()[chave]||''}),estado=h('p',{className:'mute centro'});
    const fechar=()=>fundo.remove();
    const mandar=botao('Enviar',async()=>{
      marcar(chave,campo.value.trim());mandar.disabled=true;estado.textContent='Enviando…';
      const ok=await enviar();mandar.disabled=false;
      estado.textContent=ok?'Enviado ✓':'Salvo no aparelho. O envio automático ainda não está ligado.';
      if(ok)setTimeout(fechar,900);
    },'principal');
    campo.oninput=()=>marcar(chave,campo.value.trim());
    const fundo=h('div',{className:'folha-fundo',onclick:ev=>{if(ev.target===fundo)fechar()}},
      h('div',{className:'folha'},h('h3',{},titulo),campo,mandar,estado,botao('Fechar',fechar,'link')));
    // Fica fora do palco deitado: o teclado do iPhone abre em pé quando o aparelho está em pé.
    document.body.append(fundo);campo.focus();
  },'canto-fb');
  b.ariaLabel='Enviar sugestão';return b;
}
// Exercícios com teclado: ocupam a tela inteira, deitada (o iPhone não deixa a página girar o aparelho, então ela se desenha girada).
function deitar(c,chave){
  const area=c.el;
  const entrar=botao('⤢  Tela deitada',()=>{area.classList.add('deitado');entrar.hidden=true},'largo centro-t entrar-deitado');
  const sair=botao('✕',()=>{area.classList.remove('deitado');entrar.hidden=false},'sair-deitado');sair.ariaLabel='Voltar à tela em pé';
  area.classList.add('deitado');entrar.hidden=true;
  area.append(sair,botaoFeedback(chave,'Sugestão'),entrar);
}

function telaInicial(){
  desmontar();document.body.classList.remove('sub');$titulo.textContent='Teste';
  const m=notas();
  const grupos=[['melodia','Cantar'],['harmonia','Ouvir'],['ritmo','Ritmo'],['leitura','Ler']];
  const copiar=botao('Copiar minhas respostas',async()=>{
    const t=resumo();
    try{await navigator.clipboard.writeText(t);copiar.textContent='Copiado. Cole na conversa.'}
    catch{area.value=t;area.hidden=false;area.select()}
  },'largo centro');
  const area=h('textarea',{hidden:true,rows:8,readOnly:true});
  $tela.replaceChildren(h('p',{className:'mute'},'Toque num exercício, experimente A, B e C e marque o que achou.'),botao('⚙︎  Configurações',telaConfig,'largo centro-t'),
    ...grupos.flatMap(([cat,nome])=>[h('h2',{className:'grupo '+cat},nome),
      ...BANCADA.filter(e=>e.cat===cat).map(e=>{
        const selos=e.variantes.map((x,i)=>{const v=m[e.id+'.'+i];return !x.fora&&h('i',{className:v==='sim'?'sim':v==='nao'?'nao':''},LETRA[i])});
        return h('button',{type:'button',className:'linha-ex',onclick:()=>telaExercicio(e,0)},bola(e),
          h('span',{className:'meio'},h('b',{},e.nome),h('small',{},e.junta)),h('span',{className:'selos'},selos));
      })]),
    copiar,area,botaoFeedback('geral.obs','Sugestão geral'),h('p',{className:'mute'},'Versão {{VERSAO}} · nada aqui fica registrado. O app anterior está guardado.'));
  scrollTo(0,0);
}
function telaConfig(){
  desmontar();document.body.classList.add('sub');
  const grupo=(lista,atual,escolher,classe)=>h('div',{className:'linha-botoes '+classe},Object.entries(lista).map(([id,x])=>botao(x.nome,()=>escolher(id),x===atual?'marcado':'')));
  $tela.replaceChildren(botao('‹ Todos',telaInicial,'link'),h('h2',{},'Configurações'),
    h('h3',{},'Voz'),grupo(VOZES,vozAtual(),id=>{guardado.gravar('voz',id);telaConfig()},'vozes'),
    h('h3',{},'Canto'),h('label',{},h('input',{type:'checkbox',checked:oitavaLivre(),onchange:ev=>guardado.gravar('oitavaLivre',ev.target.checked)}),'Aceitar outra oitava'),
    h('h3',{},'Timbre'),grupo(TIMBRES,timbreAtual(),id=>{guardado.gravar('timbre',id);telaConfig();tocar(()=>[60,64,67].forEach((m,i)=>nota(m,i*.35,.9,.25)))},''),
    h('h3',{},'Envio dos comentários'),envio(),
    h('h3',{},'Em construção'),botao('Prévia do app completo ›',()=>location.href='previa/','largo centro-t'));
  scrollTo(0,0);
}
function envio(){
  const estado=h('p',{className:'mute'},'Conferindo…'),codigo=h('input',{readOnly:true,value:codigoDeEnvio()});
  enviar().then(ok=>estado.textContent=ok?'Ligado: os comentários chegam sozinhos.':resumo()===NADA?'Marque ou comente algo para testar o envio.':'Ainda não está ligado. Tudo continua salvo no aparelho.');
  const copiar=botao('Copiar o código de envio',async()=>{try{await navigator.clipboard.writeText(codigo.value);copiar.textContent='Copiado. Cole na conversa.'}catch{codigo.select()}},'largo centro-t');
  return h('div',{},estado,codigo,copiar);
}
const NADA='Nada marcado ainda.';
function resumo(){
  const m=notas(),linhas=[];
  for(const e of BANCADA){
    const partes=e.variantes.map((v,i)=>{const x=m[e.id+'.'+i];return x&&`${LETRA[i]} (${v.nome}) ${x==='sim'?'gostei':'não gostei'}`}).filter(Boolean);
    e.variantes.forEach((v,i)=>{const x=m[e.id+'.'+i+'.obs'];if(x)partes.push(`${LETRA[i]} (${v.nome}) comentário: ${x}`)});
    if(m[e.id+'.obs'])partes.push(`comentário sem opção: ${m[e.id+'.obs']}`);
    if(partes.length)linhas.push(`${e.nome}: ${partes.join('; ')}`);
  }
  if(m['geral.obs'])linhas.push('Geral: '+m['geral.obs']);
  return linhas.length?linhas.join('\n'):NADA;
}

function telaExercicio(e,i){
  desmontar();document.body.classList.add('sub');
  const v=e.variantes[i],area=h('div',{className:'palco '+e.cat+(e.id==='acorde'||e.id==='cadencia'?' limpa':'')});
  const seg=h('div',{className:'segmentos'},...e.variantes.map((x,k)=>{
    if(x.fora)return null; // o índice se mantém, e com ele as marcas
    const b=botao(LETRA[k],()=>telaExercicio(e,k),k===i?'ativo':'');b.append(h('small',{},x.nome));return b;
  }));
  const opiniao=h('div',{className:'opiniao'});
  const desenharOpiniao=()=>{
    const atual=notas()[e.id+'.'+i];
    opiniao.replaceChildren(...[['sim','👍 Gostei'],['nao','👎 Não gostei']].map(([val,t])=>
      botao(t,()=>{marcar(e.id+'.'+i,atual===val?null:val);desenharOpiniao()},atual===val?'marcado':'')));
  };
  desenharOpiniao();
  const antigo=notas()[e.id+'.obs'];
  $tela.replaceChildren(botao('‹ Todos',telaInicial,'link'),h('div',{className:'cabeca'},bola(e),h('h2',{},e.nome)),seg,
    v.dica&&h('p',{className:'mute centro'},v.dica)||'',area,botaoFeedback(e.id+'.'+i+'.obs',`${e.nome} · opção ${LETRA[i]}`),h('div',{className:'avaliar'},h('h3',{},`Opção ${LETRA[i]}`),opiniao,antigo?h('p',{className:'mute'},'Seu comentário anterior (vale para o exercício): '+antigo):''));
  scrollTo(0,0);
  area.dataset.fb=e.id+'.'+i+'.obs';
  montarExemplo(v,area);
}
function montarExemplo(v,area){
  desmontar();emTela=[v,area];area.replaceChildren();area.classList.remove('deitado');
  const c=novaVida(area,()=>montarExemplo(v,area));
  try{v.montar(c)}catch(err){console.error(err);area.append(h('p',{className:'erro'},'Falhou ao abrir.'),botao('Tentar de novo',()=>montarExemplo(v,area)))}
}
document.querySelector('.folha-fundo')?.remove();
agendarEnvio();
// Ao sair do app tudo desliga; ao voltar, o exemplo em andamento recomeça (o respondido fica).
let interrompido=false;
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){interrompido=!!emTela?.[1].isConnected&&!emTela[1].querySelector('.fim');if(interrompido)desmontar();else{parar();fecharMic()}}
  else if(interrompido){interrompido=false;montarExemplo(...emTela)}
});
