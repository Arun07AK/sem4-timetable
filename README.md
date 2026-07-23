# 3Q1 Timetable — CSE, Thapar University

Live: **https://arun07ak.github.io/sem4-timetable/**

A single-page timetable for **Semester V (Jul – Dec 2026)**, sections `3Q11`–`3Q15`
(batches 3Q1A–3Q1E), plus a community resource hub.

> The repo is still named `sem4-timetable` for a boring but good reason: everyone
> already has that link. The contents are Semester V.

## Features

- Full-week grid, 14 slots × Mon–Fri, per section
- **Today's Focus** — today's column only, with LIVE / NEXT / DONE highlighting
- **🎓 My Electives** — pick your Elective-I and Generic Elective once and the
  shared elective slots collapse to just your class (stored in `localStorage`)
- Download the grid as a PNG
- Community Resource Hub backed by Firebase (peer-rated study material)

## Why the electives picker exists

3Q1 is printed as one grid, so elective periods hold *every* option at once — the
Monday 3:30 PM lab cell alone lists 11 courses with 11 rooms and 11 instructors.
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
| `3q1_timetable.json` | Semester V data, generated from the official Excel |
| `scripts/xlsx_to_json.py` | The generator |
| `2q1_timetable.json` | Semester IV data, kept as an archive |

## Regenerating the data

```bash
pip install openpyxl
python3 scripts/xlsx_to_json.py "~/Downloads/TIME TABLE JULYTODEC2026.xlsx"
```

Reads sheet `3RD YEAR B`, columns CG–CP. The script asserts its own output
(slot counts, bundle alignment, no missing rooms/instructors) and fails loudly
rather than emitting a half-parsed grid.

## Running locally

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000 — it must be served over HTTP, not opened as a
`file://` URL, because the app fetches the JSON.

---

created by [arun ak](https://www.instagram.com/__arun_a_k/)
