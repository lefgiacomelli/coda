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
  mostrar(h('h2',{},'Cantores'),
    cantores.length?cantores.map(c=>h('button',{type:'button',className:'cartao exercicio-item',onclick:()=>telaCantor(c)},
      h('b',{},c.nome),h('small',{},(VOZES[c.voz]?.nome||'Sem voz definida')+' · '+(c.treinos.length?resumoCurto(c.treinos,c.meta||4):'Sem treino nos últimos 90 dias')))):aviso('Nenhum cantor ainda.'),
    h('h2',{},'Novo cantor'),
    h('form',{onsubmit:async ev=>{
      ev.preventDefault();const n=nome.value.trim();if(!n)return;ok.disabled=true;
      try{const c=await banco.criar(n,vozNova.value);cantores.push(c);telaCantor(c,'conta')}catch(e){falhouAqui(e,telaCantores)}
    }},nome,vozNova,ok),
    botao('Atualizar os relatórios',()=>{listaDeCantores=null;telaCantores()},'link'));
}

function telaCantor(c,aba='relatorio'){
  marcarAba('cantores');
  const sub=h('div',{className:'categorias'},[['relatorio','Relatório'],['trilha','Trilha'],['conta','Código']].map(([id,n])=>botao(n,()=>telaCantor(c,id),id===aba?'marcado':'')));
  const conteudo=aba==='trilha'?editorDeTrilha(c):aba==='conta'?contaDoCantor(c):relatorio(c.treinos,{meta:c.meta||4,nome:c.nome});
  mostrar(botao('‹ Coro',telaCantores,'link'),h('h2',{},c.nome),botao('Ver o app como '+c.nome,()=>verComoCantor(c),'link'),vozNaConta(c),sub,conteudo);telaDeDentro();
}

// A voz fica no alto da página do cantor e é salva no toque.
function vozNaConta(c){
  const caixa=h('div',{}),estado=h('p',{className:'erro'});
  const desenhar=()=>caixa.replaceChildren(h('div',{className:'linha-botoes vozes-cantor'},Object.entries(VOZES).map(([id,v])=>{
    const b=botao(v.nome,async()=>{
      const antes=c.voz;c.voz=id;estado.textContent='';desenhar();
      try{await banco.salvar(c.id,{voz:id});guardarCopia()}
      catch(e){console.error(e);c.voz=antes;estado.textContent='Não salvou a voz. Confira a internet.';desenhar()}
    },c.voz===id?'marcado':'');b.setAttribute('aria-pressed',c.voz===id);return b;
  })),!VOZES[c.voz]&&h('p',{className:'mute'},'Escolha a voz desta pessoa.')||'',estado);
  desenhar();return caixa;
}

