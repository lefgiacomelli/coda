# Coda

App em https://lefgiacomelli.github.io/coda/ (antes "Percepção"). Só as chaves `percepcao.*`, o cache do `sw.js` e o projeto Firebase mantêm o nome antigo, para não perder dados. Marca: sinal de coda (U+E048) da Finale Maestro; títulos em Maestro Text (OFL, `letras/OFL-maestro.txt`).

**Antes de mexer em qualquer tela, leia `CLAUDE.md`** (regras gerais de movimento, toque, aparência e partitura).

App de treinamento de percepção. Edite em `fonte/` e rode `python3 fonte/gerar.py`, que gera `index.html` e `sw.js`. A cada publicação, suba `VERSAO` em `fonte/gerar.py`.

- **Bancada de teste:** `gerar.py` gera também `bancada/index.html` (`fonte/teste/`, `fonte/teste.css`), aberta pela aba Testes do maestro, sem registrar nada. "Enviar gravações" manda arquivos de áudio ao Firestore em pedaços (formato em `fonte/teste/05-gravacoes.js`); áudio nunca entra no repositório. O app completo (`fonte/js/`) é a página principal.
- **Coletas:** liga e desliga em `fonte/js/56-coleta.js`; `ferramentas/coletar.py` copia para fora do repositório e apaga do banco. As regras são genéricas e não precisam mudar.
- **Validação:** o maestro vê todos os exercícios; os sem liberação levam um "!" e o cantor não os vê. A lista liberada fica em `codigos/_exercicios`.
- **Ao alcance do polegar:** respostas, avançar e repetir ficam embaixo, juntos; o alto é só para olhar. Todo botão `.ouvir` desce para o rodapé (`baixarOuvir`, em `55-comum.js`); `.ficam` mantém no lugar.
- **Repertório:** `ferramentas/acervo.py` publica em `acervo/` as partituras e o índice **cifrados** (AES-GCM); a chave não está no repositório nem no banco, e nenhuma partitura vai em claro. O maestro escolhe o que o coro vê (`codigos/_repertorio`). Tela em `fonte/js/87-repertorio.js`; geração em `ferramentas/partitura.py` e `ferramentas/estudo.ily` (peça com uníssono e coro sai em dois trechos emendados, cada um só com as pautas que cantam). Som "Voz" (só o maestro, em experiência): letra em sons em `fonte/js/85-fala.js`, sintetizador em `fonte/voz/` (`motor.js` faz o som, `canta.js` o movimento e o lugar das consoantes, `voz-<naipe>.json` os números de cada voz, trazidos por `ferramentas/voz_dados.py`), reunido em `voz.js` por `gerar.py` e rodado em Worker. Nenhum áudio: só números medidos em gravações do VocalSet (CC BY 4.0), do Choral Singing Dataset (CC BY-NC 4.0) e de coro gregoriano.
- **Partitura montada no aparelho (em comparação, só o maestro):** `ferramentas/converter.py` transforma cada peça em texto leve, cifrado no mesmo acervo (`acervo.py`, ou `--so-textos`); `fonte/js/88-montagem.js` monta o desenho no celular com o Verovio (`lib/`). O botão "Montada", na peça, alterna entre as duas.
- `fonte/js/`: os arquivos entram na página em ordem de nome.
  - `10-musica`, `20-som`, `30-microfone`, `40-pauta`, `50-teclado`: elementos fixos.
  - `55-comum`: canto (oitava, régua, anel) e sugestões, usados pelo app e pela bancada.
  - `60-respostas`: formas de responder (escolha, teclado, nota errada, canto, ritmo, pulso).
  - `70` a `74`: catálogo de exercícios. Um exercício novo é um item na lista `EXERCICIOS`; `id` e ordem dos níveis não mudam depois de publicados.
  - `80-motor`: rodadas, tempo e registro. `82` a `86`: telas e painel. `90-app`: entrada e Firebase.
- `lib/`: VexFlow 4.2.5 (licença MIT, fonte Bravura sob OFL), para a partitura.

O nome do app fica em `fonte/gerar.py`. Dados no Firebase (projeto percepcao-sacrum-cor): a configuração está em `FIREBASE`, em `fonte/js/90-app.js`; as regras, em `firestore.rules` (colar no console). O repositório é público: nomes e códigos ficam só no Firestore.
