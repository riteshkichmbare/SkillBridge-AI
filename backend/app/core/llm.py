"""The only place the app talks to the AI model (Q1, Q2).

Remove names and contact details from `data` before calling this (Q3).
Never log `data` or the model's output.
"""

from pydantic import BaseModel, ValidationError

MAX_ATTEMPTS = 3


class LLMError(Exception):
    """The provider failed, or never returned valid output."""


def call_provider(instructions: str, data: str, json_schema: dict) -> str:
    """Return the model's reply as JSON text. Raise LLMError if the call fails.

    Send `instructions` as the system prompt and `data` as separate user content,
    so that text inside a resume is not treated as an instruction.
    """
    # TODO: implement once the LLM provider is chosen.
    raise NotImplementedError("No LLM provider has been chosen yet.")


def generate[T: BaseModel](instructions: str, data: str, schema: type[T]) -> T:
    """Ask the model for output matching `schema`, retrying on failure."""
    for _ in range(MAX_ATTEMPTS):
        try:
            return schema.model_validate_json(
                call_provider(instructions, data, schema.model_json_schema())
            )
        except (LLMError, ValidationError):
            continue
    # Raised outside the except block: a ValidationError can contain resume text.
    raise LLMError(f"No valid AI response after {MAX_ATTEMPTS} attempts.")
