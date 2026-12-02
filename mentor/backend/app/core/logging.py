"""Registo de operações relevantes (sem guardar conteúdos pessoais dos estudantes)."""
import logging
import time

logger = logging.getLogger("mentor")
if not logger.handlers:
    h = logging.StreamHandler()
    h.setFormatter(logging.Formatter("%(asctime)s %(levelname)s %(message)s"))
    logger.addHandler(h)
    logger.setLevel(logging.INFO)


def audit(event: str, **fields) -> None:
    safe = {k: v for k, v in fields.items() if k not in {"text", "explanation", "content", "messages"}}
    logger.info("%s %s", event, " ".join(f"{k}={v}" for k, v in safe.items()))


class Timer:
    def __enter__(self):
        self.t = time.perf_counter()
        return self

    def __exit__(self, *a):
        self.ms = int((time.perf_counter() - self.t) * 1000)
