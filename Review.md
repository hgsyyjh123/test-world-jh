# AIFFEL Campus Agent Code Review Templete — 윤지환님 게임리뷰
- 개발자 : 윤지환님 (hgsyyjh123)
- 리뷰어 : 장한빛
- 대상 : 북부대공 HTML판 · 커밋 `33255fc` · https://hgsyyjh123.github.io/test-world-jh/

## 요약
| 구분 | 내용 |
|---|---|
| 기능 | 정상 동작 · `selfTest` 8판 모두 깨진 값 0 |
| 보안 | 민감 정보 · 외부 의존성 없음 |
| 디버깅 기록 | 실험 장치는 있으나 수정 기록은 없음 |

# ART(Agent Review Template)
[x]  **1. 원하는 기능이 의도한 대로 동작하나요?**

| 기능 | 확인 결과 |
|---|---|
| 시간 · 계절 | 32배에서 봄 → 여름 → 겨울, 그림도 함께 바뀜 |
| 집사 자동 운영 | 곳간 · 밭을 스스로 올림 |
| 모험 | 일행 3명이 1층에서 마석 19 획득 |
| 범람 방어 | 1년 겨울 「굴쥐 떼」 방어, 다음 범람 위험 시 경고 표시 |
| 설명 페이지 | 설명을 누르면 게임 화면의 해당 영역이 강조됨 |

| 자체 검사 | 막음 / 뚫림 | 기사 | 작위 | 깨진 값 |
|---|---|---|---|---|
| `selfTest(60, 5)` 기본 설정 | 60 / 0 | 0 | 변방의 영주 | 0 |
| `selfTest(60, 3, { knight: true })` | 60 / 0 | 25 | 북부대공 (20년째) | 0 |

실행 화면

| 첫 화면 | 집사 자동 운영 (32배) |
|---|---|
| ![첫 화면](Review_fig/01_main.jpg) | ![집사 자동 운영](Review_fig/02_steward_auto.jpg) |
| **첫 범람 방어** | **설명 페이지** |
| ![범람 방어](Review_fig/03_flood_defended.jpg) | ![설명 페이지](Review_fig/04_explain_page.jpg) |

`selfTest` 실행 결과 (리뷰어가 콘솔에서 실행한 값을 화면에 띄워 캡처)

![selfTest 결과](Review_fig/05_selftest.jpg)

[x]  **2. 보안 검토를 수행했나요?**
- 민감 정보: 네 파일 검색 결과 API 키 · 비밀번호 · 외부 주소 없음
- 입력 검증: 「씨앗」 칸은 숫자만 허용 ([script.js 2657](https://github.com/hgsyyjh123/test-world-jh/blob/33255fc/script.js#L2657))
- 출력: 게임 화면은 `textContent`만 사용 ([script.js 1994](https://github.com/hgsyyjh123/test-world-jh/blob/33255fc/script.js#L1994)), 설명 페이지는 `esc()` 처리 후 출력
- 의존성: 라이브러리 · CDN 없음

[ ]  **3. 에러가 난 부분을 디버깅하여 "문제를 해결한 기록"을 남겼나요?**
- 커밋 8개 모두 기능 추가 · 설명 보강으로, 오류 수정 과정은 저장소에 없음
- `selfTest`([script.js 1867](https://github.com/hgsyyjh123/test-world-jh/blob/33255fc/script.js#L1867))로 실험할 환경은 갖춰져 있음

# 참고 링크 및 코드 개선

## 1.리뷰 시 참고한 링크가 있다면 링크와 간략한 설명을 첨부합니다.
| 링크 | 참고 내용 |
|---|---|
| [MDN · innerHTML 보안](https://developer.mozilla.org/en-US/docs/Web/API/Element/innerHTML#security_considerations) | `textContent` 사용의 안전성 |
| [MDN · eval()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/eval#never_use_direct_eval!) | 설명 페이지 `eval` 위험도 |
| [MDN · localStorage](https://developer.mozilla.org/ko/docs/Web/API/Window/localStorage) | 저장 · 복구 흐름 |
| [MDN · Page Visibility API](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API) | 자리를 비운 동안의 진행 |

## 2.리뷰를 통해 개선을 제안할 부분이 있다면 내용과 간략한 설명을 첨부합니다.
| # | 제안 | 근거 | 방법 |
|---|---|---|---|
| 1 | 첫 작위까지의 안내 강화 | 기본 설정 60년 동안 기사 0 · 작위 그대로 | 첫 판은 기사 맡기기를 켜고 시작 ([275](https://github.com/hgsyyjh123/test-world-jh/blob/33255fc/script.js#L275)), 또는 진행이 멈추면 집사가 안내 |
| 2 | 깨진 저장 보관 | 읽기 실패 시 새 판이 같은 키로 덮어씀 ([1820](https://github.com/hgsyyjh123/test-world-jh/blob/33255fc/script.js#L1820)) · 코드로 확인, 재현은 안 함 | 덮기 전에 `bukbu-html.broken`으로 원본 보관 |
| 3 | 난이도 곡선 | 8판 모두 60년간 뚫림 0 | 후반 범람 강화 또는 난이도 선택 (편안한 방치형이 의도라면 유지) |
| 4 | 수정 기록 남기기 | ART 3번 미충족 | `DEBUG.md` 또는 `고침:` 커밋 메시지 |
| 5 | 두 가지 돈의 쓰임 설명 | 「영주의 금고」와 「성의 살림」 구분이 처음엔 어려움 | 자원 카드에 한 줄 설명 |

# 총평
수업이 정신없이 지나가서 게임을 제대로 해 보지 못한 채 총평을 남기게 되어 죄송스럽네요.
앞으로도 파이팅!! 🙌
