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

const wheelCanvas = document.querySelector("#study-wheel");
const wheelContext = wheelCanvas.getContext("2d");
const wheelStage = document.querySelector("#wheel-stage");
const wheelConfetti = document.querySelector("#wheel-confetti");
const wheelSpinButton = document.querySelector("#wheel-spin");
const wheelResult = document.querySelector("#wheel-result");
const wheelOptionsList = document.querySelector("#wheel-options-list");
const wheelAddForm = document.querySelector("#wheel-add-form");
const wheelAddInput = document.querySelector("#wheel-add-input");
const wheelAddButton = document.querySelector("#wheel-add-button");
const wheelOptionsStatus = document.querySelector("#wheel-options-status");
const wheelColors = [
  "#c7e4d8", "#f7d7a5", "#f2bdc4", "#d9d3f1",
  "#b8d3ef", "#f3e89a", "#b9e0df", "#f5c7a8",
  "#d1e4ad", "#edc8e1", "#c6d4b1", "#f2c4ae"
];
const defaultWheelParts = [
  { label: "Read a chapter", color: wheelColors[0] },
  { label: "Review notes", color: wheelColors[1] },
  { label: "Take a break", color: wheelColors[2] },
  { label: "Practice questions", color: wheelColors[3] },
  { label: "Summarize a topic", color: wheelColors[4] },
  { label: "Stretch", color: wheelColors[5] }
];
const maximumWheelParts = wheelColors.length;
const storedWheelParts = loadValue("wheel-parts", null);
let wheelParts = defaultWheelParts.map((part) => ({ ...part }));
let invalidSavedWheelParts = false;

function isValidWheelPart(part) {
  return part
    && typeof part.label === "string"
    && part.label.trim().length > 0
    && part.label.length <= 48
    && typeof part.color === "string"
    && /^#[\da-f]{6}$/i.test(part.color);
}

if (storedWheelParts !== null) {
  if (
    Array.isArray(storedWheelParts)
    && storedWheelParts.length >= 2
    && storedWheelParts.length <= maximumWheelParts
    && storedWheelParts.every(isValidWheelPart)
  ) {
    wheelParts = storedWheelParts.map((part) => ({ label: part.label, color: part.color }));
  } else {
    invalidSavedWheelParts = true;
    console.warn("Saved study wheel parts were invalid; using the default choices.");
  }
}

let wheelRotation = 0;
let wheelIsSpinning = false;
let pendingWheelWinner = null;
let wheelSpinTimeout = null;

function saveWheelParts() {
  invalidSavedWheelParts = false;
  saveValue("wheel-parts", wheelParts);
}

function drawStudyWheel() {
  const size = 440;
  const pixelRatio = window.devicePixelRatio || 1;
  wheelCanvas.width = size * pixelRatio;
  wheelCanvas.height = size * pixelRatio;
  wheelContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

  const center = size / 2;
  const radius = center - 8;
  const sliceAngle = (Math.PI * 2) / wheelParts.length;
  wheelParts.forEach((part, index) => {
    const startAngle = -Math.PI / 2 + index * sliceAngle;
    const endAngle = startAngle + sliceAngle;
    wheelContext.beginPath();
    wheelContext.moveTo(center, center);
    wheelContext.arc(center, center, radius, startAngle, endAngle);
    wheelContext.closePath();
    wheelContext.fillStyle = part.color;
    wheelContext.fill();
    wheelContext.strokeStyle = "#fffdf7";
    wheelContext.lineWidth = 3;
    wheelContext.stroke();

    const middleAngle = startAngle + sliceAngle / 2;
    wheelContext.save();
    wheelContext.translate(center, center);
    wheelContext.rotate(middleAngle);
    const onLeftSide = middleAngle > Math.PI / 2 && middleAngle < Math.PI * 1.5;
    if (onLeftSide) wheelContext.rotate(Math.PI);
    wheelContext.textAlign = onLeftSide ? "left" : "right";
    wheelContext.textBaseline = "middle";
    wheelContext.fillStyle = "#263d36";
    wheelContext.font = `600 ${Math.max(10, Math.min(16, 220 / wheelParts.length))}px Arial, sans-serif`;
    const label = part.label.trim() || "Add a label";
    wheelContext.fillText(label, (onLeftSide ? -1 : 1) * radius * 0.76, 0, radius * 0.68);
    wheelContext.restore();
  });

  wheelCanvas.setAttribute("aria-label", `Study activity wheel with ${wheelParts.length} parts.`);
}

