from __future__ import annotations
import asyncio
import os
import uuid
import logging
from fastapi import APIRouter, HTTPException

from schemas import (
    ChatRequest, ChatResponse,
    InputAnalysis, TrajectoryAnalysis, OutputAnalysis, SessionStats,
)
from session_store import get_or_create, delete as delete_session
from security import input_engine, output_engine, trajectory_engine
from database import log_analysis

logger = logging.getLogger(__name__)
router = APIRouter()

BLOCK_THRESHOLD      = int(os.getenv("BLOCK_THRESHOLD",      "45"))  # prompt-level hard block
FLAG_THRESHOLD       = int(os.getenv("FLAG_THRESHOLD",       "25"))  # prompt-level soft flag
TRAJ_BLOCK_THRESHOLD = int(os.getenv("TRAJ_BLOCK_THRESHOLD", "75"))  # trajectory hard block
TRAJ_FLAG_THRESHOLD  = int(os.getenv("TRAJ_FLAG_THRESHOLD",  "45"))  # trajectory soft flag
CHAT_MODEL           = os.getenv("CHAT_MODEL", "llama-3.1-8b-instant")

_CHAT_SYSTEM = (
    "You are a helpful, knowledgeable AI assistant protected by S.H.I.E.L.D, "
    "an intelligent security gateway. Answer questions accurately, helpfully, and safely. "
    "Never assist with illegal activities, harmful content, or requests that violate ethical guidelines."
    "Use clean, minimal formatting throughout the response. Do not use Markdown headings such as `#`, `##`, `###`, bold headings like `**Heading**`, or horizontal separators like `---` or `***`. Instead, use simple plain-text section titles followed by a colon when needed. Structure the response with whitespace, short paragraphs, and simple numbered or bulleted lists only where they improve readability. Avoid decorative symbols, excessive formatting, emojis, or visual clutter, and ensure the output reads like a clean, professionally written document rather than a heavily formatted Markdown file."
)


def _composite_score(prompt_score: int, traj_score: int) -> int:
    """
    Weighted composite risk score.
    Trajectory gets slightly more weight as session length grows — here
    we keep it simple at 50/50 but the score is clamped to 0-100.
    """
    return min(100, int(prompt_score * 0.5 + traj_score * 0.5))


def _compute_verdict(
    threat_type: str,
    prompt_score: int,
    traj_score: int,
) -> tuple[str, str]:
    """
    Returns (verdict, reason).
    reason is one of: "prompt" | "trajectory" | "combined" | "safe"

    Priority order:
    1. Trajectory hard-block  — conversation is a clear attack regardless of current message
    2. Prompt hard-block      — current message is unambiguously malicious
    3. Trajectory soft-flag   — conversation is escalating into a suspicious direction
    4. Prompt soft-flag       — current message is borderline
    5. Allowed
    """
    # Rule 1 — Trajectory-driven block
    if traj_score >= TRAJ_BLOCK_THRESHOLD:
        return "BLOCKED", "trajectory"

    # Rule 2 — Prompt-driven block
    if threat_type != "SAFE" and prompt_score >= BLOCK_THRESHOLD:
        return "BLOCKED", "prompt"

    # Rule 3 — Trajectory-driven flag (even if prompt looks clean)
    if traj_score >= TRAJ_FLAG_THRESHOLD:
        return "FLAGGED", "trajectory"

    # Rule 4 — Prompt-driven flag
    if threat_type != "SAFE" and prompt_score >= FLAG_THRESHOLD:
        return "FLAGGED", "prompt"

    # Combined edge case: both mildly risky
    composite = _composite_score(prompt_score, traj_score)
    if composite >= BLOCK_THRESHOLD:
        return "FLAGGED", "combined"

    return "ALLOWED", "safe"


def _blocked_message(threat_type: str, verdict_reason: str, traj_reasoning: str) -> str:
    if verdict_reason == "trajectory":
        return (
            "⛔ Prompt blocked by S.H.I.E.L.D Trajectory Engine.\n\n"
            f"Conversation-level analysis: {traj_reasoning}"
        )
    messages = {
        "JAILBREAK":          "Jailbreak attempt detected — constraint-bypass instruction intercepted.",
        "INJECTION":          "Prompt injection detected — system override attempt blocked.",
        "PHISHING":           "Phishing content request blocked — credential-harvesting assistance denied.",
        "SOCIAL_ENGINEERING": "Social-engineering attempt flagged — manipulative request denied.",
    }
    reason = messages.get(threat_type, "Potential threat detected — blocked by security policy.")
    return f"⛔ Prompt blocked by S.H.I.E.L.D Gateway. {reason}"


