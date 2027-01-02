#!/usr/bin/env python3
"""Traz os números de uma voz (formato do modelo.json: vogais, cons, locus, ref_hz, G) para fonte/voz/.

    python3 ferramentas/voz_dados.py VOZ.json NOME FASE.json

NOME: soprano, contralto, tenor ou baixo. FASE.json: de onde vêm fase_fonte e modulacao, se VOZ.json não trouxer.
Só números medidos; nenhum áudio.
"""
import json, pathlib, sys

CAMPOS = ['c', 'tipo', 'dur', 'co', 'lv', 'B', 'cl', 'env', 'Ec', 'E1', 'E2', 'vot', 'fecho', 'Lc', 'niv_cv', 'niv_vc']

def limpa(o):
    if isinstance(o, dict): return {k: limpa(v) for k, v in o.items()}
    if isinstance(o, list): return [limpa(v) for v in o]
    return round(o, 3) if isinstance(o, float) else o

def plano(b):   # B das fricativas em uma lista só: instantes x 24 faixas
    return [x for l in b for x in plano(l if isinstance(l, list) else [l])] if b and isinstance(b[0], list) else b

def main(arquivo, nome, fase):
    v, f = (json.load(open(a, encoding='utf-8')) for a in (arquivo, fase))
    cons = {k: {c: (plano(x[c]) if c == 'B' else x[c]) for c in CAMPOS if c in x} for k, x in v['cons'].items()}
    saida = dict(vogais={k: [dict(hz=a['hz'], p=a['p'], r=a['r']) for a in A] for k, A in v['vogais'].items()}, cons=cons,
                 locus={k: dict(tau=x['tau'], P=x['P']) for k, x in v['locus'].items()}, ref_hz=v['ref_hz'],
                 fase_fonte=v.get('fase_fonte', f['fase_fonte']), modulacao=v.get('modulacao', f['modulacao']),
                 ganho=v.get('G') or v.get('estouro') or {})
    destino = pathlib.Path(__file__).resolve().parent.parent / 'fonte' / 'voz' / f'voz-{nome}.json'
    destino.write_text(json.dumps(limpa(saida), ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(destino.name, destino.stat().st_size, 'bytes')

if __name__ == '__main__':
    if len(sys.argv) != 4: sys.exit(__doc__)
    main(*sys.argv[1:])
