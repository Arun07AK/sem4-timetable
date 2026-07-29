#!/usr/bin/env python3
"""
Convert the official Thapar time table workbook into per-batch JSON grids.

Usage:
    # default: regenerate the NEW batches only (3Q2, 3Q3)
    python3 scripts/xlsx_to_json.py "~/Downloads/TIME TABLE JULYTODEC2026.xlsx"

    # regression check: reproduce the live 3Q1 data into a scratch path and diff
    python3 scripts/xlsx_to_json.py "~/Downloads/TIME TABLE JULYTODEC2026.xlsx" \
            --batch 3Q1 --out /tmp/new3q1.json
    diff -u 3q1_timetable.json /tmp/new3q1.json

`3q1_timetable.json` is the live data for the batch that already shipped. This
script REFUSES to overwrite it — pass --out to write a 3Q1 grid somewhere else.

Reads sheet "3RD YEAR B", which holds three structurally identical 10-column
bands, and emits one grid per section.

Sheet geometry (verified against the Jul-Dec 2026 workbook):
  * Batch bands: 3Q1 = CG:CP, 3Q2 = CQ:CZ, 3Q3 = DA:DJ. Each is 5 sections of
    2 columns (left = room, right = instructor). See BATCHES / assert_headers.
  * Row 4 = batch banner (a 10-column merge), row 5 = section codes, row 6 =
    batch letters. assert_headers() fails loudly if a reissued workbook shifts
    these, rather than silently reading the wrong columns.
  * Day blocks start at rows 7 / 35 / 63 / 91 / 119 (Mon-Fri). Saturday (147)
    is empty for every band and is skipped; assert_saturday_empty() proves it.
  * One slot = two rows. Slot n of a day starting at row b is at b + (n-1)*2.
  * Lecture  = 1 slot : course row, then room at the merge's LEFT column and
                        instructor at its RIGHT column on the next row.
  * Lab      = 2 slots: course / room / literal "LAB" / instructor.
    Detection: the cell two rows below the course row reads "LAB".
  * Group-wide lectures are single merged cells spanning a whole band (some
    span past it into other year groups), so a merge-aware read broadcasts them
    to every section column for free.
  * Two cells in the workbook are malformed; see CELL_FIXUPS.
"""

import argparse
import json
import os
import re

import openpyxl
from openpyxl.utils import get_column_letter

SHEET = "3RD YEAR B"

# Batch -> left column index of its 10-column band (5 sections x 2 columns).
# Verified against the row 4/5/6 headers at parse time by assert_headers().
BATCHES = {"3Q1": 85, "3Q2": 95, "3Q3": 105}  # CG / CQ / DA
SECTION_LETTERS = "ABCDE"

HDR_BATCH_ROW, HDR_SECTION_ROW, HDR_LETTER_ROW = 4, 5, 6
BAND_WIDTH = 10

# Day -> row of that day's slot 1.
DAYS = {"monday": 7, "tuesday": 35, "wednesday": 63, "thursday": 91, "friday": 119}

SLOTS = 14
SATURDAY_ROW = 147

COURSE_TITLES = {
    # Core (PCC / ESC)
    "UML501": "MACHINE LEARNING",
    "UCS420": "COGNITIVE COMPUTING",
    "UCS421": "ETHICS & RISK MITIGATION IN AI",
    "UCS503": "SOFTWARE ENGINEERING",
    "UCS510": "COMPUTER ARCHITECTURE & ORGANIZATION",
    "UCS553": "ENTERPRISE WEB APPLICATION",
    # Elective-I (PE)
    "UCS531": "CLOUD COMPUTING",
    "UCS532": "COMPUTER VISION",
    "UCS534": "COMPUTER & NETWORK SECURITY",
    "UCS537": "SOURCE CODE MANAGEMENT",
    "UCS539": "FINANCE, ACCOUNTING & VALUATION",
    "UCS542": "UI & UX SPECIALIST",
    "UCS548": "FOUNDATION OF DATA SCIENCE",
    "UCS550": "NETWORK DEFENCE",
    "UCS551": "CONVERSATIONAL AI",
    "UCS668": "EDGE AI & ROBOTICS",
    "UMC513": "LINEAR ALGEBRA FOR AI & ML",
    # Generic Elective (GE)
    "UCS002": "INTRO TO CYBER SECURITY",
    "UHU016": "INTRODUCTORY FRENCH",
    "UHU017": "INTRO TO COGNITIVE SCIENCE",
    "UHU018": "INTRO TO CORPORATE FINANCE",
    "UMA069": "GRAPH THEORY & APPLICATIONS",
    "UTD004": "CAMPUS 2 CORPORATE",
}

