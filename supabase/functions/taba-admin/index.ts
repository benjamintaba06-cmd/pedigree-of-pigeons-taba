import { createClient } from "npm:@supabase/supabase-js@2";

const allowedOrigins = new Set([
  "https://pedigree-of-pigeons.com",
  "https://www.pedigree-of-pigeons.com",
  "https://pedigree-of-pigeons-taba.pages.dev",
]);
const cors = (req: Request): Record<string, string> => {
  const origin = req.headers.get("Origin") ?? "";
  const headers: Record<string, string> = {
    "Vary": "Origin",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
    "Access-Control-Max-Age": "86400",
  };
  if (allowedOrigins.has(origin)) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
};
const reply = (req: Request, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(req), "Content-Type": "application/json" } });
const safeText = (v: unknown, max = 500) => typeof v === "string" ? v.trim().slice(0, max) : "";

Deno.serve(async (req: Request) => {
  const corsHeaders = cors(req);
  const origin = req.headers.get("Origin") ?? "";
  if (req.method === "OPTIONS") {
    if (origin && !allowedOrigins.has(origin)) {
      return new Response("Origin nicht erlaubt.", { status: 403, headers: corsHeaders });
    }
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (origin && !allowedOrigins.has(origin)) {
    return new Response(JSON.stringify({ error: "Origin nicht erlaubt." }), {
      status: 403,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.replace(/^Bearer\s+/i, "").trim();
    if (!token) return reply(req, { error: "Anmeldung erforderlich." }, 401);

    const url = Deno.env.get("SUPABASE_URL") ?? "";
    const publishable = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const secrets = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? secrets.default ?? "";
    if (!url || !serviceKey || !publishable) return reply(req, { error: "Serverkonfiguration unvollständig." }, 500);

    const auth = createClient(url, publishable, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: { user }, error: authError } = await auth.auth.getUser(token);
    if (authError || !user || user.app_metadata?.role !== "admin") return reply(req, { error: "Keine Administratorberechtigung." }, 403);

    const db = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const method = req.method;
    const body = method === "GET" ? {} : await req.json().catch(() => ({}));
    const action = new URL(req.url).searchParams.get("action") ?? body.action ?? "";

    const audit = async (name: string, type?: string, id?: string, details: Record<string, unknown> = {}) => {
      const { error } = await db.from("admin_activity_log").insert({
        admin_id: user.id, action: name, target_type: type ?? null, target_id: id ?? null, details,
      });
      if (error) console.error("admin audit log failed", error.message);
    };
    const fail = (error: { message?: string }) => { throw new Error(error.message || "Datenbankfehler"); };

    if (action === "overview" && method === "GET") {
      const count = async (table: string, filters?: (q: any) => any) => {
        let q = db.from(table).select("*", { count: "exact", head: true });
        if (filters) q = filters(q);
        const { count, error } = await q;
        if (error) fail(error);
        return count ?? 0;
      };
      const [members, pending, pigeons, listings, posts, contacts, sales, invites] = await Promise.all([
        count("breeders"), count("breeders", q => q.eq("status", "pending")),
        count("pigeons"), count("sales_listings", q => q.eq("status", "active")),
        count("breeder_posts"), count("contact_requests", q => q.eq("status", "open")),
        count("sales"), count("invitations", q => q.eq("active", true)),
      ]);
      return reply(req, { stats: { members, pending, pigeons, listings, posts, contacts, sales, invites } });
    }

    if (action === "members" && method === "GET") {
      const { data: profiles, error } = await db.from("breeders")
        .select("id,display_name,loft_name,country,status,created_at").order("created_at", { ascending: false });
      if (error) fail(error);
      const { data: authData, error: authErr } = await db.auth.admin.listUsers({ page: 1, perPage: 1000 });
      if (authErr) fail(authErr);
      const users = authData.users ?? [];
      const byId = new Map(users.map(u => [u.id, u]));
      return reply(req, { members: (profiles ?? []).map(p => {
        const u = byId.get(p.id);
        return { ...p, email: u?.email ?? "", role: u?.app_metadata?.role === "admin" ? "admin" : "member",
          is_banned: !!u?.banned_until && new Date(u.banned_until) > new Date(), last_sign_in_at: u?.last_sign_in_at ?? null };
      }) });
    }

    if (action === "member_notice" && method === "POST") {
      const id = safeText(body.user_id, 80);
      if (!id || id === user.id) return reply(req, { error: "Ungültiges Mitglied." }, 400);
      const { data: target, error: targetError } = await db.from("breeders").select("id").eq("id", id).maybeSingle();
      if (targetError) fail(targetError);
      if (!target) return reply(req, { error: "Mitglied nicht gefunden." }, 404);
      const title = "Hinweis zu den Nutzungsregeln";
      const message = "Wir möchten dich freundlich daran erinnern, die Nutzungsregeln von Pedigree of Pigeons einzuhalten. Dazu gehören insbesondere ein respektvoller Umgang miteinander sowie der Verzicht auf Beleidigungen, Belästigungen, Betrug und Missbrauch der Plattform. Bitte achte künftig auf einen fairen und respektvollen Umgang. Bei weiteren oder schwerwiegenden Verstößen kann dein Konto gesperrt oder endgültig entfernt werden.";
      const { error } = await db.from("notifications").insert({ recipient_id: id, actor_id: user.id, related_user_id: id, type: "admin_policy_reminder", title, message });
      if (error) fail(error);
      await audit("member_policy_notice_sent", "member", id, { title });
      return reply(req, { success: true, message: "Hinweis zu den Nutzungsregeln wurde zugestellt." });
    }

    if (action === "member_status" && method === "PATCH") {
      const id = safeText(body.user_id, 80), status = safeText(body.status, 30);
      if (!id || !["approved", "pending", "suspended"].includes(status)) return reply(req, { error: "Ungültige Angaben." }, 400);
      if (id === user.id && status !== "approved") return reply(req, { error: "Das eigene Administratorkonto kann hier nicht gesperrt werden." }, 400);
      const { error } = await db.from("breeders").update({ status }).eq("id", id);
      if (error) fail(error);
      await audit("member_status", "member", id, { status });
      return reply(req, { success: true });
    }

    if (action === "member_ban" && method === "POST") {
      const id = safeText(body.user_id, 80), ban = body.ban === true;
      if (!id || id === user.id) return reply(req, { error: "Das eigene Administratorkonto kann nicht gesperrt werden." }, 400);
      const { error } = await db.auth.admin.updateUserById(id, { ban_duration: ban ? "876000h" : "none" });
      if (error) fail(error);
      const { error: profileError } = await db.from("breeders").update({ status: ban ? "suspended" : "pending" }).eq("id", id);
      if (profileError) fail(profileError);
      await audit(ban ? "member_banned" : "member_unbanned", "member", id);
      return reply(req, { success: true });
    }

    if (action === "member_role" && method === "PATCH") {
      const id = safeText(body.user_id, 80), role = safeText(body.role, 20);
      if (!id || !["admin", "member"].includes(role) || id === user.id) return reply(req, { error: "Ungültige Rollenänderung. Die eigene Rolle kann hier nicht geändert werden." }, 400);
      const { data: target, error: getErr } = await db.auth.admin.getUserById(id);
      if (getErr || !target.user) return reply(req, { error: "Mitglied nicht gefunden." }, 404);
      const app_metadata = { ...(target.user.app_metadata ?? {}) };
      if (role === "admin") app_metadata.role = "admin"; else delete app_metadata.role;
      const { error } = await db.auth.admin.updateUserById(id, { app_metadata });
      if (error) fail(error);
      await audit("member_role", "member", id, { role });
      return reply(req, { success: true, note: "Die neue Rolle wird mit dem nächsten erneuerten Login-Token wirksam." });
    }

    if (action === "delete_member" && method === "DELETE") {
      const id = safeText(body.user_id, 80);
      if (!id || id === user.id) return reply(req, { error: "Das eigene Administratorkonto kann nicht gelöscht werden." }, 400);
      const { data: targetResult, error: targetError } = await db.auth.admin.getUserById(id);
      if (targetError || !targetResult.user) return reply(req, { error: "Mitglied nicht gefunden." }, 404);
      const target = targetResult.user;
      if (target.app_metadata?.role === "admin") {
        return reply(req, { error: "Administratorkonten können nicht gelöscht werden." }, 403);
      }

      // Keep invitation codes and their usage counters, but remove the deleted account as creator.
      const { error: inviteError } = await db.from("invitations").update({ created_by: null }).eq("created_by", id);
      if (inviteError) fail(inviteError);
      const { error: codeError } = await db.from("taba_invitation_codes").update({ created_by: user.id }).eq("created_by", id);
      if (codeError) fail(codeError);

      // Preserve other breeders' pedigrees by clearing references to pigeons owned by this member.
      const { data: ownedPigeons, error: ownedError } = await db.from("pigeons").select("id").eq("owner_id", id);
      if (ownedError) fail(ownedError);
      const pigeonIds = (ownedPigeons ?? []).map(p => p.id);
      if (pigeonIds.length) {
        const { error: parentError } = await db.from("pigeons").update({ father_id: null }).in("father_id", pigeonIds);
        if (parentError) fail(parentError);
        const { error: motherError } = await db.from("pigeons").update({ mother_id: null }).in("mother_id", pigeonIds);
        if (motherError) fail(motherError);
      }

      // Sales reference both parties with restrictive foreign keys; remove those transactions first.
      const { error: salesError } = await db.from("sales").delete().or(`seller_id.eq.${id},buyer_id.eq.${id}`);
      if (salesError) fail(salesError);

      await audit("member_deleted", "member", id, {
        email: target.email ?? null,
        display_name: safeText(body.display_name, 120),
        policy: "hard_delete_account_and_owned_data_keep_invitation_codes",
      });

      const { error: deleteError } = await db.auth.admin.deleteUser(id, false);
      if (deleteError) fail(deleteError);
      return reply(req, { success: true, message: "Mitglied und zugehörige Kontodaten wurden endgültig gelöscht. Einladungscodes bleiben erhalten; für eine erneute Registrierung wird ein neuer Code benötigt." });
    }

    if (action === "pigeons" && method === "GET") {
      const { data, error } = await db.from("pigeons").select("id,owner_id,ring_number,name,sex,breed,color,hatch_date,pigeon_status,created_at").order("created_at", { ascending: false }).limit(250);
      if (error) fail(error);
      return reply(req, { pigeons: data ?? [] });
    }

    if (action === "listings" && method === "GET") {
      const { data, error } = await db.from("sales_listings")
        .select("id,owner_id,pigeon_id,price_type,price,pedigree_public,status,created_at,pigeons(ring_number,name)")
        .order("created_at", { ascending: false }).limit(250);
      if (error) fail(error);
      return reply(req, { listings: data ?? [] });
    }
    if (action === "listing_status" && method === "PATCH") {
      const id = safeText(body.id, 80), status = safeText(body.status, 30);
      if (!id || !["active", "sold", "withdrawn"].includes(status)) return reply(req, { error: "Ungültiger Anzeigenstatus." }, 400);
      const { error } = await db.from("sales_listings").update({ status, updated_at: new Date().toISOString() }).eq("id", id);
      if (error) fail(error);
      await audit("listing_status", "listing", id, { status });
      return reply(req, { success: true });
    }

    if (action === "posts" && method === "GET") {
      const { data, error } = await db.from("breeder_posts")
        .select("id,author_id,body,image_path,created_at")
        .order("created_at", { ascending: false }).limit(250);
      if (error) fail(error);
      return reply(req, { posts: data ?? [] });
    }
    if (action === "delete_post" && method === "DELETE") {
      const id = safeText(body.id, 80);
      if (!id) return reply(req, { error: "Beitrags-ID fehlt." }, 400);
      const { error } = await db.from("breeder_posts").delete().eq("id", id);
      if (error) fail(error);
      await audit("post_deleted", "post", id);
      return reply(req, { success: true });
    }

    if (action === "sales" && method === "GET") {
      const { data, error } = await db.from("sales")
        .select("id,seller_id,buyer_id,pigeon_ring_number,pigeon_description,seller_response,buyer_response,status,admin_decision,created_at")
        .order("created_at", { ascending: false }).limit(250);
      if (error) fail(error);
      return reply(req, { sales: data ?? [] });
    }

    if (action === "contacts" && method === "GET") {
      const { data, error } = await db.from("contact_requests").select("*").order("created_at", { ascending: false }).limit(250);
      if (error) fail(error);
      return reply(req, { contacts: data ?? [] });
    }
    if (action === "contact_status" && method === "PATCH") {
      const id = safeText(body.id, 80), status = safeText(body.status, 20);
      if (!id || !["open", "closed"].includes(status)) return reply(req, { error: "Ungültiger Kontaktstatus." }, 400);
      const { error } = await db.from("contact_requests").update({ status }).eq("id", id);
      if (error) fail(error);
      await audit("contact_status", "contact_request", id, { status });
      return reply(req, { success: true });
    }

    if (action === "invitations" && method === "GET") {
      const { data, error } = await db.from("invitations").select("id,code,email,max_uses,uses_count,expires_at,active,created_by,created_at").order("created_at", { ascending: false }).limit(250);
      if (error) fail(error);
      return reply(req, { invitations: data ?? [] });
    }
    if (action === "create_invitation" && method === "POST") {
      const emailRaw = safeText(body.email, 254).toLowerCase();
      const email = emailRaw || null;
      const maxUses = Number(body.max_uses ?? 1);
      const expiryRaw = safeText(body.expires_at, 10);
      let expires_at: string | null = null;
      if (email && !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)) return reply(req, { error: "Bitte eine gültige E-Mail-Adresse eingeben oder das Feld leer lassen." }, 400);
      if (!Number.isInteger(maxUses) || maxUses < 1 || maxUses > 20) return reply(req, { error: "Die Nutzungszahl muss zwischen 1 und 20 liegen." }, 400);
      if (expiryRaw) {
        if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(expiryRaw)) return reply(req, { error: "Ungültiges Ablaufdatum." }, 400);
        const expiry = new Date(expiryRaw + "T23:59:59.999Z");
        if (Number.isNaN(expiry.getTime()) || expiry.getTime() <= Date.now()) return reply(req, { error: "Das Ablaufdatum muss in der Zukunft liegen." }, 400);
        expires_at = expiry.toISOString();
      }
      let created = null;
      for (let attempt = 0; attempt < 8; attempt++) {
        const bytes = new Uint32Array(1);
        crypto.getRandomValues(bytes);
        const code = String(bytes[0] % 100000000).padStart(8, "0");
        const { data, error } = await db.from("invitations").insert({
          code, email, max_uses: maxUses, uses_count: 0, expires_at, active: true, created_by: user.id,
        }).select("id,code,email,max_uses,uses_count,expires_at,active,created_at").single();
        if (!error) { created = data; break; }
        if (error.code !== "23505") fail(error);
      }
      if (!created) return reply(req, { error: "Es konnte kein eindeutiger Einladungscode erzeugt werden. Bitte erneut versuchen." }, 503);
      await audit("invitation_created", "invitation", created.id, { email, max_uses: maxUses, expires_at });
      return reply(req, { success: true, invitation: created });
    }

    if (action === "invite_status" && method === "PATCH") {
      const id = safeText(body.id, 80), active = body.active === true;
      if (!id) return reply(req, { error: "Einladungs-ID fehlt." }, 400);
      const { error } = await db.from("invitations").update({ active }).eq("id", id);
      if (error) fail(error);
      await audit("invitation_status", "invitation", id, { active });
      return reply(req, { success: true });
    }

    if (action === "broadcast" && method === "POST") {
      const title = safeText(body.title, 120), message = safeText(body.message, 2000);
      if (!title || !message) return reply(req, { error: "Titel und Nachricht sind erforderlich." }, 400);
      const { data: recipients, error } = await db.from("breeders").select("id").eq("status", "approved");
      if (error) fail(error);
      const rows = (recipients ?? []).map(r => ({ recipient_id: r.id, actor_id: user.id, type: "admin_broadcast", title, message }));
      if (rows.length) {
        const { error: insertError } = await db.from("notifications").insert(rows);
        if (insertError) fail(insertError);
      }
      await audit("broadcast_sent", "notification", undefined, { recipients: rows.length, title });
      return reply(req, { success: true, recipients: rows.length });
    }

    if (action === "events" && method === "GET") {
      const { data, error } = await db.from("taba_public_events").select("id,title,description,event_date,start_date,end_date,start_time,end_time,location,created_at,created_by").order("start_date", { ascending: true }).limit(500);
      if (error) fail(error);
      return reply(req, { events: data ?? [] });
    }

    if (action === "create_event" && method === "POST") {
      const title = safeText(body.title, 140);
      const description = safeText(body.description, 3000);
      const start_date = safeText(body.start_date ?? body.event_date, 10);
      const end_date = safeText(body.end_date ?? body.start_date ?? body.event_date, 10);
      const event_date = start_date;
      const start_time = safeText(body.start_time, 8) || null;
      const end_time = safeText(body.end_time, 8) || null;
      const location = safeText(body.location, 240) || null;
      if (title.length < 2 || !/^\d{4}-\d{2}-\d{2}$/.test(start_date) || !/^\d{4}-\d{2}-\d{2}$/.test(end_date) || end_date < start_date) return reply(req, { error: "Bitte Titel sowie gültiges Start- und Enddatum angeben. Das Enddatum darf nicht vor dem Startdatum liegen." }, 400);
      if (start_time && !/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(start_time)) return reply(req, { error: "Ungültige Startzeit." }, 400);
      if (end_time && !/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(end_time)) return reply(req, { error: "Ungültige Endzeit." }, 400);
      const { data, error } = await db.from("taba_public_events").insert({
        title, description: description || null, event_date, start_date, end_date, start_time, end_time, location, created_by: user.id,
      }).select("id").single();
      if (error) fail(error);
      await audit("event_created", "public_event", data.id, { title, start_date, end_date });
      return reply(req, { success: true, id: data.id });
    }

    if (action === "delete_event" && method === "DELETE") {
      const id = safeText(body.id, 80);
      if (!id) return reply(req, { error: "Termin-ID fehlt." }, 400);
      const { error } = await db.from("taba_public_events").delete().eq("id", id);
      if (error) fail(error);
      await audit("event_deleted", "public_event", id);
      return reply(req, { success: true });
    }

    if (action === "audit" && method === "GET") {
      const { data, error } = await db.from("admin_activity_log").select("id,admin_id,action,target_type,target_id,details,created_at").order("created_at", { ascending: false }).limit(150);
      if (error) fail(error);
      return reply(req, { logs: data ?? [] });
    }

    return reply(req, { error: "Unbekannte Aktion oder HTTP-Methode." }, 404);
  } catch (e) {
    console.error("taba-admin error", e);
    return reply(req, { error: e instanceof Error ? e.message : "Interner Fehler." }, 500);
  }
});