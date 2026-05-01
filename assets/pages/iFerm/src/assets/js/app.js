const WEB_APP_URL = "https://script.google.com/macros/s/AKfycbxHKGWeGbrvpgqBFIWwkjR8wp7r06Z5LzjT_svJDFmXuJEeFs36xnst2212w6-V1SHq/exec";

//"https://script.google.com/macros/s/AKfycbxrA2M0mNZ-i-l3rnra5ANRPxA_YqVeMYYr4FMokdWfaMRkSEsY4f7hnZmDx5dlpclCKw/exec";

// ======================================================
// AUTH / USER HELPERS
// ======================================================
function getCurrentUser() {
  return JSON.parse(localStorage.getItem("ifermCurrentUser")) || null;
}

function goToHome() {
  window.location.href = "../../../index.html";
}

function logout() {
  localStorage.removeItem("ifermCurrentUser");
  goToHome();
}

function guardRole(expectedRole) {
  const user = getCurrentUser();
  if (!user || user.role !== expectedRole) {
    goToHome();
    return null;
  }
  return user;
}

function fillUserMini(user, roleTitle) {
  const miniName = document.getElementById("miniUserName");
  const miniRole = document.getElementById("miniUserRole");

  if (miniName) miniName.textContent = user.fullName || roleTitle;
  if (miniRole) miniRole.textContent = roleTitle;
}

function fillHeaderName(user) {
  const el = document.getElementById("headerUserName");
  if (el) el.textContent = user.fullName || "";
}

// ======================================================
// FETCH HELPERS
// ======================================================
async function fetchJSON(url, options = {}) {
  const response = await fetch(url, options);
  if (!response.ok) {
    throw new Error(`HTTP xətası: ${response.status}`);
  }
  return response.json();
}

async function getUsersByRole(role) {
  return fetchJSON(`${WEB_APP_URL}?action=getUsersByRole&role=${encodeURIComponent(role)}`);
}

async function createOrderRequest(payload) {
  const formData = new URLSearchParams();

  Object.keys(payload).forEach(key => {
    formData.append(key, payload[key] ?? "");
  });

  formData.append("action", "createOrder");

  const response = await fetch(WEB_APP_URL, {
    method: "POST",
    body: formData
  });

  if (!response.ok) {
    throw new Error(`POST xətası: ${response.status}`);
  }

  return response.json();
}

async function getOrdersByFarmer(farmerId) {
  return fetchJSON(`${WEB_APP_URL}?action=getOrdersByFarmer&farmerId=${encodeURIComponent(farmerId)}`);
}

async function getOrdersByWorker(workerId) {
  return fetchJSON(`${WEB_APP_URL}?action=getOrdersByWorker&workerId=${encodeURIComponent(workerId)}`);
}

