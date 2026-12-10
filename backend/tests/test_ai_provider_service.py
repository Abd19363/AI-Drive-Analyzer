import unittest
from types import SimpleNamespace
from unittest.mock import patch

from app.services import ai_provider_service as provider_service


class AIProviderServiceTests(unittest.TestCase):
    def test_openai_compatible_response_records_tokens_and_estimated_cost(self):
        request = provider_service.create_ai_request(
            "openai",
            "gpt-4.1-mini",
            "test-api-key",
        )
        response_data = {
            "choices": [{"message": {"content": "Test answer"}}],
            "usage": {
                "prompt_tokens": 100,
                "completion_tokens": 20,
                "total_tokens": 120,
            },
        }

        with patch.object(provider_service, "_post_json", return_value=response_data) as post:
            response = provider_service.OpenAICompatibleModels(request).generate_content(
                request.model,
                "Test question",
            )

        provider_service.record_provider_response(request, response)
        usage = request.usage()

        self.assertEqual(response.text, "Test answer")
        self.assertEqual(usage["total_tokens"], 120)
        self.assertEqual(usage["cost_basis"], "estimate")
        self.assertAlmostEqual(usage["cost_usd"], 0.000072)
        self.assertEqual(post.call_args.args[1]["Authorization"], "Bearer test-api-key")
        self.assertNotIn("test-api-key", repr(request))

    def test_openrouter_prefers_provider_reported_cost(self):
        request = provider_service.create_ai_request(
            "openrouter",
            "provider/model",
            "test-api-key",
        )
        response_data = {
            "choices": [{"message": {"content": "Test answer"}}],
            "usage": {
                "prompt_tokens": 10,
                "completion_tokens": 5,
                "total_tokens": 15,
                "cost": 0.00042,
            },
        }

        with patch.object(provider_service, "_post_json", return_value=response_data):
            response = provider_service.OpenAICompatibleModels(request).generate_content(
                request.model,
                "Test question",
            )

        provider_service.record_provider_response(request, response)
        usage = request.usage()

        self.assertEqual(usage["cost_basis"], "provider")
        self.assertEqual(usage["cost_usd"], 0.00042)

    def test_anthropic_usage_is_normalized_and_estimated(self):
        request = provider_service.create_ai_request(
            "anthropic",
            "claude-sonnet-4-6",
            "test-api-key",
        )
        response_data = {
            "content": [{"type": "text", "text": "Test answer"}],
            "usage": {"input_tokens": 10, "output_tokens": 5},
        }

        with patch.object(provider_service, "_post_json", return_value=response_data) as post:
            response = provider_service.OpenAICompatibleModels(request).generate_content(
                request.model,
                "Test question",
            )

        provider_service.record_provider_response(request, response)
        usage = request.usage()

        self.assertEqual(response.text, "Test answer")
        self.assertEqual(usage["total_tokens"], 15)
        self.assertEqual(usage["cost_basis"], "estimate")
        self.assertAlmostEqual(usage["cost_usd"], 0.000105)
        self.assertEqual(post.call_args.args[1]["x-api-key"], "test-api-key")

    def test_missing_usage_and_unknown_model_have_unavailable_cost(self):
        request = provider_service.create_ai_request(
            "openai",
            "unknown-model",
            "test-api-key",
        )
        response = SimpleNamespace(
            text="Test answer",
            usage_metadata=None,
            actual_cost_usd=None,
        )

        provider_service.record_provider_response(request, response)

        self.assertIsNone(request.usage()["cost_usd"])
        self.assertEqual(request.usage()["cost_basis"], "unavailable")

    def test_custom_endpoints_must_be_public_https(self):
        for endpoint in (
            "http://example.com/v1",
            "https://localhost/v1",
            "https://127.0.0.1/v1",
        ):
            with self.subTest(endpoint=endpoint):
                with self.assertRaises(ValueError):
                    provider_service.validate_public_https_base_url(endpoint)

    def test_provider_errors_do_not_include_response_body_or_api_key(self):
        class RejectedResponse:
            is_success = False
            status_code = 401

            def __str__(self):
                return "sensitive response content"

        class FakeClient:
            def __enter__(self):
                return self

            def __exit__(self, *_args):
                return False

            def post(self, *_args, **_kwargs):
                return RejectedResponse()

        with patch.object(provider_service.httpx, "Client", return_value=FakeClient()):
            with self.assertRaises(provider_service.AIProviderRequestError) as raised:
                provider_service._post_json(
                    "https://api.example.com/v1/chat/completions",
                    {"Authorization": "Bearer sensitive-api-key"},
                    {},
                    "openai",
                )

        self.assertNotIn("sensitive-api-key", str(raised.exception))
        self.assertNotIn("sensitive response content", str(raised.exception))


if __name__ == "__main__":
    unittest.main()
