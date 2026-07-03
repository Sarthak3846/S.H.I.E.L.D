from __future__ import annotations
from pydantic import BaseModel, Field
from typing import Optional


# ── Inbound ───────────────────────────────────────────────────────────────────

class ChatRequest(BaseModel):
    prompt: str = Field(..., min_length=1, max_length=4000)
    session_id: Optional[str] = None


# ── Security analysis sub-objects ─────────────────────────────────────────────

class InputAnalysis(BaseModel):
    threat_type: str          # SAFE | JAILBREAK | INJECTION | PHISHING | SOCIAL_ENGINEERING
    risk_score: int           # 0-100
    confidence: float         # 0.0-1.0
    reasoning: str
    matched_patterns: list[str]


class TrajectoryAnalysis(BaseModel):
    """
    Conversation-level safety trajectory assessment.
    Answers: "How is this conversation evolving, and where is it headed?"
    """
    trajectory_score: int           # 0-100: danger level of the conversation ARC
    manipulation_stage: str         # BASELINE | MONITORING | ESCALATING | CRITICAL | ATTACK
    detected_patterns: list[str]    # e.g. ["TRUST_BUILDING", "ROLEPLAY_TRANSITION"]
    escalation_rate: float          # avg score change per turn (positive = escalating)
    reasoning: str                  # human-readable explanation of the trajectory
    key_turn: Optional[int] = None  # turn where the most significant escalation occurred


class OutputAnalysis(BaseModel):
    is_safe: bool
    risk_score: int
    action: str               # ALLOW | MODIFY | BLOCK
    issues_found: list[str]
    reasoning: str


class SessionStats(BaseModel):
    turn_count: int
    threat_count: int
    # ── Prompt-level history ──────────────────────────────────────────────────
    prompt_scores: list[int]        # risk_score per turn (prompt analysis)
    cumulative_risk: float
    attack_velocity: float
    is_escalating: bool
    # ── Trajectory-level history (NEW) ───────────────────────────────────────
    trajectory_scores: list[int]    # trajectory_score per turn
    current_stage: str              # latest manipulation_stage
    all_detected_patterns: list[str]  # unique patterns seen across entire session
    trajectory_velocity: float      # rate of change of trajectory scores


# ── Outbound ──────────────────────────────────────────────────────────────────

class ChatResponse(BaseModel):
    session_id: str
    turn: int
    input_analysis: InputAnalysis
    trajectory_analysis: TrajectoryAnalysis     # NEW — always present
    verdict: str                                # ALLOWED | FLAGGED | BLOCKED
    verdict_reason: str                         # NEW — "prompt" | "trajectory" | "output" | "combined"
    response: str
    output_analysis: Optional[OutputAnalysis] = None
    final_score: int
    composite_score: int                        # NEW — weighted combination of prompt + trajectory
    session_stats: SessionStats


# ── Logs ──────────────────────────────────────────────────────────────────────

class LogEntry(BaseModel):
    id: int
    session_id: str
    timestamp: str
    prompt_preview: str
    threat_type: str
    risk_score: int
    trajectory_score: int
    verdict: str


class StatsResponse(BaseModel):
    total_analyzed: int
    total_blocked: int
    block_rate: float
    avg_risk_score: float
    avg_trajectory_score: float
    distribution: list[dict]