function editorDeTrilha(c){
  // Edita uma cópia; só grava no "Salvar".
  const rascunho=c.rascunho||(c.rascunho={trilha:blocosValidos(c.trilha).map(b=>({...b})),meta:c.meta||4});
  const salvo=h('p',{className:'mute'}),lista=h('div');
  const mudou=()=>{salvo.textContent='Alterações ainda não salvas.';salvo.className='erro'};
  const escolha=(opcoes,valor,aoMudar,rotulo)=>{
    const s=h('select',{onchange:ev=>{aoMudar(ev.target.value);mudou()}},opcoes.map(([v,t])=>h('option',{value:v},t)));
    s.value=String(valor);s.ariaLabel=rotulo;return s;
  };
  const numeros=(lista2,sufixo)=>lista2.map(n=>[n,`${n}${sufixo}`]);
  function desenhar(){
    lista.replaceChildren(...rascunho.trilha.map((b,i)=>{
      const ex=exercicio(b.ex);
      const mover=d=>{const t=rascunho.trilha;[t[i],t[i+d]]=[t[i+d],t[i]];mudou();desenhar()};
      const sobe=botao('↑',()=>mover(-1)),desce=botao('↓',()=>mover(1)),tira=botao('Remover',()=>{rascunho.trilha.splice(i,1);mudou();desenhar()},'link');
      sobe.disabled=i===0;desce.disabled=i===rascunho.trilha.length-1;sobe.ariaLabel='Subir';desce.ariaLabel='Descer';
      const rodadas=[...new Set([1,2,3,4,5,6,8,10,15,20,30,rodadasDe(b)])].sort((a,z)=>a-z);
      return h('div',{className:'cartao edicao'},
        h('b',{},`${i+1}. ${ex.nome}`,!liberado(ex.id)&&emValidacao()),
        escolha(ex.niveis.map((n,k)=>[k+1,`Nível ${k+1}: ${n}`]),b.nivel,v=>b.nivel=Number(v),'Nível'),
        h('div',{className:'dupla'},
          escolha(rodadas.map(n=>[n,n===1?'1 rodada':`${n} rodadas`]),rodadasDe(b),v=>b.rodadas=Number(v),'Rodadas'),
          escolha(numeros([1,2,3,4,5,6,7],'× por semana'),b.vezes||3,v=>b.vezes=Number(v),'Vezes por semana')),
        h('div',{className:'linha-botoes'},sobe,desce,tira));
    }));
    if(!rascunho.trilha.length)lista.append(aviso('Trilha vazia: o cantor vê a trilha inicial.'));
  }
  desenhar();
  const novo=h('select',{},h('option',{value:''},'+ Adicionar bloco…'),CATEGORIAS.map(([id,nome])=>
    h('optgroup',{label:nome},EXERCICIOS.filter(e=>e.cat===id).map(e=>h('option',{value:e.id},e.nome+(liberado(e.id)?'':' (em validação)'))))));
  novo.ariaLabel='Adicionar bloco';
  novo.onchange=()=>{if(!novo.value)return;rascunho.trilha.push({ex:novo.value,nivel:1,rodadas:exercicio(novo.value).rodadas,vezes:3});novo.value='';mudou();desenhar()};
  const salvar=botao('Salvar trilha',async()=>{
    salvar.disabled=true;salvo.className='mute';salvo.textContent='Salvando…';
    const dados={trilha:rascunho.trilha.map(b=>({ex:b.ex,nivel:b.nivel,rodadas:rodadasDe(b),vezes:b.vezes||3})),meta:rascunho.meta};
    try{await banco.salvar(c.id,dados);Object.assign(c,dados);delete c.rascunho;guardarCopia();salvo.textContent='Salvo. O cantor vê ao abrir o app.'}
    catch(e){console.error(e);salvo.className='erro';salvo.textContent='Não salvou. Confira a internet e tente de novo.'}
    salvar.disabled=false;
  },'principal');
  return[
    h('h3',{},'Meta de dias por semana'),escolha(numeros([1,2,3,4,5,6,7],''),rascunho.meta,v=>rascunho.meta=Number(v),'Meta de dias'),
    h('h3',{},'Blocos, na ordem do treino'),lista,novo,
    botao('Usar a trilha inicial',()=>{rascunho.trilha=TRILHA_INICIAL.map(b=>({...b}));mudou();desenhar()},'link'),
    salvar,salvo];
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
    caixa.replaceChildren(...[
      v&&h('p',{className:'codigo'},v.numero),
      v&&h('p',{className:'mute'},`Vale uma vez, até ${new Date(v.expira).toLocaleString('pt-BR',{weekday:'long',hour:'2-digit',minute:'2-digit'})}.`),
      !v&&h('p',{className:'mute'},'Nenhum código esperando uso.'),
      aviso2&&h('p',{role:'status'},aviso2),
      v&&copiar('Copiar a mensagem',mensagemDoConvite(v.numero),'principal'),
      v&&copiar('Copiar só o código',v.numero,'largo'),
      area,gerar].filter(Boolean));
    area?.select();
  };
  desenhar();
  return[h('h3',{},'Código de entrada'),caixa,
    botao('Desconectar os aparelhos',desconectar,'link'),botao('Remover cantor',remover,'link')];
}
