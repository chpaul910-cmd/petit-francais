#!/usr/bin/env python3
"""Generate French MP3s for the Akiyama course, reusing matching old clips."""

from __future__ import annotations

import asyncio
import json
import re
import shutil
from pathlib import Path

import edge_tts

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / "src" / "data" / "audio-manifest.json"
OLD_LESSONS = ROOT / "src" / "data" / "lessons.ts"
OUT_DIR = ROOT / "public" / "audio"
VOICE = "fr-FR-DeniseNeural"
RATE = "-8%"


def normalize(text: str) -> str:
    text = text.lower().replace("’", "'")
    text = re.sub(r"[^\wàâäéèêëïîôùûüçœæ' ]+", " ", text, flags=re.I)
    return re.sub(r"\s+", " ", text).strip()


def old_audio_map() -> dict[str, Path]:
    if not OLD_LESSONS.exists():
        return {}
    source = OLD_LESSONS.read_text(encoding="utf-8")
    french = re.findall(r"""french:\s*(['"])(.*?)\1""", source)
    audio = re.findall(r"""audio:\s*['"]([^'"]+)['"]""", source)
    mapping: dict[str, Path] = {}
    for (_, text), filename in zip(french, audio, strict=False):
        path = OUT_DIR / filename
        if path.exists():
            mapping[normalize(text.replace("\\'", "'"))] = path
    return mapping


async def synthesize(text: str, dest: Path) -> None:
    communicate = edge_tts.Communicate(text, VOICE, rate=RATE)
    await communicate.save(str(dest))


async def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    items = json.loads(MANIFEST.read_text(encoding="utf-8"))
    reused = old_audio_map()
    semaphore = asyncio.Semaphore(6)
    reused_count = 0
    generated = 0

    async def worker(speak: str, filename: str) -> None:
        nonlocal reused_count, generated
        dest = OUT_DIR / filename
        if dest.exists() and dest.stat().st_size > 1000:
            return
        match = reused.get(normalize(speak))
        if match:
            shutil.copyfile(match, dest)
            reused_count += 1
            print(f"reuse {filename}: {speak}")
            return
        async with semaphore:
            for attempt in range(4):
                try:
                    await synthesize(speak, dest)
                    if dest.stat().st_size < 800:
                        raise RuntimeError(f"{filename} too small")
                    generated += 1
                    print(f"make {filename}: {speak}")
                    return
                except Exception as exc:  # noqa: BLE001
                    if attempt == 3:
                        raise
                    print(f"retry {filename}: {exc}")
                    await asyncio.sleep(1.2 * (attempt + 1))

    await asyncio.gather(*(worker(item["speak"], item["audio"]) for item in items))
    keep = {item["audio"] for item in items}
    removed = 0
    for path in OUT_DIR.glob("*.mp3"):
        if path.name not in keep:
            path.unlink()
            removed += 1
    print(f"done reused={reused_count} generated={generated} removed_old={removed} total={len(keep)}")


if __name__ == "__main__":
    asyncio.run(main())
