# Lector de pistas .ENV de Motocross Madness 2 (FAOE + RS2), según el formato documentado en openmcm2 (MIT/Apache)
import struct, sys, os
def key_for(name):
    k = 0xfa
    for c in name.lower().encode():
        k = ((((k + 3) & 255) ^ c) + k) & 255
    return k
def cipher(b, key):
    out = bytearray(len(b)); k = key
    for i, c in enumerate(b):
        out[i] = k ^ c; k = (k + c) & 255
    return out
def read(path):
    d = open(path, 'rb').read(); assert d[:4] == b'FAOE'; body = d[4:]; key = key_for(os.path.basename(path))
    hdr = cipher(body[:min(len(body), 200000)], key); assert hdr[:4] == b'RS2\0', hdr[:8]
    n = struct.unpack_from('<I', hdr, 4)[0]; p = 8; E = {}
    for _ in range(n):
        ln = struct.unpack_from('<I', hdr, p)[0]; p += 4; nm = bytes(hdr[p:p + ln]).rstrip(b'\0').decode('latin1'); p += ln
        off, sz = struct.unpack_from('<II', hdr, p); p += 8
        E[nm] = (off, sz)
    return {nm: bytes(cipher(body[o:o + s], key)) for nm, (o, s) in E.items()}
if __name__ == '__main__':
    A = read(sys.argv[1])
    for k, v in A.items(): print(' ', k, len(v), v[:16])
