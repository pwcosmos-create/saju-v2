export type CounselMessage = { role: 'user' | 'assistant'; content: string };
type Turn = { question: string; answer: string };
export type CounselTurnRequest = { messages: CounselMessage[]; question: string };

const MAX_TURNS = 4;
const MAX_HISTORY_CHARS = 12_000;
export const MAX_COUNSEL_QUESTION_CHARS = 2000;

/** 화면 메모리에서만 유지한다. 완료된 질문·답변 쌍만 다음 요청에 포함한다. */
export class QuickCounselHistory {
  private turns: Turn[] = [];
  private pending: CounselTurnRequest | null = null;

  reset() {
    this.turns = [];
    this.pending = null;
  }

  begin(question: string): CounselTurnRequest {
    const trimmed = question.trim();
    if (!trimmed || trimmed.length > MAX_COUNSEL_QUESTION_CHARS) {
      throw new Error(`질문은 1~${MAX_COUNSEL_QUESTION_CHARS}자로 입력해 주세요.`);
    }
    const messages: CounselMessage[] = this.turns.flatMap(turn => [
      { role: 'user' as const, content: turn.question },
      { role: 'assistant' as const, content: turn.answer },
    ]);
    messages.push({ role: 'user', content: trimmed });
    const request = { messages, question: trimmed };
    this.pending = request;
    return request;
  }

  complete(request: CounselTurnRequest, answer: string): boolean {
    if (this.pending !== request || !answer.trim()) return false;
    this.pending = null;
    this.turns.push({ question: request.question, answer: answer.trim() });
    let size = this.turns.reduce((sum, turn) => sum + turn.question.length + turn.answer.length, 0);
    while (this.turns.length > MAX_TURNS || size > MAX_HISTORY_CHARS) {
      const removed = this.turns.shift()!;
      size -= removed.question.length + removed.answer.length;
    }
    return true;
  }
}
