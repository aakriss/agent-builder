from backend.nodes.base import BaseNode
from backend.engine.context import ExecutionContext
from backend.services.claude_client import call_claude


class LLMQueryNode(BaseNode):
    node_type = "llm_query"
    display_name = "LLM Query"

    async def execute(self, config: dict, context: ExecutionContext) -> dict:
        return await call_claude(
            prompt=config.get("user_prompt_template", ""),
            system_prompt=config.get("system_prompt", ""),
            model=config.get("model", "claude-sonnet-4-20250514"),
            max_tokens=config.get("max_tokens", 4096),
            temperature=config.get("temperature", 1.0),
        )
