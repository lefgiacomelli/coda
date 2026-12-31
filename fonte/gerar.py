"""Gera index.html e sw.js a partir de fonte/. Uso: python3 fonte/gerar.py"""
import pathlib
NOME = 'Percepção'  # nome do app na tela e na Tela de Início; troque só aqui
VERSAO = '15'  # suba a cada publicação (vai para a tela e para o cache)
# True: a página é a bancada de teste (fonte/teste/). False: volta o app completo, que continua inteiro em fonte/js/.
BANCADA = True
raiz = pathlib.Path(__file__).parent
ler = lambda nome: (raiz / nome).read_text(encoding='utf-8')
gravar = lambda nome, texto: (raiz.parent / nome).write_text(texto, encoding='utf-8')
def montar(bancada):
    partes = sorted((raiz / 'js').glob('*.js'))
    css = ler('estilo.css')
    if bancada:  # os elementos fixos e os geradores de perguntas (00 a 74) e, depois, a bancada
        partes = [p for p in partes if p.name < '80'] + sorted((raiz / 'teste').glob('*.js'))
        css += ler('teste.css')
    js = '\n'.join(p.read_text(encoding='utf-8') for p in partes)
    html = ler('modelo.html').replace('{{CSS}}', css).replace('{{JS}}', js)
    return html.replace('{{NOME}}', NOME).replace('{{VERSAO}}', VERSAO)
gravar('index.html', montar(BANCADA))
# Prévia do app completo, em previa/, enquanto a raiz é a bancada. O <base> faz letras, lib e sw.js virem da raiz.
(raiz.parent / 'previa').mkdir(exist_ok=True)
gravar('previa/index.html', montar(False).replace('<meta charset="utf-8">', '<meta charset="utf-8"><base href="../">')
    .replace('<div id="app" hidden>', '<div id="app" hidden>\n<a class="voltar-testes" href="./">‹ Voltar aos testes</a>'))
gravar('sw.js', ler('sw.modelo.js').replace('{{VERSAO}}', VERSAO))
