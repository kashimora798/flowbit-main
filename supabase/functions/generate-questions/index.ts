import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { subject, topic, difficulty, count, question_type, exam_type } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    const examContext = exam_type === 'jee' 
      ? 'JEE (Joint Entrance Examination) level questions for engineering entrance' 
      : exam_type === 'neet' 
      ? 'NEET (National Eligibility cum Entrance Test) level questions for medical entrance'
      : 'general academic level questions';

    const typeInstruction = question_type === 'mcq' 
      ? 'Multiple choice questions with 4 options (A, B, C, D)' 
      : question_type === 'true_false' 
      ? 'True/False questions with options A (True) and B (False)' 
      : 'Short answer questions (no options needed)';

    const systemPrompt = `You are an expert question paper setter for Indian competitive exams. Generate ${examContext}. 
Questions should be accurate, well-framed, and at ${difficulty} difficulty level.
Format: ${typeInstruction}.
Always provide a clear explanation for each answer.`;

    const userPrompt = `Generate ${count || 5} ${question_type || 'mcq'} questions on the subject "${subject}" and topic "${topic || 'general'}". 
Difficulty: ${difficulty || 'medium'}.${exam_type && exam_type !== 'general' ? ` Style: ${exam_type.toUpperCase()} previous year question pattern.` : ''}`;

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
          { role: "user", content: userPrompt },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "return_questions",
              description: "Return generated questions in structured format",
              parameters: {
                type: "object",
                properties: {
                  questions: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        question_text: { type: "string", description: "The question text" },
                        question_type: { type: "string", enum: ["mcq", "true_false", "short_answer"] },
                        options: {
                          type: "array",
                          items: {
                            type: "object",
                            properties: {
                              label: { type: "string" },
                              text: { type: "string" },
                            },
                            required: ["label", "text"],
                            additionalProperties: false,
                          },
                          description: "Options for MCQ/True-False. Null for short answer.",
                        },
                        correct_answer: { type: "string", description: "The correct answer label (A/B/C/D) or text for short answer" },
                        explanation: { type: "string", description: "Detailed explanation of the correct answer" },
                        difficulty: { type: "string", enum: ["easy", "medium", "hard"] },
                        topic: { type: "string" },
                        sub_topic: { type: "string" },
                      },
                      required: ["question_text", "question_type", "correct_answer", "explanation", "difficulty"],
                      additionalProperties: false,
                    },
                  },
                },
                required: ["questions"],
                additionalProperties: false,
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "return_questions" } },
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit exceeded. Please try again later." }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "Usage limit reached. Please add credits." }), {
          status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const t = await response.text();
      console.error("AI gateway error:", response.status, t);
      throw new Error("AI gateway error");
    }

    const data = await response.json();
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall) throw new Error("No tool call in response");

    const questions = JSON.parse(toolCall.function.arguments);
    return new Response(JSON.stringify(questions), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("generate-questions error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
