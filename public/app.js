const translations = {
  id: {
    newProject: "Proyek baru", workspace: "WORKSPACE", localStorage: "Penyimpanan lokal", localStorageNote: "Data tersimpan di browser ini", personalWorkspace: "Workspace pribadi", localMode: "Mode lokal",
    eyebrow: "PENGEMBANGAN BERBANTU AI", headline: 'Dari ide ke <span class="gradient">aplikasi nyata.</span>', subheadline: "Jelaskan apa yang ingin kamu bangun. AI akan membantu merancang arsitektur dan menghasilkan kode yang siap kamu kembangkan.",
    promptLabel: "Deskripsikan aplikasi atau bot yang ingin dibuat", promptPlaceholder: "Contoh: Buat bot Discord untuk mengelola jadwal belajar, dengan perintah slash, pengingat otomatis, dan database SQLite...", promptHint: "untuk ide yang lebih detail, jelaskan fitur dan platform", build: "Bangun aplikasi", building: "Sedang membangun…", tryPrompt: "MULAI DENGAN IDE", example1: "Habit tracker web", example2: "Bot komunitas", example3: "REST API", example4: "Python CLI", example5: "Tool Linux",
    generated: "PROYEK YANG DIHASILKAN", download: "Unduh hasil", projectPlan: "Rencana & kode proyek", copy: "Salin", copied: "Tersalin", safety: "Tinjau dan uji kode sebelum digunakan. Kode yang dihasilkan tidak dijalankan atau di-deploy oleh aplikasi ini.",
    settings: "Pengaturan", aiProvider: "PROVIDER AI", model: "MODEL", projectTarget: "TARGET PROYEK", targetAuto: "Otomatis (sesuai prompt)", apiKey: "API KEY", keyHelp: "Key hanya digunakan untuk request ini dan tidak disimpan.", outputLanguage: "BAHASA OUTPUT", freeTier: "Free tier mungkin tersedia", freeTierNote: "Kuota dan biaya ditentukan provider. Tidak ada jaminan penggunaan tanpa batas.", secureNote: "Request dikirim ke provider AI melalui server lokal", footer: "Dirancang untuk membangun dengan lebih cerdas.", providerNote: "Pilih provider AI di pengaturan",
    emptyPrompt: "Tulis deskripsi aplikasi atau bot terlebih dahulu.", missingKey: "Masukkan API key provider terlebih dahulu.", failed: "Gagal membuat hasil.", saved: "Proyek tersimpan di browser ini.", saveError: "Penyimpanan browser penuh atau tidak tersedia.", selectPrompt: "Proyek baru", noProjects: "Proyek tersimpan akan muncul di sini."
  },
  en: {
    newProject: "New project", workspace: "WORKSPACE", localStorage: "Local storage", localStorageNote: "Saved in this browser", personalWorkspace: "Personal workspace", localMode: "Local mode",
    eyebrow: "AI-POWERED DEVELOPMENT", headline: 'From idea to <span class="gradient">real software.</span>', subheadline: "Describe what you want to build. AI will help plan the architecture and generate code you can continue developing.",
    promptLabel: "Describe the app or bot you want to build", promptPlaceholder: "Example: Build a Discord bot to manage study schedules, with slash commands, automatic reminders, and a SQLite database...", promptHint: "for a detailed idea, describe features and platform", build: "Build app", building: "Building…", tryPrompt: "START WITH AN IDEA", example1: "Habit tracker web", example2: "Community bot", example3: "REST API", example4: "Python CLI", example5: "Linux tool",
    generated: "GENERATED PROJECT", download: "Download result", projectPlan: "Project plan & source", copy: "Copy", copied: "Copied", safety: "Review and test code before use. This application does not execute or deploy generated code.",
    settings: "Settings", aiProvider: "AI PROVIDER", model: "MODEL", projectTarget: "PROJECT TARGET", targetAuto: "Auto-detect from prompt", apiKey: "API KEY", keyHelp: "The key is only used for this request and is not saved.", outputLanguage: "OUTPUT LANGUAGE", freeTier: "Free tier may be available", freeTierNote: "Quotas and charges are set by the provider. Unlimited usage is not guaranteed.", secureNote: "Request sent to AI provider through local server", footer: "Built to help you build smarter.", providerNote: "Choose an AI provider in settings",
    emptyPrompt: "Describe your app or bot first.", missingKey: "Enter your provider API key first.", failed: "Could not generate a result.", saved: "Project saved in this browser.", saveError: "Browser storage is full or unavailable.", selectPrompt: "New project", noProjects: "Saved projects will appear here."
  }
};

const defaults = { openai: "gpt-4o-mini", anthropic: "claude-3-5-haiku-latest", gemini: "gemini-2.0-flash", deepseek: "deepseek-chat" };
const $ = (selector) => document.querySelector(selector);
const promptInput = $("#prompt");
const apiKeyInput = $("#api-key");
const projectList = $("#project-list");
let language = "id";
let outputLanguage = "id";
let projects = loadProjects();
let activeProject = null;
let latestOutput = "";
let toastTimeout;

function loadProjects() {
  try {
    return JSON.parse(localStorage.getItem("forge-projects") || "[]");
  } catch {
    return [];
  }
}

