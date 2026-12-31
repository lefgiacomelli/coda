// ---------- Ler ----------
// Nível médio: clave da voz, com uma linha suplementar para cada lado.
function sortearPasso(clave){
  const[lo,hi]=PAUTA[clave];
  return sortearNovo(Array.from({length:hi-lo+5},(_,i)=>lo-2+i),'passo');
}
// Cinco notas seguidas; montaResposta(nota, responder) devolve os controles.
function rajada(c,controles){
  const clave=vozAtual().clave,total=5,lugar=h('div'),pontos=h('div',{className:'luzes'},Array.from({length:total},()=>h('i'))),area=h('div');
  let i=0,certas=0,inicio=null;
  function nova(){
    const x=notaDoPasso(sortearPasso(clave),clave);
    lugar.replaceChildren(pauta({notas:[{n:x,d:'w'}],clave,largura:200}));
    let feito=false;
    area.replaceChildren(...[controles(x,(ok,marcarCerta)=>{
      if(feito)return;feito=true;inicio??=performance.now();
      pontos.children[i].className=ok?'vale':'falhou';if(ok)certas++;else marcarCerta?.();
      if(ok){acordar();nota(midiDe(x),0,.5,.3)}
      c.depois(ok?.35:1.3,()=>{
        if(++i<total)return nova();
        area.replaceChildren();
        const s=Math.round((performance.now()-inicio)/100)/10;
        c.fim(certas===total,`${certas} de ${total} em ${String(s).replace('.',',')} s.`);
      });
    })].flat());
  }
  c.por(lugar,pontos,area);nova();
}
BANCADA.push({id:'nota',cat:'leitura',icone:'nota',nome:'Leia a nota',junta:'5 notas seguidas',variantes:[
  {nome:'Botões',dica:'Sete nomes, o mais rápido que der.',montar(c){
    rajada(c,(x,responder)=>{
      const bs=NOMES.map((n,l)=>botao(n,()=>{bs[l].classList.add(l===x.l?'certa':'errada');responder(l===x.l,()=>bs[x.l].classList.add('certa'))}));
      return h('div',{className:'sete'},bs);
    });
  }},
  {nome:'Teclado',dica:'Toque a tecla da nota escrita.',montar(c){
    rajada(c,(x,responder)=>{
      const centro=vozAtual().clave==='bass'?48:vozAtual().clave==='tenor'?52:64;
      const de=somarBranca(Math.min(midiDe(x),centro-4),-1),ate=somarBranca(Math.max(midiDe(x),de+16),1);
      const el=teclado({de,ate,aoTocar:m=>responder(m===midiDe(x),()=>el.querySelector(`[data-midi="${midiDe(x)}"]`)?.classList.add('marcada'))});
      el.classList.add('grande');return el;
    });
    deitar(c,c.el.dataset.fb);
  }},
  {nome:'Na pauta',dica:'Ao contrário: arraste a nota até o lugar do nome pedido.',montar(c){
    const clave=vozAtual().clave,grafia=clave==='bass'?'bass':'treble',[lo,hi]=PAUTA[clave],alvoL=rnd(7);
    let passo=null;const passos=[];for(let p=lo-2;p<=hi+2;p++)if(notaDoPasso(p,clave).l===alvoL)passos.push(p);
    // Geometria: pauta ampliada 2,2×; linha de baixo em y=187, um grau a cada 11.
    const Y=p=>187-(p-lo)*11;
    const caixa=comVex((V,el)=>{
      const{ctx,el:desenho}=tela_svg(V,el,340,280);
      const st=new V.Stave(3,5,148);st.addClef(grafia,'default',clave==='tenor'?'8vb':undefined);st.setContext(ctx).draw();
      // Amplia a pauta pelo viewBox; a nota é desenhada nas medidas 340×280.
      desenho.setAttribute('viewBox',`0 0 ${340/2.2} ${280/2.2}`);desenho.style.maxWidth='390px';
      const camada=svg('g'),vista=svg('rect',{x:0,y:0,width:340,height:280,fill:'transparent',stroke:'none'});
      desenho.append(svg('g',{transform:`scale(${1/2.2})`},camada,vista));desenho.classList.add('arrastavel');
      const por=(p,cor='var(--destaque)')=>{
        const y=Y(p),linhas=[];
        for(let k=lo-2;k>=p;k-=2)linhas.push(k);for(let k=hi+2;k<=p;k+=2)linhas.push(k);
        return[...linhas.map(k=>svg('line',{x1:190,x2:250,y1:Y(k),y2:Y(k),stroke:'currentColor','stroke-width':1.5})),
          svg('ellipse',{cx:220,cy:y,rx:15,ry:10.5,fill:cor,stroke:'none',transform:`rotate(-18 220 ${y})`})];
      };
      const mover=ev=>{
        if(c.feito)return;ev.preventDefault();
        const r=desenho.getBoundingClientRect(),y=(ev.clientY-r.top)*280/r.height;
        passo=Math.max(lo-4,Math.min(hi+4,lo+Math.round((187-y)/11)));
        camada.replaceChildren(...por(passo));conferir.disabled=false;
      };
      vista.addEventListener('pointerdown',ev=>{vista.setPointerCapture(ev.pointerId);mover(ev)});
      vista.addEventListener('pointermove',ev=>{if(ev.buttons)mover(ev)});
      caixa.mostrar=()=>{
        const ok=notaDoPasso(passo,clave).l===alvoL,certo=passos.reduce((a,b)=>Math.abs(b-passo)<Math.abs(a-passo)?b:a);
        camada.replaceChildren(...por(passo,ok?'var(--certo)':'var(--errado)'),...(ok?[]:por(certo,'var(--certo)')));
        return[ok,notaDoPasso(passo,clave)];
      };
    });
    const conferir=botao('Conferir',()=>{
      conferir.hidden=true;const[ok,x]=caixa.mostrar();
      c.fim(ok,ok?`Isso, ${NOMES[alvoL]}.`:`Você pôs ${NOMES[x.l]}. O verde é o ${NOMES[alvoL]}.`);
    },'principal');conferir.disabled=true;
    c.por(titulao(NOMES[alvoL]),caixa,conferir);
  }}
]});

