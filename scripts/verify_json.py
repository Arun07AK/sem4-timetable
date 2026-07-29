#!/usr/bin/env python3
"""
Independent round-trip verifier for the generated timetable JSON.

    python3 scripts/verify_json.py "~/Downloads/TIME TABLE JULYTODEC2026.xlsx" \
            3q1_timetable.json 3q2_timetable.json 3q3_timetable.json

This file deliberately does NOT import, exec, or copy scripts/xlsx_to_json.py.
That script is the artefact under test; reusing its logic would reproduce its
bugs instead of catching them. Everything below is derived from the raw sheet:

  * Day blocks are found by walking column B for the slot numbers 1..14 --
    NOT by hardcoding rows 7/35/63/91/119. If the "one slot = two rows"
    assumption is ever wrong, this notices.
  * Day names are reconstructed from the letters spelled vertically in
    column A ("M","O","N","D","A","Y" -> MONDAY).
  * Section -> column comes from scanning row 5 for section codes, then
    cross-checking row 6's batch letters and row 4's merged banner.
  * Slot start times come from column D.

Both directions are checked: every JSON entry must trace back to real cells,
and every course cell in the band must appear in the JSON.

Exit status is 0 only when there are no discrepancies.
"""

import json
import os
import re
import sys
from collections import defaultdict

import openpyxl
from openpyxl.utils import get_column_letter

SHEET = "3RD YEAR B"
SLOTS = 14
SECTION_CODE_RE = re.compile(r"^3Q([123])([1-5])$")
COURSE_TOKEN_RE = re.compile(r"^([A-Z]{3}\d{3})([LPT]?)\s*(?:\((.*?)\))?$")

# Independently restated here -- NOT imported from the generator.
PE_CODES = {
    "UCS531", "UCS532", "UCS534", "UCS537", "UCS539", "UCS542",
    "UCS548", "UCS550", "UCS551", "UCS668", "UMC513",
}
GE_CODES = {"UCS002", "UHU016", "UHU017", "UHU018", "UMA069", "UTD004"}

# The generator repairs two malformed cells. Restated independently so this
# script can confirm the sheet really is broken there, report the repair for a
# human to eyeball, and flag any OTHER altered cell as a discrepancy.
KNOWN_SOURCE_DEFECTS = {
    (38, 95): ("ISN-RAGUK-RA/JS", "ISN-RA/GUK-RA/JS",
               "3 courses and 3 rooms but 2 instructor tokens; a separator is "
               "missing. ISN-RA and GUK-RA both occur as standalone codes "
               "elsewhere on this sheet."),
    (52, 111): ("", "TBA",
                "instructor cell is blank in the source and nothing is "
                "inferable from the workbook, so TBA is published."),
}

# Slot start times as rendered by index.html (timeSlots, ~line 606).
UI_SLOT_TIMES = {
    1: "8:00 AM", 2: "8:50 AM", 3: "9:40 AM", 4: "10:30 AM", 5: "11:20 AM",
    6: "12:10 PM", 7: "1:00 PM", 8: "1:50 PM", 9: "2:40 PM", 10: "3:30 PM",
    11: "4:20 PM", 12: "5:10 PM", 13: "6:00 PM", 14: "6:50 PM",
}


def ref(row, col):
    return "%s%d" % (get_column_letter(col), row)


def norm(value):
    """Mirror the site's cell normalisation without importing it."""
    if value is None:
        return ""
    text = str(value).strip()
    return "TBA" if text in ("---", "--", "-") else text


class Grid:
    """Raw merge-aware view of the worksheet. No repairs applied."""

    def __init__(self, ws):
        self.ws = ws
        self.ranges = list(ws.merged_cells.ranges)
        self._anchor = {}
        for m in self.ranges:
            for r in range(m.min_row, m.max_row + 1):
                for c in range(m.min_col, m.max_col + 1):
                    self._anchor[(r, c)] = (m.min_row, m.min_col, m.max_col)

    def span(self, row, col):
        """(anchor_row, left_col, right_col) for the cell at row/col."""
        return self._anchor.get((row, col), (row, col, col))

    def at(self, row, col):
        anchor_row, left, _right = self.span(row, col)
        return norm(self.ws.cell(anchor_row, left).value)


