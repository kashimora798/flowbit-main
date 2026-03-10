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
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const anonClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await anonClient.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const userId = claimsData.claims.sub as string;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    const body = await req.json();
    const { action, filter_year, filter_subject, filter_topic } = body;

    // Download all_questions.json from storage
    const allQuestions = await downloadQuestions(supabase);
    if (!allQuestions) {
      return new Response(JSON.stringify({ error: "Failed to download all_questions.json from storage. Make sure the file exists in documents/question_dataset/all_questions.json" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "scan") {
      const meta = scanQuestions(allQuestions);

      const { error: upsertError } = await supabase
        .from("dataset_metadata")
        .upsert({
          source: "jee",
          years: meta.years,
          subjects: meta.subjects,
          topics: meta.topics,
          total_questions: meta.total,
          scanned_at: new Date().toISOString(),
        }, { onConflict: "source" });

      if (upsertError) {
        console.error("Failed to cache metadata:", upsertError.message);
      }

      return new Response(JSON.stringify(meta), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "import") {
      const filtered = applyFilters(allQuestions, filter_year, filter_subject, filter_topic);
      
      if (filtered.length === 0) {
        return new Response(JSON.stringify({ total: 0, inserted: 0, skipped: 0, done: true }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Cap at 500
      const capped = filtered.slice(0, 500);

      // Map questions - NO deduplication, import all
      const rows: any[] = [];
      let skipped = 0;
      for (const q of capped) {
        const mapped = mapQuestion(q, userId);
        if (!mapped) { skipped++; continue; }
        rows.push(mapped);
      }

      if (rows.length === 0) {
        return new Response(JSON.stringify({
          total: filtered.length, inserted: 0, skipped,
          done: true, message: "No valid questions to import",
        }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      const result = await batchInsert(supabase, rows);

      return new Response(JSON.stringify({
        total: filtered.length,
        inserted: result.inserted,
        errors: result.errors,
        skipped,
        capped: filtered.length > 500,
        done: true,
      }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    return new Response(JSON.stringify({ error: "Invalid action. Use 'scan' or 'import'" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e: any) {
    console.error("Error:", e);
    return new Response(JSON.stringify({ error: e.message || "Internal server error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

async function downloadQuestions(supabase: any): Promise<any[] | null> {
  const { data, error } = await supabase.storage
    .from("documents")
    .download("question_dataset/all_questions.json");
  if (error || !data) {
    console.error("Storage download error:", error?.message);
    return null;
  }
  const text = await data.text();
  const parsed = JSON.parse(text);
  return Array.isArray(parsed) ? parsed : parsed.questions || parsed.data || [];
}

function scanQuestions(allQuestions: any[]) {
  const years = new Set<string>();
  const subjects = new Set<string>();
  const topics = new Set<string>();

  for (const q of allQuestions) {
    const year = q.year != null ? String(q.year).trim() : null;
    const subject = q.subject ? String(q.subject).trim() : null;
    const topic = q.topic ? String(q.topic).trim() : null;
    if (year) years.add(year);
    if (subject) subjects.add(subject);
    if (topic) topics.add(topic);
  }

  return {
    total: allQuestions.length,
    years: Array.from(years).sort(),
    subjects: Array.from(subjects).sort(),
    topics: Array.from(topics).sort(),
  };
}

function applyFilters(questions: any[], filterYear?: string, filterSubject?: string, filterTopic?: string): any[] {
  let filtered = questions;
  if (filterYear && filterYear !== "all") {
    filtered = filtered.filter((q) => String(q.year).trim() === filterYear);
  }
  if (filterSubject && filterSubject !== "all") {
    filtered = filtered.filter((q) => {
      const s = q.subject ? String(q.subject).trim().toLowerCase() : "";
      return s === filterSubject.toLowerCase();
    });
  }
  if (filterTopic && filterTopic !== "all") {
    filtered = filtered.filter((q) => {
      const t = q.topic ? String(q.topic).trim().toLowerCase() : "";
      return t === filterTopic.toLowerCase();
    });
  }
  return filtered;
}

function mapQuestion(q: any, userId: string) {
  const questionText = q.question ? String(q.question).trim() : "";
  if (!questionText) return null;

  const correctAnswer = q["correct answer"] ? String(q["correct answer"]).trim() : "";
  if (!correctAnswer) return null;

  const options = [
    { label: "A", text: String(q["option 1"] || "").trim() },
    { label: "B", text: String(q["option 2"] || "").trim() },
    { label: "C", text: String(q["option 3"] || "").trim() },
    { label: "D", text: String(q["option 4"] || "").trim() },
  ].filter((o) => o.text.length > 0);

  const explanation = q.solution ? String(q.solution).trim() : null;
  const year = q.year != null ? String(q.year).trim() : null;
  const subject = q.subject ? String(q.subject).trim() : null;
  const topic = q.topic ? String(q.topic).trim() : null;

  let difficulty = "medium";
  if (q.difficulty) {
    const d = String(q.difficulty).trim().toLowerCase();
    if (["easy", "medium", "hard"].includes(d)) difficulty = d;
  }

  let questionType = "mcq";
  if (q.type) {
    const t = String(q.type).trim().toUpperCase();
    if (t === "SINGLE_CORRECT" || t === "MCQ") questionType = "mcq";
    else if (t === "TRUE_FALSE") questionType = "true_false";
    else if (t === "NUMERICAL" || t === "INTEGER") questionType = "numerical";
    else questionType = "mcq";
  }

  // Build tags from subject + exam
  const tags: string[] = [];
  if (subject) tags.push(subject);
  if (q.exam) tags.push(String(q.exam).trim());

  return {
    created_by: userId,
    subject_id: null,
    topic: topic || null,
    sub_topic: null,
    difficulty,
    question_text: questionText,
    question_type: questionType,
    options: options.length > 0 ? options : null,
    correct_answer: correctAnswer,
    marks: 1,
    explanation,
    source: "jee",
    source_year: year,
    tags,
    is_shared: true,
  };
}

async function batchInsert(supabase: any, rows: any[]): Promise<{ inserted: number; errors: number }> {
  let inserted = 0;
  let errors = 0;

  for (let i = 0; i < rows.length; i += 50) {
    const batch = rows.slice(i, i + 50);
    const { error: insertError, data: insertData } = await supabase
      .from("question_bank")
      .insert(batch)
      .select("id");

    if (insertError) {
      console.error("Batch insert error:", insertError.message);
      for (const row of batch) {
        const { error: singleError } = await supabase.from("question_bank").insert(row);
        if (singleError) errors++;
        else inserted++;
      }
    } else {
      inserted += insertData?.length || batch.length;
    }
  }

  return { inserted, errors };
}
