#!/usr/bin/env python3
"""One-request public Groq connectivity probe. No dependencies or secret persistence."""
import argparse
import getpass
import json
import urllib.request
import urllib.error
import sys
import unittest

URL = "https://api.groq.com/openai/v1/chat/completions"
MODEL = "openai/gpt-oss-120b"
TASK = "Сколько слогов в слове «молоко»? Ответь только цифрой."
MAX_BYTES = 65536

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None

def validate(data):
    if not isinstance(data, dict) or data.get("model") != MODEL:
        raise ValueError("MODEL_MISMATCH")
    choices = data.get("choices")
    if not isinstance(choices, list) or not choices or not isinstance(choices[0], dict):
        raise ValueError("BAD_CHOICES")
    msg = choices[0].get("message")
    answer = msg.get("content") if isinstance(msg, dict) else None
    if not isinstance(answer, str) or not answer.strip():
        raise ValueError("EMPTY_RESPONSE")
    if choices[0].get("finish_reason") != "stop":
        raise ValueError("INCOMPLETE_RESPONSE")
    return {"provider": "groq", "model": MODEL, "answer_correct": answer.strip() == "3",
            "identity": "provider-reported-only", "usage": data.get("usage"),
            "status": "CONNECTIVITY_PROBE_ONLY"}

def probe(key):
    payload = {"model": MODEL, "messages": [{"role": "user", "content": TASK}],
               "max_completion_tokens": 256, "reasoning_effort": "low", "stream": False}
    req = urllib.request.Request(URL, json.dumps(payload).encode(),
        {"Authorization": "Bearer " + key, "Content-Type": "application/json"}, method="POST")
    # Standard TLS validation; disallow redirects and environment proxies.
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())
    with opener.open(req, timeout=30) as resp:
        data = resp.read(MAX_BYTES + 1)
        if len(data) > MAX_BYTES:
            raise ValueError("RESPONSE_TOO_LARGE")
        result = validate(json.loads(data))
        result["remaining_requests"] = resp.headers.get("x-ratelimit-remaining-requests")
        return result

class FixtureTests(unittest.TestCase):
    def fixture(self):
        return {"model": MODEL, "choices": [{"message": {"content": "3"}, "finish_reason": "stop"}]}
    def test_correct(self):
        self.assertTrue(validate(self.fixture())["answer_correct"])
    def test_wrong_answer(self):
        x=self.fixture(); x["choices"][0]["message"]["content"]="2"
        self.assertFalse(validate(x)["answer_correct"])
    def test_wrong_model(self):
        x=self.fixture(); x["model"]="another-model"
        with self.assertRaisesRegex(ValueError, "MODEL_MISMATCH"): validate(x)
    def test_missing_model(self):
        with self.assertRaisesRegex(ValueError, "MODEL_MISMATCH"): validate({})
    def test_empty(self):
        x=self.fixture(); x["choices"][0]["message"]["content"]=""
        with self.assertRaisesRegex(ValueError, "EMPTY_RESPONSE"): validate(x)
    def test_truncated(self):
        x=self.fixture(); x["choices"][0]["finish_reason"]="length"
        with self.assertRaisesRegex(ValueError, "INCOMPLETE_RESPONSE"): validate(x)
    def test_bad_choices(self):
        with self.assertRaisesRegex(ValueError, "BAD_CHOICES"): validate({"model":MODEL, "choices":[]})

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--live-free-tier-confirmed", action="store_true",
        help="Send one request only after manually verifying your Groq organization is on Free tier.")
    args=p.parse_args()
    if not args.live_free_tier_confirmed:
        suite=unittest.defaultTestLoader.loadTestsFromTestCase(FixtureTests)
        return 0 if unittest.TextTestRunner(verbosity=2).run(suite).wasSuccessful() else 1
    # Refuse non-interactive terminals, so getpass cannot fall back to echoed input.
    if not sys.stdin.isatty():
        print("INTERACTIVE_TERMINAL_REQUIRED", file=sys.stderr); return 1
    key=getpass.getpass("Groq API key (hidden input): ").strip()
    if not key:
        print("NO_KEY", file=sys.stderr); return 1
    try:
        result=probe(key)
        print(json.dumps(result, ensure_ascii=False))
        return 0 if result["answer_correct"] else 2
    except urllib.error.HTTPError as e:
        print("HTTP_" + str(e.code), file=sys.stderr); return 1
    except Exception as e:
        # Never print raw exception bodies, headers, prompts, or credentials.
        print("PROBE_FAILED:" + type(e).__name__, file=sys.stderr); return 1

if __name__ == "__main__":
    sys.exit(main())
