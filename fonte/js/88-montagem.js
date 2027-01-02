// ---------- Partitura montada no aparelho ----------
// A peça é um texto leve ("coda 1", feito por ferramentas/converter.py) e o desenho é feito aqui, pelo
// Verovio (lib/, fonte musical Leipzig embutida). Daqui sai um SVG com as mesmas marcas do SVG pronto
// (g.n, g.s, g.pauta, data-partes), então o cursor, o som e a voz de 87-repertorio.js valem para os dois.
//
// Formato: cabeçalho "chave valor" (titulo, idioma, partes, tom, tom@t, formula@t, andamento@t, texto@t; t em
// semínimas), "compassos" (duração de cada um em semínimas, seguida da barra), e por voz (M S C T B) uma
// linha de notas "M: compasso | compasso" em notação do LilyPond (c' = dó central; x = sem haste; s*n =
// silêncio de n semínimas; - = voz ausente) e uma de letra "m: sí- la- ba _" (uma ficha por nota; _ = sem
// sílaba; + = espaço; {1.} = número da estrofe). Pronúncia (X-SAMPA): linhas "sm:", "ss:"... ficha a ficha
// com as da letra (+ = espaço); cada sílaba sai com data-f. converter.py as gera a partir das letras ...Fon.
const VOZ_DA_SIGLA={M:'melodia',S:'soprano',C:'contralto',T:'tenor',B:'baixo'};
const CLAVES={melodia:'clef.shape="G" clef.line="2"',soprano:'clef.shape="G" clef.line="2"',contralto:'clef.shape="G" clef.line="2"',
  tenor:'clef.shape="G" clef.line="2" clef.dis="8" clef.dis.place="below"',baixo:'clef.shape="F" clef.line="4"'};
const DEGRAUS='cdefgab',SEMITONS=[0,2,4,5,7,9,11];

const emQuartos=t=>{const[a,b]=String(t).split('/');return a/(b||1)};
const xml=t=>String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');

function lerPeca(texto){
  const p={partes:'',tom:[[0,0]],formula:[],andamento:[],textos:[],idioma:'',compassos:[],vozes:{},letras:{},fala:{}};
  for(const linha of texto.split('\n')){
    if(!linha||linha==='coda 1')continue;
    const nota=linha.match(/^([MSCTB]): (.*)$/),letra=linha.match(/^([msctb]): (.*)$/);
    if(nota){p.vozes[VOZ_DA_SIGLA[nota[1]]]=nota[2].split(' | ');continue}
    if(letra){p.letras[VOZ_DA_SIGLA[letra[1].toUpperCase()]]=letra[2].split(' ');continue}
    const fala=linha.match(/^s([msctb]): (.*)$/);
    if(fala){p.fala[VOZ_DA_SIGLA[fala[1].toUpperCase()]]=fala[2].split(' ');continue}
    const m=linha.match(/^([a-z]+)(?:@([\d/]+))? ?(.*)$/);if(!m)continue;
    const[,chave,quando,valor]=m,t=quando?emQuartos(quando):0;
    if(chave==='partes'||chave==='idioma')p[chave]=valor;
    else if(chave==='tom'){if(t)p.tom.push([t,+valor]);else p.tom[0]=[0,+valor]}
    else if(chave==='formula')p.formula.push([t,valor]);
    else if(chave==='andamento'){const[bpm,...resto]=valor.split(' ');p.andamento.push([t,emQuartos(bpm),resto.join(' ')])}
    else if(chave==='texto')p.textos.push([t,valor]);
    else if(chave==='compassos'){
      let inicio=0;
      for(const ficha of valor.split(' ')){const[,d,barra]=ficha.match(/^([\d/]+)(.*)$/),dur=emQuartos(d);p.compassos.push({t:inicio,d:dur,barra});inicio+=dur}
    }
  }
  if(!p.compassos.length||!Object.keys(p.vozes).length)throw new Error('peça vazia');
  return p;
}

