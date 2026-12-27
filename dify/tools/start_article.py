from collections.abc import Generator
from typing import Any

from dify_plugin import Tool
from dify_plugin.entities.tool import ToolInvokeMessage

from birchseek_api.client import BirchSeekError, Client, filled, path_id
from birchseek_api.run_state import run_messages


class StartArticle(Tool):
    def _invoke(self, tool_parameters: dict[str, Any]) -> Generator[ToolInvokeMessage, None, None]:
        project_id = path_id(tool_parameters.get("project_id"), "Project ID")
        body = filled({key: tool_parameters.get(key) for key in ("topic", "opportunity_id", "instructions")})
        # Without both, BirchSeek does keyword research first, which costs more credits.
        if ("topic" in body) == ("opportunity_id" in body):
            raise BirchSeekError("Send a topic or a keyword ID, and not both.")
        key = str(tool_parameters.get("idempotency_key") or "").strip()
        answer = Client(self.runtime.credentials).post(
            f"/projects/{project_id}/runs", body, {"Idempotency-Key": key} if key else None
        )
        yield from run_messages(self, answer)
