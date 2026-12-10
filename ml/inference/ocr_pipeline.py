import re
import unicodedata
from functools import lru_cache

try:
    from rapidfuzz import fuzz
except ImportError:  # Local lightweight fallback; deployment installs RapidFuzz.
    from difflib import SequenceMatcher

    class _FuzzFallback:
        @staticmethod
        def WRatio(left: str, right: str) -> int:
            return round(100 * SequenceMatcher(None, left, right).ratio())

    fuzz = _FuzzFallback()

CYR_TO_LAT = str.maketrans(
    {
        "а": "a",
        "б": "b",
        "в": "v",
        "г": "g",
        "д": "d",
        "е": "e",
        "ё": "yo",
        "ж": "j",
        "з": "z",
        "и": "i",
        "й": "y",
        "к": "k",
        "л": "l",
        "м": "m",
        "н": "n",
        "о": "o",
        "п": "p",
        "р": "r",
        "с": "s",
        "т": "t",
        "у": "u",
        "ф": "f",
        "х": "x",
        "ц": "ts",
        "ч": "ch",
        "ш": "sh",
        "щ": "shch",
        "ы": "y",
        "э": "e",
        "ю": "yu",
        "я": "ya",
        "ў": "o",
        "қ": "q",
        "ғ": "g",
        "ҳ": "h",
    }
)
STOP_WORDS = re.compile(
    r"\b(tablet(?:ki)?|tablets?|капсул(?:а|ы)?|kapsul(?:a|y)?|"
    r"таблетк(?:а|и)?|мг|mg|milligram(?:m)?|g|г|№\s*\d+)\b",
    re.IGNORECASE,
)


def normalize(text: str) -> str:
    text = unicodedata.normalize("NFKC", text).lower().translate(CYR_TO_LAT)
    text = STOP_WORDS.sub(" ", text)
    text = re.sub(r"\b\d+(?:[.,]\d+)?\b", " ", text)
    return re.sub(r"[^a-z0-9]+", " ", text).strip()


def read_text(image_bytes: bytes) -> str:
    import cv2
    import numpy as np
    import pytesseract

    image = cv2.imdecode(np.frombuffer(image_bytes, dtype=np.uint8), cv2.IMREAD_COLOR)
    if image is None:
        return ""
    if image.shape[1] > image.shape[0]:
        image = cv2.rotate(image, cv2.ROTATE_90_CLOCKWISE)
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    gray = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8)).apply(gray)
    gray = cv2.bilateralFilter(gray, 5, 50, 50)
    binary = cv2.adaptiveThreshold(
        gray, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY, 31, 11
    )
    details = pytesseract.image_to_data(
        binary, lang="rus+eng", output_type=pytesseract.Output.DICT
    )
    ranked = sorted(
        range(len(details["text"])),
        key=lambda i: (
            details["height"][i],
            float(details["conf"][i]) if details["conf"][i] != "-1" else 0,
        ),
        reverse=True,
    )
    lines = [
        details["text"][i].strip()
        for i in ranked
        if details["text"][i].strip() and int(float(details["conf"][i])) >= 20
    ]
    return " ".join(dict.fromkeys(lines))


@lru_cache(maxsize=1)
def installed_languages() -> list[str]:
    import pytesseract

    try:
        return pytesseract.get_languages(config="")
    except pytesseract.TesseractNotFoundError:
        return []


def confidence(text: str, candidate: str) -> int:
    return fuzz.WRatio(normalize(text), normalize(candidate))


def tier(score: int) -> str:
    return "HIGH" if score >= 85 else "MEDIUM" if score >= 60 else "LOW"
