// Fila de trechos a cantar, um por vez, fora da tela principal. Uma fila nova substitui a anterior.
// Cada naipe tem os seus números (fonte/voz/voz-*.json).
const TIMBRE = {soprano: 'soprano', contralto: 'contralto', tenor: 'tenor', baixo: 'baixo', melodia: 'contralto'};
let fila=[],ocupado=false;
onmessage=e=>{fila=e.data;if(!ocupado)proximo()};
function proximo(){
  const item=fila.shift();ocupado=!!item;if(!item)return;
  try{
    const y=cantar(VOZES[TIMBRE[item.voz]],item.silabas,{semente:item.semente});
    postMessage({id:item.id,y},[y.buffer]);
  }catch(e){postMessage({id:item.id,erro:String(e&&e.message||e)})}
  setTimeout(proximo,0); // deixa chegar uma fila nova
}
