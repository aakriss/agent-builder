"""Seed script: creates an accurate SPARK architecture graph.

Run with the server running:
  python -m backend.seeds.spark_graph

Or import and call create_spark_graph() programmatically.
"""

import httpx

BASE = "http://localhost:8000/api"


def create_spark_graph():
    """Build the full SPARK pipeline as a graph in the agent builder."""

    # -----------------------------------------------------------------------
    # Node positions — left-to-right flow with branches
    # Main pipeline column at y=300, with RAG nodes offset above/below
    # -----------------------------------------------------------------------

    nodes = [
        # === USER INPUTS ===
        {
            "id": "rfp-input",
            "type": "input",
            "label": "RFP Query",
            "position_x": 0,
            "position_y": 250,
            "config": {"variable_name": "rfp_query", "description": "Core RFP query driving retrieval and analysis"},
        },
        {
            "id": "title-input",
            "type": "input",
            "label": "Proposal Title",
            "position_x": 0,
            "position_y": 370,
            "config": {"variable_name": "title", "description": "Title for the generated proposal document"},
        },
        {
            "id": "author-input",
            "type": "input",
            "label": "Author",
            "position_x": 0,
            "position_y": 490,
            "config": {"variable_name": "author", "description": "Author name for the proposal (optional)"},
        },
        {
            "id": "config-input",
            "type": "input",
            "label": "Config",
            "position_x": 0,
            "position_y": 610,
            "config": {"variable_name": "config", "description": "Pipeline config: backend (anthropic|openai|ollama), min_section_score (1-10), max_attempts"},
        },

        # === STAGE 1: INGESTION & RAG ===
        {
            "id": "note-stage1",
            "type": "note",
            "label": "Stage 1: Ingest & Analyze",
            "position_x": 200,
            "position_y": 100,
            "config": {"text": "Parse RFP, ingest documents into ChromaDB, embed with sentence-transformers (all-MiniLM-L6-v2)"},
        },
        {
            "id": "doc-ingest",
            "type": "knowledge_retrieval",
            "label": "Ingest CSMC Docs",
            "position_x": 250,
            "position_y": 200,
            "config": {"query_template": "{{ input.rfp_query }}", "top_k": 10, "collection_name": "csmc_knowledge", "provider": "chromadb"},
        },
        {
            "id": "rfp-rag",
            "type": "knowledge_retrieval",
            "label": "Retrieve RFP Context",
            "position_x": 250,
            "position_y": 450,
            "config": {"query_template": "{{ input.rfp_query }}", "top_k": 10, "collection_name": "rfp_chunks", "provider": "chromadb"},
        },

        # === STAGE 2: RFP ANALYSIS (Opus) ===
        {
            "id": "analyze-rfp",
            "type": "llm_query",
            "label": "Analyze RFP",
            "position_x": 550,
            "position_y": 300,
            "config": {
                "model": "claude-opus-4-20250514",
                "system_prompt": "You are an expert RFP analyst. Extract requirements, mandatory items, evaluation criteria, and create a CoachingGuide for downstream proposal generation.",
                "user_prompt_template": "Analyze this RFP and produce a structured CoachingGuide:\n\nRFP Query: {{ nodes.rfp-input.output }}\n\nRetrieved RFP Context:\n{{ nodes.rfp-rag.output }}\n\nDocument Knowledge:\n{{ nodes.doc-ingest.output }}",
                "temperature": 0.3,
                "max_tokens": 8192,
            },
        },

        # === STAGE 3: DYNAMIC SECTION PLANNING (Opus) ===
        {
            "id": "note-stage2",
            "type": "note",
            "label": "Stage 2: Plan",
            "position_x": 800,
            "position_y": 100,
            "config": {"text": "Dynamically determine which sections the proposal needs based on RFP analysis. Not a static template."},
        },
        {
            "id": "plan-sections",
            "type": "llm_query",
            "label": "Plan Sections",
            "position_x": 850,
            "position_y": 300,
            "config": {
                "model": "claude-opus-4-20250514",
                "system_prompt": "You are a proposal architect. Based on the RFP analysis and CoachingGuide, determine the optimal section structure for this proposal. Output a structured SectionPlan with section keys, titles, descriptions, and executive summary guidance.",
                "user_prompt_template": "Create a dynamic section plan for this proposal.\n\nCoachingGuide:\n{{ nodes.analyze-rfp.output }}\n\nRFP Query: {{ nodes.rfp-input.output }}",
                "temperature": 0.4,
                "max_tokens": 4096,
            },
        },

        # === CHECKPOINT 1: Human Plan Review ===
        {
            "id": "checkpoint-plan",
            "type": "human_input",
            "label": "Checkpoint 1: Plan Review",
            "position_x": 1150,
            "position_y": 300,
            "config": {"prompt_message": "Review the proposed section plan. You can approve, modify section titles/descriptions, add or remove sections, then submit your approved plan."},
        },

        # === STAGE 4: GENERATE ALL SUMMARIES (Haiku, loop over sections) ===
        {
            "id": "note-stage3",
            "type": "note",
            "label": "Stage 3: Summaries",
            "position_x": 1400,
            "position_y": 100,
            "config": {"text": "Generate 1-paragraph summaries for ALL sections sequentially. Each gets RAG context from CSMC knowledge base. Uses Haiku for cost efficiency."},
        },
        {
            "id": "summary-rag",
            "type": "knowledge_retrieval",
            "label": "Retrieve Section Context",
            "position_x": 1400,
            "position_y": 200,
            "config": {"query_template": "{{ nodes.checkpoint-plan.output }}", "top_k": 5, "collection_name": "csmc_knowledge", "provider": "chromadb"},
        },
        {
            "id": "summary-loop",
            "type": "loop",
            "label": "For Each Section",
            "position_x": 1450,
            "position_y": 300,
            "config": {"loop_type": "for_each", "max_iterations": 20, "items_expression": "sections from approved plan"},
        },
        {
            "id": "generate-summary",
            "type": "llm_query",
            "label": "Generate Summary",
            "position_x": 1450,
            "position_y": 430,
            "config": {
                "model": "claude-haiku-4-5-20251001",
                "system_prompt": "You are a proposal writer. Generate a concise 1-paragraph summary for the given section. Use the coaching guide and retrieved context to ensure accuracy.",
                "user_prompt_template": "Write a summary for section: {{ current_section.title }}\n\nDescription: {{ current_section.description }}\nCoaching: {{ nodes.analyze-rfp.output }}\nContext: {{ nodes.summary-rag.output }}",
                "temperature": 0.5,
                "max_tokens": 2048,
            },
        },

        # === CHECKPOINT 2: Human Summary Review ===
        {
            "id": "checkpoint-summaries",
            "type": "human_input",
            "label": "Checkpoint 2: Summary Review",
            "position_x": 1750,
            "position_y": 300,
            "config": {"prompt_message": "Review the generated summaries for all sections. Edit any summaries that need refinement, then approve to proceed to gap analysis."},
        },

        # === STAGE 5: GAP ANALYSIS (Opus) ===
        {
            "id": "note-stage4",
            "type": "note",
            "label": "Stage 4: Gap Analysis",
            "position_x": 2050,
            "position_y": 100,
            "config": {"text": "Analyze ALL summaries together to identify gaps, missing information, and areas needing human input. Uses Opus for complex reasoning."},
        },
        {
            "id": "gap-analysis",
            "type": "llm_query",
            "label": "Gap Analysis",
            "position_x": 2100,
            "position_y": 300,
            "config": {
                "model": "claude-opus-4-20250514",
                "system_prompt": "You are a proposal quality analyst. Review all section summaries and the RFP requirements to identify gaps — missing information, unclear areas, inconsistencies, or topics that need human clarification.",
                "user_prompt_template": "Analyze gaps across all sections:\n\nApproved Summaries:\n{{ nodes.checkpoint-summaries.output }}\n\nCoachingGuide:\n{{ nodes.analyze-rfp.output }}\n\nRFP: {{ nodes.rfp-input.output }}",
                "temperature": 0.3,
                "max_tokens": 4096,
            },
        },

        # === CHECKPOINT 3: Human Gap Review ===
        {
            "id": "checkpoint-gaps",
            "type": "human_input",
            "label": "Checkpoint 3: Gap Review",
            "position_x": 2400,
            "position_y": 300,
            "config": {"prompt_message": "Review identified gaps. Provide answers for each gap — you can give general context (applies to all sections) or section-specific answers. This information will be injected into section expansion."},
        },

        # === STAGE 6: EXPAND SECTIONS (Haiku + QC retry loop) ===
        {
            "id": "note-stage5",
            "type": "note",
            "label": "Stage 5: Expand with QC",
            "position_x": 2700,
            "position_y": 50,
            "config": {"text": "Expand each section into full prose. Each gets: cross-section context, gap answers, style reference from RAG. Per-section QC scoring with retry if below threshold."},
        },
        {
            "id": "style-rag",
            "type": "knowledge_retrieval",
            "label": "Retrieve Style Reference",
            "position_x": 2700,
            "position_y": 160,
            "config": {"query_template": "company writing style guidelines", "top_k": 3, "collection_name": "csmc_knowledge", "provider": "chromadb"},
        },
        {
            "id": "expand-loop",
            "type": "loop",
            "label": "For Each Section",
            "position_x": 2750,
            "position_y": 300,
            "config": {"loop_type": "for_each", "max_iterations": 20, "items_expression": "sections from approved plan"},
        },
        {
            "id": "cross-context-rag",
            "type": "knowledge_retrieval",
            "label": "Cross-Section Context",
            "position_x": 2700,
            "position_y": 440,
            "config": {"query_template": "all other section summaries for cross-reference", "top_k": 10, "collection_name": "section_summaries", "provider": "chromadb"},
        },
        {
            "id": "expand-section",
            "type": "llm_query",
            "label": "Expand Section",
            "position_x": 3050,
            "position_y": 300,
            "config": {
                "model": "claude-haiku-4-5-20251001",
                "system_prompt": "You are a proposal writer. Expand the approved summary into full prose with headings, paragraphs, and tables as needed. Use the coaching guide, gap answers, cross-section context, and style reference to produce high-quality content.",
                "user_prompt_template": "Expand this section into full prose:\n\nSummary: {{ current_section.summary }}\nGap Answers: {{ nodes.checkpoint-gaps.output }}\nStyle Reference: {{ nodes.style-rag.output }}\nCross-context: {{ nodes.cross-context-rag.output }}\nCoaching: {{ nodes.analyze-rfp.output }}",
                "temperature": 0.5,
                "max_tokens": 8192,
            },
        },

        # QC Review per section
        {
            "id": "qc-section",
            "type": "llm_query",
            "label": "QC Review Section",
            "position_x": 3350,
            "position_y": 300,
            "config": {
                "model": "claude-haiku-4-5-20251001",
                "system_prompt": "You are a quality control reviewer. Score this section 1-10 against the CoachingGuide requirements. List specific issues. Return a QCReport with score, issues list, and pass/fail status.",
                "user_prompt_template": "Review this section for quality:\n\nSection Content:\n{{ nodes.expand-section.output }}\n\nCoachingGuide:\n{{ nodes.analyze-rfp.output }}",
                "temperature": 0.2,
                "max_tokens": 2048,
            },
        },

        # Conditional: score >= threshold?
        {
            "id": "qc-check",
            "type": "conditional",
            "label": "Score >= Threshold?",
            "position_x": 3650,
            "position_y": 300,
            "config": {"condition_type": "python_expression", "condition_value": "score >= 7"},
        },

        # Retry path: regenerate with feedback
        {
            "id": "note-retry",
            "type": "note",
            "label": "QC Retry Loop",
            "position_x": 3650,
            "position_y": 520,
            "config": {"text": "If QC score < threshold and attempts < max, regenerate section with QC feedback. Re-score until passing."},
        },
        {
            "id": "regenerate-feedback",
            "type": "llm_query",
            "label": "Regenerate with Feedback",
            "position_x": 3650,
            "position_y": 440,
            "config": {
                "model": "claude-haiku-4-5-20251001",
                "system_prompt": "You are a proposal writer revising a section based on QC feedback. Address each issue identified by the reviewer while maintaining the section's core content and style.",
                "user_prompt_template": "Revise this section based on QC feedback:\n\nOriginal Content:\n{{ nodes.expand-section.output }}\n\nQC Issues:\n{{ nodes.qc-section.output }}\n\nCoaching: {{ nodes.analyze-rfp.output }}",
                "temperature": 0.5,
                "max_tokens": 8192,
            },
        },

        # === STAGE 7: EXECUTIVE SUMMARY (Opus — generated LAST) ===
        {
            "id": "note-stage6",
            "type": "note",
            "label": "Stage 6: Executive Summary",
            "position_x": 3950,
            "position_y": 100,
            "config": {"text": "Generated LAST with full context of all expanded sections. Uses Opus for quality. Gets its own QC review."},
        },
        {
            "id": "exec-summary",
            "type": "llm_query",
            "label": "Executive Summary",
            "position_x": 4000,
            "position_y": 300,
            "config": {
                "model": "claude-opus-4-20250514",
                "system_prompt": "You are an expert proposal writer creating the Executive Summary. This is generated LAST so you have access to all expanded sections. Create a compelling executive summary that synthesizes key themes, differentiators, and value propositions from the full proposal.",
                "user_prompt_template": "Create the Executive Summary:\n\nAll Expanded Sections:\n{{ nodes.qc-check.output }}\n\nExec Summary Guidance:\n{{ nodes.plan-sections.output }}\n\nStyle Reference: {{ nodes.style-rag.output }}\nCoaching: {{ nodes.analyze-rfp.output }}",
                "temperature": 0.4,
                "max_tokens": 4096,
            },
        },

        # QC for exec summary
        {
            "id": "qc-exec",
            "type": "llm_query",
            "label": "QC Exec Summary",
            "position_x": 4300,
            "position_y": 300,
            "config": {
                "model": "claude-haiku-4-5-20251001",
                "system_prompt": "Review the Executive Summary for quality, completeness, and alignment with the full proposal content.",
                "user_prompt_template": "Review this Executive Summary:\n\n{{ nodes.exec-summary.output }}\n\nCoachingGuide:\n{{ nodes.analyze-rfp.output }}",
                "temperature": 0.2,
                "max_tokens": 2048,
            },
        },

        # === STAGE 8: ASSEMBLY & FINAL QC ===
        {
            "id": "note-stage7",
            "type": "note",
            "label": "Stage 7: Assembly & Final QC",
            "position_x": 4550,
            "position_y": 100,
            "config": {"text": "Assemble all sections into final Document (HeadingBlocks, ParagraphBlocks, TableBlocks). Full-proposal QC review for coherence and completeness."},
        },
        {
            "id": "assemble-doc",
            "type": "tool_function",
            "label": "Assemble Document",
            "position_x": 4600,
            "position_y": 300,
            "config": {
                "code": "# Assemble all sections into final Document structure\n# Combines: Executive Summary + all expanded sections\n# Produces: Document with HeadingBlocks, ParagraphBlocks, TableBlocks\nimport json\nsections = json.loads(upstream_text)\nresult = {'title': sections.get('title', 'Proposal'), 'blocks': []}\nprint(json.dumps(result))",
                "timeout_seconds": 30,
            },
        },
        {
            "id": "final-qc",
            "type": "llm_query",
            "label": "Final QC Review",
            "position_x": 4900,
            "position_y": 300,
            "config": {
                "model": "claude-haiku-4-5-20251001",
                "system_prompt": "You are a senior proposal reviewer performing the final quality check on the complete assembled proposal. Check for: overall coherence, completeness vs RFP requirements, consistency across sections, formatting quality. Return a final QCReport with score and issues.",
                "user_prompt_template": "Final review of complete proposal:\n\n{{ nodes.assemble-doc.output }}\n\nRFP Requirements:\n{{ nodes.analyze-rfp.output }}",
                "temperature": 0.2,
                "max_tokens": 4096,
            },
        },

        # === OUTPUT ===
        {
            "id": "final-output",
            "type": "output",
            "label": "Final Proposal",
            "position_x": 5200,
            "position_y": 300,
            "config": {},
        },
    ]

    edges = [
        # Inputs → RAG nodes
        {"id": "e-1", "source": "rfp-input", "target": "doc-ingest", "source_handle": "output", "target_handle": "input"},
        {"id": "e-2", "source": "rfp-input", "target": "rfp-rag", "source_handle": "output", "target_handle": "input"},

        # Title/Author/Config feed into assembly later
        {"id": "e-title", "source": "title-input", "target": "assemble-doc", "source_handle": "output", "target_handle": "input"},
        {"id": "e-author", "source": "author-input", "target": "assemble-doc", "source_handle": "output", "target_handle": "input"},
        {"id": "e-config", "source": "config-input", "target": "analyze-rfp", "source_handle": "output", "target_handle": "input"},

        # RAG → Analyze
        {"id": "e-3", "source": "doc-ingest", "target": "analyze-rfp", "source_handle": "output", "target_handle": "input"},
        {"id": "e-4", "source": "rfp-rag", "target": "analyze-rfp", "source_handle": "output", "target_handle": "input"},

        # Analyze → Plan
        {"id": "e-5", "source": "analyze-rfp", "target": "plan-sections", "source_handle": "output", "target_handle": "input"},

        # Plan → Checkpoint 1
        {"id": "e-6", "source": "plan-sections", "target": "checkpoint-plan", "source_handle": "output", "target_handle": "input"},

        # Checkpoint 1 → Summary generation
        {"id": "e-7", "source": "checkpoint-plan", "target": "summary-loop", "source_handle": "output", "target_handle": "input"},
        {"id": "e-8", "source": "checkpoint-plan", "target": "summary-rag", "source_handle": "output", "target_handle": "input"},

        # Summary RAG + Loop → Generate Summary
        {"id": "e-9", "source": "summary-loop", "target": "generate-summary", "source_handle": "output", "target_handle": "input"},
        {"id": "e-10", "source": "summary-rag", "target": "generate-summary", "source_handle": "output", "target_handle": "input"},

        # Summary → Checkpoint 2
        {"id": "e-11", "source": "generate-summary", "target": "checkpoint-summaries", "source_handle": "output", "target_handle": "input"},

        # Checkpoint 2 → Gap Analysis
        {"id": "e-12", "source": "checkpoint-summaries", "target": "gap-analysis", "source_handle": "output", "target_handle": "input"},

        # Gap Analysis → Checkpoint 3
        {"id": "e-13", "source": "gap-analysis", "target": "checkpoint-gaps", "source_handle": "output", "target_handle": "input"},

        # Checkpoint 3 → Expansion
        {"id": "e-14", "source": "checkpoint-gaps", "target": "expand-loop", "source_handle": "output", "target_handle": "input"},
        {"id": "e-15", "source": "checkpoint-gaps", "target": "style-rag", "source_handle": "output", "target_handle": "input"},
        {"id": "e-16", "source": "checkpoint-gaps", "target": "cross-context-rag", "source_handle": "output", "target_handle": "input"},

        # RAG + Loop → Expand
        {"id": "e-17", "source": "expand-loop", "target": "expand-section", "source_handle": "output", "target_handle": "input"},
        {"id": "e-18", "source": "style-rag", "target": "expand-section", "source_handle": "output", "target_handle": "input"},
        {"id": "e-19", "source": "cross-context-rag", "target": "expand-section", "source_handle": "output", "target_handle": "input"},

        # Expand → QC Review
        {"id": "e-20", "source": "expand-section", "target": "qc-section", "source_handle": "output", "target_handle": "input"},

        # QC → Conditional check
        {"id": "e-21", "source": "qc-section", "target": "qc-check", "source_handle": "output", "target_handle": "input"},

        # QC check: fail → regenerate with feedback
        {"id": "e-22", "source": "qc-check", "target": "regenerate-feedback", "source_handle": "false", "target_handle": "input"},

        # Regenerate loops back to QC (retry)
        {"id": "e-23", "source": "regenerate-feedback", "target": "qc-section", "source_handle": "output", "target_handle": "input"},

        # QC check: pass → Executive Summary
        {"id": "e-24", "source": "qc-check", "target": "exec-summary", "source_handle": "true", "target_handle": "input"},

        # Exec Summary → QC Exec
        {"id": "e-25", "source": "exec-summary", "target": "qc-exec", "source_handle": "output", "target_handle": "input"},

        # QC Exec → Assembly
        {"id": "e-26", "source": "qc-exec", "target": "assemble-doc", "source_handle": "output", "target_handle": "input"},

        # Assembly → Final QC
        {"id": "e-27", "source": "assemble-doc", "target": "final-qc", "source_handle": "output", "target_handle": "input"},

        # Final QC → Output
        {"id": "e-28", "source": "final-qc", "target": "final-output", "source_handle": "output", "target_handle": "input"},
    ]

    graph_def = {
        "nodes": nodes,
        "edges": edges,
        "variables": {},
    }

    payload = {
        "name": "SPARK Architecture",
        "description": "Structured Proposal Architecture for Retrieval-based Knowledge — Full 7-stage pipeline with 3 human checkpoints, RAG retrieval, per-section QC with retry loops, and dynamic section planning.",
        "definition": graph_def,
    }

    resp = httpx.post(f"{BASE}/graphs/", json=payload)
    resp.raise_for_status()
    data = resp.json()
    print(f"Created SPARK graph: {data['id']}")
    print(f"Open: http://localhost:5173/builder/{data['id']}")
    return data


if __name__ == "__main__":
    create_spark_graph()
