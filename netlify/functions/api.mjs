import { invokeVercelHandler } from "../../serverless/netlifyAdapter.js";

// Existing Vercel API files stay in place. Only requests to /api/* are
// dispatched here when this project is deployed on Netlify.
const routes = Object.freeze({
  "/api/active-free-section": () => import("../../api/active-free-section.js"),
  "/api/cashfree-webhook": () => import("../../api/cashfree-webhook.js"),
  "/api/claim-purchases": () => import("../../api/claim-purchases.js"),
  "/api/create-order": () => import("../../api/create-order.js"),
  "/api/download": () => import("../../api/download.js"),
  "/api/exam-catalog": () => import("../../api/exam-catalog.js"),
  "/api/free-test": () => import("../../api/free-test.js"),
  "/api/free-tests": () => import("../../api/free-tests.js"),
  "/api/my-profile": () => import("../../api/my-profile.js"),
  "/api/my-purchases": () => import("../../api/my-purchases.js"),
  "/api/payment-status": () => import("../../api/payment-status.js"),
  "/api/resend-receipt": () => import("../../api/resend-receipt.js"),
  "/api/resume-free-test": () => import("../../api/resume-free-test.js"),
  "/api/save-free-response": () => import("../../api/save-free-response.js"),
  "/api/start-free-test": () => import("../../api/start-free-test.js"),
  "/api/submit-free-test": () => import("../../api/submit-free-test.js"),
  "/api/tier-access": () => import("../../api/tier-access.js"),
  "/api/tier-tests": () => import("../../api/tier-tests.js"),
});

export const config = { path: "/api/*" };

export default async function handler(request) {
  const path = new URL(request.url).pathname;
  const load = routes[path];
  if (!load) {
    return Response.json({ error: "API route not found." }, {
      status: 404,
      headers: { "Cache-Control": "private, no-store" },
    });
  }

  try {
    const { default: routeHandler } = await load();
    return await invokeVercelHandler(routeHandler, request, {
      webhook: path === "/api/cashfree-webhook",
    });
  } catch (error) {
    console.error("Netlify API request failed:", error);
    return Response.json({ error: "Could not process the request." }, {
      status: 500,
      headers: { "Cache-Control": "private, no-store" },
    });
  }
}
