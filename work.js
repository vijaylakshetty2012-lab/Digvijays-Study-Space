const workStoragePrefix = "digvijay-work-";
const workSaveStatus = document.querySelector("#work-save-status");
const attachmentStatus = document.querySelector("#attachment-status");
const titleInput = document.querySelector("#project-title");
const notesInput = document.querySelector("#project-notes");
const pageLabel = document.querySelector("#work-page-label");
const previousButton = document.querySelector("#work-previous");
const nextButton = document.querySelector("#work-next");
const addPageButton = document.querySelector("#add-work-page");
const workPaper = document.querySelector("#work-paper");
const fileInput = document.querySelector("#project-files");
const attachmentList = document.querySelector("#attachment-list");
const dropzone = document.querySelector("#attachment-dropzone");

let textStorageAvailable = true;
let currentPage = 1;
let pageCount = 1;
let fileDatabase = null;
const inMemoryFiles = new Map();
const attachmentUrls = [];

function reportTextStorageError(error) {
  textStorageAvailable = false;
  workSaveStatus.textContent = "Page text could not be saved in this browser. Your edits will remain until you close or refresh this page.";
  console.error("Work page text could not be saved in browser storage.", error);
}

function loadText(key, fallback) {
  if (!textStorageAvailable) return fallback;

  try {
    const stored = localStorage.getItem(workStoragePrefix + key);
    return stored === null ? fallback : JSON.parse(stored);
  } catch (error) {
    reportTextStorageError(error);
    return fallback;
  }
}

function saveText(key, value) {
  if (!textStorageAvailable) return;

  try {
    localStorage.setItem(workStoragePrefix + key, JSON.stringify(value));
    workSaveStatus.textContent = "Page text saved in this browser on this device.";
  } catch (error) {
    reportTextStorageError(error);
  }
}

pageCount = Math.max(1, Number(loadText("page-count", 1)) || 1);

function pageStorageKey(page) {
  return `page-${page}`;
}

const savedCurrentPage = loadText("current-page", null);
if (savedCurrentPage === null) {
  currentPage = pageCount;
  for (let page = pageCount; page > 0; page -= 1) {
    const pageData = loadText(pageStorageKey(page), null);
    if (
      pageData &&
      (typeof pageData.title === "string" && pageData.title.trim() ||
        typeof pageData.content === "string" && pageData.content.trim())
    ) {
      currentPage = page;
      break;
    }
  }
} else {
  currentPage = Math.min(pageCount, Math.max(1, Number(savedCurrentPage) || 1));
}

function saveCurrentPage() {
  saveText(pageStorageKey(currentPage), {
    title: titleInput.value,
    content: notesInput.value
  });
  saveText("current-page", currentPage);
}

function updatePageNavigation() {
  pageLabel.textContent = `Page ${currentPage} of ${pageCount}`;
  previousButton.disabled = currentPage === 1;
}

function openFileDatabase() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) {
      reject(new Error("This browser does not support local file storage."));
      return;
    }

    const request = window.indexedDB.open("digvijay-work-attachments", 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("files", { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Could not open file storage."));
  });
}

const databaseReady = openFileDatabase()
  .then((database) => {
    fileDatabase = database;
    return database;
  })
  .catch((error) => {
    attachmentStatus.textContent = "Persistent file storage is unavailable. Added files will only remain until you close this page.";
    console.error("Work attachments could not be saved persistently.", error);
    return null;
  });

function readFilesForPage(page) {
  return databaseReady.then((database) => {
    if (!database) {
      return Array.from(inMemoryFiles.values()).filter((file) => file.page === page);
    }

    return new Promise((resolve, reject) => {
      const transaction = database.transaction("files", "readonly");
      const request = transaction.objectStore("files").getAll();
      request.onsuccess = () => {
        const storedFiles = request.result.filter((file) => file.page === page);
        const temporaryFiles = Array.from(inMemoryFiles.values()).filter((file) => file.page === page);
        resolve(storedFiles.concat(temporaryFiles));
      };
      request.onerror = () => reject(request.error || new Error("Could not load attached files."));
    });
  });
}

function renderFiles(page) {
  readFilesForPage(page)
    .then((files) => {
      if (page !== currentPage) return;

      for (const url of attachmentUrls) URL.revokeObjectURL(url);
      attachmentUrls.length = 0;
      attachmentList.replaceChildren();

      for (const file of files) {
        const item = document.createElement("li");
        const download = document.createElement("a");
        const url = URL.createObjectURL(file.blob);
        attachmentUrls.push(url);
        download.href = url;
        download.download = file.name;
        download.textContent = file.name;

        const remove = document.createElement("button");
        remove.className = "attachment-remove";
        remove.type = "button";
        remove.textContent = "Remove";
        remove.setAttribute("aria-label", `Remove ${file.name}`);
        remove.addEventListener("click", () => removeFile(file.id, page));

        item.append(download, remove);
        attachmentList.append(item);
      }
    })
    .catch((error) => {
      attachmentStatus.textContent = "Could not load the attached files for this page.";
      console.error("Work attachments could not be loaded.", error);
    });
}

