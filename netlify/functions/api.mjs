import { invokeVercelHandler } from "../../serverless/netlifyAdapter.js";

// Only requests to /api/* are dispatched here when deployed on Netlify.
const routes = Object.freeze({
  "/api/cashfree-webhook": () => import("../../api/cashfree-webhook.js"),
  "/api/claim-purchases": () => import("../../api/claim-purchases.js"),
  "/api/create-order": () => import("../../api/create-order.js"),
  "/api/download": () => import("../../api/download.js"),
  "/api/exam-catalog": () => import("../../api/exam-catalog.js"),
  "/api/my-profile": () => import("../../api/my-profile.js"),
  "/api/my-purchases": () => import("../../api/my-purchases.js"),
  "/api/payment-status": () => import("../../api/payment-status.js"),
  "/api/resend-receipt": () => import("../../api/resend-receipt.js"),
  "/api/test": () => import("../../api/test.js"),
  "/api/tier-access": () => import("../../api/tier-access.js"),
  "/api/tier-tests": () => import("../../api/tier-tests.js"),
});

// Preserve earlier test URLs if the optional Netlify adapter is ever used.
const legacyTestActions = Object.freeze({
  "/api/active-free-section": "active-free-section",
  "/api/free-test": "free-test",
  "/api/free-tests": "free-tests",
  "/api/resume-free-test": "resume-free-test",
  "/api/save-free-response": "save-free-response",
  "/api/start-free-test": "start-free-test",
  "/api/submit-free-test": "submit-free-test",
});

export const config = { path: "/api/*" };

export default async function handler(request, context) {
  const path = new URL(request.url).pathname;
  const action = Object.hasOwn(legacyTestActions, path) ? legacyTestActions[path] : null;
  const load = routes[path] ?? (action ? routes["/api/test"] : null);
  if (!load) {
    return Response.json({ error: "API route not found." }, {
      status: 404,
      headers: { "Cache-Control": "private, no-store" },
    });
  }

  try {
    const { default: routeHandler } = await load();
    const selectedHandler = action
      ? (req, res) => {
          req.query.action = action;
          return routeHandler(req, res);
        }
      : routeHandler;
    return await invokeVercelHandler(selectedHandler, request, {
      webhook: path === "/api/cashfree-webhook",
      deployment: context?.deploy ?? {},
    });
  } catch (error) {
    console.error("Netlify API request failed:", error);
    return Response.json({ error: "Could not process the request." }, {
      status: 500,
      headers: { "Cache-Control": "private, no-store" },
    });
  }
}
