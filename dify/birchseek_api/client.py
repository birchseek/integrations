"""The BirchSeek REST API: https://birchseek.com/docs/api/."""

from typing import Any
from uuid import UUID

import requests

API_URL = "https://api.birchseek.com/v1/api"
TIMEOUT_SECONDS = 60


class BirchSeekError(Exception):
    """A text for the person who runs the tool. It never has the token."""


class Client:
    def __init__(self, credentials: dict[str, Any]):
        token = str(credentials.get("api_token") or "").strip()
        if not token:
            raise BirchSeekError("Enter an API token from Settings, Account, API tokens in BirchSeek.")
        self._headers = {"Authorization": f"Bearer {token}", "Accept": "application/json"}

    def get(self, path: str, query: dict[str, Any] | None = None) -> dict[str, Any]:
        return self._send("GET", path, params=query)

    def post(self, path: str, body: dict[str, Any], headers: dict[str, str] | None = None) -> dict[str, Any]:
        return self._send("POST", path, json=body, headers=headers)

    def _send(self, method: str, path: str, headers: dict[str, str] | None = None, **request: Any) -> dict[str, Any]:
        try:
            response = requests.request(
                method,
                API_URL + path,
                headers={**self._headers, **(headers or {})},
                timeout=TIMEOUT_SECONDS,
                allow_redirects=False,
                **request,
            )
        except requests.RequestException as error:
            raise BirchSeekError(f"BirchSeek did not answer ({type(error).__name__}). Try again later.") from None
        try:
            answer = response.json()
        except ValueError:
            answer = None
        if response.ok and isinstance(answer, dict):
            return answer
        raise BirchSeekError(_error_text(response, answer))


def _error_text(response: requests.Response, answer: Any) -> str:
    if not isinstance(answer, dict) or not answer.get("message"):
        return f"BirchSeek answered with the status {response.status_code}. Try again later."
    text = f"{answer['message']} ({answer.get('error', response.status_code)})"
    wait = response.headers.get("Retry-After")
    return f"{text}. Try again in {wait} seconds." if wait else text


def path_id(value: Any, name: str) -> str:
    """An ID goes into the address, so it must be a UUID and nothing else."""
    try:
        return str(UUID(str(value).strip()))
    except ValueError:
        raise BirchSeekError(f"{name} must be an ID from BirchSeek, such as 0199f0c8-1111-7000-8000-000000000009.") from None


def filled(values: dict[str, Any]) -> dict[str, Any]:
    """Leaves out the parameters that a person or a model left empty."""
    cleaned = {key: value.strip() if isinstance(value, str) else value for key, value in values.items()}
    return {key: value for key, value in cleaned.items() if value not in (None, "")}
