import { createHmac } from "node:crypto";

export const runtime = "nodejs";

const path = "/keywordstool";

function volume(value: unknown): number | "<10" | null {
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) return value;
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (trimmed === "<10") return trimmed;
  return /^\d+$/.test(trimmed) ? Number(trimmed) : null;
}

function metric(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : "";
}

function normalizeRow(value: unknown) {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  if (typeof row.relKeyword !== "string" || !row.relKeyword.trim()) return null;
  const pc = volume(row.monthlyPcQcCnt);
  const mobile = volume(row.monthlyMobileQcCnt);
  const sortTotal = (typeof pc === "number" ? pc : 0) + (typeof mobile === "number" ? mobile : 0);
  let total = sortTotal.toLocaleString("ko-KR");
  if (pc === null || mobile === null) total = "—";
  else if (pc === "<10" && mobile === "<10") total = "20 미만";
  else if (pc === "<10" || mobile === "<10") total += " + α";
  return {
    keyword: row.relKeyword,
    pc: pc ?? "—",
    mobile: mobile ?? "—",
    total,
    sortTotal,
    pcClicks: metric(row.monthlyAvePcClkCnt),
    mobileClicks: metric(row.monthlyAveMobileClkCnt),
    pcCtr: metric(row.monthlyAvePcCtr),
    mobileCtr: metric(row.monthlyAveMobileCtr),
    adDepth: metric(row.plAvgDepth),
    competition: typeof row.compIdx === "string" ? row.compIdx : "",
  };
}

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams.get("keyword")?.trim() ?? "";
  const hint = query.replace(/\s+/g, "");
  if (!hint || hint.length > 100 || hint.includes(",")) {
    return Response.json({ message: "검색어를 쉼표 없이 한 개 입력해 주세요." }, { status: 400 });
  }

  const apiKey = process.env.NAVER_SEARCHAD_API_KEY?.trim();
  const secret = process.env.NAVER_SEARCHAD_SECRET_KEY?.trim();
  const customerId = process.env.NAVER_SEARCHAD_CUSTOMER_ID?.trim();
  if (!apiKey || !secret || !customerId) {
    return Response.json({ message: "서버에 네이버 검색광고 API 환경변수 3개를 설정해 주세요." }, { status: 503 });
  }

  const timestamp = Date.now().toString();
  const signature = createHmac("sha256", secret).update(`${timestamp}.GET.${path}`).digest("base64");
  const url = new URL(path, "https://api.searchad.naver.com");
  url.search = new URLSearchParams({ hintKeywords: hint, showDetail: "1" }).toString();

  try {
    const response = await fetch(url, {
      headers: {
        "X-Timestamp": timestamp,
        "X-API-KEY": apiKey,
        "X-Customer": customerId,
        "X-Signature": signature,
      },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    });

    if (response.status === 401 || response.status === 403) {
      return Response.json({ message: "네이버 검색광고 API 인증이 거부됐어요. 서버의 인증 설정을 확인해 주세요." }, { status: 502 });
    }
    if (response.status === 429) {
      return Response.json({ message: "검색광고 API 요청 한도에 도달했어요. 잠시 뒤 다시 조회해 주세요." }, { status: 429 });
    }
    if (response.status === 400) {
      return Response.json({ message: "네이버 검색광고 API가 검색어를 처리하지 못했어요. 다른 검색어를 입력해 주세요." }, { status: 400 });
    }
    if (!response.ok) throw new Error("SearchAd request failed");
    const data = await response.json();
    if (!Array.isArray(data?.keywordList)) throw new Error("SearchAd response has no keyword list");
    const rows = (data.keywordList as unknown[]).map(normalizeRow).filter(row => row !== null);
    return Response.json({ query, rows });
  } catch {
    return Response.json({ message: "네이버 검색광고 API 응답을 받지 못했어요. 잠시 뒤 다시 조회해 주세요." }, { status: 502 });
  }
}
