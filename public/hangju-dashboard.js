(() => {
  if (customElements.get("hangju-dashboard")) return;
  const scriptUrl = document.currentScript.src;
  const idPattern = /^[a-z0-9_-]{2,40}$/i;
  const blogHosts = ["blog.naver.com", "m.blog.naver.com"];
  const day = 86400000;
  const dateFormat = new Intl.DateTimeFormat("ko-KR", { dateStyle: "medium", timeZone: "Asia/Seoul" });

  function parseId(input) {
    const value = input.trim();
    if (idPattern.test(value)) return value.toLowerCase();
    try {
      const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
      if (!blogHosts.includes(url.hostname) || url.username || url.password || url.port) return null;
      const path = url.pathname.split("/").filter(Boolean);
      const id = path[0]?.endsWith(".naver") ? url.searchParams.get("blogId") : path[0];
      return idPattern.test(id ?? "") ? id.toLowerCase() : null;
    } catch {
      return null;
    }
  }

  function postUrl(value, id) {
    try {
      const url = new URL(value);
      if (!blogHosts.includes(url.hostname) || !["https:", "http:"].includes(url.protocol)) return "";
      const match = url.pathname.match(/^\/([a-z0-9_-]+)\/(\d+)\/?$/i);
      if (match?.[1].toLowerCase() === id) return `https://blog.naver.com/${id}/${match[2]}`;
      const number = url.searchParams.get("logNo");
      if (url.searchParams.get("blogId")?.toLowerCase() === id && /^\d+$/.test(number ?? "")) {
        return `https://blog.naver.com/${id}/${number}`;
      }
    } catch {}
    return "";
  }

  function readFeed(xml, id) {
    const doc = new DOMParser().parseFromString(xml, "application/xml");
    const channel = doc.querySelector("rss > channel");
    if (!channel || doc.querySelector("parsererror")) throw new Error("공개 RSS 형식을 읽을 수 없어요.");
    const read = (node, key) => node.querySelector(`:scope > ${key}`)?.textContent?.trim() ?? "";
    const posts = [...channel.querySelectorAll(":scope > item")].map(item => ({
      title: read(item, "title") || "제목 없음",
      url: postUrl(read(item, "link"), id),
      date: Date.parse(read(item, "pubDate")),
      category: read(item, "category") || "카테고리 미제공",
    })).sort((a, b) => (b.date || 0) - (a.date || 0));
    return { name: read(channel, "title") || id, posts };
  }

  const sample = {
    name: "행주의 일기",
    posts: [
      ["노량진수산시장 회 맛집 포장 후기", 1, "국내여행"],
      ["신도림 초밥 오마카세 방문 후기", 4, "맛집"],
      ["삿포로에서 오타루 가는 법과 JR 기차 시간", 8, "일본여행"],
      ["후쿠오카 텐진 돈키호테 쿠폰과 면세", 9, "일본여행"],
      ["오사카 여행 준비물과 쇼핑 목록", 15, "일본여행"],
      ["밀양 1박 2일 가족여행 코스", 22, "국내여행"],
      ["시즈오카 여행에서 본 후지산", 35, "일본여행"],
    ].map(([title, ago, category]) => ({ title, date: Date.UTC(2026, 11, 11, 12) - ago * day, category })),
  };

  function node(tag, className, text) {
    const element = document.createElement(tag);
    element.className = className;
    if (text != null) element.textContent = text;
    return element;
  }

  class HangjuDashboard extends HTMLElement {
    connectedCallback() {
      if (this.shadowRoot) return;
      const root = this.attachShadow({ mode: "open" });
      const style = node("link", "");
      style.rel = "stylesheet";
      style.href = new URL("hangju-dashboard.css", scriptUrl).href;
      root.append(style);
      const wrapper = node("section", "dashboard");
      wrapper.innerHTML = `
        <header class="dash-head">
          <div class="dash-brand"><span class="mark">K</span><strong>Keyword Insight</strong><span class="version">v4</span></div>
          <span class="source">NAVER BLOG RSS</span>
        </header>
        <section class="dash-hero">
          <div class="section-label">BLOG DASHBOARD</div>
          <h1>블로그 분석</h1>
          <p>공개 글과 발행 흐름을 한 화면에서 확인하세요.</p>
          <form><label class="sr-only" for="blog-input">네이버 블로그 주소 또는 아이디</label>
            <input id="blog-input" placeholder="blog.naver.com/home5908" required maxlength="300">
            <button class="primary" type="submit">블로그 분석</button>
          </form>
          <div class="tools"><button type="button" data-demo>예시 데이터 보기</button></div>
          <div class="status" role="status" aria-live="polite">네이버 블로그 주소 또는 아이디를 입력해 주세요.</div>
        </section>
        <section class="results" aria-label="블로그 분석 결과"></section>
      `;
      root.append(wrapper);
      const form = root.querySelector("form");
      const input = root.querySelector("input");
      const status = root.querySelector(".status");
      const results = root.querySelector(".results");
      const submit = form.querySelector("button");
      const demo = root.querySelector("[data-demo]");
      const preview = this.hasAttribute("preview");
      const renderDemo = () => {
        status.classList.remove("error");
        input.value = "https://blog.naver.com/home5908";
        status.textContent = "촬영 예시 · 아래 수치와 게시글은 시연용 데이터입니다.";
        this.render(results, sample, "home5908", Date.UTC(2026, 11, 11, 12), true);
      };
      demo.addEventListener("click", renderDemo);
      form.addEventListener("submit", async event => {
        event.preventDefault();
        const id = parseId(input.value);
        results.textContent = "";
        status.classList.remove("error");
        if (!id) {
          status.classList.add("error");
          status.textContent = "네이버 블로그 주소 또는 아이디를 확인해 주세요.";
          return;
        }
        if (preview) {
          if (id === "home5908") renderDemo();
          else status.textContent = "이 촬영용 화면에서는 예시 아이디 home5908을 사용할 수 있어요.";
          return;
        }

        submit.disabled = demo.disabled = true;
        status.textContent = "네이버 공개 RSS를 불러오는 중이에요.";
        try {
          const response = await fetch(`/api/blog?id=${encodeURIComponent(id)}`);
          const data = await response.json();
          if (!response.ok) throw new Error(data.message || "블로그 조회에 실패했어요.");
          const now = Date.now();
          const feed = readFeed(data.xml, id);
          status.textContent = feed.posts.length ? `공개 RSS · ${dateFormat.format(now)} 조회` : "공개 RSS에 표시할 게시글이 없어요.";
          this.render(results, feed, id, now, false);
        } catch (error) {
          status.classList.add("error");
          status.textContent = error instanceof Error ? error.message : "블로그 조회에 실패했어요.";
        } finally {
          submit.disabled = demo.disabled = false;
        }
      });
      if (preview) status.textContent = "촬영 예시 · home5908을 입력하거나 예시 데이터 보기를 눌러 주세요.";
    }

    render(results, feed, id, now, isDemo) {
      results.textContent = "";
      const heading = node("div", "result-head");
      heading.append(node("h2", "", "블로그 분석 결과"), node("span", "chip", isDemo ? "촬영 예시" : "공개 RSS"));
      results.append(heading);
      const grid = node("div", "dash-grid");
      results.append(grid);
      const card = (title, kind = "") => {
        const section = node("article", `dash-card ${kind}`);
        section.append(node("h3", "", title));
        grid.append(section);
        return section;
      };
      const recent = feed.posts.filter(post => post.date <= now && post.date > now - 30 * day);
      const profile = card("블로그 정보", "profile");
      profile.append(node("div", "avatar", feed.name.trim()[0] || "B"));
      const profileLink = node("a", "profile-name", feed.name);
      profileLink.href = `https://blog.naver.com/${id}`;
      profileLink.target = "_blank";
      profileLink.rel = "noopener noreferrer";
      profile.append(profileLink, node("p", "muted", `@${id}`));
      const metrics = node("div", "metrics");
      for (const [label, value] of [
        ["RSS 게시글", `${feed.posts.length}건`],
        ["최근 30일 발행", `${recent.length}건`],
        ["최근 게시일", feed.posts[0]?.date ? dateFormat.format(feed.posts[0].date) : "—"],
        ["카테고리", `${new Set(feed.posts.map(p => p.category).filter(c => c !== "카테고리 미제공")).size}개`],
      ]) {
        const metric = node("div", "metric");
        metric.append(node("span", "", label), node("strong", "", value));
        metrics.append(metric);
      }
      profile.append(metrics, node("p", "caption", "집계 범위는 RSS에 포함된 공개 글입니다."));

      const ranking = card("행주 랭킹");
      ranking.append(node("p", "muted", "이 블로그의 공개 글 · 최신 발행순 TOP 5"));
      const list = node("ol", "ranking");
      for (const [index, post] of feed.posts.slice(0, 5).entries()) {
        const line = node("li", "");
        const title = node(post.url ? "a" : "span", "rank-title", post.title);
        if (post.url) {
          title.href = post.url;
          title.target = "_blank";
          title.rel = "noopener noreferrer";
        }
        line.append(node("span", "rank-number", index + 1), title);
        list.append(line);
      }
      ranking.append(list);
      if (!list.children.length) ranking.append(node("p", "caption", "표시할 공개 글이 없어요."));

      const activity = card("주간 발행 흐름");
      activity.append(node("p", "muted", "최근 4주 · RSS 기준"));
      const bins = Array.from({ length: 4 }, (_, index) => {
        const end = now - (3 - index) * 7 * day;
        return feed.posts.filter(post => post.date <= end && post.date > end - 7 * day).length;
      });
      const bars = node("div", "bars");
      const max = Math.max(1, ...bins);
      bins.forEach((count, index) => {
        const bar = node("div", "bar");
        const track = node("div", "bar-track");
        const fill = node("div", "bar-fill");
        fill.style.height = `${count / max * 100}%`;
        track.append(fill);
        bar.append(node("strong", "", count), track, node("span", "", index === 3 ? "최근 7일" : `${3 - index}주 전`));
        bars.append(bar);
      });
      activity.append(bars);

      const categories = card("카테고리 분포");
      categories.append(node("p", "muted", "RSS 제공 카테고리 · 게시글 수"));
      const counts = new Map();
      for (const post of feed.posts) counts.set(post.category, (counts.get(post.category) || 0) + 1);
      for (const [label, count] of [...counts].sort((a, b) => b[1] - a[1]).slice(0, 4)) {
        const row = node("div", "category");
        const track = node("div", "category-track");
        const fill = node("span", "");
        fill.style.width = `${count / feed.posts.length * 100}%`;
        track.append(fill);
        row.append(node("span", "", label), track, node("strong", "", count));
        categories.append(row);
      }
      if (!counts.size) categories.append(node("p", "caption", "집계할 공개 글이 없어요."));

      const unavailable = card("조회 범위");
      for (const [label, source] of [
        ["방문자·이웃·조회수", "RSS 미제공"],
        ["노출 키워드·제목 검색 순위", "검색 결과 연동 필요"],
        ["블로그 지수·전체 블로그 순위", "별도 데이터 필요"],
        ["인플루언서 현황", "별도 데이터 필요"],
      ]) {
        const row = node("div", "coverage");
        row.append(node("span", "", label), node("span", "muted", source));
        unavailable.append(row);
      }
    }
  }
  customElements.define("hangju-dashboard", HangjuDashboard);
})();
