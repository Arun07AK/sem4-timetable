# Independent verification prompt (for Fable 5)

Paste everything below the line into a fresh session.

---

<task>
Audit whether `/Users/arunak/sem4-timetable/3q1_timetable.json`,
`3q2_timetable.json` and `3q3_timetable.json` are faithful, complete conversions
of the 3Q1, 3Q2 and 3Q3 timetables in
`/Users/arunak/Downloads/TIME TABLE JULYTODEC2026.xlsx`.

Report every discrepancy with an Excel cell reference. If there are none, say so
plainly.
</task>

<why>
This JSON drives a live site that ~200 classmates use to decide where to be. A
wrong room or a silently dropped class is a real cost. The conversion was done by
another model; you are the independent check, so assume nothing about it is right.
</why>

<source-of-truth>
Workbook: `/Users/arunak/Downloads/TIME TABLE JULYTODEC2026.xlsx`
Sheet: `3RD YEAR B`
Three batches sit in parallel 10-column bands, each holding five 2-column
sections (left column = room, right column = instructor):
  3Q1 = CG-CP  ->  3Q11 CG, 3Q12 CI, 3Q13 CK, 3Q14 CM, 3Q15 CO
  3Q2 = CQ-CZ  ->  3Q21 CQ, 3Q22 CS, 3Q23 CU, 3Q24 CW, 3Q25 CY
  3Q3 = DA-DJ  ->  3Q31 DA, 3Q32 DC, 3Q33 DE, 3Q34 DG, 3Q35 DI
Row 4 is the batch banner (a 10-column merge), row 5 the section codes, row 6 the
batch letters (3Q1A ... 3Q3E).
Day blocks begin at rows 7 (Mon), 35 (Tue), 63 (Wed), 91 (Thu), 119 (Fri),
147 (Sat). One slot spans 2 rows.

Treat the workbook as the only authority. Where the JSON and the Excel disagree,
the Excel wins.
</source-of-truth>

<method>
Write your own parser from scratch. Do NOT read, run, import, or copy
`scripts/xlsx_to_json.py` or `scripts/verify_json.py` — both are artefacts under
test, and reusing their logic would reproduce their bugs instead of catching them.

Derive the row/column geometry yourself from the raw cells and merged ranges
before you rely on any of the layout notes above; if your reading of the sheet
contradicts those notes, trust your reading and say where it diverged.

Then diff your result against the shipped JSON in both directions.
</method>

<must-check>
1. **Completeness** — every course cell in all three blocks appears in the JSON,
   for every section that the merged range covers. Nothing dropped.
2. **No invention** — every JSON entry traces back to a real cell. Nothing added.
3. **Field accuracy** — course code, room and instructor match the sheet exactly,
   for all 15 sections x 5 days x 14 slots (1050 slots).
4. **Slot placement** — each class sits in the right day and the right slot
   number, and multi-slot labs span exactly the slots they occupy in the sheet.
5. **Elective bundles** — slash-separated cells are split so that the Nth course
   pairs with the Nth room and the Nth instructor. Verify the pairing option by
   option; an off-by-one here silently sends people to the wrong lab.
6. **Gating** — entries carrying `OnlyIf` are exactly those that only some
   students attend, and entries lacking it are attended by everyone in the
   section.
7. **Saturday** — confirm the Sat block (rows 147+) really is empty for all three
   batches (columns CG-DJ). The site drops Saturday entirely; if any class exists
   there, that is a data-loss bug.
8. **Known source defects** — the generator repairs exactly two malformed cells:
   `CQ38` (`ISN-RAGUK-RA/JS` -> `ISN-RA/GUK-RA/JS`, a missing separator) and
   `DG52` (blank -> `TBA`). Re-derive both from the raw cells yourself and say
   whether you agree. `CQ38` decides which lab three cohorts of 3Q2 students walk
   into, so check the course/room/instructor pairing option by option. Then
   confirm that NO other cell was silently altered.
9. **Cross-batch broadcast** — some Generic Elective lectures are single merges
   spanning past the 3Q3 band (rows 73, 75, 91, 93 reach column ED). Confirm they
   are present and identical in all 15 sections, and that the merge was not
   mistakenly clipped at a band boundary.
10. **Shared elective catalog** — `index.html` serves ONE `ELECTIVE_CATALOG` to
   all three batches. Confirm every PE code and every GE code except `UHU017` has
   a slot in each batch, and that `UHU017` has one in none.
11. **Course titles** — the code->title map in `scripts/xlsx_to_json.py` and in
   `index.html` (`ELECTIVE_CATALOG`) against
   `/Users/arunak/Downloads/BECSE2026_Scheme-3.pdf`. Wrong titles are as
   misleading as wrong rooms.
</must-check>

<also-check>
In `/Users/arunak/sem4-timetable/index.html`, read `resolveEntry()` and confirm
that for a given elective choice it can only ever show a class the student
actually has: bundles collapse to the chosen option, `OnlyIf` slots appear only
for their own elective, and an option marked `Parts: 1` (the "Upto 04:20 PM"
case) does not bleed into the second slot.
</also-check>

<output>
A table of discrepancies: batch/file -> Excel cell -> what the sheet says -> what the JSON says
-> severity (wrong-room / wrong-instructor / missing-class / phantom-class /
wrong-slot / cosmetic).

Then one line: is the conversion safe to keep serving, yes or no.
</output>

<boundaries>
Do not edit any file. Do not fix anything you find. Report only.
Ignore styling, layout, wording and UX. This is a data-fidelity audit.
</boundaries>
