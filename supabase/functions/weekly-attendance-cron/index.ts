import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { format, startOfWeek, endOfWeek, subWeeks } from "https://esm.sh/date-fns@3";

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

    // Compute last week's range (Mon-Sun of the previous week)
    const lastWeekStart = startOfWeek(subWeeks(new Date(), 1), { weekStartsOn: 1 });
    const lastWeekEnd = endOfWeek(subWeeks(new Date(), 1), { weekStartsOn: 1 });
    const weekStartStr = format(lastWeekStart, 'yyyy-MM-dd');
    const weekEndStr = format(lastWeekEnd, 'yyyy-MM-dd');
    const weekLabel = `${format(lastWeekStart, 'dd MMM')} - ${format(lastWeekEnd, 'dd MMM yyyy')}`;

    // Get institute info
    const { data: inst } = await supabase.from('institute_settings').select('name').limit(1).single();
    const instituteName = inst?.name || 'Institute';

    // Get all active batches
    const { data: batches } = await supabase
      .from('batches')
      .select('id, name')
      .eq('is_active', true)
      .is('deleted_at', null);

    if (!batches || batches.length === 0) {
      return new Response(JSON.stringify({ success: true, message: 'No active batches', count: 0 }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const messages: any[] = [];

    for (const batch of batches) {
      // Get students in this batch
      const { data: batchStudents } = await supabase
        .from('batch_students')
        .select('student_id, students(id, name, father_name, phone, whatsapp)')
        .eq('batch_id', batch.id);

      if (!batchStudents || batchStudents.length === 0) continue;

      const studentIds = batchStudents.map(bs => bs.student_id);

      // Get attendance for this batch for the week
      const { data: attendance } = await supabase
        .from('attendance')
        .select('student_id, status, date')
        .eq('batch_id', batch.id)
        .gte('date', weekStartStr)
        .lte('date', weekEndStr);

      // Also fetch weekly test results for each student
      const { data: weekAttempts } = await supabase
        .from('exam_attempts')
        .select('student_id, auto_score, total_marks_obtained, submitted_at, online_exams(exam_questions(marks))')
        .in('student_id', studentIds)
        .eq('is_submitted', true)
        .gte('submitted_at', weekStartStr)
        .lte('submitted_at', weekEndStr);

      // Group attendance by student
      const attendanceByStudent = new Map<string, { present: number; total: number; absentDates: string[] }>();
      for (const a of attendance || []) {
        if (!attendanceByStudent.has(a.student_id)) {
          attendanceByStudent.set(a.student_id, { present: 0, total: 0, absentDates: [] });
        }
        const entry = attendanceByStudent.get(a.student_id)!;
        entry.total++;
        if (a.status === 'present') entry.present++;
        if (a.status === 'absent') entry.absentDates.push(format(new Date(a.date), 'dd MMM'));
      }

      // Group tests by student
      const testsByStudent = new Map<string, any[]>();
      for (const att of weekAttempts || []) {
        if (!testsByStudent.has(att.student_id)) testsByStudent.set(att.student_id, []);
        testsByStudent.get(att.student_id)!.push(att);
      }

      for (const bs of batchStudents) {
        const student = bs.students as any;
        if (!student) continue;
        const phone = student.whatsapp || student.phone || '';
        if (!phone) continue;

        const attData = attendanceByStudent.get(bs.student_id) || { present: 0, total: 0, absentDates: [] };
        const percentage = attData.total > 0 ? Math.round((attData.present / attData.total) * 100) : 0;

        // Build test summary
        const tests = testsByStudent.get(bs.student_id) || [];
        let testSummary = 'No tests this week';
        if (tests.length > 0) {
          const parts = tests.map((t: any, i: number) => {
            const totalMarks = t.online_exams?.exam_questions?.reduce((s: number, q: any) => s + q.marks, 0) || 0;
            const scored = t.total_marks_obtained || t.auto_score || 0;
            return `Test ${i + 1}: ${scored}/${totalMarks}`;
          });
          testSummary = parts.join(' | ');
        }

        const emoji = percentage >= 90 ? '🟢' : percentage >= 75 ? '🟡' : '🔴';

        const messageBody = `Dear ${student.father_name || student.name},\n\n📊 WEEKLY PROGRESS REPORT\n${instituteName} | ${batch.name}\nWeek: ${weekLabel}\n\n${emoji} Attendance: ${percentage}% (${attData.present}/${attData.total} classes)\n${attData.absentDates.length > 0 ? `Absent on: ${attData.absentDates.join(', ')}\n` : ''}📝 Tests: ${testSummary}\n\nRegards,\n${instituteName}`;

        const cleaned = phone.replace(/[^0-9]/g, '');
        const withCountry = cleaned.startsWith('91') ? cleaned : `91${cleaned}`;
        const whatsappLink = `https://wa.me/${withCountry}?text=${encodeURIComponent(messageBody)}`;

        // Log to whatsapp_log
        await supabase.from('whatsapp_log').insert({
          student_id: student.id,
          recipient_phone: phone,
          recipient_name: student.name,
          message_body: messageBody,
          category: 'weekly_report',
          status: 'auto_generated',
          batch_id: batch.id,
          metadata: { week: weekLabel, attendance_pct: percentage, tests_count: tests.length },
        });

        messages.push({
          studentName: student.name,
          batchName: batch.name,
          phone,
          percentage,
          whatsappLink,
        });
      }
    }

    return new Response(JSON.stringify({ 
      success: true, 
      count: messages.length,
      week: weekLabel,
      messages,
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error: any) {
    console.error('Weekly attendance cron error:', error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
