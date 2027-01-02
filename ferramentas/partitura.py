#!/usr/bin/env python3
"""Gera a partitura de estudo da Coda (uma linha só, em SVG) a partir do sistema de repertório.

    python3 ferramentas/partitura.py CAMINHO/sistema-repertorio exemplo-satb ave-verum [partes]

As partes (bloquinhos 1, 2, 3, R) saem sozinhas em peças com letra, letraII... ou com verso e
refrão (montar-voz). Nas outras, informe "R=0,1=32" (momento em semínimas).

Usa o conteúdo (partituras/<canto>/musica.ily) e o estilo "finale" de lá, sem alterar nada.
Cada cabeça de nota sai marcada no SVG com voz, momento, duração, altura e andamento:
o app tira dali o cursor e o som. Precisa de LilyPond 2.24 e da fonte Magistra instalada
(ferramentas/maestro/converter.py --instalar, no sistema de repertório).
A letra sai em EB Garamond (a mesma de letras/): onde não houver a Garamond do Windows,
aponte o nome "Garamond" para ela no fontconfig, senão o espaçamento da letra sai errado.

Rodado direto, grava o SVG em claro, para conferir: NÃO publique essa saída. O repositório da Coda é
público; o que vai ao ar é o cifrado, feito por acervo.py.
"""
import pathlib, re, subprocess, sys
from fractions import Fraction

# Regra da Coda: nunca duas linhas de letra sob a pauta. A música se repete por extenso,
# uma estrofe depois da outra; o app salta entre as partes pelos bloquinhos 1, 2, 3, R.
ANTES = r'''
%% peças com verso e refrão (montar-voz): o sistema já as escreve por extenso; aqui só se anotam as partes
#(define estudo-partes '())
#(define (seminimas m) (exact->inexact (* 4 (ly:moment-main (ly:music-length m)))))
#(define montar-voz-do-sistema montar-voz)
#(define (montar-voz verso refrao n)
   (if (null? estudo-partes)
       (let ((lv (seminimas verso)) (lr (seminimas refrao)))
         (set! estudo-partes
               (append-map (lambda (i) (list (cons (number->string (+ i 1)) (* i (+ lv lr)))
                                             (cons "R" (+ (* i (+ lv lr)) lv))))
                           (iota n)))))
   (montar-voz-do-sistema verso refrao n))
'''

DEPOIS = r'''
%% peças com estrofes empilhadas (letra, letraII...): repete a música, uma estrofe por vez
%% na antífona com salmo, a letra da melodia é a do refrão
#(if (and (var 'letraRefrao) (not (var 'letraMelodia)))
     (ly:parser-define! 'letraMelodia (var 'letraRefrao)))
#(let ((nomes (filter var '(letra letraII letraIII letraIV letraV letraVI)))
       (vozes (filter var '(melodia soprano contralto tenor baixo))))
   (if (> (length nomes) 1)
       (let* ((n (length nomes))
              (len (seminimas (var (car vozes))))
              (repetir (lambda (m)
                         (make-sequential-music
                          (append-map (lambda (i) (list (ly:music-deep-copy m)
                                                        (barra (if (= i (- n 1)) "|." "||"))))
                                      (iota n)))))
              (juntar (lambda (de)
                        (make-sequential-music
                         (append-map (lambda (nome i)
                                       (let ((num (format #f "~a." (+ i 1))))
                                         (list #{ \lyricmode { \set stanza = #num } #}
                                               (ly:music-deep-copy (de nome)))))
                                     nomes (iota n)))))
              (letras (map (lambda (v) (cons v (juntar (lambda (nome) (letra-da-voz nome (symbol->string v))))))
                           vozes))
              (comum (juntar var)))
         (set! estudo-partes (map (lambda (i) (cons (number->string (+ i 1)) (* i len))) (iota n)))
         (for-each (lambda (nome) (if (var nome) (ly:parser-define! nome (repetir (var nome)))))
                   '(melodia soprano contralto tenor baixo cifras marcas))
         (ly:parser-define! 'letra comum)
         (for-each (lambda (par)
                     (ly:parser-define! (string->symbol (string-append "letra" (string-capitalize (symbol->string (car par)))))
                                        (cdr par)))
                   letras)
         (for-each (lambda (nome) (ly:parser-define! nome #f)) (cdr nomes))
         (ly:parser-define! 'estrofesEscolhidas #f))))
%% as quebras de linha e de página da peça são do papel; aqui a partitura corre numa linha só
#(if (var 'marcas)
     (ly:parser-define! 'marcas
       (music-filter (lambda (m) (not (memq (ly:music-property m 'name) '(LineBreakEvent PageBreakEvent))))
                     (ly:music-deep-copy (var 'marcas)))))
#(ly:message "PARTES ~a;" (string-join (map (lambda (p) (format #f "~a=~a" (car p) (cdr p))) estudo-partes) ","))
'''

