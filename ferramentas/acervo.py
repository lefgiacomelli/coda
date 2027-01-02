#!/usr/bin/env python3
"""Publica o acervo do sistema de repertório na Coda, cifrado.

    python3 ferramentas/acervo.py CAMINHO/sistema-repertorio ARQUIVO_DA_CHAVE [--prontos PASTA | --so-textos]

O repositório da Coda é público e o acervo tem harmonizações protegidas: nada aqui vai em claro.
Cada partitura é comprimida e cifrada (AES-256-GCM) em acervo/<nome sem sentido>.bin, e o índice
(títulos, autores, filtros) em acervo/indice.bin. A chave NÃO entra no repositório nem no banco:
o maestro a cola no app e a manda aos cantores. Se o arquivo da chave não existir, é criado;
trocar a chave exige gerar tudo de novo e todos colarem a nova.
Precisa de: cryptography, e do que partitura.py pede. --prontos reaproveita SVGs já gerados.
"""
import gzip, hashlib, hmac, json, os, pathlib, re, secrets, sys, tomllib

from cryptography.hazmat.primitives.ciphers.aead import AESGCM

import converter
import partitura

RAIZ = pathlib.Path(__file__).resolve().parent.parent
ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
AUTORES = {'Lasso': 'Lasso', 'Picchi': 'Picchi', 'Frisina': 'Frisina', 'Palombella': 'Palombella',
           'Miserachs': 'Miserachs', 'Ravanello': 'Ravanello', 'Solli': 'Solli', 'Viadana': 'Viadana',
           'Cima': 'Cima', 'Panzeri': 'Panzeri', 'Willcocks': 'Willcocks', 'Bas': 'Bas',
           'Mosteiro da Ressurreição': 'Mosteiro da Ressurreição', 'regorian': 'Gregoriano', 'Graduale': 'Gregoriano'}

def chave_de(arquivo):
    arquivo = pathlib.Path(arquivo)
    if not arquivo.exists():
        texto = ''.join(secrets.choice(ABC) for _ in range(28))
        arquivo.write_text('-'.join(texto[i:i + 4] for i in range(0, 28, 4)) + '\n')
    normal = re.sub('[^A-Z0-9]', '', arquivo.read_text().upper())
    if len(normal) < 24:
        sys.exit('Chave curta demais.')
    return hashlib.sha256(normal.encode()).digest()   # o app faz a mesma conta

def nome_cifrado(chave, ident):
    return hmac.new(chave, ident.encode(), hashlib.sha256).hexdigest()[:20] + '.bin'

def cifrar(chave, destino, texto):
    claro = gzip.compress(texto.encode(), mtime=0)
    # vetor derivado do conteúdo: gerar de novo sem mudança dá o mesmo arquivo
    vetor = hmac.new(chave, claro, hashlib.sha256).digest()[:12]
    destino.write_bytes(vetor + AESGCM(chave).encrypt(vetor, claro, None))

def momento(titulo, modelo):
    t = titulo.lower()
    for regra, nome in ((r'tende piedade|kyrie', 'Ato penitencial'), (r'^glória$', 'Glória'), (r'aleluia|aclamação', 'Aclamação'),
                        (r'^credo', 'Credo'), (r'^santo', 'Santo'), (r'cordeiro', 'Cordeiro'), (r'pai.nosso', 'Pai-nosso'),
                        (r'\bsl \d|salmo', 'Salmo e antífona')):
        if re.search(regra, t):
            return nome
    return 'Salmo e antífona' if modelo == 'antifona-salmo' else 'Outros cantos'

def ficha(pasta):
    meta = tomllib.loads((pasta / 'meta.toml').read_text(encoding='utf-8'))
    titulo = meta.get('titulo', pasta.name)
    if titulo == pasta.name:
        titulo = f'Sem título ({pasta.name})'
    autor = meta.get('compositor', '')
    autores = sorted({v for k, v in AUTORES.items() if re.search(k + r'\b' if k == 'Bas' else k, autor)})
    revisar = bool(re.search('revis|experimental|conferir|amostra reservada', meta.get('estado', '')))
    return {'titulo': titulo.replace(' (exemplo)', ''), 'autor': autor, 'autores': autores,
            'momento': momento(titulo, (meta.get('modelos') or [''])[0]), 'revisar': revisar}

