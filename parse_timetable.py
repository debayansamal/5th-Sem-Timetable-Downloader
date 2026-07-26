import os
import re
import json
import pandas as pd
import openpyxl

# Files
new_file = "Time-table for 3rd year.xlsx"
fallback_alloc_file = "timetable_reports_2_20260714_2234_student.xlsx"
output_path = os.path.join("src", "data", "timetable_data.json")

if not os.path.exists(new_file):
    print(f"Error: {new_file} not found in the current directory.")
    exit(1)

# Check sheet names
wb = openpyxl.load_workbook(new_file, read_only=True)
sheet_names = wb.sheetnames
wb.close()
print(f"New Excel sheets found: {sheet_names}")

# ── STEP 1: Build faculty lookup from fallback allocation grid ───────────────
faculty_lookup = {}
alloc_source = fallback_alloc_file if os.path.exists(fallback_alloc_file) else None

if alloc_source:
    print(f"Building faculty lookup from: {alloc_source} ('Section Allocation Grid')")
    alloc_df = pd.read_excel(alloc_source, sheet_name='Section Allocation Grid', header=None)
    in_sem5_block = False
    subject_cols = []

    for idx, row in alloc_df.iterrows():
        cell0 = str(row[0]).strip() if pd.notna(row[0]) else ''
        if 'Sem ' in cell0 and '|' in cell0:
            in_sem5_block = 'Sem 5 |' in cell0
            subject_cols = []
            continue
        if not in_sem5_block:
            continue
        if cell0 == 'Section':
            subject_cols = []
            for ci in range(1, len(row)):
                val = str(row[ci]).strip() if pd.notna(row[ci]) else ''
                subj = val.split('\n')[0].strip()
                subject_cols.append(subj)
            continue
        if subject_cols and cell0 and cell0 not in ('nan', ''):
            section = cell0
            if section not in faculty_lookup:
                faculty_lookup[section] = {}
            for ci, subj in enumerate(subject_cols, start=1):
                if ci < len(row):
                    teacher_val = str(row[ci]).strip() if pd.notna(row[ci]) else ''
                    if teacher_val and teacher_val != 'nan' and subj:
                        faculty_lookup[section][subj] = teacher_val
    print(f"Faculty lookup built successfully for {len(faculty_lookup)} sections.")
else:
    print("Warning: Fallback allocation file not found. Teacher names might be blank.")

# ── STEP 2: Parse new schedule grid using index positions ────────────────────
grid_sheet = sheet_names[0]
print(f"Parsing schedule grid from sheet: '{grid_sheet}' (using header=None)")

# Read without assuming headers
grid_df = pd.read_excel(new_file, sheet_name=grid_sheet, header=None)

# Define standard times
times = [
    '08:00 - 09:00', # P1
    '09:00 - 10:00', # P2
    '10:00 - 11:00', # P3
    '11:00 - 12:00', # P4
    '12:00 - 13:00', # P5
    '13:00 - 14:00', # P6
    '14:00 - 15:00', # P7
    '15:00 - 16:00', # P8
    '16:00 - 17:00', # P9
    '17:00 - 18:00', # P10
]

# Period columns start from index 2
periods = list(range(2, len(grid_df.columns)))

data = {"core": {}, "pe1": {}, "pe2": {}}
current_subgroup = None
current_type     = None
current_category = None
in_sem5          = False

for idx, row in grid_df.iterrows():
    # Index 0 is Section value, Index 1 is Day
    section_val = str(row[0]).strip() if pd.notna(row[0]) else ''
    day_val     = str(row[1]).strip() if pd.notna(row[1]) else ''

    # Strict Sem 5 header detection
    if 'Sem 5 |' in section_val:
        in_sem5 = True
        parts   = [p.strip() for p in section_val.split('|')]
        if len(parts) >= 3:
            grp    = parts[1]
            subgrp = parts[2]
            current_subgroup = subgrp
            if 'PE1' in grp:
                current_type = 'pe1'
                cat = grp.split('-')[0]
                current_category = cat
                data['pe1'].setdefault(cat, {}).setdefault(subgrp, {})
            elif 'PE2' in grp:
                current_type = 'pe2'
                cat = grp.split('-')[0]
                current_category = cat
                data['pe2'].setdefault(cat, {}).setdefault(subgrp, {})
            else:
                current_type = 'core'
                current_category = None
                data['core'].setdefault(subgrp, {})
        continue

    # Any other semester header → stop
    if 'Sem ' in section_val and '|' in section_val and 'Sem 5 |' not in section_val:
        in_sem5 = False
        current_subgroup = current_type = current_category = None
        continue

    if not in_sem5 or not current_subgroup:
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
        room    = lines[1] if len(lines) >= 2 else ''
        
        # Look up teacher
        teacher = ''
        if current_subgroup in faculty_lookup and subject in faculty_lookup[current_subgroup]:
            teacher = faculty_lookup[current_subgroup][subject]

        p_num = col_idx - 1  # Column 2 -> P1
        period_key = f"P{p_num}"
        period_time = times[p_num - 1] if (p_num - 1) < len(times) else ""
        
        day_schedule.append({
            'period':  period_key,
            'time':    period_time,
            'subject': subject,
            'teacher': teacher,
            'room':    room,
        })

    if current_type == 'core':
        data['core'][current_subgroup][day_val] = day_schedule
    elif current_type == 'pe1':
        data['pe1'][current_category][current_subgroup][day_val] = day_schedule
    elif current_type == 'pe2':
        data['pe2'][current_category][current_subgroup][day_val] = day_schedule

# Print Summary
print(f"\n=== 5TH SEM PARSED ===")
print(f"Core sections ({len(data['core'])}):", sorted(data['core'].keys()))
for cat in sorted(data['pe1'].keys()):
    print(f"PE1 - {cat} ({len(data['pe1'][cat])}):", sorted(data['pe1'][cat].keys()))
for cat in sorted(data['pe2'].keys()):
    print(f"PE2 - {cat} ({len(data['pe2'][cat])}):", sorted(data['pe2'][cat].keys()))

# Save output
os.makedirs(os.path.dirname(output_path), exist_ok=True)
with open(output_path, 'w', encoding='utf-8') as f:
    json.dump(data, f, indent=2, ensure_ascii=False)
print(f"\nSuccessfully saved JSON database to: {output_path}")
