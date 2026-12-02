import type { Metadata } from 'next';
import HomePageClient from './home-page-client';

const SITE_URL = 'https://saju.coupax.co.kr';
const YEAR = new Date().getFullYear();
const NEXT_YEAR = YEAR + 1;
const OG_TITLE = `✦ AI사주 — ${YEAR}·${NEXT_YEAR} 신년운세 사주팔자 무료 분석 · AI 심층 상담`;
const OG_DESC = `${YEAR}년 마무리부터 ${NEXT_YEAR} 신년운세까지 AI사주. 생년월일 입력으로 오행·용신·신살·대운·월별 운세 무료 제공 및 1:1 AI 심층 상담을 이용해 보세요.`;

/** 랜딩(/) 전용 canonical·OG — 하위 경로는 각 layout/page 에서 덮어씀 */
export const metadata: Metadata = {
  alternates: { canonical: SITE_URL },
  openGraph: {
    url: SITE_URL,
    title: OG_TITLE,
    description: OG_DESC,
  },
};

export default function Page() {
  return <HomePageClient />;
}
