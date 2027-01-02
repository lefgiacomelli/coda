// ---------- Motor: roda um exercício, conta o tempo e registra ----------
// Conta só o tempo com o app na frente; uma pausa longa sem toque vale no máximo 60 s.
function cronometro(){
  let total=0,ultimo=performance.now(),parado=false;
  const marcar=()=>{const agora=performance.now();if(!parado)total+=Math.min(agora-ultimo,60000);ultimo=agora};
  const visibilidade=()=>{if(document.hidden){marcar();parado=true}else{parado=false;ultimo=performance.now()}};
  document.addEventListener('visibilitychange',visibilidade);
  document.addEventListener('pointerdown',marcar,true);
  return{segundos(){marcar();return Math.round(total/1000)},
    fim(){document.removeEventListener('visibilitychange',visibilidade);document.removeEventListener('pointerdown',marcar,true)}};
}
function montarRegistro(ex,nivel,respostas,seg){
  const erros={};respostas.filter(r=>!r.certo&&r.item).forEach(r=>erros[r.item]=(erros[r.item]||0)+1);
  const cents=respostas.filter(r=>r.cents!=null).map(r=>r.cents);
  const det=[
    Object.entries(erros).sort((a,b)=>b[1]-a[1]).slice(0,8).map(([k,n])=>n>1?`${k} ×${n}`:k).join(', '),
    cents.length?`afinação média ${Math.round(cents.reduce((s,v)=>s+v,0)/cents.length)} cents`:''
  ];
  return{ex:ex.id,nivel,acertos:respostas.filter(r=>r.certo).length,total:respostas.length,seg,
    det:[det[0]&&'errou: '+det[0],det[1]].filter(Boolean).join(' · ').slice(0,600),dia:diaDe(new Date())};
}

// opcoes: {ex, nivel (1…), rodadas, env, registrar(reg) ou null, aoSair(), seguinte:{nome, abrir()}, posicao}
function rodar(tela,opcoes){
  const{ex,nivel,env,registrar}=opcoes;
  const rodadas=opcoes.rodadas||ex.rodadas;
  const respostas=[];let atual=null,encerrado=false;
  const tempo=cronometro();
  const barra=h('i'),contador=h('span',{className:'contador'}),enunciado=h('p',{className:'enunciado'}),corpo=h('div',{className:'corpo'}),retorno=h('div',{className:'retorno',hidden:true}),rodape=h('div',{className:'rodape'});
  const sairB=botao('✕',()=>sair(),'fechar');sairB.ariaLabel='Sair do exercício';
  const raiz=h('div',{className:'exercicio'},
    h('div',{className:'topo'},sairB,h('div',{className:'progresso'},barra),contador,
      // Sugestões: por enquanto, só o maestro (inclusive na visão de cantor).
      (app.modo==='regente'||app.simulando)&&botao('💬',()=>sugerir(ex.id,ex.nome),'sugerir')),
    enunciado,corpo,retorno,rodape);
  const soltar=baixarOuvir(corpo,()=>rodape);
  tela.replaceChildren(raiz);document.body.classList.add('em-exercicio');scrollTo(0,0);

  function limpar(){atual?.parar?.();parar();document.querySelector('.folha-fundo')?.remove()}
  function encerrar(){
    if(encerrado)return null;encerrado=true;
    limpar();soltar();fecharMic();
    const seg=tempo.segundos();tempo.fim();guardado.apagar('rascunho');
    if(!respostas.length)return null;
    const reg=montarRegistro(ex,nivel,respostas,seg);
    registrar?.(reg);
    return reg;
  }
  function sair(){encerrar();document.body.classList.remove('em-exercicio');opcoes.aoSair()}
  function perguntar(){
    limpar();rodape.replaceChildren();retorno.hidden=true;retorno.className='retorno';
    const i=respostas.length;
    barra.style.width=100*i/rodadas+'%';contador.textContent=`${i+1}/${rodadas}`;
    let respondida=false;
    try{
      const q=ex.gerar(nivel-1,{...env,rodada:i,rodadas});
      enunciado.textContent=q.enunciado;
      atual=RESPOSTAS[q.tipo](q,{seguinte:i>0,responder(certo,extra={}){
        if(respondida||encerrado)return;respondida=true;
        respostas.push({certo,item:extra.item,cents:extra.cents});
        // Guarda o que já foi feito, caso o app seja fechado no meio.
        if(registrar)guardado.gravar('rascunho',{...montarRegistro(ex,nivel,respostas,tempo.segundos()),...opcoes.dono});
        mostrarRetorno(certo,extra.texto);
      }});
      corpo.replaceChildren(atual.el);
    }catch(e){console.error(e);corpo.replaceChildren(h('p',{className:'erro'},'Este exercício falhou ao abrir.'),botao('Outra pergunta',perguntar))}
    scrollTo(0,0);
  }
  function mostrarRetorno(certo,texto){
    barra.style.width=100*respostas.length/rodadas+'%';
    const ultima=respostas.length>=rodadas;
    const seguir=botao(ultima?'Ver resultado':'Continuar',()=>ultima?resultado():perguntar(),'principal');
    retorno.replaceChildren(h('p',{},h('b',{},certo?'✓ Certo':'✗ Errou'),' ',texto||''),seguir);
    retorno.className='retorno '+(certo?'bom':'ruim');retorno.hidden=false;
    seguir.scrollIntoView({block:'nearest',behavior:'smooth'});
  }
  function resultado(){
    const reg=encerrar();
    const pct=Math.round(100*reg.acertos/reg.total);
    tela.replaceChildren(h('div',{className:'resultado'},
      h('p',{className:'mute'},`${ex.nome} · ${ex.niveis[nivel-1]}`),
      h('p',{className:'placar'},`${reg.acertos}/${reg.total}`),
      h('h2',{},pct>=80?'Muito bem!':pct>=50?'Bom trabalho.':'Vale repetir.'),
      h('p',{className:'mute'},`${pct}% · ${duracao(reg.seg)}`),
      reg.det&&aviso(reg.det[0].toUpperCase()+reg.det.slice(1)+'.'),
      pct>=90&&nivel<ex.niveis.length&&!opcoes.seguinte&&botao('Subir de nível',()=>{rodar(tela,{...opcoes,nivel:nivel+1})},'principal'),
      opcoes.seguinte&&botao('Próximo: '+opcoes.seguinte.nome,()=>opcoes.seguinte.abrir(),'principal'),
      botao('Concluir',sair,opcoes.seguinte||pct>=90?'largo':'principal'),
      botao('Fazer de novo',()=>rodar(tela,opcoes),'link'),
      !registrar&&aviso('Teste: não fica registrado.')));
    scrollTo(0,0);
  }
  perguntar();
}
