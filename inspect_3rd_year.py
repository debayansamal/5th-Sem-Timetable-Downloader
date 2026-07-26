import pandas as pd
import openpyxl

path = r"Time-table for 3rd year.xlsx"

wb = openpyxl.load_workbook(path, read_only=True)
print("Sheet names:", wb.sheetnames)
wb.close()

for sheet in wb.sheetnames:
    df = pd.read_excel(path, sheet_name=sheet)
    print(f"\n=== Sheet: '{sheet}' ===")
    print("Columns:", df.columns.tolist())
    print("Shape:", df.shape)
    for idx, row in df.iterrows():
        if idx > 10:
            break
        print(f"  Row {idx}: {row.tolist()[:4]}")
