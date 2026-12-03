import pytest
from httpx import AsyncClient
from unittest.mock import AsyncMock
from backend.app.services.ai_service import SafetyPolicy, MockAIProvider, EMERGENCY_RESPONSE, ai_service


def test_safety_emergency_guardrails():
    emergency_msg = "I am having severe chest pain and cannot breathe"
    result = SafetyPolicy.check_emergency(emergency_msg)
    assert result is not None
    assert "EMERGENCY WARNING" in result

    safe_msg = "What is the recommended timing for taking Metformin?"
    safe_result = SafetyPolicy.check_emergency(safe_msg)
    assert safe_result is None


def test_disclaimer_application():
    text = "Metformin helps lower blood glucose."
    guarded = SafetyPolicy.apply_guardrails(text)
    assert "Important Medical Disclaimer" in guarded


@pytest.mark.asyncio
async def test_mock_ai_provider():
    provider = MockAIProvider()
    resp = await provider.answer_question("Can you explain Metformin 500 mg?")
    assert "Metformin" in resp
    assert "Important Medical Disclaimer" in resp


@pytest.mark.asyncio
async def test_assistant_chat_endpoint(client: AsyncClient, db_session):
    login_res = await client.post("/api/v1/auth/login", json={
        "email": "anil.kumar@example.com",
        "password": "password123"
    })
    token = login_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Ask standard question
    res = await client.post(
        "/api/v1/assistant/chat",
        json={"content": "What are common side effects of my prescribed medicines?"},
        headers=headers
    )
    assert res.status_code == 200
    data = res.json()
    assert data["role"] == "assistant"
    assert "side effect" in data["content"].lower()

    # Ask emergency symptom question -> must yield immediate emergency warning
    emer_res = await client.post(
        "/api/v1/assistant/chat",
        json={"content": "I have sudden severe chest pain and numbness in my left arm"},
        headers=headers
    )
    assert emer_res.status_code == 200
    assert "EMERGENCY WARNING" in emer_res.json()["content"]


@pytest.mark.asyncio
async def test_conversation_endpoint_passes_previous_messages_as_context(
    client: AsyncClient, monkeypatch
):
    login_res = await client.post("/api/v1/auth/login", json={
        "email": "anil.kumar@example.com",
        "password": "Patient@123"
    })
    token = login_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    answer_question = AsyncMock(side_effect=["First answer", "Second answer"])
    monkeypatch.setattr(ai_service, "answer_question", answer_question)

    conversation_res = await client.post(
        "/api/v1/assistant/conversations",
        headers=headers,
    )
    conversation_id = conversation_res.json()["id"]

    for question in ("Tell me about Metformin", "What are its side effects?"):
        response = await client.post(
            f"/api/v1/assistant/conversations/{conversation_id}/messages",
            json={"content": question},
            headers=headers,
        )
        assert response.status_code == 200

    second_context = answer_question.call_args_list[1].kwargs["context"]
    assert "user: Tell me about Metformin" in second_context
    assert "assistant: First answer" in second_context

    conversations_res = await client.get(
        "/api/v1/assistant/conversations",
        headers=headers,
    )
    assert conversations_res.status_code == 200
    assert len(conversations_res.json()[0]["messages"]) == 5
