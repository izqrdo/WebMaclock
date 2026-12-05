from pathlib import Path
import re
import shutil
import sys

source = Path(sys.argv[1])
header = re.sub(r'/\*.*?\*/|//[^\n]*', '', (source / 'bitmaps.h').read_text(), flags=re.S)
shapes = {
    'digits': (10, 18, 11), 'colonBitmap': (1, 18, 3),
    'smallDigits': (10, 7, 5), 'smallLetters': (26, 7, 5),
    'smallDegree': (1, 7, 5), 'smallDot': (1, 7, 5), 'smallDash': (1, 7, 5),
    'smallBell': (1, 7, 5), 'faceBitmap': (1, 24, 24),
}
lines = ['// Masks copied from BigMaclock Plus bitmaps.h; see LICENSE and docs/parity.md.']
for name, (rows, height, width) in shapes.items():
    match = re.search(r'\b' + name + r'\s*(?:\[[^\]]*\])+\s*=\s*\{(.*?)\};', header, re.S)
    assert match is not None, name
    values = re.findall(r'0x[\da-fA-F]+|\b\d+\b', match[1])
    assert len(values) == rows * height and all(int(v, 0) < (1 << width) for v in values), name
    chunks = [', '.join(values[i:i + height]) for i in range(0, len(values), height)]
    contents = ('[\n  [' + '],\n  ['.join(chunks) + '],\n]') if rows > 1 else '[' + chunks[0] + ']'
    lines.append(f'export const {name} = {contents} as const')
Path('src/lib/glyphs.ts').write_text('\n'.join(lines) + '\n')
shutil.copyfile(source / 'tools/bigmaclock-icon-32.png', 'src/app/icon.png')
dest = Path('public/zipdata')
dest.mkdir(parents=True, exist_ok=True)
count = 0
for digit in range(10):
    for kind in ('zip', 'label'):
        name = f'{kind}{digit}.bin'
        shutil.copyfile(source / 'zipdata' / name, dest / name)
    size = (dest / f'zip{digit}.bin').stat().st_size
    assert size % 8 == 0
    count += size // 8
assert count == 41665, count
shutil.copyfile(source / 'zipdata/ATTRIBUTION.txt', dest / 'ATTRIBUTION.txt')
print(f'{len(shapes)} glyph tables; 32px icon; {count} ZIP rows in 10 pairs')
