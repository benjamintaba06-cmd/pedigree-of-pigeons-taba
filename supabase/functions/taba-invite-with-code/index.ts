import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const allowedOrigins = new Set([
  "https://pedigree-of-pigeons.com",
  "https://www.pedigree-of-pigeons.com",
  "https://pedigree-of-pigeons-taba.pages.dev",
]);

Deno.serve((req: Request) => {
  const origin = req.headers.get("Origin") ?? "";
  const headers: Record<string, string> = {
    "Vary": "Origin",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
    "Content-Type": "application/json; charset=utf-8",
  };
  if (allowedOrigins.has(origin)) headers["Access-Control-Allow-Origin"] = origin;
  if (req.method === "OPTIONS") {
    return new Response(null, { status: allowedOrigins.has(origin) ? 204 : 403, headers });
  }
  return new Response(JSON.stringify({
    error: "endpoint_retired",
    message: "Dieser alte Einladungsendpunkt ist deaktiviert. Bitte nutze die aktuelle TABA-Registrierung."
  }), { status: 410, headers });
});
