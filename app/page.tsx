"use client";

import { createElement, FormEvent, useMemo, useState } from "react";
import Script from "next/script";

type Row = {
  keyword: string;
  pc: number | string;
  mobile: number | string;
  total: string;
  sortTotal: number;
  pcClicks: number;
  mobileClicks: number;
  pcCtr: number;
  mobileCtr: number;
  adDepth: number;
  competition: string;
};

type ScoredRow = Row & {
  score: number;
  grade: "강력 추천" | "추천" | "보통" | "비추천";
  reason: string;
};

type SortKey = "recommendation" | "total" | "pc" | "mobile" | "keyword";

function num(value: number | string) {
  if (typeof value === "number") return value;
  if (value.includes("<")) return 0;
  return Number(value.replaceAll(",", "")) || 0;
}

function compLabel(value: string) {
  const v = value.toLowerCase();
  if (v === "low") return "낮음";
  if (v === "medium") return "중간";
  if (v === "high") return "높음";
  return value || "-";
}

function compScore(value: string) {
  const v = compLabel(value);
  if (v === "낮음") return 100;
  if (v === "중간") return 65;
  if (v === "높음") return 30;
  return 50;
}

function normalizeKeyword(value: string) {
  return value.replace(/\s+/g, "").toLowerCase();
}

function scoreRows(rows: Row[]): ScoredRow[] {
  if (!rows.length) return [];
  const maxVolume = Math.max(...rows.map((r) => r.sortTotal), 1);

  return rows.map((row) => {
    const volumeScore =
      row.sortTotal <= 0
        ? 0
        : (Math.log10(row.sortTotal + 1) / Math.log10(maxVolume + 1)) * 100;

    const score = Math.round(volumeScore * 0.7 + compScore(row.competition) * 0.3);

    let grade: ScoredRow["grade"] = "비추천";
    if (score >= 85) grade = "강력 추천";
    else if (score >= 70) grade = "추천";
    else if (score >= 50) grade = "보통";

    const competition = compLabel(row.competition);
    let reason = `월 검색량 ${row.total}, 경쟁 ${competition}`;

    if (row.sortTotal >= 10000 && competition === "낮음") {
      reason = "검색량이 높고 경쟁이 낮아 우선 공략하기 좋음";
    } else if (row.sortTotal >= 5000 && competition !== "높음") {
      reason = "검색 수요가 충분하고 경쟁 부담이 상대적으로 낮음";
    } else if (row.sortTotal >= 1000 && competition === "낮음") {
      reason = "검색량 대비 경쟁이 낮아 틈새 키워드로 유리";
    } else if (competition === "높음") {
      reason = "검색량은 있으나 경쟁이 높아 보조 키워드로 활용 권장";
    } else if (row.sortTotal < 1000) {
      reason = "검색량이 낮아 메인보다 세부 키워드로 활용 권장";
    }

    return { ...row, score, grade, reason };
  });
}

function csvEscape(value: unknown) {
  return `"${String(value ?? "").replaceAll('"', '""')}"`;
}

