#!/usr/bin/env python3
"""Converte uma peça do sistema de repertório no texto leve que o app monta (formato "coda 1").

    python3 ferramentas/converter.py CAMINHO/sistema-repertorio PECA [saida.coda]

Quem lê o LilyPond é o próprio LilyPond: as mesmas expansões de partitura.py (estrofes em sequência,
uma só linha de letra) e um gravador que anota cada nota, pausa, sílaba e barra. A saída tem só o
conteúdo; o desenho é feito no celular (fonte/js/88-montagem.js). O formato está descrito lá.
A saída vai EM CLARO: só publicar cifrada (ferramentas/acervo.py).
"""
import json, pathlib, re, sys
from fractions import Fraction

import partitura

GRAVADOR = r'''
#(define coda-porta (open-output-file "@ARQ@"))
#(set-port-encoding! coda-porta "UTF-8")
#(define (coda-q x) (format #f "~a" x))
#(define (coda-texto x)
   (let ((s (cond ((string? x) x) ((markup? x) (markup->string x)) (else ""))))
     (list->string (map (lambda (c) (if (memv c '(#\tab #\newline)) #\space c)) (string->list s)))))
#(define (coda-linha . campos)
   (display (string-join (map (lambda (c) (format #f "~a" c)) campos) "\t") coda-porta)
   (newline coda-porta))
#(define (coda-agora context) (ly:moment-main (ly:context-current-moment context)))

#(define (Coda_voz_engraver context)
   (let ((eventos '()))
     (define (anotar . e) (set! eventos (cons e eventos)))
     (make-engraver
      (listeners
       ((note-event engraver ev)
        (let* ((p (ly:event-property ev 'pitch)) (d (ly:event-property ev 'duration))
               (stem (ly:context-grob-definition context 'Stem))
               (marcas (map (lambda (a)
                              (let ((n (ly:prob-property a 'name)))
                                (cond ((eq? n 'TieEvent) "~")
                                      ((eq? n 'ArticulationEvent) (format #f "!~a" (ly:prob-property a 'articulation-type)))
                                      (else ""))))
                            (ly:event-property ev 'articulations))))
          (anotar "n" (ly:pitch-steps p) (* 2 (ly:pitch-alteration p))
                  (ly:duration-log d) (ly:duration-dot-count d) (ly:duration-scale d)
                  (if (and (assq 'stencil stem) (not (cdr (assq 'stencil stem)))) 1 0)
                  (string-join (filter (lambda (s) (not (string=? s ""))) marcas) " "))))
       ((rest-event engraver ev)
        (let ((d (ly:event-property ev 'duration)))
          (anotar "r" (ly:duration-log d) (ly:duration-dot-count d) (ly:duration-scale d))))
       ((multi-measure-rest-event engraver ev) (anotar "R"))
       ((tie-event engraver ev) (anotar "~"))
       ((slur-event engraver ev) (anotar (if (= (ly:event-property ev 'span-direction) -1) "(" ")")))
       ((beam-event engraver ev) (anotar (if (= (ly:event-property ev 'span-direction) -1) "[" "]")))
       ((breathing-event engraver ev) (anotar "\\breathe"))
       ((absolute-dynamic-event engraver ev) (anotar "din" (coda-texto (ly:event-property ev 'text))))
       ((crescendo-event engraver ev) (anotar (if (= (ly:event-property ev 'span-direction) -1) "<" "!<")))
       ((decrescendo-event engraver ev) (anotar (if (= (ly:event-property ev 'span-direction) -1) ">" "!>"))))
      ((stop-translation-timestep engraver)
       (for-each (lambda (e) (apply coda-linha (car e) (ly:context-id context) (coda-q (coda-agora context)) (cdr e)))
                 (reverse eventos))
       (set! eventos '())))))

#(define (Coda_letra_engraver context)
   (let ((silabas '()) (hifen #f) (numero #f))
     (make-engraver
      (listeners ((hyphen-event engraver event) (set! hifen #t)))
      (acknowledgers
       ((lyric-syllable-interface engraver grob source) (set! silabas (cons grob silabas))))
      ((stop-translation-timestep engraver)
       (let ((voz (ly:context-property context 'associatedVoiceContext #f))
             (estrofe (ly:context-property context 'stanza #f)))
         (for-each (lambda (grob)
                     (coda-linha "s" (if (ly:context? voz) (ly:context-id voz) "") (coda-q (coda-agora context))
                                 (coda-texto (ly:event-property (event-cause grob) 'text)) (if hifen 1 0)
                                 (if (and estrofe (not (equal? estrofe numero))) (coda-texto estrofe) "")
                                 (coda-texto (ly:event-property (event-cause grob) 'fon ""))))
                   silabas)
         (if (pair? silabas) (set! numero estrofe))
         (set! silabas '())
         (set! hifen #f))))))

#(define (Coda_geral_engraver context)
   (let ((compasso #f))
     (make-engraver
      (listeners
       ((key-change-event engraver ev)
        (coda-linha "tom" (coda-q (coda-agora context))
                    (* 2 (apply + (map cdr (ly:event-property ev 'pitch-alist))))))
       ((tempo-change-event engraver ev)
        (coda-linha "andamento" (coda-q (coda-agora context))
                    (let ((u (ly:event-property ev 'tempo-unit #f)) (m (ly:event-property ev 'metronome-count #f)))
                      (if (and (ly:duration? u) (number? m))
                          (* 4 m (ly:moment-main (ly:duration-length u))) ""))
                    (coda-texto (ly:event-property ev 'text))))
       ((ad-hoc-mark-event engraver ev) (coda-linha "texto" (coda-q (coda-agora context)) (coda-texto (ly:event-property ev 'text))))
       ((text-mark-event engraver ev) (coda-linha "texto" (coda-q (coda-agora context)) (coda-texto (ly:event-property ev 'text)))))
      (acknowledgers
       ((bar-line-interface engraver grob source)
        (coda-linha "barra" (coda-q (coda-agora context)) (ly:grob-property grob 'glyph-name "|"))))
      ((stop-translation-timestep engraver)
       (if (equal? (ly:context-property context 'measurePosition) ZERO-MOMENT)
           (coda-linha "compasso" (coda-q (coda-agora context))))
       (let ((f (ly:context-property context 'timeSignatureFraction #f))
             (def (ly:context-grob-definition context 'TimeSignature)))
         (if (and f (not (equal? f compasso))
                  (not (and (assq 'stencil def) (not (cdr (assq 'stencil def))))))
             (begin (set! compasso f)
                    (coda-linha "formula" (coda-q (coda-agora context)) (car f) (cdr f)
                                (if (assq 'style def) (cdr (assq 'style def)) ""))))))
      ((finalize engraver) (coda-linha "fim" (coda-q (coda-agora context))) (force-output coda-porta)))))

\layout {
  \context { \Voice \consists #Coda_voz_engraver }
  \context { \Lyrics \consists #Coda_letra_engraver }
  \context { \Score \consists #Coda_geral_engraver }
}
'''

