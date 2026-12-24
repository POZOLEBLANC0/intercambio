// Estado de la aplicación
let participants = [];
let exclusions = []; // { from: "Ana", to: "Luis" }

// Elementos del DOM
const organizerView = document.getElementById("organizer-view");
const guestView = document.getElementById("guest-view");

const eventNameInput = document.getElementById("event-name");
const eventBudgetInput = document.getElementById("event-budget");
const eventDateInput = document.getElementById("event-date");
const participantInput = document.getElementById("participant-input");
const addParticipantBtn = document.getElementById("add-participant-btn");
const participantsList = document.getElementById("participants-list");

const exclusionsSection = document.getElementById("exclusions-section");
const excludeASelect = document.getElementById("exclude-a");
const excludeBSelect = document.getElementById("exclude-b");
const addExclusionBtn = document.getElementById("add-exclusion-btn");
const exclusionsList = document.getElementById("exclusions-list");

const errorMsg = document.getElementById("error-msg");
const drawBtn = document.getElementById("draw-btn");
const resultsSection = document.getElementById("results-section");
const linksList = document.getElementById("links-list");

// Elementos Modo Invitado
const guestEventTitle = document.getElementById("guest-event-title");
const guestNameEl = document.getElementById("guest-name");
const guestDetailsEl = document.getElementById("guest-details");
const giftBox = document.getElementById("gift-box");
const revealCard = document.getElementById("reveal-card");
const receiverNameEl = document.getElementById("receiver-name");
const createOwnBtn = document.getElementById("create-own-btn");

