import json

from backend.nodes.base import BaseNode
from backend.engine.context import ExecutionContext


class LoopNode(BaseNode):
    node_type = "loop"
    display_name = "Loop"

    async def execute(self, config: dict, context: ExecutionContext) -> dict:
        loop_type = config.get("loop_type", "for_each")
        max_iterations = config.get("max_iterations", 10)
        upstream_text = config.get("upstream_text", "")
        loop_body_nodes = config.get("loop_body_nodes", [])
        loop_condition = config.get("condition_expression", "")

        if loop_type == "for_each":
            items = self._parse_items(upstream_text, config.get("items_expression", ""))
            items = items[:max_iterations]
            results = []
            for i, item in enumerate(items):
                # Store current item in context for body nodes to access
                context.set_output(f"__loop_item", {"output": item, "index": i})
                results.append(item)
            return {
                "output": json.dumps(results),
                "items": results,
                "iterations": len(results),
                "loop_type": "for_each",
            }

        elif loop_type == "map":
            items = self._parse_items(upstream_text, config.get("items_expression", ""))
            items = items[:max_iterations]
            results = []
            for i, item in enumerate(items):
                context.set_output(f"__loop_item", {"output": item, "index": i})
                results.append(item)
            return {
                "output": json.dumps(results),
                "items": results,
                "iterations": len(results),
                "loop_type": "map",
            }

        elif loop_type == "while":
            iterations = 0
            last_value = upstream_text
            while iterations < max_iterations:
                iterations += 1
                context.set_output("__loop_item", {"output": last_value, "iteration": iterations})

                # Evaluate condition
                if loop_condition:
                    try:
                        cond_result = eval(loop_condition, {"__builtins__": {}}, {
                            "value": last_value,
                            "iteration": iterations,
                            "max_iterations": max_iterations,
                        })
                        if not cond_result:
                            break
                    except Exception:
                        break
                else:
                    break

            return {
                "output": str(last_value),
                "condition_expression": loop_condition,
                "max_iterations": max_iterations,
                "iterations": iterations,
                "loop_type": "while",
            }

        else:
            return {"output": upstream_text, "error": f"Unknown loop_type: {loop_type}"}

    def _parse_items(self, text: str, expression: str) -> list[str]:
        """Parse upstream text into a list of items."""
        # Try JSON array first
        try:
            parsed = json.loads(text)
            if isinstance(parsed, list):
                return [str(item) for item in parsed]
        except (json.JSONDecodeError, TypeError):
            pass

        # Fall back to splitting by newlines
        return [line.strip() for line in text.strip().split("\n") if line.strip()]
