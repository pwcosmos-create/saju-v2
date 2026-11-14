'use client';
/**
 * SajuRealtimeChat v4.0 - 1:1 대화형 Q&A 맞춤 상담 방식
 *
 * - 진입 시 도화 도사의 짧은 인트로 + 핵심 요약 2줄만 표시
 * - 사용자가 원하는 주제(재물운·직장운·애정운·대운·개운법)를 선택하거나
 *   자유롭게 물어봤을 때만 최근 대화를 참고해 맞춤형 답변 제공
 * - 명식 계산은 로컬, 질문 답변은 기존 서버 상담 API 사용
 * - Proof Stage V3.1: Midnight Blue (#0A1931), Deep Copper (#B8860B), Clear Sky Blue (#ADD8E6)
 */

import React, { useState, useEffect, useLayoutEffect, useRef, useMemo } from 'react';
import type { SajuResult } from '../../core/pillar-calc/main-calculator';
import { STEMS, BRANCHES, STEMS_H, BRANCHES_H, STEM_ELEM, ELEM_NAMES } from '../../core/pillar-calc/korean-calendar-engine';
import { calcStrength, classifyElements } from '../../core/daily-fortune/classifier';
import { getIljooDesc } from '../../core/interpretation-db/matcher';
import InlineBannerAd from './inline-banner-ad';
import { SAJU_CHAT_BANNER_AD_GROUP_ID } from '../../lib/toss-banner-ad';
import { MAX_COUNSEL_QUESTION_CHARS } from '../../lib/quick-counsel-history';
import {
  preloadSajuRewardedAd,
  SAJU_COUNSEL_REWARDED_AD_GROUP_ID,
  showSajuRewardedAd,
} from '../../lib/toss-rewarded-ad';
import { logTossClick, logTossImpression } from '../../lib/toss-analytics';
import type { QuickCounselTopic } from '../../core/daily-fortune/topic-counsel-format';

export interface ChatMessage {
  id: string;
  sender: 'ai' | 'user';
  text: string;
  isStreaming?: boolean;
}

const QUICK_PROMPTS = [
  { id: 'wealth',  emoji: '💰', label: '2026 재물운',    prompt: '올해 2026년 저의 재물운과 돈을 불리거나 지키는 구체적인 방법을 알려주세요.' },
  { id: 'career',  emoji: '💼', label: '이직 · 직장운', prompt: '직장에서의 승진이나 이직, 혹은 새로운 사업을 시작하기에 언제가 좋은 타이밍인가요?' },
  { id: 'love',    emoji: '🤝', label: '연애 · 인연운',  prompt: '저의 타고난 배우자 복과 앞으로 들어올 좋은 인연의 흐름에 대해 자세히 풀어주세요.' },
  { id: 'daeun',  emoji: '🌟', label: '대운 · 전성기',  prompt: '제 인생에서 가장 강력한 운이 들어오는 전성기(대운)와 조심해야 할 시기를 알려주세요.' },
  { id: 'monthly', emoji: '📅', label: '월별 운세 · 세운', prompt: '올해 세운과 1월부터 12월까지의 월별 운세 흐름을 알려주세요.' },
  { id: 'advice', emoji: '✨', label: '맞춤 개운법',     prompt: '제 사주에서 부족한 오행을 채우고 운을 끌어올리는 행운의 색상, 숫자, 일상 실천법을 알려주세요.' },
] as const;

const ELEM_COLORS: Record<string, string> = {
  '목': '#5dce70',
  '화': '#ff7070',
  '토': '#e8c840',
  '금': '#e0e0e0',
  '수': '#90b8f0',
};

