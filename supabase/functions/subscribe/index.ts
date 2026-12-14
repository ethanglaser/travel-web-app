// Supabase Edge Function: subscribe
//
// Public (deployed with --no-verify-jwt) endpoint an anonymous visitor's
// browser calls when they submit the "get notified of new posts" form on a
// public /b/:slug blog. Upserts a post_subscribers row (service role,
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

// "<Blog name> via Spin the Globe <address>": the address comes from the
// RESEND_FROM_EMAIL secret; the display name is the blog's, so subscribers can
// tell which blog an email is from. Characters that break a From header are dropped.
function senderFor(blogName: string): string {
  const configured = Deno.env.get("RESEND_FROM_EMAIL") ?? "Spin the Globe <onboarding@resend.dev>";
  const address = configured.match(/<([^>]+)>/)?.[1] ?? configured;
  const name = blogName.replace(/[<>"\\,;@]/g, "").trim();
  return `${name ? `${name} via ` : ""}Spin the Globe <${address}>`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const { blog_id, email } = await req.json();
    if (!blog_id || !email || typeof email !== "string") {
      return json({ error: "blog_id and email are required" }, 400);
    }

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data: blog } = await admin
      .from("blogs")
      .select("name, custom_domain")
      .eq("id", blog_id)
      .maybeSingle();
    if (!blog) return json({ error: "Unknown blog" }, 404);

    // Select-then-write rather than upsert: the unique index on (blog_id, email)
    // is partial, which PostgREST's onConflict can't target.
    const normalizedEmail = email.trim().toLowerCase();
    let { data: row } = await admin
      .from("post_subscribers")
      .select("confirm_token, confirmed")
      .eq("blog_id", blog_id)
      .eq("email", normalizedEmail)
      .maybeSingle();
    if (!row) {
      const inserted = await admin
        .from("post_subscribers")
        .insert({ blog_id, email: normalizedEmail })
        .select("confirm_token, confirmed")
        .single();
      if (inserted.error) return json({ error: inserted.error.message }, 500);
      row = inserted.data;
    }

    if (!row.confirmed) {
      const resend = new Resend(Deno.env.get("RESEND_API_KEY"));
      const siteUrl = blog.custom_domain
        ? `https://${blog.custom_domain}`
        : (Deno.env.get("SITE_URL") ?? "http://localhost:5173");
      await resend.emails.send({
        from: senderFor(blog.name),
        to: email,
        subject: `Confirm your subscription to ${blog.name}`,
        html: `<p>Click below to confirm you'd like to be emailed when ${blog.name} publishes a new post.</p>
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
