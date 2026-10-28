// Supabase Edge Function: subscribe
//
// Public (deployed with --no-verify-jwt) endpoint an anonymous visitor's
// browser calls when they submit the "get notified of new posts" form on a
// public /u/:username blog. Upserts a post_subscribers row (service role,
// since that table has no RLS policies at all) and emails a confirmation
// link — subscriptions only go live once that link is clicked (double
// opt-in), both to keep deliverability sane and to stop someone subscribing
// an email address that isn't theirs.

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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const { blogger_id, email } = await req.json();
    if (!blogger_id || !email || typeof email !== "string") {
      return json({ error: "blogger_id and email are required" }, 400);
    }

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data: blogger } = await admin
      .from("profiles")
      .select("username")
      .eq("id", blogger_id)
      .maybeSingle();
    if (!blogger?.username) return json({ error: "Unknown blogger" }, 404);

    const { data: row, error } = await admin
      .from("post_subscribers")
      .upsert(
        { blogger_id, email: email.trim().toLowerCase() },
        { onConflict: "blogger_id,email" },
      )
      .select("confirm_token, confirmed")
      .single();
    if (error) return json({ error: error.message }, 500);

    if (!row.confirmed) {
      const resend = new Resend(Deno.env.get("RESEND_API_KEY"));
      const siteUrl = Deno.env.get("SITE_URL") ?? "http://localhost:5173";
      await resend.emails.send({
        from: Deno.env.get("RESEND_FROM_EMAIL") ?? "Wandermap <onboarding@resend.dev>",
        to: email,
        subject: `Confirm your subscription to @${blogger.username}'s blog`,
        html: `<p>Click below to confirm you'd like to be emailed when @${blogger.username} publishes a new post.</p>
<p><a href="${siteUrl}/confirm?token=${row.confirm_token}">Confirm subscription</a></p>
<p>If you didn't request this, you can ignore this email.</p>`,
      });
    }

    return json({ ok: true });
  } catch (err) {
    console.error(err);
    return json({ error: err instanceof Error ? err.message : "Unknown error" }, 500);
  }
});
