#!/usr/bin/env python3
"""
Convert the official Thapar time table workbook into 3q1_timetable.json.

Usage:
    python3 scripts/xlsx_to_json.py "~/Downloads/TIME TABLE JULYTODEC2026.xlsx"

Reads sheet "3RD YEAR B", group 3Q1 (columns CG-CP), and emits one grid per
section 3Q11..3Q15.

Sheet geometry (verified against the Jul-Dec 2026 workbook):
  * Day blocks start at rows 7 / 35 / 63 / 91 / 119 (Mon-Fri). Saturday (147)
    is empty for 3Q1 and is skipped.
  * One slot = two rows. Slot n of a day starting at row b is at b + (n-1)*2.
  * Lecture  = 1 slot : course row, then room at the merge's LEFT column and
                        instructor at its RIGHT column on the next row.
  * Lab      = 2 slots: course / room / literal "LAB" / instructor.
    Detection: the cell two rows below the course row reads "LAB".
  * Group-wide lectures are single merged cells spanning CG:CP, so a
    merge-aware read broadcasts them to all five section columns for free.
"""

import json
import os
import re
import sys

import openpyxl
from openpyxl.utils import get_column_letter

SHEET = "3RD YEAR B"

# Section -> left column index of its 2-column band.
SECTIONS = {"3Q11": 85, "3Q12": 87, "3Q13": 89, "3Q14": 91, "3Q15": 93}

# Day -> row of that day's slot 1.
DAYS = {"monday": 7, "tuesday": 35, "wednesday": 63, "thursday": 91, "friday": 119}

SLOTS = 14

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


class Sheet:
    """Merge-aware view of a worksheet."""

    def __init__(self, ws):
        self.ws = ws
        self.ranges = list(ws.merged_cells.ranges)

    def merge_at(self, row, col):
        for m in self.ranges:
            if m.min_row <= row <= m.max_row and m.min_col <= col <= m.max_col:
                return m
        return None

    def get(self, row, col):
        m = self.merge_at(row, col)
        if m:
            return clean(self.ws.cell(m.min_row, m.min_col).value)
        return clean(self.ws.cell(row, col).value)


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


def parse(path):
    wb = openpyxl.load_workbook(path, data_only=True)
    if SHEET not in wb.sheetnames:
        raise SystemExit("sheet %r not found; available: %s" % (SHEET, wb.sheetnames))
    sheet = Sheet(wb[SHEET])

    data = {}
    for section, col in SECTIONS.items():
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


def validate(data):
    assert set(data) == set(SECTIONS), "section mismatch: %s" % sorted(data)
    total = 0
    for section, grid in data.items():
        assert set(grid) == set(DAYS), "%s day mismatch" % section
        for day, slots in grid.items():
            assert len(slots) == SLOTS, "%s %s slot count" % (section, day)
            for key, entry in slots.items():
                if entry is None:
                    continue
                total += 1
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
    return total


def main():
    default = os.path.expanduser("~/Downloads/TIME TABLE JULYTODEC2026.xlsx")
    path = os.path.expanduser(sys.argv[1]) if len(sys.argv) > 1 else default
    if not os.path.exists(path):
        raise SystemExit("workbook not found: %s" % path)

    data = parse(path)
    filled = validate(data)

    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "3q1_timetable.json")
    out = os.path.normpath(out)
    with open(out, "w") as fh:
        json.dump(data, fh, indent=1)
        fh.write("\n")

    print("wrote %s" % out)
    print("%d sections x %d days x %d slots, %d filled"
          % (len(SECTIONS), len(DAYS), SLOTS, filled))


if __name__ == "__main__":
    main()
