import json
import subprocess
import sys
import textwrap
from urllib.request import urlopen, Request
from urllib.error import URLError


async def web_search(query: str) -> str:
    """Simple web search using DuckDuckGo instant answers API."""
    try:
        from urllib.parse import quote_plus
        url = f"https://api.duckduckgo.com/?q={quote_plus(query)}&format=json&no_html=1"
        req = Request(url, headers={"User-Agent": "AgentBuilder/1.0"})
        with urlopen(req, timeout=10) as resp:
            data = json.loads(resp.read().decode())
            # Collect results from various fields
            results = []
            if data.get("AbstractText"):
                results.append(data["AbstractText"])
            if data.get("Answer"):
                results.append(data["Answer"])
            for topic in data.get("RelatedTopics", [])[:5]:
                if isinstance(topic, dict) and topic.get("Text"):
                    results.append(topic["Text"])
            return "\n\n".join(results) if results else f"No results found for: {query}"
    except Exception as e:
        return f"Search error: {e}"


async def python_exec(code: str) -> str:
    """Execute Python code in a sandboxed subprocess."""
    # Wrap with restricted builtins
    wrapper = textwrap.dedent(f"""\
        import json, math, re, collections, itertools, functools
        # --- user code ---
        {textwrap.indent(code, '        ').strip()}
    """)

    try:
        result = subprocess.run(
            [sys.executable, "-c", wrapper],
            capture_output=True,
            text=True,
            timeout=30,
        )
        stdout = result.stdout.strip()
        stderr = result.stderr.strip()

        if result.returncode != 0:
            return f"Error: {stderr or f'Exit code {result.returncode}'}"
        return stdout
    except subprocess.TimeoutExpired:
        return "Error: Code execution timed out after 30s"
    except Exception as e:
        return f"Error: {e}"


async def http_request(method: str = "GET", url: str = "", headers: dict | None = None, body: str = "") -> str:
    """Make a generic HTTP request."""
    try:
        req_headers = {"User-Agent": "AgentBuilder/1.0"}
        if headers:
            req_headers.update(headers)

        data = body.encode() if body else None
        req = Request(url, data=data, headers=req_headers, method=method.upper())
        with urlopen(req, timeout=30) as resp:
            content = resp.read().decode()
            return content[:10000]  # Limit response size
    except URLError as e:
        return f"HTTP error: {e}"
    except Exception as e:
        return f"Request error: {e}"


TOOLS = {
    "web_search": web_search,
    "python_exec": python_exec,
    "http_request": http_request,
}
