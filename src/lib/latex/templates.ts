import { PREAMBLE_CLASSIC } from "./preambles";


export type LatexTemplateId = "classic" | "modern" | "compact";

export const LATEX_TEMPLATES: Array<{
  id: LatexTemplateId;
  name: string;
  description: string;
  preamble: string;
}> = [
  {
    id: "classic",
    name: "Classic",
    description: "Serif text with a line under each section heading.",
    preamble: PREAMBLE_CLASSIC,
  },
  {
    id: "modern",
    name: "Modern",
    description: "Sans-serif text with deep green section headings.",
    preamble: String.raw`\documentclass[11pt,a4paper]{article}
\usepackage[margin=0.75in]{geometry}
\usepackage[T1]{fontenc}
\usepackage{lmodern}
\usepackage[hidelinks]{hyperref}
\usepackage{enumitem}
\usepackage{xcolor}
\definecolor{sectioncolor}{HTML}{0F3D3A}
\renewcommand{\familydefault}{\sfdefault}
\setlist[itemize]{leftmargin=1.2em,itemsep=2pt,topsep=2pt}
\setlength{\parindent}{0pt}
\setlength{\parskip}{4pt}
\pagestyle{empty}

\newcommand{\resumesection}[1]{%
  \vspace{8pt}
  {\large\bfseries\color{sectioncolor} #1}\par
  \vspace{-4pt}{\color{sectioncolor}\rule{\linewidth}{0.8pt}}\par
  \vspace{2pt}
}
`,
  },
  {
    id: "compact",
    name: "Compact",
    description: "Smaller text and narrower margins, for a one-page resume.",
    preamble: String.raw`\documentclass[10pt,a4paper]{article}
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
`,
  },
];

/** Replaces the layout commands before \begin{document}, keeping the document content. */
export function applyLatexTemplate(source: string, templateId: LatexTemplateId): string {
  const template = LATEX_TEMPLATES.find((item) => item.id === templateId);
  const preamble = template?.preamble ?? PREAMBLE_CLASSIC;
  const marker = "\\begin{document}";
  const index = source.indexOf(marker);
  if (index < 0) {
    return `${preamble}\n${marker}\n${source.trim()}\n\\end{document}\n`;
  }
  return `${preamble}\n${source.slice(index)}`;
}

function stripComments(source: string): string {
  return source
    .split("\n")
    .map((line) => {
      let result = "";
      for (let i = 0; i < line.length; i++) {
        if (line[i] === "%" && (i === 0 || line[i - 1] !== "\\")) break;
        result += line[i];
      }
      return result;
    })
    .join("\n");
}

/** Returns problems that would stop common LaTeX compilers, or an empty list. */
export function checkLatexSyntax(source: string): string[] {
  const problems: string[] = [];
  const text = stripComments(source);

  if (!text.includes("\\documentclass")) problems.push("Add \\documentclass at the start.");
  if (!text.includes("\\begin{document}")) problems.push("Add \\begin{document}.");
  if (!text.includes("\\end{document}")) problems.push("Add \\end{document}.");

  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === "\\") {
      i++;
      continue;
    }
    if (text[i] === "{") depth++;
    if (text[i] === "}") {
      depth--;
      if (depth < 0) {
        problems.push("There is a closing brace } without a matching opening brace {.");
        depth = 0;
        break;
      }
    }
  }
  if (depth > 0) problems.push("There is an opening brace { without a matching closing brace }.");

  const stack: string[] = [];
  const environment = /\\(begin|end)\{([^}]+)\}/g;
  let match: RegExpExecArray | null;
  while ((match = environment.exec(text)) !== null) {
    const name = match[2] ?? "";
    if (match[1] === "begin") {
      stack.push(name);
    } else {
      const opened = stack.pop();
      if (opened !== name) {
        problems.push(`\\end{${name}} does not match ${opened ? `\\begin{${opened}}` : "an opening environment"}.`);
        break;
      }
    }
  }
  if (stack.length > 0 && !problems.some((problem) => problem.includes("does not match"))) {
    problems.push(`\\begin{${stack[stack.length - 1]}} is missing its \\end.`);
  }

  return problems;
}
