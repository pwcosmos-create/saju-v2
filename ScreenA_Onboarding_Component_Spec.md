# 🎨 보배시즌 - Screen A (온보딩/메인) 컴포넌트 명세서 V1.0

## 📄 개요 및 목표
*   **화면:** 온보딩(초기 진입) 및 메인 대시보드 역할 수행.
*   **목표:** 사용자에게 앱의 핵심 가치('시스템적 통제권' 증명)를 가장 빠르고 명확하게 인지시키고, 다음 액션(KPI 확인/서비스 시작)으로 유도한다.
*   **디자인 기반:** `Final_Prototype_Handoff_Spec_V3.0.md` 및 Designer 검증 지식 (Midnight Blue, Deep Copper, Clear Sky Blue 3색 체계) 준수.

---

## 🧩 컴포넌트 상세 명세 (Component Breakdown)

### 1. [Global] 전체 레이아웃 규칙
*   **그리드 시스템:** 12-Column Grid System 사용. Padding: 좌우 24px, 상하 간격은 컴포넌트 레벨에서 정의.
*   **폰트:** Pretendard (기본). Headline: Bold (Title Case), Body: Regular.
*   **컬러 팔레트 적용 원칙:**
    *   Primary Background/Authority: Midnight Blue (`#0A1931`) - 모든 섹션의 기본 배경색 또는 구분선.
    *   Secondary Action/Emphasis: Deep Copper (`#B8860B`) - CTA 버튼, 가장 중요한 KPI 수치(예: 현재 통제력 지수), 하이라이트된 텍스트.
    *   Accent Flow/Connection: Clear Sky Blue (`#ADD8E6`) - 데이터 그래프의 상승선, 시스템 연결 흐름 화살표, 정보 카드 내부 구분선.

### 2. [Header Component] 상단 네비게이션 바 (Fixed Top)
*   **배경:** Midnight Blue (`#0A1931`).
*   **구조:** Flex Container (justify-content: space-between).
*   **요소 목록 및 스펙:**
    *   **(좌) 로고/제목:** '보배시즌' 텍스트. 색상: Deep Copper (`#B8860B`). 크기: H2 (32px, Bold). [근거: Designer 검증된 지식]
    *   **(중앙) Placeholder:** 현재는 비워둠. 추후 사용자 프로필 아이콘 추가 예정.
    *   **(우) 버튼/아이콘:** '서비스 시작하기' 또는 '설정'. 버튼은 Deep Copper 배경, 텍스트가 명확해야 함.

### 3. [Hero Component] 핵심 가치 증명 섹션 (The Proof)
*   **목적:** 사용자의 불안감을 해소하고 앱의 존재 이유(시스템 안정성/통제력)를 한눈에 보여줌.
*   **배경:** Midnight Blue (`#0A1931`). 배경 전체가 깊은 신뢰감을 주도록 설정.
*   **레이아웃:** 2-Column Grid (왼쪽: 헤드라인, 오른쪽: 핵심 KPI 시각화).
*   **요소 목록 및 스펙:**
    *   **(좌) 메인 Headline:** "불확실성을 예측 가능한 통제권으로 전환하다." (Font Size: H1, White/Light Gray). [근거: 회사 정체성]
    *   **(좌) 서브 카피:** "보배시즌은 단순한 정보가 아닌, 시스템적 안정성(DPSR)에 기반한 예측 모델을 제공합니다. Deep Copper를 사용해 핵심 키워드 강조." (Color Highlight: Deep Copper). [근거: Designer 검증된 지식]
    *   **(우) KPI 시각화 위젯 (핵심):**
        *   **제목:** '현재 통제력 지수' (Clear Sky Blue로 대비).
        *   **메인 수치:** **85점** (최대 강조. Deep Copper 배경 또는 글자색 사용 필수. 폰트 크기: XL, Bold). [근거: Designer 검증된 지식]
        *   **그래프:** 실시간으로 변하는 가상의 그래프 라인(Clear Sky Blue)을 구현하고, 그 아래로 '시스템 안정성 확보'의 흐름을 화살표와 연결선(Clear Sky Blue)으로 표현.

### 4. [Data Flow Component] 핵심 데이터 트렌드 섹션
*   **목적:** 앱이 얼마나 신뢰할 수 있는 데이터를 기반으로 하는지 시각적으로 증명 (데이터 파이프라인 강조).
*   **배경:** Midnight Blue (`#0A1931`). 전체 섹션을 덮는 은은한 배경 구분선 사용.
*   **레이아웃:** Horizontal Scroll 또는 카드형 배열 (2~3개 배치).
*   **요소 목록 및 스펙:**
    *   **(카드 제목):** "AI 기반 예측 매출 변화 추이" (Deep Copper로 강조).
    *   **(내부 그래프):** 실제 데이터처럼 보이는 꺾은선 그래프. 상승하는 구간에만 Clear Sky Blue를 집중 사용하고, 변동폭을 명확하게 표시. [근거: Designer 검증된 지식]
    *   **(카드 설명:** "시스템적 통제권이 확보됨에 따라 예측 오차율이 감소하는 추이를 보여줍니다." (Small text size).

### 5. [CTA Component] 최종 행동 유도 섹션 (Footer Area)
*   **배경:** 전체 화면을 어둡게(Deep Blue 계열) 유지하여, CTA가 도드라지도록 대비 효과 극대화.
*   **요소 목록 및 스펙:**
    *   **텍스트:** "지금 바로 통제력을 확인하고 미래를 예측하세요." (Body text).
    *   **Primary Button:** **'무료 진단 시작하기'**. 배경색: Deep Copper (`#B8860B`). 폰트 색상: Midnight Blue/White. 패딩: 좌우 40px, 상하 16px. 가장 눈에 띄는 위치에 배치. [근거: Designer 검증된 지식]

---