"""Validação e extracção de texto de documentos no servidor (PDF, Word, PowerPoint, texto)."""
import io
import re
import zipfile
from typing import List

from fastapi import HTTPException

MAGIC = {"pdf": b"%PDF", "zip": b"PK\x03\x04"}
ALLOWED = {"pdf", "docx", "pptx", "txt", "md"}


def detect_type(filename: str, head: bytes) -> str:
    ext = (filename.rsplit(".", 1)[-1] if "." in filename else "").lower()
    if ext not in ALLOWED:
        raise HTTPException(status_code=415, detail=f"Tipo de ficheiro não suportado: .{ext or '?'}")
    if ext == "pdf" and not head.startswith(MAGIC["pdf"]):
        raise HTTPException(status_code=422, detail="O ficheiro não é um PDF válido.")
    if ext in ("docx", "pptx"):
        if not head.startswith(MAGIC["zip"]):
            raise HTTPException(status_code=422, detail="O ficheiro não é um documento Office válido.")
    if ext in ("txt", "md") and b"\x00" in head[:4096]:
        raise HTTPException(status_code=422, detail="O ficheiro de texto contém dados binários.")
    return "txt" if ext == "md" else ext


def _check_zip(data: bytes, required: str) -> zipfile.ZipFile:
    try:
        z = zipfile.ZipFile(io.BytesIO(data))
    except zipfile.BadZipFile:
        raise HTTPException(status_code=422, detail="Documento corrompido.")
    total = sum(i.file_size for i in z.infolist())
    if total > 300 * 1024 * 1024 or len(z.infolist()) > 5000:
        raise HTTPException(status_code=422, detail="Documento rejeitado por segurança (conteúdo comprimido excessivo).")
    if required not in z.namelist():
        raise HTTPException(status_code=422, detail="Estrutura de documento inválida.")
    return z


def extract(data: bytes, kind: str) -> List[dict]:
    """Devolve blocos {kind: h|p, level, text, ref} preservando páginas e diapositivos."""
    if kind == "pdf":
        from pypdf import PdfReader
        try:
            reader = PdfReader(io.BytesIO(data))
        except Exception:
            raise HTTPException(status_code=422, detail="Não foi possível ler o PDF.")
        if reader.is_encrypted:
            raise HTTPException(status_code=422, detail="O PDF está protegido por palavra-passe.")
        blocks = []
        for i, page in enumerate(reader.pages, 1):
            txt = page.extract_text() or ""
            for para in re.split(r"\n\s*\n", txt):
                para = re.sub(r"-\n(?=[a-zà-ú])", "", para)
                para = re.sub(r"\s+", " ", para).strip()
                if para:
                    blocks.append({"kind": "p", "text": para, "ref": f"p. {i}"})
        if sum(len(b["text"]) for b in blocks) < 25 * max(1, len(reader.pages)):
            blocks.append({"kind": "p", "text": "[PDF digitalizado: o texto deve ser reconhecido por OCR na aplicação.]", "ref": None})
        return blocks
    if kind == "docx":
        _check_zip(data, "word/document.xml")
        import docx
        d = docx.Document(io.BytesIO(data))
        blocks = []
        for n, p in enumerate(d.paragraphs, 1):
            t = p.text.strip()
            if not t:
                continue
            m = re.search(r"(\d)", p.style.name or "") if (p.style and re.match(r"(Heading|Título|Title)", p.style.name or "")) else None
            if p.style and (p.style.name or "").startswith(("Heading", "Título", "Title")):
                blocks.append({"kind": "h", "level": int(m.group(1)) if m else 1, "text": t, "ref": f"§ {n}"})
            else:
                blocks.append({"kind": "p", "text": t, "ref": f"§ {n}"})
        for table in d.tables:
            for row in table.rows:
                cells = [c.text.strip() for c in row.cells if c.text.strip()]
                if cells:
                    blocks.append({"kind": "p", "text": " — ".join(cells), "ref": "tabela"})
        return blocks
    if kind == "pptx":
        _check_zip(data, "ppt/presentation.xml")
        from pptx import Presentation
        prs = Presentation(io.BytesIO(data))
        blocks = []
        for i, slide in enumerate(prs.slides, 1):
            ref = f"diap. {i}"
            title = slide.shapes.title.text.strip() if slide.shapes.title is not None and slide.shapes.title.has_text_frame else ""
            blocks.append({"kind": "h", "level": 1, "text": title or f"Diapositivo {i}", "ref": ref})
            for sh in slide.shapes:
                if sh.has_text_frame and sh != slide.shapes.title:
                    for para in sh.text_frame.paragraphs:
                        t = "".join(r.text for r in para.runs).strip()
                        if t:
                            blocks.append({"kind": "p", "text": t, "ref": ref, "bullet": True})
            if slide.has_notes_slide and slide.notes_slide.notes_text_frame is not None:
                notes = slide.notes_slide.notes_text_frame.text.strip()
                if notes:
                    blocks.append({"kind": "p", "text": notes, "ref": ref + " (notas)"})
        return blocks
    text = data.decode("utf-8", errors="replace")
    return [{"kind": "p", "text": re.sub(r"\s+", " ", p).strip(), "ref": None} for p in re.split(r"\n\s*\n", text) if p.strip()]


def blocks_to_text(blocks: List[dict], limit: int = 30000) -> str:
    out = []
    for b in blocks:
        ref = f" [{b['ref']}]" if b.get("ref") else ""
        out.append(("\n## " if b["kind"] == "h" else "") + b["text"] + ref)
    t = "\n".join(out)
    return t if len(t) <= limit else t[:limit] + "\n[…texto truncado…]"