PE_CODES = {
    "UCS531", "UCS532", "UCS534", "UCS537", "UCS539", "UCS542",
    "UCS548", "UCS550", "UCS551", "UCS668", "UMC513",
}
GE_CODES = {"UCS002", "UHU016", "UHU017", "UHU018", "UMA069", "UTD004"}

# The one Generic Elective with no scheduled slot anywhere in this workbook.
# index.html flags it to the user with noSlot:true; validate_elective_coverage()
# fails if that ever stops being true.
GE_WITHOUT_SLOT = {"UHU017"}

# Cells where the source workbook itself is malformed. Keyed by MERGE ANCHOR
# (row, col) so every section sharing the merge gets the same repair, and valued
# (expected_bad, repaired). assert_fixups() checks the anchor still holds the
# exact bad value, so a reissued workbook stops the build instead of drifting.
CELL_FIXUPS = {
    # CQ38 (merged CQ38:CZ38 -> all five 3Q2 sections). Instructors for the
    # Tue slot 1-2 lab bundle UCS531P/UCS542P/UCS551P in rooms L430/L402/LP108:
    # 3 courses, 3 rooms, but the sheet gives 2 instructors because a separator
    # is missing. "ISN-RA" and "GUK-RA" both occur as standalone instructor
    # codes elsewhere on this sheet (ISN-RA at CO28/DA28/AE66; GUK-RA at
    # DA38/U66/Y66), so the intended value is unambiguous.
    (38, 95): ("ISN-RAGUK-RA/JS", "ISN-RA/GUK-RA/JS"),
    # DG52 (merged DG52:DH52 -> 3Q34). Instructor for Tue slot 8-9 UML501P in
    # AI(L307) is blank. AI(L307) runs with many different instructors across
    # the workbook, so there is nothing to infer. Publish TBA; do not guess.
    (52, 111): ("", "TBA"),
}

CODE_RE = re.compile(r"^([A-Z]{3}\d{3})([LPT]?)\s*(?:\((.*?)\))?$")


def elective_group(base):
    if base in PE_CODES:
        return "PE"
    if base in GE_CODES:
        return "GE"
    return None


def split_code(token):
    """'UCS539L(Upto 04:20 PM)' -> ('UCS539', 'L', 'Upto 04:20 PM')."""
    m = CODE_RE.match(token.strip())
    if not m:
        raise ValueError("unrecognised course token: %r" % token)
    return m.group(1), m.group(2), (m.group(3) or "").strip()


def display_name(base, suffix):
    title = COURSE_TITLES.get(base)
    if not title:
        raise ValueError("no title mapped for course code %r" % base)
    if suffix == "P":
        return title + " LAB"
    if suffix == "T":
        return title + " TUTORIAL"
    return title


def clean(value):
    if value is None:
        return ""
    text = str(value).strip()
    return "TBA" if text in ("---", "--", "-") else text


def sections_for(batch):
    """Section -> left column index of its 2-column band."""
    start = BATCHES[batch]
    return {"%s%d" % (batch, i + 1): start + 2 * i for i in range(5)}


