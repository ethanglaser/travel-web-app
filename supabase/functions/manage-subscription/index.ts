// Supabase Edge Function: manage-subscription
//
// Public (deployed with --no-verify-jwt) endpoint backing the /confirm and
// /unsubscribe pages. Both actions look the row up by opaque token, not by
// id/email, so an unauthenticated visitor can only ever affect the one
// subscription their link points at.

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
    const { token, action } = await req.json();
    if (!token || (action !== "confirm" && action !== "unsubscribe")) {
      return json({ error: "token and a valid action are required" }, 400);
    }

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    if (action === "confirm") {
      const { data, error } = await admin
        .from("post_subscribers")
        .update({ confirmed: true })
        .eq("confirm_token", token)
        .select("id")
        .maybeSingle();
      if (error) return json({ error: error.message }, 500);
      if (!data) return json({ error: "Invalid or already-used link" }, 404);
      return json({ ok: true });
    }

    const { data, error } = await admin
      .from("post_subscribers")
      .delete()
      .eq("unsubscribe_token", token)
      .select("id")
      .maybeSingle();
    if (error) return json({ error: error.message }, 500);
    if (!data) return json({ error: "Invalid or already-used link" }, 404);
    return json({ ok: true });
  } catch (err) {
    console.error(err);
    return json({ error: err instanceof Error ? err.message : "Unknown error" }, 500);
  }
});
