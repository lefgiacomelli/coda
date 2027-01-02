// ---------- Regente ----------
// "banco" vem da entrada: listar(), ler(id), criar(nome), salvar(id,dados), convidar(c), desconectar(c), remover(c), liberar(ids).
let banco=null,listaDeCantores=null; // guardada para não reler o banco a cada volta
const falhouAqui=(e,voltar)=>{console.error(e);mostrar(h('p',{className:'erro'},'Não deu certo. Confira a internet e tente de novo.'),botao('Tentar de novo',voltar,'principal'))};

async function telaCantores(){
  marcarAba('cantores');
  if(!listaDeCantores){
    mostrar(aviso('Carregando…'));
    try{listaDeCantores=await banco.listar()}catch(e){return falhouAqui(e,telaCantores)}
    if(app.aba!=='cantores')return;
  }
  const cantores=listaDeCantores;
  guardarCopia();
  cantores.sort((a,b)=>a.nome.localeCompare(b.nome,'pt-BR'));
  const nome=h('input',{placeholder:'Nome do cantor',maxLength:60,required:true});
  const vozNova=h('select',{required:true},h('option',{value:''},'Voz…'),Object.entries(VOZES).map(([id,v])=>h('option',{value:id},v.nome)));vozNova.ariaLabel='Voz';
  const ok=h('button',{type:'submit',className:'principal'},'Criar código');
  const form=h('form',{hidden:true,onsubmit:async ev=>{
      ev.preventDefault();const n=nome.value.trim();if(!n)return;ok.disabled=true;
      try{const c=await banco.criar(n,vozNova.value);cantores.push(c);telaCantor(c,'conta')}catch(e){falhouAqui(e,telaCantores)}
    }},nome,vozNova,ok);
  const abrirForm=botao('+ Novo cantor',()=>{form.hidden=false;abrirForm.hidden=true;nome.focus();form.scrollIntoView({block:'nearest'})},'largo novo');
  mostrar(h('h2',{},'Cantores'),
    cantores.length?cantores.map(c=>h('button',{type:'button',className:'cartao exercicio-item',onclick:()=>telaCantor(c)},
      h('b',{},c.nome),h('small',{},(VOZES[c.voz]?.nome||'Sem voz definida')+' · '+(c.treinos.length?resumoCurto(c.treinos,c.meta||4):'Sem treino nos últimos 90 dias')))):aviso('Nenhum cantor ainda.'),
    abrirForm,form,
    botao('Atualizar os relatórios',()=>{listaDeCantores=null;telaCantores()},'link'));
}

function telaCantor(c,aba='relatorio'){
  marcarAba('cantores');
  const sub=h('div',{className:'segmentos'},[['relatorio','Relatório'],['trilha','Trilha'],['conta','Código']].map(([id,n])=>{
    const b=botao(n,()=>telaCantor(c,id),id===aba?'marcado':'');b.setAttribute('aria-pressed',id===aba);return b}));
  const conteudo=aba==='trilha'?editorDeTrilha(c):aba==='conta'?contaDoCantor(c):relatorio(c.treinos,{meta:c.meta||4,nome:c.nome});
  const erro=h('p',{className:'erro'});
  mostrar(cabecalho('Coro',telaCantores,c.nome,vozNaConta(c,erro)),erro,sub,conteudo,
    botao('Ver o app como '+c.nome,()=>verComoCantor(c),'link'));telaDeDentro();
}

// A voz fica no alto da página do cantor e é salva no toque.
function vozNaConta(c,estado){
  const s=h('select',{className:'voz-alto'},h('option',{value:'',disabled:true},'Voz…'),Object.entries(VOZES).map(([id,v])=>h('option',{value:id},v.nome)));
  const pintarVoz=()=>{s.value=VOZES[c.voz]?c.voz:'';s.classList.toggle('falta',!VOZES[c.voz])};
  s.onchange=async()=>{
    const antes=c.voz;c.voz=s.value;estado.textContent='';pintarVoz();
    try{await banco.salvar(c.id,{voz:c.voz});guardarCopia()}
    catch(e){console.error(e);c.voz=antes;pintarVoz();estado.textContent='Não salvou a voz. Confira a internet.'}
  };
  s.ariaLabel='Voz';pintarVoz();return s;
}

