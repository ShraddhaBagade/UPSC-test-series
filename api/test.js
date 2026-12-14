import { sendJson } from "../serverless/examByteServer.js";
import {
  getActiveSection, getTest, listAttemptStatuses, listFreeTests, resumeTest,
  saveTestResponse, startTest, submitTest,
} from "../serverless/testHandlers.js";

// One Vercel Function for the test operations. Each operation keeps its
// existing authentication, access, timing, and method checks in its handler.
const actions = Object.freeze({
  "active-free-section": getActiveSection,
  "free-test": getTest,
  "free-tests": listFreeTests,
  "attempt-status": listAttemptStatuses,
  "resume-free-test": resumeTest,
  "save-free-response": saveTestResponse,
  "start-free-test": startTest,
  "submit-free-test": submitTest,
});

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  const action = req.query?.action;
  const selected = typeof action === "string" &&
    Object.hasOwn(actions, action) ? actions[action] : null;
  if (!selected) {
    return sendJson(res, 404, { error: "Test API route not found." });
  }
  return selected(req, res);
}
