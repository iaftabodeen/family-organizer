const STORAGE_KEY = "family-organizer-v1";
const BLANK_STATE = {
  tasks: [],
  meetings: [],
  notes: []
};

function uid() {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }
  return `${Date.now()}-${Math.floor(Math.random() * 1e8)}`;
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return structuredClone(BLANK_STATE);
    }
    const parsed = JSON.parse(raw);
    return {
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
      meetings: Array.isArray(parsed.meetings) ? parsed.meetings : [],
      notes: Array.isArray(parsed.notes) ? parsed.notes : []
    };
  } catch {
    return structuredClone(BLANK_STATE);
  }
}

let state = loadState();

const taskForm = document.getElementById("taskForm");
const meetingForm = document.getElementById("meetingForm");
const noteForm = document.getElementById("noteForm");

const taskList = document.getElementById("taskList");
const meetingList = document.getElementById("meetingList");
const noteList = document.getElementById("noteList");

const openTasksEl = document.getElementById("openTasks");
const todayMeetingsEl = document.getElementById("todayMeetings");
const noteCountEl = document.getElementById("noteCount");

const exportBtn = document.getElementById("exportBtn");
const importFile = document.getElementById("importFile");

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatDateTime(value) {
  if (!value) {
    return "No date";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "Invalid date";
  }
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  }).format(date);
}

function isToday(dateValue) {
  const target = new Date(dateValue);
  if (Number.isNaN(target.getTime())) {
    return false;
  }
  const now = new Date();
  return (
    target.getFullYear() === now.getFullYear() &&
    target.getMonth() === now.getMonth() &&
    target.getDate() === now.getDate()
  );
}

function renderTasks() {
  const sorted = [...state.tasks].sort((a, b) => Number(a.done) - Number(b.done));
  taskList.innerHTML = sorted
    .map((task) => {
      const dueText = task.due ? `Due ${task.due}` : "No due date";
      return `
      <li class="item task-item ${task.done ? "done" : ""}">
        <label>
          <input type="checkbox" data-action="toggle-task" data-id="${task.id}" ${task.done ? "checked" : ""}>
          <span>${escapeHtml(task.text)}</span>
        </label>
        <div class="meta">${escapeHtml(task.owner)} • ${dueText}</div>
        <button type="button" data-action="delete-task" data-id="${task.id}" class="danger">Delete</button>
      </li>`;
    })
    .join("");
}

function renderMeetings() {
  const sorted = [...state.meetings].sort((a, b) => new Date(a.when) - new Date(b.when));
  meetingList.innerHTML = sorted
    .map(
      (meeting) => `
      <li class="item">
        <div class="line">${escapeHtml(meeting.title)}</div>
        <div class="meta">${escapeHtml(meeting.withWho)} • ${formatDateTime(meeting.when)}</div>
        <button type="button" data-action="delete-meeting" data-id="${meeting.id}" class="danger">Delete</button>
      </li>`
    )
    .join("");
}

function renderNotes() {
  const sorted = [...state.notes].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  noteList.innerHTML = sorted
    .map(
      (note) => `
      <li class="item">
        <div class="line">${escapeHtml(note.body)}</div>
        <div class="meta">${escapeHtml(note.tag || "general")} • ${formatDateTime(note.createdAt)}</div>
        <button type="button" data-action="delete-note" data-id="${note.id}" class="danger">Delete</button>
      </li>`
    )
    .join("");
}

function renderStats() {
  const openTasks = state.tasks.filter((task) => !task.done).length;
  const todayMeetings = state.meetings.filter((meeting) => isToday(meeting.when)).length;
  openTasksEl.textContent = String(openTasks);
  todayMeetingsEl.textContent = String(todayMeetings);
  noteCountEl.textContent = String(state.notes.length);
}

function render() {
  saveState();
  renderTasks();
  renderMeetings();
  renderNotes();
  renderStats();
}

taskForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const text = document.getElementById("taskText").value.trim();
  if (!text) {
    return;
  }
  const owner = document.getElementById("taskOwner").value;
  const due = document.getElementById("taskDue").value;
  state.tasks.push({ id: uid(), text, owner, due, done: false });
  taskForm.reset();
  render();
});

meetingForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const title = document.getElementById("meetingTitle").value.trim();
  const withWho = document.getElementById("meetingWith").value.trim();
  const when = document.getElementById("meetingWhen").value;
  if (!title || !withWho || !when) {
    return;
  }
  state.meetings.push({ id: uid(), title, withWho, when });
  meetingForm.reset();
  render();
});

noteForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const tag = document.getElementById("noteTag").value.trim();
  const body = document.getElementById("noteBody").value.trim();
  if (!body) {
    return;
  }
  state.notes.push({ id: uid(), tag, body, createdAt: new Date().toISOString() });
  noteForm.reset();
  render();
});

document.addEventListener("click", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) {
    return;
  }

  const action = target.getAttribute("data-action");
  const id = target.getAttribute("data-id");
  if (!action || !id) {
    return;
  }

  if (action === "delete-task") {
    state.tasks = state.tasks.filter((task) => task.id !== id);
  } else if (action === "toggle-task") {
    state.tasks = state.tasks.map((task) =>
      task.id === id ? { ...task, done: !task.done } : task
    );
  } else if (action === "delete-meeting") {
    state.meetings = state.meetings.filter((meeting) => meeting.id !== id);
  } else if (action === "delete-note") {
    state.notes = state.notes.filter((note) => note.id !== id);
  }

  render();
});

exportBtn.addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const stamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `family-organizer-backup-${stamp}.json`;
  a.click();
  URL.revokeObjectURL(url);
});

importFile.addEventListener("change", async () => {
  const file = importFile.files?.[0];
  if (!file) {
    return;
  }
  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    state = {
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
      meetings: Array.isArray(parsed.meetings) ? parsed.meetings : [],
      notes: Array.isArray(parsed.notes) ? parsed.notes : []
    };
    render();
  } catch {
    alert("Backup file is invalid.");
  } finally {
    importFile.value = "";
  }
});

render();
