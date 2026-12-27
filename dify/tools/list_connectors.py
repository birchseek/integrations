from collections.abc import Generator
from typing import Any

from dify_plugin import Tool
from dify_plugin.entities.tool import ToolInvokeMessage

from birchseek_api.client import Client, path_id


class ListConnectors(Tool):
    def _invoke(self, tool_parameters: dict[str, Any]) -> Generator[ToolInvokeMessage, None, None]:
        project_id = path_id(tool_parameters.get("project_id"), "Project ID")
        yield self.create_json_message(Client(self.runtime.credentials).get(f"/projects/{project_id}/connectors"))
