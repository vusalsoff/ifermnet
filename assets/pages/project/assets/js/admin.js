const APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbzkHr5sGA7cce1nwb9gyQjtJa5PV-LldhtaNrPHQhegvtGNqKsg7I2Bu8OgbFN-ed4E/exec";


const ADMIN_CACHE_KEY = "iferm_admin_news_cache_v4";
const ADMIN_CACHE_TIME_KEY = "iferm_admin_news_cache_time_v4";
const ADMIN_CACHE_TTL = 2 * 60 * 1000;

const ADMIN_SESSION_STORAGE_KEY =
  (typeof window !== "undefined" && window.AUTH_SESSION_KEY)
    ? window.AUTH_SESSION_KEY
    : "iferm_admin_session";

const form = document.getElementById("newsForm");
const statusBox = document.getElementById("statusBox");

const titleInput = document.getElementById("title");
const slugInput = document.getElementById("slug");
const dateInput = document.getElementById("date");
const categoryInput = document.getElementById("category");
const summaryInput = document.getElementById("summary");
const contentInput = document.getElementById("content");
const statusInput = document.getElementById("status");

const imageFileInput = document.getElementById("imageFile");
const previewBox = document.getElementById("previewBox");
const previewImage = document.getElementById("previewImage");
const previewPlaceholder = document.getElementById("previewPlaceholder");

const editingIdInput = document.getElementById("editingId");
const submitBtn = document.getElementById("submitBtn");
const cancelEditBtn = document.getElementById("cancelEditBtn");
const formTitle = document.getElementById("formTitle");
const newsTableBody = document.getElementById("newsTableBody");
const tableSearchInput = document.getElementById("tableSearchInput");
const logoutBtn = document.getElementById("logoutBtn");

const adminProfileName = document.getElementById("adminProfileName");
const adminProfileEmail = document.getElementById("adminProfileEmail");
const adminProfileRole = document.getElementById("adminProfileRole");
const adminProfileAvatar = document.getElementById("adminProfileAvatar");

let newsList = [];
let filteredNewsList = [];

document.addEventListener("DOMContentLoaded", async () => {
  try {
    bindStaticEvents();
    hydrateAdminProfile();
    setTodayIfEmpty();
    syncPreviewState();
    await loadNews();
  } catch (error) {
    console.error(error);
    showStatus("Başlanğıc zamanı xəta baş verdi: " + error.message, "error");
  }
});

function bindStaticEvents() {
  if (titleInput && slugInput) {
    titleInput.addEventListener("input", () => {
      if (!slugInput.dataset.edited) {
        slugInput.value = slugify(titleInput.value);
      }
    });

    slugInput.addEventListener("input", () => {
      slugInput.dataset.edited = "true";
    });
  }

  if (imageFileInput) {
    imageFileInput.addEventListener("change", handleImagePreview);
  }

  if (form) {
    form.addEventListener("submit", onSubmitForm);
  }

  if (cancelEditBtn) {
    cancelEditBtn.addEventListener("click", resetFormState);
  }

  const resetBtn = document.getElementById("resetBtn");
  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      setTimeout(() => resetFormState(), 0);
    });
  }

  if (tableSearchInput) {
    tableSearchInput.addEventListener("input", applySearchFilter);
  }

  if (logoutBtn) {
    logoutBtn.addEventListener("click", handleLogout);
  }
}

function hydrateAdminProfile() {
  let session = null;

  try {
    session =
      JSON.parse(sessionStorage.getItem(ADMIN_SESSION_STORAGE_KEY) || "null") ||
      JSON.parse(localStorage.getItem(ADMIN_SESSION_STORAGE_KEY) || "null");
  } catch (err) {
    session = null;
  }

  const name =
    cleanText(session?.name) ||
    cleanText(session?.fullName) ||
    cleanText(session?.username) ||
    "Admin";

  const email =
    cleanText(session?.email) ||
    "admin@iferm.az";

  const role =
    cleanText(session?.role) ||
    "admin";

  if (adminProfileName) adminProfileName.textContent = name;
  if (adminProfileEmail) adminProfileEmail.textContent = email;
  if (adminProfileRole) adminProfileRole.textContent = "Rol: " + role;
  if (adminProfileAvatar) adminProfileAvatar.textContent = (name.charAt(0) || "A").toUpperCase();
}

