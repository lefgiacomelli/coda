// ---------- Canto e sugestões: o que o app e a bancada usam ----------
// Outra oitava: a afinação é medida sem ela, e o resultado avisa à parte.
const oitavaLivre=()=>guardado.ler('oitavaLivre',true);
const oitavasDe=(midis,hz,cents)=>Math.round((mediana(midis)-midiDeHz(hz)-cents/100)/12);
const quantas=o=>`${Math.abs(o)===1?'8ª':Math.abs(o)+' oitavas'} ${o>0?'acima':'abaixo'}`;
const selo8=texto=>h('span',{className:'oitava'+(oitavaLivre()?'':' fora')},texto);
const CALIBRA=.6; // segundos medindo o ambiente antes de pedir a voz
const NAO_OUVI='Não ouvi sua voz. Cante mais perto do microfone.';
// Régua de cents: onde ficou a média em relação à nota.
function regua(cents,tol){
  const x=v=>50+Math.max(-100,Math.min(100,v))/2+'%';
  const faixa=h('i',{className:'faixa'}),ponto=h('i',{className:'ponto'});
  faixa.style.left=x(-tol);faixa.style.width=tol+'%';ponto.style.left=x(cents);
  return h('div',{className:'regua'},faixa,h('i',{className:'meio-r'}),ponto,h('span',{},'baixo'),h('span',{},'alto'));
}
function anel(){
  const R=88,C=2*Math.PI*R,arco=svg('circle',{cx:100,cy:100,r:R,class:'arco','stroke-dasharray':C,'stroke-dashoffset':C});
  const el=h('div',{className:'anel'},svg('svg',{viewBox:'0 0 200 200'},svg('circle',{cx:100,cy:100,r:R,class:'trilho-a'}),arco));
  return{el,encher:p=>arco.setAttribute('stroke-dashoffset',C*(1-p))};
}

