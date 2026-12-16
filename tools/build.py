"""Build the static Pages directory using editable web/ and verified media only."""
from pathlib import Path, PurePosixPath
from hashlib import sha256
from zipfile import ZipFile
import shutil

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / 'site'
MEDIA = {'.mp3', '.webp', '.png'}
PACKS = ['V7_Part1', 'V7_Part2', 'V8_Update_03_Part1', 'V8_Update_03_Part2',
         'V8_Update_04_Part1', 'V8_Update_04_Part2', 'V8_Update_04_Part3']


def manifest():
    with ZipFile(ROOT / 'NoliKorea_V8_Update_05.zip') as patch:
        raw = patch.read('site-sha256.txt')
    if sha256(raw).hexdigest() != '515693c3a861f22f6bd39b53ac2840dfb4e840a514bee12563898029ae77d9a5':
        raise ValueError('Unexpected Update 05 manifest')
    return {line[66:]: line[:64] for line in raw.decode().splitlines()}


def build():
    baseline = manifest()
    missing = {name for name in baseline if PurePosixPath(name).suffix in MEDIA}
    if SITE.exists():
        shutil.rmtree(SITE)
    shutil.copytree(ROOT / 'web', SITE)
    # Read only known media paths. Ignore all archived code and obsolete files.
    for pack in PACKS:
        with ZipFile(ROOT / f'NoliKorea_{pack}.zip') as archive:
            for info in archive.infolist():
                if not info.filename.startswith('v7/dist/'):
                    continue
                name = info.filename[len('v7/dist/'):]
                if name not in missing:
                    continue
                data = archive.read(info)
                if sha256(data).hexdigest() != baseline[name]:
                    continue  # Another pack may contain the correct version.
                dest = SITE / name
                dest.parent.mkdir(parents=True, exist_ok=True)
                dest.write_bytes(data)
                missing.remove(name)
    if missing:
        raise ValueError(f'Missing or corrupt media ({len(missing)}): {sorted(missing)[:5]}')
    print('Verified media and copied web/ to site/')


if __name__ == '__main__':
    build()
