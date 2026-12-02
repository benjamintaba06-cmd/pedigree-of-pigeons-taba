import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const corsHeaders = {
  "Access-Control-Allow-Origin": "https://pedigree-of-pigeons.com",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405, headers: corsHeaders });

  const cronSecret = Deno.env.get("TABA_PUSH_CRON_SECRET");
  const supplied = req.headers.get("x-taba-cron-secret") || "";
  if (!cronSecret || supplied !== cronSecret) {
    return Response.json({ error: "Unauthorized" }, { status: 401, headers: corsHeaders });
  }

  const vapidPublic = Deno.env.get("TABA_VAPID_PUBLIC_KEY");
  const vapidPrivate = Deno.env.get("TABA_VAPID_PRIVATE_KEY");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!vapidPublic || !vapidPrivate || !supabaseUrl || !serviceKey) {
    return Response.json({ error: "Push service is not configured" }, { status: 503, headers: corsHeaders });
  }

  webpush.setVapidDetails("mailto:benjamin.taba.hinterlaenderhof@gmail.com", vapidPublic, vapidPrivate);
  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const now = new Date();
  const cutoff = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  const { data: reminders, error } = await admin.from("taba_calendar_events")
    .select("id,owner_id,title,starts_at,reminder_at")
    .not("reminder_at", "is", null)
    .is("push_sent_at", null)
    .lte("reminder_at", now.toISOString())
    .gte("reminder_at", cutoff.toISOString())
    .order("reminder_at", { ascending: true })
    .limit(200);

  if (error) return Response.json({ error: "Could not load reminders" }, { status: 500, headers: corsHeaders });

  let sent = 0;
  let failed = 0;
  for (const reminder of reminders ?? []) {
    const { data: subscriptions, error: subError } = await admin.from("taba_push_subscriptions")
      .select("id,endpoint,p256dh,auth").eq("user_id", reminder.owner_id);
    if (subError || !subscriptions?.length) continue;

    const payload = JSON.stringify({
      title: "TABA-Erinnerung",
      body: reminder.title,
      url: "/",
      tag: "taba-reminder-" + reminder.id,
    });
    let allDelivered = true;
    for (const sub of subscriptions) {
      try {
        await webpush.sendNotification({
          endpoint: sub.endpoint,
          keys: { p256dh: sub.p256dh, auth: sub.auth },
        }, payload, { TTL: 3600, urgency: "high" });
        sent++;
      } catch (err) {
        failed++;
        allDelivered = false;
        const status = (err as { statusCode?: number })?.statusCode;
        if (status === 404 || status === 410) {
          await admin.from("taba_push_subscriptions").delete().eq("id", sub.id);
        }
        console.error("Push delivery failed", status ?? "unknown");
      }
    }
    if (allDelivered) {
      await admin.from("taba_calendar_events").update({ push_sent_at: now.toISOString() }).eq("id", reminder.id);
    }
  }

  return Response.json({ checked: reminders?.length ?? 0, sent, failed }, { headers: corsHeaders });
});
