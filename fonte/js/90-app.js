// ---------- Entrada e banco (Firebase) ----------
// Configuração do app da Web no Firebase. É pública; quem protege os dados são as regras (firestore.rules).
const FIREBASE={
  apiKey:'AIzaSyBgL4ob3ALE-YYuVTFfGRwmju5COvcIwZI',
  authDomain:'percepcao-sacrum-cor.firebaseapp.com',
  projectId:'percepcao-sacrum-cor',
  appId:'1:1071148534710:web:c3dd34477a156f5bbccf17'
};
const SDK='https://www.gstatic.com/firebasejs/13.5.1/';
const DIAS_DE_HISTORICO=90;
// Quatro números, a pedido do maestro: curto para digitar, e por isso fácil de adivinhar por tentativa.
const novoCodigo=()=>String(crypto.getRandomValues(new Uint32Array(1))[0]%1e4).padStart(4,'0');
const codigoAtual=c=>/^\d{4}$/.test(c.codigo);
const limpar=c=>c.toUpperCase().replace(/[^A-Z0-9]/g,'');

// ---------- Cópia local ----------
// O que apareceu por último fica no aparelho: a próxima abertura mostra a tela sem esperar a internet.
const semCarimbo=ts=>ts.map(t=>({...t,quando:instante(t)?.toISOString()||null}));
function guardarCopia(){
  if(app.simulando)return;
  if(app.modo==='cantor')guardado.gravar('copia',{modo:'cantor',liberados:app.liberados,cantor:app.cantor,treinos:semCarimbo(app.treinos)});
  else if(app.modo==='regente'&&listaDeCantores)guardado.gravar('copia',{modo:'regente',liberados:app.liberados,cantores:listaDeCantores.map(c=>({...c,rascunho:undefined,treinos:semCarimbo(c.treinos)}))});
}
const apagarCopia=()=>{guardado.apagar('copia');guardado.apagar('fila')};

// Treinos feitos antes de o banco estar pronto esperam numa fila.
let enviarFila=null,feitosAgora=0;
function registrar(reg){
  feitosAgora++;
  app.treinos.unshift({...reg,quando:new Date().toISOString()});
  guardado.gravar('fila',[...guardado.ler('fila',[]),{...reg,cantorId:app.cantor.id}]);
  guardarCopia();enviarFila?.();
}
// Um treino interrompido pelo fechamento do app entra no histórico agora.
function recuperarRascunho(){
  const sobra=guardado.ler('rascunho',null);
  guardado.apagar('rascunho');
  if(sobra&&sobra.cantorId===app.cantor.id){const{cantorId,...reg}=sobra;registrar(reg)}
}

// As telas pedem ao banco por aqui; o pedido espera a conexão ficar pronta.
let ligarSaida,ligarBanco;
const saidaPronta=new Promise(ok=>ligarSaida=ok),bancoPronto=new Promise(ok=>ligarBanco=ok);
const sairDaConta=()=>saidaPronta.then(sair=>sair());
const bancoDoRegente=Object.fromEntries(['listar','criar','salvar','trocarCodigo','remover','liberar'].map(n=>[n,(...a)=>bancoPronto.then(b=>b[n](...a))]));

function abrirDaCopia(c){
  app.sair=sairDaConta;app.liberados=c.liberados||[];
  if(c.modo==='regente'){
    app.modo='regente';banco=bancoDoRegente;listaDeCantores=c.cantores;
    abas();telaCantores();
  }else{
    app.modo='cantor';app.cantor=c.cantor;app.treinos=c.treinos;app.registrar=registrar;
    recuperarRascunho();
    abas();telaHoje();
  }
}

async function comecar(){
  if(DESLIGADO)return;
  const copia=guardado.ler('copia',null);
  if(copia)abrirDaCopia(copia);
  try{await conectar()}
  catch(e){
    // Sem rede e com a tela já montada: segue com a cópia; a fila é enviada na próxima abertura.
    if(!copia)throw e;
    console.error(e);
  }
}

