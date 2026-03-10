import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { format, addDays, subDays } from "https://esm.sh/date-fns@3";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, serviceKey);

    const today = new Date();
    const todayStr = format(today, 'yyyy-MM-dd');
    
    // T-5 (5 days before due), T-day (due today), T+3 (3 days overdue)
    const reminderDates = {
      upcoming: format(addDays(today, 5), 'yyyy-MM-dd'),  // due in 5 days
      due_today: todayStr,                                   // due today
      overdue: format(subDays(today, 3), 'yyyy-MM-dd'),     // was due 3 days ago
    };

    // Get institute settings
    const { data: inst } = await supabase.from('institute_settings').select('name, whatsapp_enabled, whatsapp_number, currency_symbol').limit(1).single();
    const instituteName = inst?.name || 'Institute';
    const currencySymbol = inst?.currency_symbol || '₹';

    // Find installments matching our reminder windows
    const { data: installments } = await supabase
      .from('fee_installments')
      .select(`
        id, amount, paid_amount, due_date, installment_number, status, student_id,
        students(id, name, father_name, phone, whatsapp, roll_number),
        fee_structures(name)
      `)
      .in('status', ['pending', 'partial'])
      .in('due_date', [reminderDates.upcoming, reminderDates.due_today, reminderDates.overdue]);

    if (!installments || installments.length === 0) {
      return new Response(JSON.stringify({ success: true, message: 'No reminders to send', count: 0 }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const messages: any[] = [];

    for (const inst of installments) {
      const student = inst.students as any;
      if (!student) continue;

      const phone = student.whatsapp || student.phone || '';
      if (!phone) continue;

      const balance = inst.amount - (inst.paid_amount || 0);
      if (balance <= 0) continue;

      const feeName = (inst.fee_structures as any)?.name || 'Fee';
      const dueDate = format(new Date(inst.due_date), 'dd MMM yyyy');

      let reminderType = '';
      let urgency = '';
      if (inst.due_date === reminderDates.upcoming) {
        reminderType = 'upcoming';
        urgency = 'Upcoming';
      } else if (inst.due_date === reminderDates.due_today) {
        reminderType = 'due_today';
        urgency = 'Due Today';
      } else {
        reminderType = 'overdue';
        urgency = 'OVERDUE';
      }

      const messageBody = reminderType === 'overdue'
        ? `Dear ${student.father_name || student.name},\n\n⚠️ OVERDUE FEE REMINDER\n\nYour payment of ${currencySymbol}${balance.toLocaleString('en-IN')} for ${feeName} (Installment #${inst.installment_number}) was due on ${dueDate} and is now overdue.\n\nPlease clear the dues at the earliest to avoid late fees.\n\nRegards,\n${instituteName}`
        : reminderType === 'due_today'
        ? `Dear ${student.father_name || student.name},\n\n📋 FEE DUE TODAY\n\nThis is a reminder that ${currencySymbol}${balance.toLocaleString('en-IN')} for ${feeName} (Installment #${inst.installment_number}) is due today (${dueDate}).\n\nPlease make the payment at your earliest convenience.\n\nRegards,\n${instituteName}`
        : `Dear ${student.father_name || student.name},\n\n📅 UPCOMING FEE REMINDER\n\nThis is a friendly reminder that ${currencySymbol}${balance.toLocaleString('en-IN')} for ${feeName} (Installment #${inst.installment_number}) is due on ${dueDate}.\n\nPlease plan accordingly.\n\nRegards,\n${instituteName}`;

      // Build wa.me link
      const cleaned = phone.replace(/[^0-9]/g, '');
      const withCountry = cleaned.startsWith('91') ? cleaned : `91${cleaned}`;
      const whatsappLink = `https://wa.me/${withCountry}?text=${encodeURIComponent(messageBody)}`;

      // Log to whatsapp_log
      await supabase.from('whatsapp_log').insert({
        student_id: student.id,
        recipient_phone: phone,
        recipient_name: student.name,
        message_body: messageBody,
        category: 'fee_reminder',
        status: 'auto_generated',
        metadata: { reminder_type: reminderType, installment_id: inst.id, balance, due_date: inst.due_date },
      });

      messages.push({
        studentName: student.name,
        phone,
        reminderType,
        urgency,
        balance,
        dueDate,
        whatsappLink,
      });
    }

    // Also update overdue statuses: any pending installment past due date
    await supabase
      .from('fee_installments')
      .update({ status: 'overdue' })
      .eq('status', 'pending')
      .lt('due_date', todayStr);

    return new Response(JSON.stringify({ 
      success: true, 
      count: messages.length, 
      messages,
      summary: {
        upcoming: messages.filter(m => m.reminderType === 'upcoming').length,
        due_today: messages.filter(m => m.reminderType === 'due_today').length,
        overdue: messages.filter(m => m.reminderType === 'overdue').length,
      }
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error: any) {
    console.error('Fee reminder cron error:', error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