class Report:
    def __init__(self):
        self.rows = []

    def add(self, cell, sheet_says, json_says, severity, note=""):
        self.rows.append((cell, sheet_says, json_says, severity, note))

    def __len__(self):
        return len(self.rows)


# ---------------------------------------------------------------- geometry

def derive_days(grid):
    """Day blocks from column B's slot numbers; day names from column A."""
    starts = []
    for row in range(1, grid.ws.max_row + 1):
        if grid.ws.cell(row, 2).value == 1:
            starts.append(row)
    if not starts:
        raise SystemExit("could not find any slot-1 marker in column B")

    days = []
    for i, start in enumerate(starts):
        end = starts[i + 1] - 1 if i + 1 < len(starts) else grid.ws.max_row
        slot_rows = {}
        for row in range(start, end + 1):
            value = grid.ws.cell(row, 2).value
            if isinstance(value, int) and 1 <= value <= SLOTS:
                slot_rows.setdefault(value, row)
        letters = "".join(
            str(grid.ws.cell(r, 1).value).strip()
            for r in range(start, end + 1)
            if grid.ws.cell(r, 1).value not in (None, "")
        )
        days.append({"name": letters.lower(), "start": start,
                     "slot_rows": slot_rows})
    return days


def derive_sections(grid, report):
    """Section -> left column, scanned out of row 5 and cross-checked."""
    found = {}
    for col in range(1, grid.ws.max_column + 1):
        code = grid.at(5, col)
        if not SECTION_CODE_RE.match(code or ""):
            continue
        anchor_row, left, right = grid.span(5, col)
        if left != col:
            continue                              # only record a merge once
        if right - left != 1:
            report.add(ref(5, col), "%d-column band" % (right - left + 1),
                       "expected 2", "geometry")
        found[code] = col

    for code, col in sorted(found.items()):
        batch, letter_idx = code[:3], int(code[3]) - 1
        want_letter = batch + "ABCDE"[letter_idx]
        got_letter = grid.at(6, col)
        if got_letter != want_letter:
            report.add(ref(6, col), got_letter, want_letter, "geometry",
                       "batch letter under %s" % code)
        got_banner = grid.at(4, col)
        if got_banner != batch:
            report.add(ref(4, col), got_banner, batch, "geometry",
                       "batch banner over %s" % code)
    return found


def check_slot_times(grid, days, report):
    for day in days:
        for n, row in sorted(day["slot_rows"].items()):
            raw = grid.ws.cell(row, 4).value
            if raw is None:
                report.add(ref(row, 4), "(empty)", UI_SLOT_TIMES[n],
                           "geometry", "%s slot%d has no start time" % (day["name"], n))
                continue
            if hasattr(raw, "strftime"):
                shown = raw.strftime("%-I:%M %p")
            else:
                text = str(raw).strip().upper().replace(" ", "")
                shown = re.sub(r"^0", "", text)
                shown = re.sub(r"(AM|PM)$", r" \1", shown)
            if shown != UI_SLOT_TIMES[n]:
                report.add(ref(row, 4), shown, UI_SLOT_TIMES[n], "cosmetic",
                           "%s slot%d start time differs from index.html" % (day["name"], n))


# ------------------------------------------------------------ sheet model

def read_cell(grid, row, col, report):
    """Merge-aware read that applies (and records) the known source defects."""
    anchor_row, left, _right = grid.span(row, col)
    anchor = (anchor_row, left)
    raw = norm(grid.ws.cell(anchor_row, left).value)
    if anchor in KNOWN_SOURCE_DEFECTS:
        bad, good, _why = KNOWN_SOURCE_DEFECTS[anchor]
        if raw == bad:
            return good, True
        if raw != good:
            report.add(ref(*reversed(anchor[::-1])), raw, bad,
                       "stale-defect-record",
                       "the workbook no longer matches KNOWN_SOURCE_DEFECTS")
    return raw, False


def parse_token(token):
    m = COURSE_TOKEN_RE.match(token.strip())
    if not m:
        return None
    return m.group(1), m.group(2), (m.group(3) or "").strip()


