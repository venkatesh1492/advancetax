"""Write a COFF object (.syso) holding RT_ICON + RT_GROUP_ICON resources for the Go linker."""
import struct, sys
SIZES = [16, 24, 32, 48, 64, 128, 256]
imgs = [open(f'/home/claude/app/icon/icon{s}.png', 'rb').read() for s in SIZES]
RT_ICON, RT_GROUP_ICON, LANG = 3, 14, 0x0409

# group icon directory (GRPICONDIR + GRPICONDIRENTRY[n])
grp = struct.pack('<HHH', 0, 1, len(imgs))
for i, (s, d) in enumerate(zip(SIZES, imgs)):
    w = 0 if s >= 256 else s
    grp += struct.pack('<BBBBHHIH', w, w, 0, 0, 1, 32, len(d), i + 1)

# leaf resources: (type, id, data)
leaves = [(RT_ICON, i + 1, d) for i, d in enumerate(imgs)] + [(RT_GROUP_ICON, 1, grp)]
types = sorted({t for t, _, _ in leaves})

def dir_hdr(n): return struct.pack('<IIHHHH', 0, 0, 0, 0, 0, n)
# sizes
DIR, ENT, DATA = 16, 8, 16
root_sz = DIR + ENT * len(types)
type_dirs = {t: [l for l in leaves if l[0] == t] for t in types}
off = root_sz
type_off = {}
for t in types: type_off[t] = off; off += DIR + ENT * len(type_dirs[t])
lang_off = {}
for t in types:
    for l in type_dirs[t]: lang_off[(t, l[1])] = off; off += DIR + ENT
data_entry_off = {}
for t in types:
    for l in type_dirs[t]: data_entry_off[(t, l[1])] = off; off += DATA
def align(x, a=8): return (x + a - 1) // a * a
data_off = {}
off = align(off)
for t in types:
    for l in type_dirs[t]: data_off[(t, l[1])] = off; off = align(off + len(l[2]))
total = off

buf = bytearray(total); relocs = []
def put(o, b): buf[o:o + len(b)] = b
put(0, dir_hdr(len(types)))
for i, t in enumerate(types): put(DIR + i * ENT, struct.pack('<II', t, 0x80000000 | type_off[t]))
for t in types:
    o = type_off[t]; put(o, dir_hdr(len(type_dirs[t])))
    for i, l in enumerate(type_dirs[t]): put(o + DIR + i * ENT, struct.pack('<II', l[1], 0x80000000 | lang_off[(t, l[1])]))
    for l in type_dirs[t]:
        k = (t, l[1]); lo = lang_off[k]; put(lo, dir_hdr(1)); put(lo + DIR, struct.pack('<II', LANG, data_entry_off[k]))
        de = data_entry_off[k]; put(de, struct.pack('<IIII', data_off[k], len(l[2]), 0, 0)); relocs.append(de)
        put(data_off[k], l[2])

# COFF: file header, 1 section header, raw data, relocations, symbol table, string table
FH, SH = 20, 40
raw_ptr = FH + SH
rel_ptr = raw_ptr + total
sym_ptr = rel_ptr + 10 * len(relocs)
out = struct.pack('<HHIIIHH', 0x8664, 1, 0, sym_ptr, 1, 0, 0)
out += struct.pack('<8sIIIIIIHHI', b'.rsrc', 0, 0, total, raw_ptr, rel_ptr, 0, len(relocs), 0, 0x40000040)
out += bytes(buf)
for r in relocs: out += struct.pack('<IIH', r, 0, 3)   # IMAGE_REL_AMD64_ADDR32NB -> symbol 0 (.rsrc)
out += struct.pack('<8sIhHBB', b'.rsrc', 0, 1, 0, 3, 0)
out += struct.pack('<I', 4)
open(sys.argv[1], 'wb').write(out)
print('wrote', sys.argv[1], len(out), 'bytes,', len(relocs), 'relocations')
