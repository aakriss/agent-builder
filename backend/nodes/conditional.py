import re

from backend.nodes.base import BaseNode
from backend.engine.context import ExecutionContext
from backend.services.claude_client import call_claude


class ConditionalNode(BaseNode):
    node_type = "conditional"
    display_name = "Conditional"

    async def execute(self, config: dict, context: ExecutionContext) -> dict:
        condition_type = config.get("condition_type", "contains")
        condition_value = config.get("condition_value", "")
        upstream_text = config.get("upstream_text", "")

        if condition_type == "contains":
            result = condition_value in upstream_text

        elif condition_type == "regex":
            try:
                result = bool(re.search(condition_value, upstream_text))
            except re.error as e:
                return {"output": upstream_text, "branch": "false", "error": f"Invalid regex: {e}"}

        elif condition_type == "python_expression":
            try:
                result = bool(eval(condition_value, {"__builtins__": {}}, {"text": upstream_text}))
            except Exception as e:
                return {"output": upstream_text, "branch": "false", "error": f"Expression error: {e}"}

        elif condition_type == "llm_judge":
            prompt = (
                f"Evaluate the following condition about the text below. "
                f"Respond with exactly 'true' or 'false'.\n\n"
                f"Condition: {condition_value}\n\n"
                f"Text: {upstream_text}"
            )
            llm_result = await call_claude(prompt=prompt, max_tokens=16)
            result = llm_result.get("content", "").strip().lower() == "true"

        else:
            return {"output": upstream_text, "branch": "false", "error": f"Unknown condition_type: {condition_type}"}

        return {"output": upstream_text, "branch": "true" if result else "false"}
