# 로또 분석기 (웹앱 / 폰 설치용)

인터넷 서버 없이 동작하는 정적 웹앱입니다. 이 폴더 전체를 아무 정적 호스팅에 올리면 됩니다.

## 들어 있는 것
- index.html, app.js : 앱 본체 (추천번호 · 끝수 이평 크로스 · 끝수 주식차트 · 데이터)
- data.js : 1~1254회 당첨번호 (기본 데이터)
- vendor/xlsx.full.min.js : 엑셀 불러오기용 라이브러리 (SheetJS 0.18.5)
- manifest.webmanifest, sw.js, icon-*.png : 폰 홈 화면 설치와 오프라인 동작용

## GitHub Pages로 무료 배포 (가장 쉬운 방법)
1. github.com에 로그인 → 오른쪽 위 + → New repository → 이름 예: lotto-app → Create.
2. 새 저장소 화면에서 "uploading an existing file" 클릭 → 이 폴더 안의 파일과 vendor 폴더를 모두 끌어다 놓기 → Commit changes.
3. 저장소의 Settings → Pages → Branch를 main, 폴더 / (root)로 정하고 Save.
4. 1~2분 뒤 https://<내아이디>.github.io/lotto-app/ 주소로 열립니다.

주의: GitHub 무료 계정에서 Pages는 공개 저장소에서만 됩니다(코드가 공개됨). 공개가 싫으면 Netlify Drop(app.netlify.com/drop)에 폴더를 끌어다 놓는 방법도 있습니다.

## 폰에 설치
- 안드로이드(크롬): 주소를 연 뒤 메뉴 ⋮ → "홈 화면에 추가" 또는 "앱 설치"
- 아이폰(사파리): 공유 버튼 → "홈 화면에 추가"
설치 후에는 인터넷 없이도 열립니다.

## 새 회차 반영
- 앱의 "데이터" 탭에서 번호를 직접 입력하거나, 자유나라 엑셀 파일을 불러오면 됩니다(그 기기에만 저장).
- 모든 기기에 기본으로 넣으려면 data.js를 새 데이터로 바꿔 다시 올리고, sw.js의 VERSION 숫자를 올리세요.

## 내 컴퓨터에서 바로 열어 보기
index.html을 더블클릭하면 추천번호·차트는 동작합니다(설치·오프라인 기능만 빠짐).
