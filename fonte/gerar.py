"""Gera index.html a partir de modelo.html. Uso: python3 fonte/gerar.py"""
import pathlib
NOME = 'Percepção'  # nome do app na tela e na Tela de Início; troque só aqui
raiz = pathlib.Path(__file__).parent
(raiz.parent / 'index.html').write_text((raiz / 'modelo.html').read_text(encoding='utf-8').replace('{{AFINACAO}}', (raiz / 'afinacao.js').read_text(encoding='utf-8')).replace('{{NOME}}', NOME), encoding='utf-8')
