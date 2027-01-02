"""Gera index.html e sw.js a partir de fonte/. Uso: python3 fonte/gerar.py"""
import pathlib
NOME = 'Coda'  # nome do app na tela e na Tela de Início; troque só aqui
VERSAO = '46'  # suba a cada publicação (vai para a tela e para o cache)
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
def voz():  # o sintetizador num arquivo só, que o app roda fora da tela (Worker)
    limpar = lambda t: '\n'.join(l for l in t.replace('export ', '').split('\n') if not l.startswith('import '))
    uni = limpar(ler('voz/uni.js')).replace('function fft(', 'function fftU(').replace('fft(re, im);', 'fftU(re, im);').replace('fft(r, x)', 'fftU(r, x)')
    return '\n'.join(['// Gerado por fonte/gerar.py a partir de fonte/voz/. Parâmetros ajustados sobre VocalSet, CRPIH UVigo GL Voices e emoUERJ (CC BY 4.0).',
                      limpar(ler('voz/vogal.js')), uni, 'const VOZES=' + ler('voz/vozes.json') + ';', 'const CONS=' + ler('voz/cons.json') + ';', 'const CONS_F=' + ler('voz/cons-f.json') + ';', ler('voz/trabalhador.js')])
gravar('index.html', montar(False))
gravar('voz.js', voz())
# Bancada de teste, em bancada/, aberta pela aba Testes do maestro. O <base> faz letras, lib e sw.js virem da raiz.
(raiz.parent / 'bancada').mkdir(exist_ok=True)
gravar('bancada/index.html', montar(True).replace('<meta charset="utf-8">', '<meta charset="utf-8"><base href="../">')
    .replace('<div id="app" hidden>', '<div id="app" hidden>\n<a class="voltar-app" href="./">‹ Voltar ao app</a>'))
gravar('sw.js', ler('sw.modelo.js').replace('{{VERSAO}}', VERSAO))
