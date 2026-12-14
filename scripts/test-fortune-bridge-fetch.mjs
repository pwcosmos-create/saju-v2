import fs from 'fs';

const prompt = [
  '생년월일: 1990년 5월 15일 (남성)',
  '일주: 경금(庚申)',
  '용신(用神) = 토(土)',
  '기신(忌神) = 목(木)',
  '격국: 식신격',
  '년주: 경오(庚午)  월주: 신사(辛巳)  일주: 경신(庚申)  시주: 기사(己巳)',
  '최종 판정: ★ 극신약 (-4)',
  '지배 오행: 목(木)',
  '보완 오행: 수(水)',
  '【오행 분포】 목 3개 · 화 2개 · 토 2개 · 금 1개 · 수 0개',
  '',
  '【대운 데이터(누락 금지)】',
  '- 3세(1993~2002): 신사(辛巳)',
  '- 13세(2003~2012): 임오(壬午)',
  '- 23세(2013~2022): 계미(癸未)',
  '- 33세(2023~2032): 갑신(甲申)',
  '- 43세(2033~2042): 을유(乙酉)',
  '- 53세(2043~2052): 병술(丙戌)',
  '- 63세(2053~2062): 정해(丁亥)',
  '- 73세(2063~2072): 무자(戊子)',
  '',
  '【월별 엔진 데이터】',
  '1월: 매우 좋음 (천간)',
  '2월: 보통 (소길+흉 혼재)',
  '3월: 보통 (소길+흉 혼재)',
  '4월: 매우 좋음 (희신 천간, 용신 지지)',
  '5월: 보통 (소길+흉 혼재)',
  '6월: 주의 (천간)',
  '7월: 주의 (천간 흉)',
  '8월: 주의 (흉+소길 혼재)',
  '9월: 주의 (흉+소길 혼재)',
  '10월: 매우 좋음 (천간)',
  '11월: 매우 좋음 (용신 주도, 희신 보조)',
  '12월: 좋음 (희신 우세)',
].join('\n');


const res = await fetch('http://localhost:3000/api/fortune-bridge', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ prompt }),
});
const html = await res.text();
const m = html.match(/<script type="application\/json" id="saju-bridge-data"[^>]*>([\s\S]*?)<\/script>/);
let payload = null;
if (m) payload = JSON.parse(m[1]);
else {
  try { payload = JSON.parse(html); } catch { /* noop */ }
}
console.log('status', res.status);
console.log('payload keys', payload ? Object.keys(payload) : null);
if (payload?.ok && payload.content) {
  const c = payload.content;
  console.log('contentLen', c.length);
  fs.writeFileSync('scratch/response.txt', c, 'utf8');
  console.log('Wrote full content to scratch/response.txt');
  console.log('section9 (대운세운):', c.match(/\[9\][\s\S]*?(?=\n\n\[\d+\]|$)/)?.[0]);
}


