import { serve } from "@hono/node-server";
import { Hono } from "hono";

// Phase 0 stub. Real routes land in Phase 4 (PRD §6.6).
// The /healthz endpoint exists from day one because the Dockerfile
// HEALTHCHECK and the README quickstart both rely on it.

const app = new Hono();

app.get("/", (c) => c.text("local-first-finance api"));

app.get("/healthz", (c) =>
  c.json({
    status: "ok",
    name: "@local-first-finance/api",
    version: "0.0.0",
    time: new Date().toISOString(),
  }),
);

const host = process.env["API_HOST"] ?? "127.0.0.1";
const port = Number(process.env["API_PORT"] ?? "4317");

// Security default (PRD §6.6 FR-6.5): non-loopback binds require an explicit bearer token.
if (host !== "127.0.0.1" && host !== "localhost" && host !== "::1") {
  if (!process.env["LOCAL_FIRST_FINANCE_BEARER_TOKEN"]) {
    console.error(
      `[api] refusing to bind to ${host} without LOCAL_FIRST_FINANCE_BEARER_TOKEN set; see PRD §6.6 FR-6.5`,
    );
    process.exit(1);
  }
}

serve({ fetch: app.fetch, hostname: host, port }, (info) => {
  console.log(`[api] listening on http://${host}:${info.port}`);
});
