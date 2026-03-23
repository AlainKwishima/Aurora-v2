from __future__ import annotations

import hashlib
import json
import os
import time
import urllib.request
from dataclasses import dataclass
from typing import Dict, Optional


@dataclass(frozen=True)
class CachedResponse:
    url: str
    status: int
    headers: Dict[str, str]
    body: bytes
    fetched_at_epoch_s: float


class DiskHttpCache:
    def __init__(self, cache_dir: str = "data_cache/http"):
        self.cache_dir = cache_dir
        os.makedirs(self.cache_dir, exist_ok=True)

    def _key(self, url: str) -> str:
        return hashlib.sha256(url.encode("utf-8")).hexdigest()

    def _meta_path(self, key: str) -> str:
        return os.path.join(self.cache_dir, f"{key}.json")

    def _body_path(self, key: str) -> str:
        return os.path.join(self.cache_dir, f"{key}.bin")

    def get(self, url: str, *, ttl_s: int) -> Optional[CachedResponse]:
        key = self._key(url)
        meta_path = self._meta_path(key)
        body_path = self._body_path(key)
        if not (os.path.exists(meta_path) and os.path.exists(body_path)):
            return None

        try:
            with open(meta_path, "r", encoding="utf-8") as meta_file:
                meta = json.load(meta_file)
            fetched_at = float(meta["fetched_at_epoch_s"])
            if ttl_s >= 0 and (time.time() - fetched_at) > ttl_s:
                return None
            with open(body_path, "rb") as body_file:
                body = body_file.read()
            return CachedResponse(
                url=url,
                status=int(meta.get("status", 200)),
                headers=dict(meta.get("headers", {})),
                body=body,
                fetched_at_epoch_s=fetched_at,
            )
        except Exception:
            return None

    def set(self, resp: CachedResponse) -> None:
        key = self._key(resp.url)
        meta_path = self._meta_path(key)
        body_path = self._body_path(key)

        tmp_meta = meta_path + ".partial"
        tmp_body = body_path + ".partial"

        with open(tmp_body, "wb") as body_file:
            body_file.write(resp.body)

        with open(tmp_meta, "w", encoding="utf-8") as meta_file:
            json.dump(
                {
                    "url": resp.url,
                    "status": resp.status,
                    "headers": resp.headers,
                    "fetched_at_epoch_s": resp.fetched_at_epoch_s,
                },
                meta_file,
                ensure_ascii=False,
            )

        os.replace(tmp_body, body_path)
        os.replace(tmp_meta, meta_path)


def fetch_url_cached(
    url: str,
    *,
    cache: Optional[DiskHttpCache] = None,
    ttl_s: int = 600,
    timeout_s: int = 30,
    headers: Optional[Dict[str, str]] = None,
) -> CachedResponse:
    if cache is not None:
        cached = cache.get(url, ttl_s=ttl_s)
        if cached is not None:
            return cached

    req_headers = {"User-Agent": "WeatherAI/1.0"}
    if headers:
        req_headers.update(headers)

    req = urllib.request.Request(url, headers=req_headers)
    with urllib.request.urlopen(req, timeout=timeout_s) as response:
        body = response.read()
        resp = CachedResponse(
            url=url,
            status=getattr(response, "status", 200),
            headers={k: v for k, v in response.headers.items()},
            body=body,
            fetched_at_epoch_s=time.time(),
        )

    if cache is not None:
        cache.set(resp)
    return resp

