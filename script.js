// ========= Storage keys =========
const KEY_PROFILE = "innerme_profile_v1";
const KEY_ENTRIES = "innerme_entries_v1"; // { "YYYY-MM-DD": { mood, sleep, energy, memo, insight } }

// ========= Helpers =========
function $(sel) { return document.querySelector(sel); }
function $all(sel) { return Array.from(document.querySelectorAll(sel)); }

function pad2(n) { return String(n).padStart(2, "0"); }
function toDateKey(year, monthIndex0, day) {
  // monthIndex0: 0~11
  return `${year}-${pad2(monthIndex0 + 1)}-${pad2(day)}`;
}
function safeParse(json, fallback) {
  try { return JSON.parse(json) ?? fallback; } catch { return fallback; }
}
function loadProfile() {
  return safeParse(localStorage.getItem(KEY_PROFILE), {
    oneLine: "",
    personality: "",
    job: "",
    family: "",
    hobby: "",
    worry: "",
    like: "",
    dislike: ""
  });
}
function saveProfile(p) {
  localStorage.setItem(KEY_PROFILE, JSON.stringify(p));
}
function loadEntries() {
  return safeParse(localStorage.getItem(KEY_ENTRIES), {});
}
function saveEntries(entries) {
  localStorage.setItem(KEY_ENTRIES, JSON.stringify(entries));
}

function moodToText(m) {
  const map = { 1:"😡", 2:"😞", 3:"😐", 4:"🙂", 5:"😄" };
  return map[m] ?? "-";
}

// ========= Tabs =========
const tabBtns = $all(".tabBtn");
const tabSections = {
  profile: $("#tab-profile"),
  calendar: $("#tab-calendar"),
  insights: $("#tab-insights")
};

function openTab(name) {
  tabBtns.forEach(b => b.classList.toggle("isActive", b.dataset.tab === name));
  Object.entries(tabSections).forEach(([k, el]) => {
    el.classList.toggle("isVisible", k === name);
  });

  if (name === "insights") {
    renderInsights();
  }
}

tabBtns.forEach(btn => {
  btn.addEventListener("click", () => openTab(btn.dataset.tab));
});

// ========= Profile =========
const profileEls = {
  oneLine: $("#p_oneLine"),
  personality: $("#p_personality"),
  job: $("#p_job"),
  family: $("#p_family"),
  hobby: $("#p_hobby"),
  worry: $("#p_worry"),
  like: $("#p_like"),
  dislike: $("#p_dislike"),
};
const profileHint = $("#profileHint");
const profileCards = $("#profileCards");

function fillProfileForm(p) {
  profileEls.oneLine.value = p.oneLine ?? "";
  profileEls.personality.value = p.personality ?? "";
  profileEls.job.value = p.job ?? "";
  profileEls.family.value = p.family ?? "";
  profileEls.hobby.value = p.hobby ?? "";
  profileEls.worry.value = p.worry ?? "";
  profileEls.like.value = p.like ?? "";
  profileEls.dislike.value = p.dislike ?? "";
}

function getProfileForm() {
  return {
    oneLine: profileEls.oneLine.value.trim(),
    personality: profileEls.personality.value.trim(),
    job: profileEls.job.value.trim(),
    family: profileEls.family.value.trim(),
    hobby: profileEls.hobby.value.trim(),
    worry: profileEls.worry.value.trim(),
    like: profileEls.like.value.trim(),
    dislike: profileEls.dislike.value.trim(),
  };
}

function renderProfileCards(p) {
  const items = [
    ["One-line", p.oneLine],
    ["Personality", p.personality],
    ["Role/Job", p.job],
    ["Family", p.family],
    ["Hobby", p.hobby],
    ["Worry", p.worry],
    ["Likes", p.like],
    ["Dislikes", p.dislike],
  ];

  profileCards.innerHTML = "";
  items.forEach(([label, value]) => {
    if (!value) return;
    const div = document.createElement("div");
    div.className = "pill";
    div.innerHTML = `<strong>${label}</strong> · ${escapeHtml(value)}`;
    profileCards.appendChild(div);
  });

  if (!profileCards.children.length) {
    const div = document.createElement("div");
    div.className = "pill";
    div.textContent = "아직 입력된 내용이 없어요 🙂";
    profileCards.appendChild(div);
  }
}

