import ipaddress
import socket
import threading
from contextvars import ContextVar
from dataclasses import dataclass, field
from types import SimpleNamespace
from typing import Any, Optional
from urllib.parse import urlsplit

import httpx


PROVIDER_BASE_URLS = {
    "openai": "https://api.openai.com/v1",
    "anthropic": "https://api.anthropic.com/v1",
    "qwen": "https://dashscope-intl.aliyuncs.com/compatible-mode/v1",
    "openrouter": "https://openrouter.ai/api/v1",
}
SUPPORTED_PROVIDERS = {*PROVIDER_BASE_URLS, "gemini", "openai_compatible"}


class AIProviderRequestError(RuntimeError):
    pass


@dataclass
class AIRequestContext:
    provider: str
    model: str
    api_key: str = field(repr=False)
    base_url: Optional[str] = None
    prompt_tokens: int = 0
    completion_tokens: int = 0
    cost_usd: Optional[float] = 0.0
    usage_records: int = 0
    cost_sources: set[str] = field(default_factory=set, repr=False)
    _lock: threading.Lock = field(default_factory=threading.Lock, repr=False)

    def record_usage(
        self,
        prompt_tokens: int,
        completion_tokens: int,
        actual_cost_usd: Optional[float] = None,
    ) -> None:
        prompt_tokens = max(0, int(prompt_tokens or 0))
        completion_tokens = max(0, int(completion_tokens or 0))
        estimated = estimate_model_cost(
            self.provider,
            self.model,
            prompt_tokens,
            completion_tokens,
        )
        cost = actual_cost_usd if actual_cost_usd is not None else estimated
        with self._lock:
            self.usage_records += 1
            self.prompt_tokens += prompt_tokens
            self.completion_tokens += completion_tokens
            if cost is None:
                self.cost_usd = None
            elif self.cost_usd is not None:
                self.cost_usd += max(0.0, float(cost))
            if cost is not None:
                self.cost_sources.add("provider" if actual_cost_usd is not None else "estimate")

    def record_unavailable_usage(self) -> None:
        with self._lock:
            self.usage_records += 1
            self.cost_usd = None

    def usage(self) -> dict[str, Any]:
        with self._lock:
            cost = self.cost_usd
            if self.usage_records == 0:
                cost_basis = "not_applicable"
            elif cost is None:
                cost_basis = "unavailable"
            elif self.cost_sources == {"provider"}:
                cost_basis = "provider"
            else:
                cost_basis = "estimate"
            return {
                "provider": self.provider,
                "model": self.model,
                "prompt_tokens": self.prompt_tokens,
                "completion_tokens": self.completion_tokens,
                "total_tokens": self.prompt_tokens + self.completion_tokens,
                "cost_usd": round(cost, 8) if cost is not None else None,
                "cost_basis": cost_basis,
            }


_request_context: ContextVar[Optional[AIRequestContext]] = ContextVar(
    "ai_request_context",
    default=None,
)


def current_ai_request() -> Optional[AIRequestContext]:
    return _request_context.get()


def set_ai_request(context: AIRequestContext):
    return _request_context.set(context)


def reset_ai_request(token) -> None:
    _request_context.reset(token)


def create_ai_request(
    provider: str,
    model: str,
    api_key: str,
    base_url: Optional[str] = None,
) -> AIRequestContext:
    provider = (provider or "").strip().lower()
    model = (model or "").strip()
    api_key = (api_key or "").strip()
    if provider not in SUPPORTED_PROVIDERS:
        raise ValueError("Select a supported AI provider.")
    if not model or len(model) > 200:
        raise ValueError("Enter a valid model ID.")
    if not api_key or len(api_key) > 4096:
        raise ValueError("Enter a valid API key.")

    if provider == "openai_compatible":
        base_url = validate_public_https_base_url(base_url)
    elif provider == "qwen":
        base_url = (
            validate_public_https_base_url(base_url)
            if base_url
            else PROVIDER_BASE_URLS["qwen"]
        )
    else:
        base_url = PROVIDER_BASE_URLS.get(provider)

    return AIRequestContext(
        provider=provider,
        model=model,
        api_key=api_key,
        base_url=base_url,
    )


