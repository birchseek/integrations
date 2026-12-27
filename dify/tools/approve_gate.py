from collections.abc import Generator
from typing import Any

from dify_plugin import Tool
from dify_plugin.entities.tool import ToolInvokeMessage

from birchseek_api.client import BirchSeekError, Client, filled, path_id
from birchseek_api.run_state import run_messages

# What each gate takes, and what it cannot do without.
PAYLOADS: dict[str, tuple[str, ...]] = {
    "topic_approval": ("opportunity_id",),
    "brief_approval": (),
    "draft_review": (),
    "publish_approval": ("connector_id", "publish_date"),
}
REQUIRED = {"topic_approval": "opportunity_id", "publish_approval": "connector_id"}


class ApproveGate(Tool):
    def _invoke(self, tool_parameters: dict[str, Any]) -> Generator[ToolInvokeMessage, None, None]:
        run_id = path_id(tool_parameters.get("run_id"), "Run ID")
        gate = tool_parameters.get("gate")
        if gate not in PAYLOADS:
            raise BirchSeekError(f"The gate must be one of {', '.join(PAYLOADS)}.")
        payload = filled({key: tool_parameters.get(key) for key in PAYLOADS[gate]})
        if gate in REQUIRED and REQUIRED[gate] not in payload:
            raise BirchSeekError(f"The gate {gate} needs {REQUIRED[gate]}.")
        body = {"payload": payload, **filled({"note": tool_parameters.get("note")})}
        answer = Client(self.runtime.credentials).post(f"/runs/{run_id}/gates/{gate}/approve", body)
        yield from run_messages(self, answer)
