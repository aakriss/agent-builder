import subprocess
import sys
import json
import textwrap

from backend.nodes.base import BaseNode
from backend.engine.context import ExecutionContext


class ToolFunctionNode(BaseNode):
    node_type = "tool_function"
    display_name = "Tool / Function"

    async def execute(self, config: dict, context: ExecutionContext) -> dict:
        tool_name = config.get("tool_name", "")
        tool_params = config.get("tool_params", {})
        code = config.get("code", "")
        timeout = config.get("timeout_seconds", 30)

        # If a named tool is selected, dispatch to it
        if tool_name:
            return await self._run_tool(tool_name, tool_params, config)

        # Otherwise fall back to custom code execution
        if not code.strip():
            return {"output": "", "error": "No code or tool_name provided"}

        upstream_text = config.get("upstream_text", "")
        wrapper = textwrap.dedent(f"""\
            import json, sys
            upstream_text = {json.dumps(upstream_text)}
            # --- user code ---
            {textwrap.indent(code, '            ').strip()}
        """)

        try:
            result = subprocess.run(
                [sys.executable, "-c", wrapper],
                capture_output=True,
                text=True,
                timeout=timeout,
            )
            stdout = result.stdout.strip()
            stderr = result.stderr.strip()

            if result.returncode != 0:
                return {"output": stdout, "error": stderr or f"Exit code {result.returncode}"}

            return {"output": stdout}

        except subprocess.TimeoutExpired:
            return {"output": "", "error": f"Code execution timed out after {timeout}s"}
        except Exception as e:
            return {"output": "", "error": str(e)}

    async def _run_tool(self, tool_name: str, tool_params: dict, config: dict) -> dict:
        from backend.services.tools import TOOLS

        tool_fn = TOOLS.get(tool_name)
        if not tool_fn:
            return {"output": "", "error": f"Unknown tool: {tool_name}", "tool": tool_name}

        try:
            result = await tool_fn(**tool_params)
            return {"output": result, "tool": tool_name}
        except Exception as e:
            return {"output": "", "error": str(e), "tool": tool_name}
