import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const { full_name, phone, email, father_name, mother_name, whatsapp, current_school, current_class, board, target_exam, course_interested, message } = body;

    if (!full_name || !phone) {
      return new Response(
        JSON.stringify({ error: "Name and phone are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Validate lengths
    if (full_name.length > 100 || phone.length > 20) {
      return new Response(
        JSON.stringify({ error: "Invalid input length" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const leadData: Record<string, unknown> = {
      full_name: full_name.trim().slice(0, 100),
      phone: phone.trim().slice(0, 20),
      source: "website",
      stage: "new_inquiry",
      notes: message ? String(message).trim().slice(0, 1000) : null,
    };

    if (email) leadData.email = String(email).trim().slice(0, 255);
    if (father_name) leadData.father_name = String(father_name).trim().slice(0, 100);
    if (mother_name) leadData.mother_name = String(mother_name).trim().slice(0, 100);
    if (whatsapp) leadData.whatsapp = String(whatsapp).trim().slice(0, 20);
    if (current_school) leadData.current_school = String(current_school).trim().slice(0, 100);
    if (current_class) leadData.current_class = String(current_class).trim().slice(0, 50);
    if (board) leadData.board = String(board).trim().slice(0, 50);
    if (target_exam) leadData.target_exam = String(target_exam).trim().slice(0, 50);
    if (course_interested) leadData.course_interested = course_interested;

    const { error } = await supabase.from("leads").insert(leadData);

    if (error) {
      console.error("Insert error:", error);
      return new Response(
        JSON.stringify({ error: "Failed to submit registration" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ success: true, message: "Registration submitted successfully" }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("Error:", err);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