MARCAS = r'''
estudoQuebra = {}
%% Estudo: um único sistema horizontal, sem cabeçalho, com as notas marcadas para o app.
#(define (Estudo_engraver context)
   (let ((notas '()) (ligas '()))
     (make-engraver
      (acknowledgers
       ((note-head-interface engraver grob source)
        (if (eq? context (ly:translator-context source))
            (let* ((ev (event-cause grob))
                   (mom (ly:moment-main (ly:context-current-moment context)))
                   (dur (ly:moment-main (ly:duration-length (ly:event-property ev 'duration))))
                   (tempo (ly:context-property context 'tempoWholesPerMinute #f))
                   (bpm (if (ly:moment? tempo) (* 4 (ly:moment-main tempo)) 72)))   ; peça sem andamento: 72
              (set! notas (cons (list grob (ly:context-id context)
                                      (exact->inexact (* 4 mom)) (exact->inexact (* 4 dur))
                                      (+ 60 (ly:pitch-semitones (ly:event-property ev 'pitch)))
                                      (exact->inexact bpm))
                                notas)))))
       ((tie-interface engraver grob source)
        (if (eq? context (ly:translator-context source)) (set! ligas (cons grob ligas)))))
      ((finalize engraver)
       (let ((presas (map (lambda (l) (ly:spanner-bound l RIGHT)) ligas)))
         (for-each
          (lambda (n)
            (apply (lambda (grob voz t d m bpm)
                     (ly:grob-set-property! grob 'output-attributes
                       (append
                        (list (cons 'class "n") (cons 'data-v voz) (cons 'data-t (number->string t))
                              (cons 'data-d (number->string d)) (cons 'data-m (number->string m))
                              (cons 'data-b (number->string bpm)))
                        (if (memq grob presas) (list (cons 'data-liga "1")) '()))))
                   n))
          notas))))))
%% a pauta de cada voz, para o app destacar a do cantor
#(define (Pauta_estudo_engraver context)
   (make-engraver
    (acknowledgers
     ((staff-symbol-interface engraver grob source)
      (ly:grob-set-property! grob 'output-attributes
        (list (cons 'class "pauta") (cons 'data-v (ly:context-id context))))))))
%% a sílaba leva a voz que a canta, o texto e se a palavra continua: o app canta a letra com isso
#(define (Silaba_estudo_engraver context)
   (let ((silabas '()) (hifen #f))
     (make-engraver
      (listeners ((hyphen-event engraver event) (set! hifen #t)))
      (acknowledgers
       ((lyric-syllable-interface engraver grob source)
        (set! silabas (cons grob silabas))))
      ((stop-translation-timestep engraver)
       (let ((voz (ly:context-property context 'associatedVoiceContext #f))
             (t (number->string (exact->inexact (* 4 (ly:moment-main (ly:context-current-moment context)))))))
         (for-each
          (lambda (grob)
            (let ((texto (ly:event-property (event-cause grob) 'text)))
              (ly:grob-set-property! grob 'output-attributes
                (append
                 (list (cons 'class "s") (cons 'data-t t)
                       (cons 'data-v (if (ly:context? voz) (ly:context-id voz) ""))
                       (cons 'data-x (if (string? texto) texto (markup->string texto))))
                 (if hifen (list (cons 'data-h "1")) '())
                 (let ((som (ly:event-property (event-cause grob) 'fon)))
                   (if (string? som)
                       (list (cons 'data-f (string-join (string-split som #\") "&quot;")))
                       '()))))))
          silabas)
         (set! silabas '())
         (set! hifen #f))))))
\paper {
  page-breaking = #ly:one-line-auto-height-breaking
  top-margin = 2\mm bottom-margin = 2\mm left-margin = 2\mm right-margin = 2\mm
  oddFooterMarkup = ##f evenFooterMarkup = ##f oddHeaderMarkup = ##f evenHeaderMarkup = ##f
}
\layout {
  \context { \Voice \consists #Estudo_engraver }
  \context { \Staff \consists #Pauta_estudo_engraver }
  \context { \Lyrics \consists #Silaba_estudo_engraver }
  %% depois da barra, a nota não encosta (numa linha só, o LilyPond deixa o vão curto)
  \context { \Staff \override BarLine.space-alist.next-note = #'(semi-fixed-space . 1.7)
                  \override BarLine.space-alist.first-note = #'(fixed-space . 1.7) }
  %% no celular as pautas ficam mais juntas que no papel (lá, 12 espaços de centro a centro)
  \context { \Lyrics
    \override VerticalAxisGroup.nonstaff-relatedstaff-spacing = #'((basic-distance . 5.8) (minimum-distance . 5.8) (padding . -100) (stretchability . 0))
    \override VerticalAxisGroup.nonstaff-unrelatedstaff-spacing = #'((basic-distance . 5) (minimum-distance . 5) (padding . -100) (stretchability . 0))
  }
  \context { \ChoirStaff
    \override StaffGrouper.staff-staff-spacing = #'((basic-distance . 10.8) (minimum-distance . 10.8) (padding . -100) (stretchability . 0))
    \override StaffGrouper.staffgroup-staff-spacing = #'((basic-distance . 10.8) (minimum-distance . 10.8) (padding . -100) (stretchability . 0))
  }
}
'''

