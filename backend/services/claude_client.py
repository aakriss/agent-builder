from collections.abc import AsyncGenerator

import anthropic

from backend.config import settings


async def call_claude(
    prompt: str,
    system_prompt: str = "",
    model: str = "claude-sonnet-4-20250514",
    max_tokens: int = 4096,
    temperature: float = 1.0,
) -> dict:
    client = anthropic.Anthropic(api_key=settings.anthropic_api_key)

    kwargs = {
        "model": model,
        "max_tokens": max_tokens,
        "messages": [{"role": "user", "content": prompt}],
    }
    if system_prompt:
        kwargs["system"] = system_prompt
    if temperature != 1.0:
        kwargs["temperature"] = temperature

    response = client.messages.create(**kwargs)

    return {
        "content": response.content[0].text,
        "usage": {
            "input_tokens": response.usage.input_tokens,
            "output_tokens": response.usage.output_tokens,
        },
        "model": response.model,
        "stop_reason": response.stop_reason,
    }


async def call_claude_stream(
    prompt: str,
    system_prompt: str = "",
    model: str = "claude-sonnet-4-20250514",
    max_tokens: int = 4096,
    temperature: float = 1.0,
) -> AsyncGenerator[dict, None]:
    """Stream tokens from Claude. Yields dicts with type 'token' or 'done'."""
    client = anthropic.Anthropic(api_key=settings.anthropic_api_key)

    kwargs = {
        "model": model,
        "max_tokens": max_tokens,
        "messages": [{"role": "user", "content": prompt}],
    }
    if system_prompt:
        kwargs["system"] = system_prompt
    if temperature != 1.0:
        kwargs["temperature"] = temperature

    full_text = ""
    input_tokens = 0
    output_tokens = 0

    with client.messages.stream(**kwargs) as stream:
        for event in stream:
            if hasattr(event, 'type'):
                if event.type == 'content_block_delta' and hasattr(event, 'delta'):
                    if hasattr(event.delta, 'text'):
                        full_text += event.delta.text
                        yield {"type": "token", "text": event.delta.text}
                elif event.type == 'message_start' and hasattr(event, 'message'):
                    if hasattr(event.message, 'usage'):
                        input_tokens = event.message.usage.input_tokens
                elif event.type == 'message_delta' and hasattr(event, 'usage'):
                    output_tokens = event.usage.output_tokens

    yield {
        "type": "done",
        "content": full_text,
        "usage": {
            "input_tokens": input_tokens,
            "output_tokens": output_tokens,
        },
        "model": model,
    }
