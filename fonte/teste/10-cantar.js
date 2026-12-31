// ---------- Cantar ----------
// Outra oitava: a afinação é medida sem ela, e o resultado avisa à parte.
const oitavaLivre=()=>guardado.ler('oitavaLivre',true);
const oitavasDe=(midis,hz,cents)=>Math.round((mediana(midis)-midiDeHz(hz)-cents/100)/12);
const quantas=o=>`${Math.abs(o)===1?'8ª':Math.abs(o)+' oitavas'} ${o>0?'acima':'abaixo'}`;
const selo8=texto=>h('span',{className:'oitava'+(oitavaLivre()?'':' fora')},texto);
// Uma nota a cantar: uníssono, intervalo ou a terça de um acorde.
function tarefaDeCanto(){
  const v=vozAtual();
  const [nome,semi,razao]=sortearNovo([['A mesma nota',0],['3ª maior acima',4],['5ª justa acima',7],['2ª maior abaixo',-2],['A terça do acorde',4,5/4]],'canto');
  const m=v.lo+3+rnd(Math.max(1,v.hi-v.lo-12));
  const alvo=razao?frequencia(m)*razao:frequencia(m+semi);
  const referencia=()=>{if(razao){tom(frequencia(m),0,2.4,.14);tom(frequencia(m)*1.5,0,2.4,.12);return 2.4}nota(m,0,1.6,.34);return 1.6};
  return{nome,alvo,m,referencia,tolerancia:razao?25:30,
    gabarito:()=>{if(razao){referencia();tom(alvo,0,2.4,.2)}else{nota(m,0,.9,.3);tom(alvo,1,1.4,.3)}}};
}
const CALIBRA=.6; // segundos medindo o ambiente antes de pedir a voz
const NAO_OUVI='Não ouvi sua voz. Cante mais perto do microfone.';
// Regra do projeto: o que se move na tela anima a 60 quadros por segundo; a medição da voz pode ser mais lenta.
function suave(c,aplicar){
  let alvo=0,v=0,antes=0;
  c.quadro(()=>{const a=performance.now(),dt=antes?Math.min(.05,(a-antes)/1000):0;antes=a;v+=(alvo-v)*(1-Math.exp(-dt/.05));aplicar(v)});
  return{ir:x=>alvo=x,pular:x=>{alvo=v=x;aplicar(x)}};
}
// Toca com o microfone desligado e religa depois. Devolve falso se o exemplo saiu da tela.
async function tocarSemMic(c,f){
  fecharMic();renovarSom();acordar();parar();
  await new Promise(ok=>setTimeout(ok,(f()+.15)*1000));if(!c.vivo()||c.feito)return false;
  await abrirMic();if(!c.vivo()){fecharMic();return false}
  return true;
}
// Toca a referência com o microfone desligado (o iPhone abaixa o som enquanto ele está ligado) e só depois ouve.
// visual.medir({m, t, parte, pontos, alvo}) a cada leitura.
function cantarUma(c,tarefa,visual,fim){
  const dica=h('p',{className:'dica'}),erro=h('p',{className:'erro'});let relogio=null,vez=0;
  const microfone=h('button',{type:'button',className:'bola-mic',onclick:()=>comecar()},iconeMic(),h('span',{},'Ouvir e cantar'));
  const repetir=botao('▶  Repetir a nota base',async()=>{
    const v=++vez;clearInterval(relogio);repetir.disabled=true;dica.textContent='Ouça…';microfone.classList.remove('ouvindo');
    try{if(!await tocarSemMic(c,tarefa.referencia)||v!==vez)return}catch(e){console.error(e);erro.textContent=erroDoMic(e);return}
    repetir.disabled=false;ouvir();
  },'ouvir repetir');repetir.hidden=true;
  let filtro=null;
  async function comecar(){
    const v=++vez;microfone.disabled=true;erro.textContent='';clearInterval(relogio);
    acordar();parar();
    try{
      await abrirMic();fecharMic();if(!c.vivo()||v!==vez)return;
      dica.textContent='Ouça…';acordar();
      const dur=tarefa.referencia();
      await new Promise(ok=>setTimeout(ok,(dur+.15)*1000));if(!c.vivo()||v!==vez)return;
      await abrirMic();if(!c.vivo())return fecharMic();
    }catch(e){console.error(e);erro.textContent=erroDoMic(e);microfone.disabled=false;return}
    ouvir();
  }
  function ouvir(){
    const alvo=midiDeHz(tarefa.alvo),precisa=2,pontos=[];let voz=[],cantado=0,antes=0,silencio=0;
    const desde=performance.now()/1000+.1,vale=desde+(filtro?0:CALIBRA);let espera=0;dica.textContent=filtro?'Cante e segure':'Silêncio…';
    filtro||=filtroDeVoz();repetir.hidden=false;visual.medir({m:null,t:desde,parte:0,pontos,alvo});
    relogio=c.cada(45,()=>{
      const t=performance.now()/1000;if(!mic||t<desde)return;
      const passo=antes?Math.min(t-antes,.15):0;antes=t;
      const leitura=mic.ler();
      if(t<vale){filtro.calibrar(leitura);return}
      if(!microfone.classList.contains('ouvindo')){microfone.classList.add('ouvindo');dica.textContent='Cante e segure'}
      const m=filtro.ouvir(leitura);espera+=passo;
      // Sem voz por muito tempo: para, sem dar nota.
      if(espera>12){clearInterval(relogio);fecharMic();microfone.hidden=repetir.hidden=true;dica.textContent='';return c.fim(null,NAO_OUVI)}
      pontos.push({t,m});if(pontos.length>400)pontos.shift();
      if(m==null){
        silencio+=passo;
        if(silencio>1.2&&cantado){voz=[];cantado=0;dica.textContent='Cante de novo'}
      }else{silencio=0;cantado+=passo;voz.push({t:cantado,m})}
      visual.medir({m,t,parte:Math.min(1,cantado/precisa),pontos,alvo});
      if(cantado<precisa)return;
      // Vale a média do trecho final; o ataque fica de fora.
      const trecho=voz.filter(p=>p.t>cantado*.4).map(p=>p.m),r=avaliarTrecho(trecho,tarefa.alvo);
      if(r.firmeza<.65){voz=[];cantado=0;dica.textContent='Segure uma nota só';return}
      clearInterval(relogio);fecharMic();microfone.hidden=repetir.hidden=true;dica.textContent='';
      const cents=Math.round(r.cents),oit=oitavasDe(trecho,tarefa.alvo,r.cents);
      const afinado=Math.abs(cents)<=tarefa.tolerancia,certo=afinado&&(!oit||oitavaLivre());
      fim(certo,cents);
      const frase=afinado&&!certo?'Nota certa, oitava errada.':certo?(Math.abs(cents)<8?'No centro.':`Afinado, ${Math.abs(cents)} cents ${cents>0?'acima':'abaixo'}.`):`${Math.abs(cents)} cents ${cents>0?'alto':'baixo'}.`;
      c.fim(certo,frase,!!oit&&selo8(quantas(oit)),regua(cents,tarefa.tolerancia),botaoTocar(tarefa.referencia,'Ouvir a nota base'),botaoTocar(tarefa.gabarito,'Ouvir a resposta'));
    });
  }
  return[microfone,dica,repetir,erro];
}
// Régua de cents: onde ficou a média em relação à nota.
function regua(cents,tol){
  const x=v=>50+Math.max(-100,Math.min(100,v))/2+'%';
  const faixa=h('i',{className:'faixa'}),ponto=h('i',{className:'ponto'});
  faixa.style.left=x(-tol);faixa.style.width=tol+'%';ponto.style.left=x(cents);
  return h('div',{className:'regua'},faixa,h('i',{className:'meio-r'}),ponto,h('span',{},'baixo'),h('span',{},'alto'));
}
const titulao=(t,sub)=>h('div',{className:'titulao'},h('b',{},t),sub&&h('small',{},sub));