export default function SajuRealtimeChat({
  result,
  onSendAdditionalPrompt,
}: {
  result: SajuResult | null;
  /** streamText / isStreaming / loadingStep 은 더 이상 사용하지 않음 (Q&A 방식으로 전환) */
  streamText?: string;
  isStreaming?: boolean;
  loadingStep?: number;
  onSendAdditionalPrompt: (
    prompt: string,
    onChunk: (chunk: string) => void,
    onDone: () => void,
    quickTopic?: QuickCounselTopic,
  ) => Promise<void>;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputVal, setInputVal] = useState('');
  const [isChatStreaming, setIsChatStreaming] = useState(false);
  const [freeCounselUsed, setFreeCounselUsed] = useState(false);
  const [counselUnlocked, setCounselUnlocked] = useState(false);
  const [isOpeningCounselAd, setIsOpeningCounselAd] = useState(false);
  const counselAdOfferLoggedRef = useRef(false);
  const introTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pendingRequestRef = useRef<symbol | null>(null);
  useLayoutEffect(() => {
    pendingRequestRef.current = null;
    setIsChatStreaming(false);
    setInputVal('');
    setFreeCounselUsed(false);
    setCounselUnlocked(false);
    setIsOpeningCounselAd(false);
    counselAdOfferLoggedRef.current = false;
    preloadSajuRewardedAd(SAJU_COUNSEL_REWARDED_AD_GROUP_ID);
    return () => {
      pendingRequestRef.current = null;
    };
  }, [result]);

  const unlockCounselWithAd = async () => {
    if (isOpeningCounselAd) return;
    logTossClick('saju_counsel_continue_ad_click');
    setIsOpeningCounselAd(true);
    try {
      const outcome = await showSajuRewardedAd(
        SAJU_COUNSEL_REWARDED_AD_GROUP_ID,
        () => {
          setCounselUnlocked(true);
          setIsOpeningCounselAd(false);
        },
      );
      setCounselUnlocked(true);
      logTossClick('saju_counsel_continue_ad_complete', { ad_outcome: outcome });
    } finally {
      setIsOpeningCounselAd(false);
    }
  };

  const chatBottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const messageRefs = useRef(new Map<string, HTMLDivElement>());
  const lastCompletedAnswerId = useRef<string | null>(null);

  // 사주 핵심 피처 추출
  const sajuSummary = useMemo(() => {
    if (!result) return null;
    const dayStemIdx = result.pillars[2]?.s ?? 0;
    const dayBranchIdx = result.pillars[2]?.b ?? 0;
    const dayElem = STEM_ELEM[dayStemIdx];
    const { isWeak } = calcStrength(result.pillars, dayElem);
    const elemCls = classifyElements(dayStemIdx, isWeak, result.ohaeng.counts);
    const dpPillar = result.pillars[2];
    const iljooDescText = dpPillar ? getIljooDesc(dpPillar) : '';

    return {
      dayStemIdx,
      dayBranchIdx,
      dayStemKo: STEMS[dayStemIdx],
      dayBranchKo: BRANCHES[dayBranchIdx],
      dayStemH: STEMS_H[dayStemIdx],
      dayBranchH: BRANCHES_H[dayBranchIdx],
      dayElemName: ELEM_NAMES[dayElem],
      isWeak,
      strengthLabel: isWeak ? '신약(身弱)' : '신강(身强)',
      yongsin: elemCls.yongsin,
      counts: result.ohaeng.counts,
      iljooKeyword: iljooDescText.split('.')[0] || '명석하고 주도적인 기운',
    };
  }, [result]);

  // result가 준비되면 도화 도사 인트로 메시지를 타이핑 효과로 1회만 표시
  useEffect(() => {
    if (!result || !sajuSummary) return;
    lastCompletedAnswerId.current = null;

    const introText =
      `안녕하세요! 반갑습니다 😊\n\n` +
      `내담자님은 **${sajuSummary.dayStemKo}${sajuSummary.dayBranchKo}(${sajuSummary.dayStemH}${sajuSummary.dayBranchH}) 일주**로 태어나셨군요. ` +
      `${sajuSummary.dayElemName}의 기운을 타고나신 ${sajuSummary.strengthLabel} 사주입니다.\n\n` +
      `오늘 가장 궁금하신 운세는 어떤 부분인가요?\n아래 버튼을 탭하거나 자유롭게 질문해 주세요. 성심껏 풀어드릴게요! 🔮`;

    const introMsgId = 'intro-msg';
    setMessages([{ id: introMsgId, sender: 'ai', text: '', isStreaming: true }]);

    let i = 0;
    const chars = introText.split('');
    const timer = setInterval(() => {
      i++;
      const currentText = chars.slice(0, i).join('');
      setMessages(previous => previous.map(message => message.id === introMsgId ? {
        id: introMsgId,
        sender: 'ai',
        text: currentText,
        isStreaming: i < chars.length,
      } : message));
      if (i >= chars.length) {
        clearInterval(timer);
      }
    }, 18);

    introTimerRef.current = timer;
    return () => { clearInterval(timer); introTimerRef.current = null; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result]);

  // 답변 중에는 마지막 문장을 보여 주고, 완료되면 질문·답변 묶음의 시작을 상단에 맞춘다.
  useEffect(() => {
    const lastMessage = messages.at(-1);
    if (!lastMessage || lastMessage.id === 'intro-msg') return;

    if (lastMessage.sender === 'ai' && !lastMessage.isStreaming) {
      if (lastCompletedAnswerId.current === lastMessage.id) return;
      lastCompletedAnswerId.current = lastMessage.id;
      window.requestAnimationFrame(() => {
        const questionId = lastMessage.id.replace(/^ai-/, 'user-');
        (messageRefs.current.get(questionId) ?? messageRefs.current.get(lastMessage.id))
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      return;
    }

    if (lastMessage.isStreaming) {
      chatBottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [messages, isChatStreaming]);

  useEffect(() => {
    if (!freeCounselUsed || counselUnlocked || counselAdOfferLoggedRef.current) return;
    counselAdOfferLoggedRef.current = true;
    logTossImpression('saju_counsel_continue_ad_offer_impression');
  }, [freeCounselUsed, counselUnlocked]);

  // 질문 전송 처리
  const handleSend = async (customPrompt?: string, quickTopic?: QuickCounselTopic) => {
    const textToSend = customPrompt || inputVal.trim();
    if (!textToSend || isChatStreaming || pendingRequestRef.current) return;
    if (freeCounselUsed && !counselUnlocked) return;
    const request = Symbol('counsel-turn');
    pendingRequestRef.current = request;
    const isCurrent = () => pendingRequestRef.current === request;
    logTossClick('saju_counsel_question_submit', {
      question_number: freeCounselUsed ? 2 : 1,
    });

    if (introTimerRef.current) clearInterval(introTimerRef.current);
    const turnId = Date.now();
    const userMsgId = `user-${turnId}`;
    const aiMsgId = `ai-${turnId}`;

    const userMsg: ChatMessage = { id: userMsgId, sender: 'user', text: textToSend };
    const initialAiMsg: ChatMessage = { id: aiMsgId, sender: 'ai', text: '', isStreaming: true };

    setMessages((prev) => [...prev.map(m => m.id === 'intro-msg' ? { ...m, isStreaming: false } : m), userMsg, initialAiMsg]);
    if (!customPrompt) setInputVal('');
    setIsChatStreaming(true);

    try {
      await onSendAdditionalPrompt(
        textToSend,
        (chunk: string) => {
          if (!isCurrent()) return;
          setMessages((prev) => {
            const idx = prev.findIndex((m) => m.id === aiMsgId);
            if (idx === -1) return prev;
            const updated = [...prev];
            updated[idx] = { ...updated[idx], text: updated[idx].text + chunk };
            return updated;
          });
        },
        () => {
          if (!isCurrent()) return;
          setMessages((prev) => {
            const idx = prev.findIndex((m) => m.id === aiMsgId);
            if (idx === -1) return prev;
            const updated = [...prev];
            updated[idx] = { ...updated[idx], isStreaming: false };
            return updated;
          });
          setIsChatStreaming(false);
          setFreeCounselUsed(true);
          if (!freeCounselUsed) logTossClick('saju_counsel_first_answer_complete');
        },
        quickTopic,
      );
    } catch {
      if (!isCurrent()) return;
      setMessages((prev) => {
        const idx = prev.findIndex((m) => m.id === aiMsgId);
        if (idx === -1) return prev;
        const updated = [...prev];
        updated[idx] = {
          ...updated[idx],
          text: updated[idx].text || '일시적인 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.',
          isStreaming: false,
        };
        return updated;
      });
      setIsChatStreaming(false);
    } finally {
      if (!isCurrent()) return;
      pendingRequestRef.current = null;
      setIsChatStreaming(false);
      setMessages(prev => prev.map(message => message.id === aiMsgId
        ? { ...message, isStreaming: false, text: message.text || '답변을 받지 못했습니다. 잠시 후 다시 질문해 주세요.' }
        : message));
    }
  };

  if (!result || !sajuSummary) return null;

  // 첫 번째 요약 풀이의 문단 사이에 한 번만 노출한다.
  const inlineAdMessageId = messages.find(message =>
    message.sender === 'ai' && message.id !== 'intro-msg' && !message.isStreaming &&
    message.text.length >= 180 && message.text.split('\n\n').length >= 3
  )?.id;

  return (
    <div style={{
      width: '100%',
      maxWidth: 720,
      margin: '0 auto',
      background: 'linear-gradient(180deg, #0A1931 0%, #060D1A 100%)',
      borderRadius: 20,
      border: '1px solid rgba(173, 216, 230, 0.18)',
      boxShadow: '0 12px 40px rgba(0, 0, 0, 0.6), 0 0 20px rgba(184, 134, 11, 0.12)',
      overflow: 'hidden',
      display: 'flex',
      flexDirection: 'column',
      minHeight: 520,
    }}>

      {/* ─── 상단 헤더: 만세력 + 일주 요약 바 ─── */}
      <div style={{
        padding: '16px 20px',
        background: 'rgba(10, 25, 49, 0.9)',
        borderBottom: '1px solid rgba(173, 216, 230, 0.15)',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: '1.2rem' }}>🔮</span>
            <div>
              <div style={{ fontSize: '.95rem', fontWeight: 800, color: '#fff', letterSpacing: '-0.02em' }}>
                AI 사주 1:1 맞춤 상담
              </div>
              <div style={{ fontSize: '.73rem', color: '#ADD8E6', opacity: 0.85 }}>
                {sajuSummary.dayStemKo}{sajuSummary.dayBranchKo}일주 ({sajuSummary.dayStemH}{sajuSummary.dayBranchH}) · {sajuSummary.strengthLabel} · 용신 {ELEM_NAMES[sajuSummary.yongsin]}
              </div>
            </div>
          </div>

        </div>

        {/* 4주 8자 미니 칩스 */}
        <div style={{
          display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6,
          background: 'rgba(0,0,0,0.25)', padding: '8px 10px',
          borderRadius: 12, border: '1px solid rgba(255,255,255,0.06)',
        }}>
          {['시주', '일주', '월주', '년주'].map((col, idx) => {
            const pillarIdx = [3, 2, 1, 0][idx];
            const p = result.pillars[pillarIdx];
            if (!p) return (
              <div key={col} style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '.64rem', color: '#8899aa' }}>{col}</div>
                <div style={{ fontSize: '.78rem', color: '#667788' }}>미입력</div>
              </div>
            );
            const stemEl = STEM_ELEM[p.s];
            const colColor = ELEM_COLORS[ELEM_NAMES[stemEl]] || '#fff';
            return (
              <div key={col} style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '.64rem', color: '#8899aa', marginBottom: 2 }}>{col}</div>
                <div style={{ fontSize: '.88rem', fontWeight: 800, color: colColor }}>
                  {STEMS[p.s]}{BRANCHES[p.b]}
                </div>
                <div style={{ fontSize: '.62rem', color: 'rgba(255,255,255,0.5)' }}>
                  {STEMS_H[p.s]}{BRANCHES_H[p.b]}
                </div>
              </div>
            );
          })}
        </div>

        {/* 젬마24 인증 배지 */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          marginTop: 10, padding: '7px 12px',
          background: 'rgba(10,25,49,0.95)', borderRadius: 10,
          border: '1px solid rgba(173,216,230,0.14)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <span style={{ fontSize: '.82rem' }}>🛡️</span>
            <span style={{ fontSize: '.72rem', fontWeight: 800, color: '#e8c97e' }}>
              젬마24 사주 지식 저장소 공인 연동
            </span>
          </div>
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: 4,
            padding: '2px 8px', borderRadius: 10,
            background: 'rgba(76,190,130,0.15)', border: '1px solid rgba(76,190,130,0.35)',
            fontSize: '.68rem', fontWeight: 700, color: '#4cbe82',
          }}>
            <span>✓</span>
            <span>사주위원회 공인</span>
          </div>
        </div>
      </div>

      {/* ─── 채팅 본문 ─── */}
      <div style={{
        flex: 1, padding: '20px 16px', overflowY: 'auto',
        display: 'flex', flexDirection: 'column', gap: 16,
      }}>
        {messages.map((msg) => {
          const isAi = msg.sender === 'ai';
          const paragraphs = msg.text.split('\n\n');
          return (
            <div
              key={msg.id}
              ref={(element) => {
                if (element) messageRefs.current.set(msg.id, element);
                else messageRefs.current.delete(msg.id);
              }}
              style={{
                display: 'flex', flexDirection: 'column',
                alignItems: isAi ? 'flex-start' : 'flex-end',
                maxWidth: '100%',
                scrollMarginTop: 76,
                scrollMarginBottom: 'calc(var(--saju-sticky-banner-h, 96px) + 28px)',
              }}
            >
              {isAi && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4, marginLeft: 4 }}>
                  <span style={{ fontSize: '.9rem' }}>🧙‍♂️</span>
                  <span style={{ fontSize: '.76rem', fontWeight: 700, color: '#B8860B' }}>도화 도사</span>
                </div>
              )}

              <div style={{
                maxWidth: '92%',
                padding: '13px 17px',
                borderRadius: isAi ? '4px 18px 18px 18px' : '18px 4px 18px 18px',
                background: isAi
                  ? 'rgba(255,255,255,0.05)'
                  : 'linear-gradient(135deg, #B8860B 0%, #8A6405 100%)',
                color: '#fff',
                border: isAi ? '1px solid rgba(173,216,230,0.16)' : 'none',
                boxShadow: isAi
                  ? '0 4px 16px rgba(0,0,0,0.25)'
                  : '0 4px 14px rgba(184,134,11,0.3)',
                lineHeight: 1.75,
                fontSize: '.94rem',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
              }}>
                {/* **bold** 처리 */}
                {paragraphs.map((paragraph, paragraphIndex) => (
                  <React.Fragment key={paragraphIndex}>
                {paragraph.split(/(\*\*[^*]+\*\*)/g).map((part, i) => {
                  if (part.startsWith('**') && part.endsWith('**')) {
                    return <strong key={i} style={{ color: '#e8c97e' }}>{part.slice(2, -2)}</strong>;
                  }
                  return <span key={i}>{part}</span>;
                })}
                    {paragraphIndex < paragraphs.length - 1 ? '\n\n' : null}
                  </React.Fragment>
                ))}
                {msg.isStreaming && (
                  <span style={{
                    display: 'inline-block', width: 7, height: 15, marginLeft: 4,
                    background: '#ADD8E6', animation: 'blink 0.8s infinite',
                    verticalAlign: 'middle', borderRadius: 2,
                  }} />
                )}
              </div>
              {msg.id === inlineAdMessageId && (
                <div style={{ alignSelf: 'stretch', marginTop: 20 }}>
                  <InlineBannerAd adGroupId={SAJU_CHAT_BANNER_AD_GROUP_ID} />
                </div>
              )}
            </div>
          );
        })}

        <div
          ref={chatBottomRef}
          style={{
            scrollMarginTop: 76,
            scrollMarginBottom: 'calc(var(--saju-sticky-banner-h, 96px) + 28px)',
          }}
        />
      </div>

      {freeCounselUsed && !counselUnlocked && !isChatStreaming && (
        <div style={{
          margin: '0 16px 12px', padding: '14px 16px', borderRadius: 14,
          background: 'linear-gradient(135deg, rgba(184,134,11,.20), rgba(173,216,230,.10))',
          border: '1px solid rgba(184,134,11,.45)', textAlign: 'center',
        }}>
          <div style={{ color: '#fff', fontSize: '.9rem', fontWeight: 800, marginBottom: 5 }}>
            첫 상담 답변을 확인했어요
          </div>
          <div style={{ color: '#c9d8e8', fontSize: '.76rem', lineHeight: 1.5, marginBottom: 11 }}>
            광고를 보고 다음 질문도 이어서 상담해 보세요.
          </div>
          <button
            type="button"
            onClick={() => void unlockCounselWithAd()}
            disabled={isOpeningCounselAd}
            style={{
              minHeight: 42, padding: '0 16px', border: 'none', borderRadius: 10,
              background: isOpeningCounselAd ? 'rgba(255,255,255,.14)' : 'linear-gradient(135deg, #B8860B, #946C06)',
              color: '#fff', fontWeight: 800, cursor: isOpeningCounselAd ? 'wait' : 'pointer',
            }}
          >
            {isOpeningCounselAd ? '광고 준비 중…' : '광고 보고 상담 계속하기'}
          </button>
        </div>
      )}

      {/* ─── 퀵 질문 버튼 그리드 (2열 × 3행 + 꽉찬 배치) ─── */}
      {!isChatStreaming && (!freeCounselUsed || counselUnlocked) && (
        <div style={{
          padding: '12px 16px 8px',
          background: 'rgba(0,0,0,0.2)',
          borderTop: '1px solid rgba(255,255,255,0.05)',
        }}>
          <div style={{ fontSize: '.72rem', color: '#8899aa', marginBottom: 8, fontWeight: 600 }}>
            💡 주제를 선택해서 바로 물어보세요
          </div>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: 8,
          }}>
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q.id}
                type="button"
                disabled={isChatStreaming}
                onClick={() => handleSend(q.prompt, q.id)}
                style={{
                  padding: '10px 14px',
                  borderRadius: 12,
                  background: 'rgba(173,216,230,0.07)',
                  border: '1px solid rgba(173,216,230,0.2)',
                  color: '#e2edff',
                  fontSize: '.83rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  textAlign: 'left',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  minWidth: 0,
                  transition: 'all 0.15s',
                }}
                onMouseEnter={e => {
                  (e.currentTarget as HTMLButtonElement).style.background = 'rgba(184,134,11,0.18)';
                  (e.currentTarget as HTMLButtonElement).style.borderColor = 'rgba(184,134,11,0.5)';
                }}
                onMouseLeave={e => {
                  (e.currentTarget as HTMLButtonElement).style.background = 'rgba(173,216,230,0.07)';
                  (e.currentTarget as HTMLButtonElement).style.borderColor = 'rgba(173,216,230,0.2)';
                }}
              >
                <span style={{ fontSize: '1.1rem' }}>{q.emoji}</span>
                <span style={{ minWidth: 0 }}>{q.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ─── 하단 자유 입력창 ─── */}
      <form
        onSubmit={(e) => { e.preventDefault(); void handleSend(); }}
        style={{
          display: 'flex', alignItems: 'center', gap: 8, padding: '12px 16px',
          width: '100%', minWidth: 0,
          background: 'rgba(10,25,49,0.95)',
          borderTop: '1px solid rgba(173,216,230,0.15)',
        }}
      >
        <input
          maxLength={MAX_COUNSEL_QUESTION_CHARS}
          ref={inputRef}
          type="text"
          value={inputVal}
          onChange={(e) => setInputVal(e.target.value)}
          placeholder={isChatStreaming ? '답변을 작성 중입니다...' : '궁금한 점을 물어보세요'}
          disabled={isChatStreaming || (freeCounselUsed && !counselUnlocked)}
          style={{
            flex: '1 1 0', minWidth: 0, background: 'rgba(255,255,255,0.06)',
            border: '1px solid rgba(255,255,255,0.15)',
            borderRadius: 12, padding: '11px 15px',
            color: '#fff', fontSize: '.9rem', outline: 'none',
          }}
        />
        <button
          type="submit"
          disabled={isChatStreaming || (freeCounselUsed && !counselUnlocked) || !inputVal.trim()}
          style={{
            flex: '0 0 auto', minWidth: 60, minHeight: 44,
            padding: '0 12px', borderRadius: 12, whiteSpace: 'nowrap',
            background: isChatStreaming || (freeCounselUsed && !counselUnlocked) || !inputVal.trim()
              ? 'rgba(255,255,255,0.08)'
              : 'linear-gradient(135deg, #B8860B 0%, #946C06 100%)',
            border: 'none',
            color: isChatStreaming || (freeCounselUsed && !counselUnlocked) || !inputVal.trim() ? '#667788' : '#fff',
            fontWeight: 800, fontSize: '.88rem',
            cursor: isChatStreaming || (freeCounselUsed && !counselUnlocked) || !inputVal.trim() ? 'not-allowed' : 'pointer',
            boxShadow: !isChatStreaming && (!freeCounselUsed || counselUnlocked) && inputVal.trim() ? '0 2px 10px rgba(184,134,11,0.4)' : 'none',
          }}
        >
          전송
        </button>
      </form>

      <style>{`
        @keyframes blink { 0%, 100% { opacity: 1; } 50% { opacity: 0; } }
      `}</style>
    </div>
  );
}
