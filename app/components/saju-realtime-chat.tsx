'use client';
/**
 * SajuRealtimeChat - 실시간 1:1 대화형 AI 사주 풀이 컴포넌트
 *
 * - 정적 카드 나열을 탈피하여 실시간 한 글자씩 타이핑되는 대화형 스트리밍 인터페이스
 * - RAG 60갑자 만세력 뼈대 + Gemini Free 0원 스트리밍 + 온디바이스 0원 폴백
 * - Proof Stage V3.1: Midnight Blue (#0A1931), Deep Copper (#B8860B), Clear Sky Blue (#ADD8E6)
 */

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { calculate as calculateSaju, type SajuResult } from '../../core/pillar-calc/main-calculator';
import { STEMS, BRANCHES, STEMS_H, BRANCHES_H, STEM_ELEM, ELEM_NAMES } from '../../core/pillar-calc/korean-calendar-engine';
import { calcStrength, classifyElements, getSipsin } from '../../core/daily-fortune/classifier';
import { getIljooDesc } from '../../core/interpretation-db/matcher';
import { COUNSELOR_NAMES, COUNSELOR_BROWSER_VOICE_GENDER, type CounselorName } from '../../core/counselor-config';
import { evaluatePairCompatibility, type CompatRelation } from '../../core/compatibility/pair-matcher';

function cleanTextForTts(text: string): string {
  return text
    .replace(/\([^)]*\)/g, '') // 괄호 (...) 안의 내용은 읽지 않음
    .replace(/\[\d+\]/g, ' ') // [1], [2] 번호 태그 제거
    .replace(/\[[^\]]+\]/g, (m) => m.slice(1, -1))
    .replace(/(^|\s)\d+\.(?=\s|$)/g, ' ') // "1. ", "2. " 등 목록 번호 건너뛰기
    .replace(/[·—→↔×:]/g, ' ') // 구분 특수문자 자연스럽게 띄어 읽기
    .replace(/[^\uAC00-\uD7A3\u3131-\u318Ea-zA-Z0-9\s.,!?%]/g, ' ') // 이모지 및 기타 특수문자 제거
    .replace(/\s+/g, ' ')
    .trim();
}

function splitLinesForTts(text: string): { lineIdx: number; text: string }[] {
  const lines = text.split('\n');
  const items: { lineIdx: number; text: string }[] = [];
  lines.forEach((rawLine, lineIdx) => {
    const cleaned = cleanTextForTts(rawLine);
    if (!cleaned) return;
    if (cleaned.length <= 160) {
      items.push({ lineIdx, text: cleaned });
    } else {
      const parts = cleaned.split(/(?<=[.!?])\s+/);
      parts.forEach((p) => {
        const t = p.trim();
        if (t) items.push({ lineIdx, text: t });
      });
    }
  });
  return items;
}

const COUNSELOR_EMOJI: Record<CounselorName, string> = {
  도화: '🌸',
  현월: '🌙',
  지안: '🧭',
  서윤: '✨',
  유진: '🔮',
};


export interface ChatMessage {
  id: string;
  sender: 'ai' | 'user';
  text: string;
  topic?: string;
  isStreaming?: boolean;
}

const QUICK_PROMPTS = [
  { id: 'wealth', label: '💰 2026년 재물운 & 자산 관리', prompt: '올해 2026년 저의 재물운과 돈을 불리거나 지키는 구체적인 방법을 알려주세요.' },
  { id: 'career', label: '💼 이직 / 직장 / 사업 운세', prompt: '직장에서의 승진이나 이직, 혹은 새로운 사업을 시작하기에 언제가 좋은 타이밍인가요?' },
  { id: 'love', label: '🤝 인연의 흐름 & 애정운', prompt: '저의 타고난 배우자 복과 앞으로 들어올 좋은 인연의 흐름에 대해 자세히 풀어주세요.' },
  { id: 'daeun', label: '🌟 인생의 전성기와 대운', prompt: '제 인생에서 가장 강력한 운이 들어오는 전성기(대운)와 조심해야 할 시기를 알려주세요.' },
  { id: 'advice', label: '✨ 기운을 보완하는 개운법', prompt: '제 사주에서 부족한 오행을 채우고 운을 끌어올리는 행운의 색상, 숫자, 일상 실천법을 알려주세요.' },
];

