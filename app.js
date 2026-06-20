const TASK_GROUPS = [
  {
    label: "🟢 Makkelijk",
    points: 1,
    items: [
      "Een rode fiets", "Een fiets met een mandje", "Een hond", "Een scooter",
      "Een terras met minimaal 10 gasten", "Een opvallende voordeur", "Een straatnaambordje",
      "Een winkel waar niemand ooit binnen is geweest", "Een gevel met bloemen", "Een hartje",
      "Een gek uithangbord", "Een teamlid in een gekke pose", "Een trein", "Een koffiekopje",
      "Een kunstwerk"
    ]
  },
  {
    label: "🟠 Moeilijk",
    points: 3,
    items: [
      "Een gevel met een jaartal", "Een glas-in-loodraam", "Een oude brievenbus", "Een gevelsteen",
      "Een deurklopper", "Een dier verwerkt in een gevel", "Een verwijzing naar Willem II",
      "Een bijzonder raam", "Een pand waar je direct zou willen wonen", "Een straatkunstwerk",
      "Een oud gebouw dat nu iets moderns is", "Een NS-logo", "Een spoorrail",
      "Een gebouw waar oud en nieuw samenkomen", "Een verborgen doorgang"
    ]
  },
  {
    label: "🔴 Heel moeilijk",
    points: 5,
    items: [
      "De voormalige synagoge in de Willem II-straat", "Het Helga Deen Tuintje", "Een verborgen binnentuin",
      "Een gevelsteen met een naam", "Een deur of raam met een gezicht erin",
      "Een verwijzing naar de Tilburgse textielindustrie",
      "Een foto waarop oud en nieuw Tilburg samen zichtbaar zijn", "Een spoorwegdetail in de Spoorzone",
      "Een foto waarin een hartje verstopt zit", "Een foto van iets waarvan niemand direct weet wat het is"
    ]
  },
  {
    label: "⭐ Bonusopdrachten",
    points: 10,
    items: [
      "Maak een albumcover van The Lelievelds",
      "Maak een foto alsof jullie een beroemde boyband of meidengroep zijn",
      "Maak een renaissance-schilderij met alleen teamleden",
      "Maak een kerstkaartfoto midden in de zomer",
      "Maak een foto alsof jullie verdwaald zijn in Tilburg",
      "Maak een foto alsof jullie een toeristische reclame voor Tilburg maken",
      "Maak de meest overdreven familiefoto van de dag",
      "Maak een groepsfoto waarbij één persoon ontbreekt maar toch ergens in beeld zit"
    ]
  }
];

const ROUTE = [
  "Steam 013",
  "Loop vanaf Steam 013 naar de LocHal.",
  "Bekijk de LocHal en de Spoorzone.",
  "Loop richting Station Tilburg.",
  "Loop via de Stationsstraat naar de Willem II-straat.",
  "Zoek de voormalige synagoge.",
  "Bezoek het Helga Deen Tuintje.",
  "Loop via de Tuinstraat naar de Nieuwlandstraat.",
  "Wandel door het Dwaalgebied.",
  "Ga richting Oude Markt.",
  "Loop door de Heuvelstraat.",
  "Eindig op het Pieter Vreedeplein."
];

const RULES = [
  "Maak van iedere opdracht minimaal één foto.",
  "Per opdracht mogen meerdere foto's worden geüpload.",
  "De jury beslist of een opdracht wordt goedgekeurd.",
  "Alleen goedgekeurde opdrachten leveren punten op.",
  "Zolang foto's niet beoordeeld zijn, zijn ze alleen zichtbaar voor de beheerder.",
  "Respecteer andere bezoekers en eigendommen.",
  "Veiligheid gaat altijd voor punten."
];

const TASKS = TASK_GROUPS.flatMap((group, groupIndex) =>
  group.items.map((title, index) => ({
    id: `g${groupIndex + 1}-t${index + 1}`,
    title,
    points: group.points,
    group: group.label
  }))
);

const TOTAL_TASKS = 48;
const LOCAL_KEY = "lelieveld-tilburg-challenge-local-v2";
const localPrefs = loadLocalPrefs();
let state = {
  teams: [],
  currentTeamId: localPrefs.currentTeamId || null,
  submissions: [],
  admin: false,
  adminPassword: localPrefs.adminPassword || "",
  juryWinnerId: ""
};

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => Array.from(document.querySelectorAll(selector));

