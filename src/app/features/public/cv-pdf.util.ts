export type CvPdfLine =
  | string
  | {
      text: string;
      href?: string;
    };

export type CvPdfSection = {
  title: string;
  lines: CvPdfLine[];
};

export type CvPdfDocument = {
  fileName: string;
  title: string;
  subtitle?: string;
  sections: CvPdfSection[];
};

type PageLinkAnnotation = {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  href: string;
};

type PageLayout = {
  commands: string[];
  annotations: PageLinkAnnotation[];
};

type NormalizedLine = {
  text: string;
  href?: string;
};

const PAGE_WIDTH = 595;
const PAGE_HEIGHT = 842;
const MARGIN_LEFT = 48;
const MARGIN_RIGHT = 48;
const MARGIN_TOP = 52;
const MARGIN_BOTTOM = 52;

const FONT_SIZE_TITLE = 22;
const FONT_SIZE_SUBTITLE = 12;
const FONT_SIZE_HEADING = 13;
const FONT_SIZE_BODY = 11;

const LINE_HEIGHT_TITLE = 28;
const LINE_HEIGHT_SUBTITLE = 16;
const LINE_HEIGHT_HEADING = 18;
const LINE_HEIGHT_BODY = 15;

const PDF_FONT_REGULAR = "F1";
const PDF_FONT_BOLD = "F2";

const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_LEFT - MARGIN_RIGHT;

const byteLength = (value: string): number => new TextEncoder().encode(value).length;

const cleanText = (value: string): string =>
  (value || "")
    .normalize("NFKD")
    .replace(/[^\x20-\x7E]/g, "")
    .replace(/\s+/g, " ")
    .trim();

const toNormalizedLine = (value: CvPdfLine): NormalizedLine => {
  if (typeof value === "string") {
    return { text: cleanText(value) };
  }
  return {
    text: cleanText(value?.text || ""),
    href: cleanText(value?.href || "") || undefined
  };
};

const escapePdfText = (value: string): string =>
  value
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");

const estimateTextWidth = (text: string, fontSize: number, isBold: boolean): number => {
  const factor = isBold ? 0.56 : 0.53;
  return text.length * fontSize * factor;
};

const wrapTextByWidth = (text: string, maxWidth: number, fontSize: number, isBold: boolean): string[] => {
  const normalized = cleanText(text);
  if (!normalized) return [""];

  const words = normalized.split(" ");
  const lines: string[] = [];
  let current = "";

  const pushCurrent = () => {
    if (current) lines.push(current);
    current = "";
  };

  for (const word of words) {
    if (!word) continue;

    const candidate = current ? `${current} ${word}` : word;
    if (estimateTextWidth(candidate, fontSize, isBold) <= maxWidth) {
      current = candidate;
      continue;
    }

    if (current) {
      pushCurrent();
    }

    if (estimateTextWidth(word, fontSize, isBold) <= maxWidth) {
      current = word;
      continue;
    }

    const charsPerLine = Math.max(4, Math.floor(maxWidth / (fontSize * (isBold ? 0.58 : 0.55))));
    let rest = word;
    while (rest.length > charsPerLine) {
      lines.push(`${rest.slice(0, charsPerLine - 1)}-`);
      rest = rest.slice(charsPerLine - 1);
    }
    current = rest;
  }

  if (current) lines.push(current);
  return lines.length ? lines : [""];
};

const createPage = (): PageLayout => ({
  commands: [],
  annotations: []
});

const addText = (
  page: PageLayout,
  x: number,
  y: number,
  text: string,
  font: typeof PDF_FONT_REGULAR | typeof PDF_FONT_BOLD,
  size: number,
  href?: string
): void => {
  const safeText = cleanText(text);
  if (!safeText) return;

  page.commands.push("BT");
  page.commands.push(`/${font} ${size} Tf`);
  page.commands.push(`1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm`);
  page.commands.push(`(${escapePdfText(safeText)}) Tj`);
  page.commands.push("ET");

  if (href) {
    const width = Math.min(estimateTextWidth(safeText, size, font === PDF_FONT_BOLD), CONTENT_WIDTH);
    page.annotations.push({
      x1: x,
      y1: y - 2,
      x2: x + width,
      y2: y + size,
      href
    });
  }
};