function handleLogout() {
  try { sessionStorage.removeItem(ADMIN_SESSION_STORAGE_KEY); } catch (err) {}
  try { localStorage.removeItem(ADMIN_SESSION_STORAGE_KEY); } catch (err) {}

  showStatus("Çıxış edildi.", "success");

  setTimeout(() => {
    const paths = ["./login.html", "login.html", "../login.html"];
    for (const path of paths) {
      try {
        window.location.href = path;
        return;
      } catch (err) {}
    }
    window.location.reload();
  }, 250);
}

function setTodayIfEmpty() {
  if (dateInput && !dateInput.value) {
    dateInput.value = new Date().toISOString().split("T")[0];
  }
}

function handleImagePreview() {
  const file = imageFileInput?.files?.[0];

  if (!file) {
    if (!editingIdInput?.value && previewImage) {
      previewImage.removeAttribute("src");
    }
    syncPreviewState();
    return;
  }

  const reader = new FileReader();
  reader.onload = (e) => {
    if (previewImage) {
      previewImage.src = e.target.result;
      previewImage.onerror = () => {
        previewImage.src = getFallbackImage();
      };
    }
    syncPreviewState();
  };
  reader.readAsDataURL(file);
}

function syncPreviewState() {
  if (!previewImage || !previewBox) return;

  const src = (previewImage.getAttribute("src") || "").trim();
  const visible = !!src;

  previewImage.style.display = visible ? "block" : "none";
  previewBox.style.display = "flex";

  if (previewPlaceholder) {
    previewPlaceholder.style.display = visible ? "none" : "block";
  }
}

async function onSubmitForm(e) {
  e.preventDefault();

  const isEditing = Boolean(editingIdInput?.value);
  const file = imageFileInput?.files?.[0];

  const title = cleanText(titleInput?.value);
  const slug = cleanText(slugInput?.value) || slugify(title);
  const date = normalizeDateValue(dateInput?.value);
  const category = cleanText(categoryInput?.value);
  const summary = cleanText(summaryInput?.value);
  const content = cleanText(contentInput?.value);
  const status = cleanText(statusInput?.value).toLowerCase() || "draft";

  if (!title || !date || !category || !summary || !content) {
    showStatus("Bütün vacib xanaları doldur.", "error");
    return;
  }

  if (!isEditing && !file) {
    showStatus("Yeni xəbər üçün şəkil yükləməlisən.", "error");
    return;
  }

  try {
    toggleSubmitState(true, isEditing ? "Yenilənir..." : "Əlavə olunur...");
    showStatus(isEditing ? "Xəbər yenilənir..." : "Xəbər əlavə olunur...", "success");

    let imageBase64 = "";
    let imageName = "";
    let imageType = "";

    if (file) {
      const base64Data = await fileToBase64(file);
      imageBase64 = String(base64Data).split(",")[1] || "";
      imageName = file.name || "";
      imageType = file.type || "image/jpeg";
    }

    const payload = {
      action: isEditing ? "update" : "create",
      id: isEditing ? String(editingIdInput.value) : String(Date.now()),
      title,
      slug,
      summary,
      content,
      date,
      category,
      status,
      imageFile: imageBase64,
      imageFileName: imageName,
      imageFileType: imageType
    };

    const data = await postJSON(payload);

    if (!isSuccessResponse(data)) {
      throw new Error(getErrorMessage(data) || "Əməliyyat alınmadı");
    }

    clearAdminCache();
    showStatus(
      isEditing ? "Xəbər uğurla yeniləndi." : "Xəbər uğurla əlavə olundu.",
      "success"
    );

    resetFormState();
    await loadNews(true);
  } catch (error) {
    console.error("Submit error:", error);
    showStatus("Xəta baş verdi: " + error.message, "error");
  } finally {
    toggleSubmitState(false);
  }
}

