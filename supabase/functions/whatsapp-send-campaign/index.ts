import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, serviceKey);

    // This endpoint should be protected, e.g., called via trigger or by an admin
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) throw new Error('No authorization header');

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authErr } = await supabase.auth.getUser(token);
    if (authErr || !user) throw new Error('Unauthorized');

    const { campaign_id } = await req.json();
    if (!campaign_id) throw new Error('campaign_id is required');

    // 1. Mark campaign as processing
    await supabase
      .from('whatsapp_campaigns')
      .update({ status: 'processing', updated_at: new Date().toISOString() })
      .eq('id', campaign_id);

    // 2. Fetch all pending messages for this campaign
    const { data: messages, error: msgErr } = await supabase
      .from('whatsapp_log')
      .select('id, student_id, recipient_phone, message_body')
      .eq('campaign_id', campaign_id)
      .eq('status', 'pending');

    if (msgErr || !messages) {
      throw new Error('Could not fetch pending messages');
    }

    // 3. Process messages
    let successCount = 0;
    let failCount = 0;

    for (const msg of messages) {
      try {
        // Fetch student's last_whatsapp_interaction to decide on template vs free message
        let isFreeWindow = false;
        if (msg.student_id) {
          const { data: student } = await supabase
            .from('students')
            .select('last_whatsapp_interaction')
            .eq('id', msg.student_id)
            .single();

          if (student && student.last_whatsapp_interaction) {
            const lastInteraction = new Date(student.last_whatsapp_interaction);
            const hoursSince = (new Date().getTime() - lastInteraction.getTime()) / (1000 * 60 * 60);
            if (hoursSince <= 24) {
              isFreeWindow = true; // They interacted within 24 hours
            }
          }
        }

        // --- STUBBED API CALL ---
        // In reality, here you would:
        // if (isFreeWindow) {
        //    callMetaApi('messages', { "type": "text", "text": { "body": msg.message_body } })
        // } else {
        //    callMetaApi('messages', { "type": "template", "template": ... })
        // }
        
        // Simulate a network call
        await new Promise(resolve => setTimeout(resolve, 200));
        
        // Simulate a 95% success rate for realism
        const isSuccess = Math.random() > 0.05;

        if (isSuccess) {
          await supabase
            .from('whatsapp_log')
            .update({ status: 'sent', sent_at: new Date().toISOString() })
            .eq('id', msg.id);
          successCount++;
        } else {
           await supabase
            .from('whatsapp_log')
            .update({ status: 'failed' })
            .eq('id', msg.id);
          failCount++;
        }
      } catch (err) {
        console.error(`Failed to send message ${msg.id}:`, err);
        await supabase
          .from('whatsapp_log')
          .update({ status: 'failed' })
          .eq('id', msg.id);
        failCount++;
      }
    }

    // 4. Mark campaign as completed
    await supabase
      .from('whatsapp_campaigns')
      .update({ 
        status: 'completed',
        updated_at: new Date().toISOString() 
      })
      .eq('id', campaign_id);

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: 'Campaign processed',
        stats: { total: messages.length, sent: successCount, failed: failCount }
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: any) {
    return new Response(JSON.stringify({ success: false, error: error.message }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
