import { createHmac } from "crypto";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BASE_URL = "https://api.searchad.naver.com";
const URI = "/keywordstool";

type SearchAdKeyword = {
  relKeyword: string;
  monthlyPcQcCnt: number | string;
  monthlyMobileQcCnt: number | string;
  monthlyAvePcClkCnt?: number;
  monthlyAveMobileClkCnt?: number;
  monthlyAvePcCtr?: number;
  monthlyAveMobileCtr?: number;
  plAvgDepth?: number;
  compIdx?: string;
};

function sign(timestamp: string, method: string, uri: string, secret: string) {
  return createHmac("sha256", secret)
    .update(`${timestamp}.${method}.${uri}`)
    .digest("base64");
}

function n(value: number | string | undefined) {
  if (typeof value === "number") return value;
  if (typeof value !== "string" || value.includes("<")) return 0;
  const parsed = Number(value.replaceAll(",", ""));
  return Number.isFinite(parsed) ? parsed : 0;
}

function totalDisplay(pc: number | string, mobile: number | string) {
  const pcLow = typeof pc === "string" && pc.includes("<");
  const mobileLow = typeof mobile === "string" && mobile.includes("<");
  if (pcLow && mobileLow) return "20 미만";
  const total = n(pc) + n(mobile);
  if (pcLow || mobileLow) return `${total.toLocaleString()}+α`;
  return total.toLocaleString();
}

export async function GET(request: NextRequest) {
  const keyword = request.nextUrl.searchParams.get("keyword")?.trim();
  if (!keyword) {
    return NextResponse.json({ message: "키워드를 입력해주세요." }, { status: 400 });
  }

  const apiKey = process.env.NAVER_SEARCHAD_API_KEY?.trim();
  const secretKey = process.env.NAVER_SEARCHAD_SECRET_KEY?.trim();
  const customerId = process.env.NAVER_SEARCHAD_CUSTOMER_ID?.trim();

  if (!apiKey || !secretKey || !customerId) {
    return NextResponse.json(
      { message: "네이버 검색광고 API 환경변수를 확인해주세요." },
      { status: 500 }
    );
  }

  const timestamp = Date.now().toString();
  const method = "GET";
  const signature = sign(timestamp, method, URI, secretKey);

  const url = new URL(`${BASE_URL}${URI}`);
  url.searchParams.set("hintKeywords", keyword.replace(/\s+/g, ""));
  url.searchParams.set("showDetail", "1");

  try {
    const response = await fetch(url, {
      method,
      headers: {
        "Content-Type": "application/json; charset=UTF-8",
        "X-Timestamp": timestamp,
        "X-API-KEY": apiKey,
        "X-Customer": customerId,
        "X-Signature": signature,
      },
      cache: "no-store",
    });

    const data = await response.json();

    if (!response.ok) {
      return NextResponse.json(
        { message: data?.message || data?.detail || "네이버 API 호출에 실패했습니다." },
        { status: response.status }
      );
    }

    const rows = ((data?.keywordList ?? []) as SearchAdKeyword[]).map((item) => {
      const pc = item.monthlyPcQcCnt ?? 0;
      const mobile = item.monthlyMobileQcCnt ?? 0;
      return {
        keyword: item.relKeyword,
        pc,
        mobile,
        total: totalDisplay(pc, mobile),
        sortTotal: n(pc) + n(mobile),
        pcClicks: item.monthlyAvePcClkCnt ?? 0,
        mobileClicks: item.monthlyAveMobileClkCnt ?? 0,
        pcCtr: item.monthlyAvePcCtr ?? 0,
        mobileCtr: item.monthlyAveMobileCtr ?? 0,
        adDepth: item.plAvgDepth ?? 0,
        competition: item.compIdx ?? "-",
      };
    });

    return NextResponse.json({ query: keyword, count: rows.length, rows });
  } catch {
    return NextResponse.json(
      { message: "서버에서 네이버 API에 연결하지 못했습니다." },
      { status: 500 }
    );
  }
}