function showPage(page, direction) {
  currentPage = page;
  saveText("current-page", currentPage);
  const saved = loadText(pageStorageKey(page), { title: "", content: "" });
  titleInput.value = saved.title || "";
  notesInput.value = saved.content || "";
  updatePageNavigation();
  renderFiles(page);

  workPaper.classList.remove("turn-next", "turn-previous");
  if (direction) {
    void workPaper.offsetWidth;
    workPaper.classList.add(direction === "next" ? "turn-next" : "turn-previous");
  }
}

function goToNextPage() {
  saveCurrentPage();
  if (currentPage === pageCount) {
    pageCount += 1;
    saveText("page-count", pageCount);
  }
  showPage(currentPage + 1, "next");
}

function addNewPage() {
  saveCurrentPage();
  pageCount = Math.max(pageCount, currentPage) + 1;
  saveText("page-count", pageCount);
  showPage(pageCount, "next");
}

titleInput.addEventListener("input", saveCurrentPage);
notesInput.addEventListener("input", saveCurrentPage);
previousButton.addEventListener("click", () => {
  if (currentPage > 1) {
    saveCurrentPage();
    showPage(currentPage - 1, "previous");
  }
});
nextButton.addEventListener("click", goToNextPage);
addPageButton.addEventListener("click", addNewPage);

function writeFilesToDatabase(database, files, page) {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction("files", "readwrite");
    const store = transaction.objectStore("files");

    for (const file of files) {
      store.add({
        id: `${page}-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        page,
        name: file.name,
        type: file.type,
        size: file.size,
        blob: file
      });
    }

    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error || new Error("Could not save the attached files."));
    transaction.onabort = () => reject(transaction.error || new Error("Saving the attached files was cancelled."));
  });
}

async function addFiles(fileList) {
  const files = Array.from(fileList);
  if (files.length === 0) return;

  const targetPage = currentPage;
  const database = await databaseReady;
  let persistenceFailed = false;
  if (database) {
    try {
      await writeFilesToDatabase(database, files, targetPage);
    } catch (error) {
      persistenceFailed = true;
      for (const file of files) {
        const id = `${targetPage}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
        inMemoryFiles.set(id, {
          id,
          page: targetPage,
          name: file.name,
          type: file.type,
          size: file.size,
          blob: file
        });
      }
      attachmentStatus.textContent = "File saving failed. These attachments will only remain until you close this page.";
      console.error("Work attachments could not be saved.", error);
    }
  } else {
    for (const file of files) {
      const id = `${targetPage}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      inMemoryFiles.set(id, {
        id,
        page: targetPage,
        name: file.name,
        type: file.type,
        size: file.size,
        blob: file
      });
    }
  }

  if (targetPage === currentPage) {
    renderFiles(targetPage);
    if (database && !persistenceFailed) {
      attachmentStatus.textContent = `${files.length} file${files.length === 1 ? "" : "s"} added to this page.`;
    }
  }
}

async function removeFile(id, page) {
  const database = await databaseReady;
  if (!database) {
    inMemoryFiles.delete(id);
    renderFiles(page);
    return;
  }

  try {
    await new Promise((resolve, reject) => {
      const transaction = database.transaction("files", "readwrite");
      transaction.objectStore("files").delete(id);
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error || new Error("Could not remove the attached file."));
    });
    attachmentStatus.textContent = "Attachment removed.";
    renderFiles(page);
  } catch (error) {
    attachmentStatus.textContent = "Could not remove this attachment.";
    console.error("Work attachment could not be removed.", error);
  }
}

document.querySelector("#choose-files").addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", () => {
  addFiles(fileInput.files);
  fileInput.value = "";
});

dropzone.addEventListener("dragover", (event) => {
  event.preventDefault();
  dropzone.classList.add("drag-over");
});
dropzone.addEventListener("dragleave", () => dropzone.classList.remove("drag-over"));
dropzone.addEventListener("drop", (event) => {
  event.preventDefault();
  dropzone.classList.remove("drag-over");
  addFiles(event.dataTransfer.files);
});
dropzone.addEventListener("paste", (event) => {
  const files = event.clipboardData && event.clipboardData.files;
  if (files && files.length > 0) {
    event.preventDefault();
    addFiles(files);
  } else {
    attachmentStatus.textContent = "No files were available to paste. Use Add files or drag files here.";
  }
});

showPage(currentPage);
window.addEventListener("pagehide", saveCurrentPage);
