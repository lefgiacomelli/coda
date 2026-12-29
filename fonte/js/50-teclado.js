// ---------- Teclado ----------
// Teclado de piano tocável. de/ate em MIDI (começa e termina em tecla branca).
function teclado({de=60,ate=76,aoTocar,marcas={}}={}){
  const preta=m=>[1,3,6,8,10].includes(mod(m,12));
  const brancas=[];for(let m=de;m<=ate;m++)if(!preta(m))brancas.push(m);
  const el=h('div',{className:'teclado'});
  const larg=100/brancas.length;
  const tecla=(m,cls,esq,w)=>{
    const b=h('button',{type:'button',className:cls,ariaLabel:comOitava(m)});
    b.dataset.midi=m;b.style.left=esq+'%';b.style.width=w+'%';
    if(marcas[m])b.classList.add('marcada');
    if(mod(m,12)===0)b.append(h('span',{},'Dó'+(Math.floor(m/12)-1)));
    b.addEventListener('pointerdown',ev=>{
      ev.preventDefault();acordar();nota(m,0,.6,.3);
      b.classList.add('apertada');setTimeout(()=>b.classList.remove('apertada'),160);
      aoTocar?.(m);
    });
    return b;
  };
  brancas.forEach((m,i)=>el.append(tecla(m,'branca',i*larg,larg)));
  brancas.forEach((m,i)=>{const p=m+1;if(p<=ate&&preta(p))el.append(tecla(p,'preta',(i+1)*larg-larg*.31,larg*.62))});
  return el;
}
