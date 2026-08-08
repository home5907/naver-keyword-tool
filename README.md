# Keyword Insight v2

네이버 검색광고 API 기반 키워드 검색량 + 경쟁도 추천 도구입니다.

## 추천점수
- 검색수요 70%
- 네이버 검색광고 경쟁도 30%
- 검색량은 로그 스케일로 보정
- 점수는 자체 참고용 휴리스틱이며 실제 네이버 블로그 노출 난이도 자체는 아닙니다.

## 로컬 실행
1. `.env.example`을 복사해 `.env.local` 생성
2. 기존에 발급받은 API 값 3개 입력
3. 실행

```bash
npm install
npm run dev
```

## Vercel 배포
프로젝트 폴더에서:

```bash
npm i -g vercel
vercel login
vercel
```

Vercel 프로젝트가 만들어진 뒤 Dashboard → Project → Settings → Environment Variables에 아래 3개를 추가합니다.

- NAVER_SEARCHAD_API_KEY
- NAVER_SEARCHAD_SECRET_KEY
- NAVER_SEARCHAD_CUSTOMER_ID

Production 환경에 적용한 뒤:

```bash
vercel --prod
```

배포가 완료되면 `https://...vercel.app` 주소가 출력됩니다.

중요: `.env.local`은 업로드/커밋하지 마세요.


## v3 변경사항
- 사용자가 직접 입력한 키워드를 `내가 검색한 키워드` 영역으로 별도 표시
- PC / 모바일 / 총 검색량 / 경쟁도 한눈에 표시
- 입력 키워드는 보조 키워드 목록에서 제외
- 보조 키워드는 추천점수 기준 최대 20개만 표시
- 추천 TOP 5 역시 입력 키워드를 제외한 보조 키워드에서 선정
