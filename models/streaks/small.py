"""The pictures of the solid things and clothes in half the size, for phones: python small.py <assets/images/streaks>
Makes solid-<name>-small.webp of each solid-<name>.webp there. Run it again when one of those changes. A phone has too few dots to show more than that, and so it loads a megabyte less."""
import glob, os, sys
from PIL import Image
whole = after = 0
for path in sorted(glob.glob(f'{sys.argv[1]}/solid-*.webp')):
    if path.endswith('-small.webp'): continue
    small = path.replace('.webp', '-small.webp'); picture = Image.open(path).convert('RGB')
    picture.reduce(2).save(small, quality=86, method=6)  # the mean of each four dots, as the graphics chip makes it
    whole += os.path.getsize(path); after += os.path.getsize(small); print(os.path.basename(small), picture.size, '->', Image.open(small).size, os.path.getsize(path) // 1024, '->', os.path.getsize(small) // 1024, 'KB')
print('all', whole // 1024, '->', after // 1024, 'KB')
