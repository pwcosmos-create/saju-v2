"use client";

import { useEffect, useRef, useState } from "react";
import {
  attachSajuBanner,
  SAJU_BANNER_HEIGHT_PX,
  type BannerUiState,
} from "../../lib/toss-banner-ad";

type Props = {
  adGroupId: string;
};

/** 콘텐츠 흐름을 끊지 않는 인라인 Toss 배너. */
export default function InlineBannerAd({ adGroupId }: Props) {
  const slotRef = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<BannerUiState>("loading");

  useEffect(() => {
    if (!slotRef.current) return;
    return attachSajuBanner(
      adGroupId,
      slotRef.current,
      setState,
      { variant: "card", theme: "dark", tone: "blackAndWhite" },
    );
  }, [adGroupId]);

  if (state === "empty" || state === "unsupported") return null;

  const isReady = state === "ready";

  return (
    <section
      aria-label="광고"
      style={{
        maxWidth: 560,
        width: "100%",
        minHeight: SAJU_BANNER_HEIGHT_PX,
        margin: isReady ? "0 auto 28px" : "0 auto",
        borderRadius: 14,
        background: isReady ? "rgba(10, 25, 49, 0.85)" : "transparent",
        border: isReady ? "1px solid rgba(173, 216, 230, 0.14)" : "none",
        opacity: isReady ? 1 : 0,
        pointerEvents: isReady ? "auto" : "none",
        transition: "opacity 0.2s ease",
      }}
    >
      <div
        ref={slotRef}
        style={{
          width: "100%",
          minHeight: SAJU_BANNER_HEIGHT_PX,
          height: "auto",
        }}
      />
    </section>
  );
}
