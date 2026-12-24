import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

async function proxy(
  request: Request,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path } = await context.params;
  const baseUrl = process.env.RUNNER_INTERNAL_URL ?? "http://127.0.0.1:8787";
  const target = new URL(`/api/${path.join("/")}`, baseUrl);
  target.search = new URL(request.url).search;
  const method = request.method;
  const body =
    method === "GET" || method === "HEAD" ? undefined : await request.text();
  const token = process.env.RUNNER_API_TOKEN;
  const response = await fetch(target, {
    method,
    ...(body !== undefined ? { body } : {}),
    headers: {
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    cache: "no-store",
  });
  const headers = new Headers();
  const contentType = response.headers.get("content-type");
  const cacheControl = response.headers.get("cache-control");
  const csp = response.headers.get("content-security-policy");
  if (contentType) headers.set("Content-Type", contentType);
  if (cacheControl) headers.set("Cache-Control", cacheControl);
  if (csp) headers.set("Content-Security-Policy", csp);
  return new NextResponse(response.body, { status: response.status, headers });
}

export { proxy as GET, proxy as POST, proxy as DELETE };
