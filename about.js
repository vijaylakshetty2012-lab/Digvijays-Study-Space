const achievementStorageKey = "digvijay-achievements";
const defaultAchievements = [
  { title: "Academics", details: "Scored 95.7% in the Grade 9 half-yearly examinations." },
  { title: "Football", details: "Selected as a player on the U17 football team." },
  { title: "TeenCEO Challenge", details: "Reached the finals." },
  { title: "CAVU Video Making Challenge", details: "Participated in the challenge." },
  { title: "Franklin Essay Competition", details: "Participated in the competition." }
];

const achievementList = document.querySelector("#achievement-list");
const editButton = document.querySelector("#achievement-edit-button");
const editor = document.querySelector("#achievement-editor");
const editorList = document.querySelector("#achievement-editor-list");
const addButton = document.querySelector("#achievement-add-button");
const cancelButton = document.querySelector("#achievement-cancel-button");
const saveStatus = document.querySelector("#achievement-save-status");

let achievements = loadAchievements();
let storageAvailable = true;

function isValidAchievements(value) {
  return Array.isArray(value) && value.every((achievement) =>
    achievement &&
    typeof achievement.title === "string" &&
    typeof achievement.details === "string"
  );
}

function loadAchievements() {
  try {
    const saved = localStorage.getItem(achievementStorageKey);
    if (saved === null) return defaultAchievements.map((achievement) => ({ ...achievement }));

    const parsed = JSON.parse(saved);
    if (!isValidAchievements(parsed)) {
      throw new Error("Saved achievement data has an unexpected format.");
    }

    return parsed.map((achievement) => ({
      title: achievement.title.trim(),
      details: achievement.details.trim()
    })).filter((achievement) => achievement.title || achievement.details);
  } catch (error) {
    console.error("Achievements could not be loaded from browser storage.", error);
    return defaultAchievements.map((achievement) => ({ ...achievement }));
  }
}

function renderAchievements() {
  achievementList.replaceChildren();

  for (const achievement of achievements) {
    const item = document.createElement("li");
    const title = document.createElement("strong");
    const details = document.createElement("span");
    title.textContent = achievement.title;
    details.textContent = achievement.details;
    item.append(title, details);
    achievementList.append(item);
  }

  if (achievements.length === 0) {
    const item = document.createElement("li");
    const title = document.createElement("strong");
    const details = document.createElement("span");
    title.textContent = "No achievements yet";
    details.textContent = "Use Edit achievements to add one.";
    item.append(title, details);
    achievementList.append(item);
  }
}

function createEditorRow(achievement, index) {
  const row = document.createElement("div");
  row.className = "achievement-editor-row";

  const titleField = document.createElement("label");
  titleField.className = "achievement-editor-field";
  titleField.append(document.createTextNode("Achievement"));
  const titleInput = document.createElement("input");
  titleInput.type = "text";
  titleInput.value = achievement.title;
  titleInput.required = true;
  titleInput.placeholder = "e.g. Science Fair";
  titleField.append(titleInput);

  const detailsField = document.createElement("label");
  detailsField.className = "achievement-editor-field";
  detailsField.append(document.createTextNode("Details"));
  const detailsInput = document.createElement("textarea");
  detailsInput.rows = 2;
  detailsInput.value = achievement.details;
  detailsInput.required = true;
  detailsInput.placeholder = "What did you accomplish?";
  detailsField.append(detailsInput);

  const removeButton = document.createElement("button");
  removeButton.className = "achievement-remove-button";
  removeButton.type = "button";
  removeButton.textContent = "Remove";
  removeButton.setAttribute("aria-label", `Remove ${achievement.title || `achievement ${index + 1}`}`);
  removeButton.addEventListener("click", () => row.remove());

  row.append(titleField, detailsField, removeButton);
  return row;
}

function openEditor() {
  editorList.replaceChildren();
  for (let index = 0; index < achievements.length; index += 1) {
    editorList.append(createEditorRow(achievements[index], index));
  }
  if (achievements.length === 0) {
    editorList.append(createEditorRow({ title: "", details: "" }, 0));
  }

  saveStatus.textContent = "";
  achievementList.hidden = true;
  editButton.hidden = true;
  editor.hidden = false;
  editorList.querySelector("input")?.focus();
}

function closeEditor() {
  editor.hidden = true;
  achievementList.hidden = false;
  editButton.hidden = false;
  editButton.focus();
}

editButton.addEventListener("click", openEditor);
cancelButton.addEventListener("click", closeEditor);

addButton.addEventListener("click", () => {
  const row = createEditorRow({ title: "", details: "" }, editorList.children.length);
  editorList.append(row);
  row.querySelector("input").focus();
});

editor.addEventListener("submit", (event) => {
  event.preventDefault();

  const nextAchievements = Array.from(editorList.querySelectorAll(".achievement-editor-row"))
    .map((row) => {
      const inputs = row.querySelectorAll("input, textarea");
      return {
        title: inputs[0].value.trim(),
        details: inputs[1].value.trim()
      };
    })
    .filter((achievement) => achievement.title || achievement.details);

  if (nextAchievements.length === 0) {
    saveStatus.textContent = "Add at least one achievement or cancel to keep the existing list.";
    return;
  }

  if (nextAchievements.some((achievement) => !achievement.title || !achievement.details)) {
    saveStatus.textContent = "Complete both fields for every achievement.";
    return;
  }

  achievements = nextAchievements;
  try {
    localStorage.setItem(achievementStorageKey, JSON.stringify(achievements));
    storageAvailable = true;
  } catch (error) {
    storageAvailable = false;
    console.error("Achievements could not be saved in browser storage.", error);
  }

  if (!storageAvailable) {
    saveStatus.textContent = "Achievements could not be saved in this browser. Your edits remain open below.";
    return;
  }

  renderAchievements();
  closeEditor();
});

renderAchievements();
