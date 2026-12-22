import { z } from "zod";
import { LATEX_MAX_CHARS } from "@/lib/latex/document";
import { checkLatexSyntax } from "@/lib/latex/templates";

export const latexDocumentSchema = z.object({
  kind: z.enum(["resume", "portfolio"]),
  source: z
    .string()
    .min(1, "Enter LaTeX code before saving.")
    .max(LATEX_MAX_CHARS, "LaTeX code must be 100,000 characters or fewer.")
    .refine((value) => value.trim().length > 0, "Enter LaTeX code before saving.")
    .refine((value) => !value.includes("\u0000"), "LaTeX code contains an unsupported character.")
    .refine((value) => checkLatexSyntax(value).length === 0, {
      error: (issue) => checkLatexSyntax(String(issue.input)).join(" "),
    }),
});
