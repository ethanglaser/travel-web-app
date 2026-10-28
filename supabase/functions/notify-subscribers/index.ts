// Supabase Edge Function: notify-subscribers
//
// Invoked by a Supabase Database Webhook on the posts table (INSERT and
// UPDATE — see the "Email-only post subscribers" section of
// supabase-schema.sql, and the Dashboard config noted there) whenever a post
// is newly published, i.e. this change made status 'published' and it
// wasn't already. Protected by a shared-secret header (not --verify-jwt,
// since Database Webhooks don't send a user JWT) so random internet callers
// can't trigger a spam blast.

import { Resend } from "npm:resend";
import { createClient } from "npm:@supabase/supabase-js@2";

Deno.serve(async (req) => {
  try {
    const secret = req.headers.get("x-webhook-secret");
    if (!secret || secret !== Deno.env.get("NOTIFY_WEBHOOK_SECRET")) {
      return new Response("Unauthorized", { status: 401 });
    }

    const payload = await req.json();
    const record = payload.record;
    const oldRecord = payload.old_record;

    const justPublished = record?.status === "published" && oldRecord?.status !== "published";
    if (!justPublished) return new Response("ok", { status: 200 });

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data: blogger } = await admin
      .from("profiles")
      .select("username")
      .eq("id", record.user_id)
      .maybeSingle();

    const { data: subscribers } = await admin
      .from("post_subscribers")
      .select("email, unsubscribe_token")
      .eq("blogger_id", record.user_id)
      .eq("confirmed", true);

    if (!subscribers?.length) return new Response("ok", { status: 200 });

    const resend = new Resend(Deno.env.get("RESEND_API_KEY"));
    const siteUrl = Deno.env.get("SITE_URL") ?? "http://localhost:5173";
    const from = Deno.env.get("RESEND_FROM_EMAIL") ?? "Wandermap <onboarding@resend.dev>";
    const blogUrl = `${siteUrl}/u/${blogger?.username ?? ""}`;

    for (const sub of subscribers) {
      await resend.emails.send({
        from,
        to: sub.email,
        subject: `@${blogger?.username} posted: ${record.title}`,
        html: `<p><a href="${blogUrl}">@${blogger?.username}</a> just published a new post: <strong>${record.title}</strong>.</p>
<p><a href="${blogUrl}">Read it here</a></p>
<p style="color:#888;font-size:12px"><a href="${siteUrl}/unsubscribe?token=${sub.unsubscribe_token}">Unsubscribe</a></p>`,
      });
    }

    return new Response("ok", { status: 200 });
  } catch (err) {
    console.error(err);
    return new Response(err instanceof Error ? err.message : "Unknown error", { status: 500 });
  }
});
