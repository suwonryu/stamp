# Stamp

국기 이미지를 보고 수도를 맞추는 React 퀴즈 앱입니다.

## 주요 기능
- 국가별 국기 표시
- 3지선다 수도 문제
- 라운드 제한시간(하단 프로그레스바)
- 연속 정답 카운트
- 연속 정답 마일스톤 달성 시 화면 폭죽 효과

## 기술 스택
- React 19
- Create React App (`react-scripts`)

## 실행 방법
```bash
npm install
npm start
```

개발 서버: `http://localhost:3000`

`npm start`/`npm run build` 전에 국기 스프라이트가 자동 생성됩니다.

## 국기 스프라이트
- 스프라이트 생성 명령: `npm run generate:flags`
- 자동 실행:
  - `prestart` -> `generate:flags`
  - `prebuild` -> `generate:flags`
- 산출물:
  - `src/assets/flags/sprite/flags-sprite@2x.png`
  - `src/assets/flags/sprite/flags-sprite-map.json`

## 테스트
```bash
npm test
```

## 배포 빌드
```bash
npm run build
```

빌드 산출물은 `build/` 폴더에 생성됩니다.

## 프로젝트 구조
```text
src/
  App.js
  App.css
  Nation.js          # 퀴즈 핵심 로직/렌더링
  data.json          # 국가/수도/국기 데이터 (국기 값은 flag ID)
  assets/flags/
    raw/             # 원본 국기 파일
    sprite/          # 생성된 스프라이트 PNG/좌표 JSON
scripts/
  generate-flag-sprite.js
```

## 신규 국기 추가
1. 원본 파일을 `src/assets/flags/raw/`에 추가합니다.
2. 파일명은 slug ID 규칙으로 변환 가능한 형태를 사용합니다.
3. `src/data.json`의 `국기` 값에 해당 flag ID를 넣습니다.
4. `npm run generate:flags`를 실행해 스프라이트와 좌표 맵을 갱신합니다.
