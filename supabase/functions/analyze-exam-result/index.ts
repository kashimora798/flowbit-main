import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { questions, answers, score, totalMarks, examName, studentName } = await req.json();

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    // Build analysis prompt
    const questionDetails = questions.map((q: any, i: number) => {
      const studentAnswer = answers[q.id] || 'Not attempted';
      const isCorrect = studentAnswer === q.correct_answer;
      return `Q${i + 1} (${q.marks} marks, ${q.question_type}): ${q.question_text}
Correct Answer: ${q.correct_answer}
Student Answer: ${studentAnswer}
Result: ${studentAnswer === 'Not attempted' ? 'Skipped' : isCorrect ? 'Correct ✓' : 'Incorrect ✗'}`;
    }).join('\n\n');

    const prompt = `You are an educational AI analyst. Analyze this student's exam performance and provide a detailed, encouraging analysis.

Student: ${studentName}
Exam: ${examName}
Score: ${score}/${totalMarks}

Question-wise breakdown:
${questionDetails}

Please provide:
1. **Overall Performance Summary** - Brief overview
2. **Strengths** - Topics/areas where the student performed well
3. **Areas for Improvement** - Topics/areas needing work
4. **Question-wise Analysis** - Brief note on each question
5. **Study Recommendations** - Specific tips to improve

Keep the tone encouraging and constructive. Use markdown formatting.`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: "You are an expert educational analyst providing detailed exam performance analysis for students." },
          { role: "user", content: prompt },
        ],
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit exceeded, please try again later." }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "Payment required." }), {
          status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const t = await response.text();
      console.error("AI gateway error:", response.status, t);
      throw new Error("AI gateway error");
    }

    const data = await response.json();
    const analysis = data.choices?.[0]?.message?.content || "Analysis could not be generated.";

    return new Response(JSON.stringify({ analysis }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("analyze-exam-result error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