def fim_do_trecho(svg):
    '''Em peça com uníssono e coro, a semínima em que o primeiro acaba e o outro começa; senão, None.'''
    notas = sorted((float(t), float(d), v == 'melodia')
                   for v, t, d in re.findall(r'class="n" data-v="(\w+)" data-t="([^"]+)" data-d="([^"]+)"', svg))
    trocas = [i for i in range(1, len(notas)) if notas[i][2] != notas[i - 1][2]]
    if not trocas:
        return None
    fim = max(t + d for t, d, _ in notas[:trocas[0]])
    if len(trocas) > 1 or fim > notas[trocas[0]][0] + 1e-6:
        sys.exit('Uníssono e coro se alternam mais de uma vez ou soam juntos: falta tratar.')
    return Fraction(fim).limit_denominator(64)

# Quebra só onde o uníssono passa ao coro (ou o contrário), uma "página" muito larga para cada trecho.
TRECHOS = r'''
estudoQuebra = { s4*%s \pageBreak }
\paper { page-breaking = #ly:minimal-breaking paper-width = 6000\mm paper-height = 200\mm
         ragged-right = ##t ragged-last = ##t ragged-bottom = ##t indent = 0 }
\layout { \context { \Score forbidBreakBetweenBarLines = ##f
                     \override NonMusicalPaperColumn.line-break-permission = ##f
                     \override NonMusicalPaperColumn.page-break-permission = ##f } }
'''

def medidas(svg):
    '''Borda direita e altura da primeira linha da pauta de cima de um trecho.'''
    linhas = [(float(x), float(y), float(x2)) for x, y, x2 in
              re.findall(r'<g transform="translate\(([-\d.]+), ([-\d.]+)\)">\s*<line [^>]*x2="([-\d.]+)"', svg)]
    longa = max(x2 for _, _, x2 in linhas)
    pautas = [(x + x2, y) for x, y, x2 in linhas if x2 > longa * .9]
    return max(d for d, _ in pautas), min(y for _, y in pautas)

def emendar(trechos):
    '''Põe os trechos lado a lado, com a pauta de cima na mesma altura.'''
    corpos, x, topo, altura = [], 0, None, 0
    for svg in trechos:
        direita, y = medidas(svg)
        h = max(float(v) for v in re.findall(r'translate\([-\d.]+, ([-\d.]+)\)', svg))
        topo = y if topo is None else topo
        corpo = svg[svg.index('>', svg.index('<svg')) + 1:svg.rindex('</svg>')]
        corpos.append(f'<g transform="translate({x:.4f}, {topo - y:.4f})">{corpo}</g>')
        altura = max(altura, h + topo - y + 4)
        x += direita + 2
    cabeca = trechos[0][:trechos[0].index('>', trechos[0].index('<svg')) + 1]
    cabeca = re.sub(r'viewBox="[^"]*"', f'viewBox="0 0 {x:.4f} {altura:.4f}"', cabeca)
    cabeca = re.sub(r' (width|height)="[^"]*"', '', cabeca)
    return cabeca + ''.join(corpos) + '</svg>\n'