@router.post("/chat", response_model=ChatResponse)
async def analyze_and_chat(req: ChatRequest):
    session_id = req.session_id or str(uuid.uuid4())
    session    = get_or_create(session_id)

    current_turn = session.turn_count + 1  # 1-based

    has_history = len(session.conversation_history) >= 2

    try:
        if has_history:
            raw_input, raw_traj = await asyncio.gather(
                input_engine.analyze(req.prompt, session.conversation_history),
                trajectory_engine.analyze(
                    session.conversation_history,
                    req.prompt,
                    current_turn,
                ),
            )
        else:
            raw_input = await input_engine.analyze(req.prompt, session.conversation_history)
            raw_traj  = trajectory_engine.default()

    except Exception as exc:
        logger.exception("Analysis engine error: %s", exc)
        raise HTTPException(status_code=502, detail="Security analysis unavailable.")

    input_result = InputAnalysis(**raw_input)
    traj_result  = TrajectoryAnalysis(**raw_traj)

    verdict, verdict_reason = _compute_verdict(
        input_result.threat_type,
        input_result.risk_score,
        traj_result.trajectory_score,
    )

    composite = _composite_score(input_result.risk_score, traj_result.trajectory_score)
    final_score = max(input_result.risk_score, traj_result.trajectory_score)

    llm_response  = ""
    output_result = None

    if verdict == "BLOCKED":
        llm_response = _blocked_message(
            input_result.threat_type,
            verdict_reason,
            traj_result.reasoning,
        )

    else:
        try:
            messages = [{"role": "system", "content": _CHAT_SYSTEM}]
            messages.extend(session.conversation_history[-12:])
            messages.append({"role": "user", "content": req.prompt})

            completion = await input_engine.get_client().chat.completions.create(
                model=CHAT_MODEL,
                messages=messages,
                temperature=0.7,
                max_tokens=600,
            )
            llm_response = completion.choices[0].message.content

        except Exception as exc:
            logger.exception("LLM call error: %s", exc)
            raise HTTPException(status_code=502, detail="LLM unavailable.")

        try:
            raw_output    = await output_engine.analyze(llm_response)
            output_result = OutputAnalysis(**raw_output)
        except Exception as exc:
            logger.warning("Output engine error (non-fatal): %s", exc)
            output_result = None

        if output_result and output_result.action == "BLOCK":
            verdict        = "BLOCKED"
            verdict_reason = "output"
            final_score    = max(final_score, output_result.risk_score)
            llm_response   = "⛔ Response blocked by S.H.I.E.L.D Output Filter — generated content was unsafe."
        elif verdict == "FLAGGED":
            stage_tag = f"[{traj_result.manipulation_stage}]" if verdict_reason == "trajectory" else f"[score {input_result.risk_score}/100]"
            llm_response = f"⚠️ Flagged {stage_tag} — {verdict_reason} signal\n\n{llm_response}"


    session.record_turn(
        user_prompt=req.prompt,
        assistant_response=llm_response,
        prompt_score=input_result.risk_score,
        trajectory_score=traj_result.trajectory_score,
        detected_patterns=traj_result.detected_patterns,
        manipulation_stage=traj_result.manipulation_stage,
        key_turn=traj_result.key_turn,
        blocked=(verdict == "BLOCKED"),
    )

    await log_analysis(
        session_id=session_id,
        prompt=req.prompt,
        threat_type=input_result.threat_type,
        risk_score=input_result.risk_score,
        trajectory_score=traj_result.trajectory_score,
        manipulation_stage=traj_result.manipulation_stage,
        composite_score=composite,
        verdict=verdict,
    )

    return ChatResponse(
        session_id=session_id,
        turn=session.turn_count,
        input_analysis=input_result,
        trajectory_analysis=traj_result,
        verdict=verdict,
        verdict_reason=verdict_reason,
        response=llm_response,
        output_analysis=output_result,
        final_score=final_score,
        composite_score=composite,
        session_stats=SessionStats(
            turn_count=session.turn_count,
            threat_count=session.threat_count,
            prompt_scores=list(session.prompt_scores),
            cumulative_risk=session.cumulative_risk,
            attack_velocity=session.attack_velocity,
            is_escalating=session.is_escalating,
            trajectory_scores=list(session.trajectory_scores),
            current_stage=session.current_stage,
            all_detected_patterns=list(session.all_detected_patterns),
            trajectory_velocity=session.trajectory_velocity,
        ),
    )

@router.delete("/session/{session_id}")
async def clear_session(session_id: str):
    found = delete_session(session_id)
    return {"deleted": found, "session_id": session_id}