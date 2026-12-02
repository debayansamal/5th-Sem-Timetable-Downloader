import os
import re
import json
import pandas as pd
import openpyxl

# Source & output files
SOURCE_FILE = "6th Sem timetable.xlsx"
OUTPUT_PATH = os.path.join("src", "data", "timetable_data.json")

if not os.path.exists(SOURCE_FILE):
    print(f"Error: {SOURCE_FILE} not found in the current directory.")
    exit(1)

wb = openpyxl.load_workbook(SOURCE_FILE, read_only=True)
sheet_names = wb.sheetnames
wb.close()
print(f"Excel sheets found: {sheet_names}")

grid_sheet = sheet_names[0]
print(f"Parsing schedule grid from sheet: '{grid_sheet}' (using header=None)")

grid_df = pd.read_excel(SOURCE_FILE, sheet_name=grid_sheet, header=None)

times = [
    '08:00 - 09:00',  # P1
    '09:00 - 10:00',  # P2
    '10:00 - 11:00',  # P3
    '11:00 - 12:00',  # P4
    '12:00 - 13:00',  # P5
    '13:00 - 14:00',  # P6
    '14:00 - 15:00',  # P7
    '15:00 - 16:00',  # P8
    '16:00 - 17:00',  # P9
    '17:00 - 18:00',  # P10
]

periods = list(range(2, len(grid_df.columns)))

# In 6th Sem:
# - core: Core sections (CS1..CS61, CSCE1, CSSE1, IT1, IT2)
# - pe1:  Elective 1 (tagged *-S6-PE3 in the 6th sem Excel sheet)
# - pe2:  Elective 2 (yet to come)
data = {"core": {}, "pe1": {}, "pe2": {}}
current_subgroup = None
current_type = None
current_category = None
in_sem6 = False

for idx, row in grid_df.iterrows():
    section_val = str(row[0]).strip() if pd.notna(row[0]) else ''
    day_val = str(row[1]).strip() if pd.notna(row[1]) else ''

    # Detect Sem 6 header row, e.g. "Sem 6 | CS-S6 | CS40" or "Sem 6 | CC-S6-PE3 | CC17"
    if 'Sem 6 |' in section_val:
        in_sem6 = True
        parts = [p.strip() for p in section_val.split('|')]
        if len(parts) >= 3:
            grp = parts[1]
            subgrp = parts[2]
            current_subgroup = subgrp
            if '-PE' in grp:
                current_type = 'pe1'
                cat = grp.split('-')[0]
                current_category = cat
                data['pe1'].setdefault(cat, {}).setdefault(subgrp, {})
            else:
                current_type = 'core'
                current_category = None
                data['core'].setdefault(subgrp, {})
        continue

    # Any other semester header -> stop
    if 'Sem ' in section_val and '|' in section_val and 'Sem 6 |' not in section_val:
        in_sem6 = False
        current_subgroup = current_type = current_category = None
        continue

    if not in_sem6 or not current_subgroup:
        continue

    if day_val not in ('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'):
        continue

    day_schedule = []
    for col_idx in periods:
        if col_idx >= len(row):
            continue
        cell_val = row[col_idx]
        if pd.isna(cell_val) or str(cell_val).strip() == '':
            continue
        lines = [l.strip() for l in re.split(r'[\r\n]+', str(cell_val).strip()) if l.strip()]

        subject = lines[0] if lines else ''
        room = lines[1] if len(lines) >= 2 else ''
        teacher = lines[2] if len(lines) >= 3 else ''

        p_num = col_idx - 1  # Column 2 -> P1
        period_key = f"P{p_num}"
        period_time = times[p_num - 1] if (p_num - 1) < len(times) else ""

        day_schedule.append({
            'period': period_key,
            'time': period_time,
            'subject': subject,
            'teacher': teacher,
            'room': room,
        })

    if current_type == 'core':
        data['core'][current_subgroup][day_val] = day_schedule
    elif current_type == 'pe1':
        data['pe1'][current_category][current_subgroup][day_val] = day_schedule

# Natural sort helper for summary output
def natural_key(s):
    return [int(t) if t.isdigit() else t.lower() for t in re.split(r'(\d+)', s)]

print(f"\n=== 6TH SEM PARSED ===")
print(f"Core sections ({len(data['core'])}):", sorted(data['core'].keys(), key=natural_key))
for cat in sorted(data['pe1'].keys()):
    print(f"Elective 1 - {cat} ({len(data['pe1'][cat])}):", sorted(data['pe1'][cat].keys(), key=natural_key))
print("Elective 2: Yet to come (0 sections)")

os.makedirs(os.path.dirname(OUTPUT_PATH), exist_ok=True)
with open(OUTPUT_PATH, 'w', encoding='utf-8') as f:
    json.dump(data, f, indent=2, ensure_ascii=False)
print(f"\nSuccessfully saved JSON database to: {OUTPUT_PATH}")
