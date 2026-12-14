key=$(grep '^GOOGLE_AI_API_KEY=' /home/ubuntu/saju-v2/.env.local | cut -d'=' -f2- | tr -d ' "\r\n')
echo "Testing time to generate 2000 tokens with gemini..."
time curl -s -X POST "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer ${key}" \
  -d '{"model":"gemini-2.5-flash","max_tokens":2000,"messages":[{"role":"user","content":"사주풀이 자세히 2000자 써줘"}]}' | head -c 200
echo ""

