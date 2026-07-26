import subprocess
import json

try:
    old_json = subprocess.check_output(['git', 'show', 'HEAD:src/data/timetable_data.json']).decode('utf-8')
    old = json.loads(old_json)
except Exception as e:
    old = {"core": {}, "pe1": {}, "pe2": {}}

with open('src/data/timetable_data.json', 'r', encoding='utf-8') as f:
    new = json.load(f)

days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']
changes = []

for section in sorted(new['core'].keys()):
    if section not in old['core']:
        changes.append(f"Section {section}: Added new section")
        continue
    for day in days:
        old_slots = old['core'][section].get(day, [])
        new_slots = new['core'][section].get(day, [])
        if old_slots != new_slots:
            changes.append(f"Section {section} - {day}: Schedule updated")

for cat in sorted(new['pe1'].keys()):
    for section in sorted(new['pe1'][cat].keys()):
        if cat not in old['pe1'] or section not in old['pe1'][cat]:
            changes.append(f"PE1 {cat} {section}: Added new section")
            continue
        for day in days:
            old_slots = old['pe1'][cat][section].get(day, [])
            new_slots = new['pe1'][cat][section].get(day, [])
            if old_slots != new_slots:
                changes.append(f"PE1 {cat} {section} - {day}: Schedule updated")

for cat in sorted(new['pe2'].keys()):
    for section in sorted(new['pe2'][cat].keys()):
        if cat not in old['pe2'] or section not in old['pe2'][cat]:
            changes.append(f"PE2 {cat} {section}: Added new section")
            continue
        for day in days:
            old_slots = old['pe2'][cat][section].get(day, [])
            new_slots = new['pe2'][cat][section].get(day, [])
            if old_slots != new_slots:
                changes.append(f"PE2 {cat} {section} - {day}: Schedule updated")

with open("comparison.txt", "w", encoding="utf-8") as f:
    f.write(f"Total change points detected: {len(changes)}\n\n")
    for c in changes[:30]:
        f.write(c + "\n")
    if len(changes) > 30:
        f.write(f"... and {len(changes) - 30} more changes.\n")

print(f"Saved timetable comparison to comparison.txt ({len(changes)} changes)")
