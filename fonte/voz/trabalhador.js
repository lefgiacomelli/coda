// Fila de trechos a cantar, um por vez, fora da tela principal. Uma fila nova substitui a anterior.
let fila=[],ocupado=false;
onmessage=e=>{fila=e.data;if(!ocupado)proximo()};
function proximo(){
  const item=fila.shift();ocupado=!!item;if(!item)return;
  try{
    const voz=VOZES[item.voz],y=cantar(voz,voz.sexo==='f'?CONS_F:CONS,item.silabas,{},{semente:item.semente,rms:.1});
    postMessage({id:item.id,y},[y.buffer]);
  }catch(e){postMessage({id:item.id,erro:String(e&&e.message||e)})}
  setTimeout(proximo,0); // deixa chegar uma fila nova
}
