#!/usr/bin/env bash
# PHON-002: three bounded public exam requests, no answer key in payload.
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
umask 077
out=$(mktemp -d "$HOME/phon-002.XXXXXXXX")
models=(openai/gpt-oss-120b openai/gpt-oss-20b qwen/qwen3.8-27b)
for model in "${models[@]}"; do
  file="$out/${model//\//_}.json"
  payload=$(printf '{"model":"%s","messages":[{"role":"system","content":"Ты отвечаешь на экзаменационные задания по русской фонетике. Не пользуйся внешними инструментами."},{"role":"user","content":"Укажи количество слогов и номер ударного слога от начала слова. Для каждого слова одна строка: слово | число слогов | номер ударного слога. Сохрани порядок: музыка, путешествие, алфавит, каталог, договор, звонит, свёкла, щавель, баловать, красивее, аэропорт, библиотека. Используй нормативное произношение. Без дополнительных объяснений."}],"max_completion_tokens":1024,"reasoning_effort":"low","temperature":0,"stream":false}' "$model")
  echo "=== $model ==="
  code=$(printf 'header = "Authorization: Bearer %s"\n' "$KEY" |
    curl -q --config - --silent --show-error --max-time 60 --proto '=https' \
      --noproxy '*' https://api.groq.com/openai/v1/chat/completions \
      -H 'Content-Type: application/json' --data "$payload" -o "$file" -w '%{http_code}')
  echo "HTTP $code"
  cat "$file"; echo
  [[ "$code" == 200 ]] || { echo "Stopped on API error. Results: $out"; exit 1; }
done
echo "Results: $out"
