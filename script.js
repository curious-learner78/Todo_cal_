const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];
const DAY_NAMES = [
  "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"
];

let currentDate = new Date();
let selectedDateKey = formatDateKey(new Date());
let lastNotifiedMinute = "";

// Load saved state from localStorage
let state = JSON.parse(localStorage.getItem("linkedin_planner_v1") || "null") || {
  day1: 2, // Tuesday
  day2: 5, // Friday
  postTime: "10:00",
  posts: {},
  todos: [
    { id: 1, text: "Draft post hook & key takeaway", done: false },
    { id: 2, text: "Attach clean visual / carousel", done: false },
    { id: 3, text: "Reply to comments within 30 mins of posting", done: false }
  ]
};

function saveState() {
  localStorage.setItem("linkedin_planner_v1", JSON.stringify(state));
}

function formatDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function init() {
  document.getElementById("day1Select").value = state.day1;
  document.getElementById("day2Select").value = state.day2;
  document.getElementById("postTimeInput").value = state.postTime;

  if ("Notification" in window && Notification.permission === "granted") {
    document.getElementById("notifBtn").textContent = "🔔 Notifications Active";
  }

  renderCalendar();
  loadSelectedDateEditor();
  renderTodos();
  startReminderWatcher();
}

function saveScheduleRules() {
  state.day1 = parseInt(document.getElementById("day1Select").value, 10);
  state.day2 = parseInt(document.getElementById("day2Select").value, 10);
  state.postTime = document.getElementById("postTimeInput").value;
  saveState();
  renderCalendar();
  loadSelectedDateEditor();
  showToast(`Schedule updated: ${DAY_NAMES[state.day1]} & ${DAY_NAMES[state.day2]} at ${state.postTime}`);
}

function changeMonth(delta) {
  currentDate.setMonth(currentDate.getMonth() + delta);
  renderCalendar();
}

function renderCalendar() {
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  document.getElementById("monthYearLabel").textContent = `${MONTH_NAMES[month]} ${year}`;

  const firstDayIndex = new Date(year, month, 1).getDay();
  const totalDays = new Date(year, month + 1, 0).getDate();
  const todayKey = formatDateKey(new Date());

  const grid = document.getElementById("daysGrid");
  grid.innerHTML = "";

  let scheduledCount = 0;
  let publishedCount = 0;

  for (let i = 0; i < firstDayIndex; i++) {
    const empty = document.createElement("div");
    empty.className = "day-cell empty";
    grid.appendChild(empty);
  }

  for (let day = 1; day <= totalDays; day++) {
    const cellDate = new Date(year, month, day);
    const key = formatDateKey(cellDate);
    const weekday = cellDate.getDay();
    const isTargetWeekday = (weekday === state.day1 || weekday === state.day2);
    const savedPost = state.posts[key];

    if (isTargetWeekday || savedPost) scheduledCount++;
    if (savedPost && savedPost.published) publishedCount++;

    const cell = document.createElement("div");
    cell.className = "day-cell";
    if (key === todayKey) cell.classList.add("today");
    if (key === selectedDateKey) cell.classList.add("selected");
    if (isTargetWeekday || savedPost) cell.classList.add("post-day");
    if (savedPost && savedPost.published) cell.classList.add("posted");

    let pillHTML = "";
    if (savedPost && savedPost.topic) {
      pillHTML = `<div class="post-pill">${savedPost.published ? "✓ " : ""}${savedPost.topic}</div>`;
    } else if (isTargetWeekday) {
      pillHTML = `<div class="post-pill default-pill">LinkedIn Post</div>`;
    }

    cell.innerHTML = `
      <div class="day-num">
        <span>${day}</span>
        ${isTargetWeekday ? '<span class="dot-indicator">●</span>' : ""}
      </div>
      ${pillHTML}
    `;

    cell.onclick = () => {
      selectedDateKey = key;
      renderCalendar();
      loadSelectedDateEditor();
    };

    grid.appendChild(cell);
  }

  document.getElementById("monthStats").textContent = `${publishedCount} / ${scheduledCount} Posts Published This Month`;
}

function loadSelectedDateEditor() {
  const [y, m, d] = selectedDateKey.split("-").map(Number);
  const dateObj = new Date(y, m - 1, d);
  const weekday = dateObj.getDay();
  const isPostDay = (weekday === state.day1 || weekday === state.day2);

  document.getElementById("selectedDateLabel").textContent = `${DAY_NAMES[weekday]}, ${MONTH_NAMES[m - 1]} ${d}`;
  document.getElementById("dayTypeBadge").textContent = isPostDay ? "Scheduled LinkedIn Day" : "Prep / Off Day";

  const existing = state.posts[selectedDateKey];
  document.getElementById("postTopicInput").value = existing ? existing.topic : "";
}