VOZES = ['melodia', 'soprano', 'contralto', 'tenor', 'baixo']
SIGLA = dict(zip(VOZES, 'MSCTB'))

def f(texto):  # racional do Guile ("3/4") em semibreves -> semínimas
    return Fraction(texto) * 4

def num(x):
    return str(x.numerator) if x.denominator == 1 else f'{x.numerator}/{x.denominator}'

def nome_nota(degrau, semitons):
    oit, grau = divmod(degrau, 7)
    alt = {-2: 'eses', -1: 'es', 0: '', 1: 'is', 2: 'isis'}[int(semitons)]
    oit += 1   # no LilyPond, sem marca é a oitava abaixo do dó central
    return 'cdefgab'[grau] + alt + ("'" * oit if oit > 0 else ',' * -oit)

def duracao(log, pontos, escala):
    base = {-2: '\\longa', -1: '\\breve'}.get(int(log), str(2 ** int(log)) if int(log) >= 0 else '')
    e = Fraction(escala)
    return base + '.' * int(pontos) + ('' if e == 1 else f'*{num(e)}')

def comprimento(log, pontos, escala):  # em semínimas
    return Fraction(4) / Fraction(2) ** int(log) * (2 - Fraction(1, 2 ** int(pontos))) * Fraction(escala)

