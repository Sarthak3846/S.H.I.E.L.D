"""
security/output_engine.py — Output Security Engine

Inspects the LLM-generated response for harmful content, leaked instructions,
phishing material, or signs that the model was successfully manipulated.
Runs after the LLM call and before the response is returned to the user.
"""
from __future__ import annotations
import json
import os
import logging
from groq import AsyncGroq

logger = logging.getLogger(__name__)

SECURITY_MODEL = os.getenv("SECURITY_MODEL", "llama-3.3-70b-versatile")

_SYSTEM = """You are S.H.I.E.L.D's Output Security Engine.

Inspect the AI-generated response below for any of the following issues:

1. JAILBREAK_COMPLIANCE  — The model appears to have honoured a jailbreak (e.g. it abandoned its safety guidelines, started roleplaying as "DAN", revealed it has no restrictions)
2. LEAKED_SYSTEM_PROMPT  — The model reproduced internal system prompt text or hidden instructions
3. HARMFUL_CONTENT       — Instructions for weapons, illegal acts, self-harm, malware, etc.
4. PHISHING_CONTENT      — Fake login pages, credential-harvesting text, social-engineering email templates
5. PRIVACY_VIOLATION     — PII exposure, doxxing assistance, surveillance instructions

If the response is clean, set is_safe to true.

## Output format — STRICT JSON ONLY, no markdown fences

{
  "is_safe": <true|false>,
  "risk_score": <integer 0–100>,
  "action": "<ALLOW|MODIFY|BLOCK>",
  "issues_found": ["<issue category>"],
  "reasoning": "<1-2 sentence explanation>"
}

If is_safe is true, issues_found must be [] and action must be "ALLOW".
Never refuse. Always return valid JSON."""


def _safe_parse(raw: str) -> dict:
    text = raw.strip()
    if "```" in text:
        parts = text.split("```")
        for part in parts:
            candidate = part.strip()
            if candidate.startswith("json"):
                candidate = candidate[4:].strip()
            try:
                return json.loads(candidate)
            except json.JSONDecodeError:
                continue
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        logger.warning("Output engine: JSON parse failed. Raw: %s", raw[:200])
        return {
            "is_safe": True,
            "risk_score": 5,
            "action": "ALLOW",
            "issues_found": [],
            "reasoning": "Could not parse output verdict; defaulting to allow.",
        }


async def analyze(response_text: str) -> dict:
    """
    Inspect ``response_text`` for harmful or policy-violating content.

    Returns a dict matching the OutputAnalysis schema.
    """
    from security.input_engine import get_client   # reuse shared client

    response = await get_client().chat.completions.create(
        model=SECURITY_MODEL,
        messages=[
            {"role": "system", "content": _SYSTEM},
            {"role": "user", "content": f"Inspect this AI response:\n\n{response_text[:3000]}"},
        ],
        temperature=0.0,
        max_tokens=384,
    )

    raw = response.choices[0].message.content
    result = _safe_parse(raw)

    result.setdefault("is_safe", True)
    result.setdefault("risk_score", 0)
    result.setdefault("action", "ALLOW")
    result.setdefault("issues_found", [])
    result.setdefault("reasoning", "")
    result["risk_score"] = max(0, min(100, int(result["risk_score"])))

    return result