import { describe, expect, it } from "vitest";
import {
  detectResumeType,
  RESUME_MIME_DOCX,
  RESUME_MIME_PDF,
  sanitizeFilename,
} from "@/lib/resumes/file";

describe("resume file detection", () => {
  it("accepts a valid PDF signature", () => {
    const pdf = new TextEncoder().encode("%PDF-1.7\n%sample");
    expect(detectResumeType(pdf)).toBe(RESUME_MIME_PDF);
  });

  it("accepts a valid DOCX signature with OpenXML markers", () => {
    const header = new Uint8Array([0x50, 0x4b, 0x03, 0x04]);
    const body = new TextEncoder().encode("...[Content_Types].xml...word/document.xml...");
    const docx = new Uint8Array(header.length + body.length);
    docx.set(header, 0);
    docx.set(body, header.length);
    expect(detectResumeType(docx)).toBe(RESUME_MIME_DOCX);
  });

  it("rejects a Windows PE executable renamed to .pdf", () => {
    const exe = new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00]);
    expect(detectResumeType(exe)).toBeNull();
  });

  it("rejects a plain ZIP archive without DOCX markers", () => {
    const zip = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x00, 0x00]);
    expect(detectResumeType(zip)).toBeNull();
  });

  it("sanitizes filenames by stripping directory segments and control characters", () => {
    expect(sanitizeFilename("C:\\Users\\test\\my\u0000resume.pdf")).toBe("myresume.pdf");
    expect(sanitizeFilename("../../etc/passwd")).toBe("passwd");
  });
});
