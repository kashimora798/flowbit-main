import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { logo_url, institute_name, institute_type } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    const messages: any[] = [
      {
        role: "system",
        content: `You are a professional brand designer specializing in educational institutions. You generate beautiful, accessible color palettes from logos.`
      },
      {
        role: "user",
        content: [
          {
            type: "text",
            text: `Analyze this logo for "${institute_name}" (${institute_type || 'coaching center'}). Generate 4 distinct, professional color palettes that harmonize with the logo. Each palette must have WCAG AA compliant contrast ratios and work for an educational website.`
          },
          ...(logo_url ? [{
            type: "image_url",
            image_url: { url: logo_url }
          }] : [])
        ]
      }
    ];

    const tools = [
      {
        type: "function",
        function: {
          name: "return_palettes",
          description: "Return 4 color palettes extracted/inspired by the logo",
          parameters: {
            type: "object",
            properties: {
              analysis: { type: "string", description: "Brief analysis of the logo colors" },
              palettes: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    id: { type: "string" },
                    name: { type: "string", description: "e.g. Professional Blue, Vibrant Orange" },
                    mood: { type: "string", description: "e.g. Trust & Authority" },
                    colors: {
                      type: "object",
                      properties: {
                        primary: { type: "string", description: "HEX color" },
                        secondary: { type: "string", description: "HEX color" },
                        accent: { type: "string", description: "HEX color" },
                        background: { type: "string", description: "HEX light bg color" },
                        surface: { type: "string", description: "HEX card/panel bg" },
                        text_primary: { type: "string", description: "HEX dark text" },
                        text_secondary: { type: "string", description: "HEX muted text" },
                        success: { type: "string", description: "HEX green" },
                        warning: { type: "string", description: "HEX amber" },
                        error: { type: "string", description: "HEX red" }
                      },
                      required: ["primary", "secondary", "accent", "background", "surface", "text_primary", "text_secondary", "success", "warning", "error"]
                    }
                  },
                  required: ["id", "name", "mood", "colors"]
                }
              }
            },
            required: ["analysis", "palettes"]
          }
        }
      }
    ];

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages,
        tools,
        tool_choice: { type: "function", function: { name: "return_palettes" } },
      }),
    });

    if (!response.ok) {
      const status = response.status;
      if (status === 429) {
        return new Response(JSON.stringify({ error: "Rate limited. Please try again in a moment." }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }
      if (status === 402) {
        return new Response(JSON.stringify({ error: "AI credits exhausted. Please add credits." }), {
          status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }
      const t = await response.text();
      console.error("AI error:", status, t);
      throw new Error("AI gateway error");
    }

    const data = await response.json();
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall) throw new Error("No tool call in response");

    const result = JSON.parse(toolCall.function.arguments);

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("generate-palette error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