function loadLocalPrefs() {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_KEY) || "{}");
  } catch {
    return {};
  }
}

function saveState() {
  localStorage.setItem(LOCAL_KEY, JSON.stringify({
    currentTeamId: state.currentTeamId || null,
    adminPassword: state.adminPassword || ""
  }));
}

async function refreshState() {
  const params = new URLSearchParams();
  if (state.currentTeamId) params.set("teamId", state.currentTeamId);
  if (state.admin && state.adminPassword) {
    params.set("admin", "1");
    params.set("password", state.adminPassword);
  }
  try {
    const response = await fetch(`/api/state?${params.toString()}`);
    if (response.status === 401) {
      state.admin = false;
      state.adminPassword = "";
      saveState();
      alert("Wachtwoord klopt niet.");
      render();
      return;
    }
    if (!response.ok) throw new Error("Server niet bereikbaar");
    const serverState = await response.json();
    state = {
      ...state,
      teams: serverState.teams || [],
      submissions: serverState.submissions || [],
      juryWinnerId: serverState.juryWinnerId || "",
      admin: Boolean(serverState.admin)
    };
    render();
  } catch {
    alert("De server is nog niet bereikbaar. Start de app via Render of met npm start.");
  }
}

function uid(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function currentTeam() {
  return state.teams.find((team) => team.id === state.currentTeamId) || null;
}

function teamScore(teamId) {
  return state.submissions
    .filter((submission) => submission.teamId === teamId && submission.status === "approved")
    .reduce((sum, submission) => sum + submission.points, 0);
}

function completedTasks(teamId) {
  return new Set(
    state.submissions
      .filter((submission) => submission.teamId === teamId && submission.status === "approved")
      .map((submission) => submission.taskId)
  ).size;
}

function bestStatusForTask(teamId, taskId) {
  const entries = state.submissions.filter((submission) => submission.teamId === teamId && submission.taskId === taskId);
  if (entries.some((entry) => entry.status === "approved")) return "approved";
  if (entries.some((entry) => entry.status === "pending")) return "pending";
  if (entries.some((entry) => entry.status === "rejected")) return "rejected";
  return "none";
}

function showView(viewId) {
  $$(".view").forEach((view) => view.classList.remove("active"));
  $(`#${viewId}`).classList.add("active");
  $("#backButton").classList.toggle("hidden", viewId === "homeView");
  window.scrollTo({ top: 0, behavior: "smooth" });
  render();
}

function render() {
  renderTeam();
  renderTasks();
  renderRoute();
  renderRules();
  renderScores();
  renderAdmin();
}

function renderTeam() {
  const team = currentTeam();
  $("#registerPanel").classList.toggle("hidden", Boolean(team));
  $("#teamPanel").classList.toggle("hidden", !team);
  if (!team) return;

  const score = teamScore(team.id);
  const done = completedTasks(team.id);
  $("#currentTeamName").textContent = team.name;
  $("#currentMembers").textContent = team.members.join(", ");
  $("#progressCopy").textContent = `Jullie hebben al ${done} van de ${TOTAL_TASKS} opdrachten voltooid.`;
  $("#teamProgressBar").style.width = `${Math.round((done / TOTAL_TASKS) * 100)}%`;

  const oldEarned = new Set(($$("#badges .earned") || []).map((badge) => badge.dataset.points));
  $("#badges").innerHTML = [25, 50, 75, 100].map((points) => {
    const earned = score >= points;
    return `<span class="badge ${earned ? "earned" : ""}" data-points="${points}">🏅 ${points} punten</span>`;
  }).join("");

  const newBadge = [25, 50, 75, 100].some((points) => score >= points && !oldEarned.has(String(points)));
  if (newBadge) burstConfetti();
}

function renderTasks() {
  const team = currentTeam();
  $("#taskList").innerHTML = TASK_GROUPS.map((group) => {
    const cards = group.items.map((title) => {
      const task = TASKS.find((item) => item.title === title && item.points === group.points);
      const status = team ? bestStatusForTask(team.id, task.id) : "none";
      const statusText = {
        approved: "✅ Goedgekeurd",
        rejected: "❌ Afgekeurd",
        pending: "🟠 Wacht op beoordeling",
        none: "📸 Nog geen foto"
      }[status];
      const disabled = team ? "" : "disabled";
      return `
        <article class="task-card ${status}">
          <div class="task-top">
            <strong>${escapeHtml(task.title)}</strong>
            <span class="points">🏆 ${task.points} ${task.points === 1 ? "punt" : "punten"}</span>
          </div>
          <div class="status">${statusText}</div>
          <label class="upload-label">
            📸 Upload foto
            <input ${disabled} data-task="${task.id}" type="file" accept="image/*" multiple>
          </label>
        </article>`;
    }).join("");
    return `<section class="task-group"><h3>${group.label} (${group.points} ${group.points === 1 ? "punt" : "punten"})</h3><div class="task-grid">${cards}</div></section>`;
  }).join("");

  $$("#taskList input[type=file]").forEach((input) => {
    input.addEventListener("change", handleUpload);
  });
}

async function handleUpload(event) {
  const team = currentTeam();
  if (!team) return;
  const task = TASKS.find((item) => item.id === event.target.dataset.task);
  const files = Array.from(event.target.files || []);
  for (const file of files) {
    const form = new FormData();
    form.append("teamId", team.id);
    form.append("taskId", task.id);
    form.append("taskTitle", task.title);
    form.append("points", task.points);
    form.append("photo", file);
    const response = await fetch("/api/submissions", { method: "POST", body: form });
    if (!response.ok) {
      alert("Deze foto kon niet worden geüpload. Probeer het nog een keer.");
      continue;
    }
  }
  alert("Foto ontvangen. Deze wordt later beoordeeld door de jury.");
  event.target.value = "";
  await refreshState();
}

function renderRoute() {
  $("#routeSteps").innerHTML = ROUTE.map((step) => `<li>${escapeHtml(step)}</li>`).join("");
  const points = ["Steam 013", "LocHal", "Spoorzone", "Station", "Willem II-straat", "Helga Deen Tuintje", "Dwaalgebied", "Oude Markt", "Heuvelstraat", "Pieter Vreedeplein"];
  $("#mapLine").innerHTML = points.map((point) => `<div class="map-point">${escapeHtml(point)}</div>`).join("");
}

function renderRules() {
  $("#rulesList").innerHTML = RULES.map((rule) => `<li>${escapeHtml(rule)}</li>`).join("");
}

function renderScores() {
  const teams = [...state.teams].sort((a, b) => teamScore(b.id) - teamScore(a.id));
  $("#ranking").innerHTML = teams.length ? teams.map((team, index) => {
    const medal = ["🥇", "🥈", "🥉"][index] || `${index + 1}.`;
    const prize = state.juryWinnerId === team.id ? `<p>🏆 Creatiefste Lelieveld van Tilburg 2026</p>` : "";
    return `
      <article class="rank-card">
        <div class="rank-medal">${medal}</div>
        <div><strong>${escapeHtml(team.name)}</strong><p>${escapeHtml(team.members.join(", "))}</p>${prize}</div>
        <div class="score">${teamScore(team.id)} punten</div>
      </article>`;
  }).join("") : `<p class="panel">Nog geen teams geregistreerd.</p>`;

  const reviewed = state.submissions.filter((submission) => submission.status !== "pending");
  const groupedPhotos = TASKS.map((task) => {
    const taskPhotos = reviewed.filter((submission) => submission.taskId === task.id);
    if (!taskPhotos.length) return "";
    const photos = state.teams.flatMap((team) =>
      taskPhotos
        .filter((submission) => submission.teamId === team.id)
        .map((submission) => {
          const approved = submission.status === "approved";
          return `
            <article class="mini-photo">
              <img src="${photoSrc(submission)}" alt="${escapeHtml(submission.taskTitle)} van ${escapeHtml(team.name)}">
              <strong>${escapeHtml(team.name)}</strong>
              <span class="status ${approved ? "status-approved" : "status-rejected"}">${approved ? "✅ Goedgekeurd" : "❌ Afgekeurd"}</span>
              <span>${approved ? submission.points : 0} punten</span>
              <button class="download-photo" data-download-photo="${submission.id}" type="button">Download foto</button>
            </article>`;
        })
    ).join("");
    return `
      <section class="photo-question">
        <h3>${escapeHtml(task.title)} <span class="points">🏆 ${task.points} ${task.points === 1 ? "punt" : "punten"}</span></h3>
        <div class="photo-compare">${photos}</div>
      </section>`;
  }).join("");

  $("#reviewedPhotos").innerHTML = groupedPhotos || `<p class="panel">Er zijn nog geen beoordeelde foto's.</p>`;
  $$("[data-download-photo]").forEach((button) => button.addEventListener("click", () => downloadPhoto(button.dataset.downloadPhoto)));

  fillSelect($("#certificateTeam"), state.teams, "Kies team");
}

function renderAdmin() {
  $("#loginPanel").classList.toggle("hidden", state.admin);
  $("#adminDashboard").classList.toggle("hidden", !state.admin);
  if (!state.admin) return;

  $("#adminTeams").innerHTML = `
    <section class="panel">
      <h2>Teams</h2>
      ${state.teams.length ? state.teams.map((team) => `<p><strong>${escapeHtml(team.name)}</strong> (${escapeHtml(team.members.join(", "))}) · ${teamScore(team.id)} punten</p>`).join("") : "<p>Nog geen teams.</p>"}
    </section>`;

  fillSelect($("#juryWinner"), state.teams, "Kies winnaar");
  $("#juryWinner").value = state.juryWinnerId || "";

  $("#adminSubmissions").innerHTML = state.submissions.length ? state.submissions.map((submission) => {
    const team = state.teams.find((item) => item.id === submission.teamId);
    const statusClass = `status-${submission.status}`;
    const statusLabel = { pending: "🟠 Wacht op beoordeling", approved: "✅ Goedgekeurd", rejected: "❌ Afgekeurd" }[submission.status];
    return `
      <article class="submission-card">
        <h3>${escapeHtml(submission.taskTitle)}</h3>
        <p><strong>Team:</strong> ${escapeHtml(team?.name || "Onbekend team")}</p>
        <p><strong>Teamleden:</strong> ${escapeHtml(team?.members.join(", ") || "-")}</p>
        <p><strong>Puntenwaarde:</strong> ${submission.points}</p>
        <p class="${statusClass}"><strong>Status:</strong> ${statusLabel}</p>
        <img src="${photoSrc(submission)}" alt="${escapeHtml(submission.taskTitle)}">
        <div class="submission-actions">
          <button class="approve" data-approve="${submission.id}" type="button">✅ Goedkeuren</button>
          <button class="reject" data-reject="${submission.id}" type="button">❌ Afkeuren</button>
        </div>
      </article>`;
  }).join("") : `<p class="panel">Nog geen uploads.</p>`;

  $$("[data-approve]").forEach((button) => button.addEventListener("click", () => setSubmissionStatus(button.dataset.approve, "approved")));
  $$("[data-reject]").forEach((button) => button.addEventListener("click", () => setSubmissionStatus(button.dataset.reject, "rejected")));
}

function fillSelect(select, items, emptyLabel) {
  const value = select.value;
  select.innerHTML = `<option value="">${emptyLabel}</option>` + items.map((item) => `<option value="${item.id}">${escapeHtml(item.name)}</option>`).join("");
  select.value = items.some((item) => item.id === value) ? value : "";
}

async function setSubmissionStatus(id, status) {
  const submission = state.submissions.find((item) => item.id === id);
  const wasApproved = submission?.status === "approved";
  const response = await fetch(`/api/submissions/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status, password: state.adminPassword })
  });
  if (!response.ok) {
    alert("Beoordeling opslaan is niet gelukt.");
    return;
  }
  if (status === "approved" && !wasApproved) burstConfetti();
  await refreshState();
}

function addMemberField(value = "") {
  const fragment = $("#memberTemplate").content.cloneNode(true);
  const field = fragment.querySelector("input");
  field.value = value;
  fragment.querySelector("button").addEventListener("click", (event) => {
    event.currentTarget.closest(".member-field").remove();
  });
  $("#memberFields").appendChild(fragment);
}

async function saveTeam() {
  const name = $("#teamName").value.trim();
  const members = $$("#memberFields input").map((input) => input.value.trim()).filter(Boolean);
  if (!name || members.length === 0) {
    alert("Vul een teamnaam en minstens één teamlid in.");
    return;
  }
  const response = await fetch("/api/teams", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, members })
  });
  if (!response.ok) {
    alert("Team opslaan is niet gelukt.");
    return;
  }
  const result = await response.json();
  state.currentTeamId = result.team.id;
  saveState();
  await refreshState();
}

function exportData() {
  window.location.href = `/api/export?password=${encodeURIComponent(state.adminPassword)}`;
}

async function importData(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  const form = new FormData();
  form.append("password", state.adminPassword);
  form.append("data", file);
  const response = await fetch("/api/import", { method: "POST", body: form });
  if (!response.ok) {
    alert("Dit bestand kon niet worden gelezen.");
  }
  event.target.value = "";
  await refreshState();
}

async function downloadPhoto(id) {
  const submission = state.submissions.find((item) => item.id === id && item.status !== "pending");
  if (!submission) return;
  const team = state.teams.find((item) => item.id === submission.teamId);
  const source = photoSrc(submission);
  const ext = extensionFromDataUrl(source) || extensionFromUrl(source) || "jpg";
  const fileName = `${cleanFileName(team?.name || "team")}-${cleanFileName(submission.taskTitle).slice(0, 48)}.${ext}`;
  if (source.startsWith("data:")) {
    downloadBlob(new Blob([dataUrlToBytes(source)], { type: `image/${ext === "jpg" ? "jpeg" : ext}` }), fileName);
    return;
  }
  try {
    const response = await fetch(source);
    const blob = await response.blob();
    downloadBlob(blob, fileName);
  } catch {
    window.open(source, "_blank", "noopener");
  }
}

function makeCertificateCanvas(team) {
  const ranked = [...state.teams].sort((a, b) => teamScore(b.id) - teamScore(a.id));
  const position = ranked.findIndex((item) => item.id === team.id) + 1;
  const canvas = document.createElement("canvas");
  canvas.width = 1400;
  canvas.height = 1000;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff9ec";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#1976f3";
  ctx.fillRect(0, 0, canvas.width, 150);
  ctx.fillStyle = "#ffd43b";
  ctx.fillRect(0, 850, canvas.width, 150);
  ctx.strokeStyle = "#ff9f1c";
  ctx.lineWidth = 18;
  ctx.strokeRect(45, 45, canvas.width - 90, canvas.height - 90);

  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 54px Arial";
  ctx.fillText("🏆 Familie Lelieveld Kampioen Tilburg 2026 🏆", 700, 96);

  ctx.fillStyle = "#25213b";
  ctx.font = "bold 74px Arial";
  wrapText(ctx, team.name, 700, 295, 1100, 82);

  ctx.font = "34px Arial";
  wrapText(ctx, team.members.join(", "), 700, 440, 1100, 46);

  ctx.font = "bold 48px Arial";
  ctx.fillText(`Eindscore: ${teamScore(team.id)} punten`, 700, 610);
  ctx.fillText(`Eindpositie: ${position || "-"}`, 700, 690);

  ctx.font = "30px Arial";
  ctx.fillText("De Grote Lelieveld Tilburg Challenge", 700, 910);
  return canvas;
}

function downloadCertificate(asPdf) {
  const team = state.teams.find((item) => item.id === $("#certificateTeam").value);
  if (!team) {
    alert("Kies eerst een team.");
    return;
  }
  const canvas = makeCertificateCanvas(team);
  if (!asPdf) {
    canvas.toBlob((blob) => downloadBlob(blob, `certificaat-${cleanFileName(team.name)}.png`), "image/png");
    return;
  }
  const jpg = canvas.toDataURL("image/jpeg", 0.92);
  const pdf = makeSimplePdf(jpg, canvas.width, canvas.height);
  downloadBlob(new Blob([pdf], { type: "application/pdf" }), `certificaat-${cleanFileName(team.name)}.pdf`);
}

function makeSimplePdf(dataUrl, width, height) {
  const bytes = dataUrlToBytes(dataUrl);
  const objects = [];
  const add = (body) => {
    objects.push(body);
    return objects.length;
  };
  const imageId = add(`<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.length} >>\nstream\n${binaryString(bytes)}\nendstream`);
  const content = `q\n595 0 0 421 0 86 cm\n/Im0 Do\nQ`;
  const contentId = add(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  const pageId = add(`<< /Type /Page /Parent 4 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im0 ${imageId} 0 R >> >> /Contents ${contentId} 0 R >>`);
  const pagesId = add(`<< /Type /Pages /Kids [${pageId} 0 R] /Count 1 >>`);
  const catalogId = add(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);
  const chunks = ["%PDF-1.4\n"];
  const offsets = [0];
  objects.forEach((body, index) => {
    offsets.push(chunks.join("").length);
    chunks.push(`${index + 1} 0 obj\n${body}\nendobj\n`);
  });
  const xref = chunks.join("").length;
  chunks.push(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`);
  offsets.slice(1).forEach((offset) => chunks.push(`${String(offset).padStart(10, "0")} 00000 n \n`));
  chunks.push(`trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Uint8Array(chunks.join("").split("").map((char) => char.charCodeAt(0) & 255));
}

function dataUrlToBytes(dataUrl) {
  const base64 = dataUrl.split(",")[1] || "";
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function binaryString(bytes) {
  let output = "";
  for (let i = 0; i < bytes.length; i += 1) output += String.fromCharCode(bytes[i]);
  return output;
}

function extensionFromDataUrl(dataUrl) {
  const match = dataUrl.match(/^data:image\/([a-z0-9+.-]+);/i);
  return match ? match[1].replace("jpeg", "jpg") : "";
}

function extensionFromUrl(url) {
  const clean = String(url || "").split("?")[0];
  const match = clean.match(/\.([a-z0-9]+)$/i);
  return match ? match[1].replace("jpeg", "jpg") : "";
}

function photoSrc(submission) {
  return submission.imageUrl || submission.dataUrl || "";
}

function downloadBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function cleanFileName(name) {
  return name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9._-]+/gi, "-").replace(/^-+|-+$/g, "") || "bestand";
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[char]));
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(" ");
  let line = "";
  words.forEach((word) => {
    const test = `${line}${word} `;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line.trim(), x, y);
      line = `${word} `;
      y += lineHeight;
    } else {
      line = test;
    }
  });
  ctx.fillText(line.trim(), x, y);
}

function burstConfetti() {
  const holder = $("#confetti");
  const colors = ["#ffd43b", "#ff9f1c", "#23b26d", "#1976f3", "#ef476f"];
  for (let i = 0; i < 80; i += 1) {
    const piece = document.createElement("span");
    piece.className = "confetti-piece";
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.background = colors[i % colors.length];
    piece.style.animationDelay = `${Math.random() * .35}s`;
    piece.style.transform = `rotate(${Math.random() * 180}deg)`;
    holder.appendChild(piece);
    setTimeout(() => piece.remove(), 1800);
  }
}

function wireEvents() {
  $("#backButton").addEventListener("click", () => showView("homeView"));
  $$("[data-nav]").forEach((button) => button.addEventListener("click", () => showView(button.dataset.nav)));
  $("#addMember").addEventListener("click", () => addMemberField());
  $("#saveTeam").addEventListener("click", saveTeam);
  $("#changeTeam").addEventListener("click", () => {
    state.currentTeamId = null;
    saveState();
    $("#teamName").value = "";
    $("#memberFields").innerHTML = "";
    addMemberField();
    render();
  });
  $("#adminLogin").addEventListener("click", () => {
    state.admin = true;
    state.adminPassword = $("#adminPassword").value;
    $("#adminPassword").value = "";
    saveState();
    refreshState();
  });
  $("#adminLogout").addEventListener("click", () => {
    state.admin = false;
    state.adminPassword = "";
    saveState();
    render();
  });
  $("#saveJuryWinner").addEventListener("click", async () => {
    const response = await fetch("/api/jury-winner", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ teamId: $("#juryWinner").value, password: state.adminPassword })
    });
    if (!response.ok) {
      alert("Juryprijs opslaan is niet gelukt.");
      return;
    }
    burstConfetti();
    await refreshState();
  });
  $("#exportData").addEventListener("click", exportData);
  $("#importData").addEventListener("change", importData);
  $("#downloadCertificateImage").addEventListener("click", () => downloadCertificate(false));
  $("#downloadCertificatePdf").addEventListener("click", () => downloadCertificate(true));
}

wireEvents();
addMemberField();
refreshState();
