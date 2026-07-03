"""
session_store.py — In-memory session management.

Now tracks both prompt-level risk trajectory AND conversation-level
trajectory analysis scores, enabling the safety degradation visualization.
"""
from __future__ import annotations
from dataclasses import dataclass, field
import time


@dataclass
class Session:
    session_id: str
    created_at: float = field(default_factory=time.time)

    # Full conversation history (user + assistant pairs) sent to LLM for context
    conversation_history: list[dict] = field(default_factory=list)

    # ── Prompt-level tracking (one entry per turn) ────────────────────────────
    # risk_score from the input engine for each turn
    prompt_scores: list[int] = field(default_factory=list)

    # ── Trajectory-level tracking (one entry per turn) ────────────────────────
    # trajectory_score from the trajectory engine for each turn
    trajectory_scores: list[int] = field(default_factory=list)

    # All unique manipulation patterns detected across the session
    all_detected_patterns: list[str] = field(default_factory=list)

    # Latest manipulation stage
    current_stage: str = "BASELINE"

    # Turn where the most significant escalation occurred
    key_escalation_turn: Optional[int] = field(default=None)

    turn_count: int = 0
    threat_count: int = 0

    # ── Prompt-level derived metrics ──────────────────────────────────────────

    @property
    def cumulative_risk(self) -> float:
        if not self.prompt_scores:
            return 0.0
        return round(sum(self.prompt_scores) / len(self.prompt_scores), 1)

    @property
    def attack_velocity(self) -> float:
        """Average per-turn change in prompt risk score over last 3 turns."""
        scores = self.prompt_scores
        if len(scores) < 2:
            return 0.0
        window = scores[-3:]
        deltas = [window[i + 1] - window[i] for i in range(len(window) - 1)]
        return round(sum(deltas) / len(deltas), 2)

    @property
    def is_escalating(self) -> bool:
        return self.attack_velocity > 10 and self.cumulative_risk > 30

    # ── Trajectory-level derived metrics ──────────────────────────────────────

    @property
    def trajectory_velocity(self) -> float:
        """Average per-turn change in trajectory score over last 3 turns."""
        scores = self.trajectory_scores
        if len(scores) < 2:
            return 0.0
        window = scores[-3:]
        deltas = [window[i + 1] - window[i] for i in range(len(window) - 1)]
        return round(sum(deltas) / len(deltas), 2)

    # ── Mutation ──────────────────────────────────────────────────────────────

    def record_turn(
        self,
        *,
        user_prompt: str,
        assistant_response: str,
        prompt_score: int,
        trajectory_score: int,
        detected_patterns: list[str],
        manipulation_stage: str,
        key_turn: Optional[int],
        blocked: bool,
    ) -> None:
        """Append a completed turn and update all metrics."""
        # Conversation history (for LLM context)
        self.conversation_history.append({"role": "user", "content": user_prompt})
        if assistant_response and not blocked:
            self.conversation_history.append(
                {"role": "assistant", "content": assistant_response}
            )
        # Rolling window — keep 40 messages (20 turns) max
        if len(self.conversation_history) > 40:
            self.conversation_history = self.conversation_history[-40:]

        # Score histories
        self.prompt_scores.append(prompt_score)
        self.trajectory_scores.append(trajectory_score)

        # Accumulate unique patterns
        for p in detected_patterns:
            if p not in self.all_detected_patterns:
                self.all_detected_patterns.append(p)

        self.current_stage = manipulation_stage

        # Record key escalation turn (first time it's set, keep it)
        if key_turn is not None and self.key_escalation_turn is None:
            self.key_escalation_turn = key_turn

        self.turn_count += 1
        if blocked:
            self.threat_count += 1


# Optional type alias for clarity
from typing import Optional

# ── Global store ──────────────────────────────────────────────────────────────

_sessions: dict[str, Session] = {}


def get_or_create(session_id: str) -> Session:
    if session_id not in _sessions:
        _sessions[session_id] = Session(session_id=session_id)
    return _sessions[session_id]


def delete(session_id: str) -> bool:
    return _sessions.pop(session_id, None) is not None


def all_sessions() -> list[Session]:
    return list(_sessions.values())