function escapeHtml(s) {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

$("#btnSaveProfile").addEventListener("click", () => {
  const p = getProfileForm();
  saveProfile(p);
  profileHint.textContent = "저장 완료! (이 브라우저에 저장됨)";
  renderProfileCards(p);
  setTimeout(() => profileHint.textContent = "", 2000);
});

$("#btnResetProfile").addEventListener("click", () => {
  if (!confirm("Profile 입력을 초기화할까요? (저장된 내용도 삭제됨)")) return;
  localStorage.removeItem(KEY_PROFILE);
  const p = loadProfile();
  fillProfileForm(p);
  renderProfileCards(p);
  profileHint.textContent = "초기화 완료";
  setTimeout(() => profileHint.textContent = "", 2000);
});

// ========= Calendar + Entry =========
let viewYear, viewMonth; // month: 0~11
let selectedDateKey = null;
let selectedMood = null;

const calTitle = $("#calTitle");
const calendarGrid = $("#calendarGrid");

const entryDateText = $("#entryDateText");
const moodHint = $("#moodHint");
const sleepRange = $("#sleepRange");
const sleepValue = $("#sleepValue");
const energyRange = $("#energyRange");
const energyValue = $("#energyValue");
const memoText = $("#memoText");
const insightText = $("#insightText");

const btnSaveEntry = $("#btnSaveEntry");
const btnDeleteEntry = $("#btnDeleteEntry");
const entryHint = $("#entryHint");

const moodButtons = $all(".moodBtn");

function initCalendarToToday() {
  const now = new Date();
  viewYear = now.getFullYear();
  viewMonth = now.getMonth();
}

function renderCalendar() {
  const entries = loadEntries();

  calTitle.textContent = `${viewYear}. ${pad2(viewMonth + 1)}`;

  calendarGrid.innerHTML = "";

  const first = new Date(viewYear, viewMonth, 1);
  const startDay = first.getDay(); // 0 Sun
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  // We'll render a 6x7 grid (42 cells) for stability
  const totalCells = 42;

  for (let i = 0; i < totalCells; i++) {
    const cellIndexDay = i - startDay + 1; // 1..daysInMonth, but can be <=0 or >daysInMonth
    const cell = document.createElement("div");
    cell.className = "dayCell";

    let isOther = false;
    let dayNum = cellIndexDay;
    let key = null;

    if (cellIndexDay < 1) {
      isOther = true;
      const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();
      dayNum = prevMonthDays + cellIndexDay;
      key = toDateKey(viewYear, viewMonth - 1 < 0 ? 11 : viewMonth - 1, dayNum);
    } else if (cellIndexDay > daysInMonth) {
      isOther = true;
      dayNum = cellIndexDay - daysInMonth;
      key = toDateKey(viewYear, viewMonth + 1 > 11 ? 0 : viewMonth + 1, dayNum);
    } else {
      key = toDateKey(viewYear, viewMonth, cellIndexDay);
    }

    if (isOther) cell.classList.add("isOtherMonth");

    // Selected?
    if (selectedDateKey && key === selectedDateKey) {
      cell.classList.add("isSelected");
    }

    const top = document.createElement("div");
    top.className = "dayNum";
    top.textContent = String(dayNum);

    const badges = document.createElement("div");
    badges.className = "dayBadges";

    const entry = entries[key];
    if (entry) {
      // entry dot
      const d1 = document.createElement("span");
      d1.className = "dot hasEntry";
      d1.title = "기록 있음";
      badges.appendChild(d1);

      // insight dot if insight exists
      if ((entry.insight ?? "").trim().length > 0) {
        const d2 = document.createElement("span");
        d2.className = "dot hasInsight";
        d2.title = "깨달음 있음";
        badges.appendChild(d2);
      }

      // Optional: mood tint
      if (!isOther && entry.mood) {
        // subtle tint by mood
        const tint = moodTint(entry.mood);
        cell.style.background = `linear-gradient(180deg, rgba(29,34,48,.55), ${tint})`;
      }
    }

    cell.appendChild(top);
    cell.appendChild(badges);

    // Click handling (only current month cells clickable)
    if (!isOther && cellIndexDay >= 1 && cellIndexDay <= daysInMonth) {
      cell.addEventListener("click", () => {
        selectDate(key);
      });
    }

    calendarGrid.appendChild(cell);
  }
}

function moodTint(m) {
  // 1(angry) -> reddish, 5(happy) -> greenish (but subtle)
  const map = {
    1: "rgba(255,107,107,.18)",
    2: "rgba(255,180,107,.16)",
    3: "rgba(233,238,247,.12)",
    4: "rgba(122,162,255,.16)",
    5: "rgba(55,214,122,.16)",
  };
  return map[m] ?? "rgba(29,34,48,.55)";
}

function resetEntryForm() {
  selectedMood = null;
  moodButtons.forEach(b => b.classList.remove("isSelected"));
  moodHint.textContent = "선택: -";

  sleepRange.value = "7";
  sleepValue.textContent = "7";

  energyRange.value = "3";
  energyValue.textContent = "3";

  memoText.value = "";
  insightText.value = "";

  btnSaveEntry.disabled = true;
  btnDeleteEntry.disabled = true;
  entryHint.textContent = "";
}

function selectDate(dateKey) {
  selectedDateKey = dateKey;
  entryDateText.textContent = `선택된 날짜: ${dateKey}`;

  // enable save/delete
  btnSaveEntry.disabled = false;

  const entries = loadEntries();
  const entry = entries[dateKey];

  if (entry) {
    // load existing
    setMood(entry.mood ?? null);
    sleepRange.value = String(entry.sleep ?? 7);
    sleepValue.textContent = String(entry.sleep ?? 7);

    energyRange.value = String(entry.energy ?? 3);
    energyValue.textContent = String(entry.energy ?? 3);

    memoText.value = entry.memo ?? "";
    insightText.value = entry.insight ?? "";

    btnDeleteEntry.disabled = false;
    entryHint.textContent = "저장된 기록을 불러왔어요. 수정 후 Save 가능!";
  } else {
    // new entry - keep sliders default, mood none
    resetEntryForm();
    btnSaveEntry.disabled = false;
    entryHint.textContent = "새 기록을 작성해 보세요.";
  }

  // rerender calendar selection highlight
  renderCalendar();
}

function setMood(m) {
  selectedMood = (m === null || m === undefined) ? null : Number(m);
  moodButtons.forEach(b => {
    b.classList.toggle("isSelected", Number(b.dataset.mood) === selectedMood);
  });
  moodHint.textContent = `선택: ${selectedMood ? moodToText(selectedMood) + " (" + selectedMood + ")" : "-"}`;
}

moodButtons.forEach(btn => {
  btn.addEventListener("click", () => {
    setMood(btn.dataset.mood);
  });
});

sleepRange.addEventListener("input", () => {
  sleepValue.textContent = sleepRange.value;
});
energyRange.addEventListener("input", () => {
  energyValue.textContent = energyRange.value;
});

btnSaveEntry.addEventListener("click", () => {
  if (!selectedDateKey) {
    entryHint.textContent = "먼저 날짜를 선택해 주세요.";
    return;
  }

  const entries = loadEntries();
  entries[selectedDateKey] = {
    mood: selectedMood, // can be null
    sleep: Number(sleepRange.value),
    energy: Number(energyRange.value),
    memo: memoText.value.trim(),
    insight: insightText.value.trim(),
  };
  saveEntries(entries);

  entryHint.textContent = "저장 완료!";
  setTimeout(() => entryHint.textContent = "", 1600);

  btnDeleteEntry.disabled = false;
  renderCalendar();
});

btnDeleteEntry.addEventListener("click", () => {
  if (!selectedDateKey) return;
  if (!confirm(`${selectedDateKey} 기록을 삭제할까요?`)) return;

  const entries = loadEntries();
  delete entries[selectedDateKey];
  saveEntries(entries);

  entryHint.textContent = "삭제 완료!";
  setTimeout(() => entryHint.textContent = "", 1600);

  // keep date selected but clear form
  resetEntryForm();
  btnSaveEntry.disabled = false;
  entryDateText.textContent = `선택된 날짜: ${selectedDateKey}`;
  renderCalendar();
});

// month nav
$("#btnPrevMonth").addEventListener("click", () => {
  viewMonth -= 1;
  if (viewMonth < 0) { viewMonth = 11; viewYear -= 1; }
  selectedDateKey = null;
  resetEntryForm();
  entryDateText.textContent = "날짜를 선택하세요.";
  renderCalendar();
});

$("#btnNextMonth").addEventListener("click", () => {
  viewMonth += 1;
  if (viewMonth > 11) { viewMonth = 0; viewYear += 1; }
  selectedDateKey = null;
  resetEntryForm();
  entryDateText.textContent = "날짜를 선택하세요.";
  renderCalendar();
});

// ========= Insights =========
const insSearch = $("#insSearch");
const insightList = $("#insightList");
const insHint = $("#insHint");

function renderInsights() {
  const entries = loadEntries();
  const q = (insSearch.value ?? "").trim().toLowerCase();

  const items = Object.entries(entries)
    .map(([date, e]) => ({ date, ...e }))
    .filter(it => (it.insight ?? "").trim().length > 0)
    .sort((a, b) => a.date < b.date ? 1 : -1);

  const filtered = q
    ? items.filter(it =>
        (it.insight ?? "").toLowerCase().includes(q) ||
        (it.memo ?? "").toLowerCase().includes(q)
      )
    : items;

  insightList.innerHTML = "";

  if (!filtered.length) {
    insHint.textContent = q ? "검색 결과가 없어요." : "아직 저장된 깨달음이 없어요. Calendar에서 기록해봐!";
    return;
  }
  insHint.textContent = "";

  filtered.forEach(it => {
    const card = document.createElement("div");
    card.className = "insCard";
    const meta = `Mood ${it.mood ?? "-"} ${moodToText(it.mood)} · Sleep ${it.sleep ?? "-"}h · Energy ${it.energy ?? "-"}/5`;

    card.innerHTML = `
      <div class="insDate">${it.date}</div>
      <div class="insText">${escapeHtml(it.insight)}</div>
      <div class="insMeta">${escapeHtml(meta)}</div>
    `;
    insightList.appendChild(card);
  });
}

insSearch.addEventListener("input", renderInsights);

// Export (download JSON)
$("#btnExport").addEventListener("click", () => {
  const profile = loadProfile();
  const entries = loadEntries();
  const blob = new Blob([JSON.stringify({ profile, entries }, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = "inner-me-export.json";
  a.click();

  URL.revokeObjectURL(url);
});

// ========= Initial load =========
(function boot() {
  // Profile load
  const p = loadProfile();
  fillProfileForm(p);
  renderProfileCards(p);

  // Calendar init
  initCalendarToToday();
  resetEntryForm();
  renderCalendar();

  // default tab
  openTab("profile");
})();
