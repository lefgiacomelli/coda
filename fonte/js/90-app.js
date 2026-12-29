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
// Sem 0/O, 1/I/L, para não confundir ao digitar.
const LETRAS='ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const novoCodigo=()=>Array.from(crypto.getRandomValues(new Uint32Array(8)),n=>LETRAS[n%LETRAS.length]).join('');
const limpar=c=>c.toUpperCase().replace(/[^A-Z0-9]/g,'');

async function comecar(){
  if(DESLIGADO)return;
  const [A,U,F]=await Promise.all(['app','auth','firestore'].map(n=>import(SDK+'firebase-'+n+'.js')));
  const firebase=A.initializeApp(FIREBASE,'percepcao');
  const auth=U.getAuth(firebase);
  const db=F.initializeFirestore(firebase,{localCache:F.persistentLocalCache()});
  if(FIREBASE.emulador){U.connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});F.connectFirestoreEmulator(db,'127.0.0.1',8080)}
  const doc=(...c)=>F.doc(db,...c),col=(...c)=>F.collection(db,...c);
  const lerTreinos=async id=>(await F.getDocs(F.query(col('cantores',id,'treinos'),F.where('dia','>=',diaAntes(DIAS_DE_HISTORICO))))).docs
    .map(d=>lerRegistro(d.data({serverTimestamps:'estimate'}))).sort(porQuando);
  const sair=()=>U.signOut(auth).then(()=>location.reload());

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
    $abas.hidden=true;
    const campo=h('input',{placeholder:'Seu código',autocomplete:'off',autocapitalize:'characters',spellcheck:false,maxLength:12});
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
    }},h('p',{},'Digite o código que o regente te passou.'),campo,erro,ok),
    botao('Sou o regente',loginRegente,'link'));
  }

  async function inicio(){
    const negado='Esse código não vale mais. Peça um novo ao regente.';
    try{
      const s=await F.getDoc(doc('sessoes',auth.currentUser.uid));
      if(!s.exists())return entrar();
      const id=s.data().cantorId;
      const dados=(await F.getDoc(doc('cantores',id))).data();
      if(!dados)return entrar(negado);
      app.modo='cantor';app.cantor={...dados,id};app.treinos=await lerTreinos(id);
    }catch(e){
      if(e.code==='permission-denied')return entrar(negado);
      return falhouAqui(e,inicio);
    }
    app.sair=sair;
    app.registrar=reg=>{
      app.treinos.unshift({...reg,quando:new Date()});
      gravarTreino(app.cantor.id,reg);
    };
    // Um treino interrompido pelo fechamento do app entra no histórico agora.
    const sobra=guardado.ler('rascunho',null);
    if(sobra&&sobra.cantorId===app.cantor.id){app.registrar(sobra)}
    guardado.apagar('rascunho');
    abas();telaHoje();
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
    mostrar(aviso('Carregando…'));
    try{
      if(!(await F.getDoc(doc('admins',auth.currentUser.uid))).exists())
        return mostrar(h('p',{},'Esta conta não é de regente.'),botao('Sair',sair,'principal'));
    }catch(e){return falhouAqui(e,inicioRegente)}
    app.modo='regente';app.sair=sair;
    banco={
      async listar(){
        const cantores=(await F.getDocs(col('cantores'))).docs.map(d=>({...d.data(),id:d.id}));
        await Promise.all(cantores.map(async c=>c.treinos=await lerTreinos(c.id)));
        return cantores;
      },
      async criar(nome){
        const ref=F.doc(col('cantores')),codigo=novoCodigo(),lote=F.writeBatch(db);
        lote.set(ref,{nome,codigo,atribuidos:[]});lote.set(doc('codigos',codigo),{cantorId:ref.id});
        await lote.commit();return{id:ref.id,nome,codigo,treinos:[]};
      },
      salvar:(id,dados)=>F.updateDoc(doc('cantores',id),dados),
      async trocarCodigo(c){
        const codigo=novoCodigo(),lote=F.writeBatch(db);
        lote.delete(doc('codigos',c.codigo));lote.set(doc('codigos',codigo),{cantorId:c.id});lote.update(doc('cantores',c.id),{codigo});
        await lote.commit();c.codigo=codigo;
      },
      async remover(c){
        const ts=(await F.getDocs(col('cantores',c.id,'treinos'))).docs;
        for(let i=0;i<ts.length;i+=400){const l=F.writeBatch(db);ts.slice(i,i+400).forEach(t=>l.delete(t.ref));await l.commit()}
        const l=F.writeBatch(db);l.delete(doc('codigos',c.codigo));l.delete(doc('cantores',c.id));await l.commit();
      }
    };
    abas();telaCantores();
  }

  await auth.authStateReady();
  const u=auth.currentUser;
  if(!u)return entrar();
  return u.isAnonymous?inicio():inicioRegente();
}
comecar().catch(e=>{console.error(e);mostrar(h('p',{className:'erro'},'Não deu para abrir. Confira a internet.'),botao('Tentar de novo',()=>location.reload(),'principal'))});
