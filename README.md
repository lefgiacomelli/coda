# percepcao

App de treinamento de percepção. Edite em `fonte/` e rode `python3 fonte/gerar.py`, que gera `index.html` e `sw.js`. A cada publicação, suba `VERSAO` em `fonte/gerar.py`.

- **Bancada de teste (versão 9):** com `BANCADA = True` em `fonte/gerar.py`, a página mostra os exercícios agrupados, cada um com 2 ou 3 interfaces (`fonte/teste/`, `fonte/teste.css`), sem login e sem registrar nada. `BANCADA = False` volta o app completo, que continua inteiro em `fonte/js/`. A versão 8 publicada é o commit `8f055a2`.
- **Prévia do app completo:** `gerar.py` também gera `previa/index.html` (app completo, com login), aberta por Configurações na bancada.
- **Validação:** o maestro vê todos os exercícios; os sem liberação levam um "!" e o cantor não os vê. A lista liberada fica em `codigos/_exercicios`.
- **Regra de animação:** o que se move na tela anima a 60 quadros por segundo (`requestAnimationFrame`); só reduzir para 30 se pesar no iPhone.
- `fonte/js/`: os arquivos entram na página em ordem de nome.
  - `10-musica`, `20-som`, `30-microfone`, `40-pauta`, `50-teclado`: elementos fixos.
  - `60-respostas`: formas de responder (escolha, teclado, nota errada, canto, ritmo, pulso).
  - `70` a `74`: catálogo de exercícios. Um exercício novo é um item na lista `EXERCICIOS`; `id` e ordem dos níveis não mudam depois de publicados.
  - `80-motor`: rodadas, tempo e registro. `82` a `86`: telas e painel. `90-app`: entrada e Firebase.
- `lib/`: VexFlow 4.2.5 (licença MIT, fonte Bravura sob OFL), para a partitura.

O nome do app fica em `fonte/gerar.py`. Dados no Firebase (projeto percepcao-sacrum-cor): a configuração está em `FIREBASE`, em `fonte/js/90-app.js`; as regras, em `firestore.rules` (colar no console). O repositório é público: nomes e códigos ficam só no Firestore.