const retratoDaTrilha=(trilha,meta)=>JSON.stringify([trilha.map(b=>[b.ex,b.nivel,rodadasDe(b),b.vezes||3]),meta]);
function editorDeTrilha(c){
  // Edita uma cópia; só grava no "Salvar".
  const rascunho=c.rascunho||(c.rascunho={trilha:blocosValidos(c.trilha).map(b=>({...b})),meta:c.meta||4});
  const lista=h('div'),erro=h('p',{className:'erro'});
  let aberto=null;
  const salvar=botao('',async()=>{
    salvar.disabled=true;salvar.textContent='Salvando…';erro.textContent='';
    const dados={trilha:rascunho.trilha.map(b=>({ex:b.ex,nivel:b.nivel,rodadas:rodadasDe(b),vezes:b.vezes||3})),meta:rascunho.meta};
    try{await banco.salvar(c.id,dados);Object.assign(c,dados);guardarCopia()}
    catch(e){console.error(e);erro.textContent='Não salvou. Confira a internet e tente de novo.'}
    mudou(false);
  },'principal');
  const mudou=(limpar=true)=>{
    if(limpar)erro.textContent='';
    const igual=retratoDaTrilha(rascunho.trilha,rascunho.meta)===retratoDaTrilha(blocosValidos(c.trilha),c.meta||4);
    salvar.disabled=igual;salvar.textContent=igual?'Trilha salva':'Salvar trilha';
    // O que não foi salvo sobrevive à troca de aba; salvo, a próxima visita parte do que está no banco.
    if(igual)delete c.rascunho;else c.rascunho=rascunho;
  };
  const escolha=(opcoes,valor,aoMudar,rotulo)=>{
    const s=h('select',{onchange:ev=>{aoMudar(ev.target.value);mudou()}},opcoes.map(([v,t])=>h('option',{value:v},t)));
    s.value=String(valor);s.ariaLabel=rotulo;return s;
  };
  const numeros=(lista2,sufixo)=>lista2.map(n=>[n,`${n}${sufixo}`]);
  const resumoDe=b=>`Nível ${b.nivel} · ${rodadasDe(b)===1?'1 rodada':rodadasDe(b)+' rodadas'} · ${b.vezes||3}× por semana`;
  function linha(b,i){
    const ex=exercicio(b.ex),sim=b===aberto,resumo=h('small',{},resumoDe(b));
    const cabeca=h('button',{type:'button',className:'bloco-cabeca',onclick:()=>{aberto=sim?null:b;desenhar()}},
      h('span',{},h('b',{},`${i+1}. ${ex.nome}`,!liberado(ex.id)&&emValidacao()),resumo),h('i',{className:'seta'}));
    cabeca.setAttribute('aria-expanded',sim);
    const caixa=h('div',{className:'cartao edicao'+(sim?' aberto':'')},cabeca);
    if(sim){
      const mover=d=>{const t=rascunho.trilha;[t[i],t[i+d]]=[t[i+d],t[i]];mudou();desenhar(true)};
      const sobe=botao('↑',()=>mover(-1)),desce=botao('↓',()=>mover(1)),tira=botao('Remover',()=>{rascunho.trilha.splice(i,1);mudou();desenhar(true)},'link');
      sobe.disabled=i===0;desce.disabled=i===rascunho.trilha.length-1;sobe.ariaLabel='Subir';desce.ariaLabel='Descer';
      const rodadas=[...new Set([1,2,3,4,5,6,8,10,15,20,30,rodadasDe(b)])].sort((a,z)=>a-z);
      const mudar=(campo,v)=>{b[campo]=Number(v);resumo.textContent=resumoDe(b)};
      caixa.append(
        escolha(ex.niveis.map((n,k)=>[k+1,`Nível ${k+1}: ${n}`]),b.nivel,v=>mudar('nivel',v),'Nível'),
        h('div',{className:'dupla'},
          escolha(rodadas.map(n=>[n,n===1?'1 rodada':`${n} rodadas`]),rodadasDe(b),v=>mudar('rodadas',v),'Rodadas'),
          escolha(numeros([1,2,3,4,5,6,7],'× por semana'),b.vezes||3,v=>mudar('vezes',v),'Vezes por semana')),
        h('div',{className:'linha-botoes'},sobe,desce,tira));
    }
    return caixa;
  }
  // Quem troca de lugar desliza até o novo, para dar para acompanhar.
  const caixas=new Map();
  function desenhar(deslizar){
    const antes=new Map(deslizar?[...caixas].map(([b,e])=>[b,e.getBoundingClientRect().top]):[]);
    caixas.clear();
    lista.replaceChildren(...rascunho.trilha.map((b,i)=>{const e=linha(b,i);caixas.set(b,e);return e}));
    if(!rascunho.trilha.length)lista.append(aviso('Trilha vazia: o cantor vê a trilha inicial.'));
    if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;
    for(const[b,e]of caixas){
      const dy=antes.has(b)?antes.get(b)-e.getBoundingClientRect().top:0;
      if(dy)e.animate([{transform:`translateY(${dy}px)`},{transform:'none'}],{duration:220,easing:'cubic-bezier(.23,1,.32,1)'});
    }
  }
  desenhar();
  const novo=h('select',{},h('option',{value:''},'+ Adicionar bloco…'),CATEGORIAS.map(([id,nome])=>
    h('optgroup',{label:nome},EXERCICIOS.filter(e=>e.cat===id).map(e=>h('option',{value:e.id},e.nome+(liberado(e.id)?'':' (em validação)'))))));
  novo.ariaLabel='Adicionar bloco';
  novo.onchange=()=>{if(!novo.value)return;aberto={ex:novo.value,nivel:1,rodadas:exercicio(novo.value).rodadas,vezes:3};rascunho.trilha.push(aberto);novo.value='';mudou();desenhar()};
  const meta=escolha(numeros([1,2,3,4,5,6,7],''),rascunho.meta,v=>rascunho.meta=Number(v),'Meta de dias');
  mudou();
  return[
    h('label',{className:'meta'},'Meta de dias por semana',meta),
    h('h3',{},'Blocos, na ordem do treino'),lista,novo,
    botao('Usar a trilha inicial',()=>{rascunho.trilha=TRILHA_INICIAL.map(b=>({...b}));mudou();desenhar()},'link'),
    h('div',{className:'fixo'},erro,salvar)];
}

