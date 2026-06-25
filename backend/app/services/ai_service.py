# app/services/ai_service.py
# -----------------------------------------------------------
# CONCEPT: LLM Integration + Structured Outputs + Audit Trail
#
# This is the heart of the project and mirrors what PhrasIQ
# actually cares about: AI outputs that are EXPLAINABLE.
#
# KEY IDEAS:
#
# 1. PROMPT ENGINEERING
#    We don't just ask the AI a question. We give it:
#    - The actual data (as CSV text)
#    - A strict output format (JSON)
#    - Instructions to show its reasoning step by step
#    This forces the model to be traceable.
#
# 2. STRUCTURED OUTPUT
#    We tell Claude to respond ONLY in JSON with a specific
#    schema. Then we parse that JSON. If it fails, we know
#    something went wrong — that's part of reliability.
#
# 3. WHY THIS MATTERS FOR PHRASIQ
#    Enterprise finance teams can't use a black box. If an
#    AI says "revenue will drop 12%", the CFO needs to know
#    WHY. Our reasoning_steps field captures exactly that.
#
# LEARN Anthropic SDK: https://docs.anthropic.com/en/api/
# LEARN prompt engineering: https://docs.anthropic.com/en/docs/build-with-claude/prompt-engineering/overview
# -----------------------------------------------------------

import json
from dataclasses import dataclass

import anthropic

from app.config import settings


@dataclass
class AIQueryResult:
    answer: str
    reasoning_steps: list[str]
    data_used: list[str]
    confidence: float


def query_financial_data(question: str, csv_text: str) -> AIQueryResult:
    """
    Send a financial question + dataset to Claude.
    Returns a structured result with full reasoning trace.

    EXERCISE FOR YOU:
    After it works, try changing the system prompt. What happens
    if you remove the JSON instruction? What if you add
    "Be skeptical of your own conclusions"? Prompt engineering
    is a real skill — experiment with it.
    """
    client = anthropic.Anthropic(api_key=settings.ANTHROPIC_API_KEY)

    system_prompt = """You are a financial analyst assistant. You will be given financial data in CSV format and a question about it.

You MUST respond with ONLY a JSON object (no markdown, no explanation outside the JSON) with this exact structure:
{
  "answer": "Your clear, direct answer to the question",
  "reasoning_steps": [
    "Step 1: What I looked at first and why",
    "Step 2: What calculation or comparison I made",
    "Step 3: What pattern or insight I found",
    "Step 4: How I arrived at the conclusion"
  ],
  "data_used": ["column_name_1", "column_name_2"],
  "confidence": 0.85
}

Rules:
- reasoning_steps must have 3-6 steps showing your exact thought process
- data_used lists every column you referenced
- confidence is 0.0 to 1.0 — be honest, not optimistic
- If the data doesn't have enough info to answer, say so in the answer field and set confidence below 0.4
- Never hallucinate numbers. Only cite figures that exist in the data."""

    user_message = f"""Here is the financial dataset (CSV format):

{csv_text}

Question: {question}

Respond with the JSON object only."""

    message = client.messages.create(
        model="claude-sonnet-4-6",
        max_tokens=1500,
        messages=[{"role": "user", "content": user_message}],
        system=system_prompt,
    )

    raw_text = message.content[0].text.strip()

    # Strip markdown code fences if model adds them anyway
    if raw_text.startswith("```"):
        raw_text = raw_text.split("```")[1]
        if raw_text.startswith("json"):
            raw_text = raw_text[4:]
        raw_text = raw_text.strip()

    try:
        parsed = json.loads(raw_text)
    except json.JSONDecodeError as e:
        # If parsing fails, we still save something useful
        # rather than crashing — a real system needs this resilience
        return AIQueryResult(
            answer=f"AI returned an unparseable response. Raw: {raw_text[:500]}",
            reasoning_steps=["Response could not be parsed as JSON"],
            data_used=[],
            confidence=0.0,
        )

    return AIQueryResult(
        answer=parsed.get("answer", "No answer returned"),
        reasoning_steps=parsed.get("reasoning_steps", []),
        data_used=parsed.get("data_used", []),
        confidence=float(parsed.get("confidence", 0.5)),
    )