function anel(){
  const R=88,C=2*Math.PI*R,arco=svg('circle',{cx:100,cy:100,r:R,class:'arco','stroke-dasharray':C,'stroke-dashoffset':C});
  const el=h('div',{className:'anel'},svg('svg',{viewBox:'0 0 200 200'},svg('circle',{cx:100,cy:100,r:R,class:'trilho-a'}),arco));
  return{el,encher:p=>arco.setAttribute('stroke-dashoffset',C*(1-p))};
}

BANCADA.push({id:'cantar',cat:'melodia',icone:'cantar',nome:'Cante a nota',junta:'mesma nota · intervalo · completar o acorde',variantes:[
  {nome:'Às cegas',dica:'Só o anel enche. A altura aparece no fim.',montar(c){
    const t=tarefaDeCanto(),a=anel(),enche=suave(c,a.encher);
    const partes=cantarUma(c,t,{medir:({parte})=>enche.ir(parte)},certo=>{enche.pular(1);a.el.append(h('b',{className:'no-anel '+(certo?'bom':'ruim')},certo?'✓':'✗'))});
    a.el.append(partes[0]);c.por(titulao(t.nome),a.el,partes.slice(1));
  }},
  {nome:'Bolinha',fora:true,dica:'A bolinha é a sua voz. Leve até a faixa verde.',montar(c){
    const t=tarefaDeCanto(),bolinha=h('i',{className:'bolinha',hidden:true}),faixa=h('i',{className:'faixa'}),cheio=h('i'),ultimos=[];
    // Escala: ±2 semitons de cima a baixo.
    faixa.style.top=50-t.tolerancia/4+'%';faixa.style.height=t.tolerancia/2+'%';
    const poco=h('div',{className:'poco'},faixa,bolinha,h('span',{},'alto'),h('span',{},'baixo'));
    const altura=suave(c,v=>bolinha.style.top=v+'%'),enche=suave(c,v=>cheio.style.height=v*100+'%');altura.pular(50);
    const visual={medir({m,parte,alvo}){
      enche.ir(parte);
      if(m==null){bolinha.classList.add('apagada');return}
      let d=(m-alvo)*100;d-=1200*Math.round(d/1200);
      ultimos.push(d);if(ultimos.length>7)ultimos.shift();
      const s=mediana(ultimos);
      bolinha.hidden=false;bolinha.classList.remove('apagada');
      bolinha.classList.toggle('dentro',Math.abs(s)<=t.tolerancia);
      bolinha.textContent=s>200?'↑':s<-200?'↓':'';
      altura.ir(50-Math.max(-200,Math.min(200,s))/4.4);
    }};
    const partes=cantarUma(c,t,visual,()=>{});
    c.por(titulao(t.nome),h('div',{className:'dois'},poco,h('div',{className:'coluna'},cheio)),partes);
  }},
  {nome:'Rastro',fora:true,dica:'O desenho da sua voz no tempo, com a faixa da nota.',montar(c){
    const t=tarefaDeCanto(),g=graficoDeAltura({segundos:4,meia:2}),cheio=h('i');g.el.classList.add('alto');
    const enche=suave(c,v=>cheio.style.width=v*100+'%');let dados=null;
    // O gráfico redesenha a cada quadro enquanto o microfone está aberto.
    c.quadro(()=>{if(dados&&mic)g.desenhar(dados.pontos,performance.now()/1000,{alvo:dados.alvo,tolerancia:t.tolerancia})});
    const partes=cantarUma(c,t,{medir(d){dados=d;enche.ir(d.parte)}},()=>enche.pular(1));
    c.por(titulao(t.nome),g.el,h('div',{className:'sustento'},cheio),partes);
    c.depois(.05,()=>g.desenhar([],0,{alvo:midiDeHz(t.alvo),tolerancia:t.tolerancia}));
  }}
]});