def build_sheet_model(grid, days, sections, report, repairs):
    """Independent {section: {day: {slot: entry}}} reconstruction."""
    model = defaultdict(lambda: defaultdict(dict))
    for section, col in sorted(sections.items()):
        for day in days:
            slot_rows = day["slot_rows"]
            n = 1
            while n <= SLOTS:
                row = slot_rows.get(n)
                if row is None:
                    n += 1
                    continue
                course, _ = read_cell(grid, row, col, report)
                if not course or course.upper() == "LAB":
                    n += 1
                    continue

                _anchor_row, left, right = grid.span(row, col)

                # Span is derived from the NEXT slot's row (column B), not from
                # row+2 arithmetic: a lab marks its second hour with "LAB".
                next_row = slot_rows.get(n + 1)
                marker, _ = (read_cell(grid, next_row, col, report)
                             if next_row else ("", False))
                is_lab = marker.upper() == "LAB"

                room, r_fix = read_cell(grid, row + 1, left, report)
                if is_lab:
                    instr_row = next_row + 1
                    instructor, i_fix = read_cell(grid, instr_row, left, report)
                    if not instructor:
                        instructor, i_fix = read_cell(grid, instr_row, right, report)
                else:
                    instr_row = row + 1
                    instructor, i_fix = read_cell(grid, instr_row, right, report)
                    if instructor == room:
                        instructor, i_fix = "", False
                        for c in range(right, left - 1, -1):
                            candidate = norm(grid.ws.cell(instr_row, c).value)
                            if candidate and candidate != room:
                                instructor = candidate
                                break
                if r_fix:
                    repairs.add((row + 1, left))
                if i_fix:
                    repairs.add((instr_row, left if is_lab else right))

                entry = {"course": course, "room": room, "instructor": instructor,
                         "kind": "lab" if is_lab else "lecture",
                         "row": row, "left": left, "right": right,
                         "room_row": row + 1, "instr_row": instr_row}
                span = 2 if is_lab else 1
                for part in range(span):
                    if n + part <= SLOTS:
                        model[section][day["name"]][n + part] = dict(entry, part=part + 1)
                n += span
    return model


# ------------------------------------------------------------ comparison

