from collections.abc import Generator
from typing import Any

from dify_plugin import Tool
from dify_plugin.entities.tool import ToolInvokeMessage

from birchseek_api.client import BirchSeekError, Client, filled, path_id
from birchseek_api.run_state import run_messages

GATES = ("topic_approval", "brief_approval", "draft_review", "publish_approval")


class RejectGate(Tool):
    def _invoke(self, tool_parameters: dict[str, Any]) -> Generator[ToolInvokeMessage, None, None]:
        run_id = path_id(tool_parameters.get("run_id"), "Run ID")
        gate = tool_parameters.get("gate")
        if gate not in GATES:
            raise BirchSeekError(f"The gate must be one of {', '.join(GATES)}.")
        answer = Client(self.runtime.credentials).post(
            f"/runs/{run_id}/gates/{gate}/reject", filled({"note": tool_parameters.get("note")})
        )
        yield from run_messages(self, answer)
