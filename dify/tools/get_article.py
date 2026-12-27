from collections.abc import Generator
from typing import Any

from dify_plugin import Tool
from dify_plugin.entities.tool import ToolInvokeMessage

from birchseek_api.client import Client, path_id


class GetArticle(Tool):
    def _invoke(self, tool_parameters: dict[str, Any]) -> Generator[ToolInvokeMessage, None, None]:
        article_id = path_id(tool_parameters.get("article_id"), "Article ID")
        include_body = tool_parameters.get("include_body", True)
        query = {"include_body": "true" if include_body else "false"}
        answer = Client(self.runtime.credentials).get(f"/articles/{article_id}", query)
        article = answer.get("article") or {}
        yield self.create_variable_message("title", article.get("title") or "")
        yield self.create_variable_message("url", article.get("published_url") or "")
        yield self.create_variable_message("markdown", (answer.get("body") or {}).get("markdown") or "")
        yield self.create_json_message(answer)
