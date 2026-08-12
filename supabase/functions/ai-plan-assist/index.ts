// Supabase Edge Function: ai-plan-assist
//
// Two modes, both backed by Claude Haiku 4.5:
//   - "review": critique an existing plan (stops, dates, budget) and return
//     prose suggestions.
//   - "generate": turn a free-text trip description into a set of draft
//     plan_stops the frontend can insert.
//
// The Anthropic API key never reaches the browser — it's read from a Supabase
// secret and used only here. Every call is rate-limited per user per day via
// the ai_usage table (see supabase-schema.sql), enforced with the service
// role key so a client can't reset or spoof their own count.

import Anthropic from "npm:@anthropic-ai/sdk";
import { createClient } from "npm:@supabase/supabase-js@2";

const DAILY_LIMIT = 50;
const MODEL = "claude-haiku-4-5";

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

const GENERATE_SCHEMA = {
  type: "object",
  properties: {
    stops: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string", description: "City or destination name" },
          duration_days: { type: "integer" },
          notes: { type: "string", description: "Plain text summary of what to do here" },
          budget_items: {
            type: "array",
            items: {
              type: "object",
              properties: {
                category: { type: "string" },
                description: { type: "string" },
                cost: { type: "number" },
                per_person: { type: "boolean" },
                per_day: { type: "boolean" },
              },
              required: ["category", "description", "cost", "per_person", "per_day"],
              additionalProperties: false,
            },
          },
        },
        required: ["name", "duration_days", "notes", "budget_items"],
        additionalProperties: false,
      },
    },
  },
  required: ["stops"],
  additionalProperties: false,
};

function summarizePlan(plan: Record<string, unknown>) {
  const stops = (plan.stops as Array<Record<string, unknown>>) ?? [];
  const lines = stops.map((s, i) => {
    const items = (s.budget_items as Array<Record<string, unknown>>) ?? [];
    const budgetLine = items
      .map((it) => `${it.category}: $${it.cost}${it.cost_max ? `-${it.cost_max}` : ""}${it.per_person ? "/person" : ""}${it.per_day ? "/day" : ""}`)
      .join(", ");
    return `${i + 1}. ${s.name || "(unnamed stop)"} — ${s.start_date ?? "?"} to ${s.end_date ?? "?"}${s.notes ? `\n   Notes: ${s.notes}` : ""}${budgetLine ? `\n   Budget: ${budgetLine}` : ""}`;
  });
  return `Trip: ${plan.title}\nTravelers: ${plan.travelers}\n\nStops:\n${lines.join("\n") || "(no stops yet)"}`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "Missing Authorization header" }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userError } = await userClient.auth.getUser();
    if (userError || !userData?.user) return json({ error: "Not authenticated" }, 401);
    const userId = userData.user.id;

    const admin = createClient(supabaseUrl, serviceKey);
    const today = new Date().toISOString().slice(0, 10);
    const { data: usage } = await admin
      .from("ai_usage")
      .select("count")
      .eq("user_id", userId)
      .eq("day", today)
      .maybeSingle();

    if ((usage?.count ?? 0) >= DAILY_LIMIT) {
      return json({ error: `Daily AI request limit (${DAILY_LIMIT}) reached. Try again tomorrow.` }, 429);
    }

    const { mode, plan, description, travelers } = await req.json();
    if (mode !== "review" && mode !== "generate") {
      return json({ error: "mode must be 'review' or 'generate'" }, 400);
    }

    const anthropic = new Anthropic({ apiKey: Deno.env.get("ANTHROPIC_API_KEY") });

    let result: unknown;

    if (mode === "review") {
      if (!plan) return json({ error: "plan is required for review mode" }, 400);
      const response = await anthropic.messages.create({
        model: MODEL,
        max_tokens: 1024,
        system:
          "You are a travel planning assistant reviewing a trip itinerary. Give concise, actionable feedback: point out gaps (missing dates, unbudgeted categories), pacing issues (too much or too little time in a stop), and 2-3 concrete suggestions for things to add or reconsider. Use short paragraphs or a short bulleted list. Do not restate the whole itinerary back.",
        messages: [{ role: "user", content: summarizePlan(plan) }],
      });
      const textBlock = response.content.find((b) => b.type === "text");
      result = { review: textBlock?.type === "text" ? textBlock.text : "" };
    } else {
      if (!description) return json({ error: "description is required for generate mode" }, 400);
      const response = await anthropic.messages.create({
        model: MODEL,
        max_tokens: 2048,
        system:
          "You are a travel planning assistant. Turn the user's trip description into a draft itinerary: a sequence of stops in visiting order, each with a rough duration in days and a short list of realistic budget line items (lodging, food, activities, etc.) with plain-dollar cost estimates. Keep notes brief — a sentence or two per stop.",
        messages: [
          {
            role: "user",
            content: `Trip description: ${description}${travelers ? `\nTravelers: ${travelers}` : ""}`,
          },
        ],
        output_config: { format: { type: "json_schema", schema: GENERATE_SCHEMA } },
      });
      const textBlock = response.content.find((b) => b.type === "text");
      result = textBlock?.type === "text" ? JSON.parse(textBlock.text) : { stops: [] };
    }

    await admin
      .from("ai_usage")
      .upsert(
        { user_id: userId, day: today, count: (usage?.count ?? 0) + 1 },
        { onConflict: "user_id,day" },
      );

    return json(result);
  } catch (err) {
    console.error(err);
    return json({ error: err instanceof Error ? err.message : "Unknown error" }, 500);
  }
});
