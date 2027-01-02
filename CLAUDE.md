# Coda: regras gerais do app

Definidas pelo maestro. Valem para toda tela nova ou alterada. Como o código é organizado: `README.md`.
Uma regra nova ou mudada entra aqui. O repositório é público: nada de chaves, dados de cantores ou letras protegidas.

## Movimento

- Tudo o que se move anima a 60 quadros por segundo (`requestAnimationFrame`), inclusive a rolagem da partitura. Só reduzir para 30 se pesar no iPhone.
- Nada muda de lugar quando a pessoa toca ou quando sai o resultado: cada elemento tem lugar fixo e espaço reservado.
- Movimento só para mostrar o que aconteceu (painel que sobe, bloco que troca de posição, botão que afunda no toque), em torno de 200 ms, com saída suave, e sem deslocamento para quem pede menos movimento no iPhone.
- Conferir a fluidez antes de entregar, com o processador freado: quadros por segundo, quadros perdidos e, no que desliza, se algum quadro fica parado.
- Deslizamento lento se faz com `transform`, que aceita fração de pixel; `scrollLeft` e `scrollTop` andam em pixels inteiros e tremem.
- Rolagem longa vira uma animação de `transform` montada de uma vez (`element.animate`), para o aparelho mover sem o programa redesenhar. Dentro do que desliza, não usar `opacity` em muitos grupos (vira uma camada para cada um): usar `fill-opacity` e `stroke-opacity`.
- Medir também uma peça longa, pronta e montada.
- Quem mede devagar (microfone, a cada 45 ms) não dita o desenho: o desenho é por quadro.

## Espaço e toque

- Tudo o que se toca num exercício (respostas, "Repetir", avançar) fica junto, embaixo, ao alcance do polegar. Em cima só o que se olha.
- O resultado sobe num painel sobre o espaço do "Repetir", com "Continuar".
- Alvos de toque com pelo menos 44 px.
- Interface limpa, com pouco texto e sem aglutinar muitas coisas; o detalhe fica recolhido até ser pedido. A prática diária se alcança com o mínimo de toques.
- Rótulos "opção A/B/C" só na aba Testes, nunca na versão publicada.

## Aparência

- App escuro por padrão e Repertório claro por padrão, com ajustes separados.
- Poucas cores, para não distrair em exercícios e partituras.

## Partitura

- No celular, uma só linha de letra sob a pauta; estrofes em sequência, com bloquinhos 1, 2, 3, R.
- Mostrar só as pautas que cantam em cada trecho: uníssono sozinho ou as 4 vozes do coro, nunca as 5 juntas.
- A voz do próprio cantor tem sempre um fundo cinza claro.
- Tela de estudo sempre deitada: com o celular em pé ela se gira pelo estilo (o iPhone não trava a posição).
  Quem mede caixas ali mede com a classe "medindo" (sem o giro); o arrasto girado é feito no app.
- Na barra, embaixo (um toque): voz, partes, voltar um pouco, tocar, ouvir junto ou separado, dar a nota.
  No painel ⚙ (dois toques): andamento, tamanho, som, desenho. Botão novo entra no painel, salvo se
  for usado no meio do estudo.
- Mão direita, celular deitado: o que se usa cantando fica no canto inferior direito (tocar no canto, voltar
  ao lado); o que se escolhe antes, à esquerda.
