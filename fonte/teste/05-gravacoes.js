// ---------- Gravações para análise ----------
// O arquivo vai como foi gravado, em base64 partido em pedaços, para a mesma coleção dos comentários
// (Firestore, plano gratuito; o Storage exige o plano pago). Nunca passa pelo repositório.
//   bancada/{código}-audios      lista: [{id,nome,tipo,bytes,partes,nota,quando}]
//   bancada/{código}-a{id}-{k}   pedaço k (de 0 a partes-1)
const PEDACO=18000,MAIOR_AUDIO=3*1024*1024;
const enviados=()=>guardado.ler('audios',[]);
const emBase64=arquivo=>new Promise((ok,falha)=>{const r=new FileReader();r.onload=()=>ok(r.result.slice(r.result.indexOf(',')+1));r.onerror=falha;r.readAsDataURL(arquivo)});
async function enviarAudio(arquivo,nota,progresso){
  const dados=await emBase64(arquivo),partes=Math.ceil(dados.length/PEDACO);
  const id=Date.now().toString(36)+rnd(1296).toString(36);
  for(let k=0;k<partes;k++){
    if(!await enviarDoc(`-a${id}-${k}`,dados.slice(k*PEDACO,(k+1)*PEDACO)))return false;
    progresso((k+1)/partes);
  }
  const lista=[...enviados(),{id,nome:arquivo.name.slice(0,60),tipo:arquivo.type,bytes:arquivo.size,partes,nota:nota.slice(0,200),quando:new Date().toISOString()}].slice(-40);
  if(!await enviarDoc('-audios',JSON.stringify(lista)))return false;
  guardado.gravar('audios',lista);return true;
}
function telaGravacoes(){
  desmontar();document.body.classList.add('sub');
  const nota=h('textarea',{rows:3,placeholder:'O que há na gravação (quem, que notas). Opcional.'});
  const escolha=h('input',{type:'file',accept:'audio/*,.m4a,.mp3,.wav,.aac,.caf',multiple:true,hidden:true});
  const estado=h('div',{role:'status'}),lista=h('ul',{className:'gravacoes'});
  const listar=()=>lista.replaceChildren(...enviados().slice().reverse().map(a=>h('li',{},h('b',{},a.nome),h('small',{},`${Math.ceil(a.bytes/1024)} KB · ${new Date(a.quando).toLocaleDateString('pt-BR')}`))));
  const enviarTodos=botao('Escolher arquivos de áudio',()=>escolha.click(),'principal largo-cheio');
  escolha.onchange=async()=>{
    const arquivos=[...escolha.files];escolha.value='';if(!arquivos.length)return;
    enviarTodos.disabled=true;estado.replaceChildren();
    for(const a of arquivos){
      const linha=h('p',{},`${a.name}: enviando…`);estado.append(linha);
      if(a.size>MAIOR_AUDIO){linha.textContent=`${a.name}: grande demais (até 3 MB, uns poucos minutos).`;continue}
      let ok=false;
      try{ok=await enviarAudio(a,nota.value.trim(),p=>linha.textContent=`${a.name}: ${Math.round(p*100)}%`)}catch(e){console.error(e)}
      linha.textContent=ok?`✓ ${a.name}: enviado.`:`✗ ${a.name}: não foi. Anexe o arquivo na conversa.`;
      linha.className=ok?'bom':'ruim';
      listar();
    }
    enviarTodos.disabled=false;
  };
  const codigo=codigoDeEnvio(),copiar=botao('Copiar o código de envio',async()=>{try{await navigator.clipboard.writeText(codigo);copiar.textContent='Copiado. Cole na conversa.'}catch{copiar.textContent=codigo}},'largo centro-t');
  listar();
  $tela.replaceChildren(botao('‹ Todos',telaInicial,'link'),h('h2',{},'Gravações'),
    h('p',{className:'mute'},'Grave no Gravador do iPhone, salve em Arquivos e escolha aqui.'),nota,enviarTodos,escolha,estado,lista,copiar);
  scrollTo(0,0);
}
