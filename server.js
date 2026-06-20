import express from "express";
import multer from "multer";
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 12 * 1024 * 1024 } });

const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "amade001";
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, "data");
const UPLOAD_DIR = path.join(DATA_DIR, "uploads");
const DB_FILE = path.join(DATA_DIR, "state.json");

const blankState = { teams: [], submissions: [], juryWinnerId: "" };

app.use(express.json({ limit: "2mb" }));
app.use(express.static(__dirname));
app.use("/uploads", express.static(UPLOAD_DIR));

await fs.mkdir(UPLOAD_DIR, { recursive: true });

app.get("/api/state", async (req, res) => {
  const state = await readState();
  if (req.query.admin === "1" && req.query.password !== ADMIN_PASSWORD) {
    res.status(401).json({ error: "Wachtwoord klopt niet." });
    return;
  }
  const isAdmin = req.query.admin === "1";
  if (isAdmin) {
    res.json({ ...state, admin: true });
    return;
  }

  const teamId = String(req.query.teamId || "");
  res.json({
    teams: state.teams,
    juryWinnerId: state.juryWinnerId,
    submissions: state.submissions
      .map((submission) => submission.status === "pending" ? withoutPhoto(submission) : submission)
  });
});

app.post("/api/teams", async (req, res) => {
  const name = cleanText(req.body.name);
  const members = Array.isArray(req.body.members) ? req.body.members.map(cleanText).filter(Boolean) : [];
  if (!name || !members.length) {
    res.status(400).json({ error: "Vul een teamnaam en minstens één teamlid in." });
    return;
  }

  const state = await readState();
  let team = state.teams.find((item) => item.name.toLowerCase() === name.toLowerCase());
  if (team) {
    team.members = members;
  } else {
    team = { id: uid("team"), name, members, createdAt: new Date().toISOString() };
    state.teams.push(team);
  }
  await writeState(state);
  res.json({ team, state });
});

app.delete("/api/teams/:id", async (req, res) => {
  if (req.body.password !== ADMIN_PASSWORD) {
    res.status(401).json({ error: "Wachtwoord klopt niet." });
    return;
  }
  const state = await readState();
  const teamExists = state.teams.some((team) => team.id === req.params.id);
  if (!teamExists) {
    res.status(404).json({ error: "Team niet gevonden." });
    return;
  }
  state.teams = state.teams.filter((team) => team.id !== req.params.id);
  state.submissions = state.submissions.filter((submission) => submission.teamId !== req.params.id);
  if (state.juryWinnerId === req.params.id) state.juryWinnerId = "";
  await writeState(state);
  res.json({ ok: true });
});

app.post("/api/submissions", upload.single("photo"), async (req, res) => {
  const { teamId, taskId, taskTitle, points } = req.body;
  if (!teamId || !taskId || !taskTitle || !req.file) {
    res.status(400).json({ error: "Upload is niet compleet." });
    return;
  }

  const photo = await savePhoto(req.file);
  const state = await readState();
  const submission = {
    id: uid("photo"),
    teamId,
    taskId,
    taskTitle: cleanText(taskTitle),
    points: Number(points) || 0,
    fileName: req.file.originalname || "foto.jpg",
    imageUrl: photo.url,
    externalId: photo.externalId || "",
    status: "pending",
    createdAt: new Date().toISOString()
  };
  state.submissions.push(submission);
  await writeState(state);
  res.json({ submission: withoutPhoto(submission) });
});

app.patch("/api/submissions/:id", async (req, res) => {
  if (req.body.password !== ADMIN_PASSWORD) {
    res.status(401).json({ error: "Wachtwoord klopt niet." });
    return;
  }
  if (!["approved", "rejected", "visible"].includes(req.body.status)) {
    res.status(400).json({ error: "Onbekende status." });
    return;
  }

  const state = await readState();
  const submission = state.submissions.find((item) => item.id === req.params.id);
  if (!submission) {
    res.status(404).json({ error: "Inzending niet gevonden." });
    return;
  }
  submission.status = req.body.status;
  submission.reviewedAt = new Date().toISOString();
  await writeState(state);
  res.json({ submission });
});