function updateWheelControls() {
  const labelsAreValid = wheelParts.every((part) => part.label.trim());
  wheelSpinButton.disabled = wheelIsSpinning || !labelsAreValid || wheelParts.length < 2;
  wheelAddInput.disabled = wheelIsSpinning || wheelParts.length >= maximumWheelParts;
  wheelAddButton.disabled = wheelAddInput.disabled;

  for (const input of wheelOptionsList.querySelectorAll("input")) {
    input.disabled = wheelIsSpinning;
  }
  for (const button of wheelOptionsList.querySelectorAll("button")) {
    button.disabled = wheelIsSpinning || wheelParts.length <= 2;
  }

  if (wheelIsSpinning) {
    wheelOptionsStatus.textContent = "The wheel is spinning...";
  } else if (invalidSavedWheelParts) {
    wheelOptionsStatus.textContent = "Saved wheel parts were invalid, so the default choices were restored.";
  } else if (!labelsAreValid) {
    wheelOptionsStatus.textContent = "Give every wheel part a label before spinning.";
  } else if (wheelParts.length >= maximumWheelParts) {
    wheelOptionsStatus.textContent = `You have all ${maximumWheelParts} wheel parts.`;
  } else {
    wheelOptionsStatus.textContent = `Keep at least two parts. You can add up to ${maximumWheelParts}.`;
  }
}

function renderWheelParts() {
  wheelOptionsList.replaceChildren();
  wheelParts.forEach((part, index) => {
    const item = document.createElement("li");
    item.className = "wheel-part-row";

    const colorInput = document.createElement("input");
    colorInput.type = "color";
    colorInput.value = part.color;
    colorInput.setAttribute("aria-label", `Choose color for wheel part ${index + 1}`);
    colorInput.addEventListener("input", () => {
      part.color = colorInput.value;
      saveWheelParts();
      drawStudyWheel();
    });

    const labelInput = document.createElement("input");
    labelInput.type = "text";
    labelInput.maxLength = 48;
    labelInput.value = part.label;
    labelInput.setAttribute("aria-label", `Edit wheel part ${index + 1}`);
    labelInput.addEventListener("input", () => {
      part.label = labelInput.value;
      saveWheelParts();
      drawStudyWheel();
      updateWheelControls();
    });

    const removeButton = document.createElement("button");
    removeButton.className = "wheel-remove";
    removeButton.type = "button";
    removeButton.textContent = "×";
    removeButton.setAttribute("aria-label", `Remove ${part.label}`);
    removeButton.addEventListener("click", () => {
      wheelParts.splice(wheelParts.indexOf(part), 1);
      saveWheelParts();
      renderWheelParts();
      drawStudyWheel();
      updateWheelControls();
    });

    item.append(colorInput, labelInput, removeButton);
    wheelOptionsList.append(item);
  });
  updateWheelControls();
}

function celebrateWheelResult() {
  wheelConfetti.replaceChildren();
  wheelStage.classList.remove("wheel-celebrating");
  void wheelStage.offsetWidth;
  wheelStage.classList.add("wheel-celebrating");

  for (let index = 0; index < 28; index += 1) {
    const piece = document.createElement("span");
    piece.className = "wheel-confetti-piece";
    piece.style.left = `${15 + Math.random() * 70}%`;
    piece.style.backgroundColor = wheelColors[Math.floor(Math.random() * wheelColors.length)];
    piece.style.setProperty("--confetti-drift", `${Math.round((Math.random() - 0.5) * 180)}px`);
    piece.style.animationDelay = `${Math.random() * 180}ms`;
    piece.addEventListener("animationend", () => piece.remove(), { once: true });
    wheelConfetti.append(piece);
  }

  window.setTimeout(() => wheelStage.classList.remove("wheel-celebrating"), 750);
}

function finishWheelSpin() {
  if (pendingWheelWinner === null) return;
  window.clearTimeout(wheelSpinTimeout);
  wheelSpinTimeout = null;
  wheelIsSpinning = false;
  const winner = wheelParts[pendingWheelWinner];
  pendingWheelWinner = null;
  wheelResult.textContent = `🎉 The wheel landed on: ${winner.label}!`;
  celebrateWheelResult();
  updateWheelControls();
}

wheelCanvas.addEventListener("transitionend", (event) => {
  if (event.target === wheelCanvas && event.propertyName === "transform") {
    finishWheelSpin();
  }
});

