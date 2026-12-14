import { calculate } from '../core/pillar-calc/main-calculator';
import { buildPrompt } from '../core/ai-templates/blueprints';
import { searchCouncilDisplayCards, getGemma24KnowledgeMeta } from '../core/gemma24/saju-knowledge';
import { composeCouncilFreeFortune } from '../core/gemma24/council-fortune-compose';
import { optimizeCardBodyForDisplay } from '../core/gemma24/optimize-card-body';

const r = calculate({ year: 1990, month: 5, day: 15, hourTotalMin: 600, gender: '남' });
const prompt = buildPrompt(r);
const meta = getGemma24KnowledgeMeta();
const cards = searchCouncilDisplayCards(prompt);
const composed = composeCouncilFreeFortune(cards, prompt);

console.log(JSON.stringify({
  meta,
  matchedCount: cards.length,
  matched: cards.map((c) => ({
    id: c.id,
    title: c.title,
    rawLen: c.body.length,
    displayLen: optimizeCardBodyForDisplay(c).length,
    truncated: c.body.length > optimizeCardBodyForDisplay(c).length,
  })),
  compose: {
    cardCount: composed.cardCount,
    filledSectionIds: composed.filledSectionIds,
    needsSupplementIds: composed.needsSupplementIds,
    outputLen: composed.text.length,
  },
}, null, 2));
