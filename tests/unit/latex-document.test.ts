import { describe, expect, it } from "vitest";
import {
  buildPortfolioLatex,
  buildResumeLatex,
  escapeLatex,
  findLatexPlaceholders,
  previewLatex,
} from "@/lib/latex/document";
import { latexDocumentSchema } from "@/lib/validations/latex";

describe("LaTeX documents", () => {
  it("escapes LaTeX special characters", () => {
    expect(escapeLatex("R&D 50% #1_a {x} $5")).toBe("R\\&D 50\\% \\#1\\_a \\{x\\} \\$5");
  });

  it("builds a resume from saved profile details", () => {
    const source = buildResumeLatex({
      fullName: "Asha Rao",
      headline: "Backend Engineer",
      email: "asha@example.com",
      location: "Hyderabad",
      about: "Builds APIs.",
      githubUrl: "https://github.com/asha",
      portfolioUrl: null,
      skills: ["Python", "PostgreSQL"],
      experience: [
        {
          jobTitle: "Engineer",
          company: "Example Co",
          location: null,
          dates: "Jan 2024 – Present",
          description: "Maintained services.",
        },
      ],
      education: [],
      projects: [],
    });

    expect(source).toContain("\\begin{document}");
    expect(source).toContain("Asha Rao");
    expect(source).toContain("\\resumesection{Skills}");
    expect(source).toContain("Python, PostgreSQL");
    expect(source).toContain("Example Co");
    expect(source).not.toContain("\\resumesection{Education}");

    const preview = previewLatex(source);
    expect(preview[0]).toEqual({ type: "title", text: "Asha Rao" });
    expect(preview).toContainEqual({ type: "section", text: "Experience" });
    expect(preview.some((block) => "text" in block && block.text.includes("Backend Engineer"))).toBe(true);
    expect(preview.some((block) => "boldPrefix" in block && block.boldPrefix === "Engineer")).toBe(true);
  });

  it("builds portfolio LaTeX without adding hidden sections", () => {
    const source = buildPortfolioLatex({
      handle: "asha-rao",
      fullName: "Asha Rao",
      headline: null,
      location: null,
      about: null,
      githubUrl: null,
      portfolioUrl: null,
      skills: [],
      projects: [
        {
          title: "Inventory API",
          role: null,
          description: "Public project",
          technologies: ["Python"],
          links: [],
        },
      ],
      evidence: [],
    });
    expect(source).toContain("Inventory API");
    expect(source).not.toContain("\\resumesection{About}");
    expect(source).toContain("/p/asha-rao");
  });

  it("keeps header contact details together on centered lines", () => {
    const source = String.raw`\documentclass{article}
\begin{document}
\begin{center}
{\LARGE\bfseries Sadanand Konapur}\\
Software Developer\\
your.email@gmail.com\\
\textbar{}\\
+91 XXXXX XXXXX\\
\textbar{}\\
GitHub
\end{center}
\section{Professional Summary}
Summary text
\end{document}`;
    const blocks = previewLatex(source);
    expect(blocks[0]).toEqual({ type: "title", text: "Sadanand Konapur" });
    const contact = blocks.find((block) => block.type === "subtitle" && block.contact);
    expect(contact && "text" in contact ? contact.text : "").toContain("your.email@gmail.com");
    expect(contact && "text" in contact ? contact.text : "").toContain("GitHub");
    expect(blocks.some((block) => "text" in block && block.text === "|")).toBe(false);
    expect(findLatexPlaceholders(source)).toEqual(
      expect.arrayContaining(["your.email@gmail.com", "+91 XXXXX XXXXX"]),
    );
  });

  it("rejects empty LaTeX code", () => {
    expect(latexDocumentSchema.safeParse({ kind: "resume", source: "   " }).success).toBe(false);
    expect(
      latexDocumentSchema.safeParse({
        kind: "portfolio",
        source: "\\documentclass{article}\n\\begin{document}\nPortfolio\n\\end{document}",
      }).success,
    ).toBe(true);
  });
});
