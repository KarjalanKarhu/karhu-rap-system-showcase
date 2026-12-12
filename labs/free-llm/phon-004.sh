#!/usr/bin/env bash
# PHON-004: public words only; 3 models x 3 conditions; no retries.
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
out=$(mktemp -d "$HOME/phon-004.XXXXXXXX")
models=(openai/gpt-oss-120b openai/gpt-oss-20b qwen/qwen3.8-27b)
question='Укажи число слогов и номер ударного слога от начала слова. Одна строка на слово: слово | число слогов | номер ударного слога. Сохрани порядок: звонит, позвонишь, баловать, баловаться, облегчить, облегчила, углубить, углубил. Только восемь строк, без объяснений.'
hint='Проверенные примеры литературного произношения: звони́т, балова́ть, облегчи́ть, углуби́ть. Считай слоги по гласным; для родственных форм учитывай акцентный тип конкретного слова, не обобщай правило на все глаголы.'
for condition in A B C; do
  for model in "${models[@]}"; do
    file="$out/$condition-${model//\//_}.json"
    if [[ "$condition" == C ]]; then
      system="Ты сдаёшь экзамен по русской фонетике. Не пользуйся внешними инструментами. $hint"
    else
      system='Ты сдаёшь экзамен по русской фонетике. Не пользуйся внешними инструментами.'
    fi
    payload=$(printf '{"model":"%s","messages":[{"role":"system","content":"%s"},{"role":"user","content":"%s"}],"max_completion_tokens":1024,"reasoning_effort":"low","temperature":0,"stream":false}' "$model" "$system" "$question")
    echo "=== $condition | $model ==="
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
done
echo "Results: $out"
