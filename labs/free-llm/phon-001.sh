#!/usr/bin/env bash
# One public, bounded lesson. No secrets saved or passed in process arguments.
set -euo pipefail
set +x
[[ -t 0 ]] || { echo "Interactive terminal required"; exit 1; }
command -v curl >/dev/null || { echo "curl required"; exit 1; }
read -r -p "Groq Free plan verified? Type FREE: " plan
[[ "$plan" == FREE ]] || { echo "Stopped"; exit 1; }
read -rs -p "Groq API key (hidden): " KEY
echo
trap 'unset KEY' EXIT
[[ "$KEY" =~ ^gsk_[a-zA-Z0-9]+$ ]] || { echo "Invalid key"; exit 1; }
# Public exercise only; no private project content.
payload='{"model":"openai/gpt-oss-120b","messages":[{"role":"system","content":"Ты преподаватель русской фонетики. Отвечай кратко и проверяемо. Не придумывай источники."},{"role":"user","content":"Урок PHON-001. 1. Укажи число слогов и ударный слог в словах молоко, дорога, музыка. 2. Объясни, почему число букв не определяет число слогов. 3. Приведи три новых слова для практики с ключом ответов. Разделяй факты и пояснения."}],"max_completion_tokens":1024,"reasoning_effort":"low","stream":false}'
printf 'header = "Authorization: Bearer %s"\n' "$KEY" |
  curl -q --config - --silent --show-error --fail-with-body --max-time 60 \
    --proto '=https' https://api.groq.com/openai/v1/chat/completions \
    -H 'Content-Type: application/json' --data "$payload" \
    -w '\nHTTP %{http_code}\n'
