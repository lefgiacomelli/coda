"""Gera index.html e sw.js a partir de fonte/. Uso: python3 fonte/gerar.py"""
import pathlib
NOME = 'Percepção'  # nome do app na tela e na Tela de Início; troque só aqui
VERSAO = '12'  # suba a cada publicação (vai para a tela e para o cache)
# True: a página é a bancada de teste (fonte/teste/). False: volta o app completo, que continua inteiro em fonte/js/.
BANCADA = True
raiz = pathlib.Path(__file__).parent
ler = lambda nome: (raiz / nome).read_text(encoding='utf-8')
gravar = lambda nome, texto: (raiz.parent / nome).write_text(texto, encoding='utf-8')
partes = sorted((raiz / 'js').glob('*.js'))
css = ler('estilo.css')
if BANCADA:  # os elementos fixos e os geradores de perguntas (00 a 74) e, depois, a bancada
    partes = [p for p in partes if p.name < '80'] + sorted((raiz / 'teste').glob('*.js'))
    css += ler('teste.css')
js = '\n'.join(p.read_text(encoding='utf-8') for p in partes)
html = ler('modelo.html').replace('{{CSS}}', css).replace('{{JS}}', js)
gravar('index.html', html.replace('{{NOME}}', NOME).replace('{{VERSAO}}', VERSAO))
gravar('sw.js', ler('sw.modelo.js').replace('{{VERSAO}}', VERSAO))
