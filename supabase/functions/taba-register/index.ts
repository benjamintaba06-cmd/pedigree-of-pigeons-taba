import { createClient } from "npm:@supabase/supabase-js@2";

const allowedOrigins = new Set([
  "https://pedigree-of-pigeons.com",
  "https://www.pedigree-of-pigeons.com",
  "https://pedigree-of-pigeons-taba.pages.dev",
]);

function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("Origin") ?? "";
  const headers: Record<string, string> = {
    "Vary": "Origin",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
  };
  if (allowedOrigins.has(origin)) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}

async function hashIdentifier(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest)).map(x => x.toString(16).padStart(2, "0")).join("");
}

function respond(req: Request, data: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders(req), "Content-Type": "application/json; charset=utf-8" },
  });
}

Deno.serve(async (req: Request) => {
  const cors = corsHeaders(req);

  if (req.method === "OPTIONS") {
    if (!cors["Access-Control-Allow-Origin"]) {
      return new Response("Origin nicht erlaubt.", { status: 403, headers: cors });
    }
    return new Response(null, { status: 204, headers: cors });
  }

  if (req.method !== "POST") {
    return respond(req, { error: "Methode nicht erlaubt." }, 405);
  }
  if (!cors["Access-Control-Allow-Origin"]) {
    return respond(req, { error: "Origin nicht erlaubt." }, 403);
  }

  if (Number(req.headers.get("content-length") || "0") > 16384) {
    return respond(req, { error: "Anfrage zu groß." }, 413);
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const secretKeys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
    const serviceKey = secretKeys.default ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const publishableKey =
      Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ??
      Deno.env.get("SUPABASE_ANON_KEY") ??
      "";

    if (!supabaseUrl || !serviceKey || !publishableKey) {
      console.error("Registration server configuration missing.");
      return respond(req, { error: "Der Registrierungsdienst ist momentan nicht verfügbar." }, 500);
    }

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const clientIp = req.headers.get("cf-connecting-ip")?.trim();
    if (!clientIp) {
      return respond(req, { error: "Sicherheitsprüfung momentan nicht verfügbar. Bitte später erneut versuchen." }, 503);
    }
    const ipHash = await hashIdentifier("taba-register-ip:" + clientIp);
    const { data: ipAllowed, error: ipLimitError } = await admin.rpc("consume_taba_registration_rate_limit", {
      p_identifier_hash: ipHash, p_limit: 10, p_window_seconds: 900,
    });
    if (ipLimitError) throw new Error("Registrierungsschutz konnte nicht geprüft werden.");
    if (ipAllowed !== true) return respond(req, { error: "Zu viele Registrierungsversuche. Bitte in 15 Minuten erneut versuchen." }, 429);

    const rawBody = await req.text();
    if (new TextEncoder().encode(rawBody).length > 16384) return respond(req, { error: "Anfrage zu groß." }, 413);
    const body = await Promise.resolve().then(() => JSON.parse(rawBody)).catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return respond(req, { error: "Ungültige Anfrage." }, 400);
    }

    const displayName = String(body.display_name ?? "").trim();
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const code = String(body.code ?? "").trim();

    if (!displayName || !email || !password || !code) {
      return respond(req, { error: "Bitte alle Felder ausfüllen." }, 400);
    }
    if (displayName.length > 100) {
      return respond(req, { error: "Der Name ist zu lang." }, 400);
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      return respond(req, { error: "Bitte eine gültige E-Mail-Adresse eingeben." }, 400);
    }
    if (password.length < 10 || password.length > 256) {
      return respond(req, { error: "Das Passwort muss mindestens 10 Zeichen haben." }, 400);
    }
    if (!/^\d{8}$/.test(code)) {
      return respond(req, { error: "Der Einladungscode muss aus 8 Ziffern bestehen." }, 400);
    }

    const emailHash = await hashIdentifier("taba-register-email:" + email);
    const { data: emailAllowed, error: emailLimitError } = await admin.rpc("consume_taba_registration_rate_limit", {
      p_identifier_hash: emailHash, p_limit: 3, p_window_seconds: 3600,
    });
    if (emailLimitError) throw new Error("Registrierungsschutz konnte nicht geprüft werden.");
    if (emailAllowed !== true) return respond(req, { error: "Zu viele Registrierungsversuche für diese E-Mail-Adresse. Bitte später erneut versuchen." }, 429);

    const codeHash = await hashIdentifier("taba-register-code:" + code);
    const { data: codeAllowed, error: codeLimitError } = await admin.rpc("consume_taba_registration_rate_limit", {
      p_identifier_hash: codeHash, p_limit: 5, p_window_seconds: 3600,
    });
    if (codeLimitError) throw new Error("Registrierungsschutz konnte nicht geprüft werden.");
    if (codeAllowed !== true) return respond(req, { error: "Zu viele Versuche mit diesem Einladungscode. Bitte fordere einen neuen Code an." }, 429);

    // Check the invitation before creating an Auth user. Redemption below is still
    // atomic, so simultaneous attempts cannot consume a single-use code twice.
    const { data: invitation, error: invitationError } = await admin
      .from("invitations")
      .select("email,max_uses,uses_count,expires_at,active")
      .eq("code", code)
      .maybeSingle();

    if (invitationError) {
      console.error("Invitation lookup failed:", invitationError.message);
      return respond(req, { error: "Der Einladungscode konnte gerade nicht geprüft werden. Bitte versuche es erneut." }, 500);
    }

    const invitationValid =
      !!invitation &&
      invitation.active === true &&
      Number(invitation.uses_count) < Number(invitation.max_uses) &&
      (!invitation.expires_at || new Date(invitation.expires_at).getTime() > Date.now()) &&
      (!invitation.email || String(invitation.email).trim().toLowerCase() === email);

    if (!invitationValid) {
      return respond(req, { error: "Einladungscode ungültig, abgelaufen oder bereits verwendet." }, 400);
    }

    // Use the normal Auth signup flow so Supabase sends its configured email
    // confirmation message when email confirmation is enabled for the project.
    const signup = createClient(supabaseUrl, publishableKey, {
      auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    });

    const { data: created, error: createError } = await signup.auth.signUp({
      email,
      password,
      options: { data: { display_name: displayName } },
    });

    if (createError || !created.user || (created.user.identities?.length === 0)) {
      console.error("Registration signUp failed:", createError?.message ?? "Existing account or no user returned");
      return respond(req, {
        error: "Registrierung nicht möglich. Prüfe die E-Mail-Adresse oder ob bereits ein Konto besteht.",
      }, 400);
    }

    const { data: accepted, error: inviteError } = await admin.rpc(
      "redeem_taba_invitation_for_user",
      { p_code: code, p_email: email, p_user_id: created.user.id },
    );

    if (inviteError || accepted !== true) {
      const { error: deleteError } = await admin.auth.admin.deleteUser(created.user.id);
      if (deleteError) console.error("Registration rollback failed:", deleteError.message);
      if (inviteError) console.error("Invitation redemption failed:", inviteError.message);
      return respond(req, {
        error: "Der Einladungscode wurde inzwischen verwendet oder ist nicht mehr gültig. Bitte fordere einen neuen Code an.",
      }, 400);
    }

    return respond(req, {
      success: true,
      email_confirmation_required: !created.session,
      message: !created.session
        ? "Registrierung beantragt. Bitte bestätige zuerst deine E-Mail-Adresse. Danach wird dein TABA-Zugang automatisch freigeschaltet."
        : "Registrierung erfolgreich beantragt. Dein TABA-Zugang wird automatisch freigeschaltet.",
    });
  } catch (error) {
    console.error("Registration endpoint failed:", error instanceof Error ? error.message : "Unknown error");
    return respond(req, { error: "Bei der Registrierung ist ein Fehler aufgetreten. Bitte versuche es erneut." }, 500);
  }
});