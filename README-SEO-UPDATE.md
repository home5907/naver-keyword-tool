# v3 네이버 검색 노출 SEO 업데이트

기존 `naver-keyword-tool-v3` 프로젝트에 이 폴더의 파일을 **같은 위치로 복사해서 덮어쓰기**하면 됩니다.

## 변경/추가 파일

```text
naver-keyword-tool-v3/
├─ app/
│  ├─ layout.tsx       ← 검색 제목/설명, canonical, Open Graph, 구조화 데이터
│  ├─ page.tsx         ← 검색엔진이 이해할 수 있는 설명 콘텐츠 추가
│  ├─ globals.css      ← SEO 설명 영역 디자인
│  ├─ robots.ts        ← 네이버 Yeti 포함 검색로봇 수집 허용
│  └─ sitemap.ts       ← sitemap.xml 자동 생성
└─ lib/
   └─ site.ts          ← Vercel 실제 주소 자동 인식
```

기존 `.env.local`, API route, package.json은 건드리지 않습니다.

## 적용 후 테스트

```bash
npm run dev
```

브라우저에서 아래 주소도 확인할 수 있습니다.

```text
http://localhost:3000/robots.txt
http://localhost:3000/sitemap.xml
```

정상 확인 후:

```bash
git add .
git commit -m "add naver seo"
git push
```

Vercel이 자동 재배포합니다.

## 네이버 서치어드바이저 소유확인

네이버 서치어드바이저에서 HTML 태그 방식으로 소유 확인을 선택하면
`naver-site-verification` 값이 발급됩니다.

Vercel → Project → Settings → Environment Variables에:

```text
NAVER_SITE_VERIFICATION
```

이라는 Key를 새로 만들고 Value에 **발급받은 인증 코드 값만** 넣으세요.

환경변수 추가 후 Redeploy하면 `<meta name="naver-site-verification" ...>`가 자동 생성됩니다.

## 사이트 주소

코드는 Vercel의 실제 Production URL을 자동으로 sitemap/canonical에 사용합니다.
원한다면 Vercel 환경변수에 아래 값을 추가해 주소를 명시적으로 고정할 수도 있습니다.

```text
NEXT_PUBLIC_SITE_URL=https://본인사이트주소.vercel.app
```

커스텀 도메인을 연결한 경우에는 해당 도메인을 넣는 것이 좋습니다.

## 이후 해야 할 일

네이버 서치어드바이저에서:
1. 사이트 등록
2. 소유 확인
3. `sitemap.xml` 제출
4. robots.txt 확인
5. URL 수집 요청

검색 노출 여부와 순위는 네이버의 수집/색인/랭킹에 따라 결정되며 즉시 노출을 보장하지는 않습니다.
