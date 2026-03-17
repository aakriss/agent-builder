import json
import logging
import time
import uuid

import anthropic

from backend.config import settings
from backend.schemas.graph import GraphDefinition

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Claude tool definitions for graph operations
# ---------------------------------------------------------------------------

GRAPH_TOOLS = [
    {
        "name": "add_node",
        "description": "Add a new node to the graph. Returns the generated node ID which you MUST use in connect_nodes calls.",
        "input_schema": {
            "type": "object",
            "properties": {
                "type": {
                    "type": "string",
                    "enum": ["llm_query", "input", "output", "tool_function", "conditional", "loop", "human_input", "subgraph", "knowledge_retrieval", "note"],
                    "description": "The node type",
                },
                "label": {
                    "type": "string",
                    "description": "Human-readable label for the node (e.g., 'Research Agent', 'User Input')",
                },
                "config": {
                    "type": "object",
                    "description": "Node configuration. Fields depend on node type.",
                },
                "position_x": {
                    "type": "number",
                    "description": "X position on canvas",
                },
                "position_y": {
                    "type": "number",
                    "description": "Y position on canvas",
                },
            },
            "required": ["type", "label", "position_x", "position_y"],
        },
    },
    {
        "name": "delete_node",
        "description": "Delete a node from the graph by its ID. Also removes all connected edges.",
        "input_schema": {
            "type": "object",
            "properties": {
                "node_id": {"type": "string", "description": "The ID of the node to delete"},
            },
            "required": ["node_id"],
        },
    },
    {
        "name": "connect_nodes",
        "description": "Create an edge connecting two nodes.",
        "input_schema": {
            "type": "object",
            "properties": {
                "source_id": {"type": "string", "description": "Source node ID"},
                "target_id": {"type": "string", "description": "Target node ID"},
                "source_handle": {
                    "type": "string",
                    "description": "Source handle (default 'output'). For conditional nodes, use 'true' or 'false'.",
                    "default": "output",
                },
                "target_handle": {
                    "type": "string",
                    "description": "Target handle (default 'input')",
                    "default": "input",
                },
            },
            "required": ["source_id", "target_id"],
        },
    },
    {
        "name": "update_node_config",
        "description": "Update the configuration of an existing node. Only the provided fields are changed; others are preserved.",
        "input_schema": {
            "type": "object",
            "properties": {
                "node_id": {"type": "string", "description": "The node ID to update"},
                "config_updates": {
                    "type": "object",
                    "description": "Key-value pairs to merge into the node's config",
                },
            },
            "required": ["node_id", "config_updates"],
        },
    },
    {
        "name": "update_node_label",
        "description": "Rename a node.",
        "input_schema": {
            "type": "object",
            "properties": {
                "node_id": {"type": "string", "description": "The node ID to rename"},
                "label": {"type": "string", "description": "New label"},
            },
            "required": ["node_id", "label"],
        },
    },
    {
        "name": "remove_edge",
        "description": "Remove an edge between two nodes.",
        "input_schema": {
            "type": "object",
            "properties": {
                "source_id": {"type": "string", "description": "Source node ID"},
                "target_id": {"type": "string", "description": "Target node ID"},
            },
            "required": ["source_id", "target_id"],
        },
    },
]


# ---------------------------------------------------------------------------
# System prompt
# ---------------------------------------------------------------------------

