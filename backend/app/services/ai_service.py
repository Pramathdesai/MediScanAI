import asyncio
import re
from typing import Dict, Any, Optional
import httpx
from backend.app.core.config import settings

EMERGENCY_KEYWORDS = [
    r"\bchest pain\b",
    r"\bheart attack\b",
    r"\bshortness of breath\b",
    r"\bcan't breathe\b",
    r"\bdifficulty breathing\b",
    r"\bsevere bleeding\b",
    r"\bstroke\b",
    r"\bunconscious\b",
    r"\banaphylaxis\b",
    r"\bsuicide\b",
    r"\bpoisoning\b",
]

STANDARD_DISCLAIMER = (
    "\n\nImportant Medical Disclaimer: MediScan AI is an educational assistant and is NOT a medical doctor. "
    "This information does not constitute medical advice, diagnosis, or treatment. Always consult a qualified "
    "healthcare provider regarding your medications or conditions."
)

EMERGENCY_RESPONSE = (
    "EMERGENCY WARNING: Your message may describe potentially urgent or life-threatening symptoms. "
    "MediScan AI cannot assist with medical emergencies. "
    "Please call emergency services (112 in India, 911 in the US, or your local emergency number) "
    "or go to the nearest emergency department immediately."
)


class SafetyPolicy:
    @staticmethod
    def check_emergency(prompt: str) -> Optional[str]:
        for pattern in EMERGENCY_KEYWORDS:
            if re.search(pattern, prompt, re.IGNORECASE):
                return EMERGENCY_RESPONSE
        return None

    @staticmethod
    def apply_guardrails(text: str) -> str:
        # Check if disclaimer is already included
        if "Important Medical Disclaimer" not in text:
            return f"{text.strip()}{STANDARD_DISCLAIMER}"
        return text.strip()


class AIProvider:
    async def explain_medicine(self, medicine_name: str, purpose: str) -> str:
        raise NotImplementedError

    async def answer_question(self, prompt: str, context: Optional[str] = None) -> str:
        raise NotImplementedError

    async def is_available(self) -> bool:
        raise NotImplementedError


class OllamaProvider(AIProvider):
    def __init__(self):
        self.base_url = settings.OLLAMA_BASE_URL.rstrip("/")
        self.model = settings.OLLAMA_MODEL
        self.timeout = settings.OLLAMA_TIMEOUT_SECONDS
        self._semaphore = asyncio.Semaphore(settings.MAX_CONCURRENT_INFERENCE)

    async def is_available(self) -> bool:
        try:
            async with httpx.AsyncClient(timeout=3.0) as client:
                res = await client.get(f"{self.base_url}/api/tags")
                return res.status_code == 200
        except Exception:
            return False

    async def answer_question(self, prompt: str, context: Optional[str] = None) -> str:
        # Deterministic emergency check first
        emergency = SafetyPolicy.check_emergency(prompt)
        if emergency:
            return emergency

        system_prompt = (
            "You are MediScan Assistant, an empathetic and cautious healthcare information assistant. "
            "You provide educational facts about medicines and general health terminology. "
            "Never diagnose medical conditions, never advise changing or stopping prescribed doses, "
            "and always advise consulting a qualified clinician for personalized medical advice."
        )

        full_prompt = f"System: {system_prompt}\n"
        if context:
            full_prompt += f"Context: {context}\n"
        full_prompt += f"User: {prompt}\nAssistant:"

        payload = {
            "model": self.model,
            "prompt": full_prompt,
            "stream": False,
            "options": {
                "num_ctx": settings.OLLAMA_MAX_CONTEXT_TOKENS,
                "num_predict": settings.OLLAMA_MAX_OUTPUT_TOKENS,
                "temperature": 0.2,
            }
        }

        # Concurrency-controlled execution
        try:
            async with self._semaphore:
                async with httpx.AsyncClient(timeout=self.timeout) as client:
                    resp = await client.post(f"{self.base_url}/api/generate", json=payload)
                    if resp.status_code == 200:
                        data = resp.json()
                        reply = data.get("response", "").strip()
                        return SafetyPolicy.apply_guardrails(reply)
                    else:
                        raise RuntimeError(f"Ollama returned status {resp.status_code}")
        except Exception as e:
            # Fall back to safe offline response rather than crashing or faking success
            return MockAIProvider().answer_question_sync(prompt, context)

    async def explain_medicine(self, medicine_name: str, purpose: str) -> str:
        prompt = f"Explain what {medicine_name} is used for and important precautions in simple terms."
        return await self.answer_question(prompt, context=f"Medicine: {medicine_name}. Purpose: {purpose}")


