# Lector mínimo de .blend (Blender 2.8-4.x, punteros de 8 bytes, little endian)
import struct
class Blend:
    def __init__(s, path):
        d = s.d = open(path, 'rb').read()
        assert d[:7] == b'BLENDER' and d[7:8] == b'-' and d[8:9] == b'v', d[:12]
        p = 12; s.blocks = []; s.byptr = {}
        while p < len(d):
            code, ln, old, sdna, cnt = struct.unpack_from('<4sIQII', d, p); p += 24
            b = dict(code=code.rstrip(b'\0').decode('latin1'), len=ln, old=old, sdna=sdna, cnt=cnt, off=p)
            s.blocks.append(b); s.byptr[old] = b; p += ln
            if b['code'] == 'ENDB': break
        s.parse_dna(next(b for b in s.blocks if b['code'] == 'DNA1'))
    def parse_dna(s, b):
        d = s.d; p = b['off'] + 8; o0 = b['off']
        def al(): nonlocal p; p = o0 + ((p - o0 + 3) & ~3)
        n = struct.unpack_from('<I', d, p)[0]; p += 4; names = []
        for _ in range(n): e = d.index(b'\0', p); names.append(d[p:e].decode()); p = e + 1
        al(); p += 4; n = struct.unpack_from('<I', d, p)[0]; p += 4; types = []
        for _ in range(n): e = d.index(b'\0', p); types.append(d[p:e].decode()); p = e + 1
        al(); p += 4; tlen = struct.unpack_from('<%dH' % n, d, p); p += 2 * n
        al(); p += 4; n = struct.unpack_from('<I', d, p)[0]; p += 4; structs = []
        for _ in range(n):
            t, nf = struct.unpack_from('<HH', d, p); p += 4; f = []
            for _ in range(nf): ft, fn = struct.unpack_from('<HH', d, p); p += 4; f.append((types[ft], names[fn]))
            structs.append((types[t], f))
        s.names, s.types, s.tlen, s.structs = names, types, tlen, structs
        s.sidx = {t: i for i, (t, _) in enumerate(structs)}
        s.layout = {}
        for t, f in structs:
            off = 0; L = {}
            for ft, fn in f:
                sz = s.fsize(ft, fn); L[s.clean(fn)] = (off, ft, fn); off += sz
            s.layout[t] = (L, off)
    @staticmethod
    def clean(fn): return fn.lstrip('*').split('[')[0].replace('(', '').replace(')', '').lstrip('*')
    def fsize(s, ft, fn):
        import re
        mul = 1
        for m in re.findall(r'\[(\d+)\]', fn): mul *= int(m)
        if fn.startswith('*') or fn.startswith('(*'): return 8 * mul
        return s.tlen[s.types.index(ft)] * mul
    def get(s, b, stype, field, base=None, idx=0):
        L, sz = s.layout[stype]; off, ft, fn = L[field]; p = (b['off'] if base is None else base) + idx * sz + off
        d = s.d
        if fn.startswith('*') or fn.startswith('(*'): return struct.unpack_from('<Q', d, p)[0]
        import re
        dims = [int(m) for m in re.findall(r'\[(\d+)\]', fn)]; cnt = 1
        for m in dims: cnt *= m
        fmt = {'float': 'f', 'int': 'i', 'short': 'h', 'char': 'b', 'uchar': 'B', 'double': 'd', 'int64_t': 'q', 'uint64_t': 'Q', 'ushort': 'H', 'uint': 'I', 'int8_t': 'b', 'uint8_t': 'B'}.get(ft)
        if ft == 'char' and dims: return d[p:p + cnt].split(b'\0')[0].decode('latin1')
        if fmt is None: return p   # struct anidado: devuelve el desplazamiento
        v = struct.unpack_from('<%d%s' % (cnt, fmt), d, p)
        return v if dims else v[0]
    def of(s, code): return [b for b in s.blocks if b['code'] == code]
    def stype(s, b): return s.structs[b['sdna']][0]
