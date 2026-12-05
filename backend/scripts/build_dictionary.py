"""Build backend/app/data/dictionary.tsv.gz from open dictionaries.

Sources
-------
1. rever273/english-russian-dictionary-json (GitHub) - 20 036 words,
   one clean translation each, part of speech and IPA transcription.
2. FreeDict eng-rus 2026.11.26 (CC BY-SA 4.0, based on Wiktionary) -
   used only to add up to two extra meanings to words already present
   in source 1, so noisy entries never introduce new headwords.

Usage
-----
    python backend/scripts/build_dictionary.py <base.json> <freedict.json> <out.tsv.gz>
"""

from __future__ import annotations

import gzip
import json
import re
import sys
from pathlib import Path

CYRILLIC = re.compile(r"[а-яё\- ]+")
MAX_TRANSLATION_LEN = 22
MAX_TRANSLATIONS = 3


def clean(value: str) -> str:
    return re.sub(r"\s+", " ", value).strip()


def is_noise(candidate: str) -> bool:
    """Reject proper nouns and transliterations such as «Эпл» or «Бейкер»."""
    if not candidate:
        return True
    first = candidate[0]
    if first.isupper() and not candidate.isupper():
        return True
    return False


def build(base_path: Path, freedict_path: Path, out_path: Path) -> None:
    base: dict[str, list[dict[str, list[str]]]] = json.loads(
        base_path.read_text(encoding="utf-8")
    )
    extra: dict[str, dict[str, list[str]]] = json.loads(
        freedict_path.read_text(encoding="utf-8")
    )

    merged: dict[str, dict[str, object]] = {}
    for word, entries in base.items():
        entry = entries[0]
        translations = [clean(entry["translation_ru"][0])]
        merged[word] = {
            "ru": translations,
            "pos": clean((entry.get("part_of_speech") or [""])[0]),
            "tr": clean((entry.get("transcription") or [""])[0]),
        }

    added = 0
    for word, entry in extra.items():
        target = merged.get(word)
        if target is None:
            continue
        translations = target["ru"]
        assert isinstance(translations, list)
        for candidate in entry["ru"]:
            if len(translations) >= MAX_TRANSLATIONS:
                break
            candidate = clean(candidate)
            if not candidate or len(candidate) > MAX_TRANSLATION_LEN:
                continue
            if "|" in candidate or not CYRILLIC.fullmatch(candidate.lower()):
                continue
            if is_noise(candidate):
                continue
            if candidate.lower() in {item.lower() for item in translations}:
                continue
            translations.append(candidate)
            added += 1

    lines = []
    for word in sorted(merged):
        item = merged[word]
        translations = item["ru"]
        assert isinstance(translations, list)
        lines.append(
            "\t".join([word, ", ".join(translations), str(item["pos"]), str(item["tr"])])
        )

    payload = ("\n".join(lines) + "\n").encode("utf-8")
    out_path.parent.mkdir(parents=True, exist_ok=True)
    with gzip.open(out_path, "wb", compresslevel=9) as handle:
        handle.write(payload)

    print(f"entries: {len(lines)}")
    print(f"extra translations: {added}")
    print(f"raw: {len(payload) / 1024 / 1024:.2f} MB")
    print(f"gz: {out_path.stat().st_size / 1024 / 1024:.2f} MB -> {out_path}")


if __name__ == "__main__":
    if len(sys.argv) != 4:
        raise SystemExit(__doc__)
    build(Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3]))
