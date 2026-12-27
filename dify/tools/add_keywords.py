from collections.abc import Generator
from typing import Any

from dify_plugin import Tool
from dify_plugin.entities.tool import ToolInvokeMessage

from birchseek_api.client import BirchSeekError, Client, path_id


class AddKeywords(Tool):
    def _invoke(self, tool_parameters: dict[str, Any]) -> Generator[ToolInvokeMessage, None, None]:
        project_id = path_id(tool_parameters.get("project_id"), "Project ID")
        lines = str(tool_parameters.get("keywords") or "").replace(",", "\n").splitlines()
        phrases = list(dict.fromkeys(line.strip() for line in lines if line.strip()))
        if not 1 <= len(phrases) <= 500:
            raise BirchSeekError(f"Send 1 to 500 keywords. This call has {len(phrases)}.")
        answer = Client(self.runtime.credentials).post(f"/projects/{project_id}/keywords", {"phrases": phrases})
        yield self.create_json_message(answer)
