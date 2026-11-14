/** 토스 콘솔 보상형(전면) 광고 그룹 ID */
export const SAJU_REWARDED_AD_GROUP_ID = 'ait.v2.live.6e873e2eea174a0d';
/** 1:1 상담 추가 질문 잠금 해제용 보상형 광고 */
export const SAJU_COUNSEL_REWARDED_AD_GROUP_ID = 'ait.v2.live.04707644bf974895';

/** 광고 로드 최대 대기 시간 (로드 단계에만 적용, 재생 중에는 해제) */
const AD_LOAD_WAIT_MS = 8_000;
/** 광고 재생 중 최대 안전 타이머 (15~60초 영상 시청 중 타임아웃 방지) */
const AD_PLAYBACK_MAX_MS = 90_000;

let adLoaded = false;
let loadStarted = false;
let loadCleanup: (() => void) | null = null;
let loadedAdGroupId = '';
const loadWaiters: Array<(ok: boolean) => void> = [];

export type AdOutcome = 'shown' | 'skipped' | 'failed';

function getAdSdk() {
  return import('@apps-in-toss/web-framework');
}

function flushLoadWaiters(ok: boolean) {
  while (loadWaiters.length) loadWaiters.shift()?.(ok);
}

function resetLoadState() {
  adLoaded = false;
  loadStarted = false;
  loadedAdGroupId = '';
}

function startAdLoad(adGroupId: string, onSettled?: (ok: boolean) => void): void {
  if (typeof window === 'undefined') {
    onSettled?.(false);
    return;
  }
  if (loadedAdGroupId && loadedAdGroupId !== adGroupId) {
    loadCleanup?.();
    loadCleanup = null;
    resetLoadState();
    flushLoadWaiters(false);
  }
  if (onSettled) loadWaiters.push(onSettled);
  if (adLoaded && loadedAdGroupId === adGroupId) {
    flushLoadWaiters(true);
    return;
  }
  if (loadStarted && loadedAdGroupId === adGroupId) return;

  loadStarted = true;
  loadedAdGroupId = adGroupId;

  void getAdSdk()
    .then(({ loadFullScreenAd }) => {
      if (!loadFullScreenAd.isSupported?.()) {
        resetLoadState();
        flushLoadWaiters(false);
        return;
      }
      loadCleanup?.();
      loadCleanup = loadFullScreenAd({
        options: { adGroupId },
        onEvent: (event) => {
          if (event.type === 'loaded') {
            adLoaded = true;
            flushLoadWaiters(true);
          }
        },
        onError: () => {
          resetLoadState();
          flushLoadWaiters(false);
        },
      });
    })
    .catch(() => {
      resetLoadState();
      flushLoadWaiters(false);
    });
}

/** 앱·분석 화면 진입 시 광고 preload — 버튼 탭 시 확인창 없이 바로 노출 */
export function preloadSajuRewardedAd(adGroupId = SAJU_COUNSEL_REWARDED_AD_GROUP_ID): void {
  startAdLoad(adGroupId);
}

/**
 * 보상형 전면 광고 노출.
 * - onAdActive: 광고가 화면에 표시되거나 보상이 달성된 즉시 호출 (배경 UI 잠금 선해제용)
 * - 닫힘·보상·실패 시 Promise resolve
 */
export function showSajuRewardedAd(
  adGroupId = SAJU_COUNSEL_REWARDED_AD_GROUP_ID,
  onAdActive?: () => void,
): Promise<AdOutcome> {
  if (typeof window === 'undefined') return Promise.resolve('skipped');

  return getAdSdk()
    .then(({ loadFullScreenAd, showFullScreenAd }) =>
      new Promise<AdOutcome>((resolve) => {
        let settled = false;
        let presented = false;
        let adWasShown = false;
        let showCleanup: (() => void) | null = null;
        let playbackTimer: ReturnType<typeof setTimeout> | null = null;

        const finish = (outcome: AdOutcome) => {
          if (settled) return;
          settled = true;
          clearTimeout(loadTimer);
          if (playbackTimer) clearTimeout(playbackTimer);
          showCleanup?.();
          showCleanup = null;
          loadCleanup?.();
          loadCleanup = null;
          resetLoadState();
          if (outcome === 'shown' || adWasShown) {
            onAdActive?.();
          }
          resolve(adWasShown ? 'shown' : outcome);
          // 다음번 노출을 위해 약간의 지연 후 백그라운드 preload
          window.setTimeout(() => preloadSajuRewardedAd(adGroupId), 600);
        };

        const loadTimer = setTimeout(() => {
          if (!presented) {
            finish('failed');
          }
        }, AD_LOAD_WAIT_MS);

        if (!showFullScreenAd.isSupported?.()) {
          finish('skipped');
          return;
        }

        const present = () => {
          if (presented || settled) return;
          presented = true;
          // 광고 재생이 시작되면 로드 타이머(8초)를 해제하고 재생 안전 타이머(90초)로 전환
          clearTimeout(loadTimer);
          playbackTimer = setTimeout(() => {
            finish(adWasShown ? 'shown' : 'failed');
          }, AD_PLAYBACK_MAX_MS);

          try {
            showCleanup = showFullScreenAd({
              options: { adGroupId },
              onEvent: (event) => {
                if (
                  event.type === 'requested' ||
                  event.type === 'show' ||
                  event.type === 'impression' ||
                  event.type === 'clicked'
                ) {
                  adWasShown = true;
                  onAdActive?.();
                } else if (event.type === 'userEarnedReward') {
                  adWasShown = true;
                  onAdActive?.();
                } else if (event.type === 'dismissed') {
                  adWasShown = true;
                  onAdActive?.();
                  finish('shown');
                } else if (event.type === 'failedToShow') {
                  finish(adWasShown ? 'shown' : 'failed');
                }
              },
              onError: () => finish(adWasShown ? 'shown' : 'failed'),
            });
          } catch {
            finish('failed');
          }
        };

        if (adLoaded && loadedAdGroupId === adGroupId) {
          present();
          return;
        }

        if (!loadFullScreenAd.isSupported?.()) {
          finish('skipped');
          return;
        }

        startAdLoad(adGroupId, (ok) => {
          if (settled) return;
          if (ok && adLoaded && loadedAdGroupId === adGroupId) {
            present();
          } else {
            // preload가 실패했더라도 showFullScreenAd 직접 호출을 1회 시도
            present();
          }
        });
      }),
    )
    .catch(() => 'skipped' as AdOutcome);
}
