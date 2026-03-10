// @ts-nocheck
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

function normalizePhone(phone: string): string[] {
  const digits = phone.replace(/[^0-9]/g, "");
  // Generate variants: with and without 91 prefix
  const variants: string[] = [digits];
  if (digits.startsWith("91") && digits.length > 10) {
    variants.push(digits.slice(2));
  } else {
    variants.push("91" + digits);
  }
  return variants;
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { phone, intent } = await req.json();

    if (!phone || !intent) {
      return new Response(
        JSON.stringify({ success: false, response: "Missing phone or intent." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Find students by phone
    const phoneVariants = normalizePhone(phone);
    const { data: students, error: studentErr } = await supabase
      .from("students")
      .select("id, name, father_name, phone, whatsapp, roll_number")
      .or(
        phoneVariants
          .flatMap((p) => [`phone.eq.${p}`, `whatsapp.eq.${p}`])
          .join(",")
      );

    if (studentErr || !students || students.length === 0) {
      return new Response(
        JSON.stringify({
          success: false,
          response:
            "Sorry, no student found linked to this phone number. Please contact the institute.",
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Update last interaction time for credit-saving window
    const studentIds = students.map((s: any) => s.id);
    await supabase
      .from("students")
      .update({ last_whatsapp_interaction: new Date().toISOString() })
      .in("id", studentIds);

    // Get institute name
    const { data: institute } = await supabase
      .from("institute_settings")
      .select("name, currency_symbol")
      .limit(1)
      .single();
    const instituteName = institute?.name || "Institute";
    const currency = institute?.currency_symbol || "₹";

    let responseText = "";

    switch (intent) {
      case "menu":
        responseText = buildMenu(instituteName);
        break;

      case "attendance":
        responseText = await buildAttendance(supabase, students, currency);
        break;

      case "fees":
      case "fee":
        responseText = await buildFees(supabase, students, currency);
        break;

      case "results":
      case "marks":
      case "test_result":
        responseText = await buildResults(supabase, students);
        break;

      case "receipt":
      case "payment":
        responseText = await buildReceipt(supabase, students, currency);
        break;

      case "report":
      case "summary":
        responseText = await buildReport(supabase, students, currency);
        break;

      default:
        responseText = buildMenu(instituteName);
        break;
    }

    const studentNames = students.map((s: any) => s.name).join(", ");

    return new Response(
      JSON.stringify({ success: true, response: responseText, studentNames }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("whatsapp-bot-query error:", err);
    return new Response(
      JSON.stringify({
        success: false,
        response: "Something went wrong. Please try again later.",
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

// ─── Intent Handlers ───

function buildMenu(instituteName: string): string {
  return `Welcome to *${instituteName}*! 🏫

Reply with a keyword:
1️⃣ *Attendance* — Check attendance
2️⃣ *Fees* — Fee status & dues
3️⃣ *Results* — Recent test scores
4️⃣ *Receipt* — Last payment receipt
5️⃣ *Report* — Full summary

Type any keyword to get started.`;
}

async function buildAttendance(supabase: any, students: any[], _currency: string): Promise<string> {
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  const fromDate = thirtyDaysAgo.toISOString().split("T")[0];
  const toDate = new Date().toISOString().split("T")[0];

  const parts: string[] = [];

  for (const student of students) {
    const { data: attendance } = await supabase
      .from("attendance")
      .select("date, status")
      .eq("student_id", student.id)
      .gte("date", fromDate)
      .lte("date", toDate);

    const total = attendance?.length || 0;
    const present = attendance?.filter((a: any) => a.status === "present").length || 0;
    const pct = total > 0 ? Math.round((present / total) * 100) : 0;
    const absentDates = attendance
      ?.filter((a: any) => a.status === "absent")
      .map((a: any) => formatDate(a.date))
      .slice(-5) || [];

    let msg = `📊 *${student.name}*\nAttendance (last 30 days): *${pct}%* (${present}/${total})`;
    if (absentDates.length > 0) {
      msg += `\nRecent absences: ${absentDates.join(", ")}`;
    }
    parts.push(msg);
  }

  return parts.join("\n\n") || "No attendance data found.";
}

async function buildFees(supabase: any, students: any[], currency: string): Promise<string> {
  const parts: string[] = [];

  for (const student of students) {
    const { data: installments } = await supabase
      .from("fee_installments")
      .select("amount, paid_amount, due_date, status, installment_number")
      .eq("student_id", student.id)
      .in("status", ["pending", "overdue", "partial"])
      .order("due_date", { ascending: true });

    if (!installments || installments.length === 0) {
      parts.push(`💰 *${student.name}*\nAll fees are paid! ✅`);
      continue;
    }

    const totalDue = installments.reduce(
      (sum: number, i: any) => sum + (i.amount - (i.paid_amount || 0)),
      0
    );
    const nextDue = installments[0];

    let msg = `💰 *${student.name}*\nTotal pending: *${currency}${totalDue}*`;
    msg += `\nPending installments: ${installments.length}`;
    msg += `\nNext due: ${currency}${nextDue.amount - (nextDue.paid_amount || 0)} on ${formatDate(nextDue.due_date)}`;

    const overdue = installments.filter((i: any) => i.status === "overdue");
    if (overdue.length > 0) {
      msg += `\n⚠️ ${overdue.length} overdue installment(s)`;
    }

    parts.push(msg);
  }

  return parts.join("\n\n") || "No fee data found.";
}

async function buildResults(supabase: any, students: any[]): Promise<string> {
  const parts: string[] = [];

  for (const student of students) {
    const { data: attempts } = await supabase
      .from("exam_attempts")
      .select(
        "auto_score, total_marks_obtained, submitted_at, online_exams(batch_id, exam_questions(marks))"
      )
      .eq("student_id", student.id)
      .eq("is_submitted", true)
      .order("submitted_at", { ascending: false })
      .limit(3);

    if (!attempts || attempts.length === 0) {
      parts.push(`📝 *${student.name}*\nNo recent test results.`);
      continue;
    }

    const lines = attempts.map((att: any, idx: number) => {
      const totalMarks =
        att.online_exams?.exam_questions?.reduce(
          (s: number, q: any) => s + q.marks,
          0
        ) || 0;
      const scored = att.total_marks_obtained || att.auto_score || 0;
      const date = att.submitted_at ? formatDate(att.submitted_at) : "";
      const pct = totalMarks > 0 ? Math.round((scored / totalMarks) * 100) : 0;
      return `  ${idx + 1}. ${date}: *${scored}/${totalMarks}* (${pct}%)`;
    });

    parts.push(`📝 *${student.name}* — Recent Tests:\n${lines.join("\n")}`);
  }

  return parts.join("\n\n") || "No test results found.";
}

async function buildReceipt(supabase: any, students: any[], currency: string): Promise<string> {
  const parts: string[] = [];

  for (const student of students) {
    const { data: payments } = await supabase
      .from("fee_payments")
      .select("amount, payment_date, payment_mode, receipt_number")
      .eq("student_id", student.id)
      .order("payment_date", { ascending: false })
      .limit(1);

    if (!payments || payments.length === 0) {
      parts.push(`🧾 *${student.name}*\nNo payment records found.`);
      continue;
    }

    const p = payments[0];
    let msg = `🧾 *${student.name}* — Last Payment`;
    msg += `\nAmount: *${currency}${p.amount}*`;
    msg += `\nDate: ${formatDate(p.payment_date)}`;
    msg += `\nMode: ${p.payment_mode || "N/A"}`;
    if (p.receipt_number) msg += `\nReceipt #: ${p.receipt_number}`;

    parts.push(msg);
  }

  return parts.join("\n\n") || "No payment records found.";
}

async function buildReport(supabase: any, students: any[], currency: string): Promise<string> {
  const parts: string[] = [];

  for (const student of students) {
    // Attendance
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const fromDate = thirtyDaysAgo.toISOString().split("T")[0];

    const { data: attendance } = await supabase
      .from("attendance")
      .select("status")
      .eq("student_id", student.id)
      .gte("date", fromDate);

    const total = attendance?.length || 0;
    const present = attendance?.filter((a: any) => a.status === "present").length || 0;
    const attPct = total > 0 ? Math.round((present / total) * 100) : 0;

    // Fees
    const { data: installments } = await supabase
      .from("fee_installments")
      .select("amount, paid_amount")
      .eq("student_id", student.id)
      .in("status", ["pending", "overdue", "partial"]);

    const totalDue =
      installments?.reduce(
        (sum: number, i: any) => sum + (i.amount - (i.paid_amount || 0)),
        0
      ) || 0;

    // Recent test
    const { data: attempts } = await supabase
      .from("exam_attempts")
      .select(
        "total_marks_obtained, auto_score, submitted_at, online_exams(exam_questions(marks))"
      )
      .eq("student_id", student.id)
      .eq("is_submitted", true)
      .order("submitted_at", { ascending: false })
      .limit(1);

    let testLine = "No recent tests";
    if (attempts && attempts.length > 0) {
      const att = attempts[0];
      const totalMarks =
        att.online_exams?.exam_questions?.reduce(
          (s: number, q: any) => s + q.marks,
          0
        ) || 0;
      const scored = att.total_marks_obtained || att.auto_score || 0;
      testLine = `${scored}/${totalMarks} on ${formatDate(att.submitted_at)}`;
    }

    parts.push(
      `📋 *${student.name}* — Summary\n` +
        `📊 Attendance: *${attPct}%* (${present}/${total})\n` +
        `💰 Fee pending: *${currency}${totalDue}*\n` +
        `📝 Last test: ${testLine}`
    );
  }

  return parts.join("\n\n") || "No data found.";
}
