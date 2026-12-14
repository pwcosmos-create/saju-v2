const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');

require.extensions['.ts'] = (module, filename) => {
  const { outputText } = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
    fileName: filename,
  });
  module._compile(outputText, filename);
};

const { QuickCounselHistory } = require('../lib/quick-counsel-history.ts');
const { buildCounselContext, buildPrompt } = require('../core/ai-templates/blueprints.ts');
const { calcOhaeng } = require('../core/pillar-calc/five-phase-breakdown.ts');
const { extractPromptFacts } = require('../core/gemma24/saju-knowledge.ts');

const history = new QuickCounselHistory();
const first = history.begin('이직을 고민하고 있어요.');
assert.deepEqual(first.messages, [{ role: 'user', content: '이직을 고민하고 있어요.' }]);
assert.equal(history.complete(first, '이직은 조건을 비교하며 준비하세요.'), true);
const followup = history.begin('그럼 다음 달은요?');
assert.deepEqual(followup.messages.map(m => m.role), ['user', 'assistant', 'user']);
assert.ok(followup.messages[0].content.includes('이직'));
assert.equal(followup.messages[2].content, '그럼 다음 달은요?');
assert.equal(history.complete(first, '늦게 온 중복 답변'), false);
assert.equal(history.complete(followup, ''), false);
// 응답 실패는 완료된 대화로 저장하지 않는다.
const retry = history.begin('연애운은요?');
assert.equal(retry.messages.length, 3);
assert.ok(!retry.messages.some(m => m.content === '그럼 다음 달은요?'));
history.complete(retry, '연애 질문 답변');
for (let i = 0; i < 6; i++) {
  const turn = history.begin(`질문${i}`);
  history.complete(turn, `답변${i}`);
}
const bounded = history.begin('이어서 설명해 주세요.');
assert.equal(bounded.messages.length, 9, 'Keep four complete turns plus current question');
assert.equal(bounded.messages[0].content, '질문2');
assert.equal(bounded.messages[7].content, '답변5');
// 다른 사주로 초기화한 후 도착한 답변은 저장할 수 없다.
history.reset();
assert.equal(history.complete(bounded, '이전 사람의 답변'), false);
const newPerson = history.begin('제 직업운은요?');
assert.equal(newPerson.messages.length, 1);
assert.equal(history.complete(newPerson, '새 사람 답변'), true);
assert.throws(() => history.begin('x'.repeat(2001)));
assert.throws(() => history.begin('   '));
// 큰 답변이 연속되어도 최근의 온전한 쌍만 보존한다.
for (let i = 0; i < 4; i++) {
  const turn = history.begin(`긴 질문${i}`);
  history.complete(turn, '가'.repeat(4500));
}
const limited = history.begin('후속 질문');
assert.equal(limited.messages.length % 2, 1);
assert.ok(limited.messages.slice(0, -1).reduce((n, m) => n + m.content.length, 0) <= 12000);

// 문맥 직렬화 검증용 가상 명식. 만세력 계산 자체는 이 테스트의 대상이 아니다.
const pillars = [{ s: 6, b: 6 }, { s: 7, b: 5 }, { s: 0, b: 0 }, { s: 5, b: 5 }];
const sample = {
  input: { year: 1990, month: 5, day: 17, hourTotalMin: 540, gender: '남' },
  pillars, ohaeng: calcOhaeng(pillars), shinsal: [], sipsin: ['편관', '정관', '비견', '정재'],
  daeun: { startAge: 6, forward: true, pillars: Array.from({ length: 8 }, (_, i) => ({ s: i, b: i })) },
};
const compact = buildCounselContext(sample);
const full = buildPrompt(sample);
const originalFacts = extractPromptFacts(full);
const compactFacts = extractPromptFacts(compact);
for (const field of ['stemKo', 'stemHanja', 'gyeokguk', 'yongsinElem', 'huisinElem', 'gisinElems']) {
  assert.deepEqual(compactFacts[field], originalFacts[field], `Knowledge lookup must preserve ${field}`);
}
assert.ok(compact.length < full.length * 0.6, 'Counsel context should omit verbose writing instructions');
for (const label of ['생년월일:', '연주:', '월주:', '일주:', '시주:', '십신:', '오행:', '용신(用神) =', '희신(喜神) =', '기신(忌神) =', '격국:', '신살:', '세운:']) {
  assert.ok(compact.includes(label), `Missing natal fact: ${label}`);
}
assert.equal((compact.match(/\d+세 \(/g) || []).length, 8);
assert.equal((compact.match(/^\d+월 /gm) || []).length, 12);
assert.ok(!compact.includes('5000~6000자'));
assert.ok(!compact.includes('아래 10가지 주제'));
const unknownPillars = [...pillars.slice(0, 3), null];
const unknown = { ...sample, input: { ...sample.input, hourTotalMin: -1 }, pillars: unknownPillars, ohaeng: calcOhaeng(unknownPillars) };
assert.ok(buildCounselContext(unknown).includes('시주: 미입력'));
const newYear = buildCounselContext(sample, new Date('2026-12-31T15:30:00Z'));
assert.ok(newYear.includes('세운: 2027년'), 'Year must follow KST at year boundary');
console.log(`PASS: history order/window/budget/reset/stale/failure cases, compact facts (${full.length} -> ${compact.length} chars), KST year`);