async function loadNews(forceFresh = false) {
  try {
    if (!newsTableBody) return;

    newsTableBody.innerHTML = `
      <tr>
        <td colspan="6" class="empty-row">Yüklənir...</td>
      </tr>
    `;

    let items = !forceFresh ? getAdminCache() : null;

    if (!items) {
      items = await fetchAllNewsFromApi();
      setAdminCache(items);
    }

    newsList = normalizeNewsArray(items)
      .sort((a, b) => compareDatesDesc(a.date, b.date));

    filteredNewsList = newsList.slice();
    applySearchFilter();
  } catch (error) {
    console.error("loadNews error:", error);

    if (newsTableBody) {
      newsTableBody.innerHTML = `
        <tr>
          <td colspan="6" class="empty-row">Xəbərlər yüklənmədi.</td>
        </tr>
      `;
    }

    showStatus("Xəbərlər yüklənmədi: " + error.message, "error");
  }
}

function normalizeNewsArray(items) {
  if (!Array.isArray(items)) return [];

  return items.map((item, index) => ({
    id: cleanText(item?.id) || String(index + 1),
    title: cleanText(item?.title),
    slug: cleanText(item?.slug) || slugify(item?.title || `news-${index + 1}`),
    summary: cleanText(item?.summary),
    content: cleanText(item?.content),
    image: normalizeImageUrl(item?.image || ""),
    date: normalizeDateValue(item?.date),
    category: cleanText(item?.category),
    status: cleanText(item?.status || "draft").toLowerCase()
  }));
}

function applySearchFilter() {
  const query = cleanText(tableSearchInput?.value).toLowerCase();

  if (!query) {
    filteredNewsList = newsList.slice();
  } else {
    filteredNewsList = newsList.filter((item) => {
      const haystack = [
        item.title,
        item.slug,
        item.summary,
        item.content,
        item.category,
        item.date,
        item.status
      ].join(" ").toLowerCase();

      return haystack.includes(query);
    });
  }

  renderTable();
}

