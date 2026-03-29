import { en } from "@/i18n/messages/en";
import type { MessageKey } from "@/i18n/messages/zh";
import { zh } from "@/i18n/messages/zh";
import type { Locale } from "@/i18n/types";
import mammoth from "mammoth";

function tr(locale: Locale, key: MessageKey): string {
  return locale === "en" ? en[key] : zh[key];
}

function normalizeWhitespace(s: string): string {
  return s
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function extractPdfPlainText(buffer: ArrayBuffer): Promise<string | null> {
  try {
    const pdfjs = await import("pdfjs-dist");
    if (typeof window !== "undefined") {
      pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;
    }
    const loadingTask = pdfjs.getDocument({ data: buffer });
    const pdf = await loadingTask.promise;
    const parts: string[] = [];
    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);
      const tc = await page.getTextContent();
      const line = tc.items
        .map((item) => {
          if (item && typeof item === "object" && "str" in item) {
            return String((item as { str: string }).str);
          }
          return "";
        })
        .join("");
      parts.push(line);
    }
    const t = normalizeWhitespace(parts.join("\n\n"));
    return t.length > 0 ? t : null;
  } catch {
    return null;
  }
}

export async function extractPlainTextForPublic(
  file: File,
  locale: Locale,
): Promise<string> {
  const name = file.name.toLowerCase();
  const type = file.type;

  if (type.startsWith("image/")) {
    return tr(locale, "media_image_placeholder");
  }

  if (
    name.endsWith(".docx") ||
    type ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    try {
      const result = await mammoth.extractRawText({
        arrayBuffer: await file.arrayBuffer(),
      });
      const text = normalizeWhitespace(result.value);
      return text.length > 0
        ? text
        : tr(locale, "media_docx_empty");
    } catch {
      return tr(locale, "media_docx_fail");
    }
  }

  if (
    name.endsWith(".txt") ||
    name.endsWith(".md") ||
    name.endsWith(".csv") ||
    name.endsWith(".json") ||
    type.startsWith("text/")
  ) {
    const buf = new Uint8Array(await file.arrayBuffer());
    const t = new TextDecoder("utf-8", { fatal: false }).decode(buf);
    return normalizeWhitespace(t) || tr(locale, "media_txt_empty");
  }

  if (name.endsWith(".html") || name.endsWith(".htm") || type === "text/html") {
    const html = new TextDecoder("utf-8", { fatal: false }).decode(
      new Uint8Array(await file.arrayBuffer()),
    );
    const doc = new DOMParser().parseFromString(html, "text/html");
    return (
      normalizeWhitespace(doc.body?.textContent ?? "") ||
      tr(locale, "media_html_empty")
    );
  }

  if (name.endsWith(".pdf") || type === "application/pdf") {
    const extracted = await extractPdfPlainText(await file.arrayBuffer());
    if (extracted) return extracted;
    return tr(locale, "media_pdf_fail");
  }

  return tr(locale, "media_generic_fail");
}