app.post("/api/jury-winner", async (req, res) => {
  if (req.body.password !== ADMIN_PASSWORD) {
    res.status(401).json({ error: "Wachtwoord klopt niet." });
    return;
  }
  const state = await readState();
  state.juryWinnerId = String(req.body.teamId || "");
  await writeState(state);
  res.json({ juryWinnerId: state.juryWinnerId });
});

app.get("/api/export", async (req, res) => {
  if (req.query.password !== ADMIN_PASSWORD) {
    res.status(401).json({ error: "Wachtwoord klopt niet." });
    return;
  }
  res.download(DB_FILE, "lelieveld-challenge-gegevens.json");
});

app.post("/api/import", upload.single("data"), async (req, res) => {
  if (req.body.password !== ADMIN_PASSWORD) {
    res.status(401).json({ error: "Wachtwoord klopt niet." });
    return;
  }
  if (!req.file) {
    res.status(400).json({ error: "Geen bestand ontvangen." });
    return;
  }
  const imported = JSON.parse(req.file.buffer.toString("utf8"));
  await writeState({ ...blankState, ...imported, admin: undefined, currentTeamId: undefined });
  res.json({ ok: true });
});

app.listen(PORT, () => {
  console.log(`Lelieveld Challenge draait op poort ${PORT}`);
});

async function readState() {
  try {
    return { ...blankState, ...JSON.parse(await fs.readFile(DB_FILE, "utf8")) };
  } catch {
    return { ...blankState };
  }
}

async function writeState(state) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(DB_FILE, JSON.stringify({
    teams: state.teams || [],
    submissions: state.submissions || [],
    juryWinnerId: state.juryWinnerId || ""
  }, null, 2));
}

async function savePhoto(file) {
  if (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_UPLOAD_PRESET) {
    const form = new FormData();
    form.append("file", new Blob([file.buffer], { type: file.mimetype }), file.originalname || "foto.jpg");
    form.append("upload_preset", process.env.CLOUDINARY_UPLOAD_PRESET);
    const response = await fetch(`https://api.cloudinary.com/v1_1/${process.env.CLOUDINARY_CLOUD_NAME}/image/upload`, {
      method: "POST",
      body: form
    });
    if (!response.ok) {
      throw new Error(`Cloudinary upload mislukt: ${response.status}`);
    }
    const result = await response.json();
    return { url: result.secure_url, externalId: result.public_id };
  }

  if (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET) {
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = crypto
      .createHash("sha1")
      .update(`timestamp=${timestamp}${process.env.CLOUDINARY_API_SECRET}`)
      .digest("hex");
    const form = new FormData();
    form.append("file", new Blob([file.buffer], { type: file.mimetype }), file.originalname || "foto.jpg");
    form.append("api_key", process.env.CLOUDINARY_API_KEY);
    form.append("timestamp", String(timestamp));
    form.append("signature", signature);
    const response = await fetch(`https://api.cloudinary.com/v1_1/${process.env.CLOUDINARY_CLOUD_NAME}/image/upload`, {
      method: "POST",
      body: form
    });
    if (!response.ok) {
      throw new Error(`Cloudinary upload mislukt: ${response.status}`);
    }
    const result = await response.json();
    return { url: result.secure_url, externalId: result.public_id };
  }

  const ext = path.extname(file.originalname || "").toLowerCase() || ".jpg";
  const fileName = `${uid("foto")}${ext}`;
  await fs.writeFile(path.join(UPLOAD_DIR, fileName), file.buffer);
  return { url: `/uploads/${fileName}` };
}

function withoutPhoto(submission) {
  const { imageUrl, dataUrl, ...rest } = submission;
  return rest;
}

function uid(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function cleanText(value) {
  return String(value || "").trim().slice(0, 200);
}
