from pathlib import Path
from threading import current_thread
from uuid import uuid4

import pytest
from app.api import routes

from backend.app.schemas.drug import DISCLAIMER
from ml.inference.ocr_pipeline import normalize, tier


@pytest.mark.asyncio
async def test_health(client, monkeypatch):
    monkeypatch.setattr(routes, "installed_languages", lambda: ["eng", "rus"])
    result = (await client.get("/api/v1/health")).json()
    assert result["status"] == "ok" and result["ready"] is True


@pytest.mark.asyncio
async def test_catalog_seed_and_search(client):
    await client.post("/api/v1/drugs/seed")
    response = await client.get("/api/v1/drugs", params={"q": "paratsetamol"})
    assert response.status_code == 200 and response.json()
    assert response.json()[0]["disclaimer"] == DISCLAIMER


@pytest.mark.asyncio
@pytest.mark.parametrize("query", ["paracetamol", "Парацетамол", "paratsetamol"])
async def test_search_supports_ingredient_and_transliteration(client, query):
    await client.post("/api/v1/drugs/seed")
    response = await client.get("/api/v1/drugs", params={"q": query})
    assert response.status_code == 200
    assert "paratsetamol" in {item["id"] for item in response.json()}


@pytest.mark.asyncio
async def test_ocr_matches_cyrillic_name_with_package_noise(client, monkeypatch):
    monkeypatch.setattr(routes, "read_text", lambda _: "Парацетамол 500 мг таблетки")
    response = await client.post(
        "/api/v1/ocr/scan",
        files={"file": ("sample.png", b"\x89PNG\r\n\x1a\ntest", "image/png")},
    )
    assert response.status_code == 200
    assert response.json()["drug"]["id"] == "paratsetamol"
    assert response.json()["tier"] == "HIGH"


@pytest.mark.asyncio
async def test_ocr_runs_outside_the_event_loop(client, monkeypatch):
    worker_names = []
    monkeypatch.setattr(
        routes, "read_text", lambda _: worker_names.append(current_thread().name) or ""
    )
    response = await client.post(
        "/api/v1/ocr/scan",
        files={"file": ("sample.png", b"\x89PNG\r\n\x1a\ntest", "image/png")},
    )
    assert response.status_code == 200
    assert worker_names and worker_names[0] != "MainThread"


@pytest.mark.asyncio
async def test_not_found(client):
    assert (await client.get("/api/v1/drugs/absent")).status_code == 404


def test_stop_words_cyrillic_latin_and_confidence_tiers():
    assert normalize("Парацетамол 500 мг таблетки") == "paratsetamol"
    assert [tier(score) for score in (90, 70, 40)] == ["HIGH", "MEDIUM", "LOW"]


@pytest.mark.asyncio
@pytest.mark.parametrize(
    ("filename", "content_type", "content"),
    [
        ("sample.pdf", "application/pdf", b"%PDF-1.4"),
        ("sample.heic", "image/heic", b"\x00\x00\x00\x18ftypheic"),
        ("sample.jpg", "image/jpeg", b"\xff\xd8\xff" + b"x" * (5 * 1024 * 1024 + 1)),
    ],
)
async def test_rejects_unsupported_or_oversized_uploads(
    client, filename, content_type, content
):
    response = await client.post(
        "/api/v1/ocr/scan",
        files={"file": (filename, content, content_type)},
    )
    assert response.status_code in (413, 415)


@pytest.mark.asyncio
async def test_rejects_bad_magic(client):
    response = await client.post(
        "/api/v1/ocr/scan",
        files={"file": ("x.jpg", b"not jpeg", "image/jpeg")},
    )
    assert response.status_code == 415


@pytest.mark.asyncio
async def test_confirmation_requires_catalog_entry(client):
    response = await client.post("/api/v1/ocr/confirm", params={"drug_id": "none"})
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_confirm_returns_source_date_and_disclaimer(client):
    await client.post("/api/v1/drugs/seed")
    response = await client.post(
        "/api/v1/ocr/confirm", params={"drug_id": "paratsetamol"}
    )
    assert response.status_code == 200
    result = response.json()
    assert result["source_url"] and result["last_verified_at"]
    assert result["disclaimer"] == DISCLAIMER


@pytest.mark.asyncio
async def test_uploaded_image_is_processed_without_creating_file(client, monkeypatch):
    monkeypatch.setattr(routes, "read_text", lambda _: "")
    response = await client.post(
        "/api/v1/ocr/scan",
        files={
            "file": ("private.png", b"\x89PNG\r\n\x1a\nprivate-payload", "image/png")
        },
    )
    assert response.status_code == 200
    assert not (
        Path(__file__).resolve().parents[1] / "uploads" / "private.png"
    ).exists()


@pytest.mark.asyncio
async def test_scan_is_added_to_history(client, monkeypatch):
    monkeypatch.setattr(routes, "read_text", lambda _: "test OCR nomi")
    await client.post(
        "/api/v1/ocr/scan",
        files={"file": ("sample.png", b"\x89PNG\r\n\x1a\ntest", "image/png")},
    )
    rows = (await client.get("/api/v1/history")).json()
    assert rows and rows[0]["recognized_text"] == "test OCR nomi"


@pytest.mark.asyncio
async def test_history_endpoint(client):
    assert (await client.get("/api/v1/history")).status_code == 200


@pytest.mark.asyncio
async def test_history_is_private_to_the_browser_session(client, monkeypatch):
    monkeypatch.setattr(routes, "read_text", lambda _: "Maxfiy skan matni")
    await client.post(
        "/api/v1/ocr/scan",
        files={"file": ("sample.png", b"\x89PNG\r\n\x1a\ntest", "image/png")},
    )
    own_history = await client.get("/api/v1/history")
    assert own_history.json()[0]["recognized_text"] == "Maxfiy skan matni"

    other_history = await client.get(
        "/api/v1/history", headers={"X-Client-Id": str(uuid4())}
    )
    assert other_history.status_code == 200
    assert other_history.json() == []
