import { useEffect, useRef, useState } from "react";

interface PdfViewerProps {
  data: ArrayBuffer;
}

export default function PdfViewer({ data }: PdfViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pageInfo, setPageInfo] = useState("");

  useEffect(() => {
    let cancelled = false;

    const renderPdf = async () => {
      if (!containerRef.current) return;
      setLoading(true);
      setError(null);

      try {
        // Dynamic import to avoid SSR issues
        const pdfjsLib = await import("pdfjs-dist");
        
        // Set worker from CDN matching the installed version
        pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;
        
        const loadingTask = pdfjsLib.getDocument({ 
          data: new Uint8Array(data),
        });
        
        const pdf = await loadingTask.promise;
        if (cancelled) return;

        containerRef.current.innerHTML = "";
        setPageInfo(`${pdf.numPages} stron`);

        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          if (cancelled) return;
          
          const scale = 1.5;
          const viewport = page.getViewport({ scale });

          const canvas = document.createElement("canvas");
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          canvas.style.width = "100%";
          canvas.style.height = "auto";
          canvas.style.display = "block";
          canvas.style.marginBottom = "12px";

          containerRef.current.appendChild(canvas);

          const ctx = canvas.getContext("2d");
          if (ctx) {
            await page.render({ canvasContext: ctx, viewport }).promise;
          }
        }
        
        setLoading(false);
      } catch (err: any) {
        console.error("PDF render error:", err);
        if (!cancelled) {
          setError(`Nie udało się wyrenderować PDF: ${err?.message || "nieznany błąd"}`);
          setLoading(false);
        }
      }
    };

    renderPdf();
    return () => { cancelled = true; };
  }, [data]);

  if (error) {
    return <p className="text-center py-8 text-destructive text-sm">{error}</p>;
  }

  return (
    <div>
      {loading && <p className="text-center py-8 text-muted-foreground">Ładowanie PDF...</p>}
      {!loading && pageInfo && <p className="text-xs text-muted-foreground mb-2">{pageInfo}</p>}
      <div ref={containerRef} />
    </div>
  );
}