const buildPages = (doc: CvPdfDocument): PageLayout[] => {
  const pages: PageLayout[] = [createPage()];
  let page = pages[0];
  let y = PAGE_HEIGHT - MARGIN_TOP;

  const ensureSpace = (lineHeight: number) => {
    if (y - lineHeight < MARGIN_BOTTOM) {
      page = createPage();
      pages.push(page);
      y = PAGE_HEIGHT - MARGIN_TOP;
    }
  };

  const addWrappedBodyLines = (inputLine: NormalizedLine, indent = 0): void => {
    const maxWidth = CONTENT_WIDTH - indent;
    const chunks = wrapTextByWidth(inputLine.text, maxWidth, FONT_SIZE_BODY, false);
    chunks.forEach((chunk, idx) => {
      ensureSpace(LINE_HEIGHT_BODY);
      addText(page, MARGIN_LEFT + indent, y, chunk, PDF_FONT_REGULAR, FONT_SIZE_BODY, idx === 0 ? inputLine.href : undefined);
      y -= LINE_HEIGHT_BODY;
    });
  };

  ensureSpace(LINE_HEIGHT_TITLE);
  addText(page, MARGIN_LEFT, y, doc.title, PDF_FONT_BOLD, FONT_SIZE_TITLE);
  y -= LINE_HEIGHT_TITLE;

  if (cleanText(doc.subtitle || "")) {
    ensureSpace(LINE_HEIGHT_SUBTITLE);
    addText(page, MARGIN_LEFT, y, doc.subtitle || "", PDF_FONT_REGULAR, FONT_SIZE_SUBTITLE);
    y -= LINE_HEIGHT_SUBTITLE;
  }

  y -= 6;

  for (const section of doc.sections || []) {
    const heading = cleanText(section.title || "");
    if (!heading) continue;

    ensureSpace(LINE_HEIGHT_HEADING + 4);
    y -= 4;
    addText(page, MARGIN_LEFT, y, heading.toUpperCase(), PDF_FONT_BOLD, FONT_SIZE_HEADING);
    y -= LINE_HEIGHT_HEADING;

    for (const rawLine of section.lines || []) {
      const line = toNormalizedLine(rawLine);
      if (!line.text) continue;

      if (line.text.startsWith("- ")) {
        const bullet = { ...line, text: line.text.slice(2).trim() };
        addWrappedBodyLines({ text: `- ${bullet.text}`, href: bullet.href }, 8);
      } else {
        addWrappedBodyLines(line);
      }
    }

    y -= 4;
  }

  return pages;
};

const buildPdf = (pages: PageLayout[]): Uint8Array => {
  const objectById = new Map<number, string>();
  let nextId = 1;

  const catalogId = nextId++;
  const pagesId = nextId++;
  const regularFontId = nextId++;
  const boldFontId = nextId++;

  const pageIds: number[] = [];
  const contentIds: number[] = [];
  const pageAnnotationIds = new Map<number, number[]>();

  for (let i = 0; i < pages.length; i += 1) {
    const contentId = nextId++;
    contentIds.push(contentId);

    const annotationIds: number[] = [];
    for (let a = 0; a < pages[i].annotations.length; a += 1) {
      annotationIds.push(nextId++);
    }

    const pageId = nextId++;
    pageIds.push(pageId);
    pageAnnotationIds.set(i, annotationIds);
  }

  objectById.set(catalogId, `<< /Type /Catalog /Pages ${pagesId} 0 R >>`);
  objectById.set(regularFontId, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  objectById.set(boldFontId, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>");

  pages.forEach((page, pageIndex) => {
    const contentId = contentIds[pageIndex];
    const pageId = pageIds[pageIndex];
    const annIds = pageAnnotationIds.get(pageIndex) || [];
    const stream = page.commands.join("\n");

    objectById.set(contentId, `<< /Length ${byteLength(stream)} >>\nstream\n${stream}\nendstream`);

    const annRef = annIds.length ? `/Annots [${annIds.map((id) => `${id} 0 R`).join(" ")}] ` : "";
    objectById.set(
      pageId,
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] ` +
        `/Resources << /Font << /${PDF_FONT_REGULAR} ${regularFontId} 0 R /${PDF_FONT_BOLD} ${boldFontId} 0 R >> >> ` +
        `${annRef}/Contents ${contentId} 0 R >>`
    );

    annIds.forEach((annId, index) => {
      const annotation = page.annotations[index];
      const escapedUri = escapePdfText(cleanText(annotation.href));
      objectById.set(
        annId,
        `<< /Type /Annot /Subtype /Link /Rect [${annotation.x1.toFixed(2)} ${annotation.y1.toFixed(2)} ${annotation.x2.toFixed(2)} ${annotation.y2.toFixed(2)}] /Border [0 0 0] /A << /S /URI /URI (${escapedUri}) >> >>`
      );
    });
  });

  objectById.set(
    pagesId,
    `<< /Type /Pages /Count ${pageIds.length} /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] >>`
  );

  const maxId = nextId - 1;
  const offsets: number[] = new Array(maxId + 1).fill(0);
  let pdf = "%PDF-1.4\n";

  for (let id = 1; id <= maxId; id += 1) {
    offsets[id] = byteLength(pdf);
    const object = objectById.get(id) || "";
    pdf += `${id} 0 obj\n${object}\nendobj\n`;
  }

  const xrefOffset = byteLength(pdf);
  pdf += `xref\n0 ${maxId + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let id = 1; id <= maxId; id += 1) {
    pdf += `${String(offsets[id]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${maxId + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  return new TextEncoder().encode(pdf);
};

const safeFileName = (name: string): string => {
  const cleaned = cleanText(name)
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  const base = cleaned || "cv";
  return /\.pdf$/i.test(base) ? base : `${base}.pdf`;
};

export const downloadCvPdfDocument = (doc: CvPdfDocument): void => {
  const pages = buildPages(doc);
  const bytes = buildPdf(pages);
  const blob = new Blob([bytes], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);

  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = safeFileName(doc.fileName);
  anchor.rel = "noopener noreferrer";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
};
