import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { messages } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    // Get auth token to fetch data context
    const authHeader = req.headers.get("Authorization");
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Fetch summary data for context
    const [studentsRes, batchesRes, leadsRes, feePendingRes, feeCollectedRes, attendanceRes] = await Promise.all([
      supabase.from("students").select("id", { count: "exact", head: true }),
      supabase.from("batches").select("id", { count: "exact", head: true }).eq("is_active", true),
      supabase.from("leads").select("id, stage", { count: "exact" }).in("stage", ["new_inquiry", "contacted"]),
      supabase.from("fee_installments").select("amount").eq("status", "pending"),
      supabase.from("fee_payments").select("amount"),
      supabase.from("attendance").select("status").eq("date", new Date().toISOString().split("T")[0]),
    ]);

    const totalStudents = studentsRes.count || 0;
    const activeBatches = batchesRes.count || 0;
    const activeLeads = leadsRes.data?.length || 0;
    const pendingFees = (feePendingRes.data || []).reduce((s: number, i: any) => s + Number(i.amount), 0);
    const totalCollected = (feeCollectedRes.data || []).reduce((s: number, p: any) => s + Number(p.amount), 0);
    const todayAttendance = attendanceRes.data || [];
    const todayPresent = todayAttendance.filter((a: any) => a.status === "present").length;
    const todayTotal = todayAttendance.length;

    const systemPrompt = `You are a helpful AI assistant for a coaching institute management system called "Pinnacle Academy". 
You help admins understand their data and answer questions about students, fees, attendance, leads, and batches.

Current Data Summary:
- Total Students: ${totalStudents}
- Active Batches: ${activeBatches}
- Active Leads/Inquiries: ${activeLeads}
- Total Fee Collected (all time): ₹${totalCollected.toLocaleString()}
- Pending Fees: ₹${pendingFees.toLocaleString()}
- Today's Attendance: ${todayPresent} present out of ${todayTotal} marked

Keep answers concise, helpful, and in a friendly tone. Use ₹ for currency. 
If asked something you don't have data for, say so honestly.
Respond in the same language the user writes in (Hindi or English).`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: systemPrompt },
          ...messages,
        ],
        stream: true,
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit exceeded. Please try again later." }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "AI credits exhausted. Please add credits." }), {
          status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const t = await response.text();
      console.error("AI gateway error:", response.status, t);
      return new Response(JSON.stringify({ error: "AI gateway error" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(response.body, {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
    });
  } catch (e) {
    console.error("ai-assistant error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