export default function Home() {
  const [view, setView] = useState<"keyword" | "blog">("keyword");
  const [keyword, setKeyword] = useState("");
  const [query, setQuery] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("recommendation");
  const [filter, setFilter] = useState("");

  const scored = useMemo(() => scoreRows(rows), [rows]);

  const searchedRow = useMemo(() => {
    if (!query) return undefined;
    const normalizedQuery = normalizeKeyword(query);
    return scored.find((r) => normalizeKeyword(r.keyword) === normalizedQuery);
  }, [scored, query]);

  const relatedRows = useMemo(() => {
    if (!query) return scored;
    const normalizedQuery = normalizeKeyword(query);
    return scored.filter((r) => normalizeKeyword(r.keyword) !== normalizedQuery);
  }, [scored, query]);

  const visible = useMemo(() => {
    const result = relatedRows.filter((r) =>
      r.keyword.toLowerCase().includes(filter.trim().toLowerCase())
    );

    const sorted = [...result].sort((a, b) => {
      if (sortKey === "keyword") return a.keyword.localeCompare(b.keyword, "ko");
      if (sortKey === "pc") return num(b.pc) - num(a.pc);
      if (sortKey === "mobile") return num(b.mobile) - num(a.mobile);
      if (sortKey === "total") return b.sortTotal - a.sortTotal;
      return b.score - a.score || b.sortTotal - a.sortTotal;
    });

    return sorted.slice(0, 20);
  }, [relatedRows, filter, sortKey]);

  const picks = useMemo(
    () => [...relatedRows].sort((a, b) => b.score - a.score || b.sortTotal - a.sortTotal).slice(0, 5),
    [relatedRows]
  );

  async function search(e: FormEvent) {
    e.preventDefault();
    const q = keyword.trim();
    if (!q) return;

    setLoading(true);
    setError("");

    try {
      const res = await fetch(`/api/keywords?keyword=${encodeURIComponent(q)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message || "조회에 실패했습니다.");

      setRows(data.rows ?? []);
      setQuery(data.query ?? q);
      setFilter("");
      setSortKey("recommendation");
    } catch (err) {
      setRows([]);
      setQuery("");
      setError(err instanceof Error ? err.message : "조회에 실패했습니다.");
    } finally {
      setLoading(false);
    }
  }

  function downloadCsv() {
    if (!visible.length) return;
    const header = [
      "추천점수","추천등급","키워드","PC검색량","모바일검색량","총검색량",
      "경쟁정도","추천이유","PC클릭수","모바일클릭수","PC클릭률","모바일클릭률"
    ];

    const lines = visible.map((r) =>
      [
        r.score,r.grade,r.keyword,r.pc,r.mobile,r.total,compLabel(r.competition),
        r.reason,r.pcClicks,r.mobileClicks,r.pcCtr,r.mobileCtr
      ].map(csvEscape).join(",")
    );

    const blob = new Blob(
      ["\uFEFF" + [header.map(csvEscape).join(","), ...lines].join("\n")],
      { type: "text/csv;charset=utf-8" }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${query || "naver-keyword"}-추천분석.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <main>
      <div className="gridBg" />
      <Script src="/hangju-dashboard.js" strategy="afterInteractive" />
      <nav className="shell v4-nav" aria-label="분석 메뉴">
        <button type="button" aria-pressed={view === "keyword"} onClick={() => setView("keyword")}>키워드 검색량</button>
        <button type="button" aria-pressed={view === "blog"} onClick={() => setView("blog")}>블로그 분석</button>
      </nav>
      <div className="shell" hidden={view !== "blog"}>
        {createElement("hangju-dashboard")}
      </div>
      <div hidden={view !== "keyword"}>

      <section className="shell hero">
        <div className="brand">
          <div className="logo">K</div>
          <div>
            <strong>Keyword Insight</strong>
            <span>NAVER KEYWORD ANALYZER</span>
          </div>
        </div>

        <div className="eyebrow">NAVER SEARCH AD API</div>
        <h1>검색량을 보고,<br /><span>쓸 키워드만 고르세요.</span></h1>
        <p className="lead">
          네이버 키워드 검색량 조회부터 PC·모바일 검색량, 광고 경쟁도, 연관 키워드 추천까지
          한 번에 확인할 수 있는 무료 키워드 분석 도구입니다.
        </p>

        <form className="searchBox" onSubmit={search}>
          <span>⌕</span>
          <input
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="예: 전주 가맥축제"
          />
          <button disabled={loading}>{loading ? "분석 중..." : "검색량 분석"}</button>
        </form>

        {error && <div className="error">{error}</div>}
      </section>

      <section className="shell panel">
        <div className="panelHead">
          <div>
            <div className="eyebrow">KEYWORD DATA</div>
            <h2>{query ? `"${query}" 분석 결과` : "검색 결과"}</h2>
            <p>{query ? `${rows.length}개 키워드를 분석했습니다.` : "키워드를 검색해보세요."}</p>
          </div>
          <button className="secondary" onClick={downloadCsv} disabled={!visible.length}>
            ↓ CSV 다운로드
          </button>
        </div>

        {rows.length > 0 ? (
          <>
            <section className="searchedKeyword">
              <div className="searchedHead">
                <div>
                  <div className="eyebrow">MY KEYWORD</div>
                  <h3>내가 검색한 키워드</h3>
                </div>
                <span>연관 키워드와 분리해서 표시</span>
              </div>
              {searchedRow ? (
                <div className="searchedGrid">
                  <div className="searchedName">
                    <span>검색 키워드</span>
                    <strong>{searchedRow.keyword}</strong>
                  </div>
                  <div><span>PC 검색량</span><strong>{typeof searchedRow.pc === "number" ? searchedRow.pc.toLocaleString() : searchedRow.pc}</strong></div>
                  <div><span>모바일 검색량</span><strong>{typeof searchedRow.mobile === "number" ? searchedRow.mobile.toLocaleString() : searchedRow.mobile}</strong></div>
                  <div><span>총 검색량</span><strong className="green">{searchedRow.total}</strong></div>
                  <div><span>경쟁도</span><strong>{compLabel(searchedRow.competition)}</strong></div>
                </div>
              ) : (
                <div className="searchedMissing">
                  네이버 API 결과에 입력한 키워드와 정확히 일치하는 항목이 없습니다.
                </div>
              )}
            </section>

            <div className="stats">
              <article><span>보조 키워드</span><strong>{Math.min(relatedRows.length, 20)}</strong><small>개 표시</small></article>
              <article className="best">
                <span>보조 키워드 1순위 추천</span>
                <strong className="word">{picks[0]?.keyword ?? "-"}</strong>
                <small>점수 {picks[0]?.score ?? 0}</small>
              </article>
              <article>
                <span>보조 키워드 검색량 합계</span>
                <strong>{visible.reduce((s, r) => s + r.sortTotal, 0).toLocaleString()}</strong>
              </article>
            </div>

            <section className="recommend">
              <div className="recommendHead">
                <div>
                  <div className="eyebrow">SMART PICKS</div>
                  <h3>추천 보조 키워드</h3>
                </div>
                <span>검색수요 70% + 경쟁도 30%</span>
              </div>

              <div className="cards">
                {picks.map((r, i) => (
                  <article className="pick" key={r.keyword}>
                    <div className="pickTop">
                      <b>{i + 1}</b>
                      <span className={`grade g-${r.grade.replaceAll(" ", "")}`}>{r.grade}</span>
                    </div>
                    <strong>{r.keyword}</strong>
                    <div className="score">
                      <div><span style={{ width: `${r.score}%` }} /></div>
                      <b>{r.score}</b>
                    </div>
                    <p>{r.reason}</p>
                  </article>
                ))}
              </div>
            </section>

            <div className="toolbar">
              <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="결과 내 필터" />
              <select value={sortKey} onChange={(e) => setSortKey(e.target.value as SortKey)}>
                <option value="recommendation">추천점수순</option>
                <option value="total">총 검색량순</option>
                <option value="mobile">모바일 검색량순</option>
                <option value="pc">PC 검색량순</option>
                <option value="keyword">가나다순</option>
              </select>
              <span>최대 20개 표시</span>
            </div>

            <div className="tableWrap">
              <table>
                <thead>
                  <tr>
                    <th>#</th><th>키워드</th><th>추천</th><th>PC</th><th>모바일</th><th>총 검색량</th><th>경쟁도</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((r, i) => (
                    <tr key={r.keyword}>
                      <td>{i + 1}</td>
                      <td className="keyword">
                        <strong>{r.keyword}</strong>
                        <small>{r.reason}</small>
                      </td>
                      <td><strong className="scoreNum">{r.score}</strong><br/><span className={`grade mini g-${r.grade.replaceAll(" ", "")}`}>{r.grade}</span></td>
                      <td>{typeof r.pc === "number" ? r.pc.toLocaleString() : r.pc}</td>
                      <td>{typeof r.mobile === "number" ? r.mobile.toLocaleString() : r.mobile}</td>
                      <td className="total">{r.total}</td>
                      <td><span className={`competition c-${compLabel(r.competition)}`}>{compLabel(r.competition)}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="notice">
              보조 키워드는 최대 20개만 표시합니다. 추천점수는 자체 참고 지표이며 실제 네이버 블로그 노출 난이도는 문서 수, 콘텐츠 품질, 계정 상태 등에도 영향을 받습니다.
            </div>
          </>
        ) : (
          <div className="empty">아직 조회한 키워드가 없어요.</div>
        )}
      </section>


      <section className="shell seoContent" aria-labelledby="seo-title">
        <div className="seoIntro">
          <div className="eyebrow">ABOUT KEYWORD INSIGHT</div>
          <h2 id="seo-title">네이버 키워드 검색량 조회를 간편하게</h2>
          <p>
            블로그 제목이나 콘텐츠 주제를 정할 때 검색량을 먼저 확인하면
            사람들이 실제로 찾는 키워드를 파악하는 데 도움이 됩니다.
            Keyword Insight는 네이버 검색광고 API 데이터를 활용해
            PC·모바일 월간 검색량과 경쟁도를 한 화면에서 확인할 수 있도록 만든 무료 조회 도구입니다.
          </p>
        </div>

        <div className="seoCards">
          <article>
            <strong>키워드 검색량 조회</strong>
            <p>
              입력한 키워드의 PC 검색량, 모바일 검색량, 총 검색량을 구분해 확인할 수 있습니다.
            </p>
          </article>
          <article>
            <strong>연관 키워드 추천</strong>
            <p>
              검색한 키워드와 별도로 보조 키워드를 최대 20개까지 보여주고
              검색수요와 광고 경쟁도를 반영한 추천점수를 제공합니다.
            </p>
          </article>
          <article>
            <strong>블로그 키워드 선정</strong>
            <p>
              추천점수순이나 검색량순으로 비교하고 CSV로 저장해
              글 제목과 보조 키워드를 정리할 때 활용할 수 있습니다.
            </p>
          </article>
        </div>

        <div className="seoNote">
          <h3>검색량과 경쟁도는 어떻게 활용하나요?</h3>
          <p>
            검색량이 높다고 무조건 좋은 키워드는 아닙니다. 검색수요가 충분하면서 경쟁 부담이
            상대적으로 낮은 키워드를 함께 살펴보는 것이 좋습니다. 사이트의 추천점수는
            검색수요 70%와 네이버 검색광고 경쟁도 30%를 반영한 참고용 지표이며,
            실제 네이버 블로그 노출 순위를 보장하는 수치는 아닙니다.
          </p>
        </div>
      </section>

      </div>
      <footer className="shell">Keyword Insight · Data via NAVER Search AD API</footer>
    </main>
  );
}
