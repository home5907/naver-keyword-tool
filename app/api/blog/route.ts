export const runtime = "nodejs";

export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!/^[a-z0-9_-]{2,40}$/i.test(id)) {
    return Response.json({ message: "네이버 블로그 아이디를 확인해 주세요." }, { status: 400 });
  }

  try {
    const response = await fetch(`https://rss.blog.naver.com/${id}.xml`, {
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (response.status === 404 || response.status === 403) {
      return Response.json({ message: "공개 RSS를 찾을 수 없어요. 현재 블로그 아이디와 공개 설정을 확인해 주세요." }, { status: 404 });
    }
    if (!response.ok || !response.body) throw new Error("RSS response failed");

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let xml = "";
    let bytes = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 5_000_000) {
        await reader.cancel();
        throw new Error("RSS response too large");
      }
      xml += decoder.decode(value, { stream: true });
    }
    xml += decoder.decode();
    if (!/<rss[\s>]/i.test(xml) || /<!DOCTYPE|<!ENTITY/i.test(xml)) {
      return Response.json({ message: "이 블로그의 공개 RSS를 읽을 수 없어요. 블로그 주소를 확인해 주세요." }, { status: 422 });
    }
    return Response.json({ xml });
  } catch {
    return Response.json({ message: "네이버 RSS 연결에 실패했어요. 잠시 뒤 다시 조회해 주세요." }, { status: 502 });
  }
}