// As fichas de cada voz viram eventos com momento, duração e altura.
function lerVoz(compassos,medidas){
  let dur=null;
  return compassos.map((texto,i)=>{
    const comp=medidas[i],eventos=[];let t=comp.t;
    if(texto==='-')return eventos;
    for(const ficha of texto.match(/<[a-g][^>]*>\S*|\S+/g)){
      if(ficha.startsWith('s*')){t+=emQuartos(ficha.slice(2));continue}
      const m=ficha.match(/^(<[^>]+>|(?:[a-g](?:isis|eses|is|es)?(?:'+|,+)?)|r|R|s)(\\breve|\\longa|\d+)?(\.*)(\*\d+(?:\/\d+)?)?(x?)(.*)$/);
      if(!m)throw new Error('ficha: '+ficha);
      const[,alvo,base,pontos,escala,semHaste,resto]=m;
      if(alvo==='R'){eventos.push({tipo:'R',t,d:comp.d});t+=comp.d;continue}
      if(base)dur={base,pontos:pontos.length,escala:escala?emQuartos(escala.slice(1)):1};
      const valor=dur.base==='\\breve'?8:dur.base==='\\longa'?16:4/+dur.base;
      const d=valor*(2-1/2**dur.pontos)*dur.escala;
      const marcas=resto.match(/~|\(|\)|\[|\]|,|!<|!>|<|>|\\[a-z]+|-[a-z]+/g)||[];
      if(alvo==='s'){t+=d;continue}
      const ev={tipo:alvo==='r'?'r':'n',t,d,base:dur.base,pontos:dur.pontos,escala:dur.escala,semHaste:!!semHaste,marcas};
      if(ev.tipo==='n')ev.notas=(alvo.startsWith('<')?alvo.slice(1,-1).split(' '):[alvo]).map(n=>{
        const[,grau,alt,oit]=n.match(/^([a-g])(isis|eses|is|es)?([',]*)$/);
        const oitava=3+[...oit].reduce((s,c)=>s+(c==="'"?1:-1),0),semitons={isis:2,is:1,es:-1,eses:-2}[alt]||0,k=DEGRAUS.indexOf(grau);
        return{grau,k,semitons,oitava,midi:12*(oitava+1)+SEMITONS[k]+semitons};
      });
      eventos.push(ev);t+=d;
    }
    return eventos;
  });
}

// Quais pautas aparecem em cada compasso: o uníssono sozinho ou as do coro, nunca tudo junto
// (só se cantarem de fato no mesmo compasso). Compassos iguais seguidos formam um trecho.
function trechos(peca,vozes){
  const nomes=Object.keys(peca.vozes),coro=nomes.filter(v=>v!=='melodia');
  const canta=(v,i)=>vozes[v][i].some(e=>e.tipo==='n'),presente=(v,i)=>vozes[v][i].length>0;
  const grupos=peca.compassos.map((c,i)=>{
    const m=nomes.includes('melodia')&&canta('melodia',i),s=coro.some(v=>canta(v,i));
    if(m&&s)return'todas';if(s)return'coro';if(m)return'melodia';
    const pm=nomes.includes('melodia')&&presente('melodia',i),ps=coro.some(v=>presente(v,i));
    return ps&&!pm?'coro':pm&&!ps?'melodia':'';
  });
  // compassos só de pausa seguem o vizinho
  for(let i=1;i<grupos.length;i++)grupos[i]||=grupos[i-1];
  for(let i=grupos.length-2;i>=0;i--)grupos[i]||=grupos[i+1];
  const lista=[];
  grupos.forEach((g,i)=>{
    const ultimo=lista[lista.length-1];
    if(ultimo&&ultimo.grupo===g)ultimo.ate=i+1;
    else lista.push({grupo:g,de:i,ate:i+1,vozes:g==='melodia'?['melodia']:g==='coro'?coro:nomes});
  });
  return lista;
}

const vigente=(lista,t)=>{let v=null;for(const x of lista)if(x[0]<=t+1e-6)v=x;return v};
const armadura=q=>Array.from({length:7},(_,k)=>{const ordem=q>0?'fcgdaeb':'beadgcf',i=ordem.indexOf(DEGRAUS[k]);return i<Math.abs(q)?Math.sign(q):0});
const chaveXml=q=>`key.sig="${q?Math.abs(q)+(q>0?'s':'f'):'0'}"`;
const formulaXml=f=>{if(!f)return'';const[,n,d,c]=f.match(/^(\d+)\/(\d+)(C?)$/);return`meter.count="${n}" meter.unit="${d}"`+(c?` meter.sym="${n==='2'?'cut':'common'}"`:'')};
const BARRAS={'||':'dbl','|.':'end','':'single'};
const ALTERA={'-2':'ff','-1':'f','0':'n','1':'s','2':'ss'};

// Um trecho em MEI. "nota" recebe cada cabeça desenhada, para as marcas do app.
function meiDoTrecho(peca,vozes,trecho,silabas,anotar){
  const{de,ate}=trecho,t0=peca.compassos[de].t;
  const tom=vigente(peca.tom,t0)[1],formula=vigente(peca.formula,t0)?.[1];
  const pautas=trecho.vozes.map((v,i)=>`<staffDef xml:id="d-${v}-${de}" n="${i+1}" lines="5" ${CLAVES[v]}/>`).join('');
  let tomAtual=tom,formulaAtual=formula;
  const medidas=[]; // cada compasso; ligaduras e forquilhas ficam no compasso em que começam
  const abertas={}; // ligaduras de valor, de expressão e forquilhas abertas, por voz
  for(let i=de;i<ate;i++){
    const comp=peca.compassos[i],medida={antes:'',soltos:[]},soltos=medida.soltos,m=i-de;
    medidas.push(medida);
    const novoTom=vigente(peca.tom,comp.t)[1],novaFormula=vigente(peca.formula,comp.t)?.[1];
    if(novoTom!==tomAtual||novaFormula!==formulaAtual){
      medida.antes=`<scoreDef ${novoTom!==tomAtual?chaveXml(novoTom):''} ${novaFormula!==formulaAtual?formulaXml(novaFormula):''}/>`;
      tomAtual=novoTom;formulaAtual=novaFormula;
    }
    let camadas='';
    trecho.vozes.forEach((v,ip)=>{
      const n=ip+1,a=abertas[v]||={valor:{},arco:[],forquilha:null};
      const estado=new Map(); // acidentes já escritos neste compasso, por grau e oitava
      const daArmadura=armadura(tomAtual);
      let dentro='',pos=comp.t,vigaAberta=false,tercina=0;
      const pular=ate=>{if(ate>pos+1e-6){dentro+=`<space dur.ppq="${Math.round((ate-pos)*48)}" dur="${duracaoMaisProxima(ate-pos)}"/>`;pos=ate}};
      vozes[v][i].forEach((ev,j)=>{
        const id=`${ev.tipo}-${v}-${i}-${j}`;
        pular(ev.t);
        if(ev.tipo==='R'){dentro+=`<mRest xml:id="${id}"/>`;pos=ev.t+ev.d;return}
        const dur=ev.base==='\\breve'?'breve':ev.base==='\\longa'?'long':ev.base;
        const comum=`dur="${dur}"${ev.pontos?` dots="${ev.pontos}"`:''}`;
        const ehTercina=Math.abs(ev.escala-2/3)<1e-3;
        if(ehTercina&&!tercina){dentro+='<tuplet num="3" numbase="2" bracket.visible="true">';tercina=3*ev.d}
        if(ev.marcas.includes('[')){dentro+='<beam>';vigaAberta=true}
        if(ev.tipo==='r')dentro+=`<rest xml:id="${id}" ${comum}/>`;
        else{
          const cabecas=ev.notas.map((nt,h)=>{
            const chave=nt.grau+nt.oitava,antes=estado.has(chave)?estado.get(chave):daArmadura[nt.k],presa=a.valor[nt.midi];
            let acidente='';
            if(nt.semitons!==antes&&!presa)acidente=` accid="${ALTERA[nt.semitons]}"`;
            else if(nt.semitons)acidente=` accid.ges="${ALTERA[nt.semitons]}"`;
            estado.set(chave,nt.semitons);
            const nid=`${id}-${h}`;
            if(presa){medidas[presa.m].soltos.push(`<tie startid="#${presa.id}" endid="#${nid}"/>`);delete a.valor[nt.midi]}
            if(ev.marcas.includes('~'))a.valor[nt.midi]={id:nid,m};
            anotar(nid,{v,t:ev.t,d:ev.d,m:nt.midi,liga:!!presa});
            return{nid,xml:`pname="${nt.grau}" oct="${nt.oitava}"${acidente}`};
          });
          const artic=ev.marcas.filter(x=>x[0]==='-').map(x=>({'-staccato':'stacc','-tenuto':'ten','-accent':'acc','-marcato':'marc'})[x]).filter(Boolean);
          const haste=ev.semHaste?' stem.visible="false"':'';
          const dentroDaNota=artic.map(x=>`<artic artic="${x}"/>`).join('')+(silabas.get(v)?.get(ev.t)||'');
          if(cabecas.length===1)dentro+=`<note xml:id="${cabecas[0].nid}" ${cabecas[0].xml} ${comum}${haste}>${dentroDaNota}</note>`;
          else dentro+=`<chord ${comum}${haste}>${cabecas.map(c=>`<note xml:id="${c.nid}" ${c.xml}/>`).join('')}${dentroDaNota}</chord>`;
          const primeira=cabecas[0].nid;
          for(const x of ev.marcas){
            if(x==='(')a.arco.push({id:primeira,m});
            else if(x===')'&&a.arco.length){const de=a.arco.pop();medidas[de.m].soltos.push(`<slur startid="#${de.id}" endid="#${primeira}"/>`)}
            else if(x==='<'||x==='>')a.forquilha={id:primeira,form:x==='<'?'cres':'dim',m,n};
            else if((x==='!<'||x==='!>'||x[0]==='\\')&&a.forquilha){
              medidas[a.forquilha.m].soltos.push(`<hairpin form="${a.forquilha.form}" staff="${n}" startid="#${a.forquilha.id}" endid="#${primeira}" place="above"/>`);a.forquilha=null;
            }
            if(x[0]==='\\')soltos.push(`<dynam staff="${n}" startid="#${primeira}" place="above">${xml(x.slice(1))}</dynam>`);
            if(x===','||x==='\\breathe')soltos.push(`<breath startid="#${primeira}" place="above"/>`);
            if(x==='-fermata')soltos.push(`<fermata startid="#${primeira}"/>`);
          }
        }
        if(vigaAberta&&ev.marcas.includes(']')){dentro+='</beam>';vigaAberta=false}
        if(tercina){tercina-=ev.d;if(tercina<.01){dentro+='</tuplet>';tercina=0}}
        pos=ev.t+ev.d;
      });
      if(vigaAberta)dentro+='</beam>';
      if(tercina)dentro+='</tuplet>';
      camadas+=`<staff xml:id="p-${v}-${i}" n="${n}"><layer n="1">${dentro}</layer></staff>`;
    });
    // andamento e indicações (Fine, D.C., salmo) sobre a primeira pauta do trecho
    const noCompasso=x=>x[0]>=comp.t-1e-6&&x[0]<comp.t+comp.d-1e-6;
    const onde=t=>`staff="1" tstamp="${1+(t-comp.t)}" place="above"`;
    for(const[t,,nome]of peca.andamento.filter(noCompasso))if(nome)soltos.push(`<tempo ${onde(t)}>${xml(nome)}</tempo>`);
    for(const[t,nome]of peca.textos.filter(noCompasso))soltos.push(`<dir ${onde(t)}>${xml(nome)}</dir>`);
    medida.xml=`<measure n="${i+1}" metcon="false" right="${BARRAS[comp.barra]||'single'}">${camadas}`;
  }
  const corpo=medidas.map(m=>m.antes+m.xml+m.soltos.join('')+'</measure>').join('');
  const grupo=trecho.vozes.length>1?`<staffGrp symbol="bracket">${pautas}</staffGrp>`:pautas;
  return`<?xml version="1.0" encoding="UTF-8"?><mei xmlns="http://www.music-encoding.org/ns/mei" meiversion="5.0"><music><body><mdiv><score>`
    +`<scoreDef ${chaveXml(tom)} ${formulaXml(formula)}><staffGrp>${grupo}</staffGrp></scoreDef><section>${corpo}</section></score></mdiv></body></music></mei>`;
}
const duracaoMaisProxima=d=>d>=8?'breve':d>=4?'1':d>=2?'2':d>=1?'4':d>=.5?'8':'16';

// A letra de cada voz, já posta na nota em que entra: voz -> momento -> <verse>.
function distribuirLetra(peca,vozes,anotarSilaba){
  const porVoz=new Map();
  for(const[v,fichas]of Object.entries(peca.letras)){
    const mapa=new Map();let i=0,continua=false;
    for(const ev of vozes[v].flat()){
      if(ev.tipo!=='n')continue;
      const ficha=fichas[i++];if(!ficha||ficha==='_')continue;
      const[,estrofe,miolo]=ficha.match(/^(?:\{([^}]*)\})?(.*)$/);
      const hifen=miolo.length>1&&miolo.endsWith('-'),texto=(hifen?miolo.slice(0,-1):miolo).replace(/\+/g,' ').replace(/~/g,'‿');
      const id=`s-${v}-${i}`;
      const posicao=continua?(hifen?'m':'t'):(hifen?'i':'s');
      mapa.set(ev.t,`<verse n="1">${estrofe?`<label>${xml(estrofe)}</label>`:''}<syl xml:id="${id}" wordpos="${posicao}"${hifen?' con="d"':''}>${xml(texto)}</syl></verse>`);
      anotarSilaba(id,{v,t:ev.t,x:texto.replace(/‿/g,'~'),h:hifen,f:peca.fala[v]?.[i-1]?.replace(/\+/g,' ')});
      continua=hifen;
    }
    porVoz.set(v,mapa);
  }
  return porVoz;
}

let verovioPronto=null;
const carregarVerovio=()=>verovioPronto||=new Promise((ok,no)=>{
  const s=document.createElement('script');
  s.src='lib/verovio-6.5.0.js';
  s.onload=()=>{
    const pronto=()=>ok(new window.verovio.toolkit());
    if(window.verovio.module.calledRun)pronto();else window.verovio.module.onRuntimeInitialized=pronto;
  };
  s.onerror=()=>{verovioPronto=null;s.remove();no(new Error('o desenhista de partitura não carregou'))};
  document.head.append(s);
});

const SVGNS='http://www.w3.org/2000/svg';
async function montarPartitura(texto){
  const verovio=await carregarVerovio();
  const peca=lerPeca(texto);
  const vozes=Object.fromEntries(Object.entries(peca.vozes).map(([v,c])=>[v,lerVoz(c,peca.compassos)]));
  const notas=new Map(),silabas=new Map();
  const letra=distribuirLetra(peca,vozes,(id,s)=>silabas.set(id,s));
  const folha=document.createElementNS(SVGNS,'svg');
  verovio.setOptions({breaks:'none',adjustPageWidth:true,adjustPageHeight:true,header:'none',footer:'none',svgViewBox:true,
    pageWidth:100000,pageHeight:60000,pageMarginLeft:0,pageMarginRight:0,pageMarginTop:0,pageMarginBottom:0,
    mnumInterval:0,scale:40,lyricSize:5,spacingStaff:8,spacingSystem:4});
  let x=0,alto=0;const partes=[];
  for(const trecho of trechos(peca,vozes)){
    const mei=meiDoTrecho(peca,vozes,trecho,letra,(id,n)=>notas.set(id,n));
    if(!verovio.loadData(mei))throw new Error('o desenhista recusou a peça');
    const doc=new DOMParser().parseFromString(verovio.renderToSVG(1),'image/svg+xml');
    const interno=doc.querySelector('svg.definition-scale'),[,,larg,altura]=interno.getAttribute('viewBox').split(' ').map(Number);
    const grupo=document.createElementNS(SVGNS,'g');
    for(const filho of [...doc.documentElement.querySelectorAll(':scope > defs'),...interno.children])
      if(filho.tagName!=='style'&&filho.tagName!=='desc')grupo.append(document.importNode(filho,true));
    // bolinhas que só marcam lugar (o estilo próprio do Verovio, que não vem junto, as escondia)
    grupo.querySelectorAll('.mNum,.placeholder,.systemMilestone>ellipse,.systemMilestoneEnd>ellipse').forEach(e=>e.remove());
    folha.append(grupo);
    partes.push({grupo,x,altura});
    x+=larg+300;alto=Math.max(alto,altura);
  }
  // o trecho em uníssono fica no meio da altura do coro
  for(const p of partes)p.grupo.setAttribute('transform',`translate(${p.x} ${(alto-p.altura)/2})`);
  folha.setAttribute('viewBox',`0 0 ${x} ${alto}`);
  folha.setAttribute('class','montada');
  folha.dataset.escala='.052'; // pixels por unidade do desenho, no máximo
  folha.dataset.partes=peca.partes;
  // As mesmas marcas do SVG pronto.
  const bpm=t=>vigente(peca.andamento,t)?.[1]||72;
  const porId=id=>folha.querySelector(`[id="${id}"]`);
  for(const[id,n]of notas){
    const g=porId(id);if(!g)continue;
    g.classList.add('n');Object.assign(g.dataset,{v:n.v,t:n.t,d:n.d,m:n.m,b:bpm(n.t)});
    if(n.liga)g.dataset.liga='1';
  }
  for(const[id,s]of silabas){
    const g=porId(id);if(!g)continue;
    g.classList.add('s');Object.assign(g.dataset,{v:s.v,t:s.t,x:s.x});
    if(s.h)g.dataset.h='1';
    if(s.f&&s.f!=='_')g.dataset.f=s.f;
  }
  for(const g of folha.querySelectorAll('g.staff')){
    const v=g.id.split('-')[1],linhas=[...g.children].filter(e=>e.tagName==='path').slice(0,5);
    if(!linhas.length)continue;
    const pauta=document.createElementNS(SVGNS,'g');
    pauta.setAttribute('class','pauta');pauta.dataset.v=v;
    g.insertBefore(pauta,linhas[0]);pauta.append(...linhas);
  }
  return folha;
}
