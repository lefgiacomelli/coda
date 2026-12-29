// ---------- Partitura (VexFlow) ----------
let vexPronto=null;
function carregarVex(){
  return vexPronto||(vexPronto=new Promise((ok,no)=>{
    const s=document.createElement('script');s.src='lib/vexflow-4.2.5.js';
    s.onload=()=>ok(window.Vex.Flow);s.onerror=()=>{vexPronto=null;s.remove();no(new Error('partitura não carregou'))};
    document.head.append(s);
  }));
}
// Desenha depois de carregar a biblioteca; devolve o contêiner na hora.
function comVex(desenhar,largura=340){
  const caixa=h('div',{className:'partitura'});
  caixa.pronto=carregarVex().then(V=>desenhar(V,caixa,largura)).catch(e=>{console.error(e);caixa.textContent='Não consegui desenhar a partitura. Confira a internet.'});
  return caixa;
}
function tela_svg(V,caixa,largura,altura){
  const r=new V.Renderer(caixa,V.Renderer.Backends.SVG);r.resize(largura,altura);
  const ctx=r.getContext();ctx.setFillStyle('currentColor');ctx.setStrokeStyle('currentColor');
  const el=caixa.querySelector('svg');
  el.setAttribute('viewBox',`0 0 ${largura} ${altura}`);el.style.width='100%';el.style.height='auto';el.style.maxWidth=largura*1.15+'px';
  el.setAttribute('role','img');
  return{ctx,el};
}
const chaveVex=(n,clave)=>`${'cdefgab'[n.l]}${n.a===1?'#':n.a===-1?'b':n.a===2?'##':n.a===-2?'bb':''}/${n.o+(clave==='tenor'?1:0)}`;

// Melodia ou acordes numa pauta. notas: [{n, d:'q'}] ou [{acorde:[n,...], d}]. cores: {indice: cor}.
// aoTocar(indice) torna cada nota tocável.
function pauta({notas,clave='treble',tom,cores={},aoTocar,largura=340}){
  return comVex((V,caixa,w)=>{
    const altura=150,{ctx,el}=tela_svg(V,caixa,w,altura);
    const pautaV=new V.Stave(4,22,w-8);
    pautaV.addClef(clave==='tenor'?'treble':clave,'default',clave==='tenor'?'8vb':undefined);
    if(tom)pautaV.addKeySignature(tom.vex);
    pautaV.setContext(ctx).draw();
    if(!notas.length)return; // só a armadura
    const claveV=clave==='bass'?'bass':'treble';
    const objs=notas.map((x,i)=>{
      const lista=x.acorde||[x.n];
      const s=new V.StaveNote({clef:claveV,keys:lista.map(n=>chaveVex(n,clave)),duration:x.d||'q',auto_stem:true});
      if(cores[i])s.setStyle({fillStyle:cores[i],strokeStyle:cores[i]});
      return s;
    });
    const voz=new V.Voice({num_beats:4,beat_value:4}).setMode(V.Voice.Mode.SOFT).addTickables(objs);
    V.Accidental.applyAccidentals([voz],tom?tom.vex:'C');
    const util=pautaV.getNoteEndX()-pautaV.getNoteStartX()-12;
    new V.Formatter().joinVoices([voz]).format([voz],util);
    voz.draw(ctx,pautaV);
    if(aoTocar){
      const xs=objs.map(o=>o.getAbsoluteX()+6);
      xs.forEach((x,i)=>{
        const de=i?(xs[i-1]+x)/2:x-18,ate=i<xs.length-1?(x+xs[i+1])/2:x+22;
        const r=svg('rect',{x:de,y:0,width:ate-de,height:altura,fill:'transparent',stroke:'none',class:'alvo','data-i':i});
        r.addEventListener('click',()=>aoTocar(i));el.append(r);
      });
    }
  },largura);
}
const TICKS={w:16,'h.':12,h:8,'q.':6,q:4,'8.':3,'8':2,'16':1};
// Ritmo: compassos = [[{d:'q', pausa, ligada}]]; ligada = ligada à figura seguinte. cores: {indice da figura: cor}.
function pautaRitmo({compassos,formula='4/4',cores={},largura=340}){
  return comVex((V,caixa,w)=>{
    const [num,den]=formula.split('/').map(Number);
    const porLinha=w<300||compassos.reduce((s,c)=>s+c.length,0)>12?1:2;
    const linhas=Math.ceil(compassos.length/porLinha),altura=linhas*90+4;
    const {ctx}=tela_svg(V,caixa,w,altura);
    const composto=den===8;
    let indice=0,anterior=null;const ligaduras=[];
    for(let l=0;l<linhas;l++){
      const desta=compassos.slice(l*porLinha,(l+1)*porLinha);
      const cab=l===0?46:14,util=(w-8-cab)/porLinha;
      let x=4;
      desta.forEach((figs,k)=>{
        const larg=util+(k===0?cab:0);
        const st=new V.Stave(x,l*90,larg,{});
        st.setConfigForLines([false,false,true,false,false].map(visible=>({visible})));
        if(k===0&&l===0)st.addTimeSignature(formula);
        if(l*porLinha+k===compassos.length-1)st.setEndBarType(V.Barline.type.END);
        st.setContext(ctx).draw();
        const objs=figs.map(f=>{
          const ponto=f.d.endsWith('.'),base=f.d.replace('.','');
          const s=new V.StaveNote({keys:['b/4'],duration:base+(f.pausa?'r':''),dots:ponto?1:0,stem_direction:1});
          if(ponto)V.Dot.buildAndAttach([s],{all:true});
          const cor=cores[indice++];if(cor)s.setStyle({fillStyle:cor,strokeStyle:cor});
          return s;
        });
        const voz=new V.Voice({num_beats:num,beat_value:den}).setStrict(false).addTickables(objs);
        const barras=V.Beam.generateBeams(objs,{groups:[composto?new V.Fraction(3,8):new V.Fraction(1,4)],stem_direction:1,beam_rests:false});
        new V.Formatter().joinVoices([voz]).format([voz],Math.max(40,st.getNoteEndX()-st.getNoteStartX()-12));
        voz.draw(ctx,st);barras.forEach(b=>b.setContext(ctx).draw());
        objs.forEach((s,i)=>{
          if(anterior){ligaduras.push({de:anterior,ate:s,quebra:anterior.linha!==l});anterior=null}
          s.linha=l;if(figs[i].ligada)anterior=s;
        });
        x+=larg;
      });
    }
    ligaduras.forEach(({de,ate,quebra})=>{
      const um=(a,b)=>new V.StaveTie({first_note:a,last_note:b,first_indices:[0],last_indices:[0]}).setContext(ctx).draw();
      if(quebra){um(de,null);um(null,ate)}else um(de,ate);
    });
  },largura);
}
