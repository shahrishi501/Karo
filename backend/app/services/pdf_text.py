"""Run separately so malformed PDFs cannot block the API event loop."""

import resource
import sys
from io import BytesIO

from pypdf import PdfReader


def extract():
    resource.setrlimit(resource.RLIMIT_CPU, (4, 5))
    if sys.platform == "linux":
        resource.setrlimit(resource.RLIMIT_AS, (512 * 1024 * 1024,) * 2)
    data = sys.stdin.buffer.read(2097153)
    if not data.startswith(b"%PDF-") or len(data) > 2097152:
        raise ValueError()
    reader = PdfReader(BytesIO(data))
    if reader.is_encrypted or not 1 <= len(reader.pages) <= 20:
        raise ValueError()
    text = "\n".join(page.extract_text() or "" for page in reader.pages)
    print(text.replace("\x00", "").strip()[:24000])


if __name__ == "__main__":
    extract()
