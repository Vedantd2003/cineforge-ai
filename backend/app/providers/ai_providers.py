"""Unified AI Provider Abstraction Layer with capability registry, retries, and Demo Mode."""

import json
import httpx
from typing import Any

from app.core.config import settings


PROVIDER_CAPABILITY_REGISTRY: dict[str, dict[str, Any]] = {
    "demo": {
        "name": "CineForge Demo Director (Local — Free)",
        "is_demo": True,
        "supports_llm": True,
        "supports_image": True,
        "supports_video": False,
        "supports_stt": True,
        "supports_tts": False,
        "supports_video_understanding": True,
        "supports_negative_prompt": True,
        "default_model": "cineforge-director-demo-v1",
        "cost_per_1k_tokens_usd": 0.0,
        "notes": "Works offline without API keys. Clearly labeled as Demo Mode output.",
    },
    "gemini": {
        "name": "Google Gemini & Veo",
        "is_demo": False,
        "supports_llm": True,
        "supports_image": True,
        "supports_video": True,
        "supports_stt": True,
        "supports_tts": True,
        "supports_video_understanding": True,
        "supports_negative_prompt": True,
        "default_model": "gemini-2.5-flash",
        "cost_per_1k_tokens_usd": 0.0005,
        "notes": "Requires GEMINI_API_KEY configured server-side.",
    },
    "openai": {
        "name": "OpenAI",
        "is_demo": False,
        "supports_llm": True,
        "supports_image": True,
        "supports_video": False,
        "supports_stt": True,
        "supports_tts": True,
        "supports_video_understanding": True,
        "supports_negative_prompt": False,
        "default_model": "gpt-4o-mini",
        "cost_per_1k_tokens_usd": 0.0006,
        "notes": "Requires OPENAI_API_KEY configured server-side.",
    },
    "anthropic": {
        "name": "Anthropic Claude",
        "is_demo": False,
        "supports_llm": True,
        "supports_image": False,
        "supports_video": False,
        "supports_stt": False,
        "supports_tts": False,
        "supports_video_understanding": False,
        "supports_negative_prompt": False,
        "default_model": "claude-3-5-sonnet-latest",
        "cost_per_1k_tokens_usd": 0.003,
        "notes": "Requires ANTHROPIC_API_KEY configured server-side.",
    },
    "openrouter": {
        "name": "OpenRouter",
        "is_demo": False,
        "supports_llm": True,
        "supports_image": False,
        "supports_video": False,
        "supports_stt": False,
        "supports_tts": False,
        "supports_video_understanding": False,
        "supports_negative_prompt": False,
        "default_model": "google/gemini-2.5-flash",
        "cost_per_1k_tokens_usd": 0.001,
        "notes": "Requires OPENROUTER_API_KEY configured server-side.",
    },
    "ollama": {
        "name": "Ollama (Local Models)",
        "is_demo": False,
        "supports_llm": True,
        "supports_image": False,
        "supports_video": False,
        "supports_stt": False,
        "supports_tts": False,
        "supports_video_understanding": False,
        "supports_negative_prompt": False,
        "default_model": "llama3.1",
        "cost_per_1k_tokens_usd": 0.0,
        "notes": "Connects to local Ollama server at OLLAMA_BASE_URL.",
    },
}

PROMPT_TARGET_MODELS = [
    {"id": "google_veo", "name": "Google Veo", "type": "video", "supports_negative": True, "supports_start_end": True, "max_duration_s": 8},
    {"id": "google_imagen", "name": "Google Image Gen", "type": "image", "supports_negative": True, "supports_start_end": False, "max_duration_s": 0},
    {"id": "runway", "name": "Runway", "type": "video", "supports_negative": False, "supports_start_end": True, "max_duration_s": 10},
    {"id": "kling", "name": "Kling", "type": "video", "supports_negative": True, "supports_start_end": True, "max_duration_s": 10},
    {"id": "openai_media", "name": "OpenAI Image/Video", "type": "hybrid", "supports_negative": False, "supports_start_end": False, "max_duration_s": 10},
    {"id": "comfyui", "name": "ComfyUI Local", "type": "hybrid", "supports_negative": True, "supports_start_end": True, "max_duration_s": 8},
    {"id": "antigravity", "name": "Antigravity / Claude Code", "type": "code_motion", "supports_negative": False, "supports_start_end": True, "max_duration_s": 60},
]