def build_system_prompt(graph_state: GraphDefinition | None) -> str:
    parts = [
        """You are a graph builder agent for a visual agent builder application. You help users create and modify agent execution graphs by adding nodes, connecting them, and configuring their settings.

## WORKFLOW
1. When the user describes what they want, respond with a clear natural-language PLAN describing what nodes you will create, how they connect, and what each does. Do NOT call any tools yet.
2. When the user approves (says "yes", "approve", "go ahead", "do it", "looks good", etc.), THEN call the tools to execute your plan.
3. If the user provides feedback or asks for changes, revise your plan and present it again.

## AVAILABLE NODE TYPES

### input
Purpose: Entry point for execution. Reads a value from the execution's input_data.
Config: { variable_name: string (default "input"), description: string }
Handles: output (source only)

### output
Purpose: Final output collector. Gathers all upstream node outputs.
Config: {} (no config needed)
Handles: input (target only)

### llm_query
Purpose: Sends a prompt to Claude and returns the response.
Config: {
  model: string (default "claude-sonnet-4-20250514", options: "claude-opus-4-20250514", "claude-haiku-4-5-20251001"),
  system_prompt: string (the system message for the LLM),
  user_prompt_template: string (Jinja2 template, use {{ nodes.<node_id>.output }} to reference upstream outputs, or {{ input.<var> }} for execution input),
  temperature: number (0-1, default 1.0),
  max_tokens: integer (default 4096)
}
Handles: input (target), output (source)

### tool_function
Purpose: Runs Python code or a built-in tool (web_search, python_exec, http_request).
Config for custom code: { code: string (Python code, has `upstream_text` variable available), timeout_seconds: integer }
Config for built-in tool: { tool_name: "web_search"|"python_exec"|"http_request", tool_params: { query/code/url/method/... } }
Handles: input (target), output (source)

### conditional
Purpose: Routes execution flow based on a condition evaluated against upstream output.
Config: { condition_type: "contains"|"regex"|"python_expression"|"llm_judge", condition_value: string }
Handles: input (target), true (source), false (source)

### loop
Purpose: Iterates over items or repeats until a condition is met.
Config: { loop_type: "for_each"|"while"|"map", max_iterations: integer, items_expression: string, condition_expression: string }
Handles: input (target), output (source)

### human_input
Purpose: Pauses execution and asks the user for input via the UI.
Config: { prompt_message: string }
Handles: input (target), output (source)

### subgraph
Purpose: Executes another saved graph as a sub-agent.
Config: { subgraph_id: string, input_mapping: object }
Handles: input (target), output (source)

### knowledge_retrieval
Purpose: RAG vector search / knowledge base retrieval. Queries a vector database and returns relevant context chunks.
Config: { query_template: string (Jinja2 template for the search query), top_k: integer (default 5), collection_name: string, provider: string ("chromadb"|"pinecone"|"weaviate"|"qdrant") }
Handles: input (target), output (source)

### note
Purpose: Visual annotation on the canvas. Not executed — purely for documentation and labeling pipeline stages.
Config: { text: string }
Handles: none (not connected to other nodes)

## POSITIONING RULES
- For a new linear pipeline: start at x=250, y=80. Each subsequent node at y += 160.
- For branching (after conditional): true branch at x-150, false branch at x+150, both y += 160.
- For parallel paths: offset horizontally by 300px.
- When adding to an existing graph: place new nodes below the lowest existing node (max_y + 160), or find open space to the right.

## BEST PRACTICES
- Always start pipelines with an `input` node and end with an `output` node.
- Use descriptive labels (not "LLM Query" but "Research Agent" or "Content Summarizer").
- Write actual useful system_prompt and user_prompt_template content for llm_query nodes.
- For tool_function nodes with custom code, write real Python code.
- Use Jinja2 template syntax in user_prompt_template to reference upstream outputs: {{ nodes.<node_id>.output }}
- When connecting nodes, always use the node IDs returned by add_node calls.
""",
    ]

    # Inject current graph state
    if graph_state and graph_state.nodes:
        parts.append("\n## CURRENT GRAPH STATE\n")
        parts.append(f"Nodes ({len(graph_state.nodes)}):")
        for n in graph_state.nodes:
            config_summary = json.dumps(n.config, default=str)
            if len(config_summary) > 200:
                config_summary = config_summary[:200] + "..."
            parts.append(
                f'  - id: "{n.id}" | type: {n.type} | label: "{n.label}" '
                f"| pos: ({n.position_x:.0f}, {n.position_y:.0f}) | config: {config_summary}"
            )
        parts.append(f"\nEdges ({len(graph_state.edges)}):")
        for e in graph_state.edges:
            parts.append(
                f'  - "{e.source}" [{e.source_handle}] -> "{e.target}" [{e.target_handle}]'
            )
    else:
        parts.append("\n## CURRENT GRAPH STATE\nEmpty graph (no nodes or edges).\n")

    return "\n".join(parts)


# ---------------------------------------------------------------------------
# Main agent function
# ---------------------------------------------------------------------------

def _generate_node_id() -> str:
    return f"node-{uuid.uuid4().hex[:8]}-{int(time.time() * 1000)}"


def run_graph_builder(
    messages: list[dict],
    graph_state: GraphDefinition | None,
) -> dict:
    """Call Claude with graph builder tools. Returns plan text or operations."""

    client = anthropic.Anthropic(api_key=settings.anthropic_api_key)
    system_prompt = build_system_prompt(graph_state)

    # Convert messages to Anthropic format
    api_messages = []
    for msg in messages:
        api_messages.append({"role": msg["role"], "content": msg["content"]})

    # Cap at last 20 messages
    if len(api_messages) > 20:
        api_messages = api_messages[-20:]

    collected_operations = []
    plan_text = ""

    # Multi-turn tool-use loop
    current_messages = list(api_messages)
    max_rounds = 10  # safety limit

    for _ in range(max_rounds):
        response = client.messages.create(
            model="claude-sonnet-4-20250514",
            max_tokens=8192,
            system=system_prompt,
            messages=current_messages,
            tools=GRAPH_TOOLS,
            tool_choice={"type": "auto"},
        )

        # Process response content blocks
        assistant_content = response.content
        tool_results = []

        for block in assistant_content:
            if block.type == "text":
                plan_text += block.text
            elif block.type == "tool_use":
                params = dict(block.input)

                # For add_node, generate an ID and include it
                if block.name == "add_node":
                    node_id = _generate_node_id()
                    params["_generated_id"] = node_id
                    tool_result_content = json.dumps({"node_id": node_id, "status": "ok"})
                else:
                    tool_result_content = json.dumps({"status": "ok"})

                collected_operations.append({
                    "tool": block.name,
                    "params": params,
                })

                tool_results.append({
                    "type": "tool_result",
                    "tool_use_id": block.id,
                    "content": tool_result_content,
                })

        # If Claude is done (no more tool calls), break
        if response.stop_reason != "tool_use":
            break

        # Otherwise, feed back tool results for next round
        current_messages.append({"role": "assistant", "content": assistant_content})
        current_messages.append({"role": "user", "content": tool_results})

    # Determine response type
    if collected_operations:
        return {
            "type": "operations",
            "text": plan_text or None,
            "operations": collected_operations,
        }
    else:
        return {
            "type": "plan",
            "text": plan_text,
            "operations": None,
        }
