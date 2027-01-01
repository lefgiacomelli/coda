// ---------- Coletas provisórias ----------
// Ligar: pôr o tipo aqui (ex.: 'gravacao-passo': true) e chamar coletar() onde o dado nasce. Desligar: tirar daqui.
// Não precisa de regra nova no Firebase. ferramentas/coletar.py copia o que chegou e apaga do banco.
const COLETAS={};
let enviarColeta=null;
// dados: texto ou Uint8Array (áudio), até 900 mil bytes por envio; o resto vai em meta.
function coletar(tipo,dados,meta={}){if(COLETAS[tipo])enviarColeta?.(tipo,dados,meta)}