// --- Codificación / Decodificación segura para UTF-8 ---
function encodeData(obj) {
  const json = JSON.stringify(obj);
  const bytes = new TextEncoder().encode(json);
  let binary = "";
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function decodeData(str) {
  let base64 = str.replace(/-/g, "+").replace(/_/g, "/");
  while (base64.length % 4) base64 += "=";
  const binary = atob(base64);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}

// --- Inicialización: detectar si hay link secreto en la URL ---
function checkHash() {
  const hash = window.location.hash;
  if (hash.startsWith("#regalo=")) {
    try {
      const encoded = hash.replace("#regalo=", "");
      const data = decodeData(encoded);
      showGuestView(data);
      return;
    } catch (err) {
      alert("El enlace del intercambio no es válido o está incompleto.");
    }
  }
  organizerView.classList.remove("hidden");
  guestView.classList.add("hidden");
}

function showGuestView(data) {
  organizerView.classList.add("hidden");
  guestView.classList.remove("hidden");

  guestEventTitle.textContent = data.e || "Intercambio Navideño";
  guestNameEl.textContent = data.g;
  receiverNameEl.textContent = data.r;

  const details = [];
  if (data.b) details.push(`<div>💰 <strong>Presupuesto:</strong> ${escapeHtml(data.b)}</div>`);
  if (data.d) details.push(`<div>📅 <strong>Fecha y lugar:</strong> ${escapeHtml(data.d)}</div>`);

  if (details.length > 0) {
    guestDetailsEl.innerHTML = details.join("");
    guestDetailsEl.classList.remove("hidden");
  } else {
    guestDetailsEl.classList.add("hidden");
  }

  giftBox.classList.remove("hidden");
  revealCard.classList.add("hidden");
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

// --- Lógica del Organizador ---
function showError(msg) {
  errorMsg.textContent = msg;
  errorMsg.classList.remove("hidden");
}

function hideError() {
  errorMsg.classList.add("hidden");
}

function addParticipant() {
  const name = participantInput.value.trim();
  if (!name) return;

  if (participants.some((p) => p.toLowerCase() === name.toLowerCase())) {
    showError(`"${name}" ya está en la lista.`);
    return;
  }

  hideError();
  participants.push(name);
  participantInput.value = "";
  participantInput.focus();
  renderParticipants();
}

function removeParticipant(name) {
  participants = participants.filter((p) => p !== name);
  exclusions = exclusions.filter((ex) => ex.from !== name && ex.to !== name);
  resultsSection.classList.add("hidden");
  renderParticipants();
}

function renderParticipants() {
  participantsList.innerHTML = "";
  participants.forEach((name) => {
    const li = document.createElement("li");
    li.className = "chip";
    li.innerHTML = `<span>${escapeHtml(name)}</span>`;
    const btn = document.createElement("button");
    btn.textContent = "×";
    btn.title = "Eliminar";
    btn.onclick = () => removeParticipant(name);
    li.appendChild(btn);
    participantsList.appendChild(li);
  });

  if (participants.length >= 3) {
    exclusionsSection.classList.remove("hidden");
    updateExclusionSelects();
    renderExclusions();
  } else {
    exclusionsSection.classList.add("hidden");
  }
}

function updateExclusionSelects() {
  const options = participants
    .map((p) => `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`)
    .join("");
  excludeASelect.innerHTML = options;
  excludeBSelect.innerHTML = options;
  if (participants.length > 1) excludeBSelect.selectedIndex = 1;
}

function addExclusion() {
  const from = excludeASelect.value;
  const to = excludeBSelect.value;
  if (!from || !to || from === to) return;

  const exists = exclusions.some((ex) => ex.from === from && ex.to === to);
  if (!exists) {
    exclusions.push({ from, to });
    renderExclusions();
  }
}

function renderExclusions() {
  exclusionsList.innerHTML = "";
  exclusions.forEach((ex, idx) => {
    const li = document.createElement("li");
    li.className = "exclusion-item";
    li.innerHTML = `<span><strong>${escapeHtml(ex.from)}</strong> no saca a <strong>${escapeHtml(ex.to)}</strong></span>`;
    const btn = document.createElement("button");
    btn.textContent = "×";
    btn.onclick = () => {
      exclusions.splice(idx, 1);
      renderExclusions();
    };
    li.appendChild(btn);
    exclusionsList.appendChild(li);
  });
}

// --- Algoritmo de sorteo (garantiza que nadie se saque a sí mismo ni viole exclusiones) ---
function runDraw() {
  hideError();
  if (participants.length < 3) {
    showError("Agrega al menos 3 participantes para hacer el sorteo.");
    return;
  }

  const maxAttempts = 500;
  let receivers = null;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const shuffled = [...participants];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    const valid = participants.every((giver, i) => {
      const receiver = shuffled[i];
      if (giver === receiver) return false;
      return !exclusions.some((ex) => ex.from === giver && ex.to === receiver);
    });

    if (valid) {
      receivers = shuffled;
      break;
    }
  }

  if (!receivers) {
    showError("No se pudo hacer el sorteo con esas reglas de exclusión. Quita alguna e intenta de nuevo.");
    return;
  }

  renderLinks(receivers);
}

function renderLinks(receivers) {
  const eventName = eventNameInput.value.trim() || "Intercambio Navideño";
  const budget = eventBudgetInput.value.trim();
  const date = eventDateInput.value.trim();
  const baseUrl = window.location.href.split("#")[0];

  linksList.innerHTML = "";

  participants.forEach((giver, i) => {
    const payload = {
      e: eventName,
      b: budget,
      d: date,
      g: giver,
      r: receivers[i],
    };

    const secretUrl = `${baseUrl}#regalo=${encodeData(payload)}`;
    const waMessage = encodeURIComponent(
      `🎄 ¡Hola ${giver}! Aquí está tu link secreto para el ${eventName}. Ábrelo para ver a quién te tocó regalarle (no lo compartas con nadie): ${secretUrl}`
    );

    const li = document.createElement("li");
    li.className = "link-item";
    li.innerHTML = `<span class="link-name">${escapeHtml(giver)}</span>`;

    const actions = document.createElement("div");
    actions.className = "link-actions";

    const copyBtn = document.createElement("button");
    copyBtn.className = "btn btn-secondary";
    copyBtn.textContent = "Copiar link";
    copyBtn.onclick = () => {
      navigator.clipboard.writeText(secretUrl);
      copyBtn.textContent = "¡Copiado! ✓";
      setTimeout(() => (copyBtn.textContent = "Copiar link"), 2000);
    };

    const waBtn = document.createElement("a");
    waBtn.className = "btn btn-whatsapp";
    waBtn.textContent = "WhatsApp";
    waBtn.href = `https://wa.me/?text=${waMessage}`;
    waBtn.target = "_blank";
    waBtn.rel = "noopener noreferrer";
    waBtn.style.textDecoration = "none";

    actions.appendChild(copyBtn);
    actions.appendChild(waBtn);
    li.appendChild(actions);
    linksList.appendChild(li);
  });

  resultsSection.classList.remove("hidden");
  resultsSection.scrollIntoView({ behavior: "smooth" });
}

// --- Confeti al abrir el regalo ---
function launchConfetti() {
  const canvas = document.getElementById("confetti-canvas");
  const ctx = canvas.getContext("2d");
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;

  const colors = ["#e11d48", "#10b981", "#fbbf24", "#38bdf8", "#f472b6"];
  const pieces = Array.from({ length: 120 }, () => ({
    x: Math.random() * canvas.width,
    y: Math.random() * -canvas.height,
    size: Math.random() * 8 + 4,
    color: colors[Math.floor(Math.random() * colors.length)],
    speedY: Math.random() * 4 + 2,
    speedX: Math.random() * 2 - 1,
    rot: Math.random() * 360,
  }));

  let frames = 0;
  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    pieces.forEach((p) => {
      p.y += p.speedY;
      p.x += p.speedX;
      p.rot += 4;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate((p.rot * Math.PI) / 180);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
      ctx.restore();
    });
    frames++;
    if (frames < 160) requestAnimationFrame(draw);
    else ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
  draw();
}

// --- Eventos ---
addParticipantBtn.addEventListener("click", addParticipant);
participantInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") addParticipant();
});
addExclusionBtn.addEventListener("click", addExclusion);
drawBtn.addEventListener("click", runDraw);

giftBox.addEventListener("click", () => {
  giftBox.classList.add("hidden");
  revealCard.classList.remove("hidden");
  launchConfetti();
});

createOwnBtn.addEventListener("click", () => {
  window.location.hash = "";
  checkHash();
});

window.addEventListener("hashchange", checkHash);
checkHash();