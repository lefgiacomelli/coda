// ---------- Registro e relatório ----------
// Registro de um treino: {ex, nivel, acertos, total, seg, det, dia, quando}.
// Formato curto (regras antigas do banco): o nível e o tempo vão dentro de "ex", como "id|nivel|seg".
function lerRegistro(t){
  if(!t.ex?.includes('|'))return t;
  const [ex,nivel,seg]=t.ex.split('|');
  return{...t,ex,nivel:Number(nivel)||undefined,seg:Number(seg)||0};
}
const somaSeg=ts=>ts.reduce((s,t)=>s+(t.seg||0),0);
const pctDe=ts=>{const total=ts.reduce((s,t)=>s+t.total,0);return total?Math.round(100*ts.reduce((s,t)=>s+t.acertos,0)/total):null};
const instante=t=>t.quando?.toDate?.()||(t.quando?new Date(t.quando):null);
const horaDe=t=>{const d=instante(t);return d?d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}):''};
const porQuando=(a,b)=>b.dia.localeCompare(a.dia)||(instante(b)?.getTime()||0)-(instante(a)?.getTime()||0);

// Dias seguidos com treino, contando até hoje (ou até ontem, se hoje ainda não treinou).
function sequencia(treinos){const dias=new Set(treinos.map(t=>t.dia));let n=dias.has(diaAntes(0))?0:1,s=0;while(dias.has(diaAntes(n))){s++;n++}return s}
const daSemana=treinos=>treinos.filter(t=>t.dia>=inicioDaSemana());
const diasDe=treinos=>new Set(treinos.map(t=>t.dia)).size;
function resumoCurto(treinos,meta=4){
  const s=daSemana(treinos);
  return `${diasDe(s)} de ${meta} dias na semana · ${minutos(somaSeg(s))} min`+(pctDe(s)!=null?` · ${pctDe(s)}%`:'');
}
const linhaDoTreino=t=>[nomeExercicio(t.ex),t.nivel&&nomeNivel(t.ex,t.nivel),t.seg!=null&&duracao(t.seg),`${t.acertos}/${t.total}`].filter(Boolean).join(' · ');

function textoDoRelatorio(treinos,nome){
  const s=daSemana(treinos);
  return [`Relatório de treino${nome?' — '+nome:''}`,`Semana: ${diasDe(s)} ${diasDe(s)===1?'dia':'dias'}, ${duracao(somaSeg(s))}`,'',
    ...[...treinos].sort(porQuando).map(t=>`${brasileiro(t.dia)} ${horaDe(t)}  ${linhaDoTreino(t)}${t.det?' — '+t.det:''}`)].join('\n');
}

function relatorio(treinos,{meta=4,nome=''}={}){
  if(!treinos.length)return[aviso('Nenhum treino registrado ainda.')];
  const semana=daSemana(treinos);
  const numero=(valor,rotulo)=>h('div',{className:'numero'},h('b',{},valor),h('span',{},rotulo));
  // Minutos por dia nos últimos 14 dias.
  const dias=Array.from({length:14},(_,i)=>diaAntes(13-i)),segs=dias.map(d=>somaSeg(treinos.filter(t=>t.dia===d))),teto=Math.max(60,...segs);
  const grafico=h('div',{className:'grafico'},dias.map((d,i)=>{
    const b=h('i');b.style.height=segs[i]?Math.max(4,56*segs[i]/teto)+'px':'0';
    return h('div',{title:`${brasileiro(d)}: ${duracao(segs[i])}`},h('small',{},segs[i]?minutos(segs[i]):''),b,h('span',{},diaSemana(d)[0].toUpperCase()));
  }));
  const recentes=treinos.filter(t=>t.dia>=diaAntes(29));
  const porExercicio=EXERCICIOS.map(e=>({e,ts:recentes.filter(t=>t.ex===e.id)})).filter(x=>x.ts.length);
  const tabela=h('table',{},h('thead',{},h('tr',{},['Exercício','Nível','Tempo','Acerto'].map(x=>h('th',{},x)))),
    h('tbody',{},porExercicio.map(({e,ts})=>{
      // Mostra o nível mais alto feito e o acerto nele.
      const nivel=Math.max(0,...ts.map(t=>t.nivel||0)),noNivel=nivel?ts.filter(t=>t.nivel===nivel):ts;
      return h('tr',{},h('td',{},e.nome),h('td',{},nivel?`${nivel}/${e.niveis.length}`:'–'),h('td',{},minutos(somaSeg(ts))+' min'),h('td',{},pctDe(noNivel)+'%'));
    })));
  const ordenados=[...treinos].sort(porQuando);
  const historico=h('div');let mostrados=0;
  const mais=botao('Ver mais antigos',()=>mostrar(),'link');
  function mostrar(){
    const lote=ordenados.slice(mostrados,mostrados+30);
    for(const t of lote){
      let grupo=historico.lastElementChild;
      if(grupo?.dataset.dia!==t.dia){
        const doDia=treinos.filter(x=>x.dia===t.dia);
        grupo=h('div',{className:'dia'},h('h3',{},`${diaSemana(t.dia)}, ${brasileiro(t.dia)}`,h('span',{},duracao(somaSeg(doDia)))));
        grupo.dataset.dia=t.dia;historico.append(grupo);
      }
      grupo.append(h('p',{},h('span',{className:'hora'},horaDe(t)),linhaDoTreino(t),t.det&&h('small',{},t.det)));
    }
    mostrados+=lote.length;mais.hidden=mostrados>=ordenados.length;
  }
  mostrar();
  const copiar=botao('Copiar relatório',async()=>{
    try{await navigator.clipboard.writeText(textoDoRelatorio(treinos,nome));copiar.textContent='Copiado ✓'}
    catch{copiar.textContent='Não deu para copiar'}
  },'link');
  return[
    h('div',{className:'numeros'},numero(`${diasDe(semana)}/${meta}`,'dias na semana'),numero(minutos(somaSeg(semana)),'min na semana'),numero(String(sequencia(treinos)),'dias seguidos')),
    h('h2',{},'Minutos por dia'),grafico,
    porExercicio.length?[h('h2',{},'Por exercício, em 30 dias'),h('div',{className:'rolagem'},tabela)]:null,
    h('h2',{},'Histórico'),historico,mais,copiar
  ];
}
