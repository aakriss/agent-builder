import copy

from jinja2 import Environment, BaseLoader, ChainableUndefined

from backend.engine.context import ExecutionContext


class TemplateResolver:
    """Resolves Jinja2 template variables in node configs before execution.

    Available variables:
        nodes.<node_id>.output  — output from a previously executed node
        input.<var_name>        — value from the execution's input_data
    """

    def __init__(self, context: ExecutionContext):
        self.context = context
        self.env = Environment(loader=BaseLoader(), undefined=ChainableUndefined)

    def resolve(self, config: dict) -> dict:
        """Walk all string values in config dict, render Jinja2 templates."""
        template_vars = self._build_vars()
        return self._walk(copy.deepcopy(config), template_vars)

    def _build_vars(self) -> dict:
        # Build nodes.* namespace — each node gets an object with .output
        nodes_ns = {}
        for node_id, output in self.context.node_outputs.items():
            if isinstance(output, dict):
                content = output.get("output", output.get("content", str(output)))
            else:
                content = output
            nodes_ns[node_id] = {"output": content}

        return {
            "nodes": nodes_ns,
            "input": self.context.input_data,
        }

    def _walk(self, obj, template_vars):
        if isinstance(obj, str):
            return self._render(obj, template_vars)
        if isinstance(obj, dict):
            return {k: self._walk(v, template_vars) for k, v in obj.items()}
        if isinstance(obj, list):
            return [self._walk(item, template_vars) for item in obj]
        return obj

    def _render(self, text: str, template_vars: dict) -> str:
        if "{{" not in text:
            return text
        template = self.env.from_string(text)
        return template.render(**template_vars)


