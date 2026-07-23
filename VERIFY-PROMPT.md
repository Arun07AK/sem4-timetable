# Independent verification prompt (for Fable 5)

Paste everything below the line into a fresh session.

---

<task>
Audit whether `/Users/arunak/sem4-timetable/3q1_timetable.json` is a faithful,
complete conversion of the 3Q1 timetable in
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
Group 3Q1 occupies columns CG-CP. Section -> left column of its 2-column band:
  3Q11 = CG, 3Q12 = CI, 3Q13 = CK, 3Q14 = CM, 3Q15 = CO
Day blocks begin at rows 7 (Mon), 35 (Tue), 63 (Wed), 91 (Thu), 119 (Fri),
147 (Sat). One slot spans 2 rows.

Treat the workbook as the only authority. Where the JSON and the Excel disagree,
the Excel wins.
</source-of-truth>

<method>
Write your own parser from scratch. Do NOT read, run, import, or copy
`scripts/xlsx_to_json.py` — it is the artefact under test, and reusing its logic
would reproduce its bugs instead of catching them.

Derive the row/column geometry yourself from the raw cells and merged ranges
before you rely on any of the layout notes above; if your reading of the sheet
contradicts those notes, trust your reading and say where it diverged.

Then diff your result against the shipped JSON in both directions.
</method>

<must-check>
1. **Completeness** — every course cell in the 3Q1 block appears in the JSON, for
   every section that the merged range covers. Nothing dropped.
2. **No invention** — every JSON entry traces back to a real cell. Nothing added.
3. **Field accuracy** — course code, room and instructor match the sheet exactly,
   for all 5 sections x 5 days x 14 slots.
4. **Slot placement** — each class sits in the right day and the right slot
   number, and multi-slot labs span exactly the slots they occupy in the sheet.
5. **Elective bundles** — slash-separated cells are split so that the Nth course
   pairs with the Nth room and the Nth instructor. Verify the pairing option by
   option; an off-by-one here silently sends people to the wrong lab.
6. **Gating** — entries carrying `OnlyIf` are exactly those that only some
   students attend, and entries lacking it are attended by everyone in the
   section.
7. **Saturday** — confirm the Sat block (rows 147+) really is empty for 3Q1. The
   site drops Saturday entirely; if any 3Q1 class exists there, that is a
   data-loss bug.
8. **Course titles** — the code->title map in `scripts/xlsx_to_json.py` and in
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
A table of discrepancies: Excel cell -> what the sheet says -> what the JSON says
-> severity (wrong-room / wrong-instructor / missing-class / phantom-class /
wrong-slot / cosmetic).

Then one line: is the conversion safe to keep serving, yes or no.
</output>

<boundaries>
Do not edit any file. Do not fix anything you find. Report only.
Ignore styling, layout, wording and UX. This is a data-fidelity audit.
</boundaries>
