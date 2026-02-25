import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const GITHUB_REPO = "JaMagik/Kaman_oferty";
const GITHUB_BRANCH = "main";
const GITHUB_BASE_PATH = "public/pdf_templates";
const BUCKET = "pdf-templates";

async function getGitHubTree(path: string): Promise<any[]> {
  const apiUrl = `https://api.github.com/repos/${GITHUB_REPO}/contents/${path}?ref=${GITHUB_BRANCH}`;
  const res = await fetch(apiUrl, {
    headers: { "User-Agent": "Lovable-PDF-Sync" },
  });
  if (!res.ok) {
    console.error(`GitHub API error for ${path}: ${res.status}`);
    return [];
  }
  return await res.json();
}

async function collectPdfFiles(path: string): Promise<string[]> {
  const items = await getGitHubTree(path);
  const files: string[] = [];

  for (const item of items) {
    if (item.type === "dir") {
      const subFiles = await collectPdfFiles(item.path);
      files.push(...subFiles);
    } else if (item.type === "file" && item.name.toLowerCase().endsWith(".pdf")) {
      files.push(item.path);
    }
  }

  return files;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceKey);

    console.log("Collecting PDF file list from GitHub...");
    const pdfFiles = await collectPdfFiles(GITHUB_BASE_PATH);
    console.log(`Found ${pdfFiles.length} PDF files`);

    // Also collect fonts and logos
    const fontFiles = await collectPdfFiles("public/fonts");
    const logoFiles = await collectPdfFiles("public/logos");

    // Collect non-PDF assets (fonts are .ttf, logos are .png)
    const otherAssets: string[] = [];
    for (const basePath of ["public/fonts", "public/logos"]) {
      const items = await getGitHubTree(basePath);
      for (const item of items) {
        if (item.type === "file") {
          otherAssets.push(item.path);
        }
      }
    }

    const allFiles = [...pdfFiles, ...otherAssets];
    const results: { file: string; status: string }[] = [];
    let uploaded = 0;
    let skipped = 0;
    let errors = 0;

    for (const filePath of allFiles) {
      // Convert path: "public/pdf_templates/common/5_kontakt.pdf" -> "common/5_kontakt.pdf"
      // or "public/fonts/OpenSans-Bold.ttf" -> "fonts/OpenSans-Bold.ttf"
      // or "public/logos/kaman_logo.png" -> "logos/kaman_logo.png"
      const storagePath = filePath.replace("public/pdf_templates/", "").replace("public/", "");

      // Check if file already exists in storage
      const { data: existing } = await supabase.storage
        .from(BUCKET)
        .list(storagePath.split("/").slice(0, -1).join("/"), {
          search: storagePath.split("/").pop(),
        });

      if (existing && existing.length > 0 && existing.some(f => f.name === storagePath.split("/").pop())) {
        skipped++;
        results.push({ file: storagePath, status: "skipped (exists)" });
        continue;
      }

      // Download from GitHub
      const rawUrl = `https://raw.githubusercontent.com/${GITHUB_REPO}/${GITHUB_BRANCH}/${filePath}`;
      const fileRes = await fetch(rawUrl);
      if (!fileRes.ok) {
        errors++;
        results.push({ file: storagePath, status: `download error: ${fileRes.status}` });
        continue;
      }

      const fileBuffer = await fileRes.arrayBuffer();
      const contentType = filePath.endsWith(".pdf")
        ? "application/pdf"
        : filePath.endsWith(".ttf")
        ? "font/ttf"
        : filePath.endsWith(".png")
        ? "image/png"
        : "application/octet-stream";

      const { error: uploadError } = await supabase.storage
        .from(BUCKET)
        .upload(storagePath, fileBuffer, {
          contentType,
          upsert: true,
        });

      if (uploadError) {
        errors++;
        results.push({ file: storagePath, status: `upload error: ${uploadError.message}` });
      } else {
        uploaded++;
        results.push({ file: storagePath, status: "uploaded" });
      }

      console.log(`[${uploaded + skipped + errors}/${allFiles.length}] ${storagePath}: ${results[results.length - 1].status}`);
    }

    return new Response(
      JSON.stringify({
        success: true,
        total: allFiles.length,
        uploaded,
        skipped,
        errors,
        results: results.slice(0, 50), // limit response size
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Sync error:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
