import logging
import re

logger = logging.getLogger(__name__)

_FORM_FEED = "\f"
_PAGE_CHAR_FALLBACK = 3000


def _detect_pages(text: str) -> list[tuple[int, int, int]]:
    """Split text into pages based on form-feed characters.

    Returns a list of (page_number, start_index, end_index) tuples.
    If no form-feeds are found, pages are estimated every _PAGE_CHAR_FALLBACK chars.
    """
    if _FORM_FEED in text:
        parts = text.split(_FORM_FEED)
        pages: list[tuple[int, int, int]] = []
        offset = 0
        for idx, part in enumerate(parts):
            pages.append((idx + 1, offset, offset + len(part)))
            offset += len(part) + 1  # +1 for the form-feed char
        return pages

    pages = []
    total = len(text)
    if total == 0:
        return [(1, 0, 0)]
    page_num = 1
    start = 0
    while start < total:
        end = min(start + _PAGE_CHAR_FALLBACK, total)
        pages.append((page_num, start, end))
        page_num += 1
        start = end
    return pages


def _page_for_index(pages: list[tuple[int, int, int]], char_index: int) -> int:
    """Return the 1-based page number for a given character index."""
    for page_num, start, end in pages:
        if start <= char_index < end:
            return page_num
    # If beyond all pages, return the last page
    if pages:
        return pages[-1][0]
    return 1


def _split_by_paragraphs(text: str) -> list[str]:
    """Split text into paragraphs using double newlines or single newlines."""
    paragraphs = re.split(r"\n\s*\n", text)
    result: list[str] = []
    for para in paragraphs:
        stripped = para.strip()
        if stripped:
            result.append(stripped)
    return result


def _split_by_sentences(text: str) -> list[str]:
    """Split text into sentences using common sentence-ending punctuation."""
    sentences = re.split(r"(?<=[.!?])\s+", text)
    return [s.strip() for s in sentences if s.strip()]


def _merge_into_chunks(
    paragraphs: list[str],
    text: str,
    chunk_size: int,
    chunk_overlap: int,
    pages: list[tuple[int, int, int]],
) -> list[dict]:
    """Merge paragraphs into chunks of approximately chunk_size characters with overlap."""
    if not paragraphs:
        return []

    chunks: list[dict] = []
    current_parts: list[str] = []
    current_length = 0

    # Track the character position of each paragraph in the original text
    para_positions: list[int] = []
    search_start = 0
    for para in paragraphs:
        pos = text.find(para, search_start)
        if pos == -1:
            pos = search_start
        para_positions.append(pos)
        search_start = pos + len(para)

    def _flush(parts: list[str], first_para_idx: int, last_para_idx: int) -> None:
        passage = "\n\n".join(parts)
        start_idx = para_positions[first_para_idx]
        end_idx = para_positions[last_para_idx] + len(paragraphs[last_para_idx])
        page = _page_for_index(pages, start_idx)
        chunks.append({
            "page": page,
            "passage": passage,
            "start_idx": start_idx,
            "end_idx": end_idx,
        })

    first_para_idx = 0
    for i, para in enumerate(paragraphs):
        para_len = len(para)

        # If a single paragraph exceeds chunk_size, split it by sentences
        if para_len > chunk_size and not current_parts:
            sentences = _split_by_sentences(para)
            sent_parts: list[str] = []
            sent_length = 0
            para_start = para_positions[i]

            for sent in sentences:
                if sent_length + len(sent) + (1 if sent_parts else 0) > chunk_size and sent_parts:
                    passage = " ".join(sent_parts)
                    s_start = para_start
                    s_end = para_start + len(passage)
                    page = _page_for_index(pages, s_start)
                    chunks.append({
                        "page": page,
                        "passage": passage,
                        "start_idx": s_start,
                        "end_idx": s_end,
                    })
                    # Apply overlap: keep last part of sent_parts
                    overlap_parts: list[str] = []
                    overlap_len = 0
                    for sp in reversed(sent_parts):
                        if overlap_len + len(sp) <= chunk_overlap:
                            overlap_parts.insert(0, sp)
                            overlap_len += len(sp)
                        else:
                            break
                    para_start = s_end - overlap_len
                    sent_parts = overlap_parts
                    sent_length = overlap_len
                sent_parts.append(sent)
                sent_length += len(sent) + (1 if len(sent_parts) > 1 else 0)

            if sent_parts:
                passage = " ".join(sent_parts)
                s_start = para_start
                s_end = s_start + len(passage)
                page = _page_for_index(pages, s_start)
                chunks.append({
                    "page": page,
                    "passage": passage,
                    "start_idx": s_start,
                    "end_idx": s_end,
                })
            first_para_idx = i + 1
            continue

        if current_length + para_len + (2 if current_parts else 0) > chunk_size and current_parts:
            _flush(current_parts, first_para_idx, i - 1)

            # Apply overlap: keep trailing paragraphs that fit within chunk_overlap
            overlap_parts: list[str] = []
            overlap_len = 0
            overlap_first = i
            for j in range(len(current_parts) - 1, -1, -1):
                part_len = len(current_parts[j])
                if overlap_len + part_len <= chunk_overlap:
                    overlap_parts.insert(0, current_parts[j])
                    overlap_len += part_len
                    overlap_first = first_para_idx + j
                else:
                    break

            current_parts = overlap_parts
            current_length = overlap_len
            first_para_idx = overlap_first if overlap_parts else i

        current_parts.append(para)
        current_length += para_len + (2 if len(current_parts) > 1 else 0)

    if current_parts:
        _flush(current_parts, first_para_idx, len(paragraphs) - 1)

    return chunks


async def chunk_document(
    text: str,
    chunk_size: int = 500,
    chunk_overlap: int = 50,
) -> list[dict]:
    """Split text into overlapping chunks by paragraph/sentence boundaries.

    Returns a list of dicts with keys: page, passage, start_idx, end_idx.
    """
    if not text or not text.strip():
        logger.warning("Empty text provided for chunking")
        return []

    pages = _detect_pages(text)
    paragraphs = _split_by_paragraphs(text)

    if not paragraphs:
        return []

    chunks = _merge_into_chunks(paragraphs, text, chunk_size, chunk_overlap, pages)

    logger.info(
        "Chunked document into %d chunks (chunk_size=%d, overlap=%d)",
        len(chunks),
        chunk_size,
        chunk_overlap,
    )
    return chunks
