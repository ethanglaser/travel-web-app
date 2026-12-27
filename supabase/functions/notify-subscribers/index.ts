// Supabase Edge Function: notify-subscribers
//
// Invoked by a Supabase Database Webhook on the posts table (INSERT and
// UPDATE — see the "Email-only post subscribers" section of
// supabase-schema.sql, and the Dashboard config noted there) whenever a post
// is newly published, i.e. this change made status 'published' and it
// wasn't already. Protected by a shared-secret header (not --verify-jwt,
// since Database Webhooks don't send a user JWT) so random internet callers
// can't trigger a spam blast.
//
// Emails two distinct audiences: email-only `post_subscribers` (no app
// account, confirmed via double opt-in) and in-app followers from `blog_follows` (people follow a blog, not a person)
// who have `profiles.notify_on_follow_posts` on (default true, toggled from
// the Profile page) — the latter's email comes from auth.users via the
// admin client since profiles doesn't store it.

import { Resend } from "npm:resend";
import { createClient } from "npm:@supabase/supabase-js@2";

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
    // The author unchecked "Email subscribers" when publishing.
    if (record?.skip_notification) return new Response("ok", { status: 200 });

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data: blog } = await admin
      .from("blogs")
      .select("name, slug, custom_domain")
      .eq("id", record.blog_id)
      .maybeSingle();
    if (!blog) return new Response("ok", { status: 200 });

    const { data: subscribers } = await admin
      .from("post_subscribers")
      .select("email, unsubscribe_token")
      .eq("blog_id", record.blog_id)
      .eq("confirmed", true);

    const { data: followers } = await admin
      .from("blog_follows")
      .select("follower_id")
      .eq("blog_id", record.blog_id);

    const followerIds = (followers ?? []).map(f => f.follower_id);
    const { data: notifiableProfiles } = followerIds.length
      ? await admin.from("profiles").select("id").in("id", followerIds).eq("notify_on_follow_posts", true)
      : { data: [] };

    const notifiableFollowerIds = (notifiableProfiles ?? []).map(p => p.id);

    const followerEmails = [];
    for (const id of notifiableFollowerIds) {
      const { data } = await admin.auth.admin.getUserById(id);
      if (data?.user?.email) followerEmails.push(data.user.email);
    }

    if (!subscribers?.length && !followerEmails.length) return new Response("ok", { status: 200 });

    const resend = new Resend(Deno.env.get("RESEND_API_KEY"));
    const siteUrl = Deno.env.get("SITE_URL") ?? "http://localhost:5173";
    const from = senderFor(blog.name);
    // A blog on its own domain links readers there; everyone else uses /b/<slug>.
    const baseUrl = blog.custom_domain ? `https://${blog.custom_domain}` : siteUrl;
    const blogUrl = blog.custom_domain ? baseUrl : `${siteUrl}/b/${blog.slug}`;

    // Someone who both subscribed by email and follows with an account gets a
    // single email (the follower one, controlled from their Profile page).
    const followerEmailSet = new Set(followerEmails.map(e => e.toLowerCase()));
    const emailOnlySubscribers = (subscribers ?? []).filter(
      sub => !followerEmailSet.has(sub.email.toLowerCase()),
    );

    for (const sub of emailOnlySubscribers) {
      await resend.emails.send({
        from,
        to: sub.email,
        subject: `${blog.name} posted: ${record.title}`,
        html: `<p><a href="${blogUrl}">${blog.name}</a> just published a new post: <strong>${record.title}</strong>.</p>
<p><a href="${blogUrl}">Read it here</a></p>
<p style="color:#888;font-size:12px"><a href="${baseUrl}/unsubscribe?token=${sub.unsubscribe_token}">Unsubscribe</a></p>`,
      });
    }

    for (const email of followerEmails) {
      await resend.emails.send({
        from,
        to: email,
        subject: `${blog.name} posted: ${record.title}`,
        html: `<p><a href="${blogUrl}">${blog.name}</a>, which you follow, just published a new post: <strong>${record.title}</strong>.</p>
<p><a href="${blogUrl}">Read it here</a></p>
<p style="color:#888;font-size:12px">Turn these emails off any time from your Profile page.</p>`,
      });
    }

    return new Response("ok", { status: 200 });
  } catch (err) {
    console.error(err);
    return new Response(err instanceof Error ? err.message : "Unknown error", { status: 500 });
  }
});