def compare_entry(section, day, slot, sheet, js, report):
    where = "%s %s slot%d" % (section, day, slot)
    cell = ref(sheet["row"], sheet["left"])
    course = sheet["course"]

    if "/" in course:
        codes = [c for c in course.split("/") if c.strip()]
        rooms = sheet["room"].split("/")
        instrs = sheet["instructor"].split("/")
        if not (len(codes) == len(rooms) == len(instrs)):
            report.add(cell, "%d codes / %d rooms / %d instructors"
                       % (len(codes), len(rooms), len(instrs)),
                       "-", "bundle-mismatch", where)
            return
        options = js.get("Options")
        if not options:
            report.add(cell, "elective bundle of %d" % len(codes),
                       "no Options in JSON", "missing-class", where)
            return
        if len(options) != len(codes):
            report.add(cell, "%d options" % len(codes),
                       "%d options" % len(options), "missing-class", where)
            return
        for i, (token, room, instr) in enumerate(zip(codes, rooms, instrs)):
            parsed = parse_token(token)
            if not parsed:
                report.add(cell, token, "-", "unparsable-code", where)
                continue
            base, suffix, note = parsed
            opt = options[i]
            if opt.get("Base") != base:
                report.add(cell, base, opt.get("Base"), "wrong-slot",
                           "%s option %d out of order" % (where, i + 1))
            if opt.get("Code") != base + suffix:
                report.add(cell, base + suffix, opt.get("Code"), "wrong-code", where)
            if opt.get("Room") != norm(room):
                report.add(ref(sheet["room_row"], sheet["left"]), norm(room),
                           opt.get("Room"), "wrong-room",
                           "%s option %d (%s)" % (where, i + 1, base))
            if opt.get("Instructor") != norm(instr):
                report.add(ref(sheet["instr_row"], sheet["left"]), norm(instr),
                           opt.get("Instructor"), "wrong-instructor",
                           "%s option %d (%s)" % (where, i + 1, base))
            wants_one_part = "upto" in note.lower()
            if wants_one_part != (opt.get("Parts") == 1):
                report.add(cell, "Parts:1" if wants_one_part else "no Parts",
                           "Parts:%s" % opt.get("Parts"), "wrong-slot",
                           "%s option %d (%s)" % (where, i + 1, base))
            if elective_group(base) is None:
                report.add(cell, base, "-", "unknown-elective", where)
        if js.get("Kind") != sheet["kind"]:
            report.add(cell, sheet["kind"], js.get("Kind"), "wrong-slot", where)
        return

    parsed = parse_token(course)
    if not parsed:
        report.add(cell, course, "-", "unparsable-code", where)
        return
    base, suffix, note = parsed

    if js.get("Options"):
        report.add(cell, course, "elective bundle", "phantom-class", where)
        return
    if js.get("Code") != base + suffix:
        report.add(cell, base + suffix, js.get("Code"), "wrong-code", where)
    if js.get("Room") != sheet["room"]:
        report.add(ref(sheet["room_row"], sheet["left"]), sheet["room"],
                   js.get("Room"), "wrong-room", where)
    if js.get("Instructor") != sheet["instructor"]:
        report.add(ref(sheet["instr_row"], sheet["left"]), sheet["instructor"],
                   js.get("Instructor"), "wrong-instructor", where)
    if js.get("Type") != sheet["kind"]:
        report.add(cell, sheet["kind"], js.get("Type"), "wrong-slot", where)
    if js.get("Part") != sheet["part"]:
        report.add(cell, "Part %d" % sheet["part"], "Part %s" % js.get("Part"),
                   "wrong-slot", where)

    # Gating: only elective codes may carry OnlyIf, and they always must.
    group = elective_group(base)
    only_if = js.get("OnlyIf")
    if group and not only_if:
        report.add(cell, "%s is an elective (%s)" % (base, group),
                   "no OnlyIf gate", "ungated-elective", where)
    if only_if and not group:
        report.add(cell, "%s is not an elective" % base,
                   "OnlyIf %s" % only_if, "phantom-gate", where)
    if group and only_if and (only_if.get("Group") != group
                              or only_if.get("Base") != base):
        report.add(cell, "%s/%s" % (group, base),
                   "%s/%s" % (only_if.get("Group"), only_if.get("Base")),
                   "wrong-gate", where)
    if note and js.get("Note") != note:
        report.add(cell, note, js.get("Note"), "cosmetic", where)


def elective_group(base):
    if base in PE_CODES:
        return "PE"
    if base in GE_CODES:
        return "GE"
    return None


def check_titles(all_data, report):
    """Titles aren't re-derived here (no second copy of the code->title map).
    What IS checkable: one code must always render one title, the L/P/T suffix
    rule must hold, and no title may be blank."""
    seen = {}
    for path, data in all_data.items():
        for section, grid in data.items():
            for day, slots in grid.items():
                for key, entry in slots.items():
                    if not entry:
                        continue
                    pairs = [(entry.get("Code"), entry.get("Course"))]
                    pairs += [(o.get("Code"), o.get("Course"))
                              for o in entry.get("Options", [])]
                    for code, title in pairs:
                        if code is None:
                            continue
                        if not title:
                            report.add("%s %s %s %s" % (path, section, day, key),
                                       code, "(blank title)", "missing-title")
                            continue
                        if code in seen and seen[code] != title:
                            report.add("%s %s %s %s" % (path, section, day, key),
                                       "%s = %r elsewhere" % (code, seen[code]),
                                       title, "inconsistent-title")
                        seen[code] = title
                        if code.endswith("P") and not title.endswith(" LAB"):
                            report.add(code, "P suffix", title, "wrong-title")
                        if code.endswith("T") and not title.endswith(" TUTORIAL"):
                            report.add(code, "T suffix", title, "wrong-title")


def check_saturday(grid, days, sections, report):
    """The site drops Saturday. Confirm there is nothing to drop."""
    sat = [d for d in days if d["name"].startswith("sat")]
    if not sat:
        return
    for day in sat:
        for n, row in sorted(day["slot_rows"].items()):
            for section, col in sorted(sections.items()):
                for r in (row, row + 1):
                    value = grid.at(r, col)
                    if value:
                        report.add(ref(r, col), value, "(dropped)",
                                   "missing-class",
                                   "%s Saturday slot%d" % (section, n))