wheelSpinButton.addEventListener("click", () => {
  if (wheelIsSpinning || wheelParts.length < 2 || wheelParts.some((part) => !part.label.trim())) return;

  wheelIsSpinning = true;
  pendingWheelWinner = Math.floor(Math.random() * wheelParts.length);
  const winnerCenter = ((pendingWheelWinner + 0.5) * 360) / wheelParts.length;
  const desiredAngle = (360 - winnerCenter + 360) % 360;
  const currentAngle = ((wheelRotation % 360) + 360) % 360;
  const remainingAngle = (desiredAngle - currentAngle + 360) % 360;
  wheelRotation += 5 * 360 + remainingAngle;
  wheelResult.textContent = "The wheel is spinning...";
  updateWheelControls();

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  requestAnimationFrame(() => {
    wheelCanvas.style.transform = `rotate(${wheelRotation}deg)`;
  });
  wheelSpinTimeout = window.setTimeout(finishWheelSpin, reducedMotion ? 100 : 5250);
});

wheelAddForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const label = wheelAddInput.value.trim();
  if (!label) return;
  if (wheelParts.length >= maximumWheelParts) {
    updateWheelControls();
    return;
  }

  wheelParts.push({
    label,
    color: wheelColors[wheelParts.length]
  });
  wheelAddInput.value = "";
  saveWheelParts();
  renderWheelParts();
  drawStudyWheel();
  wheelAddInput.focus();
});

renderWheelParts();
drawStudyWheel();
window.addEventListener("resize", drawStudyWheel);

const notes = document.querySelector("#study-notes");
const notesStatus = document.querySelector("#notes-status");
const notesPageLabel = document.querySelector("#notes-page-label");
const notesPrevious = document.querySelector("#notes-previous");
const notesNext = document.querySelector("#notes-next");
const notebookSheet = document.querySelector("#notebook-sheet");
const notesFontSize = document.querySelector("#notes-font-size");
const notesHighlightColor = document.querySelector("#notes-highlight-color");
const legacyNote = loadValue("notes", "");
let notePageCount = Math.max(1, Number(loadValue("notes-page-count", 1)) || 1);

function noteStorageKey(page) {
  return `notes-page-${page}`;
}

function richNoteStorageKey(page) {
  return `notes-rich-page-${page}`;
}

const savedNotePage = loadValue("current-note-page", null);
let currentNotePage;
if (savedNotePage === null) {
  currentNotePage = notePageCount;
  for (let page = notePageCount; page > 0; page -= 1) {
    const pageText = loadValue(noteStorageKey(page), page === 1 ? legacyNote : "");
    const richPage = loadValue(richNoteStorageKey(page), null);
    if ((typeof richPage === "string" && richPage.trim()) || (typeof pageText === "string" && pageText.trim())) {
      currentNotePage = page;
      break;
    }
  }
} else {
  currentNotePage = Math.min(notePageCount, Math.max(1, Number(savedNotePage) || 1));
}

const noteFontSizes = new Set(["12px", "14px", "16px", "18px", "24px", "32px"]);

function sanitizeNotesHtml(html) {
  const parsed = new DOMParser().parseFromString(html, "text/html");

  function copySafeNode(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      return document.createTextNode(node.textContent);
    }

    if (node.nodeType !== Node.ELEMENT_NODE) {
      return document.createDocumentFragment();
    }

    const tagName = node.tagName.toLowerCase();
    const allowedTags = new Set(["b", "strong", "u", "span", "div", "p", "br"]);
    if (!allowedTags.has(tagName)) {
      const unwrapped = document.createDocumentFragment();
      for (const child of node.childNodes) unwrapped.append(copySafeNode(child));
      return unwrapped;
    }

    const safeElement = document.createElement(tagName);
    if (tagName === "span") {
      const fontSize = node.style.fontSize;
      const backgroundColor = node.style.backgroundColor;
      if (noteFontSizes.has(fontSize)) safeElement.style.fontSize = fontSize;
      if (backgroundColor && CSS.supports("color", backgroundColor)) {
        safeElement.style.backgroundColor = backgroundColor;
      }
    }

    for (const child of node.childNodes) safeElement.append(copySafeNode(child));
    return safeElement;
  }

  const clean = document.createDocumentFragment();
  for (const child of parsed.body.childNodes) clean.append(copySafeNode(child));
  return clean;
}

