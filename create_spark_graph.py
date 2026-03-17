"""Create the SPARK proposal pipeline graph via API."""
import requests
import json

graph = {
    "name": "SPARK Proposal Pipeline",
    "description": "RAG-powered proposal generation: Analyze RFP > Plan Sections > Generate Summaries > Gap Analysis > Expand > Executive Summary > QC Review (with 3 human checkpoints)",
    "definition": {
        "nodes": [
            {"id": "rfp_input", "type": "input", "label": "RFP Document", "position_x": 50, "position_y": 300,
             "config": {"variable_name": "rfp_text", "description": "The RFP document text to analyze"}},
            {"id": "company_docs", "type": "input", "label": "Company Knowledge", "position_x": 50, "position_y": 500,
             "config": {"variable_name": "company_context", "description": "Company docs and past proposals for RAG context"}},
            {"id": "analyze_rfp", "type": "llm_query", "label": "1. Analyze RFP", "position_x": 350, "position_y": 300,
             "config": {"model": "claude-sonnet-4-20250514", "system_prompt": "You are an expert RFP analyst. Extract and structure: mandatory requirements, evaluation criteria, key dates, scoring weights, compliance items, and strategic themes. Output a structured coaching guide.", "user_prompt_template": "Analyze this RFP:\n\n{{ nodes.rfp_input.output }}", "temperature": 0.2, "max_tokens": 2000}},
            {"id": "plan_sections", "type": "llm_query", "label": "2. Plan Sections", "position_x": 650, "position_y": 300,
             "config": {"model": "claude-sonnet-4-20250514", "system_prompt": "You are a proposal architect. Create a detailed section plan with titles, purposes, key points, evaluation criteria, and word count targets.", "user_prompt_template": "RFP Analysis:\n{{ nodes.analyze_rfp.output }}\n\nCompany Context:\n{{ nodes.company_docs.output }}", "temperature": 0.3, "max_tokens": 1500}},
            {"id": "checkpoint_plan", "type": "human_input", "label": "CP1: Review Plan", "position_x": 950, "position_y": 300,
             "config": {"prompt_message": "Review the section plan. Approve or modify before proceeding.", "timeout_seconds": 600}},
            {"id": "gen_summaries", "type": "llm_query", "label": "3. Gen Summaries", "position_x": 1250, "position_y": 180,
             "config": {"model": "claude-sonnet-4-20250514", "system_prompt": "You are a proposal writer. For each planned section, write a concise summary (2-3 paragraphs) outlining key arguments, evidence, and approach.", "user_prompt_template": "Section Plan:\n{{ nodes.plan_sections.output }}\n\nCoaching Guide:\n{{ nodes.analyze_rfp.output }}\n\nCompany Context:\n{{ nodes.company_docs.output }}", "temperature": 0.4, "max_tokens": 3000}},
            {"id": "checkpoint_summaries", "type": "human_input", "label": "CP2: Review Summaries", "position_x": 1550, "position_y": 180,
             "config": {"prompt_message": "Review section summaries. Approve or request changes.", "timeout_seconds": 600}},
            {"id": "gap_analysis", "type": "llm_query", "label": "4. Gap Analysis", "position_x": 1250, "position_y": 450,
             "config": {"model": "claude-sonnet-4-20250514", "system_prompt": "You are a compliance reviewer. Compare summaries against every RFP requirement. Identify gaps, weak areas, and strengths. Score compliance 0-100%.", "user_prompt_template": "Summaries:\n{{ nodes.gen_summaries.output }}\n\nRFP Requirements:\n{{ nodes.analyze_rfp.output }}", "temperature": 0.2, "max_tokens": 2000}},
            {"id": "checkpoint_gaps", "type": "human_input", "label": "CP3: Review Gaps", "position_x": 1550, "position_y": 450,
             "config": {"prompt_message": "Review gap analysis. Confirm which gaps to address.", "timeout_seconds": 600}},
            {"id": "expand_sections", "type": "llm_query", "label": "5. Expand Sections", "position_x": 1850, "position_y": 300,
             "config": {"model": "claude-sonnet-4-20250514", "system_prompt": "You are a senior proposal writer. Expand each summary into full prose. Address all identified gaps. Professional tone, specific metrics, 500-1000 words per section.", "user_prompt_template": "Summaries:\n{{ nodes.gen_summaries.output }}\n\nGap Analysis:\n{{ nodes.gap_analysis.output }}\n\nCoaching Guide:\n{{ nodes.analyze_rfp.output }}\n\nCompany Context:\n{{ nodes.company_docs.output }}", "temperature": 0.5, "max_tokens": 4096}},
            {"id": "exec_summary", "type": "llm_query", "label": "6. Exec Summary", "position_x": 2150, "position_y": 180,
             "config": {"model": "claude-sonnet-4-20250514", "system_prompt": "You are an executive communications expert. Write a compelling executive summary: value proposition, key differentiators, critical evaluation criteria. Max 500 words.", "user_prompt_template": "Full Sections:\n{{ nodes.expand_sections.output }}\n\nRFP Guide:\n{{ nodes.analyze_rfp.output }}", "temperature": 0.4, "max_tokens": 1000}},
            {"id": "qc_review", "type": "llm_query", "label": "7. QC Review", "position_x": 2150, "position_y": 450,
             "config": {"model": "claude-sonnet-4-20250514", "system_prompt": "You are a proposal quality reviewer. Score against: compliance, persuasiveness, clarity, technical accuracy, formatting. Overall score 0-100 with specific recommendations.", "user_prompt_template": "Executive Summary:\n{{ nodes.exec_summary.output }}\n\nFull Sections:\n{{ nodes.expand_sections.output }}\n\nRFP Requirements:\n{{ nodes.analyze_rfp.output }}", "temperature": 0.2, "max_tokens": 1500}},
            {"id": "final_output", "type": "output", "label": "Final Proposal", "position_x": 2450, "position_y": 300,
             "config": {}}
        ],
        "edges": [
            {"id": "e1", "source": "rfp_input", "source_handle": "output", "target": "analyze_rfp", "target_handle": "input"},
            {"id": "e2", "source": "analyze_rfp", "source_handle": "output", "target": "plan_sections", "target_handle": "input"},
            {"id": "e3", "source": "company_docs", "source_handle": "output", "target": "plan_sections", "target_handle": "input"},
            {"id": "e4", "source": "plan_sections", "source_handle": "output", "target": "checkpoint_plan", "target_handle": "input"},
            {"id": "e5", "source": "checkpoint_plan", "source_handle": "output", "target": "gen_summaries", "target_handle": "input"},
            {"id": "e6", "source": "analyze_rfp", "source_handle": "output", "target": "gen_summaries", "target_handle": "input"},
            {"id": "e7", "source": "company_docs", "source_handle": "output", "target": "gen_summaries", "target_handle": "input"},
            {"id": "e8", "source": "gen_summaries", "source_handle": "output", "target": "checkpoint_summaries", "target_handle": "input"},
            {"id": "e9", "source": "gen_summaries", "source_handle": "output", "target": "gap_analysis", "target_handle": "input"},
            {"id": "e10", "source": "analyze_rfp", "source_handle": "output", "target": "gap_analysis", "target_handle": "input"},
            {"id": "e11", "source": "gap_analysis", "source_handle": "output", "target": "checkpoint_gaps", "target_handle": "input"},
            {"id": "e12", "source": "checkpoint_summaries", "source_handle": "output", "target": "expand_sections", "target_handle": "input"},
            {"id": "e13", "source": "checkpoint_gaps", "source_handle": "output", "target": "expand_sections", "target_handle": "input"},
            {"id": "e14", "source": "company_docs", "source_handle": "output", "target": "expand_sections", "target_handle": "input"},
            {"id": "e15", "source": "analyze_rfp", "source_handle": "output", "target": "expand_sections", "target_handle": "input"},
            {"id": "e16", "source": "expand_sections", "source_handle": "output", "target": "exec_summary", "target_handle": "input"},
            {"id": "e17", "source": "analyze_rfp", "source_handle": "output", "target": "exec_summary", "target_handle": "input"},
            {"id": "e18", "source": "expand_sections", "source_handle": "output", "target": "qc_review", "target_handle": "input"},
            {"id": "e19", "source": "exec_summary", "source_handle": "output", "target": "qc_review", "target_handle": "input"},
            {"id": "e20", "source": "analyze_rfp", "source_handle": "output", "target": "qc_review", "target_handle": "input"},
            {"id": "e21", "source": "exec_summary", "source_handle": "output", "target": "final_output", "target_handle": "input"},
            {"id": "e22", "source": "qc_review", "source_handle": "output", "target": "final_output", "target_handle": "input"}
        ],
        "variables": {}
    }
}

r = requests.post("http://localhost:8000/api/graphs/", json=graph)
print(f"Status: {r.status_code}")
data = r.json()
print(f"Graph ID: {data.get('id', 'ERROR')}")
print(f"Name: {data.get('name', 'ERROR')}")
print(f"Nodes: {len(data.get('definition', {}).get('nodes', []))}")
print(f"Edges: {len(data.get('definition', {}).get('edges', []))}")
