const TOKEN_KEY = "authToken";
const API_URL = "https://jsonplaceholder.typicode.com/posts";

const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

// Auth
const isAuthed = () => !!localStorage.getItem(TOKEN_KEY);
const login = (email) => {
  localStorage.setItem(TOKEN_KEY, `demo-token::${email}`);
};
const logout = () => {
  localStorage.removeItem(TOKEN_KEY);
  location.href = "login.html";
};

document.addEventListener("DOMContentLoaded", () => {
  const page = document.body.dataset.page;
  if (page === "index") Index();
  if (page === "login") Login();
  if (page === "dashboard") Dashboard();
  if (page === "signup") Signup();
});

function Index() {
  location.replace(isAuthed() ? "dashboard.html" : "login.html");
}

async function hashPassword(password) {
  const encoder = new TextEncoder();
  const data = encoder.encode(password);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

function Signup() {
  if (isAuthed()) {
    location.replace("dashboard.html");
    return;
  }
  const form = document.querySelector("#signup-form");
  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const name = document.querySelector("#name").value.trim();
    const email = document
      .querySelector("#signup-email")
      .value.trim()
      .toLowerCase();
    const password = document.querySelector("#signup-password").value;

    let ok = true;
    const nErr = document.querySelector('[data-error-for="name"]');
    const eErr = document.querySelector('[data-error-for="signup-email"]');
    const pErr = document.querySelector('[data-error-for="signup-password"]');
    [nErr, eErr, pErr].forEach((el) => (el.textContent = ""));

    if (name.length < 2) {
      nErr.textContent = "Name must be at least 2 characters.";
      ok = false;
    }
    if (!isEmail(email)) {
      eErr.textContent = "Please enter a valid email.";
      ok = false;
    }
    if (!password || password.length < 6) {
      pErr.textContent = "Password must be at least 6 characters.";
      ok = false;
    }
    if (!ok) return;

    const hashed = await hashPassword(password);
    const user = { name, email, password: hashed };
    localStorage.setItem("user", JSON.stringify(user));

    alert("Account created successfully! Please login.");
    location.replace("login.html");
  });
}

function Login() {
  if (isAuthed()) {
    location.replace("dashboard.html");
    return;
  }
  const form = document.querySelector("#login-form");
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = document.querySelector("#email").value.trim().toLowerCase();
    const password = document.querySelector("#password").value;

    const emailErr = document.querySelector('[data-error-for="email"]');
    const passErr = document.querySelector('[data-error-for="password"]');
    emailErr.textContent = "";
    passErr.textContent = "";

    if (!isEmail(email)) {
      emailErr.textContent = "Enter a valid email.";
      return;
    }
    if (!password) {
      passErr.textContent = "Enter your password.";
      return;
    }

    const stored = JSON.parse(localStorage.getItem("user") || "null");
    if (!stored || stored.email !== email) {
      emailErr.textContent = "No account found with this email.";
      return;
    }

    const hashed = await hashPassword(password);
    if (hashed !== stored.password) {
      passErr.textContent = "Incorrect password.";
      return;
    }

    login(email);
    location.replace("dashboard.html");
  });
}

// Dashboard

const state = {
  all: [],
  filter: "",
  sortKey: "id",
  sortDir: "asc",
  page: 1,
  pageSize: 10,
  loading: false,
  loaded: false,
};

function Dashboard() {
  if (!isAuthed()) {
    location.replace("login.html");
    return;
  }

  document.querySelector("#logout-btn").addEventListener("click", logout);

  document.querySelectorAll(".nav-link").forEach((btn) => {
    btn.addEventListener("click", () => switchView(btn.dataset.view));
  });

  document.querySelectorAll("th[data-sort]").forEach((th) => {
    th.addEventListener("click", () => {
      const key = th.dataset.sort;
      if (state.sortKey === key) {
        state.sortDir = state.sortDir === "asc" ? "desc" : "asc";
      } else {
        state.sortKey = key;
        state.sortDir = "asc";
      }
      renderTable();
      updateSortIndicators();
    });
  });

  document.querySelector("#search-input").addEventListener("input", (e) => {
    state.filter = e.target.value.trim().toLowerCase();
    state.page = 1;
    renderTable();
  });

  document.querySelector("#page-size").addEventListener("change", (e) => {
    state.pageSize = parseInt(e.target.value, 10);
    state.page = 1;
    renderTable();
  });

  document.querySelector("#prev-page").addEventListener("click", () => {
    if (state.page > 1) {
      state.page--;
      renderTable();
    }
  });

  document.querySelector("#next-page").addEventListener("click", () => {
    const totalPages = getTotalPages(filteredAndSorted().length);
    if (state.page < totalPages) {
      state.page++;
      renderTable();
    }
  });

  document.querySelector("#post-form").addEventListener("submit", onFormSubmit);
  document.querySelector("#form-cancel").addEventListener("click", () => {
    resetForm();
    switchView("table-view");
  });

  fetchPosts();
  updateSortIndicators();
}

