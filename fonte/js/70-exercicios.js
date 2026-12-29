// ---------- Catálogo de exercícios ----------
// {id, cat, nome, resumo, mic, rodadas, niveis:[nome de cada nível], gerar(nivel começando em 0, {voz})}
// O id e a ordem dos níveis não mudam depois de publicados: o histórico depende deles.
const CATEGORIAS=[['ritmo','Ritmo'],['melodia','Melodia'],['harmonia','Harmonia'],['leitura','Leitura']];
const EXERCICIOS=[];
const exercicio=(id)=>EXERCICIOS.find(e=>e.id===id);
const nomeExercicio=id=>exercicio(id)?.nome||id;
const nomeNivel=(id,n)=>exercicio(id)?.niveis[n-1]||`nível ${n}`;

// Silabas do dó móvel (menor com lá na tônica).
const SILABAS={M:['dó','ré','mi','fá','sol','lá','si'],m:['lá','si','dó','ré','mi','fá','sol']};
const ORDINAL=n=>`${n+1}º grau`;
const sorteioDeTom=(lista=[-3,-2,-1,0,1,2,3],modo='M')=>tonalidade(sortear(lista),modo);
// Nota escrita a partir do MIDI, numa tonalidade (para grafar certo).
function escrita(midi,tom){
  for(let g=0;g<7;g++){
    const n=grau(tom,g,4);
    if(mod(midiDe(n)-midi,12)===0){const o=n.o+Math.round((midi-midiDe(n))/12);return{...n,o}}
  }
  const preferirBemol=tom.q<0;
  const pc=mod(midi,12),l=SEMI.indexOf(pc);
  if(l>=0)return{l,a:0,o:Math.floor(midi/12)-1};
  const base=SEMI.indexOf(mod(pc+(preferirBemol?1:-1),12));
  const a=preferirBemol?-1:1;
  return{l:base,a,o:Math.floor((midi-a)/12)-1};
}