function saveProjects() {
  try {
    localStorage.setItem("forge-projects", JSON.stringify(projects));
    return true;
  } catch {
    showToast(translations[language].saveError);
    return false;
  }
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.remove("hidden");
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.add("hidden"), 2600);
}

function renderProjects() {
  projectList.replaceChildren();
  if (!projects.length) {
    const empty = document.createElement("div");
    empty.className = "project-item";
    empty.textContent = translations[language].noProjects;
    projectList.append(empty);
    return;
  }
  for (const project of projects) {
    const button = document.createElement("button");
    button.className = `project-item${project.id === activeProject ? " active" : ""}`;
    button.textContent = project.title;
    button.title = project.title;
    button.addEventListener("click", () => openProject(project.id));
    projectList.append(button);
  }
}

function applyLanguage() {
  document.documentElement.lang = language;
  for (const element of document.querySelectorAll("[data-i18n]")) {
    const key = element.dataset.i18n;
    if (translations[language][key]) element.innerHTML = translations[language][key];
  }
  for (const element of document.querySelectorAll("[data-i18n-placeholder]")) {
    element.placeholder = translations[language][element.dataset.i18nPlaceholder];
  }
  $("#language-toggle").innerHTML = `${language.toUpperCase()} <span>⌄</span>`;
  renderProjects();
}

function openProject(id) {
  const project = projects.find((item) => item.id === id);
  if (!project) return;
  activeProject = id;
  promptInput.value = project.prompt;
  $("#project-target").value = project.target || "auto";
  latestOutput = project.output;
  $("#result-title").textContent = project.title;
  $("#result-output").textContent = project.output;
  $("#welcome").classList.add("hidden");
  $("#result-section").classList.remove("hidden");
  $("#crumb-project").textContent = project.title;
  renderProjects();
}

$("#new-project").addEventListener("click", () => {
  activeProject = null;
  latestOutput = "";
  promptInput.value = "";
  $("#project-target").value = "auto";
  $("#welcome").classList.remove("hidden");
  $("#result-section").classList.add("hidden");
  $("#crumb-project").textContent = translations[language].selectPrompt;
  renderProjects();
  promptInput.focus();
});

$("#language-toggle").addEventListener("click", () => {
  language = language === "id" ? "en" : "id";
  applyLanguage();
});

document.querySelectorAll(".language-option").forEach((button) => {
  button.addEventListener("click", () => {
    outputLanguage = button.dataset.language;
    document.querySelectorAll(".language-option").forEach((option) => option.classList.toggle("selected", option === button));
  });
});

$("#provider").addEventListener("change", (event) => {
  const provider = event.target.value;
  $("#model").value = defaults[provider];
  $("#provider-mark").textContent = provider === "anthropic" ? "✳" : provider === "gemini" ? "✧" : provider === "deepseek" ? "◈" : "◎";
});

$("#toggle-key").addEventListener("click", () => {
  apiKeyInput.type = apiKeyInput.type === "password" ? "text" : "password";
});

document.querySelectorAll(".example").forEach((button) => {
  button.addEventListener("click", () => {
    promptInput.value = button.dataset.prompt;
    promptInput.focus();
  });
});

async function buildProject() {
  const prompt = promptInput.value.trim();
  const apiKey = apiKeyInput.value.trim();
  if (!prompt) return showToast(translations[language].emptyPrompt);
  if (!apiKey) return showToast(translations[language].missingKey);

  const button = $("#build-button");
  button.disabled = true;
  const originalLabel = button.querySelector("[data-i18n='build']");
  originalLabel.textContent = translations[language].building;
  try {
    const response = await fetch("/api/generate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        provider: $("#provider").value,
        model: $("#model").value.trim(),
        apiKey,
        prompt,
        language: outputLanguage,
        target: $("#project-target").value
      })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || translations[language].failed);
    latestOutput = data.output;
    const title = prompt.split(/\s+/).slice(0, 7).join(" ").replace(/[.!?]+$/, "");
    const project = { id: activeProject || crypto.randomUUID(), title, prompt, target: $("#project-target").value, output: latestOutput, updatedAt: Date.now() };
    const existingIndex = projects.findIndex((item) => item.id === project.id);
    if (existingIndex >= 0) projects[existingIndex] = project;
    else projects.unshift(project);
    activeProject = project.id;
    saveProjects();
    $("#result-title").textContent = title;
    $("#result-output").textContent = latestOutput;
    $("#welcome").classList.add("hidden");
    $("#result-section").classList.remove("hidden");
    $("#crumb-project").textContent = title;
    renderProjects();
  } catch (error) {
    showToast(error.message || translations[language].failed);
  } finally {
    button.disabled = false;
    originalLabel.textContent = translations[language].build;
  }
}

$("#build-button").addEventListener("click", buildProject);
promptInput.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key === "Enter") buildProject();
});

$("#copy-button").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(latestOutput);
    showToast(translations[language].copied);
  } catch {
    showToast("Clipboard unavailable");
  }
});

$("#download-button").addEventListener("click", () => {
  const blob = new Blob([latestOutput], { type: "text/markdown;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `${($("#result-title").textContent || "ai-project").replace(/[^a-z0-9-_]+/gi, "-").toLowerCase()}.md`;
  link.click();
  URL.revokeObjectURL(link.href);
});

applyLanguage();
