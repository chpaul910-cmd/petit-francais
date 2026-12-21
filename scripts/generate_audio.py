#!/usr/bin/env python3
"""Generate French MP3 files for every lesson phrase using edge-tts."""

from __future__ import annotations

import asyncio
import re
from pathlib import Path

import edge_tts

ROOT = Path(__file__).resolve().parents[1]
LESSONS = ROOT / "src" / "data" / "lessons.ts"
OUT_DIR = ROOT / "public" / "audio"
VOICE = "fr-FR-DeniseNeural"
RATE = "-8%"

FRENCH_RE = re.compile(r"""french:\s*(['"])(.*?)\1""", re.S)
AUDIO_RE = re.compile(r"""audio:\s*['"]([^'"]+)['"]""")


def extract_pairs() -> list[tuple[str, str]]:
    text = LESSONS.read_text(encoding="utf-8")
    french_matches = FRENCH_RE.findall(text)
    audio_matches = AUDIO_RE.findall(text)
    if len(french_matches) != len(audio_matches):
        raise SystemExit(
            f"Mismatch: {len(french_matches)} french lines vs {len(audio_matches)} audio files"
        )
    pairs: list[tuple[str, str]] = []
    for (_, french), audio in zip(french_matches, audio_matches, strict=True):
        spoken = french.replace("\\'", "'").replace('\\"', '"')
        pairs.append((spoken, audio))
    return pairs


async def synthesize(text: str, dest: Path) -> None:
    communicate = edge_tts.Communicate(text, VOICE, rate=RATE)
    await communicate.save(str(dest))


async def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    pairs = extract_pairs()
    print(f"Generating {len(pairs)} French audio files with {VOICE}…")
    semaphore = asyncio.Semaphore(6)

    async def worker(text: str, filename: str) -> None:
        dest = OUT_DIR / filename
        async with semaphore:
            for attempt in range(4):
                try:
                    await synthesize(text, dest)
                    if dest.stat().st_size < 1000:
                        raise RuntimeError(f"{filename} too small")
                    print(f"  {filename}: {text}")
                    return
                except Exception as exc:  # noqa: BLE001
                    if attempt == 3:
                        raise
                    print(f"  retry {filename} after error: {exc}")
                    await asyncio.sleep(1.5 * (attempt + 1))

    await asyncio.gather(*(worker(text, filename) for text, filename in pairs))
    print(f"Done. Wrote {len(pairs)} files to {OUT_DIR}")


if __name__ == "__main__":
    asyncio.run(main())