async function conectar(){
  const [A,U,F]=await Promise.all(['app','auth','firestore'].map(n=>import(SDK+'firebase-'+n+'.js')));
  const firebase=A.initializeApp(FIREBASE,'percepcao');
  const auth=U.getAuth(firebase);
  const db=F.initializeFirestore(firebase,{localCache:F.persistentLocalCache()});
  if(FIREBASE.emulador){U.connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});F.connectFirestoreEmulator(db,'127.0.0.1',8080)}
  const doc=(...c)=>F.doc(db,...c),col=(...c)=>F.collection(db,...c);
  const lerTreinos=async id=>(await F.getDocs(F.query(col('cantores',id,'treinos'),F.where('dia','>=',diaAntes(DIAS_DE_HISTORICO))))).docs
    .map(d=>lerRegistro(d.data({serverTimestamps:'estimate'}))).sort(porQuando);
  // A lista do que já foi validado fica em codigos/_exercicios: as regras já deixam quem entrou ler e só o maestro
  // gravar, e um código digitado nunca tem "_".
  const lerLiberados=async()=>(await F.getDoc(doc('codigos','_exercicios'))).data()?.liberados||[];
  const sair=()=>U.signOut(auth).then(()=>{apagarCopia();location.reload()});
  ligarSaida(sair);
  // Coletas: só o cantor de verdade envia (o maestro simulando não). Sem internet, o Firestore envia depois.
  enviarColeta=(tipo,dados,meta)=>{
    if(app.modo!=='cantor'||app.simulando)return;
    F.addDoc(col('coletas'),{tipo,cantor:app.cantor.id,dados:dados instanceof Uint8Array?F.Bytes.fromUint8Array(dados):dados,meta,quando:F.serverTimestamp()}).catch(e=>console.error(e));
  };

  // Grava um treino. Sem internet, o Firestore guarda no aparelho e envia depois.
  function gravarTreino(cantorId,reg){
    const{ex,nivel,acertos,total,seg,det,dia}=reg,lugar=col('cantores',cantorId,'treinos');
    F.addDoc(lugar,{ex,nivel,acertos,total,seg,det,dia,quando:F.serverTimestamp()}).catch(e=>{
      // Enquanto as regras novas não forem coladas no console, o banco só aceita o formato curto.
      if(e.code!=='permission-denied')return console.error(e);
      return F.addDoc(lugar,{ex:`${ex}|${nivel}|${seg}`,dia,acertos,total,quando:F.serverTimestamp()}).catch(e2=>console.error(e2));
    });
  }

  function entrar(mensagem){
    apagarCopia();pintar();app.modo=null;listaDeCantores=null;app.simulando=false;trocaDeVisao();
    $abas.hidden=true;$titulo.textContent='{{NOME}}';
    const campo=h('input',{placeholder:'Seu código',autocomplete:'off',inputMode:'numeric',spellcheck:false,maxLength:12});
    const erro=h('p',{className:'erro'},mensagem||'');
    const ok=h('button',{type:'submit',className:'principal'},'Entrar');
    mostrar(h('form',{onsubmit:async ev=>{
      ev.preventDefault();const codigo=limpar(campo.value);if(!codigo)return;
      ok.disabled=true;erro.textContent='';
      try{
        const {user}=auth.currentUser?{user:auth.currentUser}:await U.signInAnonymously(auth);
        const c=await F.getDoc(doc('codigos',codigo));
        if(!c.exists()){erro.textContent='Código não encontrado.';return}
        await F.setDoc(doc('sessoes',user.uid),{codigo,cantorId:c.data().cantorId});
        await inicio();
      }catch(e){console.error(e);erro.textContent='Não deu certo. Confira a internet e tente de novo.'}
      finally{ok.disabled=false}
    }},h('img',{src:'icone.png?v=3',alt:'',className:'marca'}),campo,erro,ok),
    botao('Sou o regente',loginRegente,'link'));
  }

  // Se a tela já veio da cópia, aqui só confere com o banco e redesenha se algo mudou.
  async function inicio(){
    const negado='Esse código não vale mais. Peça um novo ao regente.';
    const naTela=app.modo==='cantor';
    try{
      const s=await F.getDoc(doc('sessoes',auth.currentUser.uid));
      if(!s.exists())return entrar();
      const id=s.data().cantorId;
      enviarFila=()=>{const fila=guardado.ler('fila',[]);guardado.apagar('fila');fila.forEach(({cantorId,...reg})=>gravarTreino(cantorId,reg))};
      enviarFila();
      let dados,treinos,liberados,antes;
      do{
        antes=feitosAgora;
        const [c,ts,ls]=await Promise.all([F.getDoc(doc('cantores',id)),lerTreinos(id),lerLiberados()]);
        dados=c.data();treinos=ts;liberados=ls;
      }while(antes!==feitosAgora);
      if(!dados)return entrar(negado);
      const retrato=()=>JSON.stringify([app.cantor,app.liberados,semCarimbo(app.treinos).map(t=>[t.ex,t.nivel,t.dia,t.acertos,t.total,t.seg])]);
      const antigo=naTela?retrato():null;
      app.modo='cantor';app.liberados=liberados;app.cantor={...dados,id};app.treinos=treinos;app.sair=sair;app.registrar=registrar;
      guardarCopia();
      if(!naTela){recuperarRascunho();abas();return telaHoje()}
      if(retrato()===antigo||document.body.classList.contains('em-exercicio'))return;
      if(app.aba==='hoje')telaHoje();else if(app.aba==='progresso')telaProgresso();else if(app.aba==='treinos'&&!document.body.classList.contains('sub'))telaTreinos();
    }catch(e){
      if(e.code==='permission-denied')return entrar(negado);
      if(naTela)return console.error(e);
      return falhouAqui(e,inicio);
    }
  }

  function loginRegente(){
    const usuario=h('input',{placeholder:'Usuário',autocomplete:'username',autocapitalize:'none',spellcheck:false,required:true});
    const senha=h('input',{type:'password',placeholder:'Senha',autocomplete:'current-password',required:true});
    const erro=h('p',{className:'erro'});
    mostrar(h('form',{onsubmit:async ev=>{
      ev.preventDefault();erro.textContent='';
      try{const u=usuario.value.trim().toLowerCase();await U.signInWithEmailAndPassword(auth,u.includes('@')?u:u+'@'+FIREBASE.authDomain,senha.value);await inicioRegente()}
      catch(e){console.error(e);erro.textContent='Usuário ou senha não conferem.'}
    }},usuario,senha,erro,h('button',{type:'submit',className:'principal'},'Entrar')),botao('Voltar',()=>entrar(),'link'));
  }

  async function inicioRegente(){
    const naTela=app.modo==='regente'||app.simulando;
    if(!naTela)mostrar(aviso('Carregando…'));
    try{
      if(!(await F.getDoc(doc('admins',auth.currentUser.uid))).exists())
        return mostrar(h('p',{},'Esta conta não é de maestro.'),botao('Sair',sair,'principal'));
    }catch(e){if(naTela)return console.error(e);return falhouAqui(e,inicioRegente)}
    app.sair=sair;if(!app.simulando)app.modo='regente';
    try{app.liberados=await lerLiberados()}catch(e){console.error(e)}
    // Um código curto pode repetir: sorteia até achar um que ninguém usa.
    const codigoLivre=async()=>{let c;do c=novoCodigo();while((await F.getDoc(doc('codigos',c))).exists());return c};
    let listando=null;
    banco={
      liberar:ids=>F.setDoc(doc('codigos','_exercicios'),{liberados:ids}),
      // Um pedido de cada vez, para a troca de códigos antigos não rodar em dobro.
      listar(){
        return listando||=(async()=>{
          const cantores=(await F.getDocs(col('cantores'))).docs.map(d=>({...d.data(),id:d.id}));
          // Códigos do formato antigo (letras) são trocados por um de quatro números.
          if(navigator.onLine)for(const c of cantores.filter(c=>!codigoAtual(c))){
            try{await banco.trocarCodigo(c)}catch(e){console.error(e)}
          }
          await Promise.all(cantores.map(async c=>c.treinos=await lerTreinos(c.id)));
          return cantores;
        })().finally(()=>listando=null);
      },
      async criar(nome){
        const ref=F.doc(col('cantores')),codigo=await codigoLivre(),lote=F.writeBatch(db);
        lote.set(ref,{nome,codigo,atribuidos:[]});lote.set(doc('codigos',codigo),{cantorId:ref.id});
        await lote.commit();return{id:ref.id,nome,codigo,treinos:[]};
      },
      salvar:(id,dados)=>F.updateDoc(doc('cantores',id),dados),
      async trocarCodigo(c){
        const codigo=await codigoLivre(),lote=F.writeBatch(db);
        lote.delete(doc('codigos',c.codigo));lote.set(doc('codigos',codigo),{cantorId:c.id});lote.update(doc('cantores',c.id),{codigo});
        await lote.commit();c.codigo=codigo;
      },
      async remover(c){
        const ts=(await F.getDocs(col('cantores',c.id,'treinos'))).docs;
        for(let i=0;i<ts.length;i+=400){const l=F.writeBatch(db);ts.slice(i,i+400).forEach(t=>l.delete(t.ref));await l.commit()}
        const l=F.writeBatch(db);l.delete(doc('codigos',c.codigo));l.delete(doc('cantores',c.id));await l.commit();
      }
    };
    ligarBanco(banco);
    if(!naTela){abas();return telaCantores()}
    // Atualiza a lista por trás, sem perder o que está sendo editado.
    try{
      const novos=await banco.listar();
      if(!listaDeCantores)return;
      listaDeCantores=novos.map(n=>Object.assign(listaDeCantores.find(c=>c.id===n.id)||{},n));
      guardarCopia();
      const naGrade=app.aba==='treinos'&&!document.body.classList.contains('sub')&&!document.body.classList.contains('em-exercicio');
      if(naGrade&&!app.simulando)telaTreinos();
      const naLista=app.aba==='cantores'&&!document.body.classList.contains('sub')&&!document.body.classList.contains('em-exercicio');
      if(naLista&&!document.activeElement?.matches('input'))telaCantores();
    }catch(e){console.error(e)}
  }

  await auth.authStateReady();
  const u=auth.currentUser;
  if(!u)return entrar();
  // A cópia é de outro tipo de conta: não serve.
  if(app.modo&&(app.modo==='cantor'&&!app.simulando)!==u.isAnonymous){apagarCopia();location.reload();return}
  return u.isAnonymous?inicio():inicioRegente();
}
comecar().catch(e=>{console.error(e);mostrar(h('p',{className:'erro'},'Não deu para abrir. Confira a internet.'),botao('Tentar de novo',()=>location.reload(),'principal'))});
