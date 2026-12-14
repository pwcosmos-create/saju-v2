const fs = require('node:fs');
const assert = require('node:assert/strict');
const ts = require('typescript');

require.extensions['.ts'] = (module, filename) => {
  const { outputText } = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
    fileName: filename,
  });
  module._compile(outputText, filename);
};

const { buildConsultCouncilKnowledgeResult, searchConsultKnowledgeCards, getGemma24KnowledgeMeta } = require('../core/gemma24/saju-knowledge.ts');
const context = '일간: 갑목(甲). 격국: 식신격. 용신: 토. 희신: 화. 기신: 수. 지지관계: 자오충.';
assert.ok(getGemma24KnowledgeMeta()?.count > 0, 'Live knowledge store must exist');
for (const [question, expected] of [
  ['올해 재물운은 어떤가요?', ['해석·재물·지출·저축', '해석·세운·올해 흐름']],
  ['이직과 승진 시기는?', ['해석·직업·이직 흐름']],
  ['좋은 인연과 연애운은?', ['해석·연애·배우자궁 풀이']],
  ['돈과 직장운은?', ['해석·재물·지출·저축', '해석·직업·이직 흐름']],
  ['제 대운 전성기와 조심할 시기는?', ['해석·대운 전환기', '심층·[6] 대운·세운']],
  ['건강과 컨디션을 관리하려면?', ['해석·건강·컨디션 리듬']],
  ['부모와 자녀 관계에서 주의할 점은?', ['해석·가족·육친 톤']],
  ['이사나 해외 이동에 좋은 시기인가요?', ['해석·역마·이동·해외']],
  ['시험과 자격증 공부 운은 어떤가요?', ['해석·시험·승진 참고']],
]) {
  const result = buildConsultCouncilKnowledgeResult(context, question);
  expected.forEach(title => assert.ok(result.systemAppend.includes(title), `${question}: missing ${title}`));
  assert.equal(result.cardCount, (result.systemAppend.match(/^\(\d+\) /gm) || []).length);
  const cards = searchConsultKnowledgeCards(context, question);
  assert.ok(cards.every(card => card.councilCertified));
  assert.equal(new Set(cards.map(card => card.id)).size, cards.length);
  const withFormat = buildConsultCouncilKnowledgeResult(context, `${question}\n\n[답변 형식]\n실천·주의·명식을 포함하세요.`);
  assert.deepEqual(withFormat, result, 'Formatting instructions must not affect retrieval');
  console.log(JSON.stringify({ question, injectedCards: result.cardCount, titles: result.systemAppend.match(/^\(\d+\) .*$/gm) }));
}
console.log('PASS: live-card topics, temporal context, certification, deduplication, prompt isolation, injected counts');