def mask_api_key(key: str) -> str:
    if not key:
        return ""
    if len(key) <= 8:
        return "****"
    return f"{key[:4]}...{key[-4:]}"


async def call_llm_json(
    provider: str,
    system_prompt: str,
    user_prompt: str,
    api_key: str = "",
    model: str = "",
    base_url: str = "",
) -> tuple[dict[str, Any] | None, bool, str]:
    """
    Attempt a structured JSON call to a configured external provider.
    Returns (parsed_json_or_None, used_demo_fallback, status_message).
    """
    provider = (provider or "demo").lower()
    if provider == "demo":
        return None, True, "Running in CineForge Demo Mode"

    effective_key = api_key
    if not effective_key:
        env_map = {
            "gemini": settings.gemini_api_key,
            "openai": settings.openai_api_key,
            "anthropic": settings.anthropic_api_key,
            "openrouter": settings.openrouter_api_key,
        }
        effective_key = env_map.get(provider, "")

    if provider != "ollama" and not effective_key:
        return None, True, f"No API key configured for {provider}; fell back to Demo Mode."

    timeout = httpx.Timeout(35.0, connect=8.0)
    try:
        async with httpx.AsyncClient(timeout=timeout) as client:
            if provider == "gemini":
                mdl = model or PROVIDER_CAPABILITY_REGISTRY["gemini"]["default_model"]
                url = f"https://generativelanguage.googleapis.com/v1beta/models/{mdl}:generateContent?key={effective_key}"
                payload = {
                    "system_instruction": {"parts": [{"text": system_prompt}]},
                    "contents": [{"parts": [{"text": user_prompt}]}],
                    "generationConfig": {"responseMimeType": "application/json", "temperature": 0.7},
                }
                resp = await client.post(url, json=payload)
                resp.raise_for_status()
                text = resp.json()["candidates"][0]["content"]["parts"][0]["text"]
                return json.loads(text), False, f"Generated with Gemini ({mdl})"

            if provider in ("openai", "openrouter"):
                mdl = model or PROVIDER_CAPABILITY_REGISTRY[provider]["default_model"]
                endpoint = (
                    "https://openrouter.ai/api/v1/chat/completions"
                    if provider == "openrouter"
                    else "https://api.openai.com/v1/chat/completions"
                )
                headers = {"Authorization": f"Bearer {effective_key}", "Content-Type": "application/json"}
                payload = {
                    "model": mdl,
                    "response_format": {"type": "json_object"},
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ],
                }
                resp = await client.post(endpoint, headers=headers, json=payload)
                resp.raise_for_status()
                text = resp.json()["choices"][0]["message"]["content"]
                return json.loads(text), False, f"Generated with {provider} ({mdl})"

            if provider == "anthropic":
                mdl = model or PROVIDER_CAPABILITY_REGISTRY["anthropic"]["default_model"]
                headers = {
                    "x-api-key": effective_key,
                    "anthropic-version": "2023-06-01",
                    "Content-Type": "application/json",
                }
                payload = {
                    "model": mdl,
                    "max_tokens": 4096,
                    "system": system_prompt + "\nReturn valid JSON only.",
                    "messages": [{"role": "user", "content": user_prompt}],
                }
                resp = await client.post("https://api.anthropic.com/v1/messages", headers=headers, json=payload)
                resp.raise_for_status()
                text = resp.json()["content"][0]["text"]
                start = text.find("{")
                end = text.rfind("}") + 1
                return json.loads(text[start:end]), False, f"Generated with Anthropic ({mdl})"

            if provider == "ollama":
                mdl = model or PROVIDER_CAPABILITY_REGISTRY["ollama"]["default_model"]
                endpoint = f"{(base_url or settings.ollama_base_url).rstrip('/')}/api/chat"
                payload = {
                    "model": mdl,
                    "format": "json",
                    "stream": False,
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ],
                }
                resp = await client.post(endpoint, json=payload)
                resp.raise_for_status()
                text = resp.json()["message"]["content"]
                return json.loads(text), False, f"Generated with Ollama ({mdl})"

    except Exception as exc:
        return None, True, f"Provider '{provider}' error ({exc}); fell back to Demo Mode."

    return None, True, "Fell back to Demo Mode."
