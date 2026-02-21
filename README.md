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
  data.json          # 국가/수도/국기 데이터
  assets/flags/      # 국기 이미지 리소스
```