// O código é um convite: quatro números, vale 2 dias e uma vez só. Gerar já copia a mensagem.
const mensagemDoConvite=numero=>['Oi! Este é o app de treino do coro.','',
  '1. Abra este link no Safari:',location.origin+location.pathname,'',
  '2. Ponha o app na Tela de Início, como a página ensina, e abra pelo ícone.','',
  '3. Entre com o código abaixo. Ele vale por 2 dias e só funciona uma vez.',numero,
  ...(chaveDoAcervo()?['','4. Para as músicas: na aba Repertório, cole a chave abaixo. É só uma vez.',chaveDoAcervo()]:[])].join('\n');
// O Safari só deixa copiar no próprio toque; por isso o texto vai como promessa.
function copiarDepois(texto){
  if(window.ClipboardItem&&navigator.clipboard?.write)
    return navigator.clipboard.write([new ClipboardItem({'text/plain':texto.then(t=>new Blob([t],{type:'text/plain'}))})]);
  return texto.then(t=>navigator.clipboard.writeText(t));
}

function contaDoCantor(c){
  const desconectar=async()=>{
    if(!confirm(`Desconectar os aparelhos de ${c.nome}? Vai ser preciso um código novo.`))return;
    try{await banco.desconectar(c);telaCantor(c,'conta')}catch(e){falhouAqui(e,telaCantores)}
  };
  const remover=async()=>{
    if(!confirm(`Remover ${c.nome} e todo o histórico? Não dá para desfazer.`))return;
    try{await banco.remover(c);listaDeCantores=null;telaCantores()}catch(e){falhouAqui(e,telaCantores)}
  };
  const caixa=h('div',{});
  const desenhar=(aviso2,reserva)=>{
    const v=c.convite&&Date.now()<c.convite.expira?c.convite:null;
    const copiar=(rotulo,texto,classe)=>{const b=botao(rotulo,async()=>{
      try{await navigator.clipboard.writeText(texto);b.textContent='Copiado';setTimeout(()=>b.textContent=rotulo,2000)}
      catch{desenhar(null,texto)}
    },classe);return b};
    const gerar=botao(v?'Gerar outro código':'Gerar código',async()=>{
      gerar.disabled=true;gerar.textContent='Gerando…';
      const convite=banco.convidar(c),texto=convite.then(x=>mensagemDoConvite(x.numero));
      const copiado=copiarDepois(texto).then(()=>true,()=>false);
      try{await convite}catch(e){console.error(e);return desenhar('Não deu para gerar. Confira a internet.')}
      if(await copiado)desenhar('Mensagem copiada. É só colar no WhatsApp.');
      else desenhar('Código gerado. Toque em "Copiar a mensagem".');
    },v?'largo':'principal');
    const area=reserva&&h('textarea',{rows:10,readOnly:true,value:reserva});
    const reservado=b=>{if(!v){b.disabled=true;b.style.visibility='hidden'}return b};
    caixa.replaceChildren(...[
      h('div',{className:'convite'},v?[h('p',{className:'codigo'},v.numero),
        h('p',{className:'mute'},`Vale uma vez, até ${new Date(v.expira).toLocaleString('pt-BR',{weekday:'long',hour:'2-digit',minute:'2-digit'})}.`)]
        :h('p',{className:'mute'},'Nenhum código esperando uso.')),
      h('p',{className:'estado',role:'status'},aviso2||''),
      v?copiar('Copiar a mensagem',mensagemDoConvite(v.numero),'principal'):gerar,
      reservado(copiar('Copiar só o código',v?.numero||'','largo')),
      v?gerar:reservado(botao('Gerar outro código',null,'largo')),
      area].filter(Boolean));
    area?.select();
  };
  desenhar();
  return[h('h3',{},'Código de entrada'),caixa,
    h('div',{className:'perigo'},botao('Desconectar os aparelhos',desconectar,'link'),botao('Remover cantor',remover,'link'))];
}
