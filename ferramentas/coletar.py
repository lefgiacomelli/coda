"""Copia do Firestore o que foi coletado e, com --apagar, remove do banco o que foi copiado e conferido.

Uso: python3 ferramentas/coletar.py DESTINO [--apagar]
DESTINO fica FORA do repositório (é público). Conta: variáveis COLETOR_EMAIL e COLETOR_SENHA.
Traz coletas/ e bancada/ (comentários e gravações do modo de teste) e uma cópia dos treinos (nunca apagados).
"""
import base64, json, os, pathlib, sys, time, urllib.parse, urllib.request

PROJETO = 'percepcao-sacrum-cor'
CHAVE = 'AIzaSyBgL4ob3ALE-YYuVTFfGRwmju5COvcIwZI'  # chave pública do app da Web
EMULADOR = os.environ.get('FIRESTORE_EMULATOR_HOST')
BANCO = (f'http://{EMULADOR}' if EMULADOR else 'https://firestore.googleapis.com') + f'/v1/projects/{PROJETO}/databases/(default)/documents'
ENTRADA = (f"http://{os.environ['FIREBASE_AUTH_EMULATOR_HOST']}/" if EMULADOR else 'https://') + 'identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=' + CHAVE


def pedir(url, corpo=None, ficha=None, metodo=None):
    cabecas = {'Content-Type': 'application/json'}
    if ficha:
        cabecas['Authorization'] = 'Bearer ' + ficha
    dados = None if corpo is None else json.dumps(corpo).encode()
    with urllib.request.urlopen(urllib.request.Request(url, dados, cabecas, method=metodo), timeout=60) as r:
        return json.loads(r.read() or b'{}')


def listar(colecao, ficha):
    pagina = ''
    while True:
        r = pedir(f'{BANCO}/{colecao}?pageSize=100{pagina}', ficha=ficha)
        yield from r.get('documents', [])
        if 'nextPageToken' not in r:
            return
        pagina = '&pageToken=' + urllib.parse.quote(r['nextPageToken'])


def gravar(arquivo, conteudo):
    """Grava e relê: só conta como copiado o que volta igual do disco."""
    arquivo.parent.mkdir(parents=True, exist_ok=True)
    arquivo.write_bytes(conteudo)
    if arquivo.read_bytes() != conteudo:
        sys.exit(f'Cópia não confere: {arquivo}. Nada foi apagado.')


def texto(doc):
    return doc['fields']['texto']['stringValue']


def main():
    argumentos = [a for a in sys.argv[1:] if a != '--apagar']
    if len(argumentos) != 1:
        sys.exit(__doc__)
    destino = pathlib.Path(argumentos[0]).resolve() / time.strftime('%Y%m%d-%H%M%S')
    if pathlib.Path(__file__).resolve().parents[1] in destino.parents:
        sys.exit('O destino não pode ficar dentro do repositório.')
    ficha = pedir(ENTRADA, {'email': os.environ['COLETOR_EMAIL'], 'password': os.environ['COLETOR_SENHA'], 'returnSecureToken': True})['idToken']

    copiados = []
    for colecao in ('coletas', 'bancada'):
        docs = {d['name'].split('/')[-1]: d for d in listar(colecao, ficha)}
        for nome, doc in docs.items():
            gravar(destino / colecao / f'{nome}.json', json.dumps(doc, ensure_ascii=False, indent=1).encode())
            copiados.append(doc)
        if colecao == 'coletas':
            for nome, doc in docs.items():
                bytes_ = doc['fields']['dados'].get('bytesValue')
                if bytes_:
                    gravar(destino / 'audios' / nome, base64.b64decode(bytes_))
        else:  # remonta as gravações enviadas pelo modo de teste
            for nome, doc in docs.items():
                if not nome.endswith('-audios'):
                    continue
                codigo = nome[:-len('-audios')]
                for a in json.loads(texto(doc)):
                    partes = [f"{codigo}-a{a['id']}-{k}" for k in range(a['partes'])]
                    if all(p in docs for p in partes):  # as que faltam já foram copiadas e apagadas antes
                        gravar(destino / 'audios' / f"{a['id']}-{pathlib.Path(a['nome']).name}", base64.b64decode(''.join(texto(docs[p]) for p in partes)))

    treinos = pedir(f'{BANCO}:runQuery', {'structuredQuery': {'from': [{'collectionId': 'treinos', 'allDescendants': True}]}}, ficha)
    gravar(destino / 'treinos.json', json.dumps([t['document'] for t in treinos if 'document' in t], ensure_ascii=False).encode())
    print(f'{len(copiados)} documentos copiados e conferidos em {destino}')

    if '--apagar' in sys.argv:
        ficaram = 0
        for doc in copiados:  # se o documento mudou depois da cópia, o banco recusa e ele fica
            try:
                pedir(BANCO + ':commit', {'writes': [{'delete': doc['name'], 'currentDocument': {'updateTime': doc['updateTime']}}]}, ficha)
            except urllib.error.HTTPError as e:
                ficaram += 1
                print('Não apagado:', doc['name'].split('/')[-1], e.code)
        print(f'Apagados do banco: {len(copiados) - ficaram}. Ficaram: {ficaram}.')


if __name__ == '__main__':
    main()
