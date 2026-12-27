"""The output of each tool that answers with a run."""

from collections.abc import Generator
from typing import Any

from dify_plugin import Tool
from dify_plugin.entities.tool import ToolInvokeMessage


def run_messages(tool: Tool, answer: dict[str, Any]) -> Generator[ToolInvokeMessage, None, None]:
    run = answer.get("run") or {}
    action = answer.get("next_action") or {}
    variables = {
        "run_id": run.get("id"),
        "status": run.get("status"),
        "next_action": action.get("kind"),
        "gate": action.get("gate"),
        "reason": action.get("reason"),
        "article_id": action.get("article_id") or run.get("article_id"),
    }
    for name, value in variables.items():
        yield tool.create_variable_message(name, value or "")
    yield tool.create_json_message(answer)
