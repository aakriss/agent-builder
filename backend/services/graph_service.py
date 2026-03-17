def validate_graph(definition: dict) -> list[str]:
    """Validate a graph definition. Returns list of errors (empty = valid)."""
    errors = []
    nodes = definition.get("nodes", [])
    edges = definition.get("edges", [])
    node_ids = {n["id"] for n in nodes}

    for edge in edges:
        if edge["source"] not in node_ids:
            errors.append(f"Edge references unknown source node: {edge['source']}")
        if edge["target"] not in node_ids:
            errors.append(f"Edge references unknown target node: {edge['target']}")

    return errors