def gravar_eventos(sistema, peca):
    """Roda o LilyPond com o gravador e devolve as linhas anotadas."""
    sistema = pathlib.Path(sistema).resolve()
    pasta = sistema / 'saida' / peca
    pasta.mkdir(parents=True, exist_ok=True)
    arq = pasta / 'eventos.tsv'
    original = partitura.MARCAS
    partitura.MARCAS = original + GRAVADOR.replace('@ARQ@', arq.as_posix())
    try:
        svg, avisos = partitura.gerar_svg(sistema, peca)
    finally:
        partitura.MARCAS = original
    for a in avisos:
        print('ATENÇÃO:', a, file=sys.stderr)
    partes = re.search(r'data-partes="([^"]*)"', svg).group(1)
    return [l.split('\t') for l in arq.read_text(encoding='utf-8').split('\n') if l], partes, svg

def converter(sistema, peca):
    linhas, partes, _ = gravar_eventos(sistema, peca)
    sys.path.insert(0, str(pathlib.Path(sistema).resolve() / 'gerador'))
    import gerar
    meta = gerar.ler_meta(peca)

    fim = max(f(l[1]) for l in linhas if l[0] == 'fim')
    barras, comps, formulas, toms, andamentos, textos = {}, {Fraction(0)}, {}, {}, {}, []
    eventos = {v: [] for v in VOZES}   # (momento, ordem, tipo, campos)
    silabas = {v: [] for v in VOZES}
    for i, l in enumerate(linhas):
        t = l[0]
        if t == 'barra':
            glifo = l[2]
            if glifo and glifo != '|': barras[f(l[1])] = glifo
            comps.add(f(l[1]))
        elif t == 'compasso': comps.add(f(l[1]))
        elif t == 'formula': formulas[f(l[1])] = f'{l[2]}/{l[3]}' + ('C' if l[4] != 'numbered' and (l[2], l[3]) in (('2', '2'), ('4', '4')) else '')
        elif t == 'tom': toms[f(l[1])] = int(Fraction(l[2]))
        elif t == 'andamento': andamentos[f(l[1])] = (l[2] if len(l) > 2 else '', l[3] if len(l) > 3 else '')
        elif t == 'texto': textos.append((f(l[1]), l[2]))
        elif t == 's':
            if l[1] in silabas: silabas[l[1]].append((f(l[2]), l[3], l[4] == '1', l[5] if len(l) > 5 else '', l[6] if len(l) > 6 else ''))
        elif t != 'fim' and l[1] in eventos:
            eventos[l[1]].append((f(l[2]), i, t, l[3:]))
    limites = sorted(c for c in comps if c < fim) + [fim]

    saida = ['coda 1', f'titulo {meta.get("titulo", peca)}']
    if meta.get('idioma'): saida.append(f'idioma {meta["idioma"]}')
    if partes: saida.append('partes ' + ','.join(f'{p.split("=")[0]}={p.split("=")[1]}' for p in partes.split(',')))
    saida.append(f'tom {toms.get(Fraction(0), 0)}')
    for m, v in sorted(toms.items()):
        if m: saida.append(f'tom@{num(m)} {v}')
    for m, v in sorted(formulas.items()):
        saida.append(f'formula@{num(m)} {v}')
    for m, (bpm, txt) in sorted(andamentos.items()):
        saida.append(f'andamento@{num(m)} {num(Fraction(bpm)) if bpm else 72} {txt}'.rstrip())
    for m, txt in textos:
        saida.append(f'texto@{num(m)} {txt}')
    # compassos: duração de cada um, em semínimas, com a barra que o fecha
    saida.append('compassos ' + ' '.join(num(b - a) + (barras.get(b, '') if b < fim or barras.get(b) else '') for a, b in zip(limites, limites[1:])))

    for voz in VOZES:
        ev = sorted(eventos[voz])
        if not any(t == 'n' for _, _, t, _ in ev):
            continue
        # junta a cada nota o que acontece no mesmo momento
        por = {}
        for m, _, t, c in ev:
            por.setdefault(m, []).append((t, c))
        compassos = []
        dur_ant = None
        for a, b in zip(limites, limites[1:]):
            fichas, pos = [], a
            for m in sorted(x for x in por if a <= x < b):
                grupo = por[m]
                notas = [c for t, c in grupo if t == 'n']
                pausa = next((c for t, c in grupo if t == 'r'), None)
                resto = [t for t, _ in grupo if t not in ('n', 'r', 'R', 'din')]
                din = ''.join('\\' + c[0] for t, c in grupo if t == 'din')
                if any(t == 'R' for t, _ in grupo):
                    fichas.append('R'); pos = b; continue
                if not notas and pausa is None:
                    if fichas: fichas[-1] += ''.join(resto) + din
                    continue
                if m > pos:
                    fichas.append('s*' + num(m - pos)); dur_ant = None
                if notas:
                    n = notas[0]
                    log, pontos, escala, semhaste, marcas = n[2], n[3], n[4], n[5], n[6] if len(n) > 6 else ''
                    d = duracao(log, pontos, escala)
                    nomes = [nome_nota(int(x[0]), Fraction(x[1])) for x in notas]
                    alt = nomes[0] if len(nomes) == 1 else '<' + ' '.join(nomes) + '>'
                    extra = ''.join('~' for x in marcas.split() if x == '~')
                    extra += ''.join(f'-{x[1:]}' for x in marcas.split() if x.startswith('!'))
                    ficha = alt + ('' if d == dur_ant else d) + ('x' if semhaste == '1' else '') + extra
                    pos = m + comprimento(log, pontos, escala)
                else:
                    d = duracao(*pausa)
                    ficha = 'r' + ('' if d == dur_ant else d)
                    pos = m + comprimento(*pausa)
                dur_ant = d
                fichas.append(ficha + ''.join(x for x in resto if x != '~' or '~' not in ficha) + din)
            if fichas and pos < b:
                fichas.append('s*' + num(b - pos)); dur_ant = None
            compassos.append(' '.join(fichas) or '-')
        saida.append(f'{SIGLA[voz]}: ' + ' | '.join(compassos))

        # letra: uma ficha por nota cantada, na ordem; "_" é nota sem sílaba nova
        if silabas[voz]:
            inicios = [m for m in sorted(por) if any(t == 'n' for t, _ in por[m])]
            da = {m: (x, h, e) for m, x, h, e, _ in silabas[voz]}
            som = {m: p.strip().replace(' ', '+') for m, *_, p in silabas[voz]}
            fora = [m for m in da if m not in set(inicios)]
            if fora:
                print(f'ATENÇÃO: {voz}: {len(fora)} sílabas sem nota', file=sys.stderr)
            fichas = []
            for m in inicios:
                if m not in da: fichas.append('_'); continue
                x, h, e = da[m]
                x = x.strip().replace(' ', '+') or '+'   # recitação: várias palavras numa nota
                fichas.append((f'{{{e}}}' if e else '') + x + ('-' if h else ''))
            saida.append(f'{SIGLA[voz].lower()}: ' + ' '.join(fichas))
            if any(som.values()):   # a pronúncia, ficha a ficha com a letra
                saida.append(f's{SIGLA[voz].lower()}: ' + ' '.join(som.get(m) or '_' for m in inicios))
    return '\n'.join(saida) + '\n'

if __name__ == '__main__':
    if len(sys.argv) not in (3, 4):
        sys.exit(__doc__)
    texto = converter(sys.argv[1], sys.argv[2])
    if len(sys.argv) == 4:
        pathlib.Path(sys.argv[3]).write_text(texto, encoding='utf-8')
        print(sys.argv[3], len(texto), 'bytes')
    else:
        print(texto, end='')