// ---------- Solfejo ----------
function melodiaDeSolfejo(){
  const v=vozAtual(),tonal=tonalidade(sortear([0,1,-1]),'M'),mel=melodiaEscrita(tonal,v.clave,{notas:4,saltos:[-2,-1,1,2]},v.canta);
  const t=tonicaDe(tonal,mel);
  return{v,tonal,mel,midis:mel.map(midiDe),
    referencia:()=>depoisDaCadencia(t,'M',d=>{nota(midiDe(mel[0]),d,1,.36);return 1}),
    gabarito:()=>tocarNotas(mel)};
}
// notas: [{afinada, oit}]
const notaVale=x=>x.afinada&&(!x.oit||oitavaLivre());
function veredito(notas){
  const n=notas.filter(notaVale).length,fora=notas.filter(x=>x.oit),igual=fora.length===notas.length&&fora.every(x=>x.oit===fora[0].oit);
  return[n===notas.length,`${n} de ${notas.length} notas certas.`,!!fora.length&&selo8(igual?'Tudo '+quantas(fora[0].oit):`${fora.length} ${fora.length>1?'notas':'nota'} em outra oitava`)];
}

BANCADA.push({id:'solfejo',cat:'melodia',icone:'solfejo',nome:'Solfejo',junta:'cantar lendo a partitura',variantes:[
  {nome:'Nota a nota',dica:'Sem pressa: cada nota espera você.',montar(c){
    const s=melodiaDeSolfejo(),certas=[],lugar=h('div'),cheio=h('i'),dica=h('p',{className:'dica'}),erro=h('p',{className:'erro'});
    let i=0;
    const desenhar=()=>lugar.replaceChildren(pauta({notas:s.mel.map(n=>({n})),clave:s.v.clave,tom:s.tonal,
      cores:Object.fromEntries(s.mel.map((_,k)=>[k,k<i?(notaVale(certas[k])?'var(--certo)':'var(--errado)'):k===i?'var(--destaque)':null]))}));
    desenhar();
    const enche=suave(c,v=>cheio.style.width=v*100+'%');let recomecar=()=>{};
    const repetir=botao('▶  Repetir o tom e a 1ª nota',async()=>{
      repetir.disabled=true;dica.textContent='Ouça o tom…';
      try{if(!await tocarSemMic(c,s.referencia))return}catch(e){console.error(e);erro.textContent=erroDoMic(e);return}
      recomecar();repetir.disabled=false;
    },'ouvir repetir');repetir.hidden=true;
    const b=h('button',{type:'button',className:'bola-mic'},iconeMic(),h('span',{},'Ouvir e cantar'));
    b.onclick=async()=>{
      b.disabled=true;erro.textContent='';acordar();parar();
      try{
        await abrirMic();fecharMic();if(!c.vivo())return;
        dica.textContent='Ouça o tom…';acordar();
        await new Promise(ok=>setTimeout(ok,(s.referencia()+.15)*1000));if(!c.vivo())return;
        await abrirMic();if(!c.vivo())return fecharMic();
      }catch(e){console.error(e);erro.textContent=erroDoMic(e);b.disabled=false;return}
      b.hidden=true;repetir.hidden=false;
      let voz=[],antes=0,desde=performance.now()/1000,anterior=null,mudo=0;const filtro=filtroDeVoz(),vale=desde+CALIBRA;dica.textContent='Silêncio…';
      recomecar=()=>{voz=[];antes=0;anterior=null;mudo=0;enche.pular(0)};
      const relogio=c.cada(45,()=>{
        const t=performance.now()/1000;if(!mic||t<desde)return;
        const passo=antes?Math.min(t-antes,.15):0;antes=t;
        const leitura=mic.ler();
        if(t<vale){filtro.calibrar(leitura);return}
        dica.textContent='Cante a nota destacada';
        const m=filtro.ouvir(leitura),hz=m==null?null:frequencia(m);
        mudo=m==null?mudo+passo:0;
        if(mudo>8){clearInterval(relogio);fecharMic();repetir.hidden=true;dica.textContent='';return c.fim(null,NAO_OUVI)}
        // A nota seguinte só conta depois de a voz mudar ou parar.
        if(anterior!=null){if(m!=null&&Math.abs(desvioDe(hz,frequencia(anterior)))<=80&&t<desde+1)return;anterior=null}
        if(m==null)return;
        voz.push({t:(voz.at(-1)?.t||0)+passo,m});
        const feito=voz.at(-1).t/1.1;enche.ir(Math.min(1,feito));
        if(feito<1)return;
        const trecho=voz.filter(p=>p.t>.45).map(p=>p.m),r=avaliarTrecho(trecho,frequencia(s.midis[i]));
        certas.push({afinada:Math.abs(r.cents)<=40,oit:oitavasDe(trecho,frequencia(s.midis[i]),r.cents)});anterior=mediaAparada(trecho);voz=[];enche.pular(0);i++;desde=t+.25;antes=0;desenhar();
        if(i<s.mel.length)return;
        clearInterval(relogio);fecharMic();repetir.hidden=true;dica.textContent='';
        const[ok,texto,selo]=veredito(certas);c.fim(ok,texto,selo,botaoTocar(s.gabarito,'Ouvir a melodia'));
      });
    };
    c.por(lugar,h('div',{className:'sustento'},cheio),dica,b,repetir,erro);
  }},
  {nome:'Karaokê',fora:true,dica:'As notas correm no tempo. Cante quando a linha passar.',montar(c){
    const s=melodiaDeSolfejo(),dur=1.2,total=dur*s.midis.length,tela=h('canvas',{className:'grafico-altura alto'}),dica=h('p',{className:'dica'}),erro=h('p',{className:'erro'});
    const lo=Math.min(...s.midis)-2,hi=Math.max(...s.midis)+2,pontos=[];let inicio=null,certas=null;
    function desenhar(agora){
      const L=tela.clientWidth,A=tela.clientHeight,r=devicePixelRatio||1;if(!L)return;
      if(tela.width!==Math.round(L*r)){tela.width=Math.round(L*r);tela.height=Math.round(A*r)}
      const g=tela.getContext('2d'),css=getComputedStyle(tela),cor=n=>css.getPropertyValue(n).trim();
      g.setTransform(r,0,0,r,0,0);g.clearRect(0,0,L,A);
      const x=t=>12+(L-24)*t/total,y=m=>A-14-(A-28)*(m-lo)/(hi-lo);
      g.font='bold 15px system-ui';g.textBaseline='bottom';
      s.midis.forEach((m,i)=>{
        g.fillStyle=cor(certas?(notaVale(certas[i])?'--certo':'--errado'):'--destaque');g.globalAlpha=certas?.55:.35;
        g.beginPath();g.roundRect(x(i*dur)+2,y(m)-9,x(dur)-x(0)-4,18,9);g.fill();
        g.globalAlpha=1;g.fillStyle=cor('--ink');g.fillText(nomeDe(s.mel[i]),x(i*dur)+6,y(m)-11);
      });
      g.fillStyle=cor('--ink');
      for(const p of pontos){
        const alvo=s.midis[Math.min(s.midis.length-1,Math.floor(p.t/dur))],m=p.m-12*Math.round((p.m-alvo)/12);
        g.beginPath();g.arc(x(p.t),Math.max(4,Math.min(A-4,y(m))),2.6,0,7);g.fill();
      }
      if(agora!=null&&!certas){g.strokeStyle=cor('--ink');g.lineWidth=2;g.beginPath();g.moveTo(x(Math.max(0,Math.min(total,agora))),0);g.lineTo(x(Math.max(0,Math.min(total,agora))),A);g.stroke()}
    }
    let filtro,pausa=false,ultima=0;
    const comecarContagem=()=>{pontos.length=0;filtro=filtroDeVoz();inicio=performance.now()/1000+2.4};
    const repetir=botao('▶  Repetir o tom e a 1ª nota',async()=>{
      pausa=true;repetir.disabled=true;dica.textContent='Ouça o tom…';
      try{if(!await tocarSemMic(c,s.referencia))return}catch(e){console.error(e);erro.textContent=erroDoMic(e);return}
      comecarContagem();pausa=false;repetir.disabled=false;
    },'ouvir repetir');repetir.hidden=true;
    const b=h('button',{type:'button',className:'bola-mic'},iconeMic(),h('span',{},'Ouvir e cantar'));
    b.onclick=async()=>{
      b.disabled=true;erro.textContent='';acordar();parar();
      try{
        await abrirMic();fecharMic();if(!c.vivo())return;
        dica.textContent='Ouça o tom…';acordar();
        await new Promise(ok=>setTimeout(ok,(s.referencia()+.15)*1000));if(!c.vivo())return;
        await abrirMic();if(!c.vivo())return fecharMic();
      }catch(e){console.error(e);erro.textContent=erroDoMic(e);b.disabled=false;return}
      b.hidden=true;repetir.hidden=false;comecarContagem();
      c.quadro(()=>{
        if(certas)return false;
        if(pausa)return;
        const agora=performance.now()/1000-inicio;
        dica.textContent=agora<0?'Silêncio… '+Math.ceil(agora/-.8):'Cante';
        if(mic&&performance.now()-ultima>=45){ultima=performance.now();
          const leitura=mic.ler();
          // A contagem serve para medir o ambiente.
          if(agora<-.3){if(agora>-2)filtro.calibrar(leitura)}
          else{const m=filtro.ouvir(leitura);if(m!=null&&agora>=0)pontos.push({t:agora,m})}
        }
        desenhar(agora);
        if(agora<total+.3)return;
        fecharMic();repetir.hidden=true;dica.textContent='';
        certas=s.midis.map((m,i)=>{
          // Meio de cada nota, contando um pequeno atraso da voz.
          const v=pontos.filter(p=>p.t>i*dur+.4&&p.t<(i+1)*dur+.1).map(p=>p.m);
          if(v.length<5)return{afinada:false,oit:0};const a=avaliarTrecho(v,frequencia(m));return{afinada:Math.abs(a.cents)<=40&&a.firmeza>=.5,oit:oitavasDe(v,frequencia(m),a.cents)};
        });
        desenhar();if(pontos.length<8)return c.fim(null,NAO_OUVI);
        const[ok,texto,selo]=veredito(certas);c.fim(ok,texto,selo,botaoTocar(s.gabarito,'Ouvir a melodia'));
      });
    };
    c.por(tela,dica,b,repetir,erro);c.depois(.05,()=>desenhar());
  }}
]});
