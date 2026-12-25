// Estado de la aplicación
let participants = [];

// Elementos del DOM
const organizerView = document.getElementById("organizer-view");
const guestView = document.getElementById("guest-view");

const participantInput = document.getElementById("participant-input");
const addParticipantBtn = document.getElementById("add-participant-btn");
const participantsList = document.getElementById("participants-list");

const errorMsg = document.getElementById("error-msg");
const drawBtn = document.getElementById("draw-btn");
const resultsSection = document.getElementById("results-section");
const linksList = document.getElementById("links-list");

// Elementos Modo Invitado
const guestNameEl = document.getElementById("guest-name");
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

// --- Detectar si hay link secreto (?regalo=... o #regalo=...) ---
function checkSecretLink() {
  const params = new URLSearchParams(window.location.search);
  let encoded = params.get("regalo");

  if (!encoded && window.location.hash.startsWith("#regalo=")) {
    encoded = window.location.hash.replace("#regalo=", "");
  }

  if (encoded) {
    try {
      const data = decodeData(encoded);
      if (data && data.g && data.r) {
        showGuestView(data);
        return;
      }
    } catch (err) {
      alert("El enlace del intercambio no es válido o está incompleto.");
    }
  }

  if (organizerView) {
    organizerView.classList.remove("hidden");
    organizerView.style.display = "block";
  }
  if (guestView) {
    guestView.classList.add("hidden");
    guestView.style.display = "none";
  }
}

function showGuestView(data) {
  if (!guestView) {
    alert("Falta la sección 'guest-view' en tu archivo index.html.");
    return;
  }

  if (organizerView) {
    organizerView.classList.add("hidden");
    organizerView.style.display = "none";
  }
  guestView.classList.remove("hidden");
  guestView.style.display = "block";

  if (guestNameEl) guestNameEl.textContent = data.g;
  if (receiverNameEl) receiverNameEl.textContent = data.r;

  if (giftBox) {
    giftBox.classList.remove("hidden");
    giftBox.style.display = "flex";
  }
  if (revealCard) {
    revealCard.classList.add("hidden");
    revealCard.style.display = "none";
  }
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

// --- Lógica del Organizador ---
function showError(msg) {
  if (!errorMsg) return;
  errorMsg.textContent = msg;
  errorMsg.classList.remove("hidden");
}

function hideError() {
  if (errorMsg) errorMsg.classList.add("hidden");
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
  if (resultsSection) resultsSection.classList.add("hidden");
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
}

// --- Algoritmo de sorteo ---
function runDraw() {
  hideError();
  if (participants.length < 3) {
    showError("Agrega al menos 3 participantes para hacer el sorteo.");
    return;
  }

  let receivers = null;

  while (!receivers) {
    const shuffled = [...participants];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    const valid = participants.every((giver, i) => giver !== shuffled[i]);
    if (valid) receivers = shuffled;
  }

  renderLinks(receivers);
}

function renderLinks(receivers) {
  const baseUrl = window.location.origin + window.location.pathname;
  linksList.innerHTML = "";

  participants.forEach((giver, i) => {
    const payload = {
      g: giver,
      r: receivers[i],
    };

    const secretUrl = `${baseUrl}?regalo=${encodeData(payload)}`;
    const waMessage = encodeURIComponent(
      `🎄 ¡Hola ${giver}! Aquí está tu link secreto para el intercambio. Ábrelo para ver a quién te tocó regalarle (no lo compartas con nadie): ${secretUrl}`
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
  if (!canvas) return;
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

// --- Eventos protegidos ---
if (addParticipantBtn) addParticipantBtn.addEventListener("click", addParticipant);
if (participantInput) {
  participantInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") addParticipant();
  });
}
if (drawBtn) drawBtn.addEventListener("click", runDraw);

if (giftBox) {
  giftBox.addEventListener("click", () => {
    giftBox.classList.add("hidden");
    giftBox.style.display = "none";
    if (revealCard) {
      revealCard.classList.remove("hidden");
      revealCard.style.display = "block";
    }
    launchConfetti();
  });
}

if (createOwnBtn) {
  createOwnBtn.addEventListener("click", () => {
    window.location.href = window.location.origin + window.location.pathname;
  });
}

window.addEventListener("hashchange", checkSecretLink);
checkSecretLink();
