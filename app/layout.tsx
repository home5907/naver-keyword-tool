import type { Metadata } from "next";
import { getSiteUrl } from "../lib/site";
import "./globals.css";

const siteUrl = getSiteUrl();
const naverVerification = process.env.NAVER_SITE_VERIFICATION?.trim();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "네이버 키워드 검색량 조회 | 무료 키워드 분석",
    template: "%s | Keyword Insight",
  },
  description:
    "네이버 키워드의 PC·모바일 월간 검색량, 총 검색량, 경쟁도와 연관 키워드를 무료로 조회하고 추천점수까지 확인해보세요.",
  keywords: [
    "네이버 키워드 검색량 조회",
    "키워드 검색량 조회",
    "네이버 검색량 조회",
    "무료 키워드 조회",
    "연관 키워드",
    "블로그 키워드",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "ko_KR",
    url: "/",
    siteName: "Keyword Insight",
    title: "네이버 키워드 검색량 조회 | 무료 키워드 분석",
    description:
      "PC·모바일 검색량, 경쟁도, 연관 키워드와 추천점수를 한 번에 확인하는 무료 키워드 분석 도구",
  },
  robots: {
    index: true,
    follow: true,
  },
  verification: naverVerification
    ? {
        other: {
          "naver-site-verification": naverVerification,
        },
      }
    : undefined,
};

const structuredData = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "Keyword Insight",
  url: siteUrl,
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  description:
    "네이버 키워드 PC·모바일 월간 검색량, 경쟁도, 연관 키워드 및 추천점수를 확인하는 무료 웹 도구",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "KRW",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>
        {children}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
      </body>
    </html>
  );
}
