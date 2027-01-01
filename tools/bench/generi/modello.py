"""Dal YAMNet originale al modello della pagina: via l'ultimo strato (i 521 punteggi), escono i 1.024 valori che lo precedono.
python modello.py <yamnet originale.tflite> <uscita.tflite>      (serve: pip install ai-edge-litert)
La classe "Music" si rifà da quei valori con la sua riga dell'ultimo strato: allena.py la scrive in js/generi-pesi.js."""
import io, sys, zipfile
import numpy as np, flatbuffers
from ai_edge_litert import schema_py_generated as T
EMB = 'tower0/network/layer28/reduce_mean'; FC = 'tower0/network/layer29/fc/MatMul'; MUSIC = 132

def ultimo(f):
    """riga "Music" dell'ultimo strato: logit = b + w * valori"""
    from ai_edge_litert.interpreter import Interpreter
    I = Interpreter(f, experimental_preserve_all_tensors=True); I.allocate_tensors()
    D = {d['name']: d for d in I.get_tensor_details()}; d, b = D[FC], D['network/layer29/fc/biases']
    return I.get_tensor(d['index'])[MUSIC] * d['quantization'][0], float(I.get_tensor(b['index'])[MUSIC] * b['quantization'][0])

def taglia(f, uscita):
    raw = open(f, 'rb').read(); M = T.ModelT.InitFromObj(T.Model.GetRootAs(raw, 0)); g = M.subgraphs[0]
    nome = lambda i: (g.tensors[i].name or b'').decode(); emb = next(i for i in range(len(g.tensors)) if nome(i) == EMB)
    k = next(j for j, o in enumerate(g.operators) if emb in o.outputs); deq = g.operators[-1]; out = g.outputs[0]
    assert M.operatorCodes[deq.opcodeIndex].builtinCode == T.BuiltinOperator.DEQUANTIZE and out in deq.outputs
    # valori int8 [1,1,1,1024] -> [1,1024] -> numeri con la virgola
    c = T.OperatorCodeT(); c.builtinCode = c.deprecatedBuiltinCode = T.BuiltinOperator.RESHAPE; c.version = 1; M.operatorCodes.append(c)
    bs = T.BufferT(); bs.data = np.frombuffer(np.array([1, 1024], np.int32).tobytes(), np.uint8); M.buffers.append(bs); be = T.BufferT(); M.buffers.append(be)
    sh = T.TensorT(); sh.name = b'forma'; sh.shape = [2]; sh.type = T.TensorType.INT32; sh.buffer = len(M.buffers) - 2
    fl = T.TensorT(); fl.name = b'valori'; fl.shape = [1, 1024]; fl.type = T.TensorType.INT8; fl.buffer = len(M.buffers) - 1; fl.quantization = g.tensors[emb].quantization
    g.tensors += [sh, fl]; n = len(g.tensors)
    r = T.OperatorT(); r.opcodeIndex = len(M.operatorCodes) - 1; r.inputs = [emb, n - 2]; r.outputs = [n - 1]; r.builtinOptionsType = T.BuiltinOptions.ReshapeOptions; r.builtinOptions = T.ReshapeOptionsT(); r.builtinOptions.newShape = [1, 1024]
    deq.inputs = [n - 1]; g.tensors[out].shape = [1, 1024]; g.tensors[out].shapeSignature = None
    vivi = {i for o in g.operators[:k + 1] for i in o.inputs}
    for o in g.operators[k + 1:-1]:                       # i pesi dell'ultimo strato non servono più
        for i in o.inputs:
            if i not in vivi and i != emb: M.buffers[g.tensors[i].buffer].data = None; g.tensors[i].shape = [0]
    g.operators = g.operators[:k + 1] + [r, deq]
    B = flatbuffers.Builder(len(raw)); B.Finish(M.Pack(B), b'TFL3')
    z = io.BytesIO()                                      # MediaPipe vuole un nome per ogni uscita: qui sono solo numeri
    with zipfile.ZipFile(z, 'w') as Z: Z.writestr(zipfile.ZipInfo('yamnet_label_list.txt', (2026, 1, 1, 0, 0, 0)), '\n'.join(map(str, range(1024))))
    open(uscita, 'wb').write(bytes(B.Output()) + z.getvalue())

if __name__ == '__main__':
    taglia(sys.argv[1], sys.argv[2])
    from ai_edge_litert.interpreter import Interpreter
    a = Interpreter(sys.argv[1], experimental_preserve_all_tensors=True); b = Interpreter(sys.argv[2]); a.allocate_tensors(); b.allocate_tensors()
    e = next(d for d in a.get_tensor_details() if d['name'] == EMB); w, q = ultimo(sys.argv[1]); R = np.random.RandomState(0); err = 0; em = 0
    for _ in range(50):
        x = (R.randn(15600) * R.uniform(.001, .3) + .1 * np.sin(np.arange(15600) * R.uniform(.01, 1))).astype(np.float32)
        for I in (a, b): d = I.get_input_details()[0]; I.set_tensor(d['index'], x.reshape(d['shape'])); I.invoke()
        v = b.get_tensor(b.get_output_details()[0]['index'])[0]; s, z = e['quantization']
        err = max(err, np.abs(v - (a.get_tensor(e['index']).reshape(-1).astype(float) - z) * s).max()); em = max(em, abs(1 / (1 + np.exp(-(v @ w + q))) - a.get_tensor(a.get_output_details()[0]['index'])[0][MUSIC]))
    print('uscita', v.shape, 'differenza massima dei valori', err, '| di "Music"', round(float(em), 3))