async function fetchAllNewsFromApi() {
  const tryList = [
    { action: "getNewsFast", publishedOnly: "false", page: "1", limit: "500" },
    { action: "getNews", publishedOnly: "false", page: "1", limit: "500" },
    { action: "listNews", publishedOnly: "false", page: "1", limit: "500" },
    { action: "getNewsFast", page: "1", limit: "500" },
    { action: "getNews", page: "1", limit: "500" },
    { action: "listNews", page: "1", limit: "500" },
    { action: "getAllNews", page: "1", limit: "500" },
    { action: "newsList", page: "1", limit: "500" }
  ];

  let lastError = null;

  for (const paramsObj of tryList) {
    try {
      const params = new URLSearchParams(paramsObj);
      const res = await fetch(`${APPS_SCRIPT_URL}?${params.toString()}`, {
        method: "GET",
        cache: "no-store"
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const text = await res.text();
      let data;

      try {
        data = JSON.parse(text);
      } catch (error) {
        throw new Error("Server JSON qaytarmadı: " + text.slice(0, 300));
      }

      const extracted = extractItemsFromResponse(data);

      if (Array.isArray(extracted)) {
        return extracted;
      }

      lastError = new Error(getErrorMessage(data) || "Uyğun xəbər listi tapılmadı");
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
  if (Array.isArray(data.rows)) return data.rows;
  if (data.success === false) return null;

  return null;
}

function renderTable() {
  if (!newsTableBody) return;

  const list = Array.isArray(filteredNewsList) ? filteredNewsList : newsList;

  if (!list.length) {
    newsTableBody.innerHTML = `
      <tr>
        <td colspan="6" class="empty-row">Uyğun xəbər tapılmadı.</td>
      </tr>
    `;
    return;
  }

  newsTableBody.innerHTML = list.map((item) => `
    <tr>
      <td data-label="Media">
        <img
          class="thumb"
          src="${escapeHtml(item.image || getFallbackImage())}"
          alt="${escapeHtml(item.title || "")}"
          loading="lazy"
          decoding="async"
          onerror="this.onerror=null;this.src=window.getFallbackImage()"
        />
      </td>
      <td data-label="Xəbər">
        <div class="news-cell">
          <strong>${escapeHtml(item.title || "Adsız xəbər")}</strong>
          <span>${escapeHtml(item.summary || "Qısa xülasə yoxdur")}</span>
        </div>
      </td>
      <td data-label="Tarix">${escapeHtml(formatDate(item.date))}</td>
      <td data-label="Kateqoriya">${escapeHtml(item.category || "")}</td>
      <td data-label="Status">
        <span class="status-badge ${item.status === "published" ? "published" : "draft"}">
          ${escapeHtml(item.status || "")}
        </span>
      </td>
      <td data-label="İdarəetmə">
        <div class="action-stack">
          <button class="mini-btn edit" data-id="${escapeHtml(String(item.id))}" type="button">Edit</button>
          <button class="mini-btn delete" data-id="${escapeHtml(String(item.id))}" type="button">Sil</button>
        </div>
      </td>
    </tr>
  `).join("");

  bindRowActions();
}

function bindRowActions() {
  if (!newsTableBody) return;

  newsTableBody.querySelectorAll(".mini-btn.edit").forEach((btn) => {
    btn.addEventListener("click", () => {
      const item = newsList.find((x) => String(x.id) === String(btn.dataset.id));
      if (!item) return;

      if (editingIdInput) editingIdInput.value = item.id;
      if (titleInput) titleInput.value = item.title || "";
      if (slugInput) slugInput.value = item.slug || "";
      if (dateInput) dateInput.value = item.date || "";
      if (categoryInput) categoryInput.value = item.category || "";
      if (summaryInput) summaryInput.value = item.summary || "";
      if (contentInput) contentInput.value = item.content || "";
      if (statusInput) statusInput.value = item.status || "published";

      if (previewImage) {
        if (item.image) {
          previewImage.src = normalizeImageUrl(item.image);
        } else {
          previewImage.removeAttribute("src");
        }
      }

      syncPreviewState();

      if (formTitle) formTitle.textContent = "Xəbəri yenilə";
      if (submitBtn) {
        submitBtn.textContent = "Xəbəri yenilə";
        submitBtn.dataset.originalText = "Xəbəri yenilə";
      }
      if (cancelEditBtn) cancelEditBtn.style.display = "inline-flex";

      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  });

  newsTableBody.querySelectorAll(".mini-btn.delete").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.dataset.id;
      const confirmed = confirm("Bu xəbəri silmək istədiyinə əminsən?");
      if (!confirmed) return;

      try {
        showStatus("Xəbər silinir...", "success");

        const data = await postJSON({
          action: "delete",
          id
        });

        if (!isSuccessResponse(data)) {
          throw new Error(getErrorMessage(data) || "Silinmədi");
        }

        clearAdminCache();
        showStatus("Xəbər silindi.", "success");

        if (String(editingIdInput?.value) === String(id)) {
          resetFormState();
        }

        await loadNews(true);
      } catch (error) {
        console.error("Delete error:", error);
        showStatus("Silmə zamanı xəta: " + error.message, "error");
      }
    });
  });
}

function resetFormState() {
  if (form) form.reset();

  if (editingIdInput) editingIdInput.value = "";
  if (formTitle) formTitle.textContent = "Məzmunun idarə edilməsi";

  if (submitBtn) {
    submitBtn.textContent = "Təsdiqlə və paylaş";
    submitBtn.dataset.originalText = "Təsdiqlə və paylaş";
  }

  if (cancelEditBtn) {
    cancelEditBtn.style.display = "none";
  }

  if (previewImage) {
    previewImage.removeAttribute("src");
  }

  syncPreviewState();

  if (slugInput) {
    delete slugInput.dataset.edited;
  }

  setTodayIfEmpty();
}

async function postJSON(payload) {
  const res = await fetch(APPS_SCRIPT_URL, {
    method: "POST",
    headers: {
      "Content-Type": "text/plain;charset=utf-8"
    },
    body: JSON.stringify(payload)
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }

  const text = await res.text();

  let data;
  try {
    data = JSON.parse(text);
  } catch (error) {
    throw new Error("POST cavabı JSON deyil: " + text.slice(0, 300));
  }

  return data;
}

function isSuccessResponse(data) {
  if (!data) return false;
  if (data.success === true) return true;
  if (data.ok === true) return true;
  if (data.status === "success") return true;
  if (data.result === "success") return true;
  return false;
}

function getErrorMessage(data) {
  if (!data) return "Naməlum xəta";
  return data.error || data.message || data.msg || data.reason || "Naməlum xəta";
}

function getAdminCache() {
  try {
    const raw = sessionStorage.getItem(ADMIN_CACHE_KEY);
    const rawTime = sessionStorage.getItem(ADMIN_CACHE_TIME_KEY);

    if (!raw || !rawTime) return null;

    const age = Date.now() - Number(rawTime);

    if (age > ADMIN_CACHE_TTL) {
      clearAdminCache();
      return null;
    }

    const items = JSON.parse(raw);
    return Array.isArray(items) ? items : null;
  } catch (err) {
    return null;
  }
}

function setAdminCache(items) {
  try {
    sessionStorage.setItem(ADMIN_CACHE_KEY, JSON.stringify(items || []));
    sessionStorage.setItem(ADMIN_CACHE_TIME_KEY, String(Date.now()));
  } catch (err) {}
}

function clearAdminCache() {
  try {
    sessionStorage.removeItem(ADMIN_CACHE_KEY);
    sessionStorage.removeItem(ADMIN_CACHE_TIME_KEY);
  } catch (err) {}
}

function toggleSubmitState(disabled, text = "") {
  if (!submitBtn) return;

  if (!submitBtn.dataset.originalText) {
    submitBtn.dataset.originalText = submitBtn.textContent;
  }

  submitBtn.disabled = disabled;
  submitBtn.textContent = disabled ? text : submitBtn.dataset.originalText;
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function showStatus(message, type = "success") {
  if (!statusBox) return;
  statusBox.textContent = message;
  statusBox.className = `admin-status ${type}`;
  statusBox.style.display = message ? "block" : "none";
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
  return new Date(db + "T00:00:00").getTime() - new Date(da + "T00:00:00").getTime();
}

function slugify(text) {
  return String(text || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ə/g, "e")
    .replace(/ı/g, "i")
    .replace(/ö/g, "o")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ç/g, "c")
    .replace(/ğ/g, "g")
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function cleanText(value) {
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

function getFallbackImage() {
  return (
    "data:image/svg+xml;utf8," +
    encodeURIComponent(`
      <svg xmlns="http://www.w3.org/2000/svg" width="1200" height="700" viewBox="0 0 1200 700">
        <rect width="100%" height="100%" fill="#eef3ef"/>
        <text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle"
              font-family="Arial, sans-serif" font-size="36" fill="#6b7b70">
          Şəkil yoxdur
        </text>
      </svg>
    `)
  );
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

  if (value.includes("drive.google.com/uc?")) {
    return value;
  }

  return value;
}

function escapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

window.getFallbackImage = getFallbackImage;