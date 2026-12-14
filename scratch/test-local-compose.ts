import { calculate } from './core/pillar-calc/main-calculator';
import { buildPrompt } from './core/ai-templates/blueprints';
import { searchCouncilDisplayCards, getGemma24KnowledgeMeta } from './core/gemma24/saju-knowledge';
import { composeCouncilFreeFortune } from './core/gemma24/council-fortune-compose';
import { tryCouncilHybridBase } from './core/gemma24/council-fortune-hybrid';
import { optimizeCardBodyForDisplay } from './core/gemma24/optimize-card-body';

async function run() {
  const r = calculate({ year: 1990, month: 5, day: 15, hourTotalMin: 600, gender: '남' });
  const prompt = buildPrompt(r);
  const meta = getGemma24KnowledgeMeta();
  const cards = searchCouncilDisplayCards(prompt);
  const composed = composeCouncilFreeFortune(cards, prompt);
  const hybrid = tryCouncilHybridBase(prompt);

  console.log(JSON.stringify({
    meta,
    matchedCount: cards.length,
    matched: cards.map(c => ({
      id: c.id,
      title: c.title,
      rawLen: c.body.length,
      displayLen: optimizeCardBodyForDisplay(c).length,
    })),
    compose: {
      cardCount: composed.cardCount,
      filledSectionIds: composed.filledSectionIds,
      needsSupplementIds: composed.needsSupplementIds,
      outputLen: composed.text.length,
    },
    hybridMissing: hybrid?.missingSections ?? [],
    preview: composed.text.slice(0, 1000),
  }, null, 2));
}

run().catch(console.error);
