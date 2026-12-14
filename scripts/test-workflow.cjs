const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function load(file, imports, extra = {}) {
  const exports = {};
  const source = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(source, {
    exports, require: name => {
      assert.ok(name in imports, `Unexpected import: ${name}`);
      return imports[name];
    },
    console, Response, TextEncoder, TextDecoder, ReadableStream, AbortController,
    AbortSignal, setTimeout, clearTimeout, setInterval, clearInterval, ...extra,
  });
  return exports;
}

(async () => {
  console.log('MOCK TEST: provider responses (including EXAONE 503) are simulated; no live server is contacted.');
  let calls = [];
  let exaoneFail = false;
  const llm = load('core/config/llm.ts', {
    '../ai-templates/fortune-sections': {},
    '../gemma24/counsel-llm-fallback': { getCounselGeminiApiKey: () => 'test' },
    '../user-messages': { LLM_USER_OVERLOAD_MESSAGE: 'busy' },
  }, {
    process: { env: { EXAONE_API_BASE_URL: 'https://exaone.test/v1', EXAONE_MODEL: 'exaone-test', GOOGLE_AI_API_KEY: 'test', GROQ_API_KEY: 'test', LLM_ENABLE_AUDIT: '1' } },
    fetch: async (url, options) => {
      calls.push(url);
      if (url.includes('exaone.test')) {
        assert.equal(JSON.parse(options.body).model, 'exaone-test');
        if (exaoneFail) return new Response('', { status: 503 });
      }
      if (url.includes('googleapis')) assert.equal(JSON.parse(options.body).model, 'gemini-2.5-flash', 'Gemini fallback must use its own model');
      if (url.includes('api.groq.com')) assert.equal(JSON.parse(options.body).model, 'llama-3.3-70b-versatile', 'Groq fallback must use its own model');
      return Response.json({ choices: [{ message: { content: '한국어 답변' } }] });
    },
  });
  const body = { messages: [{ role: 'user', content: '테스트' }], stream: false, model: 'wrong', geminiOnly: true };
  assert.equal((await llm.fetchLlmStream(body)).status, 200);
  assert.equal(calls.length, 1, 'EXAONE success must not call fallback/audit');
  calls = [];
  exaoneFail = true;
  assert.equal(await llm.fetchLlmCompletionText(body, { geminiOnly: true }), '한국어 답변');
  assert.equal(calls.length, 2);
  assert.ok(calls[0].includes('exaone.test') && calls[1].includes('googleapis'));
  calls = [];
  assert.equal(await llm.fetchLlmCompletionText(body), '한국어 답변');
  assert.equal(calls.length, 2);
  assert.ok(calls[0].includes('exaone.test') && calls[1].includes('api.groq.com'));

  // 운영 설정처럼 EXAONE 주소가 없을 때 기존 제공자만 호출하는지 확인한다.
  const legacyCalls = [];
  const legacyLlm = load('core/config/llm.ts', {
    '../ai-templates/fortune-sections': {},
    '../gemma24/counsel-llm-fallback': { getCounselGeminiApiKey: () => 'test-counsel' },
    '../user-messages': { LLM_USER_OVERLOAD_MESSAGE: 'busy' },
  }, {
    process: { env: { GOOGLE_AI_API_KEY: 'test', GROQ_API_KEY: 'test' } },
    fetch: async (url, options) => {
      legacyCalls.push(url);
      assert.ok(url.includes('googleapis') || url.includes('api.groq.com'), 'Only existing providers may be called');
      const model = url.includes('googleapis') ? 'gemini-2.5-flash' : 'llama-3.3-70b-versatile';
      assert.equal(JSON.parse(options.body).model, model);
      return Response.json({ choices: [{ message: { content: '기존 모델 답변' } }] });
    },
  });
  assert.equal(legacyLlm.hasExaoneProvider(), false);
  assert.equal((await legacyLlm.fetchLlmStream({ ...body, counselSession: true })).status, 200);
  assert.equal(legacyCalls.length, 1);
  assert.ok(legacyCalls[0].includes('googleapis'));
  assert.equal(await legacyLlm.fetchLlmCompletionText(body), '기존 모델 답변');
  assert.equal(legacyCalls.length, 2);
  assert.ok(legacyCalls[1].includes('api.groq.com'));

  for (const scenario of ['complete', 'partial', 'unavailable']) {
    const events = [];
    const client = load('core/http-client/stream-fetcher.ts', {
      '../ai-templates/ondevice-saju-streamer': { streamOnDeviceSajuFortune: async (_, chunk, done) => { events.push('fallback'); chunk('기본 풀이'); done(); } },
      '../../lib/api-base': { getApiBase: () => '' },
    }, {
      fetch: async () => scenario === 'unavailable' ? new Response('', { status: 503 }) : new Response(
        'data: {"choices":[{"delta":{"content":"서버 답변"}}]}\n\n' + (scenario === 'complete' ? 'data: [DONE]\n\n' : ''),
      ),
    });
    await client.fetchStream('test', { onChunk: text => events.push(text), onDone: () => events.push('done'), onError: () => events.push('error') });
    assert.deepEqual(events, scenario === 'complete' ? ['서버 답변', 'done'] : scenario === 'partial' ? ['서버 답변', 'error'] : ['fallback', '기본 풀이', 'done']);
  }
  const fallbackEvents = [];
  const failingFallback = load('core/http-client/stream-fetcher.ts', {
    '../ai-templates/ondevice-saju-streamer': { streamOnDeviceSajuFortune: async (_, chunk) => {
      fallbackEvents.push('fallback'); chunk('부분 풀이'); throw new Error('offline failed');
    } },
    '../../lib/api-base': { getApiBase: () => '' },
  }, { fetch: async () => new Response('', { status: 503 }) });
  await failingFallback.fetchStream('test', {
    onChunk: text => fallbackEvents.push(text),
    onDone: () => fallbackEvents.push('done'),
    onError: () => fallbackEvents.push('error'),
  });
  assert.deepEqual(fallbackEvents, ['fallback', '부분 풀이', 'error'], 'Failed offline answer must not be appended twice');
  console.log('PASS: existing Gemini/Groq without EXAONE, provider fallback/model isolation, complete/partial/offline response flow');
})().catch(error => { console.error(error); process.exitCode = 1; });
