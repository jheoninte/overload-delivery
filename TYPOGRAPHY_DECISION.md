# Typography — miniature courier depot

외부 폰트는 아직 채택하지 않았다. 폰트 파일이나 네트워크 요청 없이 시스템 fallback을 사용한다.

| 역할 | 구현 |
| --- | --- |
| Heading | 시스템 Arial Black/Segoe UI, 브랜드 24–42px / 950, 배송 트럭의 도장 같은 워드마크 |
| Info | CSS `--font-info` 12px, 작은 화면 11px |
| Numeric | CSS `--font-numeric` 13px, `tabular-nums` |
| Emphasis | 출발 버튼의 굵기·배경색. 반복 점멸 없음 |

브라우저 UI는 `src/style.css`에 집중한다. 3D 물체의 배송 라벨과 배송소 간판은 로컬 CanvasTexture에 그리며 정렬·baseline을 명시한다. 움직이는 월드 위의 안내는 녹색 대비판 위에 배치하고 작은 화면에서 조작 버튼과 분리한다. 기존 과소한 보조 글자는 Oil UI 가독성 검사에 따라 11px 이상으로 조정한다.

외부 폰트를 채택하는 마일스톤에서 배포 출처와 사용 weight를 검증하고 라이선스를 추가한다.

정비실은 같은 시스템 폰트를 사용한다. 제목25–28px, 부품명19px, 설명13px, 세부 성능12px, 부족 코인11px, 보유 코인30px이며 숫자는 tabular-nums다. 전체 텍스트는 불투명 녹색 패널 위에 놓고 외부 폰트는 추가하지 않았다.


## 공개 빌드 타이포그래피

기존 시스템 fallback을 유지해 유럽 언어의 악센트·독일어·터키어와 한국어를 기기 글꼴로 표시한다. 새 외부 폰트 파일·라이선스 항목·다운로드 요청은 없다. Info 토큰15px, Heading24–36px, Numeric18px와 tabular-nums. 주요 안내19px, 출발17–20px, 차고 본문14–16px, 부품명20px, 정산32px. 짧은 가로 화면에서도 버튼은48px 이상으로 유지한다. 긴 번역은 줄바꿈하고 게임의 필수 조작은 화면 안에 남긴다. 모바일 차고 부족금 안내는14px 별도 행으로 표시한다.