def validate_public_https_base_url(value: Optional[str]) -> str:
    candidate = (value or "").strip()
    parsed = urlsplit(candidate)
    if (
        parsed.scheme != "https"
        or not parsed.hostname
        or parsed.username
        or parsed.password
        or parsed.query
        or parsed.fragment
    ):
        raise ValueError("Enter a public HTTPS API base URL without credentials or query parameters.")

    hostname = parsed.hostname.rstrip(".").lower()
    if hostname in {"localhost"} or hostname.endswith((".localhost", ".local", ".internal")):
        raise ValueError("Private and local API endpoints are not allowed.")

    try:
        literal_ip = ipaddress.ip_address(hostname)
        addresses = [literal_ip]
    except ValueError:
        try:
            addresses = [
                ipaddress.ip_address(result[4][0])
                for result in socket.getaddrinfo(hostname, parsed.port or 443, type=socket.SOCK_STREAM)
            ]
        except OSError as exc:
            raise ValueError("The API host could not be resolved.") from exc

    if not addresses or any(not address.is_global for address in addresses):
        raise ValueError("Private and non-public API endpoints are not allowed.")

    return candidate.rstrip("/")


class OpenAICompatibleModels:
    def __init__(self, request: AIRequestContext):
        self._request = request

    def generate_content(self, model: str, contents: Any, config: Any = None):
        if self._request.provider == "anthropic":
            return self._generate_anthropic(model, contents, config)
        return self._generate_openai_compatible(model, contents, config)

    def _generate_openai_compatible(self, model: str, contents: Any, config: Any):
        base_url = self._request.base_url or PROVIDER_BASE_URLS.get(self._request.provider)
        if not base_url:
            raise AIProviderRequestError("The selected provider has no configured API endpoint.")
        if self._request.provider in {"openai_compatible", "qwen"}:
            base_url = validate_public_https_base_url(base_url)
        prompt = _contents_to_text(contents)
        system_instruction = getattr(config, "system_instruction", None)
        messages = []
        if system_instruction:
            messages.append({"role": "system", "content": str(system_instruction)})
        messages.append({"role": "user", "content": prompt})

        payload = {
            "model": model,
            "messages": messages,
            "temperature": getattr(config, "temperature", None) if config else None,
            "max_tokens": getattr(config, "max_output_tokens", None) if config else None,
        }
        payload = {key: value for key, value in payload.items() if value is not None}
        if getattr(config, "response_mime_type", None) == "application/json":
            payload["response_format"] = {"type": "json_object"}
        if self._request.provider == "openrouter":
            payload["usage"] = {"include": True}

        headers = {"Authorization": f"Bearer {self._request.api_key}"}
        if self._request.provider == "openrouter":
            headers["HTTP-Referer"] = "https://ai-drive-assistant.duckdns.org"
            headers["X-Title"] = "AI Drive Assistant"
        response_data = _post_json(
            f"{base_url.rstrip('/')}/chat/completions",
            headers,
            payload,
            self._request.provider,
        )
        choices = response_data.get("choices") or []
        message = choices[0].get("message") if choices else {}
        text = (message or {}).get("content") or ""
        if not text:
            raise AIProviderRequestError(
                f"The {self._request.provider} API returned no text content."
            )
        usage = response_data.get("usage") or {}
        usage_available = "prompt_tokens" in usage and "completion_tokens" in usage
        prompt_tokens = usage.get("prompt_tokens", 0)
        completion_tokens = usage.get("completion_tokens", 0)
        total_tokens = usage.get("total_tokens", prompt_tokens + completion_tokens)
        normalized_usage = SimpleNamespace(
            prompt_token_count=prompt_tokens,
            candidates_token_count=completion_tokens,
            total_token_count=total_tokens,
        )
        actual_cost = usage.get("cost")
        return SimpleNamespace(
            text=text,
            usage_metadata=normalized_usage if usage_available else None,
            actual_cost_usd=actual_cost,
        )

    def _generate_anthropic(self, model: str, contents: Any, config: Any):
        base_url = self._request.base_url or PROVIDER_BASE_URLS["anthropic"]
        prompt = _contents_to_text(contents)
        system_instruction = getattr(config, "system_instruction", None) if config else None
        if getattr(config, "response_mime_type", None) == "application/json":
            json_instruction = "Return only a valid JSON value without markdown fences."
            system_instruction = f"{system_instruction}\n\n{json_instruction}" if system_instruction else json_instruction
        payload = {
            "model": model,
            "max_tokens": getattr(config, "max_output_tokens", None) if config else None,
            "temperature": getattr(config, "temperature", None) if config else None,
            "system": str(system_instruction) if system_instruction else None,
            "messages": [{"role": "user", "content": prompt}],
        }
        payload = {key: value for key, value in payload.items() if value is not None}
        response_data = _post_json(
            f"{base_url.rstrip('/')}/messages",
            {
                "x-api-key": self._request.api_key,
                "anthropic-version": "2023-06-01",
            },
            payload,
            self._request.provider,
        )
        blocks = response_data.get("content") or []
        text = "\n".join(block.get("text", "") for block in blocks if block.get("type") == "text")
        if not text:
            raise AIProviderRequestError(
                f"The {self._request.provider} API returned no text content."
            )
        usage = response_data.get("usage") or {}
        usage_available = "input_tokens" in usage and "output_tokens" in usage
        prompt_tokens = usage.get("input_tokens", 0)
        completion_tokens = usage.get("output_tokens", 0)
        return SimpleNamespace(
            text=text,
            usage_metadata=SimpleNamespace(
                prompt_token_count=prompt_tokens,
                candidates_token_count=completion_tokens,
                total_token_count=prompt_tokens + completion_tokens,
            ) if usage_available else None,
            actual_cost_usd=None,
        )