// ======================================================
// AZERBAIJAN BASE LOCATIONS
// ======================================================
const AZ_REGIONS = [
  { region: "Bakı", city: "Bakı", lat: 40.4093, lng: 49.8671 },
  { region: "Sumqayıt", city: "Sumqayıt", lat: 40.5897, lng: 49.6686 },
  { region: "Xırdalan", city: "Abşeron", lat: 40.4481, lng: 49.7550 },
  { region: "Gəncə", city: "Gəncə", lat: 40.6828, lng: 46.3606 },
  { region: "Mingəçevir", city: "Mingəçevir", lat: 40.7639, lng: 47.0595 },
  { region: "Şəki", city: "Şəki", lat: 41.1919, lng: 47.1706 },
  { region: "Qəbələ", city: "Qəbələ", lat: 40.9814, lng: 47.8451 },
  { region: "İsmayıllı", city: "İsmayıllı", lat: 40.7849, lng: 48.1514 },
  { region: "Şamaxı", city: "Şamaxı", lat: 40.6314, lng: 48.6414 },
  { region: "Quba", city: "Quba", lat: 41.3662, lng: 48.5134 },
  { region: "Qusar", city: "Qusar", lat: 41.4275, lng: 48.4302 },
  { region: "Xaçmaz", city: "Xaçmaz", lat: 41.4643, lng: 48.8057 },
  { region: "Lənkəran", city: "Lənkəran", lat: 38.7543, lng: 48.8506 },
  { region: "Astara", city: "Astara", lat: 38.4556, lng: 48.8749 },
  { region: "Masallı", city: "Masallı", lat: 39.0353, lng: 48.6654 },
  { region: "Lerik", city: "Lerik", lat: 38.7736, lng: 48.4151 },
  { region: "Yardımlı", city: "Yardımlı", lat: 38.9077, lng: 48.2405 },
  { region: "Cəlilabad", city: "Cəlilabad", lat: 39.2052, lng: 48.4919 },
  { region: "Biləsuvar", city: "Biləsuvar", lat: 39.4583, lng: 48.5450 },
  { region: "Salyan", city: "Salyan", lat: 39.5962, lng: 48.9848 },
  { region: "Neftçala", city: "Neftçala", lat: 39.3768, lng: 49.2470 },
  { region: "Saatlı", city: "Saatlı", lat: 39.9321, lng: 48.3680 },
  { region: "Sabirabad", city: "Sabirabad", lat: 40.0087, lng: 48.4770 },
  { region: "İmişli", city: "İmişli", lat: 39.8709, lng: 48.0590 },
  { region: "Kürdəmir", city: "Kürdəmir", lat: 40.3453, lng: 48.1519 },
  { region: "Ucar", city: "Ucar", lat: 40.5190, lng: 47.6542 },
  { region: "Göyçay", city: "Göyçay", lat: 40.6506, lng: 47.7422 },
  { region: "Ağsu", city: "Ağsu", lat: 40.5703, lng: 48.4009 },
  { region: "Zərdab", city: "Zərdab", lat: 40.2199, lng: 47.7105 },
  { region: "Yevlax", city: "Yevlax", lat: 40.6183, lng: 47.1501 },
  { region: "Bərdə", city: "Bərdə", lat: 40.3758, lng: 47.1262 },
  { region: "Ağcabədi", city: "Ağcabədi", lat: 40.0528, lng: 47.4594 },
  { region: "Beyləqan", city: "Beyləqan", lat: 39.7756, lng: 47.6186 },
  { region: "Füzuli", city: "Füzuli", lat: 39.6009, lng: 47.1453 },
  { region: "Ağdam", city: "Ağdam", lat: 39.9937, lng: 46.9274 },
  { region: "Tərtər", city: "Tərtər", lat: 40.3444, lng: 46.9328 },
  { region: "Tovuz", city: "Tovuz", lat: 40.9925, lng: 45.6284 },
  { region: "Qazax", city: "Qazax", lat: 41.0925, lng: 45.3656 },
  { region: "Ağstafa", city: "Ağstafa", lat: 41.1189, lng: 45.4539 },
  { region: "Şəmkir", city: "Şəmkir", lat: 40.8298, lng: 46.0178 },
  { region: "Samux", city: "Samux", lat: 40.7648, lng: 46.4087 },
  { region: "Göygöl", city: "Göygöl", lat: 40.5858, lng: 46.3189 },
  { region: "Daşkəsən", city: "Daşkəsən", lat: 40.5202, lng: 46.0779 },
  { region: "Goranboy", city: "Goranboy", lat: 40.6103, lng: 46.7897 },
  { region: "Naftalan", city: "Naftalan", lat: 40.5067, lng: 46.8250 },
  { region: "Oğuz", city: "Oğuz", lat: 41.0731, lng: 47.4653 },
  { region: "Zaqatala", city: "Zaqatala", lat: 41.6316, lng: 46.6448 },
  { region: "Balakən", city: "Balakən", lat: 41.7263, lng: 46.4048 },
  { region: "Qax", city: "Qax", lat: 41.4183, lng: 46.9204 }
];

const FARMER_NAMES = [
  "Elvin Məmmədov", "Rəşad Əliyev", "Murad Həsənov", "Tural İbrahimov", "Kənan Quliyev",
  "Nicat Abdullayev", "Orxan Səfərov", "Elnur Rzayev", "Samir Cəfərov", "Fuad Nəsirov",
  "Əli Rəhimov", "Şahin Kərimov", "Tahir Hacıyev", "Emil Qasımov", "Aydın Fərzəliyev",
  "Rauf Bayramov", "Pərviz Hacıyev", "Anar Qurbanov", "Seymur İsmayılov", "Nurlan Məlikov"
];