def cell_ref(row, col):
    return "%s%d" % (get_column_letter(col), row)


class Sheet:
    """Merge-aware view of a worksheet, with CELL_FIXUPS applied."""

    def __init__(self, ws):
        self.ws = ws
        self.ranges = list(ws.merged_cells.ranges)

    def merge_at(self, row, col):
        for m in self.ranges:
            if m.min_row <= row <= m.max_row and m.min_col <= col <= m.max_col:
                return m
        return None

    def anchor(self, row, col):
        m = self.merge_at(row, col)
        return (m.min_row, m.min_col) if m else (row, col)

    def raw(self, row, col):
        """Merge-aware read with no fixups applied."""
        return clean(self.ws.cell(*self.anchor(row, col)).value)

    def get(self, row, col):
        anchor = self.anchor(row, col)
        value = clean(self.ws.cell(*anchor).value)
        if anchor in CELL_FIXUPS:
            return CELL_FIXUPS[anchor][1]
        return value


def assert_fixups(sheet):
    """Every CELL_FIXUPS entry must still describe the cell it repairs."""
    for (row, col), (bad, good) in sorted(CELL_FIXUPS.items()):
        actual = sheet.raw(row, col)
        if actual == good:
            print("note: %s no longer needs its fixup (sheet now reads %r) - "
                  "the entry can be removed" % (cell_ref(row, col), good))
        elif actual != bad:
            raise SystemExit(
                "stale CELL_FIXUPS entry at %s: expected %r, sheet now says %r\n"
                "  The workbook changed. Re-check this cell by hand before "
                "regenerating." % (cell_ref(row, col), bad, actual))


def assert_headers(sheet):
    """Fail hard if a reissued workbook shifts the batch columns."""
    for batch in sorted(BATCHES):
        start = BATCHES[batch]
        got = sheet.get(HDR_BATCH_ROW, start)
        if got != batch:
            raise SystemExit("header drift: expected batch %r at %s, found %r"
                             % (batch, cell_ref(HDR_BATCH_ROW, start), got))
        m = sheet.merge_at(HDR_BATCH_ROW, start)
        if not m or m.min_col != start or m.max_col != start + BAND_WIDTH - 1:
            raise SystemExit(
                "header drift: the %r banner at row %d is not the expected "
                "%d-column merge (found %s)"
                % (batch, HDR_BATCH_ROW, BAND_WIDTH, m))
        for i in range(5):
            col = start + 2 * i
            want = ("%s%d" % (batch, i + 1), "%s%s" % (batch, SECTION_LETTERS[i]))
            got = (sheet.get(HDR_SECTION_ROW, col), sheet.get(HDR_LETTER_ROW, col))
            if got != want:
                raise SystemExit(
                    "header drift at column %s: expected %s / %s, found %r / %r"
                    % (get_column_letter(col), want[0], want[1], got[0], got[1]))


def assert_saturday_empty(sheet):
    """The site drops Saturday entirely, so anything there would be data loss."""
    for batch in sorted(BATCHES):
        start = BATCHES[batch]
        for row in range(SATURDAY_ROW, SATURDAY_ROW + SLOTS * 2):
            for col in range(start, start + BAND_WIDTH):
                value = sheet.get(row, col)
                if value:
                    raise SystemExit(
                        "Saturday is NOT empty for %s at %s (%r) - the site "
                        "drops Saturday entirely, so this would be data loss"
                        % (batch, cell_ref(row, col), value))


