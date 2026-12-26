const dailyQuotes = [
  "Small steps today can lead to wonderful things tomorrow.",
  "Every question is a chance to discover something new.",
  "A little progress is still progress.",
  "Keep showing up; effort adds up over time.",
  "You do not have to know it all to begin learning.",
  "Focus on the next step, not the whole staircase.",
  "Mistakes are proof that you are trying something new.",
  "A calm mind can make room for bright ideas.",
  "Be patient with yourself; learning takes time.",
  "The best way forward is one thoughtful step at a time.",
  "Curiosity turns ordinary moments into opportunities to learn.",
  "Your future is shaped by the small choices you make today.",
  "Progress grows when you give it your attention.",
  "A fresh day is another chance to try again.",
  "Stay curious, keep practising, and trust the process.",
  "Big goals begin with small, steady actions."
];

const dailyQuote = document.querySelector("#daily-quote");
const quoteDate = document.querySelector("#quote-date");

function renderDailyQuote() {
  const today = new Date();
  const dayNumber = Math.floor(
    (Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) -
      Date.UTC(today.getFullYear(), 0, 0)) / 86400000
  );
  const quoteIndex = (dayNumber + today.getFullYear()) % dailyQuotes.length;

  dailyQuote.textContent = `“${dailyQuotes[quoteIndex]}”`;
  quoteDate.textContent = today.toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric"
  });
}

function scheduleQuoteRefresh() {
  const now = new Date();
  const nextDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  window.setTimeout(() => {
    renderDailyQuote();
    scheduleQuoteRefresh();
  }, nextDay.getTime() - now.getTime());
}

renderDailyQuote();
scheduleQuoteRefresh();

const goalStatus = document.querySelector("#goal-save-status");
const goalStorageKey = "digvijay-home-goals";
const defaultShortGoals = [
  "Finish an important school task",
  "Review something I learned this week",
  "Make time to read or practise"
];
const shortGoalInputs = Array.from(document.querySelectorAll(".goal-input"));
const longGoalInput = document.querySelector("#long-goal-input");
let storageAvailable = true;

function showStorageError(error) {
  storageAvailable = false;
  goalStatus.textContent = "Goals could not be saved in this browser. Your edits will remain until you close or refresh this page.";
  console.error("Dashboard goals could not be saved in browser storage.", error);
}

function loadGoals() {
  try {
    const saved = localStorage.getItem(goalStorageKey);
    if (saved === null) {
      return { shortGoals: defaultShortGoals, longGoal: "" };
    }

    const goals = JSON.parse(saved);
    if (!Array.isArray(goals.shortGoals) || typeof goals.longGoal !== "string") {
      throw new Error("Saved goal data has an unexpected format.");
    }

    return {
      shortGoals: defaultShortGoals.map((goal, index) => goals.shortGoals[index] ?? goal),
      longGoal: goals.longGoal
    };
  } catch (error) {
    showStorageError(error);
    return { shortGoals: defaultShortGoals, longGoal: "" };
  }
}

function saveGoals() {
  if (!storageAvailable) return;

  try {
    localStorage.setItem(goalStorageKey, JSON.stringify({
      shortGoals: shortGoalInputs.map((input) => input.value),
      longGoal: longGoalInput.value
    }));
    goalStatus.textContent = "Goals saved in this browser on this device.";
  } catch (error) {
    showStorageError(error);
  }
}

const savedGoals = loadGoals();
shortGoalInputs.forEach((input, index) => {
  input.value = savedGoals.shortGoals[index];
  input.addEventListener("input", saveGoals);
});
longGoalInput.value = savedGoals.longGoal;
longGoalInput.addEventListener("input", saveGoals);
window.addEventListener("pagehide", saveGoals);
