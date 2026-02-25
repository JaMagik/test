import { useEffect, useState, useRef } from "react";
import PdfViewer from "@/components/clients/PdfViewer";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Plus, Download, Trash2, FileText, Image, FolderOpen, Eye, MoveRight } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { logTimelineEvent } from "@/utils/timelineLogger";

export const ATTACHMENT_CATEGORIES = [
  { value: "projects", label: "Projekty", icon: "📁" },
  { value: "photos", label: "Zdjęcia", icon: "🖼️" },
  { value: "audits", label: "Audyty", icon: "📋" },
  { value: "offers", label: "Oferty", icon: "📄" },
  { value: "invoices", label: "Faktury", icon: "🧾" },
  { value: "contracts", label: "Umowy", icon: "📝" },
  { value: "other", label: "Inne", icon: "📌" },
];

interface ClientAttachmentsProps {
  clientId: string;
  /** When true → renders compact two-panel explorer (sidebar + file list). Default flat layout otherwise. */
  showSubsections?: boolean;
}

export default function ClientAttachments({ clientId, showSubsections }: ClientAttachmentsProps) {
  const { user } = useAuth();
  const [files, setFiles] = useState<any[]>([]);
  const [activeCategory, setActiveCategory] = useState("projects");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [label, setLabel] = useState("");
  const [category, setCategory] = useState("other");
  const fileRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewPdfData, setPreviewPdfData] = useState<ArrayBuffer | null>(null);
  const [previewMime, setPreviewMime] = useState<string | null>(null);
  const [previewName, setPreviewName] = useState("");
  const [previewOpen, setPreviewOpen] = useState(false);

  const loadFiles = async () => {
    const { data } = await supabase
      .from("files")
      .select("*")
      .eq("client_id", clientId)
      .order("created_at", { ascending: false });
    setFiles(data ?? []);
  };

  useEffect(() => { loadFiles(); }, [clientId]);

  const handleMoveCategory = async (file: any, newCategory: string) => {
    const { error } = await supabase.from("files").update({ category: newCategory }).eq("id", file.id);
    if (error) {
      toast({ title: "Błąd przenoszenia", description: error.message, variant: "destructive" });
    } else {
      toast({ title: `Przeniesiono do: ${ATTACHMENT_CATEGORIES.find(c => c.value === newCategory)?.label}` });
      loadFiles();
    }
  };

  const handleUpload = async () => {
    const file = fileRef.current?.files?.[0];
    if (!file) { toast({ title: "Wybierz plik", variant: "destructive" }); return; }
    setUploading(true);
    const path = `clients/${clientId}/${Date.now()}_${file.name}`;
    const { error: storageErr } = await supabase.storage.from("crm-files").upload(path, file);
    if (storageErr) {
      toast({ title: "Błąd uploadu", description: storageErr.message, variant: "destructive" });
      setUploading(false);
      return;
    }
    await supabase.from("files").insert({
      client_id: clientId,
      name: file.name,
      storage_path: path,
      mime_type: file.type,
      size_bytes: file.size,
      uploaded_by: user?.id,
      category,
      label: label || file.name,
    } as any);

    await supabase.from("activities").insert({
      client_id: clientId,
      activity_type: "file_upload" as any,
      title: `Dodano załącznik: ${label || file.name}`,
      created_by: user?.id,
    });
    await logTimelineEvent({
      eventType: "document_added",
      title: `Dodano załącznik: ${label || file.name}`,
      description: `Kategoria: ${category}, rozmiar: ${(file.size / 1024).toFixed(0)} KB`,
      clientId,
      entityType: "document",
      userId: user?.id,
      metadata: { file_name: file.name, category },
    });

    setUploading(false);
    setUploadOpen(false);
    setLabel("");
    setCategory("other");
    toast({ title: "Plik dodany" });
    loadFiles();
  };

  const handleDelete = async (file: any) => {
    await supabase.storage.from("crm-files").remove([file.storage_path]);
    await supabase.from("files").delete().eq("id", file.id);
    await logTimelineEvent({
      eventType: "document_deleted",
      title: `Usunięto załącznik: ${file.label || file.name}`,
      clientId,
      entityType: "document",
      userId: user?.id,
      metadata: { file_name: file.name },
    });
    toast({ title: "Plik usunięty" });
    loadFiles();
  };

  const handleDownload = async (file: any) => {
    try {
      const { data, error } = await supabase.storage.from("crm-files").download(file.storage_path);
      if (error) { toast({ title: "Błąd pobierania", description: error.message, variant: "destructive" }); return; }
      if (data) {
        const url = URL.createObjectURL(data);
        const a = document.createElement("a");
        a.href = url; a.download = file.name;
        document.body.appendChild(a); a.click();
        document.body.removeChild(a); URL.revokeObjectURL(url);
      }
    } catch { toast({ title: "Błąd pobierania", variant: "destructive" }); }
  };

  const isImage = (mime: string | null) => mime?.startsWith("image/");
  const isPdf = (mime: string | null) => mime === "application/pdf";
  const isPreviewable = (mime: string | null) => isImage(mime) || isPdf(mime);

  const handlePreview = async (file: any) => {
    try {
      const { data, error } = await supabase.storage.from("crm-files").download(file.storage_path);
      if (error) { toast({ title: "Błąd podglądu", description: error.message, variant: "destructive" }); return; }
      if (data) {
        setPreviewMime(file.mime_type);
        setPreviewName(file.label || file.name);
        if (isPdf(file.mime_type)) {
          const arrayBuffer = await data.arrayBuffer();
          setPreviewPdfData(arrayBuffer);
          setPreviewUrl(null);
        } else {
          setPreviewUrl(URL.createObjectURL(data));
          setPreviewPdfData(null);
        }
        setPreviewOpen(true);
      }
    } catch { toast({ title: "Błąd podglądu", variant: "destructive" }); }
  };

  const FileRow = ({ f }: { f: any }) => (
    <div className="flex items-center gap-2 py-1.5 px-2 group rounded-md hover:bg-muted/40 transition-colors">
      {isImage(f.mime_type)
        ? <Image className="h-3.5 w-3.5 text-primary flex-shrink-0" />
        : <FileText className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />}
      <span className="text-xs font-medium flex-1 truncate">{f.label || f.name}</span>
      <span className="text-[10px] text-muted-foreground flex-shrink-0">
        {new Date(f.created_at).toLocaleDateString("pl-PL")}
      </span>
      <div className="flex gap-0.5 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
        {isPreviewable(f.mime_type) && (
          <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => handlePreview(f)}>
            <Eye className="h-3 w-3" />
          </Button>
        )}
        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => handleDownload(f)}>
          <Download className="h-3 w-3" />
        </Button>
        {/* Move to another category */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-6 w-6" title="Przenieś do...">
              <MoveRight className="h-3 w-3" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <div className="px-2 py-1.5 text-xs font-medium text-muted-foreground">Przenieś do:</div>
            <DropdownMenuSeparator />
            {ATTACHMENT_CATEGORIES.filter(c => c.value !== f.category).map(c => (
              <DropdownMenuItem key={c.value} onClick={() => handleMoveCategory(f, c.value)}>
                {c.icon} {c.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive" onClick={() => handleDelete(f)}>
          <Trash2 className="h-3 w-3" />
        </Button>
      </div>
    </div>
  );

  const UploadDialog = () => (
    <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
      <DialogContent>
        <DialogHeader><DialogTitle>Dodaj załącznik</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1">
            <Label>Plik</Label>
            <input type="file" ref={fileRef} className="block w-full text-sm file:mr-4 file:rounded-lg file:border-0 file:bg-primary file:px-4 file:py-2 file:text-sm file:font-medium file:text-primary-foreground hover:file:bg-primary/90 cursor-pointer" />
          </div>
          <div className="space-y-1">
            <Label>Nazwa załącznika</Label>
            <Input value={label} onChange={e => setLabel(e.target.value)} placeholder="Opcjonalnie — inna nazwa niż plik" />
          </div>
          <div className="space-y-1">
            <Label>Kategoria</Label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {ATTACHMENT_CATEGORIES.map(c => <SelectItem key={c.value} value={c.value}>{c.icon} {c.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <Button onClick={handleUpload} disabled={uploading} className="w-full">
            {uploading ? "Wgrywanie..." : "Wgraj plik"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );

  const PreviewDialog = () => (
    <Dialog open={previewOpen} onOpenChange={(open) => {
      if (!open) {
        if (previewUrl) { URL.revokeObjectURL(previewUrl); setPreviewUrl(null); }
        setPreviewPdfData(null);
      }
      setPreviewOpen(open);
    }}>
      <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col">
        <DialogHeader><DialogTitle className="truncate">{previewName}</DialogTitle></DialogHeader>
        <div className="flex-1 min-h-0 overflow-auto">
          {previewUrl && isImage(previewMime) && (
            <img src={previewUrl} alt={previewName} className="max-w-full h-auto mx-auto rounded-lg" />
          )}
          {previewPdfData && isPdf(previewMime) && <PdfViewer data={previewPdfData} />}
        </div>
      </DialogContent>
    </Dialog>
  );

  // ─── Two-panel explorer layout (used in ClientProfile sidebar) ───
  if (showSubsections) {
    const catFiles = files.filter(f => f.category === activeCategory);

    return (
      <div className="flex gap-0 min-h-[350px]">
        {/* LEFT — category nav */}
        <div className="w-36 flex-shrink-0 border-r border-border/50 pr-2 py-1 space-y-0.5">
          {ATTACHMENT_CATEGORIES.map(cat => {
            const count = files.filter(f => f.category === cat.value).length;
            const isActive = activeCategory === cat.value;
            return (
              <button
                key={cat.value}
                onClick={() => setActiveCategory(cat.value)}
                className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-left transition-colors text-xs ${
                  isActive
                    ? "bg-primary text-primary-foreground font-semibold"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <span>{cat.icon}</span>
                <span className="flex-1 truncate">{cat.label}</span>
                {count > 0 && (
                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                    isActive ? "bg-primary-foreground/20 text-primary-foreground" : "bg-muted-foreground/20 text-muted-foreground"
                  }`}>
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* RIGHT — file list for active category */}
        <div className="flex-1 min-w-0 pl-3 py-1 overflow-y-auto">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
              {ATTACHMENT_CATEGORIES.find(c => c.value === activeCategory)?.label}
            </span>
            <Button
              variant="outline"
              size="sm"
              className="h-6 text-[10px] gap-1 px-2"
              onClick={() => { setCategory(activeCategory); setUploadOpen(true); }}
            >
              <Plus className="h-3 w-3" /> Dodaj plik
            </Button>
          </div>

          {catFiles.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <span className="text-2xl mb-2">{ATTACHMENT_CATEGORIES.find(c => c.value === activeCategory)?.icon}</span>
              <p className="text-sm text-muted-foreground">Brak plików</p>
              <button
                onClick={() => { setCategory(activeCategory); setUploadOpen(true); }}
                className="text-xs text-primary hover:underline mt-1"
              >
                + Dodaj pierwszy plik
              </button>
            </div>
          ) : (
            <div className="space-y-0.5">
              {catFiles.map(f => <FileRow key={f.id} f={f} />)}
            </div>
          )}
        </div>

        <UploadDialog />
        <PreviewDialog />
      </div>
    );
  }

  // ─── Flat layout (legacy / other usage) ───
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex gap-1.5 flex-wrap">
          <Button variant={activeCategory === "all" ? "default" : "outline"} size="sm" onClick={() => setActiveCategory("all")}>Wszystkie</Button>
          {ATTACHMENT_CATEGORIES.map(c => (
            <Button key={c.value} variant={activeCategory === c.value ? "default" : "outline"} size="sm" onClick={() => setActiveCategory(c.value)}>{c.label}</Button>
          ))}
        </div>
        <Button size="sm" className="gap-1.5" onClick={() => setUploadOpen(true)}>
          <Plus className="h-4 w-4" /> Dodaj załącznik
        </Button>
      </div>

      {(() => {
        const shown = activeCategory === "all" ? files : files.filter(f => f.category === activeCategory);
        return shown.length === 0 ? (
          <div className="py-12 text-center text-muted-foreground">
            <FolderOpen className="mx-auto mb-2 h-8 w-8" />
            <p className="text-sm">Brak załączników</p>
          </div>
        ) : (
          <div className="border border-border/50 rounded-lg divide-y divide-border/50">
            {shown.map(f => (
              <div key={f.id} className="flex items-center gap-2 px-3 py-1.5 hover:bg-muted/40 transition-colors">
                {isImage(f.mime_type) ? <Image className="h-4 w-4 text-primary flex-shrink-0" /> : <FileText className="h-4 w-4 text-muted-foreground flex-shrink-0" />}
                <span className="text-sm font-medium truncate min-w-0 flex-1">{f.label || f.name}</span>
                <span className="text-[10px] text-muted-foreground flex-shrink-0 w-20 text-right">{new Date(f.created_at).toLocaleDateString("pl-PL")}</span>
                <div className="flex gap-1 flex-shrink-0">
                  {isPreviewable(f.mime_type) && (
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handlePreview(f)}>
                      <Eye className="h-4 w-4" />
                    </Button>
                  )}
                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleDownload(f)}>
                    <Download className="h-4 w-4" />
                  </Button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8">
                        <MoveRight className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <div className="px-2 py-1.5 text-xs font-medium text-muted-foreground">Przenieś do:</div>
                      <DropdownMenuSeparator />
                      {ATTACHMENT_CATEGORIES.filter(c => c.value !== f.category).map(c => (
                        <DropdownMenuItem key={c.value} onClick={() => handleMoveCategory(f, c.value)}>
                          {c.icon} {c.label}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => handleDelete(f)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        );
      })()}

      <UploadDialog />
      <PreviewDialog />
    </div>
  );
}
