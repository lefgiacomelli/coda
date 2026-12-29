"""Gera index.html e sw.js a partir de fonte/. Uso: python3 fonte/gerar.py"""
import pathlib
NOME = 'Percepção'  # nome do app na tela e na Tela de Início; troque só aqui
VERSAO = '6'  # suba a cada publicação (vai para a tela e para o cache)
raiz = pathlib.Path(__file__).parent
ler = lambda nome: (raiz / nome).read_text(encoding='utf-8')
gravar = lambda nome, texto: (raiz.parent / nome).write_text(texto, encoding='utf-8')
js = '\n'.join(p.read_text(encoding='utf-8') for p in sorted((raiz / 'js').glob('*.js')))
html = ler('modelo.html').replace('{{CSS}}', ler('estilo.css')).replace('{{JS}}', js)
gravar('index.html', html.replace('{{NOME}}', NOME).replace('{{VERSAO}}', VERSAO))
gravar('sw.js', ler('sw.modelo.js').replace('{{VERSAO}}', VERSAO))