def _contents_to_text(contents: Any) -> str:
    if isinstance(contents, str):
        return contents
    if isinstance(contents, (list, tuple)):
        return "\n".join(str(part) for part in contents)
    return str(contents)


def _post_json(url: str, headers: dict[str, str], payload: dict[str, Any], provider: str):
    try:
        with httpx.Client(timeout=60.0, follow_redirects=False) as client:
            response = client.post(url, headers=headers, json=payload)
    except httpx.RequestError as exc:
        raise AIProviderRequestError(f"Could not connect to the {provider} API.") from exc

    if not response.is_success:
        if response.status_code in {401, 403}:
            raise AIProviderRequestError(
                f"The {provider} API rejected the key or access. Check the key and account permissions."
            )
        if response.status_code == 429:
            raise AIProviderRequestError(
                f"The {provider} API rate limit or account quota was reached."
            )
        raise AIProviderRequestError(
            f"The {provider} API request failed with status {response.status_code}."
        )
    try:
        return response.json()
    except ValueError as exc:
        raise AIProviderRequestError(f"The {provider} API returned an invalid response.") from exc


def record_provider_response(request: AIRequestContext, response: Any) -> None:
    usage = getattr(response, "usage_metadata", None)
    if not usage:
        request.record_unavailable_usage()
        return
    prompt_tokens = getattr(usage, "prompt_token_count", 0) if usage else 0
    completion_tokens = getattr(usage, "candidates_token_count", 0) if usage else 0
    request.record_usage(
        prompt_tokens,
        completion_tokens,
        actual_cost_usd=getattr(response, "actual_cost_usd", None),
    )


def estimate_model_cost(
    provider: str,
    model: str,
    prompt_tokens: int,
    completion_tokens: int,
) -> Optional[float]:
    model_id = model.lower().split("/")[-1]
    rates_per_million = {
        ("gemini", "gemini-2.5-flash"): (0.30, 2.50),
        ("openai", "gpt-4.1-mini"): (0.40, 1.60),
        ("anthropic", "claude-sonnet-4-6"): (3.00, 15.00),
    }
    rates = rates_per_million.get((provider, model_id))
    if rates is None:
        return None
    input_rate, output_rate = rates
    return (prompt_tokens * input_rate + completion_tokens * output_rate) / 1_000_000
