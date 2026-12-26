const storagePrefix = "digvijay-study-";
const storageStatus = document.querySelector("#storage-status");
let storageAvailable = true;

function showStorageError(error) {
  storageAvailable = false;
  storageStatus.textContent = "Saving is unavailable in this browser session. Your study tools still work, but changes may not be kept.";
  console.error("Study data could not be saved in browser storage.", error);
}

function loadValue(key, fallback) {
  if (!storageAvailable) return fallback;

  try {
    const saved = localStorage.getItem(storagePrefix + key);
    return saved === null ? fallback : JSON.parse(saved);
  } catch (error) {
    showStorageError(error);
    return fallback;
  }
}

function saveValue(key, value) {
  if (!storageAvailable) return;

  try {
    localStorage.setItem(storagePrefix + key, JSON.stringify(value));
  } catch (error) {
    showStorageError(error);
  }
}

const timerDisplay = document.querySelector("#timer-display");
const timerMinutes = document.querySelector("#timer-minutes");
const timerStart = document.querySelector("#timer-start");
const timerStatus = document.querySelector("#timer-status");
const savedTimerMinutes = Number(loadValue("timer-minutes", 25));
if (savedTimerMinutes >= 1 && savedTimerMinutes <= 180) {
  timerMinutes.value = String(savedTimerMinutes);
}
let remainingSeconds = Number(timerMinutes.value) * 60;
let timerInterval = null;

function displayTime() {
  const minutes = Math.floor(remainingSeconds / 60);
  const seconds = remainingSeconds % 60;
  timerDisplay.textContent = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function stopTimer(status) {
  window.clearInterval(timerInterval);
  timerInterval = null;
  timerStart.textContent = "Start";
  timerStatus.textContent = status;
}

timerMinutes.addEventListener("input", () => {
  if (timerInterval !== null) return;
  const duration = Number(timerMinutes.value);
  if (duration >= 1 && duration <= 180) {
    saveValue("timer-minutes", duration);
    remainingSeconds = duration * 60;
    displayTime();
    timerStatus.textContent = "Ready when you are.";
  }
});

timerStart.addEventListener("click", () => {
  if (timerInterval !== null) {
    stopTimer("Timer paused.");
    return;
  }

  if (remainingSeconds <= 0) {
    const duration = Number(timerMinutes.value);
    if (duration < 1 || duration > 180) {
      timerStatus.textContent = "Choose a focus length between 1 and 180 minutes.";
      return;
    }
    remainingSeconds = duration * 60;
    displayTime();
  }

  timerStart.textContent = "Pause";
  timerStatus.textContent = "Focus session in progress.";
  timerInterval = window.setInterval(() => {
    remainingSeconds -= 1;
    displayTime();
    if (remainingSeconds <= 0) {
      stopTimer("Focus session complete. Nice work!");
    }
  }, 1000);
});

document.querySelector("#timer-reset").addEventListener("click", () => {
  stopTimer("Timer reset.");
  const duration = Number(timerMinutes.value);
  remainingSeconds = duration >= 1 && duration <= 180 ? duration * 60 : 25 * 60;
  displayTime();
});

const todoForm = document.querySelector("#todo-form");
const todoInput = document.querySelector("#todo-input");
const todoList = document.querySelector("#todo-list");
const todoEmpty = document.querySelector("#todo-empty");
let todos = loadValue("todos", []);

function saveTodos() {
  saveValue("todos", todos);
  renderTodos();
}

function renderTodos() {
  todoList.replaceChildren();
  todoEmpty.hidden = todos.length > 0;

  for (const todo of todos) {
    const item = document.createElement("li");
    item.className = "todo-item";

    const label = document.createElement("label");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = todo.done;
    checkbox.setAttribute("aria-label", `Mark "${todo.text}" ${todo.done ? "not done" : "done"}`);
    checkbox.addEventListener("change", () => {
      todo.done = checkbox.checked;
      saveTodos();
    });

    const text = document.createElement("span");
    text.textContent = todo.text;
    label.append(checkbox, text);

    const remove = document.createElement("button");
    remove.className = "todo-remove";
    remove.type = "button";
    remove.textContent = "Remove";
    remove.setAttribute("aria-label", `Remove "${todo.text}"`);
    remove.addEventListener("click", () => {
      todos = todos.filter((entry) => entry.id !== todo.id);
      saveTodos();
    });

    item.append(label, remove);
    todoList.append(item);
  }
}

todoForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const text = todoInput.value.trim();
  if (!text) return;

  todos.push({
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    text,
    done: false
  });
  todoInput.value = "";
  todoInput.focus();
  saveTodos();
});

renderTodos();

const notes = document.querySelector("#study-notes");
const notesStatus = document.querySelector("#notes-status");
const notesPageLabel = document.querySelector("#notes-page-label");
const notesPrevious = document.querySelector("#notes-previous");
const notesNext = document.querySelector("#notes-next");
const notebookSheet = document.querySelector("#notebook-sheet");
const legacyNote = loadValue("notes", "");
let notePageCount = Math.max(1, Number(loadValue("notes-page-count", 1)) || 1);

function noteStorageKey(page) {
  return `notes-page-${page}`;
}

const savedNotePage = loadValue("current-note-page", null);
let currentNotePage;
if (savedNotePage === null) {
  currentNotePage = notePageCount;
  for (let page = notePageCount; page > 0; page -= 1) {
    const pageText = loadValue(noteStorageKey(page), page === 1 ? legacyNote : "");
    if (typeof pageText === "string" && pageText.trim()) {
      currentNotePage = page;
      break;
    }
  }
} else {
  currentNotePage = Math.min(notePageCount, Math.max(1, Number(savedNotePage) || 1));
}

function saveCurrentNote() {
  saveValue(noteStorageKey(currentNotePage), notes.value);
  saveValue("current-note-page", currentNotePage);
}

function updateNoteNavigation() {
  notesPageLabel.textContent = `Page ${currentNotePage} of ${notePageCount}`;
  notesPrevious.disabled = currentNotePage === 1;
}

function turnNotePage(direction) {
  saveCurrentNote();

  if (direction === "next") {
    currentNotePage += 1;
    if (currentNotePage > notePageCount) {
      notePageCount = currentNotePage;
      saveValue("notes-page-count", notePageCount);
    }
  } else if (currentNotePage > 1) {
    currentNotePage -= 1;
  }

  saveValue("current-note-page", currentNotePage);
  const fallback = currentNotePage === 1 ? legacyNote : "";
  notes.value = loadValue(noteStorageKey(currentNotePage), fallback);
  updateNoteNavigation();
  notesStatus.textContent = `Page ${currentNotePage} saved in this browser.`;

  notebookSheet.classList.remove("turn-next", "turn-previous");
  void notebookSheet.offsetWidth;
  notebookSheet.classList.add(direction === "next" ? "turn-next" : "turn-previous");
}

notes.value = loadValue(noteStorageKey(currentNotePage), legacyNote);
updateNoteNavigation();
notes.addEventListener("input", () => {
  saveCurrentNote();
  notesStatus.textContent = `Page ${currentNotePage} saved in this browser.`;
});

notesPrevious.addEventListener("click", () => turnNotePage("previous"));
notesNext.addEventListener("click", () => turnNotePage("next"));
window.addEventListener("pagehide", saveCurrentNote);
