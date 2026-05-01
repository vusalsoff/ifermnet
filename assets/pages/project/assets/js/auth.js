const API_URL = "https://script.google.com/macros/s/AKfycbyB9azDgnzxjzTp51vJo4HfNK7kDrOAdZZUqhfh7h15BwzFwx9UElF2FcwhZdjZthlR/exec";
const AUTH_SESSION_KEY = "iferm_admin_session";

/* =========================
   UI HELPERS
========================= */

function getStatusBox() {
  return document.getElementById("statusBox");
}

function setStatus(type, message) {
  const box = getStatusBox();
  if (!box) return;

  box.className = "status " + type;
  box.textContent = message;
}

function clearStatus() {
  const box = getStatusBox();
  if (!box) return;

  box.className = "status";
  box.textContent = "";
}

function setButtonLoading(button, loadingText) {
  if (!button) return;

  if (!button.dataset.originalText) {
    button.dataset.originalText = button.textContent;
  }

  button.disabled = true;
  button.textContent = loadingText;
}

function resetButtonLoading(button) {
  if (!button) return;

  button.disabled = false;
  button.textContent = button.dataset.originalText || "Göndər";
}

/* =========================
   API
========================= */

async function postJSON(payload) {
  const response = await fetch(API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "text/plain;charset=utf-8"
    },
    body: JSON.stringify(payload)
  });

  const text = await response.text();

  try {
    return JSON.parse(text);
  } catch (err) {
    throw new Error("Server düzgün JSON qaytarmadı: " + text);
  }
}

/* =========================
   SESSION
========================= */

function saveSession(user, rememberMe = false) {
  const sessionData = {
    isLoggedIn: true,
    user,
    savedAt: new Date().toISOString()
  };

  if (rememberMe) {
    localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(sessionData));
    sessionStorage.removeItem(AUTH_SESSION_KEY);
  } else {
    sessionStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(sessionData));
    localStorage.removeItem(AUTH_SESSION_KEY);
  }
}

function getSession() {
  const local = localStorage.getItem(AUTH_SESSION_KEY);
  const session = sessionStorage.getItem(AUTH_SESSION_KEY);
  const raw = local || session;

  if (!raw) return null;

  try {
    return JSON.parse(raw);
  } catch (err) {
    clearSession();
    return null;
  }
}

function clearSession() {
  localStorage.removeItem(AUTH_SESSION_KEY);
  sessionStorage.removeItem(AUTH_SESSION_KEY);
}

function redirectIfLoggedIn() {
  const session = getSession();
  if (session && session.isLoggedIn) {
    window.location.href = "./admin.html";
  }
}

function protectAdminPage() {
  const session = getSession();

  if (!session || !session.isLoggedIn) {
    window.location.href = "./login.html";
    return null;
  }

  return session.user;
}

function logoutAdmin() {
  clearSession();
  window.location.href = "./login.html";
}

/* =========================
   LOGIN
========================= */

function setupLoginPage() {
  redirectIfLoggedIn();

  const form = document.getElementById("loginForm");
  if (!form) return;

  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    clearStatus();

    const emailInput = document.getElementById("email");
    const passwordInput = document.getElementById("password");
    const rememberMeInput = document.getElementById("rememberMe");

    const email = emailInput ? emailInput.value.trim().toLowerCase() : "";
    const password = passwordInput ? passwordInput.value.trim() : "";
    const rememberMe = rememberMeInput ? rememberMeInput.checked : false;

    if (!email || !password) {
      setStatus("error", "Email və şifrəni doldur.");
      return;
    }

    const submitBtn = form.querySelector("button[type='submit']");

    try {
      setButtonLoading(submitBtn, "Yoxlanılır...");

      const result = await postJSON({
        action: "login",
        email: email,
        password: password
      });

      if (!result.success) {
        setStatus("error", result.error || "Giriş alınmadı");
        return;
      }

      saveSession(result.user, rememberMe);
      setStatus("success", result.message || "Giriş uğurludur");

      setTimeout(() => {
        window.location.href = "./admin.html";
      }, 600);

    } catch (err) {
      setStatus("error", err.message || "Xəta baş verdi");
    } finally {
      resetButtonLoading(submitBtn);
    }
  });
}

/* =========================
   REGISTER
========================= */

function setupRegisterPage() {
  redirectIfLoggedIn();

  const form = document.getElementById("registerForm");
  if (!form) return;

  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    clearStatus();

    const fullNameInput = document.getElementById("fullName");
    const emailInput = document.getElementById("email");
    const passwordInput = document.getElementById("password");
    const confirmPasswordInput = document.getElementById("confirmPassword");

    const fullName = fullNameInput ? fullNameInput.value.trim() : "";
    const email = emailInput ? emailInput.value.trim().toLowerCase() : "";
    const password = passwordInput ? passwordInput.value.trim() : "";
    const confirmPassword = confirmPasswordInput ? confirmPasswordInput.value.trim() : "";

    if (!fullName || !email || !password || !confirmPassword) {
      setStatus("error", "Bütün xanaları doldur.");
      return;
    }

    if (password.length < 6) {
      setStatus("error", "Şifrə minimum 6 simvol olmalıdır.");
      return;
    }

    if (password !== confirmPassword) {
      setStatus("error", "Şifrələr eyni deyil.");
      return;
    }

    const submitBtn = form.querySelector("button[type='submit']");

    try {
      setButtonLoading(submitBtn, "Qeydiyyat edilir...");

      const result = await postJSON({
        action: "register",
        fullName: fullName,
        email: email,
        password: password
      });

      if (!result.success) {
        setStatus("error", result.error || "Qeydiyyat alınmadı");
        return;
      }

      setStatus("success", result.message || "Qeydiyyat uğurla tamamlandı");

      setTimeout(() => {
        window.location.href = "./login.html";
      }, 700);

    } catch (err) {
      setStatus("error", err.message || "Xəta baş verdi");
    } finally {
      resetButtonLoading(submitBtn);
    }
  });
}