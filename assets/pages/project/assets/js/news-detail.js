document.addEventListener("DOMContentLoaded", () => {
  const API_URL = "https://script.google.com/macros/s/AKfycbzkHr5sGA7cce1nwb9gyQjtJa5PV-LldhtaNrPHQhegvtGNqKsg7I2Bu8OgbFN-ed4E/exec";

  const STORAGE_KEYS = [
    "iferm_news_cache_v4",
    "iferm_news_cache_v3",
    "iferm_news_cache_v2"
  ];

  const STORAGE_TIME_KEYS = [
    "iferm_news_cache_time_v4",
    "iferm_news_cache_time_v3",
    "iferm_news_cache_time_v2"
  ];

  const CACHE_TTL = 5 * 60 * 1000;

  const newsDetail = document.getElementById("newsDetail");
  const preloader = document.getElementById("preloader");

  init();

  async function init() {
    if (!newsDetail) return;

    try {
      const params = new URLSearchParams(window.location.search);
      const slug = cleanText(params.get("slug"));
      const id = cleanText(params.get("id"));

      if (!slug && !id) {
        renderNotFound();
        hideLoader();
        return;
      }

      let item = findFromSessionCache(slug, id);

      if (!item) {
        item = await getNewsItemFromApi(slug, id);
      }

      if (!item) {
        renderNotFound();
        hideLoader();
        return;
      }

      item = normalizeItem(item);

      if (!item.title && !item.content && !item.summary) {
        renderNotFound();
        hideLoader();
        return;
      }

      document.title = `${item.title || "Xəbər Detalı"} | iFerm`;
      renderNewsDetail(item);
      waitForCoverImageThenHide();
    } catch (error) {
      console.error("Xəbər yüklənmədi:", error);
      renderErrorState("Xəbər yüklənərkən xəta baş verdi. Zəhmət olmasa daha sonra yenidən yoxlayın.");
      hideLoader();
    }
  }

  function waitForCoverImageThenHide() {
    const img = newsDetail.querySelector(".news-detail-cover img");

    if (!img) {
      hideLoader();
      return;
    }

    if (img.complete && img.naturalWidth > 0) {
      hideLoader();
      return;
    }

    img.addEventListener("load", hideLoader, { once: true });
    img.addEventListener("error", hideLoader, { once: true });
  }

  function hideLoader() {
    if (!preloader) return;

    preloader.classList.add("hide");
    document.body.classList.remove("loader-active");

    setTimeout(() => {
      if (preloader) preloader.remove();
    }, 650);
  }

  function findFromSessionCache(slug, id) {
    try {
      for (let i = 0; i < STORAGE_KEYS.length; i++) {
        const raw = sessionStorage.getItem(STORAGE_KEYS[i]);
        const rawTime = sessionStorage.getItem(STORAGE_TIME_KEYS[i]);

        if (!raw || !rawTime) continue;

        const age = Date.now() - Number(rawTime);

        if (age > CACHE_TTL) {
          sessionStorage.removeItem(STORAGE_KEYS[i]);
          sessionStorage.removeItem(STORAGE_TIME_KEYS[i]);
          continue;
        }

        const items = JSON.parse(raw);
        if (!Array.isArray(items)) continue;

        const found = items.find(item => {
          const itemSlug = cleanText(item.slug);
          const itemId = cleanText(item.id);

          if (slug && itemSlug === slug) return true;
          if (id && itemId === id) return true;

          return false;
        });

        if (found) return found;
      }

      return null;
    } catch {
      return null;
    }
  }

  async function getNewsItemFromApi(slug, id) {
    const tryList = slug
      ? [
          { action: "getNewsBySlug", slug },
          { action: "newsBySlug", slug },
          { action: "getNewsFast", publishedOnly: "true", page: "1", limit: "500" },
          { action: "getNews", publishedOnly: "true", page: "1", limit: "500" },
          { action: "listNews", publishedOnly: "true", page: "1", limit: "500" }
        ]
      : [
          { action: "getNewsById", id },
          { action: "newsById", id },
          { action: "getNewsFast", publishedOnly: "true", page: "1", limit: "500" },
          { action: "getNews", publishedOnly: "true", page: "1", limit: "500" },
          { action: "listNews", publishedOnly: "true", page: "1", limit: "500" }
        ];

    let lastError = null;

    for (const paramsObj of tryList) {
      try {
        const params = new URLSearchParams(paramsObj);

        const res = await fetch(`${API_URL}?${params.toString()}&t=${Date.now()}`, {
          method: "GET",
          cache: "no-store"
        });

        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const text = await res.text();

        let data;
        try {
          data = JSON.parse(text);
        } catch {
          throw new Error("Server JSON qaytarmadı");
        }

        const directItem = extractItemFromResponse(data);

        if (directItem) return directItem;

        const items = extractItemsFromResponse(data);

        if (Array.isArray(items)) {
          const found = items.find(item => {
            const itemSlug = cleanText(item.slug);
            const itemId = cleanText(item.id);

            if (slug && itemSlug === slug) return true;
            if (id && itemId === id) return true;

            return false;
          });

          if (found) return found;
        }

        lastError = new Error(data?.error || "Xəbər tapılmadı");
      } catch (err) {
        lastError = err;
      }
    }

    throw lastError || new Error("Xəbər tapılmadı");
  }

  function extractItemFromResponse(data) {
    if (!data) return null;
    if (data.item && typeof data.item === "object") return data.item;
    if (data.data && !Array.isArray(data.data) && typeof data.data === "object") return data.data;
    if (data.news && !Array.isArray(data.news) && typeof data.news === "object") return data.news;
    return null;
  }

  function extractItemsFromResponse(data) {
    if (!data) return null;
    if (Array.isArray(data)) return data;
    if (Array.isArray(data.items)) return data.items;
    if (Array.isArray(data.data)) return data.data;
    if (Array.isArray(data.news)) return data.news;
    if (Array.isArray(data.result)) return data.result;
    return null;
  }

  function normalizeItem(item) {
    return {
      id: cleanText(item?.id),
      title: cleanText(item?.title),
      slug: cleanText(item?.slug),
      summary: cleanText(item?.summary),
      content: cleanText(item?.content),
      image: cleanText(item?.image),
      date: normalizeDateValue(item?.date),
      category: cleanText(item?.category) || "Ümumi",
      status: cleanText(item?.status || "published").toLowerCase()
    };
  }

  function renderNewsDetail(item) {
    const summary = cleanText(item.summary);
    const content = cleanText(item.content);

    newsDetail.innerHTML = `
      <div class="news-detail-cover">
        <img
          src="${escapeAttribute(normalizeImageUrl(item.image))}"
          alt="${escapeAttribute(item.title)}"
          fetchpriority="high"
          decoding="async"
          onerror="this.onerror=null;this.src=window.getFallbackImage()"
        />
      </div>

      <div class="news-detail-body">
        <div class="news-detail-meta">
          <span class="news-detail-date">${escapeHTML(formatDate(item.date))}</span>
          ${item.category ? `<span>•</span><span>${escapeHTML(item.category)}</span>` : ""}
        </div>

        <h1 class="news-detail-title">${escapeHTML(item.title)}</h1>

        <div class="news-detail-summary">
          ${escapeHTML(summary || shortText(content, 230))}
        </div>

        <div class="news-detail-content">
          ${formatContent(content)}
        </div>

        <div class="detail-actions">
          <a href="./news-page.html" class="detail-btn secondary">Xəbərlərə qayıt</a>
        </div>
      </div>
    `;
  }

  function renderNotFound() {
    newsDetail.innerHTML = `
      <div class="news-detail-empty">
        <div class="news-detail-empty-box">
          <h2>Xəbər tapılmadı</h2>
          <p>Axtardığınız xəbər mövcud deyil və ya silinib.</p>
          <a href="./news-page.html" class="detail-btn primary">Xəbərlərə qayıt</a>
        </div>
      </div>
    `;
  }

  function renderErrorState(message) {
    newsDetail.innerHTML = `
      <div class="news-detail-empty">
        <div class="news-detail-empty-box">
          <h2>Xəta baş verdi</h2>
          <p>${escapeHTML(message)}</p>
          <a href="./news-page.html" class="detail-btn primary">Xəbərlərə qayıt</a>
        </div>
      </div>
    `;
  }

  function normalizeImageUrl(url) {
    const value = cleanText(url);

    if (!value) return getFallbackImage();
    if (value.startsWith("data:image/")) return value;
    if (value.includes("drive.google.com/thumbnail")) return value;

    let match = value.match(/drive\.google\.com\/file\/d\/([^/]+)/i);

    if (match && match[1]) {
      return `https://drive.google.com/thumbnail?id=${match[1]}&sz=w1600`;
    }

    match = value.match(/[?&]id=([^&]+)/i);

    if (match && match[1] && value.includes("drive.google.com")) {
      return `https://drive.google.com/thumbnail?id=${match[1]}&sz=w1600`;
    }

    return value;
  }

  function formatContent(content) {
    if (!content) return "<p>Məzmun əlavə edilməyib.</p>";

    return cleanText(content)
      .split(/\n{2,}/)
      .map(paragraph => paragraph.trim())
      .filter(Boolean)
      .map(paragraph => `<p>${escapeHTML(paragraph).replace(/\n/g, "<br>")}</p>`)
      .join("");
  }

  function parseDateParts(value) {
    const raw = cleanText(value);
    if (!raw) return null;

    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
      const [year, month, day] = raw.split("-");
      return { year, month, day };
    }

    if (/^\d{2}\.\d{2}\.\d{4}$/.test(raw)) {
      const [day, month, year] = raw.split(".");
      return { year, month, day };
    }

    if (/^\d{2}\/\d{2}\/\d{4}$/.test(raw)) {
      const [day, month, year] = raw.split("/");
      return { year, month, day };
    }

    const fallback = new Date(raw);

    if (!Number.isNaN(fallback.getTime())) {
      return {
        year: String(fallback.getFullYear()),
        month: String(fallback.getMonth() + 1).padStart(2, "0"),
        day: String(fallback.getDate()).padStart(2, "0")
      };
    }

    return null;
  }

  function normalizeDateValue(value) {
    const parts = parseDateParts(value);
    if (!parts) return cleanText(value);
    return `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
  }

  function formatDate(value) {
    const parts = parseDateParts(value);
    if (!parts) return "Tarix yoxdur";
    return `${String(parts.day).padStart(2, "0")}.${String(parts.month).padStart(2, "0")}.${parts.year}`;
  }

  function shortText(text, max = 230) {
    const value = cleanText(text).replace(/\s+/g, " ").trim();
    return value.length > max ? value.slice(0, max).trim() + "..." : value;
  }

  function cleanText(value) {
    if (value === null || value === undefined) return "";
    return String(value).trim();
  }

  function getFallbackImage() {
    return "data:image/svg+xml;utf8," + encodeURIComponent(`
      <svg xmlns="http://www.w3.org/2000/svg" width="1200" height="700" viewBox="0 0 1200 700">
        <defs>
          <linearGradient id="g" x1="0" x2="1">
            <stop offset="0" stop-color="#eef4ed"/>
            <stop offset="1" stop-color="#ffffff"/>
          </linearGradient>
        </defs>
        <rect width="100%" height="100%" fill="url(#g)"/>
        <circle cx="960" cy="120" r="170" fill="#efe1b8" opacity=".55"/>
        <circle cx="180" cy="610" r="210" fill="#0f5f3d" opacity=".10"/>
        <text x="50%" y="48%" dominant-baseline="middle" text-anchor="middle"
              font-family="Arial, sans-serif" font-size="42" font-weight="700" fill="#0a3f2a">iFerm</text>
        <text x="50%" y="57%" dominant-baseline="middle" text-anchor="middle"
              font-family="Arial, sans-serif" font-size="24" fill="#68766d">Şəkil yoxdur</text>
      </svg>
    `);
  }

  function escapeHTML(str) {
    return String(str ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function escapeAttribute(str) {
    return escapeHTML(str).replaceAll("`", "&#096;");
  }

  window.getFallbackImage = getFallbackImage;
});