function loadNotePage(page, fallback) {
  const savedHtml = loadValue(richNoteStorageKey(page), null);
  if (typeof savedHtml === "string") {
    notes.replaceChildren(sanitizeNotesHtml(savedHtml));
    return;
  }

  const plainText = loadValue(noteStorageKey(page), fallback);
  notes.replaceChildren();
  if (typeof plainText !== "string") return;
  const lines = plainText.split(/\r?\n/);
  lines.forEach((line, index) => {
    if (index > 0) notes.append(document.createElement("br"));
    notes.append(document.createTextNode(line));
  });
}

function saveCurrentNote() {
  const serialized = document.createElement("div");
  serialized.append(sanitizeNotesHtml(notes.innerHTML));
  saveValue(richNoteStorageKey(currentNotePage), serialized.innerHTML);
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

  savedNoteSelection = null;
  saveValue("current-note-page", currentNotePage);
  const fallback = currentNotePage === 1 ? legacyNote : "";
  loadNotePage(currentNotePage, fallback);
  updateNoteNavigation();
  notesStatus.textContent = `Page ${currentNotePage} saved in this browser.`;

  notebookSheet.classList.remove("turn-next", "turn-previous");
  void notebookSheet.offsetWidth;
  notebookSheet.classList.add(direction === "next" ? "turn-next" : "turn-previous");
}

let savedNoteSelection = null;
loadNotePage(currentNotePage, legacyNote);
updateNoteNavigation();
notes.addEventListener("input", () => {
  saveCurrentNote();
  notesStatus.textContent = `Page ${currentNotePage} saved in this browser.`;
});

notes.addEventListener("paste", (event) => {
  event.preventDefault();
  const text = event.clipboardData.getData("text/plain");
  document.execCommand("insertText", false, text);
});

document.addEventListener("selectionchange", () => {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) return;
  const range = selection.getRangeAt(0);
  if (notes.contains(range.startContainer) && notes.contains(range.endContainer)) {
    savedNoteSelection = range.cloneRange();
  }
});

function restoreNoteSelection() {
  const currentSelection = window.getSelection();
  const currentRange = currentSelection && currentSelection.rangeCount > 0
    ? currentSelection.getRangeAt(0)
    : null;
  const currentRangeInNotes = currentRange
    && notes.contains(currentRange.startContainer)
    && notes.contains(currentRange.endContainer);
  let range = null;
  if (currentRangeInNotes && !currentRange.collapsed) {
    range = currentRange.cloneRange();
  } else if (savedNoteSelection && notes.contains(savedNoteSelection.startContainer) && notes.contains(savedNoteSelection.endContainer)) {
    range = savedNoteSelection.cloneRange();
  } else if (currentRangeInNotes) {
    range = currentRange.cloneRange();
  }

  if (!range) {
    notesStatus.textContent = "Select some note text before applying formatting.";
    return false;
  }

  savedNoteSelection = range.cloneRange();
  notes.focus();
  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
  return true;
}

function applyNoteFormatting(command, value) {
  if (!restoreNoteSelection()) return;

  if (command === "fontSize") {
    document.execCommand("fontSize", false, "7");
    const convertedFonts = [];
    for (const font of notes.querySelectorAll('font[size="7"]')) {
      const span = document.createElement("span");
      span.style.fontSize = value;
      span.append(...font.childNodes);
      font.replaceWith(span);
      convertedFonts.push(span);
    }
    if (convertedFonts.length > 0) {
      const range = document.createRange();
      range.setStartBefore(convertedFonts[0]);
      range.setEndAfter(convertedFonts[convertedFonts.length - 1]);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
    }
  } else {
    document.execCommand(command, false, value);
  }

  const selection = window.getSelection();
  if (selection && selection.rangeCount > 0) {
    savedNoteSelection = selection.getRangeAt(0).cloneRange();
  }
  saveCurrentNote();
  notesStatus.textContent = `Formatting saved on page ${currentNotePage}.`;
}

for (const button of document.querySelectorAll("[data-note-command]")) {
  button.addEventListener("mousedown", (event) => event.preventDefault());
  button.addEventListener("click", () => applyNoteFormatting(button.dataset.noteCommand));
}

notesFontSize.addEventListener("change", () => {
  if (!notesFontSize.value) return;
  applyNoteFormatting("fontSize", notesFontSize.value);
  notesFontSize.value = "";
});

notesHighlightColor.addEventListener("change", () => {
  applyNoteFormatting("hiliteColor", notesHighlightColor.value);
});

notesPrevious.addEventListener("click", () => turnNotePage("previous"));
notesNext.addEventListener("click", () => turnNotePage("next"));
window.addEventListener("pagehide", saveCurrentNote);