const WORKER_NAMES = [
  "Kamran Usta", "Rövşən Usta", "Elşad Usta", "Tural Usta", "Əli Usta",
  "Murad Usta", "Nicat Usta", "Orxan Usta", "Fuad Usta", "Ramil Usta",
  "Sərxan Usta", "Anar Usta", "Elnur Usta", "Təbriz Usta", "Vüqar Usta",
  "Cavid Usta", "Elvin Usta", "Namiq Usta", "Mətin Usta", "Aydın Usta"
];

const FARMER_SERVICES = [
  "Taxılçılıq", "Tərəvəzçilik", "Bağçılıq", "İstixana", "Fındıqçılıq",
  "Pambıqçılıq", "Üzümçülük", "Narçılıq", "Heyvandarlıq", "Arıçılıq"
];

const WORKER_SERVICES = [
  "Traktor təmiri", "Suvarma sistemi", "Generator təmiri", "Elektrik işləri",
  "Nasos servisi", "Qaynaq işləri", "Motor təmiri", "Texniki baxış",
  "Elektrik paneli", "Damcı suvarma"
];

// ======================================================
// RANDOM / DEMO GENERATORS
// ======================================================
function pad(num, size = 3) {
  return String(num).padStart(size, "0");
}

function randomFrom(arr, index) {
  return arr[index % arr.length];
}

function randomRating(min = 4.2, max = 5.0) {
  return (Math.random() * (max - min) + min).toFixed(1);
}

function randomExperience(min = 3, max = 10) {
  return `${Math.floor(Math.random() * (max - min + 1)) + min} il`;
}

function slightOffset(base, factor = 0.18) {
  return base + (Math.random() - 0.5) * factor;
}

function buildDemoUsers(role, count) {
  const sourceNames = role === "farmer" ? FARMER_NAMES : WORKER_NAMES;
  const sourceServices = role === "farmer" ? FARMER_SERVICES : WORKER_SERVICES;

  return Array.from({ length: count }, (_, i) => {
    const regionData = AZ_REGIONS[i % AZ_REGIONS.length];
    return {
      id: `${role === "farmer" ? "F" : "W"}${pad(i + 1)}`,
      fullName: `${randomFrom(sourceNames, i)} ${i + 1}`,
      role,
      phone: `${role === "farmer" ? "050" : "051"}${String(1110000 + i).slice(-7)}`,
      region: regionData.region,
      city: regionData.city,
      services: randomFrom(sourceServices, i),
      experience: randomExperience(),
      rating: randomRating(),
      about: role === "farmer"
        ? "Peşəkar fermer və aktiv təsərrüfat sahibi"
        : "Peşəkar aqrotexniki usta və sahə üzrə xidmət göstərir",
      latitude: Number(slightOffset(regionData.lat).toFixed(6)),
      longitude: Number(slightOffset(regionData.lng).toFixed(6))
    };
  });
}

// DEMO COUNTS
function getDemoFarmers() {
  return buildDemoUsers("farmer", 100); // 100 farmer
}

function getDemoWorkers() {
  return buildDemoUsers("worker", 50); // 50 worker
}

// ======================================================
// DATA NORMALIZATION
// ======================================================
function normalizeUser(item = {}) {
  const lat = item.latitude ?? item.lat ?? item.Latitude ?? item.LAT ?? "";
  const lng = item.longitude ?? item.lng ?? item.Longitude ?? item.LNG ?? "";

  return {
    id: item.id || item.userId || item.ID || "",
    fullName: item.fullName || item.name || item.full_name || "",
    role: (item.role || "").toString().trim().toLowerCase(),
    phone: item.phone || item.mobile || "",
    region: item.region || "",
    city: item.city || "",
    services: item.services || item.service || "",
    experience: item.experience || "",
    rating: item.rating || "",
    about: item.about || "",
    latitude: lat,
    longitude: lng
  };
}

