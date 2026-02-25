import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { nip } = await req.json();
    if (!nip || nip.length < 10) {
      return new Response(JSON.stringify({ error: "Invalid NIP" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const cleanNip = nip.replace(/[^0-9]/g, "");
    const today = new Date().toISOString().split("T")[0];
    
    const res = await fetch(
      `https://wl-api.mf.gov.pl/api/search/nip/${cleanNip}?date=${today}`
    );

    if (!res.ok) {
      return new Response(JSON.stringify({ error: "Nie znaleziono podmiotu" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await res.json();
    const subject = data?.result?.subject;

    if (!subject) {
      return new Response(JSON.stringify({ error: "Nie znaleziono podmiotu" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(
      JSON.stringify({
        name: subject.name,
        address: subject.workingAddress || subject.residenceAddress || "",
        nip: subject.nip,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