def build_bundle(course_cell, room_cell, instr_cell, kind, where):
    """Expand a slash-separated elective bundle into structured options."""
    codes = [c for c in course_cell.split("/") if c.strip()]
    rooms = room_cell.split("/")
    instrs = instr_cell.split("/")
    if not (len(codes) == len(rooms) == len(instrs)):
        raise ValueError(
            "%s: bundle length mismatch - %d codes, %d rooms, %d instructors\n"
            "  codes: %s\n  rooms: %s\n  instructors: %s"
            % (where, len(codes), len(rooms), len(instrs),
               course_cell, room_cell, instr_cell)
        )

    options, groups = [], set()
    for code_token, room, instr in zip(codes, rooms, instrs):
        base, suffix, note = split_code(code_token)
        group = elective_group(base)
        if group is None:
            raise ValueError("%s: %r is not a known elective code" % (where, base))
        groups.add(group)
        option = {
            "Base": base,
            "Code": base + suffix,
            "Course": display_name(base, suffix),
            "Room": clean(room),
            "Instructor": clean(instr),
        }
        if note:
            # e.g. "Upto 04:20 PM" - this option only occupies the first hour.
            option["Note"] = note
            if "upto" in note.lower():
                option["Parts"] = 1
        options.append(option)

    if len(groups) != 1:
        raise ValueError("%s: bundle mixes elective groups %s" % (where, groups))

    return {"Group": groups.pop(), "Kind": kind, "Options": options}


def load_sheet(path):
    wb = openpyxl.load_workbook(path, data_only=True)
    if SHEET not in wb.sheetnames:
        raise SystemExit("sheet %r not found; available: %s" % (SHEET, wb.sheetnames))
    sheet = Sheet(wb[SHEET])
    assert_fixups(sheet)
    assert_headers(sheet)
    assert_saturday_empty(sheet)
    return sheet


def parse(sheet, batch):
    """Build the {section: {day: {slotN: entry|None}}} grid for one batch."""
    data = {}
    for section, col in sections_for(batch).items():
        grid = {}
        for day, base_row in DAYS.items():
            slots = {"slot%d" % n: None for n in range(1, SLOTS + 1)}
            n = 1
            while n <= SLOTS:
                row = base_row + (n - 1) * 2
                course_cell = sheet.get(row, col)
                if not course_cell:
                    n += 1
                    continue

                merge = sheet.merge_at(row, col)
                left, right = (merge.min_col, merge.max_col) if merge else (col, col)
                where = "%s %s slot%d (%s%d)" % (
                    section, day, n, get_column_letter(left), row)

                is_lab = sheet.get(row + 2, left).upper() == "LAB"
                if is_lab:
                    span, room_row, instr_row = 2, row + 1, row + 3
                    room = sheet.get(room_row, left)
                    instructor = sheet.get(instr_row, left) or sheet.get(instr_row, right)
                else:
                    span, room_row = 1, row + 1
                    room = sheet.get(room_row, left)
                    instructor = sheet.get(room_row, right)
                    if instructor == room:
                        # Room and instructor live in separate cells inside a wide
                        # merge; walk left from the right edge to find the other one.
                        instructor = ""
                        for c in range(right, left - 1, -1):
                            candidate = clean(sheet.ws.cell(room_row, c).value)
                            if candidate and candidate != room:
                                instructor = candidate
                                break

                kind = "lab" if is_lab else "lecture"

                if "/" in course_cell:
                    entry = build_bundle(course_cell, room, instructor, kind, where)
                else:
                    code_base, suffix, note = split_code(course_cell)
                    entry = {
                        "Course": display_name(code_base, suffix),
                        "Code": code_base + suffix,
                        "Room": room,
                        "Instructor": instructor,
                        "Type": kind,
                    }
                    if note:
                        entry["Note"] = note
                    group = elective_group(code_base)
                    if group:
                        # Only students who picked this elective attend it.
                        entry["OnlyIf"] = {"Group": group, "Base": code_base}

                for part in range(span):
                    if n + part <= SLOTS:
                        slots["slot%d" % (n + part)] = dict(entry, Part=part + 1)
                n += span
            grid[day] = slots
        data[section] = grid
    return data


