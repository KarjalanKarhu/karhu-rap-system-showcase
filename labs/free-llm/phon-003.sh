#!/usr/bin/env bash
# PHON-003: public exam, one call per model, no answer key in payload.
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
out=$(mktemp -d "$HOME/phon-003.XXXXXXXX")
models=(openai/gpt-oss-120b openai/gpt-oss-20b qwen/qwen3.8-27b)
for model in "${models[@]}"; do
  file="$out/${model//\//_}.json"
  payload=$(printf '{"model":"%s","messages":[{"role":"system","content":"Ты отвечаешь на экзаменационные задания по русской фонетике. Не пользуйся внешними инструментами."},{"role":"user","content":"Укажи количество слогов и номер ударного слога от начала слова. Для каждого слова одна строка: слово | число слогов | номер ударного слога. Сохрани порядок: жалюзи, торты, банты, шарфы, краны, аэропорты, цепочка, облегчить, углубить, средства, досуг, квартал. Используй нормативное произношение. Без дополнительных объяснений."}],"max_completion_tokens":1024,"reasoning_effort":"low","temperature":0,"stream":false}' "$model")
  echo "=== $model ==="
  if code=$(printf 'header = "Authorization: Bearer %s"\n' "$KEY" |
    curl -q --config - --silent --show-error --max-time 60 --proto '=https' \
      --noproxy '*' https://api.groq.com/openai/v1/chat/completions \
      -H 'Content-Type: application/json' --data "$payload" -o "$file" -w '%{http_code}'); then
    echo "HTTP $code"
    if command -v jq >/dev/null && [[ "$code" == 200 ]]; then
      jq '{model,content:.choices[0].message.content,finish_reason:.choices[0].finish_reason,usage}' "$file" || cat "$file"
    else
      cat "$file"
    fi
    echo
    [[ "$code" == 200 ]] || { echo "Stopped on API error. Results: $out"; exit 1; }
  else
    echo "Stopped on transport error. Results: $out"; exit 1
  fi
done
echo "Results: $out"