def main():
    if len(sys.argv) < 3:
        raise SystemExit(__doc__)
    workbook = os.path.expanduser(sys.argv[1])
    files = [os.path.expanduser(p) for p in sys.argv[2:]]
    if not os.path.exists(workbook):
        raise SystemExit("workbook not found: %s" % workbook)

    wb = openpyxl.load_workbook(workbook, data_only=True)
    if SHEET not in wb.sheetnames:
        raise SystemExit("sheet %r not found" % SHEET)
    grid = Grid(wb[SHEET])
    report = Report()
    repairs = set()

    days = derive_days(grid)
    weekdays = [d for d in days if not d["name"].startswith("sat")]
    sections = derive_sections(grid, report)
    check_slot_times(grid, weekdays, report)

    print("derived geometry")
    print("  days   : %s" % ", ".join("%s@row%d" % (d["name"], d["start"]) for d in days))
    print("  sections: %s" % ", ".join(
        "%s=%s" % (s, get_column_letter(c)) for s, c in sorted(sections.items())))

    model = build_sheet_model(grid, weekdays, sections, report, repairs)
    check_saturday(grid, days, sections, report)

    all_data, owned = {}, {}
    for path in files:
        with open(path) as fh:
            data = json.load(fh)
        all_data[os.path.basename(path)] = data
        for section in data:
            owned[section] = (os.path.basename(path), data[section])

    day_names = [d["name"] for d in weekdays]
    checked = 0
    for section in sorted(sections):
        if section not in owned:
            report.add(section, "present in sheet", "no JSON file supplied",
                       "missing-section")
            continue
        _path, sect_data = owned[section]
        for day in day_names:
            if day not in sect_data:
                report.add(section, day, "missing day", "missing-day")
                continue
            for slot in range(1, SLOTS + 1):
                checked += 1
                sheet_entry = model[section][day].get(slot)
                js = sect_data[day].get("slot%d" % slot)
                if sheet_entry and not js:
                    report.add(ref(sheet_entry["row"], sheet_entry["left"]),
                               sheet_entry["course"], "(null)", "missing-class",
                               "%s %s slot%d" % (section, day, slot))
                elif js and not sheet_entry:
                    report.add("%s %s slot%d" % (section, day, slot), "(empty)",
                               js.get("Code") or js.get("Group"), "phantom-class")
                elif sheet_entry and js:
                    compare_entry(section, day, slot, sheet_entry, js, report)

    for section in sorted(owned):
        if section not in sections:
            report.add(section, "not in sheet", "present in JSON", "phantom-section")

    check_titles(all_data, report)

    print()
    print("SOURCE DEFECTS CORRECTED (%d) -- confirm these by eye every run:" % len(repairs))
    for anchor in sorted(KNOWN_SOURCE_DEFECTS):
        bad, good, why = KNOWN_SOURCE_DEFECTS[anchor]
        fired = "applied" if anchor in repairs else "NOT REACHED"
        print("  %-6s %-11s %r -> %r" % (ref(anchor[0], anchor[1]), fired, bad, good))
        print("         %s" % why)
    for anchor in sorted(set(KNOWN_SOURCE_DEFECTS) - repairs):
        report.add(ref(anchor[0], anchor[1]), "declared defect", "never read",
                   "stale-defect-record",
                   "the repair was never exercised -- geometry may have moved")

    print()
    if len(report):
        print("DISCREPANCIES (%d)" % len(report))
        print("%-10s | %-34s | %-34s | %s" % ("CELL", "SHEET SAYS", "JSON SAYS", "SEVERITY"))
        print("-" * 110)
        for cell, sheet_says, json_says, severity, note in report.rows:
            print("%-10s | %-34.34s | %-34.34s | %s%s"
                  % (cell, sheet_says, json_says, severity,
                     "  (%s)" % note if note else ""))
        print()
        print("VERDICT: NOT safe to serve -- %d discrepancies" % len(report))
        return 1

    print("0 discrepancies across %d sections / %d slots" % (len(sections), checked))
    print("VERDICT: safe to serve")
    return 0


if __name__ == "__main__":
    sys.exit(main())