function exemploArmadura(){
  const q=sortearNovo([-4,-3,-2,-1,0,1,2,3,4],'armb'),tonal=tonalidade(q,'M');
  return{q,tonal,visual:pauta({notas:[],clave:vozAtual().clave,tom:tonal,largura:200}),
    soar:()=>cadencia(tonicaNaFaixa(tonal,55,70),'M'),
    texto:`${q===0?'Sem acidentes':`${Math.abs(q)} ${q>0?'sustenido(s)':'bemol(óis)'}`}: ${tonal.nome}.`};
}
BANCADA.push({id:'armadura',cat:'leitura',icone:'armadura',nome:'Armadura',junta:'qual é o tom',variantes:[
  {nome:'Opções',dica:'Quatro tons para escolher.',montar(c){
    const e=exemploArmadura(),ops=embaralhar([e.q,...embaralhar([-3,-2,-1,1,2,3].map(d=>e.q+d).filter(x=>Math.abs(x)<=5)).slice(0,3)]);
    c.por(e.visual,escolhas(c,ops.map(q=>tonalidade(q,'M').nome),ops.indexOf(e.q),(i,ok)=>{tocar(e.soar);c.fim(ok,e.texto)},2));
  }},
  {nome:'Ciclo das quintas',dica:'Toque o tom no círculo.',montar(c){
    const e=exemploArmadura(),roda=h('div',{className:'roda'});let feito=false;
    const ordem=[0,1,2,3,4,5,6,-5,-4,-3,-2,-1];
    const bs=ordem.map((q,k)=>{
      const b=botao(tonalidade(q,'M').nome.replace(' maior',''),()=>{
        if(feito)return;feito=true;
        b.classList.add(q===e.q?'certa':'errada');bs[ordem.indexOf(e.q)].classList.add('certa');
        tocar(e.soar);c.fim(q===e.q,e.texto);
      });
      const a=k*Math.PI/6;b.style.left=50+41*Math.sin(a)+'%';b.style.top=50-41*Math.cos(a)+'%';return b;
    });
    roda.append(...bs,h('span',{},'maior'));
    c.por(e.visual,roda);
  }}
]});
telaInicial();