function switchView(viewId) {
  document.querySelectorAll(".view").forEach((v) => v.classList.add("hidden"));
  document.querySelector(`#${viewId}`)?.classList.remove("hidden");
  document
    .querySelectorAll(".nav-link")
    .forEach((b) => b.classList.toggle("active", b.dataset.view === viewId));
}

async function fetchPosts() {
  state.loading = true;
  setBanner("info", "Loading…");
  try {
    const res = await fetch(API_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    state.all = data.slice();
    state.loaded = true;
    setBanner("", "");
    renderTable();
  } catch (err) {
    setBanner("error", `Failed to load posts: ${err.message}`);
    state.loaded = true;
  } finally {
    state.loading = false;
  }
}

function setBanner(type, msg) {
  const banner = document.querySelector("#banner");
  if (!banner) return;
  banner.className = `banner ${type}`;
  banner.textContent = msg;
  if (msg) banner.classList.remove("hidden");
  else banner.classList.add("hidden");
}

function filteredAndSorted() {
  let arr = state.all.slice();
  if (state.filter) {
    arr = arr.filter(
      (p) =>
        (p.title && p.title.toLowerCase().includes(state.filter)) ||
        (p.body && p.body.toLowerCase().includes(state.filter))
    );
  }
  arr.sort((a, b) => {
    const k = state.sortKey;
    let A = a[k],
      B = b[k];
    if (typeof A === "string") A = A.toLowerCase();
    if (typeof B === "string") B = B.toLowerCase();
    if (A < B) return state.sortDir === "asc" ? -1 : 1;
    if (A > B) return state.sortDir === "asc" ? 1 : -1;
    return 0;
  });
  return arr;
}

function getTotalPages(total) {
  return Math.max(1, Math.ceil(total / state.pageSize));
}

function renderTable() {
  const tbody = document.querySelector("#posts-tbody");
  const empty = document.querySelector("#empty-state");
  tbody.innerHTML = "";

  const data = filteredAndSorted();
  const totalPages = getTotalPages(data.length);
  if (state.page > totalPages) state.page = totalPages;

  const start = (state.page - 1) * state.pageSize;
  const pageData = data.slice(start, start + state.pageSize);

  if (pageData.length === 0) {
    empty.classList.remove("hidden");
  } else {
    empty.classList.add("hidden");
    const tpl = document.querySelector("#row-template");
    pageData.forEach((p) => {
      const tr = tpl.content.firstElementChild.cloneNode(true);
      tr.querySelector(".cell-id").textContent = p.id;
      tr.querySelector(".cell-title").textContent = p.title;
      tr.querySelector(".cell-body").textContent = p.body;
      tr.querySelector('[data-action="edit"]').addEventListener("click", () =>
        editPost(p.id)
      );
      tr.querySelector('[data-action="delete"]').addEventListener("click", () =>
        deletePost(p.id)
      );
      tbody.appendChild(tr);
    });
  }

  document.querySelector(
    "#page-info"
  ).textContent = `Page ${state.page} of ${totalPages}`;
}

function updateSortIndicators() {
  document
    .querySelectorAll(".sort-indicator")
    .forEach((el) => (el.textContent = ""));
  const ind = document.querySelector(
    `.sort-indicator[data-for="${state.sortKey}"]`
  );
  if (ind) ind.textContent = state.sortDir === "asc" ? "▲" : "▼";
}

function editPost(id) {
  const p = state.all.find((x) => x.id === id);
  if (!p) return;
  document.querySelector("#post-id").value = p.id;
  document.querySelector("#post-title").value = p.title || "";
  document.querySelector("#post-body").value = p.body || "";
  document.querySelector("#form-title").textContent = "Edit Post";
  switchView("form-view");
}

function deletePost(id) {
  state.all = state.all.filter((p) => p.id !== id);
  renderTable();
}

function resetForm() {
  document.querySelector("#post-id").value = "";
  document.querySelector("#post-title").value = "";
  document.querySelector("#post-body").value = "";
  document.querySelector("#form-title").textContent = "Create Post";
  document.querySelectorAll(".error").forEach((e) => (e.textContent = ""));
}

function onFormSubmit(e) {
  e.preventDefault();
  const id = document.querySelector("#post-id").value;
  const title = document.querySelector("#post-title").value.trim();
  const body = document.querySelector("#post-body").value.trim();

  let ok = true;
  const tErr = document.querySelector('[data-error-for="post-title"]');
  const bErr = document.querySelector('[data-error-for="post-body"]');
  tErr.textContent = "";
  bErr.textContent = "";

  if (title.length < 3) {
    tErr.textContent = "Title must be at least 3 characters.";
    ok = false;
  }
  if (body.length < 10) {
    bErr.textContent = "Body must be at least 10 characters.";
    ok = false;
  }
  if (!ok) return;

  if (id) {
    const idx = state.all.findIndex((p) => String(p.id) === String(id));
    if (idx !== -1) {
      state.all[idx] = { ...state.all[idx], title, body };
    }
  } else {
    const maxId = state.all.reduce((m, p) => Math.max(m, Number(p.id) || 0), 0);
    state.all.unshift({ id: maxId + 1, title, body });
  }

  resetForm();
  switchView("table-view");
  renderTable();
}
