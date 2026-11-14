"use client";
/**
 * StickyBannerAd
 * 사주 풀이 결과 화면 하단 고정 배너 (TossAds.attachBanner)
 * - 가로: 기기 화면 전폭 (left/right 0, width 100% — 100vw 금지)
 * - 세로: 96px + env(safe-area-inset-bottom) (실제 렌더링 높이에 맞춰 동적 보정)
 * - --saju-sticky-banner-h CSS 변수로 본문/푸터/채팅 스크롤 여백 자동 연동
 * - 입력창(채팅 질문 등) 포커스 시 키보드 가림 방지를 위해 자동 슬라이드 다운
 */
import { useEffect, useRef, useState } from "react";
import {
  attachSajuBanner,
  SAJU_BANNER_AD_GROUP_ID,
  SAJU_BANNER_HEIGHT_PX,
  type BannerUiState,
} from "../../lib/toss-banner-ad";

const IS_PLACEHOLDER = SAJU_BANNER_AD_GROUP_ID.startsWith("PLACEHOLDER");

/** 배너 기본 높이 + 홈 인디케이터/제스처바 safe-area */
export const SAJU_BANNER_BOX =
  `calc(${SAJU_BANNER_HEIGHT_PX}px + env(safe-area-inset-bottom, 0px))`;

interface Props {
  /** 풀이 결과가 화면에 표시되면 true */
  visible: boolean;
}

export default function StickyBannerAd({ visible }: Props) {
  const bannerRef = useRef<HTMLDivElement>(null);
  const slotRef = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<BannerUiState>("idle");
  const [measuredHeight, setMeasuredHeight] = useState<number>(SAJU_BANNER_HEIGHT_PX);
  const [isInputFocused, setIsInputFocused] = useState(false);

  const hide = state === "unsupported" || state === "empty";
  const active = visible && !hide;
  const isReady = state === "ready" || IS_PLACEHOLDER;

  // 모바일 가상 키보드 올라올 때(input/textarea 포커스) 하단 배너가 입력창을 가리지 않도록 숨김
  useEffect(() => {
    const onFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const tag = target.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || target.isContentEditable) {
        setIsInputFocused(true);
      }
    };
    const onFocusOut = () => {
      setIsInputFocused(false);
    };
    document.addEventListener("focusin", onFocusIn, true);
    document.addEventListener("focusout", onFocusOut, true);
    return () => {
      document.removeEventListener("focusin", onFocusIn, true);
      document.removeEventListener("focusout", onFocusOut, true);
    };
  }, []);

  // 배너 실제 렌더링 높이를 감지하여 --saju-sticky-banner-h 에 동기화
  useEffect(() => {
    const root = document.documentElement;
    if (!active) {
      root.style.removeProperty("--saju-sticky-banner-h");
      root.classList.remove("has-saju-sticky-banner");
      if (!visible) setState("idle");
      return;
    }

    const bannerBoxValue =
      measuredHeight > SAJU_BANNER_HEIGHT_PX
        ? `calc(${measuredHeight}px + env(safe-area-inset-bottom, 0px))`
        : SAJU_BANNER_BOX;

    root.style.setProperty("--saju-sticky-banner-h", bannerBoxValue);
    root.classList.add("has-saju-sticky-banner");
    return () => {
      root.style.removeProperty("--saju-sticky-banner-h");
      root.classList.remove("has-saju-sticky-banner");
    };
  }, [active, visible, measuredHeight]);

  useEffect(() => {
    if (!active || !slotRef.current) return;
    const el = slotRef.current;
    if (typeof ResizeObserver === "undefined") return;

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const h = Math.ceil(entry.contentRect.height || el.offsetHeight || SAJU_BANNER_HEIGHT_PX);
        if (h >= SAJU_BANNER_HEIGHT_PX) {
          setMeasuredHeight(h);
        }
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [active]);

  useEffect(() => {
    if (!active) return;

    let disposed = false;
    let cleanup: (() => void) | undefined;

    const raf = requestAnimationFrame(() => {
      if (disposed || !slotRef.current) return;
      cleanup = attachSajuBanner(
        SAJU_BANNER_AD_GROUP_ID,
        slotRef.current,
        setState,
        { variant: "card", theme: "dark", tone: "blackAndWhite" },
      );
    });

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      cleanup?.();
    };
  }, [active]);

  if (!active) return null;

  const effectiveBoxHeight =
    measuredHeight > SAJU_BANNER_HEIGHT_PX
      ? `calc(${measuredHeight}px + env(safe-area-inset-bottom, 0px))`
      : SAJU_BANNER_BOX;

  return (
    <>
      <div
        className="saju-sticky-banner-spacer"
        style={{ height: isReady ? effectiveBoxHeight : "0px", transition: "height 0.2s ease" }}
        aria-hidden
      />

      <div
        ref={bannerRef}
        id="saju-sticky-banner"
        role="complementary"
        aria-label="광고"
        style={{
          position: "fixed",
          bottom: 0,
          left: 0,
          right: 0,
          width: "100%",
          minHeight: SAJU_BANNER_BOX,
          height: "auto",
          paddingBottom: "env(safe-area-inset-bottom, 0px)",
          boxSizing: "border-box",
          zIndex: 8000,
          backgroundColor: "rgba(10, 25, 49, 0.96)",
          backdropFilter: "blur(10px)",
          borderTop: isReady ? "1px solid rgba(173, 216, 230, 0.14)" : "none",
          boxShadow: isReady ? "0 -6px 20px rgba(0, 0, 0, 0.4)" : "none",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          opacity: isReady && !isInputFocused ? 1 : 0,
          transform: isInputFocused ? "translateY(100%)" : "translateY(0)",
          pointerEvents: isReady && !isInputFocused ? "auto" : "none",
          transition: "opacity 0.2s ease, transform 0.2s ease",
        }}
      >
        <div
          ref={slotRef}
          id="saju-banner-ad-container"
          style={{
            width: "100%",
            maxWidth: 720,
            minHeight: SAJU_BANNER_HEIGHT_PX,
            height: "auto",
            minWidth: 0,
            position: "relative",
          }}
        />
      </div>
    </>
  );
}
