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

  const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
    apiVersion: "2025-08-27.basil",
  });

  const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  
  try {
    const body = await req.text();
    let event: Stripe.Event;

    if (webhookSecret) {
      const signature = req.headers.get("stripe-signature");
      if (!signature) throw new Error("Missing stripe-signature header");
      event = await stripe.webhooks.constructEventAsync(body, signature, webhookSecret);
    } else {
      // Fallback for testing - parse event directly
      event = JSON.parse(body);
    }

    console.log("Webhook event type:", event.type);

    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      console.log("Session ID:", session.id);
      console.log("Session metadata:", JSON.stringify(session.metadata));
      const metadata = session.metadata;

      if (!metadata?.student_id || !metadata?.installment_ids) {
        console.log("No fee metadata in session, skipping");
        return new Response(JSON.stringify({ received: true }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const studentId = metadata.student_id;
      const installmentIds: string[] = JSON.parse(metadata.installment_ids);
      const sessionId = session.id;

      const supabaseAdmin = createClient(
        Deno.env.get("SUPABASE_URL") ?? "",
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
      );

      // Get receipt prefix from institute settings
      const { data: settings } = await supabaseAdmin
        .from("institute_settings")
        .select("receipt_prefix")
        .limit(1)
        .single();
      const prefix = settings?.receipt_prefix || "RCP";

      // Fetch installments to calculate per-installment amounts
      const { data: installments } = await supabaseAdmin
        .from("fee_installments")
        .select("id, amount, paid_amount, status")
        .in("id", installmentIds);

      if (!installments?.length) {
        console.error("No installments found for IDs:", installmentIds);
        return new Response(JSON.stringify({ error: "Installments not found" }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 400,
        });
      }

      // Check for duplicate processing
      const { data: existing } = await supabaseAdmin
        .from("fee_payments")
        .select("id")
        .eq("stripe_session_id", sessionId)
        .limit(1);

      if (existing && existing.length > 0) {
        console.log("Session already processed:", sessionId);
        return new Response(JSON.stringify({ received: true, already_processed: true }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Insert payment for each installment
      for (const inst of installments) {
        if (inst.status === "paid") continue;
        
        const remaining = Number(inst.amount) - Number(inst.paid_amount || 0);
        if (remaining <= 0) continue;

        // Generate receipt number
        const { data: receiptNum } = await supabaseAdmin.rpc("generate_receipt_number", { prefix });

        const { error: payError } = await supabaseAdmin.from("fee_payments").insert({
          student_id: studentId,
          fee_installment_id: inst.id,
          amount: remaining,
          payment_mode: "online",
          payment_date: new Date().toISOString().split("T")[0],
          receipt_number: receiptNum,
          stripe_session_id: sessionId,
          notes: `Stripe payment - Session: ${sessionId}`,
        });

        if (payError) {
          console.error("Payment insert error for installment", inst.id, payError);
        }
      }
      // The recalculate_installment_balance trigger handles status updates
    }

    return new Response(JSON.stringify({ received: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Webhook error:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 400,
    });
  }
});
