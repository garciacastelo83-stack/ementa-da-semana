"""Pesquisa em fontes públicas credíveis: Wikipédia (enciclopédia) e OpenAlex (literatura académica).
Os URLs e títulos devolvidos vêm sempre das próprias fontes — nunca do modelo de IA."""
import re
from typing import List

import httpx

UA = {"User-Agent": "MentorIA/1.0 (aplicação educativa familiar)"}


async def wikipedia(query: str, lang: str = "pt", n: int = 3) -> List[dict]:
    async with httpx.AsyncClient(timeout=20, headers=UA) as c:
        r = await c.get(f"https://{lang}.wikipedia.org/w/api.php", params={"action": "query", "list": "search", "srsearch": query, "srlimit": n, "format": "json"})
        r.raise_for_status()
        hits = r.json().get("query", {}).get("search", [])
        out = []
        for h in hits:
            e = await c.get(f"https://{lang}.wikipedia.org/w/api.php", params={"action": "query", "prop": "extracts|info", "inprop": "url", "explaintext": 1, "exsectionformat": "plain", "redirects": 1, "format": "json", "titles": h["title"]})
            pages = e.json().get("query", {}).get("pages", {})
            for p in pages.values():
                text = re.split(r"\n== (Referências|Ligações externas|Ver também|Bibliografia|Notas) ==", p.get("extract", ""))[0]
                if text.strip():
                    out.append({"title": p.get("title"), "url": p.get("fullurl"), "publisher": "Wikipédia", "kind": "enciclopédia", "text": text[:6000]})
        return out


async def openalex(query: str, n: int = 3) -> List[dict]:
    async with httpx.AsyncClient(timeout=20, headers=UA) as c:
        r = await c.get("https://api.openalex.org/works", params={"search": query, "per-page": n, "filter": "has_abstract:true", "sort": "relevance_score:desc"})
        if r.status_code >= 400:
            return []
        out = []
        for w in r.json().get("results", []):
            inv = w.get("abstract_inverted_index") or {}
            pos = sorted((i, word) for word, idx in inv.items() for i in idx)
            abstract = " ".join(word for _, word in pos)
            authors = ", ".join(a["author"]["display_name"] for a in (w.get("authorships") or [])[:3] if a.get("author"))
            url = w.get("doi") or (w.get("primary_location") or {}).get("landing_page_url") or w.get("id")
            if abstract and url:
                out.append({"title": w.get("display_name"), "url": url, "publisher": f"{authors} ({w.get('publication_year')})", "kind": "artigo académico", "text": abstract[:3000]})
        return out
