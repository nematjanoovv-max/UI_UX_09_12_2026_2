import httpx


async def search_label(term: str) -> dict | None:
    """OpenFDA fallback; external content is informational and is not stored as verified advice."""
    url = "https://api.fda.gov/drug/label.json"
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            response = await client.get(
                url, params={"search": f'openfda.brand_name:"{term}"', "limit": 1}
            )
            response.raise_for_status()
            results = response.json().get("results", [])
            return results[0] if results else None
    except (httpx.HTTPError, ValueError):
        return None
