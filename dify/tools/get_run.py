from collections.abc import Generator
from typing import Any

from dify_plugin import Tool
from dify_plugin.entities.tool import ToolInvokeMessage

from birchseek_api.client import Client, path_id
from birchseek_api.run_state import run_messages


class GetRun(Tool):
    def _invoke(self, tool_parameters: dict[str, Any]) -> Generator[ToolInvokeMessage, None, None]:
        run_id = path_id(tool_parameters.get("run_id"), "Run ID")
        yield from run_messages(self, Client(self.runtime.credentials).get(f"/runs/{run_id}"))
