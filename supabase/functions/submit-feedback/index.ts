// Supabase Edge Function: submit-feedback
//
// Public (deploy with --no-verify-jwt) endpoint behind the "Send feedback"
// form. Anyone can use it, logged in or not. Saves to the private `feedback`
// table and emails the owner (FEEDBACK_TO_EMAIL secret). Spam defences: a
// hidden honeypot field, length limits, and 5 submissions/hour per IP.

import { Resend } from "npm:resend";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const KINDS = ["ux", "feature", "bug", "other"];
const KIND_LABELS: Record<string, string> = {
  ux: "UX feedback", feature: "Feature request", bug: "Bug", other: "Other",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const body = await req.json();
    // Honeypot: real people never fill the hidden "website" field. Pretend success.
    if (body.website) return json({ ok: true });

    const message = typeof body.message === "string" ? body.message.trim() : "";
    if (!message || message.length > 5000) return json({ error: "Please write a message (max 5000 characters)." }, 400);
    const kind = KINDS.includes(body.kind) ? body.kind : "other";
    const contactEmail = typeof body.email === "string" && body.email.trim() ? body.email.trim().slice(0, 200) : null;
    const pageUrl = typeof body.page_url === "string" ? body.page_url.slice(0, 500) : null;
    const userAgent = (req.headers.get("user-agent") ?? "").slice(0, 300);
    const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || null;

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    if (ip) {
      const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
      const { count } = await admin
        .from("feedback")
        .select("id", { count: "exact", head: true })
        .eq("ip", ip)
        .gte("created_at", since);
      if ((count ?? 0) >= 5) return json({ error: "Too many submissions — try again later." }, 429);
    }

    // If the caller is signed in, record who. An anon-key bearer simply fails this lookup.
    let userId: string | null = null;
    let username: string | null = null;
    const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
    if (token) {
      const { data } = await admin.auth.getUser(token);
      userId = data?.user?.id ?? null;
      if (userId) {
        const { data: prof } = await admin.from("profiles").select("username").eq("id", userId).maybeSingle();
        username = prof?.username ?? null;
      }
    }

    const { error } = await admin.from("feedback").insert({
      kind, message, contact_email: contactEmail, user_id: userId,
      page_url: pageUrl, user_agent: userAgent, ip,
    });
    if (error) return json({ error: error.message }, 500);

    // Email the owner. A failure here must not lose the submission, which is saved.
    const to = Deno.env.get("FEEDBACK_TO_EMAIL");
    if (to) {
      try {
        const resend = new Resend(Deno.env.get("RESEND_API_KEY"));
        const from = Deno.env.get("RESEND_FROM_EMAIL") ?? "Spin the Globe <onboarding@resend.dev>";
        await resend.emails.send({
          from,
          to,
          ...(contactEmail ? { replyTo: contactEmail } : {}),
          subject: `[Spin the Globe] ${KIND_LABELS[kind]}: ${message.slice(0, 60)}`,
          html: `<p><strong>${KIND_LABELS[kind]}</strong></p>
<p style="white-space:pre-wrap">${esc(message)}</p>
<hr>
<p style="color:#666;font-size:13px">
From: ${esc(contactEmail ?? "no email given")}${username ? ` (@${esc(username)})` : userId ? " (logged in)" : " (not logged in)"}<br>
Page: ${esc(pageUrl ?? "unknown")}<br>
Device: ${esc(userAgent)}
</p>`,
        });
      } catch (e) {
        console.error("feedback email failed", e);
      }
    }

    return json({ ok: true });
  } catch (err) {
    console.error(err);
    return json({ error: err instanceof Error ? err.message : "Unknown error" }, 500);
  }
});
