#!/usr/bin/env python3
"""Gera a partitura de estudo da Coda (uma linha só, em SVG) a partir do sistema de repertório.

    python3 ferramentas/partitura.py CAMINHO/sistema-repertorio exemplo-satb ave-verum

Usa o conteúdo (partituras/<canto>/musica.ily) e o estilo "finale" de lá, sem alterar nada.
Cada cabeça de nota sai marcada no SVG com voz, momento, duração, altura e andamento:
o app tira dali o cursor e o som. Precisa de LilyPond 2.24 e da fonte Magistra instalada
(ferramentas/maestro/converter.py --instalar, no sistema de repertório).
A letra sai em EB Garamond (a mesma de letras/): onde não houver a Garamond do Windows,
aponte o nome "Garamond" para ela no fontconfig, senão o espaçamento da letra sai errado.

O repositório da Coda é público: só entram aqui peças em domínio público ou de exemplo.
"""
import pathlib, re, subprocess, sys

MARCAS = r'''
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
\paper {
  page-breaking = #ly:one-line-auto-height-breaking
  top-margin = 2\mm bottom-margin = 2\mm left-margin = 2\mm right-margin = 2\mm
  oddFooterMarkup = ##f evenFooterMarkup = ##f oddHeaderMarkup = ##f evenHeaderMarkup = ##f
}
\layout {
  \context { \Voice \consists #Estudo_engraver }
  \context { \Staff \consists #Pauta_estudo_engraver }
}
'''

def main(sistema, canto, saida):
    sistema = pathlib.Path(sistema).resolve()
    sys.path.insert(0, str(sistema / 'gerador'))
    import gerar
    meta = gerar.ler_meta(canto)
    ly = gerar.montar_ly(meta, 'coro-quatro-pautas', None, None, None, avulsa=False,
                         sem_titulo=True, quebras=False, estilo='finale')
    antes, modelo = ly.rstrip('\n').rsplit('\n', 1)
    pasta = sistema / 'saida' / canto
    pasta.mkdir(parents=True, exist_ok=True)
    arq = pasta / 'estudo.ly'
    arq.write_text('\n'.join([antes, MARCAS, modelo, '']), encoding='utf-8')
    gerar.rodar_lilypond(arq, ['svg'])
    svg = arq.with_suffix('.svg').read_text(encoding='utf-8')
    if 'class="n"' not in svg:
        sys.exit('Nenhuma nota marcada no SVG.')
    # sem os elos "textedit://" (trazem caminhos do computador) e com a cor do tema do app
    svg = re.sub(r'<a [^>]*textedit:[^>]*>\s*|\s*</a>', '', svg)
    svg = re.sub(r'<style.*?</style>', '', svg, flags=re.S)
    destino = pathlib.Path(__file__).resolve().parent.parent / 'repertorio' / f'{saida}.svg'
    destino.write_text(svg, encoding='utf-8')
    print(destino, len(svg), 'bytes;', svg.count('class="n"'), 'notas')

if __name__ == '__main__':
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    main(*sys.argv[1:])
