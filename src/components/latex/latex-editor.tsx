"use client";

import { useMemo, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { saveLatexDocumentAction } from "@/features/latex/actions";
import {
  LATEX_MAX_CHARS,
  previewLatex,
  findLatexPlaceholders,
  type LatexKind,
  type LatexPreviewBlock,
} from "@/lib/latex/document";
import {
  applyLatexTemplate,
  checkLatexSyntax,
  LATEX_TEMPLATES,
  type LatexTemplateId,
} from "@/lib/latex/templates";

function subscribeToBrowserStorage(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

function detectTemplate(source: string): LatexTemplateId {
  if (source.includes("sectioncolor")) return "modern";
  if (source.includes("margin=0.45in") || source.includes("margin=0.55in")) return "compact";
  return "classic";
}

function PreviewBlock({ block, template }: { block: LatexPreviewBlock; template: LatexTemplateId }) {
  const compact = template === "compact";
  if (block.type === "title") {
    return (
      <h3
        className={`text-center font-bold text-foreground ${compact ? "text-xl" : "text-2xl"} ${
          template === "modern" ? "font-sans tracking-tight" : "font-serif"
        } ${template === "modern" ? "text-left" : ""}`}
      >
        {block.text}
      </h3>
    );
  }
  if (block.type === "subtitle") {
    return (
      <p
        className={`latex-header-line ${block.contact ? "text-xs" : "text-sm"} text-foreground ${
          template === "modern" ? "text-left font-sans" : "text-center font-serif"
        }`}
      >
        {block.text}
      </p>
    );
  }
  if (block.type === "section") {
    return (
      <h4
        className={`border-b font-bold uppercase tracking-wide ${
          compact ? "mt-2 pb-0 text-sm" : "mt-3 pb-0.5 text-base"
        } ${
          template === "modern"
            ? "border-brand-navy font-sans text-brand-navy"
            : "border-foreground font-serif text-foreground"
        }`}
      >
        {block.text}
      </h4>
    );
  }
  if (block.type === "bullet") {
    return (
      <li className={`ml-5 list-disc text-foreground ${compact ? "text-xs leading-4" : "text-sm"} ${template === "modern" ? "font-sans" : "font-serif"}`}>
        {block.text}
      </li>
    );
  }
  return (
    <p
      className={`flex flex-wrap justify-between gap-x-4 text-foreground ${
        compact ? "text-xs leading-4" : "text-sm leading-5"
      } ${template === "modern" ? "font-sans" : "font-serif"}`}
    >
      <span>
        {block.boldPrefix ? <strong>{block.boldPrefix}</strong> : null}
        {block.boldPrefix && block.text ? " — " : null}
        <span className="whitespace-pre-line">{block.text}</span>
      </span>
      {block.right ? <span>{block.right}</span> : null}
    </p>
  );
}

function TemplateThumbnail({ id }: { id: LatexTemplateId }) {
  const modern = id === "modern";
  const compact = id === "compact";
  return (
    <div
      aria-hidden="true"
      className={`mx-auto mb-3 aspect-[210/297] w-24 overflow-hidden border border-border bg-surface-raised p-2 ${
        modern ? "font-sans" : "font-serif"
      }`}
    >
      <div className={`h-1.5 rounded-sm bg-foreground ${modern ? "w-10" : "mx-auto w-12"}`} />
      <div className={`mt-1 h-0.5 bg-foreground-muted ${modern ? "w-8" : "mx-auto w-10"}`} />
      {[0, 1, 2].map((section) => (
        <div key={section} className={compact ? "mt-1.5" : "mt-2.5"}>
          <div className={`h-1 w-8 ${modern ? "bg-brand-navy" : "bg-foreground"}`} />
          <div className={`mt-0.5 h-px w-full ${modern ? "bg-brand-navy" : "bg-foreground"}`} />
          <div className="mt-1 h-0.5 w-full bg-border" />
          <div className="mt-0.5 h-0.5 w-4/5 bg-border" />
          {!compact && <div className="mt-0.5 h-0.5 w-3/5 bg-border" />}
        </div>
      ))}
    </div>
  );
}

function printOnePage(element: HTMLElement, title: string) {
  const frame = document.createElement("iframe");
  frame.setAttribute("title", title);
  frame.style.position = "fixed";
  frame.style.right = "0";
  frame.style.bottom = "0";
  frame.style.width = "0";
  frame.style.height = "0";
  frame.style.border = "0";
  document.body.appendChild(frame);

  const doc = frame.contentDocument;
  const win = frame.contentWindow;
  if (!doc || !win) {
    frame.remove();
    return;
  }

  doc.open();
  doc.write(`<!doctype html><html><head><title> </title><style>
    @page { size: A4 portrait; margin: 0; }
    html, body { margin: 0; padding: 0; background: #fff; }
    .sheet { box-sizing: border-box; width: 210mm; padding: 14mm 16mm; transform-origin: top left; }
    .sheet, .sheet * { color: #0f3d3a; font-family: Georgia, "Times New Roman", serif; }
    .sheet h3 { margin: 0 0 1.5mm; font-size: 24pt; line-height: 1.15; text-align: center; font-weight: 700; }
    .sheet p.latex-header-line { display: block; text-align: center; margin: 0 0 1mm; }
    .sheet[data-template="modern"], .sheet[data-template="modern"] * { font-family: Arial, Helvetica, sans-serif; }
    .sheet[data-template="modern"] h3, .sheet[data-template="modern"] p.latex-header-line { text-align: left; }
    .sheet h4 { margin: 5mm 0 2mm; padding-bottom: 1mm; border-bottom: 1px solid #0f3d3a; font-size: 12pt; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; }
    .sheet p, .sheet li { font-size: 10.5pt; line-height: 1.4; }
    .sheet p { display: flex; justify-content: space-between; gap: 4mm; margin: 0 0 1.2mm; }
    .sheet li { margin: 0 0 0.8mm 5mm; list-style: disc; }
    .sheet strong { font-weight: 700; }
  </style></head><body><div class="sheet"></div></body></html>`);
  doc.close();

  const sheet = doc.querySelector(".sheet");
  if (!sheet) {
    frame.remove();
    return;
  }
  const clone = element.cloneNode(true) as HTMLElement;
  clone.style.border = "0";
  clone.style.boxShadow = "none";
  clone.style.margin = "0";
  clone.style.padding = "0";
  clone.style.minHeight = "0";
  clone.style.width = "100%";
  clone.style.maxWidth = "none";
  sheet.appendChild(clone);

  win.setTimeout(() => {
    const pageHeight = 297 * (96 / 25.4);
    const contentHeight = sheet.scrollHeight;
    if (contentHeight > pageHeight) {
      const scale = pageHeight / contentHeight;
      (sheet as HTMLElement).style.transform = `scale(${scale})`;
    }
    win.focus();
    win.print();
    win.setTimeout(() => frame.remove(), 1000);
  }, 300);
}

export function LatexEditor({
  kind,
  initialSource,
  generatedSource,
  loadFailed,
  userId,
}: {
  kind: LatexKind;
  initialSource: string | null;
  generatedSource: string;
  loadFailed: boolean;
  userId: string;
}) {
  const [source, setSource] = useState(initialSource ?? generatedSource);
  const [savedSource, setSavedSource] = useState(initialSource);
  const [status, setStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const previewRef = useRef<HTMLElement | null>(null);
  const label = kind === "resume" ? "resume" : "portfolio";
  const storageKey = `hiredesk.latex.${userId}.${kind}`;
  const browserSource = useSyncExternalStore(
    subscribeToBrowserStorage,
    () => {
      if (initialSource || !loadFailed) return null;
      try {
        return window.localStorage.getItem(storageKey);
      } catch {
        return null;
      }
    },
    () => null,
  );
  const [edited, setEdited] = useState(false);
  const displayedSource = !edited && browserSource ? browserSource : source;
  const displayedSavedSource = !edited && browserSource ? browserSource : savedSource;
  const blocks = useMemo(() => previewLatex(displayedSource), [displayedSource]);
  const activeTemplate = detectTemplate(displayedSource);
  const dirty = displayedSource !== displayedSavedSource;
  const syntaxProblems = useMemo(() => checkLatexSyntax(displayedSource), [displayedSource]);
  const placeholders = useMemo(() => findLatexPlaceholders(displayedSource), [displayedSource]);

  function changeSource(next: string) {
    setEdited(true);
    setSource(next);
  }

  function save() {
    setStatus(null);
    if (syntaxProblems.length > 0) {
      setStatus({
        kind: "error",
        text: `Fix the LaTeX code before saving. ${syntaxProblems.join(" ")}`,
      });
      return;
    }
    startTransition(async () => {
      const result = await saveLatexDocumentAction({ kind, source: displayedSource });
      if (result.status === "browser_only") {
        try {
          window.localStorage.setItem(storageKey, displayedSource);
          window.dispatchEvent(new Event("storage"));
          changeSource(displayedSource);
          setSavedSource(displayedSource);
          setStatus({
            kind: "ok",
            text: "LaTeX code saved in this browser. Download the .tex file to keep another copy.",
          });
        } catch {
          setStatus({
            kind: "error",
            text: "LaTeX code could not be saved in this browser. Download the .tex file to keep it.",
          });
        }
        return;
      }
      setStatus({ kind: result.status, text: result.message });
      if (result.status === "ok") setSavedSource(displayedSource);
    });
  }

  function applyTemplate(templateId: LatexTemplateId) {
    changeSource(applyLatexTemplate(displayedSource, templateId));
    const name = LATEX_TEMPLATES.find((item) => item.id === templateId)?.name ?? "Selected";
    setStatus({
      kind: "ok",
      text: `${name} template applied. Your document content is kept. Save to keep this layout.`,
    });
  }

  function download() {
    const blob = new Blob([displayedSource], { type: "application/x-tex;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${label}.tex`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function loadFile(file: File | undefined) {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".tex")) {
      setStatus({ kind: "error", text: "Choose a .tex file." });
      return;
    }
    const text = await file.text();
    if (text.length > LATEX_MAX_CHARS) {
      setStatus({ kind: "error", text: "LaTeX code must be 100,000 characters or fewer." });
      return;
    }
    changeSource(text);
    setStatus({ kind: "ok", text: `Loaded ${file.name}. Save it to keep this LaTeX code.` });
    if (fileRef.current) fileRef.current.value = "";
  }

  return (
    <section
      aria-labelledby={`latex-${kind}-heading`}
      className="min-w-0 rounded-lg border border-border-subtle bg-surface-raised p-4 sm:p-6"
    >
      <h2 id={`latex-${kind}-heading`} className="text-lg font-semibold text-foreground">
        {kind === "resume" ? "LaTeX resume" : "LaTeX portfolio"}
      </h2>
      <p className="mt-1 text-sm text-foreground-muted">
        {kind === "resume"
          ? "Keep your LaTeX code here and prepare a professional resume. The starting code is built from the details saved in your profile."
          : "Keep LaTeX code for your portfolio. The starting code uses the sections you chose to show on your public portfolio."}{" "}
        This code is private.
      </p>

      <fieldset className="mt-4 rounded-md border border-border-subtle p-4">
        <legend className="px-1 text-sm font-medium text-foreground">Choose a template</legend>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {LATEX_TEMPLATES.map((template) => (
            <div
              key={template.id}
              className={`rounded-md border bg-surface p-3 ${
                activeTemplate === template.id ? "border-brand-navy ring-2 ring-gold" : "border-border-subtle"
              }`}
            >
              <TemplateThumbnail id={template.id} />
              <p className="text-sm font-semibold text-foreground">
                {template.name}
                {activeTemplate === template.id ? " · Selected" : ""}
              </p>
              <p className="mt-1 text-xs text-foreground-muted">{template.description}</p>
              <Button
                type="button"
                variant={activeTemplate === template.id ? "primary" : "secondary"}
                className="mt-3"
                aria-pressed={activeTemplate === template.id}
                onClick={() => applyTemplate(template.id)}
              >
                Use {template.name}
              </Button>
            </div>
          ))}
        </div>
      </fieldset>

      {status && (
        <p
          role={status.kind === "error" ? "alert" : "status"}
          className={`mt-4 rounded-md border px-3 py-2 text-sm ${
            status.kind === "error"
              ? "border-danger bg-surface text-danger"
              : "border-border-subtle bg-surface text-success"
          }`}
        >
          {status.text}
        </p>
      )}

      <div className="mt-4 grid min-w-0 gap-6 xl:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <label htmlFor={`latex-${kind}-source`} className="block text-sm font-medium text-foreground">
            LaTeX code
          </label>
          <textarea
            id={`latex-${kind}-source`}
            value={displayedSource}
            onChange={(event) => changeSource(event.target.value)}
            spellCheck={false}
            rows={24}
            maxLength={LATEX_MAX_CHARS}
            className="block w-full min-w-0 max-w-full resize-y rounded-md border border-border-control bg-surface px-3 py-2 font-mono text-foreground"
          />
          <p className="text-xs text-foreground-muted">
            {displayedSource.length.toLocaleString("en-IN")} / {LATEX_MAX_CHARS.toLocaleString("en-IN")} characters
            {dirty ? " · Unsaved changes" : displayedSavedSource ? " · Saved" : " · Generated from your profile, not saved yet"}
          </p>
          {placeholders.length > 0 && (
            <p role="status" className="rounded-md border border-border-control bg-surface px-3 py-2 text-sm text-foreground">
              Replace the sample text before downloading: {placeholders.join(", ")}.
            </p>
          )}
          {syntaxProblems.length > 0 ? (
            <p role="alert" className="rounded-md border border-danger bg-surface px-3 py-2 text-sm text-danger">
              LaTeX needs a correction: {syntaxProblems.join(" ")}
            </p>
          ) : (
            <p className="text-sm text-success">LaTeX structure looks correct.</p>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" onClick={save} disabled={pending || displayedSource.trim().length === 0}>
              {pending ? "Saving…" : `Save LaTeX ${label}`}
            </Button>
            <Button type="button" variant="secondary" onClick={download} disabled={displayedSource.trim().length === 0}>
              Download .tex
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                if (previewRef.current) printOnePage(previewRef.current, `${label}.pdf`);
              }}
            >
              Download PDF (one page)
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                changeSource(generatedSource);
                setStatus({
                  kind: "ok",
                  text: "Code replaced with content from your saved profile. Save it to keep this version.",
                });
              }}
            >
              Fill from my profile
            </Button>
          </div>

          <div>
            <label htmlFor={`latex-${kind}-file`} className="block text-sm font-medium text-foreground">
              Load a .tex file
            </label>
            <input
              ref={fileRef}
              id={`latex-${kind}-file`}
              type="file"
              accept=".tex,text/x-tex,application/x-tex"
              onChange={(event) => void loadFile(event.target.files?.[0])}
              className="mt-1 block w-full max-w-full text-sm text-foreground"
            />
          </div>
          <p className="text-xs text-foreground-muted">
            Download the .tex file to compile it in Overleaf or another LaTeX editor. Download PDF opens
            the print dialog with the preview fitted to one A4 page. Choose Save as PDF there.
          </p>
        </div>

        <div className="min-w-0">
          <h3 className="text-sm font-medium text-foreground">Preview</h3>
          <p className="mt-1 text-xs text-foreground-muted">
            Layout preview of common resume commands. Custom LaTeX packages can look different after compilation.
          </p>
          <article
            ref={previewRef}
            data-template={activeTemplate}
            aria-label={`LaTeX ${label} preview`}
            className={`latex-print-area mx-auto mt-3 min-h-[297mm] w-full min-w-0 max-w-[210mm] overflow-hidden rounded-md border border-border-subtle bg-surface-raised shadow-sm [overflow-wrap:anywhere] ${
              activeTemplate === "compact" ? "space-y-0.5 p-4 sm:p-5" : "space-y-1 p-4 sm:p-8"
            }`}
          >
            {blocks.length === 0 ? (
              <p className="text-sm text-foreground-muted">The preview appears when the LaTeX code has content.</p>
            ) : (
              blocks.map((block, index) => (
                <PreviewBlock key={index} block={block} template={activeTemplate} />
              ))
            )}
          </article>
        </div>
      </div>
    </section>
  );
}
