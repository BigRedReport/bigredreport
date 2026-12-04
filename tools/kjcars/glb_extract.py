# Lee un .glb (glTF binario) sin Blender: triángulos en coordenadas del mundo con pieza, material y color del material
import sys, json, struct, io, pickle, numpy as np
from PIL import Image
def load(path):
    d = open(path, 'rb').read(); L = struct.unpack_from('<I', d, 12)[0]; J = json.loads(d[20:20 + L]); o = 20 + L; BL = struct.unpack_from('<I', d, o)[0]; BIN = d[o + 8:o + 8 + BL]
    CT = {5120: 'b', 5121: 'B', 5122: 'h', 5123: 'H', 5125: 'I', 5126: 'f'}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
    def acc(i):
        a = J['accessors'][i]; bv = J['bufferViews'][a['bufferView']]; t = CT[a['componentType']]; n = NC[a['type']]; st = bv.get('byteStride', 0); off = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
        sz = struct.calcsize(t) * n
        if not st or st == sz: return np.frombuffer(BIN, t, a['count'] * n, off).reshape(a['count'], n).astype(float)
        return np.array([struct.unpack_from('<%d%s' % (n, t), BIN, off + k * st) for k in range(a['count'])], float)
    def img_avg(ti):
        try:
            src = J['textures'][ti]['source']; bv = J['bufferViews'][J['images'][src]['bufferView']]; b = BIN[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']]
            return np.asarray(Image.open(io.BytesIO(b)).convert('RGB').resize((32, 32))).reshape(-1, 3).mean(0) / 255
        except Exception: return None
    mats = []
    for m in J['materials']:
        pb = m.get('pbrMetallicRoughness', {}); c = np.array(pb.get('baseColorFactor', [1, 1, 1, 1])[:3]); t = pb.get('baseColorTexture')
        if t is not None: a = img_avg(t['index']); c = c * a if a is not None else c
        mats.append((m.get('name', '?'), tuple(np.round(c, 3)), t is not None))
    def q2m(q):
        x, y, z, w = q; return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
    def local(n):
        if 'matrix' in n: return np.array(n['matrix']).reshape(4, 4).T
        M = np.eye(4); M[:3, :3] = q2m(n.get('rotation', [0, 0, 0, 1])) @ np.diag(n.get('scale', [1, 1, 1])); M[:3, 3] = n.get('translation', [0, 0, 0]); return M
    tris = []
    def walk(i, P):
        n = J['nodes'][i]; W = P @ local(n)
        if 'mesh' in n:
            for pr in J['meshes'][n['mesh']]['primitives']:
                V = acc(pr['attributes']['POSITION']); V = (np.c_[V, np.ones(len(V))] @ W.T)[:, :3]; I = acc(pr['indices']).astype(int).reshape(-1) if 'indices' in pr else np.arange(len(V)); mi = pr.get('material', 0)
                for a, b, c in I.reshape(-1, 3): tris.append((tuple(V[a]), tuple(V[b]), tuple(V[c]), mats[mi][0], n.get('name', ''), mats[mi][1]))
        for c in n.get('children', []): walk(c, W)
    for r in J['scenes'][J.get('scene', 0)]['nodes']: walk(r, np.eye(4))
    return tris, mats
if __name__ == '__main__':
    tris, mats = load(sys.argv[1]); pickle.dump(tris, open(sys.argv[2], 'wb')); print(len(tris), 'triángulos'); [print(m) for m in mats]
