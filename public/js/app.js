const state = {
  categories: [],
  staged: []
};

function shiftLabel(shift) {
  return { AM: "오전", PM: "오후", FULL: "종일" }[shift] || shift || "";
}

async function loadCategories() {
  const res = await fetch("/api/categories");
  const data = await res.json();
  state.categories = data.categories;

  const categorySelect = document.getElementById("category-select");
  categorySelect.innerHTML = state.categories
    .map((c) => `<option value="${c}">${c}</option>`)
    .join("");

  const filterSelect = document.getElementById("filter-category");
  filterSelect.innerHTML =
    `<option value="">전체 공종</option>` +
    state.categories.map((c) => `<option value="${c}">${c}</option>`).join("");
}

// 탭 전환
document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add("active");
    if (btn.dataset.tab === "gallery") loadGallery();
  });
});

document.getElementById("mode-select").addEventListener("change", (e) => {
  document.getElementById("manual-category-wrap").style.display =
    e.target.value === "manual" ? "" : "none";
});

// 업로드 -> 스테이징(분류 미리보기)
document.getElementById("upload-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.target;
  const formData = new FormData(form);
  const submitBtn = form.querySelector("button[type=submit]");
  submitBtn.disabled = true;
  submitBtn.textContent = "분류 중...";

  try {
    const res = await fetch("/api/photos/stage", { method: "POST", body: formData });
    const data = await res.json();
    if (data.error) throw new Error(data.error);
    state.staged = data.items;
    renderStaged();
  } catch (err) {
    alert("업로드 중 오류: " + err.message);
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "분류하기";
  }
});

function renderStaged() {
  const container = document.getElementById("stage-results");
  if (state.staged.length === 0) {
    container.innerHTML = "";
    return;
  }

  container.innerHTML = `
    <h3>분류 결과 확인 (필요 시 수정 후 저장하세요)</h3>
    <div class="grid">
      ${state.staged
        .map(
          (item, idx) => `
        <div class="card">
          <img src="/api/photos/staging-file/${item.stagingFilename}" alt="${item.originalName}">
          <div class="card-body">
            <div>${item.originalName}</div>
            ${
              item.aiReason
                ? `<div class="ai-reason">🤖 ${item.aiReason} (신뢰도 ${Math.round((item.aiConfidence || 0) * 100)}%)</div>`
                : ""
            }
            <label>공종
              <select data-idx="${idx}" class="staged-category">
                ${state.categories
                  .map(
                    (c) =>
                      `<option value="${c}" ${c === item.suggestedCategory ? "selected" : ""}>${c}</option>`
                  )
                  .join("")}
              </select>
            </label>
          </div>
        </div>
      `
        )
        .join("")}
    </div>
    <button id="confirm-save">✅ 이 카테고리로 저장</button>
  `;

  container.querySelectorAll(".staged-category").forEach((sel) => {
    sel.addEventListener("change", (e) => {
      const idx = Number(e.target.dataset.idx);
      state.staged[idx].suggestedCategory = e.target.value;
    });
  });

  document.getElementById("confirm-save").addEventListener("click", confirmSave);
}

async function confirmSave() {
  const btn = document.getElementById("confirm-save");
  btn.disabled = true;
  btn.textContent = "저장 중...";

  const items = state.staged.map((item) => ({
    stagingFilename: item.stagingFilename,
    originalName: item.originalName,
    category: item.suggestedCategory,
    date: item.date,
    shift: item.shift,
    site: item.site,
    memo: item.memo,
    uploader: item.uploader,
    exifDatetime: item.exifDatetime,
    suggestedCategoryWasAi: item.suggestedCategoryWasAi,
    aiConfidence: item.aiConfidence,
    aiReason: item.aiReason
  }));

  try {
    const res = await fetch("/api/photos/confirm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items })
    });
    const data = await res.json();
    if (data.error) throw new Error(data.error);
    alert(`${data.saved.length}장의 사진이 저장되었습니다.`);
    state.staged = [];
    document.getElementById("stage-results").innerHTML = "";
    document.getElementById("upload-form").reset();
  } catch (err) {
    alert("저장 중 오류: " + err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = "✅ 이 카테고리로 저장";
  }
}

async function loadGallery() {
  const params = new URLSearchParams();
  const category = document.getElementById("filter-category").value;
  const dateFrom = document.getElementById("filter-date-from").value;
  const dateTo = document.getElementById("filter-date-to").value;
  const uploader = document.getElementById("filter-uploader").value;
  if (category) params.set("category", category);
  if (dateFrom) params.set("dateFrom", dateFrom);
  if (dateTo) params.set("dateTo", dateTo);
  if (uploader) params.set("uploader", uploader);

  const res = await fetch(`/api/photos?${params}`);
  const data = await res.json();
  renderGrid(document.getElementById("gallery-grid"), data.photos);
}

function renderGrid(container, photos) {
  if (!photos || photos.length === 0) {
    container.innerHTML = "<p>조건에 맞는 사진이 없습니다.</p>";
    return;
  }
  container.innerHTML = photos
    .map(
      (p) => `
    <div class="card">
      <img src="/api/photos/file/${p.id}" alt="${p.originalName}" data-full="/api/photos/file/${p.id}">
      <div class="card-body">
        <div><strong>${p.category}</strong> · ${p.date} (${shiftLabel(p.shift)})</div>
        ${p.site ? `<div>${p.site}</div>` : ""}
        ${p.memo ? `<div class="memo">${p.memo}</div>` : ""}
        ${p.uploader ? `<div class="uploader">👤 ${p.uploader}</div>` : ""}
      </div>
    </div>
  `
    )
    .join("");

  container.querySelectorAll("img").forEach((img) => {
    img.addEventListener("click", () => openLightbox(img.dataset.full));
  });
}

document.getElementById("filter-apply").addEventListener("click", loadGallery);

document.getElementById("report-download").addEventListener("click", () => {
  const params = new URLSearchParams();
  const category = document.getElementById("filter-category").value;
  const dateFrom = document.getElementById("filter-date-from").value;
  const dateTo = document.getElementById("filter-date-to").value;
  if (category) params.set("category", category);
  if (dateFrom) params.set("dateFrom", dateFrom);
  if (dateTo) params.set("dateTo", dateTo);
  window.location.href = `/api/report?${params}`;
});

document.getElementById("search-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const query = document.getElementById("search-query").value;
  const answerEl = document.getElementById("search-answer");
  const resultsEl = document.getElementById("search-results");
  answerEl.textContent = "검색 중...";
  resultsEl.innerHTML = "";

  try {
    const res = await fetch("/api/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query })
    });
    const data = await res.json();
    if (data.error) throw new Error(data.error);
    answerEl.textContent = data.answer;
    renderGrid(resultsEl, data.matches);
  } catch (err) {
    answerEl.textContent = "검색 중 오류: " + err.message;
  }
});

function openLightbox(src) {
  document.getElementById("lightbox-img").src = src;
  document.getElementById("lightbox").classList.remove("hidden");
}

document.getElementById("lightbox-close").addEventListener("click", () => {
  document.getElementById("lightbox").classList.add("hidden");
});
document.getElementById("lightbox").addEventListener("click", (e) => {
  if (e.target.id === "lightbox") e.target.classList.add("hidden");
});

loadCategories();