def validate(data, batch):
    expected = set(sections_for(batch))
    assert set(data) == expected, "section mismatch: %s" % sorted(data)
    counts = {}
    for section, grid in data.items():
        assert set(grid) == set(DAYS), "%s day mismatch" % section
        filled = 0
        for day, slots in grid.items():
            assert len(slots) == SLOTS, "%s %s slot count" % (section, day)
            for key, entry in slots.items():
                if entry is None:
                    continue
                filled += 1
                where = "%s %s %s" % (section, day, key)
                assert entry.get("Part") in (1, 2), "%s: bad Part" % where
                if "Options" in entry:
                    assert entry["Group"] in ("PE", "GE"), "%s: bad Group" % where
                    assert entry["Options"], "%s: empty bundle" % where
                    for opt in entry["Options"]:
                        for field in ("Base", "Code", "Course", "Room", "Instructor"):
                            assert opt.get(field), "%s: option missing %s" % (where, field)
                else:
                    for field in ("Course", "Room", "Instructor", "Type"):
                        assert entry.get(field), "%s: missing %s" % (where, field)
        counts[section] = filled
    validate_elective_coverage(data, batch)
    return counts


def validate_elective_coverage(data, batch):
    """index.html serves ONE elective catalog to every batch. That is only
    correct while each batch actually schedules every elective in it."""
    seen = set()
    for grid in data.values():
        for slots in grid.values():
            for entry in slots.values():
                if not entry:
                    continue
                seen |= {opt["Base"] for opt in entry.get("Options", [])}
                if entry.get("OnlyIf"):
                    seen.add(entry["OnlyIf"]["Base"])
    missing_pe = PE_CODES - seen
    missing_ge = GE_CODES - GE_WITHOUT_SLOT - seen
    assert not missing_pe, "%s: PE codes with no slot: %s" % (batch, sorted(missing_pe))
    assert not missing_ge, "%s: GE codes with no slot: %s" % (batch, sorted(missing_ge))
    unexpected = GE_WITHOUT_SLOT & seen
    assert not unexpected, (
        "%s: %s now HAS a slot - drop its noSlot:true flag in index.html"
        % (batch, sorted(unexpected)))


def repo_path(*parts):
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
    return os.path.normpath(os.path.join(root, *parts))


LIVE_3Q1 = repo_path("3q1_timetable.json")


def resolve_out(batch, out):
    path = os.path.abspath(os.path.expanduser(out)) if out else repo_path(
        "%s_timetable.json" % batch.lower())
    if os.path.normpath(path) == LIVE_3Q1:
        raise SystemExit(
            "refusing to write %s - that is the live 3Q1 data and must not "
            "change. Pass --out to write a 3Q1 grid somewhere else." % LIVE_3Q1)
    return path


def main():
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("workbook", nargs="?",
                    default="~/Downloads/TIME TABLE JULYTODEC2026.xlsx")
    ap.add_argument("--batch", action="append", choices=sorted(BATCHES),
                    help="batch to emit (repeatable); default: 3Q2 and 3Q3")
    ap.add_argument("--out", help="output path (only valid with a single --batch)")
    args = ap.parse_args()

    path = os.path.expanduser(args.workbook)
    if not os.path.exists(path):
        raise SystemExit("workbook not found: %s" % path)

    batches = args.batch or ["3Q2", "3Q3"]
    if args.out and len(batches) != 1:
        raise SystemExit("--out needs exactly one --batch")

    sheet = load_sheet(path)
    for batch in batches:
        out = resolve_out(batch, args.out)
        data = parse(sheet, batch)
        counts = validate(data, batch)
        with open(out, "w") as fh:
            json.dump(data, fh, indent=1)
            fh.write("\n")
        print("wrote %s" % out)
        print("  %s: %s  |  %d sections x %d days x %d slots, %d filled"
              % (batch,
                 "  ".join("%s %d" % (s, counts[s]) for s in sorted(counts)),
                 len(counts), len(DAYS), SLOTS, sum(counts.values())))


if __name__ == "__main__":
    main()
