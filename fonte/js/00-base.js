// ---------- Base ----------
// Cria elementos; textos entram sempre como texto, nunca como HTML.
function h(tag,props,...filhos){const e=Object.assign(document.createElement(tag),props);e.append(...filhos.flat(9).filter(f=>f!=null&&f!==false&&f!==''));return e}
function svg(tag,attrs={},...filhos){const e=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const[k,v]of Object.entries(attrs))e.setAttribute(k,v);e.append(...filhos.flat(9).filter(f=>f!=null&&f!==false));return e}
const aviso=t=>h('p',{className:'mute'},t);
const botao=(t,onclick,className='')=>h('button',{type:'button',onclick,className},t);
const rnd=n=>Math.floor(Math.random()*n);
const sortear=a=>a[rnd(a.length)];
const embaralhar=a=>{const b=[...a];for(let i=b.length-1;i>0;i--){const j=rnd(i+1);[b[i],b[j]]=[b[j],b[i]]}return b};
const iconeMic=()=>svg('svg',{viewBox:'0 0 24 24',class:'mic','aria-hidden':'true'},svg('path',{d:'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3'}));
// Sorteia evitando repetir o anterior.
function sortearNovo(lista,chave){const m=sortearNovo.ultimos||(sortearNovo.ultimos={});let x,i=0;do x=sortear(lista);while(lista.length>1&&JSON.stringify(x)===m[chave]&&++i<20);m[chave]=JSON.stringify(x);return x}

// Preferências do aparelho, com o prefixo "percepcao." (o Escutas divide o mesmo domínio).
const guardado={
  ler(chave,padrao){try{const v=localStorage.getItem('percepcao.'+chave);return v==null?padrao:JSON.parse(v)}catch{return padrao}},
  gravar(chave,valor){try{localStorage.setItem('percepcao.'+chave,JSON.stringify(valor))}catch{}},
  apagar(chave){try{localStorage.removeItem('percepcao.'+chave)}catch{}}
};

// ---------- Tema ----------
// Duas escolhas independentes: o app (de início escuro) e a aba Repertório (de início clara).
const temaDe=parte=>parte==='repertorio'?guardado.ler('tema.repertorio','claro'):guardado.ler('tema','escuro');
function pintar(parte='app'){
  const tema=temaDe(parte);document.documentElement.dataset.tema=tema;
  document.querySelector('meta[name=theme-color]').content=tema==='escuro'?'#1a1716':'#fbf8f2';
}

// No iPhone, o ":active" (o botão que afunda no toque) só funciona com um ouvinte de toque.
document.addEventListener('touchstart',()=>{},{passive:true});

// ---------- Datas ----------
const diaDe=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const diaAntes=(n,hoje=new Date())=>{const d=new Date(hoje);d.setDate(d.getDate()-n);return diaDe(d)};
const inicioDaSemana=(hoje=new Date())=>diaAntes((hoje.getDay()+6)%7,hoje); // segunda-feira
const brasileiro=dia=>dia.split('-').reverse().slice(0,2).join('/');
const SEMANA=['dom','seg','ter','qua','qui','sex','sáb'];
const diaSemana=dia=>{const[a,m,d]=dia.split('-').map(Number);return SEMANA[new Date(a,m-1,d).getDay()]};
const duracao=seg=>{seg=Math.round(seg||0);const m=Math.floor(seg/60);return m?`${m} min${seg%60?' '+seg%60+' s':''}`:`${seg} s`};
const minutos=seg=>{const m=seg/60;return m>0&&m<1?'<1':String(Math.round(m))};
