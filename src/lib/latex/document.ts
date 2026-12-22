export const LATEX_MAX_CHARS = 100_000;

export type LatexKind = "resume" | "portfolio";

/** Escapes text so it is printed literally by LaTeX. */
export function escapeLatex(value: string): string {
  return value.replace(/[\\&%$#_{}~^]/g, (char) => {
    switch (char) {
      case "\\":
        return "\\textbackslash{}";
      case "~":
        return "\\textasciitilde{}";
      case "^":
        return "\\textasciicircum{}";
      default:
        return `\\${char}`;
    }
  });
}

function escapeUrl(value: string): string {
  return value.replace(/[%#\\]/g, (char) => `\\${char}`);
}

export type LatexResumeData = {
  fullName: string | null;
  headline: string | null;
  email: string | null;
  location: string | null;
  about: string | null;
  githubUrl: string | null;
  portfolioUrl: string | null;
  skills: string[];
  experience: Array<{
    jobTitle: string;
    company: string;
    location: string | null;
    dates: string;
    description: string | null;
  }>;
  education: Array<{
    institution: string;
    qualification: string;
    dates: string;
    description: string | null;
  }>;
  projects: Array<{
    title: string;
    role: string | null;
    description: string | null;
    technologies: string[];
    links: Array<{ label: string; url: string }>;
  }>;
};

export type LatexPortfolioData = {
  handle: string | null;
  fullName: string | null;
  headline: string | null;
  location: string | null;
  about: string | null;
  githubUrl: string | null;
  portfolioUrl: string | null;
  skills: string[];
  projects: LatexResumeData["projects"];
  evidence: Array<{
    title: string;
    description: string | null;
    url: string | null;
    status: string;
  }>;
};

const PREAMBLE = String.raw`\documentclass[10pt,a4paper]{article}
\usepackage[margin=0.45in]{geometry}
\usepackage[hidelinks]{hyperref}
\usepackage{enumitem}
\setlist[itemize]{leftmargin=1.1em,itemsep=1pt,topsep=1pt}
\setlength{\parindent}{0pt}
\setlength{\parskip}{2pt}
\pagestyle{empty}

\newcommand{\resumesection}[1]{%
  \vspace{5pt}
  {\normalsize\bfseries\scshape #1}\par
  \vspace{-5pt}\rule{\linewidth}{0.4pt}\par
  \vspace{1pt}
}
`;

function contactLine(parts: Array<string | null>, links: Array<{ label: string; url: string }>): string {
  const items = parts.filter((part): part is string => Boolean(part && part.trim())).map(escapeLatex);
  for (const link of links) {
    if (!/^https?:\/\//i.test(link.url)) continue;
    items.push(`\\href{${escapeUrl(link.url)}}{${escapeLatex(link.label)}}`);
  }
  return items.join(" \\textbar{} ");
}

function header(name: string, subtitle: string | null, contact: string): string[] {
  const lines = [
    "\\begin{center}",
    `  {\\LARGE\\bfseries ${escapeLatex(name)}}\\\\[2pt]`,
  ];
  if (subtitle) lines.push(`  ${escapeLatex(subtitle)}\\\\[2pt]`);
  if (contact) lines.push(`  ${contact}`);
  lines.push("\\end{center}");
  return lines;
}

function projectLines(projects: LatexResumeData["projects"]): string[] {
  const lines: string[] = [];
  for (const project of projects) {
    const title = project.role
      ? `\\textbf{${escapeLatex(project.title)}} --- ${escapeLatex(project.role)}`
      : `\\textbf{${escapeLatex(project.title)}}`;
    lines.push(`${title}\\par`);
    if (project.description) lines.push(`${escapeLatex(project.description)}\\par`);
    if (project.technologies.length > 0) {
      lines.push(`\\textit{Technologies:} ${escapeLatex(project.technologies.join(", "))}\\par`);
    }
    const links = project.links
      .filter((link) => /^https?:\/\//i.test(link.url))
      .map((link) => `\\href{${escapeUrl(link.url)}}{${escapeLatex(link.label || link.url)}}`);
    if (links.length > 0) lines.push(`${links.join(" \\textbar{} ")}\\par`);
    lines.push("");
  }
  return lines;
}

export function buildResumeLatex(data: LatexResumeData): string {
  const lines: string[] = [PREAMBLE, "\\begin{document}", ""];
  lines.push(
    ...header(
      data.fullName?.trim() || "Your name",
      data.headline,
      contactLine([data.email, data.location], [
        ...(data.githubUrl ? [{ label: "GitHub", url: data.githubUrl }] : []),
        ...(data.portfolioUrl ? [{ label: "Portfolio", url: data.portfolioUrl }] : []),
      ]),
    ),
  );

  if (data.about) {
    lines.push("", "\\resumesection{Summary}", escapeLatex(data.about));
  }

  if (data.skills.length > 0) {
    lines.push("", "\\resumesection{Skills}", escapeLatex(data.skills.join(", ")));
  }

  if (data.experience.length > 0) {
    lines.push("", "\\resumesection{Experience}");
    for (const job of data.experience) {
      lines.push(
        `\\textbf{${escapeLatex(job.jobTitle)}} \\hfill ${escapeLatex(job.dates)}\\par`,
        `${escapeLatex([job.company, job.location].filter(Boolean).join(", "))}\\par`,
      );
      if (job.description) lines.push(`${escapeLatex(job.description)}\\par`);
      lines.push("");
    }
  }

  if (data.projects.length > 0) {
    lines.push("", "\\resumesection{Projects}", ...projectLines(data.projects));
  }

  if (data.education.length > 0) {
    lines.push("", "\\resumesection{Education}");
    for (const entry of data.education) {
      lines.push(
        `\\textbf{${escapeLatex(entry.institution)}} \\hfill ${escapeLatex(entry.dates)}\\par`,
      );
      if (entry.qualification) lines.push(`${escapeLatex(entry.qualification)}\\par`);
      if (entry.description) lines.push(`${escapeLatex(entry.description)}\\par`);
      lines.push("");
    }
  }

  lines.push("\\end{document}", "");
  return lines.join("\n");
}

export function buildPortfolioLatex(data: LatexPortfolioData): string {
  const lines: string[] = [PREAMBLE, "\\begin{document}", ""];
  const name = data.fullName?.trim() || (data.handle ? `@${data.handle}` : "Portfolio");
  lines.push(
    ...header(
      name,
      data.headline,
      contactLine([data.location, data.handle ? `/p/${data.handle}` : null], [
        ...(data.githubUrl ? [{ label: "GitHub", url: data.githubUrl }] : []),
        ...(data.portfolioUrl ? [{ label: "Website", url: data.portfolioUrl }] : []),
      ]),
    ),
  );

  if (data.about) lines.push("", "\\resumesection{About}", escapeLatex(data.about));
  if (data.skills.length > 0) {
    lines.push("", "\\resumesection{Skills}", escapeLatex(data.skills.join(", ")));
  }
  if (data.projects.length > 0) {
    lines.push("", "\\resumesection{Projects}", ...projectLines(data.projects));
  }
  if (data.evidence.length > 0) {
    lines.push("", "\\resumesection{Proof of work}");
    for (const item of data.evidence) {
      lines.push(`\\textbf{${escapeLatex(item.title)}} \\hfill ${escapeLatex(item.status)}\\par`);
      if (item.description) lines.push(`${escapeLatex(item.description)}\\par`);
      if (item.url && /^https?:\/\//i.test(item.url)) {
        lines.push(`\\href{${escapeUrl(item.url)}}{${escapeLatex(item.url)}}\\par`);
      }
      lines.push("");
    }
  }

  lines.push("\\end{document}", "");
  return lines.join("\n");
}

export type LatexPreviewBlock =
  | { type: "title"; text: string }
  | { type: "subtitle"; text: string; contact?: boolean }
  | { type: "section"; text: string }
  | { type: "paragraph"; text: string; boldPrefix?: string; right?: string }
  | { type: "bullet"; text: string };

function stripComments(source: string): string {
  return source
    .split("\n")
    .map((line) => {
      let result = "";
      for (let i = 0; i < line.length; i++) {
        if (line[i] === "%" && line[i - 1] !== "\\") break;
        result += line[i];
      }
      return result;
    })
    .join("\n");
}

function readGroup(source: string, start: number): { value: string; end: number } | null {
  if (source[start] !== "{") return null;
  let depth = 0;
  for (let i = start; i < source.length; i++) {
    const char = source[i];
    if (char === "\\") {
      i++;
      continue;
    }
    if (char === "{") depth++;
    if (char === "}") {
      depth--;
      if (depth === 0) return { value: source.slice(start + 1, i), end: i + 1 };
    }
  }
  return null;
}

/** Converts common LaTeX inline commands into plain text for the preview. */
export function latexInlineToText(input: string): string {
  let source = input;
  let output = "";
  while (source.length > 0) {
    if (source.startsWith("\\\\")) {
      output += " ";
      source = source.slice(2);
      continue;
    }
    if (source[0] === "\\" && /[&%$#_{}]/.test(source[1] ?? "")) {
      output += source[1];
      source = source.slice(2);
      continue;
    }
    const command = source.match(/^\\([a-zA-Z]+)\*?/);
    if (command) {
      const name = command[1] ?? "";
      let rest = source.slice(command[0].length);
      if (name === "textbackslash") {
        output += "\\";
        if (rest.startsWith("{}")) rest = rest.slice(2);
      } else if (name === "textasciitilde") {
        output += "~";
        if (rest.startsWith("{}")) rest = rest.slice(2);
      } else if (name === "textasciicircum") {
        output += "^";
        if (rest.startsWith("{}")) rest = rest.slice(2);
      } else if (name === "href") {
        const url = readGroup(rest, 0);
        const label = url ? readGroup(rest, url.end) : null;
        if (url && label) {
          output += latexInlineToText(label.value);
          rest = rest.slice(label.end);
        } else {
          output += "";
        }
      } else if (name === "hfill") {
        output += "    ";
      } else if (["begin", "end", "vspace", "hspace", "documentclass", "usepackage", "setlength", "pagestyle", "label"].includes(name)) {
        const skipped = rest.match(/^(\s*\[[^\]]*\])?\s*/)?.[0].length ?? 0;
        const actual = readGroup(rest, skipped);
        if (actual) rest = rest.slice(actual.end);
        if (name === "setlength") {
          const second = readGroup(rest, 0);
          if (second) rest = rest.slice(second.end);
        }
      } else {
        const optional = rest.match(/^\s*\[[^\]]*\]/);
        if (optional) rest = rest.slice(optional[0].length);
        const group = readGroup(rest.trimStart(), 0);
        if (group) {
          output += latexInlineToText(group.value);
          rest = rest.trimStart().slice(group.end);
        }
      }
      source = rest;
      continue;
    }
    const char = source[0] ?? "";
    if (char === "{" || char === "}") {
      source = source.slice(1);
      continue;
    }
    if (char === "~") {
      output += " ";
      source = source.slice(1);
      continue;
    }
    output += char === "&" ? " " : char;
    source = source.slice(1);
  }
  return output.replace(/[ \t]+/g, " ").replace(/---/g, "–").trim();
}

/**
 * Builds a readable preview from common resume LaTeX.
 * This is a layout preview of the source. It does not run a TeX compiler.
 */
/** Finds sample text that should be replaced before a resume is shared. */
export function findLatexPlaceholders(source: string): string[] {
  const found = new Set<string>();
  const patterns = [
    /your\.email@[\w.-]+/gi,
    /\+?\d{0,3}\s*X{4,}(?:\s*X{3,})?/g,
    /\[(?:Month Year|Company Name|Job Title|Your Name|University|Degree)[^\]]*\]/gi,
  ];
  for (const pattern of patterns) {
    for (const match of source.matchAll(pattern)) found.add(match[0]);
  }
  return [...found];
}

export function previewLatex(source: string): LatexPreviewBlock[] {
  let body = stripComments(source);
  const begin = body.indexOf("\\begin{document}");
  if (begin >= 0) body = body.slice(begin + "\\begin{document}".length);
  const end = body.indexOf("\\end{document}");
  if (end >= 0) body = body.slice(0, end);

  body = body
    .replace(/\\begin\{(center|itemize|enumerate|document)\}/g, "\n")
    .replace(/\\end\{(center|itemize|enumerate|document)\}/g, "\n")
    .replace(/\\textbar\{\}/g, " | ")
    .replace(/\\\\(\[[^\]]*\])?/g, "\n");

  const blocks: LatexPreviewBlock[] = [];
  let titleSeen = false;
  let inHeader = true;

  for (const rawLine of body.split("\n")) {
    const line = rawLine.trim();
    if (!line) continue;

    const section = line.match(/^\\(?:resumesection|section\*?|subsection\*?)\{/);
    if (section) {
      const group = readGroup(line, section[0].length - 1);
      if (group) {
        blocks.push({ type: "section", text: latexInlineToText(group.value) });
        inHeader = false;
        const remainder = latexInlineToText(line.slice(group.end));
        if (remainder) blocks.push({ type: "paragraph", text: remainder });
        continue;
      }
    }

    if (line.startsWith("\\item")) {
      const text = latexInlineToText(line.replace(/^\\item(\[[^\]]*\])?/, ""));
      if (text) blocks.push({ type: "bullet", text });
      continue;
    }

    if (/^\\(vspace|hspace|rule|newcommand|renewcommand|setlength)\b/.test(line)) continue;

    const fill = line.split("\\hfill");
    const firstPart = fill[0] ?? "";
    const text = latexInlineToText(firstPart);
    const right = fill.length > 1 ? latexInlineToText(fill.slice(1).join(" ")) : undefined;
    if (!text && !right) continue;

    if (inHeader && !titleSeen && text) {
      blocks.push({ type: "title", text });
      titleSeen = true;
      if (right) blocks.push({ type: "subtitle", text: right });
      continue;
    }
    if (inHeader && titleSeen) {
      const headerText = [text, right].filter(Boolean).join(" ").replace(/^\|\s*/, "").replace(/\s*\|$/, "").trim();
      if (headerText && headerText !== "|") {
        const previous = blocks[blocks.length - 1];
        if (previous?.type === "subtitle" && previous.contact) {
          previous.text = `${previous.text}  |  ${headerText}`;
        } else if (blocks.filter((block) => block.type === "subtitle").length === 0) {
          blocks.push({ type: "subtitle", text: headerText });
        } else {
          blocks.push({ type: "subtitle", text: headerText, contact: true });
        }
      }
      continue;
    }

    const bold = firstPart.match(/^\s*\\(?:textbf|bfseries)\s*\{/);
    if (bold) {
      const group = readGroup(firstPart, bold[0].length - 1);
      if (group) {
        const rest = latexInlineToText(firstPart.slice(group.end)).replace(/^[–-]\s*/, "");
        blocks.push({
          type: "paragraph",
          boldPrefix: latexInlineToText(group.value),
          text: rest,
          right,
        });
        continue;
      }
    }

    blocks.push({ type: "paragraph", text, right });
  }

  return blocks;
}
