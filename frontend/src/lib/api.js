import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

const client = axios.create({
  baseURL: API,
  withCredentials: true,
});

export const api = {
  // Auth
  register: (email, password, name) =>
    client.post("/auth/register", { email, password, name }).then(r => r.data),
  login: (email, password) =>
    client.post("/auth/login", { email, password }).then(r => r.data),
  logout: () => client.post("/auth/logout").then(r => r.data),
  me: () => client.get("/auth/me").then(r => r.data),

  // User
  updateMe: (payload) => client.patch("/users/me", payload).then(r => r.data),

  // Calibration
  nextQuestion: () => client.get("/calibration/next-question").then(r => r.data),
  submitAnswer: (question_id, question, answer) =>
    client.post("/calibration/answer", { question_id, question, answer }).then(r => r.data),
  getAnswers: () => client.get("/calibration/answers").then(r => r.data),
  deleteAnswer: (qid) => client.delete(`/calibration/answers/${qid}`).then(r => r.data),

  // Match
  assignMatch: () => client.post("/match/assign").then(r => r.data),
  currentMatch: () => client.get("/match/current").then(r => r.data),

  // Freedom of Choice
  freedom: () => client.get("/freedom/candidates").then(r => r.data),
  upgradeApex: () => client.post("/billing/upgrade-apex").then(r => r.data),

  // Chat
  chatSend: (content) => client.post("/chat/send", { content }).then(r => r.data),
  chatHistory: () => client.get("/chat/history").then(r => r.data),
  chatClear: () => client.delete("/chat/history").then(r => r.data),

  // Photos
  uploadPhoto: (file) => {
    const fd = new FormData();
    fd.append("file", file);
    return client.post("/photos/upload", fd, {
      headers: { "Content-Type": "multipart/form-data" },
    }).then(r => r.data);
  },
  deletePhoto: (id) => client.delete(`/photos/${id}`).then(r => r.data),

  // Onboarding
  faceVerify: () => client.post("/onboarding/face-verify").then(r => r.data),
  gameScore: (game, score) => client.post("/onboarding/game-score", { game, score }).then(r => r.data),
  proactive: () => client.post("/system/proactive").then(r => r.data),

  // Date scheduling + GPS + evaluation
  proposeDate: (slots) => client.post("/date/propose", { slots }).then(r => r.data),
  currentDate: () => client.get("/date/current").then(r => r.data),
  checkinDate: () => client.post("/date/checkin").then(r => r.data),
  endDate: () => client.post("/date/end").then(r => r.data),
  evaluateDate: (payload) => client.post("/date/evaluate", payload).then(r => r.data),
  dateGuidance: () => client.get("/date/guidance").then(r => r.data),

  // Social
  socialConnect: (platform) =>
    client.post("/social/connect", { platform }).then(r => r.data),
  socialDisconnect: (platform) =>
    client.delete(`/social/${platform}`).then(r => r.data),
};

export const photoUrl = (photoId) =>
  `${API}/photos/${photoId}/raw`;