const ELEM_COLORS: Record<string, string> = {
  '목': '#5dce70',
  '화': '#ff7070',
  '토': '#e8c840',
  '금': '#e0e0e0',
  '수': '#90b8f0',
};

function renderFormattedText(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*\n]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={i} style={{ color: '#F0D078', fontWeight: 700 }}>
          {part.slice(2, -2)}
        </strong>
      );
    }
    return part;
  });
}

export default function SajuRealtimeChat({
  result,
  streamText,
  isStreaming,
  onSendAdditionalPrompt,
}: {
  result: SajuResult | null;
  streamText: string;
  isStreaming: boolean;
  onSendAdditionalPrompt: (
    prompt: string,
    onChunk?: (text: string) => void,
    onDone?: () => void
  ) => Promise<void>;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputVal, setInputVal] = useState('');
  const [counselorName, setCounselorName] = useState<CounselorName>(COUNSELOR_NAMES[0]);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [activeLineIdx, setActiveLineIdx] = useState<number | null>(null);
  const [ttsProgress, setTtsProgress] = useState<{ current: number; total: number }>({ current: 0, total: 0 });
  const [ttsSupported, setTtsSupported] = useState(false);
  const [showPairCompat, setShowPairCompat] = useState(false);
  const [partnerName, setPartnerName] = useState('');
  const [partnerRelation, setPartnerRelation] = useState<CompatRelation>('love');
  const [partnerGender, setPartnerGender] = useState<'여' | '남'>('여');
  const [partnerYear, setPartnerYear] = useState('');
  const [partnerMonth, setPartnerMonth] = useState('1');
  const [partnerDay, setPartnerDay] = useState('1');
  const [pairError, setPairError] = useState('');
  const ttsSessionRef = useRef(0);
  const chatBottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setTtsSupported(typeof window !== 'undefined' && 'speechSynthesis' in window);
    return () => {
      ttsSessionRef.current += 1;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const stopTts = () => {
    ttsSessionRef.current += 1;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingMsgId(null);
    setActiveLineIdx(null);
    setTtsProgress({ current: 0, total: 0 });
  };

  const toggleTts = (msgId: string, rawText: string) => {
    if (!ttsSupported) return;
    if (speakingMsgId === msgId) {
      stopTts();
      return;
    }
    stopTts();
    const items = splitLinesForTts(rawText);
    if (!items.length) return;

    const session = ++ttsSessionRef.current;
    const synth = window.speechSynthesis;
    const voices = synth.getVoices().filter((v) => v.lang.toLowerCase().startsWith('ko'));
    const gender = COUNSELOR_BROWSER_VOICE_GENDER[counselorName];
    const preferredVoice = voices.find((v) =>
      gender === 'female' ? /female|여성|yuna|sora|heami/i.test(v.name) : /male|남성|minsu|hyun/i.test(v.name)
    ) || voices[0];

    setSpeakingMsgId(msgId);
    setTtsProgress({ current: 1, total: items.length });
    let idx = 0;
    const speakNext = () => {
      if (ttsSessionRef.current !== session || idx >= items.length) {
        if (ttsSessionRef.current === session) stopTts();
        return;
      }
      const item = items[idx++];
      const stepNum = idx;
      const utter = new SpeechSynthesisUtterance(item.text);
      utter.lang = 'ko-KR';
      utter.rate = 1.0;
      if (preferredVoice) utter.voice = preferredVoice;
      utter.onstart = () => {
        if (ttsSessionRef.current !== session) return;
        setActiveLineIdx(item.lineIdx);
        setTtsProgress({ current: stepNum, total: items.length });
        requestAnimationFrame(() => {
          const el = document.querySelector('[data-tts-active="true"]');
          el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
      };
      utter.onend = speakNext;
      utter.onerror = () => {
        if (ttsSessionRef.current === session) stopTts();
      };
      synth.speak(utter);
    };
    speakNext();
  };

  // 사주 분석마다 5명의 AI 사주 도사 중 1명 랜덤 배정 (hydration 안전)
  useEffect(() => {
    stopTts();
    if (!result) return;
    const picked = COUNSELOR_NAMES[Math.floor(Math.random() * COUNSELOR_NAMES.length)];
    setCounselorName(picked);
  }, [result]);

  // 사주 핵심 피처 추출 (RAG 뼈대)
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

  // 초기 메인 풀이 스트리밍 반영
  useEffect(() => {
    if (!result) return;
    if (streamText) {
      setMessages((prev) => {
        const aiMsgIndex = prev.findIndex((m) => m.id === 'main-fortune');
        const updatedMsg: ChatMessage = {
          id: 'main-fortune',
          sender: 'ai',
          text: streamText,
          isStreaming: isStreaming,
        };
        if (aiMsgIndex >= 0) {
          const next = [...prev];
          next[aiMsgIndex] = updatedMsg;
          return next;
        } else {
          return [updatedMsg];
        }
      });
    }
  }, [streamText, isStreaming, result]);

  // 스크롤 자동 이동
  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isStreaming]);



  // 질문 전송 처리
  const handleSend = async (customPrompt?: string) => {
    const textToSend = customPrompt || inputVal.trim();
    if (!textToSend || isStreaming) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: textToSend,
    };

    const aiMsgId = `ai-${Date.now()}`;
    const initialAiMsg: ChatMessage = {
      id: aiMsgId,
      sender: 'ai',
      text: '',
      isStreaming: true,
    };

    setMessages((prev) => [...prev, userMsg, initialAiMsg]);
    if (!customPrompt) setInputVal('');

    await onSendAdditionalPrompt(
      textToSend,
      (chunk: string) => {
        setMessages((prev) => {
          const idx = prev.findIndex((m) => m.id === aiMsgId);
          if (idx < 0) return prev;
          const next = [...prev];
          next[idx] = {
            ...next[idx],
            text: next[idx].text + chunk,
            isStreaming: true,
          };
          return next;
        });
      },
      () => {
        setMessages((prev) => {
          const idx = prev.findIndex((m) => m.id === aiMsgId);
          if (idx < 0) return prev;
          const next = [...prev];
          next[idx] = {
            ...next[idx],
            isStreaming: false,
          };
          return next;
        });
      }
    );
  };

  if (!result || !sajuSummary) return null;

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
      minHeight: 620,
    }}>
      {/* ─── 상단 미니 만세력 & 사주 4주 8자 요약 바 (Proof Stage) ─── */}
      <div style={{
        padding: '16px 20px',
        background: 'rgba(10, 25, 49, 0.85)',
        borderBottom: '1px solid rgba(173, 216, 230, 0.15)',
        backdropFilter: 'blur(10px)',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: '1.2rem' }}>🔮</span>
            <div>
              <div style={{ fontSize: '.95rem', fontWeight: 800, color: '#fff', letterSpacing: '-0.02em' }}>
                AI 사주 명리학 1:1 실시간 대화
              </div>
              <div style={{ fontSize: '.75rem', color: '#ADD8E6', opacity: 0.85 }}>
                {sajuSummary.dayStemKo}{sajuSummary.dayBranchKo}일주 ({sajuSummary.dayStemH}{sajuSummary.dayBranchH}) · {sajuSummary.strengthLabel} · 용신 {ELEM_NAMES[sajuSummary.yongsin]}
              </div>
            </div>
          </div>
        </div>

        {/* 4주 8자 미니 칩스 */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: 6,
          background: 'rgba(0, 0, 0, 0.25)',
          padding: '8px 10px',
          borderRadius: 12,
          border: '1px solid rgba(255, 255, 255, 0.06)',
        }}>
          {['시주', '일주', '월주', '년주'].map((col, idx) => {
            const pillarIdx = [3, 2, 1, 0][idx];
            const p = result.pillars[pillarIdx];
            if (!p) {
              return (
                <div key={col} style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: '.64rem', color: '#8899aa' }}>{col}</div>
                  <div style={{ fontSize: '.78rem', color: '#667788' }}>미입력</div>
                </div>
              );
            }
            const stemEl = STEM_ELEM[p.s];
            const colColor = ELEM_COLORS[ELEM_NAMES[stemEl]] || '#fff';
            return (
              <div key={col} style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '.64rem', color: '#8899aa', marginBottom: 2 }}>{col}</div>
                <div style={{ fontSize: '.88rem', fontWeight: 800, color: colColor }}>
                  {STEMS[p.s]}{BRANCHES[p.b]}
                </div>
                <div style={{ fontSize: '.62rem', color: 'rgba(255, 255, 255, 0.5)' }}>
                  {STEMS_H[p.s]}{BRANCHES_H[p.b]}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ─── 실시간 대화창 본문 (한 글자씩 실시간 스트리밍) ─── */}
      <div style={{
        flex: 1,
        padding: '20px 16px',
        overflowY: 'auto',
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
      }}>
        {messages.map((msg) => {
          const isAi = msg.sender === 'ai';
          return (
            <div
              key={msg.id}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: isAi ? 'flex-start' : 'flex-end',
                maxWidth: '100%',
              }}
            >
              {isAi && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4, marginLeft: 4 }}>
                  <span style={{ fontSize: '.85rem' }}>{COUNSELOR_EMOJI[counselorName]}</span>
                  <span style={{ fontSize: '.76rem', fontWeight: 700, color: '#B8860B' }}>AI 사주 · {counselorName} 도사</span>
                </div>
              )}

              <div style={{
                maxWidth: '92%',
                padding: '14px 18px',
                borderRadius: isAi ? '4px 18px 18px 18px' : '18px 4px 18px 18px',
                background: isAi ? 'rgba(255, 255, 255, 0.05)' : 'linear-gradient(135deg, #B8860B 0%, #8A6405 100%)',
                color: '#fff',
                border: isAi ? '1px solid rgba(173, 216, 230, 0.16)' : 'none',
                boxShadow: isAi ? '0 4px 16px rgba(0, 0, 0, 0.25)' : '0 4px 14px rgba(184, 134, 11, 0.3)',
                lineHeight: 1.72,
                fontSize: '.94rem',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
              }}>
                {isAi && speakingMsgId === msg.id ? (
                  msg.text.split('\n').map((line, lineIdx) => {
                    const isActive = activeLineIdx === lineIdx;
                    return (
                      <div
                        key={lineIdx}
                        data-tts-active={isActive ? 'true' : undefined}
                        style={{
                          background: isActive ? 'rgba(173, 216, 230, 0.12)' : 'transparent',
                          borderLeft: isActive ? '2px solid #F0D078' : '2px solid transparent',
                          paddingLeft: isActive ? 8 : 0,
                          borderRadius: 4,
                          transition: 'background 0.2s ease',
                          minHeight: line ? undefined : '0.6em',
                        }}
                      >
                        {renderFormattedText(line)}
                      </div>
                    );
                  })
                ) : (
                  renderFormattedText(msg.text)
                )}
                {msg.isStreaming && (
                  <span style={{
                    display: 'inline-block',
                    width: 7,
                    height: 15,
                    marginLeft: 4,
                    background: '#ADD8E6',
                    animation: 'blink 0.8s infinite',
                    verticalAlign: 'middle',
                  }} />
                )}
              </div>
            </div>
          );
        })}

        <div ref={chatBottomRef} />
      </div>

      {/* ─── 하단 음성 재생 컨트롤 바 (항시 정지 가능 / 인앱 미지원 시 안내) ─── */}
      {(() => {
        const latestAiMsg = [...messages].reverse().find((m) => m.sender === 'ai' && !m.isStreaming && m.text);
        if (!latestAiMsg) return null;
        if (!ttsSupported) {
          return (
            <div style={{
              padding: '8px 16px',
              background: 'rgba(10, 25, 49, 0.75)',
              borderTop: '1px solid rgba(173, 216, 230, 0.14)',
              fontSize: '.74rem',
              color: '#8899aa',
            }}>
              🔇 현재 인앱 브라우저에서는 기기 음성 읽기를 지원하지 않습니다. (Chrome · Safari에서 🔊 듣기 가능)
            </div>
          );
        }
        const isPlaying = speakingMsgId !== null;
        return (
          <div style={{
            padding: '8px 16px',
            background: isPlaying ? 'rgba(184, 134, 11, 0.14)' : 'rgba(10, 25, 49, 0.75)',
            borderTop: '1px solid rgba(173, 216, 230, 0.14)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
          }}>
            <span style={{ fontSize: '.76rem', color: isPlaying ? '#F0D078' : '#ADD8E6', fontWeight: 600 }}>
              {isPlaying
                ? `${COUNSELOR_EMOJI[counselorName]} ${counselorName} 도사가 읽어주는 중 (${ttsProgress.current}/${ttsProgress.total})`
                : `${COUNSELOR_EMOJI[counselorName]} ${counselorName} 도사 음성으로 편하게 들어보세요`}
            </span>
            <button
              type="button"
              onClick={() => (isPlaying ? stopTts() : toggleTts(latestAiMsg.id, latestAiMsg.text))}
              aria-label={isPlaying ? '음성 읽기 정지' : '음성으로 듣기'}
              style={{
                padding: '5px 12px',
                borderRadius: 16,
                background: isPlaying ? '#B8860B' : 'rgba(173, 216, 230, 0.14)',
                border: `1px solid ${isPlaying ? '#F0D078' : 'rgba(173, 216, 230, 0.3)'}`,
                color: isPlaying ? '#fff' : '#e2edff',
                fontSize: '.76rem',
                fontWeight: 700,
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              {isPlaying ? '⏹ 정지' : '🔊 듣기'}
            </button>
          </div>
        );
      })()}

      {/* ─── 하단 퀵 질문 칩스 (상황 맞춤 질의) ─── */}
      <div style={{
        padding: '10px 16px',
        background: 'rgba(0, 0, 0, 0.25)',
        borderTop: '1px solid rgba(255, 255, 255, 0.05)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8, gap: 8 }}>
          <span style={{ fontSize: '.72rem', color: '#8899aa', fontWeight: 600 }}>
            💡 바로 물어보기 (1:1 맞춤 상황 풀이)
          </span>
          <button
            type="button"
            disabled={isStreaming}
            onClick={() => {
              setPairError('');
              setShowPairCompat((v) => !v);
            }}
            style={{
              padding: '4px 10px',
              borderRadius: 14,
              background: showPairCompat ? 'rgba(184, 134, 11, 0.25)' : 'rgba(173, 216, 230, 0.12)',
              border: `1px solid ${showPairCompat ? '#F0D078' : 'rgba(173, 216, 230, 0.28)'}`,
              color: showPairCompat ? '#F0D078' : '#ADD8E6',
              fontSize: '.72rem',
              fontWeight: 700,
              cursor: isStreaming ? 'not-allowed' : 'pointer',
              flexShrink: 0,
            }}
          >
            {showPairCompat ? '✕ 궁합 닫기' : '💞 2인 궁합 비교'}
          </button>
        </div>

        {showPairCompat && result && (
          <div style={{
            marginBottom: 10,
            padding: '12px',
            borderRadius: 12,
            background: 'rgba(10, 25, 49, 0.9)',
            border: '1px solid rgba(184, 134, 11, 0.45)',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <button
                type="button"
                onClick={() => setPartnerRelation('love')}
                style={{
                  padding: '4px 10px',
                  borderRadius: 12,
                  border: `1px solid ${partnerRelation === 'love' ? '#F0D078' : 'rgba(255,255,255,0.15)'}`,
                  background: partnerRelation === 'love' ? 'rgba(184,134,11,0.28)' : 'transparent',
                  color: partnerRelation === 'love' ? '#F0D078' : '#ccc',
                  fontSize: '.74rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                💞 연인·결혼
              </button>
              <button
                type="button"
                onClick={() => setPartnerRelation('work')}
                style={{
                  padding: '4px 10px',
                  borderRadius: 12,
                  border: `1px solid ${partnerRelation === 'work' ? '#F0D078' : 'rgba(255,255,255,0.15)'}`,
                  background: partnerRelation === 'work' ? 'rgba(184,134,11,0.28)' : 'transparent',
                  color: partnerRelation === 'work' ? '#F0D078' : '#ccc',
                  fontSize: '.74rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                🤝 직장 동료·동업
              </button>
              <input
                type="text"
                value={partnerName}
                onChange={(e) => setPartnerName(e.target.value)}
                placeholder="상대 호칭 (예: 김대리, 연인)"
                style={{
                  flex: 1,
                  minWidth: 110,
                  padding: '5px 9px',
                  borderRadius: 8,
                  background: 'rgba(255,255,255,0.06)',
                  border: '1px solid rgba(255,255,255,0.15)',
                  color: '#fff',
                  fontSize: '.76rem',
                  outline: 'none',
                }}
              />
            </div>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <select
                aria-label="상대방 성별"
                value={partnerGender}
                onChange={(e) => setPartnerGender(e.target.value as '여' | '남')}
                style={{
                  padding: '6px 8px',
                  borderRadius: 8,
                  background: '#0f223d',
                  border: '1px solid rgba(255,255,255,0.15)',
                  color: '#fff',
                  fontSize: '.76rem',
                }}
              >
                <option value="여">여성</option>
                <option value="남">남성</option>
              </select>
              <input
                type="number"
                inputMode="numeric"
                value={partnerYear}
                onChange={(e) => setPartnerYear(e.target.value)}
                placeholder="출생년도 (1992)"
                min={1900}
                max={2100}
                style={{
                  flex: 1,
                  minWidth: 96,
                  padding: '6px 8px',
                  borderRadius: 8,
                  background: 'rgba(255,255,255,0.06)',
                  border: '1px solid rgba(255,255,255,0.15)',
                  color: '#fff',
                  fontSize: '.76rem',
                  outline: 'none',
                }}
              />
              <select
                aria-label="상대방 출생월"
                value={partnerMonth}
                onChange={(e) => setPartnerMonth(e.target.value)}
                style={{
                  padding: '6px 8px',
                  borderRadius: 8,
                  background: '#0f223d',
                  border: '1px solid rgba(255,255,255,0.15)',
                  color: '#fff',
                  fontSize: '.76rem',
                }}
              >
                {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                  <option key={m} value={String(m)}>{m}월</option>
                ))}
              </select>
              <select
                aria-label="상대방 출생일"
                value={partnerDay}
                onChange={(e) => setPartnerDay(e.target.value)}
                style={{
                  padding: '6px 8px',
                  borderRadius: 8,
                  background: '#0f223d',
                  border: '1px solid rgba(255,255,255,0.15)',
                  color: '#fff',
                  fontSize: '.76rem',
                }}
              >
                {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                  <option key={d} value={String(d)}>{d}일</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  const y = Number(partnerYear);
                  const m = Number(partnerMonth);
                  const d = Number(partnerDay);
                  if (!Number.isInteger(y) || y < 1900 || y > 2100) {
                    setPairError('상대방 출생년도를 1900~2100 사이로 입력해 주세요.');
                    return;
                  }
                  setPairError('');
                  const label = partnerName.trim() || '상대방';
                  const ptRes = calculateSaju({ year: y, month: m, day: d, hourTotalMin: -1, gender: partnerGender });
                  const report = evaluatePairCompatibility(result, ptRes, partnerRelation, label);
                  const userLabel = `${partnerRelation === 'work' ? '직장·협업' : '연애·인연'} 궁합 비교: ${label} (${y}.${m}.${d} 양력 · ${partnerGender}성)`;
                  setMessages((prev) => [
                    ...prev,
                    { id: `user-pair-${Date.now()}`, sender: 'user', text: userLabel },
                    { id: `ai-pair-${Date.now() + 1}`, sender: 'ai', text: report.summaryText, isStreaming: false },
                  ]);
                  setShowPairCompat(false);
                }}
                style={{
                  padding: '6px 12px',
                  borderRadius: 8,
                  background: 'linear-gradient(135deg, #B8860B 0%, #946C06 100%)',
                  border: 'none',
                  color: '#fff',
                  fontSize: '.76rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              >
                궁합 보기
              </button>
            </div>
            {pairError && (
              <div style={{ fontSize: '.72rem', color: '#ff8a8a' }}>{pairError}</div>
            )}
          </div>
        )}
        <div style={{
          display: 'flex',
          gap: 8,
          overflowX: 'auto',
          paddingBottom: 4,
          scrollbarWidth: 'none',
        }}>
          {QUICK_PROMPTS.map((q) => (
            <button
              key={q.id}
              type="button"
              disabled={isStreaming}
              onClick={() => handleSend(q.prompt)}
              style={{
                flexShrink: 0,
                padding: '7px 13px',
                borderRadius: 20,
                background: 'rgba(173, 216, 230, 0.08)',
                border: '1px solid rgba(173, 216, 230, 0.22)',
                color: '#e2edff',
                fontSize: '.78rem',
                fontWeight: 700,
                cursor: isStreaming ? 'not-allowed' : 'pointer',
                opacity: isStreaming ? 0.5 : 1,
                transition: 'all 0.2s',
              }}
            >
              {q.label}
            </button>
          ))}
        </div>
      </div>

      {/* ─── 하단 1:1 대화 입력창 ─── */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSend();
        }}
        style={{
          display: 'flex',
          gap: 8,
          padding: '12px 16px',
          background: 'rgba(10, 25, 49, 0.95)',
          borderTop: '1px solid rgba(173, 216, 230, 0.15)',
        }}
      >
        <input
          ref={inputRef}
          type="text"
          value={inputVal}
          onChange={(e) => setInputVal(e.target.value)}
          placeholder={isStreaming ? 'AI가 풀이를 작성 중입니다...' : '궁금한 점을 자유롭게 물어보세요 (예: 올해 이직해도 될까요?)'}
          disabled={isStreaming}
          style={{
            flex: 1,
            minWidth: 0,
            background: 'rgba(255, 255, 255, 0.06)',
            border: '1px solid rgba(255, 255, 255, 0.15)',
            borderRadius: 12,
            padding: '11px 15px',
            color: '#fff',
            fontSize: '.9rem',
            outline: 'none',
          }}
        />
        <button
          type="submit"
          disabled={isStreaming || !inputVal.trim()}
          style={{
            flexShrink: 0,
            padding: '0 18px',
            borderRadius: 12,
            background: isStreaming || !inputVal.trim()
              ? 'rgba(255, 255, 255, 0.1)'
              : 'linear-gradient(135deg, #B8860B 0%, #946C06 100%)',
            border: 'none',
            color: isStreaming || !inputVal.trim() ? '#778899' : '#fff',
            fontWeight: 800,
            fontSize: '.88rem',
            cursor: isStreaming || !inputVal.trim() ? 'not-allowed' : 'pointer',
            boxShadow: !isStreaming && inputVal.trim() ? '0 2px 10px rgba(184, 134, 11, 0.4)' : 'none',
          }}
        >
          전송
        </button>
      </form>

      <style>{`
        @keyframes blink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0; }
        }
      `}</style>
    </div>
  );
}
