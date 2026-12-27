from typing import Any

from dify_plugin import ToolProvider
from dify_plugin.errors.tool import ToolProviderCredentialValidationError

from birchseek_api.client import BirchSeekError, Client


class BirchSeekProvider(ToolProvider):
    def _validate_credentials(self, credentials: dict[str, Any]) -> None:
        try:
            Client(credentials).get("/me")
        except BirchSeekError as error:
            raise ToolProviderCredentialValidationError(str(error)) from None