function saveDayPost(markPublished) {
  const topic = document.getElementById("postTopicInput").value.trim() || "LinkedIn Post";
  const prev = state.posts[selectedDateKey] || {};
  state.posts[selectedDateKey] = {
    topic,
    published: markPublished ? true : Boolean(prev.published)
  };
  saveState();
  renderCalendar();
  showToast(markPublished ? `Marked "${topic}" as Published!` : `Saved topic for ${selectedDateKey}`);
}

// To-Do List Functions
function renderTodos() {
  const list = document.getElementById("todoList");
  document.getElementById("todoCount").textContent = `${state.todos.filter(t => !t.done).length} remaining`;
  list.innerHTML = state.todos.map(item => `
    <li class="todo-item ${item.done ? "done" : ""}">
      <div class="todo-left" onclick="toggleTodo(${item.id})">
        <input type="checkbox" ${item.done ? "checked" : ""} />
        <span>${item.text}</span>
      </div>
      <button class="delete-btn" onclick="deleteTodo(${item.id})">✕</button>
    </li>
  `).join("");
}

function addTodo(e) {
  e.preventDefault();
  const input = document.getElementById("todoInput");
  const text = input.value.trim();
  if (!text) return;
  state.todos.unshift({ id: Date.now(), text, done: false });
  input.value = "";
  saveState();
  renderTodos();
}

function toggleTodo(id) {
  state.todos = state.todos.map(t => t.id === id ? { ...t, done: !t.done } : t);
  saveState();
  renderTodos();
}

function deleteTodo(id) {
  state.todos = state.todos.filter(t => t.id !== id);
  saveState();
  renderTodos();
}

// Browser Notifications
async function requestNotificationPermission() {
  if (!("Notification" in window)) {
    showToast("Your browser does not support desktop notifications.");
    return;
  }
  const permission = await Notification.requestPermission();
  if (permission === "granted") {
    document.getElementById("notifBtn").textContent = "🔔 Notifications Active";
    showToast("Notifications enabled! Keep this tab open for live alerts.");
  } else {
    showToast("Permission blocked. Enable notifications in browser site settings.");
  }
}

function testNotification() {
  triggerAlert("Time to publish your LinkedIn post! Check your content checklist.");
}

function triggerAlert(message) {
  showToast(message);
  if ("Notification" in window && Notification.permission === "granted") {
    new Notification("LinkedIn Content Reminder", { body: message });
  }
}

function showToast(msg) {
  const box = document.getElementById("toastBox");
  box.textContent = msg;
  box.style.display = "block";
  setTimeout(() => {
    box.style.display = "none";
  }, 4500);
}

function startReminderWatcher() {
  setInterval(() => {
    const now = new Date();
    const weekday = now.getDay();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const currentHM = `${hh}:${mm}`;
    const minuteStamp = `${formatDateKey(now)}_${currentHM}`;

    if ((weekday === state.day1 || weekday === state.day2) && currentHM === state.postTime && lastNotifiedMinute !== minuteStamp) {
      lastNotifiedMinute = minuteStamp;
      const todayPost = state.posts[formatDateKey(now)];
      const topic = todayPost ? todayPost.topic : "your scheduled LinkedIn update";
      triggerAlert(`It's ${currentHM}! Time to publish ${topic} on LinkedIn.`);
    }
  }, 15000);
}

// Generate recurring .ics calendar file for Google/Apple/Outlook Calendar
function downloadICS() {
  const icsDays = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
  const byDay = `${icsDays[state.day1]},${icsDays[state.day2]}`;
  const [hour, minute] = state.postTime.split(":");

  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");

  const icsContent = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//LinkedIn Content Planner//EN",
    "BEGIN:VEVENT",
    `DTSTART:${y}${m}${d}T${hour}${minute}00`,
    "DURATION:PT30M",
    `RRULE:FREQ=WEEKLY;BYDAY=${byDay}`,
    "SUMMARY:Publish LinkedIn Post (2x/Week Schedule)",
    "DESCRIPTION:Open your LinkedIn Planner to review your hook, visuals, and checklist.",
    "BEGIN:VALARM",
    "TRIGGER:-PT15M",
    "ACTION:DISPLAY",
    "DESCRIPTION:LinkedIn Post Reminder in 15 minutes",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR"
  ].join("\r\n");

  const blob = new Blob([icsContent], { type: "text/calendar;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "linkedin-weekly-schedule.ics";
  link.click();
  showToast("Downloaded calendar invite! Open it to add recurring phone reminders.");
}

init();
