# Generates the small PDF and Word files used by tests/extract.test.ts.
import sys
from pathlib import Path
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
import docx

out = Path(sys.argv[1])
lines = [
    "Photosynthesis takes place in the chloroplasts.",
    "The light-dependent reactions happen on the thylakoid membranes.",
    "The Calvin cycle happens in the stroma.",
]

c = canvas.Canvas(str(out / "notes.pdf"), pagesize=A4)
for page in range(2):
    y = 780
    for line in lines:
        c.drawString(72, y, f"{line} (page {page + 1})")
        y -= 20
    c.showPage()
c.save()

c = canvas.Canvas(str(out / "scanned.pdf"), pagesize=A4)
c.rect(72, 600, 400, 150, fill=1)  # an "image" with no text layer
c.showPage()
c.save()

d = docx.Document()
d.add_heading("Photosynthesis", level=1)
for line in lines:
    d.add_paragraph(line)
d.save(str(out / "notes.docx"))
print("written")