def juntar_texto(chave, sistema, f, destino):
    """O texto leve da peça, que o app monta no aparelho (converter.py)."""
    try:
        texto = converter.converter(sistema, f['id'])
    except (Exception, SystemExit) as e:
        print('SEM TEXTO', f['id'], e)
        return
    f['texto'] = nome_cifrado(chave, f['id'] + '.coda')
    cifrar(chave, destino / f['texto'], texto)

def so_textos(sistema, arquivo_chave):
    """Acrescenta os textos ao acervo já publicado, sem gerar de novo as partituras."""
    sistema = pathlib.Path(sistema).resolve()
    chave, destino = chave_de(arquivo_chave), RAIZ / 'acervo'
    dados = (destino / 'indice.bin').read_bytes()
    indice = json.loads(gzip.decompress(AESGCM(chave).decrypt(dados[:12], dados[12:], None)))
    for f in indice:
        juntar_texto(chave, sistema, f, destino)
    cifrar(chave, destino / 'indice.bin', json.dumps(indice, ensure_ascii=False))
    print(sum('texto' in f for f in indice), 'de', len(indice), 'peças com texto')

def main(sistema, arquivo_chave, prontos=None):
    sistema = pathlib.Path(sistema).resolve()
    chave = chave_de(arquivo_chave)
    destino = RAIZ / 'acervo'
    destino.mkdir(exist_ok=True)
    pastas = [d for d in (sistema / 'partituras').iterdir() if (d / 'musica.ily').exists() and not d.name.startswith('_')]
    # acervo antes das saídas de teste; teste-k2 (antífona completa) antes de teste-k
    pastas.sort(key=lambda d: (d.name.startswith('teste-') * 2 + d.name.startswith('corpus-'), d.name != 'teste-k2', d.name))
    indice, titulos, falhas = [], set(), []
    for d in pastas:
        f = ficha(d)
        igual = re.sub(r'\W', '', re.split(' [–-] ', f['titulo'])[0].lower())
        if igual in titulos:
            continue   # a mesma música já entrou
        try:
            pronto = pathlib.Path(prontos) / f'{d.name}.svg' if prontos else None
            if pronto and pronto.exists():
                svg = pronto.read_text(encoding='utf-8')
            else:
                svg, avisos = partitura.gerar_svg(sistema, d.name)
                for a in avisos:
                    print('ATENÇÃO', d.name, a)
        except (Exception, SystemExit) as e:
            falhas.append(d.name); print('FALHA', d.name, e); continue
        titulos.add(igual)
        vozes = set(re.findall(r'class="n" data-v="(\w+)"', svg))
        f['formacao'] = 'Uníssono' if vozes == {'melodia'} else 'Antífona e coro' if 'melodia' in vozes else f'Coro a {len(vozes)} vozes'
        f['id'] = d.name
        f['arquivo'] = nome_cifrado(chave, d.name)
        cifrar(chave, destino / f['arquivo'], svg)
        juntar_texto(chave, sistema, f, destino)
        indice.append(f)
    indice.sort(key=lambda f: f['titulo'].lower())
    cifrar(chave, destino / 'indice.bin', json.dumps(indice, ensure_ascii=False))
    usados = {f.get(k) for f in indice for k in ('arquivo', 'texto')}
    for velho in destino.glob('*.bin'):
        if velho.name != 'indice.bin' and velho.name not in usados:
            velho.unlink()
    print(len(indice), 'peças;', 'falharam: ' + ', '.join(falhas) if falhas else 'nenhuma falha')

if __name__ == '__main__':
    a = sys.argv[1:]
    prontos = None
    if '--so-textos' in a:
        a.remove('--so-textos')
        sys.exit(so_textos(*a))
    if '--prontos' in a:
        i = a.index('--prontos'); prontos = a[i + 1]; del a[i:i + 2]
    if len(a) != 2:
        sys.exit(__doc__)
    main(*a, prontos=prontos)