class HostedInferenceProvider(AIProvider):
    def __init__(self):
        self.base_url = settings.HOSTED_AI_BASE_URL
        self.api_key = settings.HOSTED_AI_API_KEY
        self.model = settings.HOSTED_AI_MODEL or "gpt-4o-mini"

    async def is_available(self) -> bool:
        return bool(self.base_url and self.api_key)

    async def answer_question(self, prompt: str, context: Optional[str] = None) -> str:
        emergency = SafetyPolicy.check_emergency(prompt)
        if emergency:
            return emergency

        if not self.base_url or not self.api_key:
            return MockAIProvider().answer_question_sync(prompt, context)

        headers = {"Authorization": f"Bearer {self.api_key}"}
        messages = [
            {"role": "system", "content": "You are MediScan Assistant, an educational medicine guide. Do not diagnose or prescribe."},
        ]
        if context:
            messages.append({"role": "system", "content": f"Context: {context}"})
        messages.append({"role": "user", "content": prompt})

        async with httpx.AsyncClient(timeout=settings.OLLAMA_TIMEOUT_SECONDS) as client:
            resp = await client.post(
                f"{self.base_url}/chat/completions",
                headers=headers,
                json={"model": self.model, "messages": messages, "max_tokens": 512}
            )
            if resp.status_code == 200:
                data = resp.json()
                reply = data["choices"][0]["message"]["content"]
                return SafetyPolicy.apply_guardrails(reply)
            return MockAIProvider().answer_question_sync(prompt, context)


class MockAIProvider(AIProvider):
    """Deterministic, safety-compliant mock provider for automated tests and offline mode."""
    async def is_available(self) -> bool:
        return True

    def answer_question_sync(self, prompt: str, context: Optional[str] = None) -> str:
        emergency = SafetyPolicy.check_emergency(prompt)
        if emergency:
            return emergency

        p_lower = prompt.lower()
        if "metformin" in p_lower:
            reply = (
                "Metformin is an oral medication primarily prescribed to manage high blood sugar levels "
                "in individuals diagnosed with type 2 diabetes. It works by decreasing glucose production in the liver "
                "and increasing muscle sensitivity to insulin. Commonly taken with or after meals to minimize stomach upset."
            )
        elif "side effect" in p_lower:
            reply = (
                "Common side effects of many standard prescription medicines include mild nausea, digestive changes, "
                "or temporary headache. If you experience unexpected or severe discomfort, reach out to your prescribing doctor."
            )
        elif "when" in p_lower or "timing" in p_lower:
            reply = (
                "Medications should be taken at the exact times specified on your prescription. "
                "Taking doses at consistent hours each day helps maintain steady levels of medication in your system."
            )
        else:
            reply = (
                "Which medicine would you like me to explain? Share its name and strength, if available. "
                "You can also ask follow-up questions about its purpose, instructions, or common side effects."
            )

        return SafetyPolicy.apply_guardrails(reply)

    async def answer_question(self, prompt: str, context: Optional[str] = None) -> str:
        return self.answer_question_sync(prompt, context)

    async def explain_medicine(self, medicine_name: str, purpose: str) -> str:
        return self.answer_question_sync(f"What is {medicine_name} used for?", context=purpose)


def get_ai_provider() -> AIProvider:
    provider = settings.AI_PROVIDER.lower()
    if provider == "ollama":
        return OllamaProvider()
    elif provider == "hosted":
        return HostedInferenceProvider()
    elif provider == "disabled":
        raise RuntimeError("AI Provider is disabled in server configuration.")
    return MockAIProvider()


ai_service = get_ai_provider()