function parseLatLng(item) {
  const normalized = normalizeUser(item);
  const lat = Number(normalized.latitude);
  const lng = Number(normalized.longitude);

  if (Number.isFinite(lat) && Number.isFinite(lng)) {
    return { lat, lng };
  }

  return null;
}

function filterMappableUsers(users) {
  return users
    .map(normalizeUser)
    .filter(user => parseLatLng(user));
}

function getUniqueRegions(users) {
  return [...new Set(users.map(item => (item.region || "").trim()).filter(Boolean))];
}

function formatValue(value, fallback = "-") {
  return value && String(value).trim() ? value : fallback;
}

function ensureMinimumDemoData(targetRole, users, minCount = 1) {
  const normalizedUsers = (users || []).map(normalizeUser);
  const current = normalizedUsers.filter(item => item.role === targetRole);

  if (current.length >= minCount) {
    return current.slice(0, minCount);
  }

  if (targetRole === "farmer") {
    return [...current, ...getDemoFarmers()].slice(0, Math.max(minCount, 100));
  }

  if (targetRole === "worker") {
    return [...current, ...getDemoWorkers()].slice(0, Math.max(minCount, 50));
  }

  return current;
}

// ======================================================
// UI HELPERS
// ======================================================
function createPopupHTML(item, roleLabel, buttonLabel = "") {
  const user = normalizeUser(item);

  return `
    <div class="popup-box" style="min-width:240px;font-family:Inter,sans-serif;">
      <h4 style="margin:0 0 10px;font-size:16px;color:#163020;">${formatValue(user.fullName, roleLabel)}</h4>
      <p style="margin:4px 0;"><strong>Rol:</strong> ${roleLabel}</p>
      <p style="margin:4px 0;"><strong>Telefon:</strong> ${formatValue(user.phone)}</p>
      <p style="margin:4px 0;"><strong>Region:</strong> ${formatValue(user.region)}</p>
      <p style="margin:4px 0;"><strong>Şəhər:</strong> ${formatValue(user.city)}</p>
      <p style="margin:4px 0;"><strong>Xidmət:</strong> ${formatValue(user.services)}</p>
      <p style="margin:4px 0;"><strong>Təcrübə:</strong> ${formatValue(user.experience)}</p>
      <p style="margin:4px 0;"><strong>Reytinq:</strong> ⭐ ${formatValue(user.rating, "0")}</p>
      <p style="margin:6px 0 0;"><strong>Haqqında:</strong> ${formatValue(user.about)}</p>
      ${
        buttonLabel
          ? `<button
              style="margin-top:12px;width:100%;border:none;border-radius:10px;padding:10px 12px;background:#1f7a3f;color:#fff;font-weight:700;cursor:pointer;"
              onclick="alert('${formatValue(user.fullName, roleLabel)} üçün ${buttonLabel} funksiyası növbəti mərhələdə aktiv olacaq')"
            >${buttonLabel}</button>`
          : ""
      }
    </div>
  `;
}

function createListCard(item, roleLabel, actionText = "") {
  const user = normalizeUser(item);

  return `
    <div class="user-card">
      <div class="user-card-top">
        <div>
          <h4>${formatValue(user.fullName, roleLabel)}</h4>
          <span class="badge green">${roleLabel}</span>
        </div>
      </div>

      <div class="user-meta">
        <div><strong>Telefon:</strong> ${formatValue(user.phone)}</div>
        <div><strong>Region:</strong> ${formatValue(user.region)}</div>
        <div><strong>Şəhər:</strong> ${formatValue(user.city)}</div>
        <div><strong>Xidmət:</strong> ${formatValue(user.services)}</div>
        <div><strong>Təcrübə:</strong> ${formatValue(user.experience)}</div>
        <div><strong>Reytinq:</strong> ⭐ ${formatValue(user.rating, "0")}</div>
      </div>

      ${
        actionText
          ? `<button class="list-action-btn" onclick="alert('${formatValue(user.fullName, roleLabel)} üçün ${actionText} funksiyası növbəti mərhələdə aktiv olacaq')">${actionText}</button>`
          : ""
      }
    </div>
  `;
}

