# Figma Wireframe Mockup Specification: DPSR Alert & SSI Solution Modal (V3)

## 🎯 목표 및 컨셉
*   **목표:** 데이터 무결성(DPSR) 실패 상황을 전제하여 사용자에게 위기감을 조성하고, 오직 '시스템적 통제권(SSI)'만이 해결책임을 인지시켜 CTA 전환율을 극대화한다.
*   **톤앤매너:** 경고 (Urgent), 권위적 (Authoritative), 기술적 (Technical).

## 🎨 디자인 시스템 스펙 재확인
| 역할 | 컬러 코드 | 사용 목적 | 비고 |
| :--- | :--- | :--- | :--- |
| Primary Blue (배경/권위) | `#0A1931` | 전체 모달의 배경 및 기본 텍스트 컨테이너. 깊은 신뢰감 유지. | [근거: Designer 검증된 지식] |
| Secondary Copper (CTA 강조) | `#B8860B` | **최종 CTA 버튼**, 핵심 수치(KPI). 행동 유도에만 제한적 사용. | [근거: Designer 검증된 지식] |
| Accent Blue (시스템 흐름) | `#ADD8E6` | SSI가 데이터를 처리하고 연결하는 시각적 요소(Line, Flow Chart). '통제'의 상징. | [근거: Designer 검증된 지식] |
| Alert Red (위기/경고) | `#FF4757` | DPSR 실패 상황을 알리는 경고 아이콘 및 위험 수치 강조. 시급성 부여. | [추측] |

## 📐 레이아웃 구조 (Wireframe Components List)

### 1. 상단 헤더 섹션
*   **Title:** `[경고!] 데이터 무결성 위협 감지 (DPSR FAILURE)`
    *   (스타일: Bold, 크기 대비 최대화, Red Alert 색상 사용)
*   **Subtitle:** "현재 핵심 KPI의 출처 추적 불일치(Discrepancy)가 발생했습니다. 데이터 신뢰도가 위험 수준입니다."

### 2. 좌측: 위기 진단 (Problem Diagnosis)
*   **헤딩:** `🔴 문제 지표 상세 분석`
*   **KPI 비교 카드 (Dual Display):**
    *   **요소 A (기준치/Ideal):** "필수 데이터셋": **12%** (`#B8860B`) | 설명: 정상적인 산업 벤치마크.
    *   **요소 B (실측값/Actual):** "현재 수집된 값": **7.1%** (`#FF4757`) | 시각화: 큰 폭의 하락 화살표와 Red Alert 배경.
    *   *(강조점: 실측값이 기준치 대비 얼마나 떨어져 있는지 '수치'로 즉시 인지시킨다.)*

### 3. 우측: 해결책 제시 (Solution & SSI)
*   **헤딩:** `✨ 보배시즌의 시스템 통제권(SSI) 개입`
*   **비주얼 컴포넌트:** 데이터 흐름 다이어그램 Mockup (애니메이션 설명).
    *   *(구현: 무질서한 노이즈(Gray/Red) → Clear Sky Blue 연결선으로 질서 정연하게 재배열되는 시각화)*
*   **텍스트 설명:** "SSI는 데이터의 출처(Provenance)를 추적하여, 외부 변수와 관계없이 가장 신뢰 가능한 핵심 지표만을 추출합니다."

### 4. 최하단: CTA 액션 영역 (The Conversion Point)
*   **요약 메시지 (Hook):** "데이터 혼란 속에서 통제권을 확보하고 비즈니스 예측력을 극대화하십시오."
*   **CTA Button:** `🚀 전체 시스템 진단 및 즉시 통제권 확보하기`
    *   (스타일: **Deep Copper 배경**, 대비되는 흰색 텍스트. 클릭을 강요하는 크기와 위치.)