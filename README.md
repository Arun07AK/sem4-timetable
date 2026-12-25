# 3Q Timetable — CSE, Thapar University

Live: **https://arun07ak.github.io/sem4-timetable/**

A single-page timetable for **Semester V (Jul – Dec 2026)** covering all three
CSE batches — **3Q1, 3Q2 and 3Q3**, 15 sections in total (`3Q11`–`3Q15`,
`3Q21`–`3Q25`, `3Q31`–`3Q35`). Pick your batch on the landing screen, then your
section; you can switch either later by tapping the section name in the header.

> The repo is still named `sem4-timetable` for a boring but good reason: everyone
> already has that link. The contents are Semester V.

## Features

- Batch toggle (3Q1 / 3Q2 / 3Q3) + per-batch section picker
- Full-week grid, 14 slots × Mon–Fri, per section
- **Today's Focus** — today's column only, with LIVE / NEXT / DONE highlighting
- **🎓 My Electives** — pick your Elective-I and Generic Elective once and the
  shared elective slots collapse to just your class (stored in `localStorage`)
- Download the grid as a PNG
- Community Resource Hub backed by Firebase (peer-rated study material)

## Why the electives picker exists

Each batch is printed as one grid, so elective periods hold *every* option at
once — 3Q1's Monday 3:30 PM lab cell alone lists 11 courses with 11 rooms and 11
instructors.
The picker resolves that down to the one course you actually attend, and it also
gates the slots that only exist for some students (UCS539's extra lecture/lab,
UHU018's separate Generic Elective hours).

Elective-I options: UCS531, UCS532, UCS534, UCS537, UCS539, UCS542, UCS548,
UCS550, UCS551, UCS668, UMC513.
Generic Elective options: UCS002, UHU016, UHU017, UHU018, UMA069, UTD004.

⚠️ **UHU017 (Introduction to Cognitive Science) has no slot anywhere in the
official Jul–Dec 2026 workbook.** If you picked it, the app says so instead of
pretending the hours are free — confirm the timing with the department.

## Files

| File | What it is |
|---|---|
| `index.html` | The whole app — no build step, no dependencies to install |
| `3q1_timetable.json` | Batch 3Q1 data. **Frozen** — see below |
| `3q2_timetable.json` | Batch 3Q2 data |
| `3q3_timetable.json` | Batch 3Q3 data |
| `scripts/xlsx_to_json.py` | The generator |
| `scripts/verify_json.py` | Independent round-trip checker for the generated JSON |
| `scripts/test_sw.mjs` | Service worker tests — `node --test scripts/test_sw.mjs` |
| `scripts/test_now.mjs` | Checks that one class at a time shows as on now — `node --test scripts/test_now.mjs` |
| `2q1_timetable.json` | Semester IV data, kept as an archive |

Each batch is a separate file, fetched only when someone selects that batch and
then kept in memory, so switching batches costs one small request the first time
and nothing afterwards. The service worker precaches all three, so switching also
works offline. The app opens with the saved timetable and checks for a newer one
in the background; if the data changed, the grid on screen is redrawn. The same
check runs when an open app comes back to the front.

### Why `3q1_timetable.json` is frozen

3Q1 shipped first and is already being served. When 3Q2/3Q3 were added, that file
was deliberately left byte-for-byte untouched, and `xlsx_to_json.py` **refuses to
overwrite it**. The generalized parser is proven correct by regenerating 3Q1 to a
scratch path and diffing:

```bash
python3 scripts/xlsx_to_json.py "~/Downloads/TIME TABLE JULYTODEC2026.xlsx" \
        --batch 3Q1 --out /tmp/3q1_regen.json
diff -u 3q1_timetable.json /tmp/3q1_regen.json   # must be empty
```

## Regenerating the data

```bash
pip install openpyxl
python3 scripts/xlsx_to_json.py "~/Downloads/TIME TABLE JULYTODEC2026.xlsx"
python3 scripts/verify_json.py  "~/Downloads/TIME TABLE JULYTODEC2026.xlsx" \
        3q1_timetable.json 3q2_timetable.json 3q3_timetable.json
```

The generator writes `3q2_timetable.json` and `3q3_timetable.json` (3Q1 is
frozen; pass `--batch`/`--out` for it). It reads sheet `3RD YEAR B`, where the
three batches sit in parallel 10-column bands — 3Q1 = CG–CP, 3Q2 = CQ–CZ,
3Q3 = DA–DJ — each holding five 2-column sections (left = room, right =
instructor). Before parsing it asserts the row 4/5/6 headers still name the
expected batches and sections, so a reissued workbook that shifts columns stops
the build instead of silently producing the wrong data. It also asserts its own
output (slot counts, bundle alignment, no missing rooms/instructors, every
elective actually scheduled) and fails loudly rather than emitting a half-parsed
grid.

`verify_json.py` is a second opinion: it re-derives the sheet geometry from
scratch (day blocks from the slot numbers in column B, day names from the letters
spelled down column A, section columns scanned out of row 5) without importing
the generator, then diffs sheet against JSON in both directions and reports any
mismatch with an Excel cell reference.

## Known source defects

Two cells in the official workbook are malformed. The generator repairs them via
`CELL_FIXUPS`, which asserts the exact broken value — **if the department
reissues a corrected workbook the build stops** so a human re-checks the cell.
Please don't "fix" these back.

| Cell | Affects | Sheet says | Published as | Why |
|---|---|---|---|---|
| `CQ38` | all of 3Q2, Tue slot 1–2 lab | `ISN-RAGUK-RA/JS` | `ISN-RA/GUK-RA/JS` | 3 courses and 3 rooms but only 2 instructor tokens — a separator is missing. `ISN-RA` and `GUK-RA` both occur as standalone instructor codes elsewhere on the sheet. |
| `DG52` | 3Q34, Tue slot 8–9 | *(blank)* | `TBA` | The instructor cell is empty. `AI(L307)` runs with many different instructors across the workbook, so nothing is inferable. **Worth confirming with the department.** |

## Running locally

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000 — it must be served over HTTP, not opened as a
`file://` URL, because the app fetches the JSON.

---

created by [arun ak](https://www.instagram.com/__arun_a_k/)