// Sugestões vão para um documento do Firestore cujo nome é um código aleatório deste aparelho (ver firestore.rules).
// Sem o código não dá para ler; o repositório não tem código nenhum. O que não for enviado continua no aparelho.
const BANCO='https://firestore.googleapis.com/v1/projects/percepcao-sacrum-cor/databases/(default)/documents/bancada/';
const CHAVE_WEB='AIzaSyBgL4ob3ALE-YYuVTFfGRwmju5COvcIwZI';
function codigoDeEnvio(){
  let c=guardado.ler('envio',null);
  if(!c){c=Array.from(crypto.getRandomValues(new Uint8Array(24)),n=>'abcdefghjkmnpqrstuvwxyz23456789'[n%31]).join('');guardado.gravar('envio',c)}
  return c;
}
async function enviarDoc(sufixo,texto){
  try{
    const r=await fetch(BANCO+codigoDeEnvio()+sufixo+'?key='+CHAVE_WEB,{method:'PATCH',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({fields:{texto:{stringValue:texto},quando:{timestampValue:new Date().toISOString()}}})});
    return r.ok;
  }catch{return false}
}
// Fila dos comentários: fica no aparelho até o banco confirmar. "saida" é o que falta ir, "foi" o que já chegou.
// O que passa do limite de um documento segue em "-2", "-3"...
let despacho=null;
const porEnviar=()=>guardado.ler('saida',{});
function enfileirar(sufixo,texto){
  const s=porEnviar();
  if(texto===guardado.ler('foi',{})[sufixo])delete s[sufixo];else s[sufixo]=texto;
  guardado.gravar('saida',s);return despachar();
}
function despachar(){
  return despacho||=(async()=>{
    for(;;){
      const[sufixo,texto]=Object.entries(porEnviar())[0]||[];
      if(sufixo==null)return true;
      for(let i=0;i===0||i*19000<texto.length;i++)
        if(!await enviarDoc(sufixo+(i?'-'+(i+1):''),texto.slice(i*19000,(i+1)*19000)))return false;
      guardado.gravar('foi',{...guardado.ler('foi',{}),[sufixo]:texto});
      const s=porEnviar();if(s[sufixo]===texto){delete s[sufixo];guardado.gravar('saida',s)}
      guardado.gravar('envio.ok',true);
    }
  })().finally(()=>despacho=null);
}
// Depois do primeiro envio confirmado, e sem nada parado, copiar à mão deixa de ser preciso.
const comentariosChegam=()=>guardado.ler('envio.ok',false)&&!Object.keys(porEnviar()).length;
addEventListener('online',despachar);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)despachar()});
setInterval(()=>{if(!document.hidden)despachar()},60000);
// Caixa de texto para uma sugestão. aoMudar guarda no aparelho; enviar devolve se chegou.
function folhaDeSugestao(titulo,valor,aoMudar,enviar){
  const campo=h('textarea',{rows:5,placeholder:'O que melhorar?',value:valor}),estado=h('p',{className:'mute'});
  const fechar=()=>fundo.remove();
  const mandar=botao('Enviar',async()=>{
    aoMudar(campo.value.trim());mandar.disabled=true;estado.textContent='Enviando…';
    const ok=await enviar();mandar.disabled=false;
    estado.textContent=ok?'Enviado ✓':'Salvo no aparelho. Vai sozinho quando o envio funcionar.';
    if(ok)setTimeout(fechar,900);
  },'principal');
  campo.oninput=()=>aoMudar(campo.value.trim());
  const fundo=h('div',{className:'folha-fundo',onclick:ev=>{if(ev.target===fundo)fechar()}},
    h('div',{className:'folha'},h('h3',{},titulo),campo,mandar,estado,botao('Fechar',fechar,'link')));
  document.body.append(fundo);campo.focus();
}
// Sugestões feitas no app (a bancada tem as dela).
const sugestoes=()=>guardado.ler('sugestoes',{});
const textoDasSugestoes=()=>Object.values(sugestoes()).map(s=>`${s.nome}: ${s.texto}`).join('\n');
function sugerir(id,nome){
  folhaDeSugestao(nome,sugestoes()[id]?.texto||'',texto=>{const m=sugestoes();if(texto)m[id]={nome,texto};else delete m[id];guardado.gravar('sugestoes',m)},
    ()=>enfileirar('-app',textoDasSugestoes()));
}
// O que ficou parado de outra vez (ou de antes desta versão) sai ao abrir. Espera o resto do app carregar.
setTimeout(()=>Object.keys(sugestoes()).length?enfileirar('-app',textoDasSugestoes()):despachar(),1500);
// Os botões de ouvir descem para um rodapé ao alcance do polegar, também os que aparecem depois.
// ".ficam" marca os que fazem parte da explicação e ficam onde estão.
function baixarOuvir(area,rodape){
  const mover=()=>area.querySelectorAll('.dupla:has(button.ouvir),button.ouvir').forEach(b=>{
    if(!b.closest('.rodape,.ficam,.painel')&&!(b.tagName==='BUTTON'&&b.closest('.dupla')))rodape().append(b);
  });
  const vigia=new MutationObserver(mover);vigia.observe(area,{childList:true,subtree:true});mover();
  return()=>vigia.disconnect();
}

// ---------- Painel de resultado ----------
// Sobe de baixo sobre o lugar reservado ao "Repetir"; nada na tela muda de posição. Peça única, no app e nos Testes.
// certo: true, false ou null (sem nota). detalhe: nós extras (selo de oitava, régua...). acoes: botões.
function painelResultado({certo,texto,detalhe=[],acoes=[]}){
  return h('div',{className:'painel'+(certo==null?'':certo?' bom':' ruim'),role:'status'},
    certo!=null&&h('p',{className:'painel-titulo'},certo?'✓ Acertou':'✗ Errou'),
    texto&&h('p',{},texto),detalhe,h('div',{className:'painel-acoes'},acoes));
}
// O painel cobre o rodapé: os botões de ouvir de lá ganham cópias dentro dele.
const ouvirNoPainel=rodape=>[...rodape?.querySelectorAll('button.ouvir')||[]].filter(b=>!b.hidden).map(b=>botao(b.textContent,()=>b.click(),'ouvir'));
