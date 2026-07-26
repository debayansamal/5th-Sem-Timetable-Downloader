import pandas as pd

path = "Time-table for 3rd year.xlsx"
df = pd.read_excel(path, sheet_name="Time-table for 3rd year")

with open("columns.txt", "w", encoding="utf-8") as f:
    f.write("Columns:\n")
    f.write(str(df.columns.tolist()) + "\n\n")
    f.write("First 5 rows:\n")
    for idx, row in df.head(5).iterrows():
        f.write(f"Row {idx}: {list(row.values)[:4]}\n")
print("Saved columns and sample rows to columns.txt")
