import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_ANON_KEY") ?? ""
  );

  try {
    const authHeader = req.headers.get("Authorization")!;
    const token = authHeader.replace("Bearer ", "");
    const { data: { user } } = await supabaseClient.auth.getUser(token);
    if (!user) throw new Error("Not authenticated");

    const { installment_ids, student_id, success_url, cancel_url } = await req.json();
    if (!installment_ids?.length || !student_id) {
      throw new Error("Missing installment_ids or student_id");
    }

    // Use service role to read installments
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    // Verify student belongs to user (student or parent)
    const { data: studentData } = await supabaseAdmin
      .from("students")
      .select("id, name, student_user_id, parent_user_id")
      .eq("id", student_id)
      .single();

    if (!studentData) throw new Error("Student not found");
    if (studentData.student_user_id !== user.id && studentData.parent_user_id !== user.id) {
      throw new Error("Unauthorized: student does not belong to user");
    }

    // Fetch installments
    const { data: installments, error: instError } = await supabaseAdmin
      .from("fee_installments")
      .select("id, amount, paid_amount, status, due_date, installment_number, fee_structures(name)")
      .in("id", installment_ids)
      .eq("student_id", student_id);

    if (instError) throw new Error(instError.message);
    if (!installments?.length) throw new Error("No installments found");

    // Validate none are fully paid
    const unpaid = installments.filter((i: any) => i.status !== "paid");
    if (unpaid.length === 0) throw new Error("All selected installments are already paid");

    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
      apiVersion: "2025-08-27.basil",
    });

    // Check for existing Stripe customer
    const customers = await stripe.customers.list({ email: user.email, limit: 1 });
    let customerId: string | undefined;
    if (customers.data.length > 0) {
      customerId = customers.data[0].id;
    }

    // Build line items
    const line_items = unpaid.map((inst: any) => {
      const remaining = Number(inst.amount) - Number(inst.paid_amount || 0);
      const fsName = (inst as any).fee_structures?.name || "Fee";
      return {
        price_data: {
          currency: "inr",
          product_data: {
            name: `${fsName} - Installment #${inst.installment_number}`,
            description: `Due: ${inst.due_date}`,
          },
          unit_amount: Math.round(remaining * 100), // Convert to paise
        },
        quantity: 1,
      };
    });

    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      customer_email: customerId ? undefined : user.email!,
      line_items,
      mode: "payment",
      success_url: success_url || `${req.headers.get("origin")}/payment-success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: cancel_url || `${req.headers.get("origin")}/student/fees`,
      metadata: {
        student_id,
        installment_ids: JSON.stringify(installment_ids),
        user_id: user.id,
      },
    });

    return new Response(JSON.stringify({ url: session.url }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    console.error("Checkout error:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