function renderPeopleList(containerId, people, roleLabel, actionText = "") {
  const container = document.getElementById(containerId);
  if (!container) return;

  if (!people.length) {
    container.innerHTML = `<div class="empty">Hələ uyğun məlumat yoxdur.</div>`;
    return;
  }

  container.innerHTML = people.map(item => createListCard(item, roleLabel, actionText)).join("");
}

function setText(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}

// ======================================================
// MAP HELPERS
// ======================================================
function initMap(mapId, center = [40.4093, 47.4021], zoom = 7) {
  const container = document.getElementById(mapId);
  if (!container) return null;

  if (container._leaflet_id) {
    container._leaflet_id = null;
    container.innerHTML = "";
  }

  const map = L.map(mapId, {
    zoomControl: true,
    scrollWheelZoom: true
  }).setView(center, zoom);

  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 18,
    attribution: "&copy; OpenStreetMap"
  }).addTo(map);

  return map;
}

function createDivIcon(role) {
  const bg = role === "Farmer" ? "#1f7a3f" : "#0b63ce";
  const emoji = role === "Farmer" ? "🌾" : "🛠️";

  return L.divIcon({
    className: "custom-role-marker",
    html: `
      <div style="
        width: 34px;
        height: 34px;
        border-radius: 50%;
        background: ${bg};
        border: 3px solid #fff;
        box-shadow: 0 6px 14px rgba(0,0,0,.25);
        display:flex;
        align-items:center;
        justify-content:center;
        font-size:16px;
      ">${emoji}</div>
    `,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    popupAnchor: [0, -14]
  });
}

function addPeopleMarkers(map, people, roleLabel, buttonLabel = "") {
  if (!map) return;

  const bounds = [];
  const icon = createDivIcon(roleLabel);

  people.forEach(item => {
    const point = parseLatLng(item);
    if (!point) return;

    const user = normalizeUser(item);

    const marker = L.marker([point.lat, point.lng], { icon }).addTo(map);
    marker.bindPopup(createPopupHTML(user, roleLabel, buttonLabel));
    bounds.push([point.lat, point.lng]);
  });

  if (bounds.length) {
    map.fitBounds(bounds, { padding: [30, 30] });
  }
}

// ======================================================
// MAIN PAGE LOADER
// ======================================================
async function loadMapPage({
  expectedRole,
  targetRole,
  roleLabel,
  actionText,
  countId,
  regionCountId,
  previewId,
  previewField,
  listId,
  mapId,
  minimumCount
}) {
  const user = guardRole(expectedRole);
  if (!user) return;

  fillUserMini(user, expectedRole === "farmer" ? "Fermer" : "Usta");
  fillHeaderName(user);

  try {
    const response = await getUsersByRole(targetRole);
    const rawUsers = response && response.success ? response.users || [] : [];
    let people = filterMappableUsers(rawUsers);

    const fallbackMin =
      typeof minimumCount === "number"
        ? minimumCount
        : targetRole === "farmer"
          ? 100
          : 50;

    people = ensureMinimumDemoData(targetRole, people, fallbackMin);
    people = filterMappableUsers(people);

    setText(countId, people.length);
    setText(regionCountId, getUniqueRegions(people).length);

    if (people.length && previewField) {
      setText(previewId, formatValue(people[0][previewField], "—"));
    } else if (previewId) {
      setText(previewId, "—");
    }

    renderPeopleList(listId, people, roleLabel, actionText);

    const map = initMap(mapId, [40.4093, 47.4021], 7);
    addPeopleMarkers(map, people, roleLabel, actionText);
  } catch (error) {
    console.error("Xəritə yüklənmə xətası:", error);

    let people = ensureMinimumDemoData(
      targetRole,
      [],
      targetRole === "farmer" ? 100 : 50
    );

    people = filterMappableUsers(people);

    setText(countId, people.length);
    setText(regionCountId, getUniqueRegions(people).length);

    if (people.length && previewField) {
      setText(previewId, formatValue(people[0][previewField], "—"));
    } else if (previewId) {
      setText(previewId, "—");
    }

    renderPeopleList(listId, people, roleLabel, actionText);

    const map = initMap(mapId, [40.4093, 47.4021], 7);
    addPeopleMarkers(map, people, roleLabel, actionText);
  }
}