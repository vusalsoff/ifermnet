document.addEventListener("DOMContentLoaded", () => {
  const API_URL = "https://script.google.com/macros/s/AKfycbzkHr5sGA7cce1nwb9gyQjtJa5PV-LldhtaNrPHQhegvtGNqKsg7I2Bu8OgbFN-ed4E/exec";
  const ITEMS_PER_PAGE = 6;
  const STORAGE_KEY = "iferm_news_cache_v4";
  const STORAGE_TIME_KEY = "iferm_news_cache_time_v4";
  const CACHE_TTL = 5 * 60 * 1000;

  const newsGrid = document.getElementById("newsGrid");
  const featuredSection = document.getElementById("featuredSection");
  const searchInput = document.getElementById("searchInput");
  const categoryFilter = document.getElementById("categoryFilter");
  const pagination = document.getElementById("pagination");
  const emptyState = document.getElementById("emptyState");
  const resultCount = document.getElementById("resultCount");
  const preloader = document.getElementById("preloader");

  let allItems = [];
  let filteredItems = [];
  let featuredItem = null;
  let allCategories = [];
  let currentPage = 1;
  let totalPages = 1;
  let totalItems = 0;

  init();

  async function init() {
    bindEvents();
    clearPageBeforeLoad();

    try {
      allItems = await getAllNews();

      allItems = normalizeNewsArray(allItems)
        .filter(item => item.title || item.summary || item.content)
        .sort((a, b) => compareDatesDesc(a.date, b.date));

      featuredItem = allItems[0] || null;

      allCategories = [...new Set(
        allItems.map(item => cleanText(item.category)).filter(Boolean)
      )].sort((a, b) => a.localeCompare(b, "az"));

      renderCategoryFilter();
      renderFeatured();
      applyFilters();

      hideLoader();
    } catch (error) {
      console.error("Xəbərlər yüklənmədi:", error);
      renderErrorState("Xəbərlər yüklənərkən xəta baş verdi. Zəhmət olmasa daha sonra yenidən yoxlayın.");
      hideLoader();
    }
  }

  function clearPageBeforeLoad() {
    if (newsGrid) newsGrid.innerHTML = "";
    if (pagination) pagination.innerHTML = "";
    if (featuredSection) {
      featuredSection.classList.add("hidden");
      featuredSection.innerHTML = "";
    }
    if (emptyState) emptyState.classList.add("hidden");
    if (resultCount) resultCount.textContent = "Xəbərlər yüklənir...";
  }

  function hideLoader() {
    if (!preloader) return;

    preloader.classList.add("hide");
    document.body.classList.remove("loader-active");

    setTimeout(() => {
      preloader.remove();
    }, 650);
  }

  function bindEvents() {
    if (searchInput) {
      searchInput.addEventListener("input", debounce(() => {
        currentPage = 1;
        applyFilters();
      }, 160));
    }

    if (categoryFilter) {
      categoryFilter.addEventListener("change", () => {
        currentPage = 1;
        applyFilters();
      });
    }
  }

  async function getAllNews() {
    const cached = getSessionCache();

    if (cached && Array.isArray(cached)) {
      return cached;
    }

    const tryList = [
      { action: "getNewsFast", publishedOnly: "true", page: "1", limit: "500" },
      { action: "getNews", publishedOnly: "true", page: "1", limit: "500" },
      { action: "listNews", publishedOnly: "true", page: "1", limit: "500" },
      { action: "getNewsFast", page: "1", limit: "500" },
      { action: "getNews", page: "1", limit: "500" },
      { action: "listNews", page: "1", limit: "500" }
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

        const items = extractItemsFromResponse(data);

        if (Array.isArray(items)) {
          setSessionCache(items);
          return items;
        }

        lastError = new Error(data?.error || "Xəbərlər alınmadı");
      } catch (err) {
        lastError = err;
      }
    }

    throw lastError || new Error("Xəbərlər alınmadı");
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

  function normalizeNewsArray(items) {
    if (!Array.isArray(items)) return [];

    return items.map((item, index) => ({
      id: cleanText(item?.id) || String(index + 1),
      title: cleanText(item?.title),
      slug: cleanText(item?.slug) || makeSlug(item?.title, index),
      summary: cleanText(item?.summary),
      content: cleanText(item?.content),
      image: cleanText(item?.image),
      date: normalizeDateValue(item?.date),
      category: cleanText(item?.category) || "Ümumi",
      status: cleanText(item?.status || "published").toLowerCase()
    }));
  }

  function applyFilters() {
    const query = normalizeAzeri(cleanText(searchInput?.value).toLowerCase());
    const category = normalizeAzeri(cleanText(categoryFilter?.value || "all").toLowerCase());

    filteredItems = allItems.filter(item => {
      const itemCategory = normalizeAzeri(cleanText(item.category).toLowerCase());
      const matchCategory = category === "all" || itemCategory === category;

      if (!matchCategory) return false;
      if (!query) return true;

      const haystack = normalizeAzeri([
        item.title,
        item.summary,
        item.content,
        item.category,
        item.slug,
        item.date
      ].join(" ").toLowerCase());

      return haystack.includes(query);
    });

    totalItems = filteredItems.length;
    totalPages = Math.max(1, Math.ceil(totalItems / ITEMS_PER_PAGE));

    if (currentPage > totalPages) currentPage = totalPages;

    renderResultCount();
    renderNews();
    renderPagination();
    toggleEmptyState();
  }

  function renderCategoryFilter() {
    if (!categoryFilter) return;

    const currentValue = cleanText(categoryFilter.value || "all");

    categoryFilter.innerHTML = `
      <option value="all">Bütün kateqoriyalar</option>
      ${allCategories.map(cat => `
        <option value="${escapeAttribute(cat)}">${escapeHTML(cat)}</option>
      `).join("")}
    `;

    const exists = [...categoryFilter.options].some(opt => opt.value === currentValue);
    categoryFilter.value = exists ? currentValue : "all";
  }

  function renderFeatured() {
    if (!featuredSection) return;

    if (!featuredItem) {
      featuredSection.classList.add("hidden");
      featuredSection.innerHTML = "";
      return;
    }

    featuredSection.classList.remove("hidden");

    featuredSection.innerHTML = `
      <article class="featured-card">
        <div class="featured-media">
          <img
            src="${escapeAttribute(normalizeImageUrl(featuredItem.image))}"
            alt="${escapeAttribute(featuredItem.title)}"
            fetchpriority="high"
            decoding="async"
            onerror="this.onerror=null;this.src=window.getFallbackImage()"
          />
        </div>

        <div class="featured-content">
          <span class="featured-badge">Seçilmiş xəbər</span>

          <div class="featured-meta">
            <span>${escapeHTML(featuredItem.category || "Ümumi")}</span>
            <span>•</span>
            <span>${escapeHTML(formatDate(featuredItem.date))}</span>
          </div>

          <h2 class="featured-title">${escapeHTML(featuredItem.title)}</h2>

          <p class="featured-summary">
            ${escapeHTML(featuredItem.summary || shortText(featuredItem.content, 190))}
          </p>

          <a class="read-more-btn" href="./news-detail.html?slug=${encodeURIComponent(featuredItem.slug)}">
            Ətraflı bax
          </a>
        </div>
      </article>
    `;
  }

  function renderNews() {
    if (!newsGrid) return;

    if (!filteredItems.length) {
      newsGrid.innerHTML = "";
      return;
    }

    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    const pageItems = filteredItems.slice(start, start + ITEMS_PER_PAGE);

    newsGrid.innerHTML = pageItems.map((item, index) => `
      <article class="news-card">
        <div class="news-image-wrap">
          <img
            src="${escapeAttribute(normalizeImageUrl(item.image))}"
            alt="${escapeAttribute(item.title)}"
            ${index < 2 ? 'fetchpriority="high"' : 'loading="lazy"'}
            decoding="async"
            onerror="this.onerror=null;this.src=window.getFallbackImage()"
          />
        </div>

        <div class="news-content">
          <div class="news-meta">
            <span>${escapeHTML(item.category || "Ümumi")}</span>
            <span>•</span>
            <span class="news-date">${escapeHTML(formatDate(item.date))}</span>
          </div>

          <h3 class="news-title">${escapeHTML(item.title)}</h3>

          <p class="news-summary">
            ${escapeHTML(item.summary || shortText(item.content, 125))}
          </p>

          <div class="news-footer">
            <a class="news-link" href="./news-detail.html?slug=${encodeURIComponent(item.slug)}">
              Ətraflı bax
            </a>
          </div>
        </div>
      </article>
    `).join("");
  }

  function renderPagination() {
    if (!pagination) return;

    pagination.innerHTML = "";

    if (totalPages <= 1) return;

    let html = `
      <button type="button" ${currentPage === 1 ? "disabled" : ""} data-page="prev">‹</button>
    `;

    for (let i = 1; i <= totalPages; i++) {
      html += `
        <button type="button" class="${i === currentPage ? "active" : ""}" data-page="${i}">
          ${i}
        </button>
      `;
    }

    html += `
      <button type="button" ${currentPage === totalPages ? "disabled" : ""} data-page="next">›</button>
    `;

    pagination.innerHTML = html;

    pagination.querySelectorAll("button").forEach(button => {
      button.addEventListener("click", () => {
        const page = button.dataset.page;

        if (page === "prev" && currentPage > 1) currentPage--;
        else if (page === "next" && currentPage < totalPages) currentPage++;
        else if (!Number.isNaN(Number(page))) currentPage = Number(page);

        renderNews();
        renderPagination();

        window.scrollTo({
          top: document.querySelector(".section-head")?.offsetTop - 90 || 0,
          behavior: "smooth"
        });
      });
    });
  }

  function renderResultCount() {
    if (!resultCount) return;
    resultCount.textContent = `${totalItems} xəbər tapıldı`;
  }

  function toggleEmptyState() {
    const hasNews = filteredItems.length > 0;

    if (emptyState) emptyState.classList.toggle("hidden", hasNews);
    if (newsGrid) newsGrid.classList.toggle("hidden", !hasNews);
  }

  function renderErrorState(message) {
    if (featuredSection) {
      featuredSection.classList.add("hidden");
      featuredSection.innerHTML = "";
    }

    if (newsGrid) newsGrid.innerHTML = "";
    if (pagination) pagination.innerHTML = "";
    if (resultCount) resultCount.textContent = "0 xəbər tapıldı";

    if (emptyState) {
      emptyState.classList.remove("hidden");
      emptyState.innerHTML = `
        <h3>Xəta baş verdi</h3>
        <p>${escapeHTML(message)}</p>
      `;
    }
  }

  function getSessionCache() {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      const rawTime = sessionStorage.getItem(STORAGE_TIME_KEY);

      if (!raw || !rawTime) return null;

      const age = Date.now() - Number(rawTime);

      if (age > CACHE_TTL) {
        sessionStorage.removeItem(STORAGE_KEY);
        sessionStorage.removeItem(STORAGE_TIME_KEY);
        return null;
      }

      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  function setSessionCache(items) {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(items));
      sessionStorage.setItem(STORAGE_TIME_KEY, String(Date.now()));
    } catch {}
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

  function compareDatesDesc(a, b) {
    const da = normalizeDateValue(a);
    const db = normalizeDateValue(b);

    const timeA = new Date(da + "T00:00:00").getTime() || 0;
    const timeB = new Date(db + "T00:00:00").getTime() || 0;

    return timeB - timeA;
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

  function shortText(text, max = 140) {
    const value = cleanText(text).replace(/\s+/g, " ").trim();
    return value.length > max ? value.slice(0, max).trim() + "..." : value;
  }

  function makeSlug(title, index) {
    const value = cleanText(title)
      .toLowerCase()
      .replaceAll("ə", "e")
      .replaceAll("ö", "o")
      .replaceAll("ü", "u")
      .replaceAll("ı", "i")
      .replaceAll("ğ", "g")
      .replaceAll("ş", "s")
      .replaceAll("ç", "c")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");

    return value || `xeber-${index + 1}`;
  }

  function normalizeAzeri(value) {
    return cleanText(value)
      .toLowerCase()
      .replaceAll("ə", "e")
      .replaceAll("ö", "o")
      .replaceAll("ü", "u")
      .replaceAll("ı", "i")
      .replaceAll("ğ", "g")
      .replaceAll("ş", "s")
      .replaceAll("ç", "c");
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

  function debounce(callback, delay = 160) {
    let timeout;

    return (...args) => {
      clearTimeout(timeout);
      timeout = setTimeout(() => callback(...args), delay);
    };
  }

  window.getFallbackImage = getFallbackImage;
});