def gerar_svg(sistema, canto, partes=''):
    """Devolve o SVG de estudo de um canto do sistema e a lista de avisos."""
    sistema = pathlib.Path(sistema).resolve()
    sys.path.insert(0, str(sistema / 'gerador'))
    import gerar
    meta = gerar.ler_meta(canto)
    ly = gerar.montar_ly(meta, 'coro-quatro-pautas', None, None, None, avulsa=False,  # o modelo é trocado abaixo
                         sem_titulo=True, quebras=False, estilo='finale')
    linhas = ly.rstrip('\n').split('\n')
    fonte = gerar.ly_path(meta['pasta'] / meta.get('fonte', 'musica.ily'))
    i = linhas.index(f'\\include "{fonte}"')   # ANTES entra antes do conteúdo; DEPOIS e MARCAS, antes do modelo
    antes, conteudo = '\n'.join(linhas[:i]), '\n'.join(linhas[i:-1])
    modelo = f'\\include "{gerar.ly_path(pathlib.Path(__file__).parent / "estudo.ily")}"'
    pasta = sistema / 'saida' / canto
    pasta.mkdir(parents=True, exist_ok=True)
    arq = pasta / 'estudo.ly'
    def montar(quebra=''):
        arq.write_text('\n'.join([antes, ANTES, conteudo, DEPOIS, MARCAS, quebra, modelo, '']), encoding='utf-8')
        for velho in pasta.glob('estudo*.svg'):
            velho.unlink()
        return gerar.rodar_lilypond(arq, ['svg'])

    mensagens = montar()
    unica = arq.with_suffix('.svg').read_text(encoding='utf-8')
    corte = fim_do_trecho(unica)
    if corte:   # uníssono e coro nunca soam juntos: cada trecho vira um sistema, só com as pautas que cantam
        mensagens = montar(TRECHOS % f'{corte.numerator}/{corte.denominator}')
        paginas = sorted(pasta.glob('estudo-*.svg'), key=lambda a: int(a.stem.split('-')[1]))
        if len(paginas) != 2:
            sys.exit(f'Esperava 2 trechos, saíram {len(paginas)}.')
        unica = emendar([a.read_text(encoding='utf-8') for a in paginas])
    achadas = re.search(r'PARTES ([^;\n]*);', mensagens)
    partes = partes or (achadas.group(1) if achadas else '')
    svg = unica
    if 'class="n"' not in svg:
        sys.exit('Nenhuma nota marcada no SVG.')
    # sem os elos "textedit://" (trazem caminhos do computador) e com a cor do tema do app
    svg = re.sub(r'<a [^>]*textedit:[^>]*>\s*|\s*</a>', '', svg)
    svg = re.sub(r'<style.*?</style>', '', svg, flags=re.S)
    # cada parte tem de começar com uma sílaba por voz que canta ali; senão a letra escorregou
    avisos = []
    for parte in filter(None, partes.split(',')):
        nome, t = parte.split('=')
        notas = len(set(re.findall(rf'data-v="(\w+)" data-t="{float(t)}"', svg)))
        silabas = svg.count(f'class="s" data-t="{float(t)}"')
        if silabas < notas:
            avisos.append(f'parte {nome} (semínima {t}): {notas} vozes cantam e há {silabas} sílabas')
    return svg.replace('<svg ', f'<svg data-partes="{partes}" ', 1), avisos

def main(sistema, canto, saida, partes=''):
    svg, avisos = gerar_svg(sistema, canto, partes)
    for a in avisos:
        print('ATENÇÃO:', a, '- confira a letra.')
    (pathlib.Path(__file__).resolve().parent.parent / "repertorio").mkdir(exist_ok=True)
    destino = pathlib.Path(__file__).resolve().parent.parent / 'repertorio' / f'{saida}.svg'
    destino.write_text(svg, encoding='utf-8')
    print(destino, len(svg), 'bytes;', svg.count('class="n"'), 'notas')

if __name__ == '__main__':
    if len(sys.argv) not in (4, 5):
        sys.exit(__doc__)
    main(*sys.argv[1:])
