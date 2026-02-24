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
  theme?: "light" | "dark";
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

type PdfColor = [number, number, number];

type PdfPalette = {
  textPrimary: PdfColor;
  textMuted: PdfColor;
  textOnHeader: PdfColor;
  subtitleOnHeader: PdfColor;
  textLink: PdfColor;
  surfaceHeader: PdfColor;
  surfaceSection: PdfColor;
  borderSection: PdfColor;
  divider: PdfColor;
  headingText: PdfColor;
  chromeTop: PdfColor;
  chromeBottom: PdfColor;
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

const PDF_LIGHT_PALETTE: PdfPalette = {
  textPrimary: [0.067, 0.067, 0.067],
  textMuted: [0.227, 0.227, 0.227],
  textOnHeader: [0.99, 0.99, 1],
  subtitleOnHeader: [0.98, 0.93, 0.97],
  textLink: [0.965, 0.447, 0.647],
  surfaceHeader: [0.965, 0.447, 0.647],
  surfaceSection: [1, 0.961, 0.973],
  borderSection: [0.953, 0.827, 0.875],
  divider: [0.965, 0.886, 0.922],
  headingText: [0.431, 0.141, 0.325],
  chromeTop: [0.965, 0.447, 0.647],
  chromeBottom: [1, 0.961, 0.973]
};

const PDF_DARK_PALETTE: PdfPalette = {
  textPrimary: [0.859, 0.91, 1],
  textMuted: [0.557, 0.671, 0.816],
  textOnHeader: [0.96, 0.98, 1],
  subtitleOnHeader: [0.83, 0.9, 0.98],
  textLink: [0.282, 0.733, 0.706],
  surfaceHeader: [0.09, 0.2, 0.33],
  surfaceSection: [0.102, 0.145, 0.231],
  borderSection: [0.122, 0.192, 0.294],
  divider: [0.18, 0.267, 0.404],
  headingText: [0.859, 0.91, 1],
  chromeTop: [0.09, 0.2, 0.33],
  chromeBottom: [0.102, 0.145, 0.231]
};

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

const clamp01 = (value: number): number => Math.max(0, Math.min(1, value));

const fromRgb255 = (value: number): number => clamp01(value / 255);

const blendColors = (base: PdfColor, overlay: PdfColor, ratio: number): PdfColor => {
  const clamped = clamp01(ratio);
  const inv = 1 - clamped;
  return [
    clamp01(base[0] * inv + overlay[0] * clamped),
    clamp01(base[1] * inv + overlay[1] * clamped),
    clamp01(base[2] * inv + overlay[2] * clamped)
  ];
};

const colorLuminance = (color: PdfColor): number =>
  0.2126 * color[0] + 0.7152 * color[1] + 0.0722 * color[2];

const parseCssColor = (rawValue: string): PdfColor | null => {
  const value = (rawValue || "").trim();
  if (!value) return null;

  const hex = value.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hex) {
    const chars = hex[1];
    if (chars.length === 3) {
      const r = parseInt(`${chars[0]}${chars[0]}`, 16);
      const g = parseInt(`${chars[1]}${chars[1]}`, 16);
      const b = parseInt(`${chars[2]}${chars[2]}`, 16);
      return [fromRgb255(r), fromRgb255(g), fromRgb255(b)];
    }
    const r = parseInt(chars.slice(0, 2), 16);
    const g = parseInt(chars.slice(2, 4), 16);
    const b = parseInt(chars.slice(4, 6), 16);
    return [fromRgb255(r), fromRgb255(g), fromRgb255(b)];
  }

  const rgb = value.match(
    /^rgba?\(\s*([+-]?\d*\.?\d+)\s*,\s*([+-]?\d*\.?\d+)\s*,\s*([+-]?\d*\.?\d+)(?:\s*,\s*[+-]?\d*\.?\d+)?\s*\)$/i
  );
  if (rgb) {
    return [
      fromRgb255(Number(rgb[1])),
      fromRgb255(Number(rgb[2])),
      fromRgb255(Number(rgb[3]))
    ];
  }

  return null;
};

const readCssColorVar = (
  styles: CSSStyleDeclaration,
  variableName: string,
  fallback: PdfColor
): PdfColor => {
  const parsed = parseCssColor(styles.getPropertyValue(variableName));
  return parsed || fallback;
};

const resolveRuntimeTheme = (doc: CvPdfDocument): "light" | "dark" => {
  if (doc.theme === "light" || doc.theme === "dark") return doc.theme;

  if (typeof document !== "undefined") {
    const current = document.documentElement?.dataset?.["theme"];
    if (current === "light" || current === "dark") return current;
  }

  if (typeof window !== "undefined" && "matchMedia" in window) {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  return "dark";
};

const resolvePalette = (doc: CvPdfDocument): PdfPalette => {
  const theme = resolveRuntimeTheme(doc);
  const fallback = theme === "light" ? PDF_LIGHT_PALETTE : PDF_DARK_PALETTE;

  if (typeof window === "undefined" || typeof document === "undefined") return fallback;

  try {
    const styles = window.getComputedStyle(document.documentElement);
    const textPrimary = readCssColorVar(styles, "--text", fallback.textPrimary);
    const textMuted = readCssColorVar(styles, "--muted", fallback.textMuted);
    const textLink = readCssColorVar(styles, "--link", fallback.textLink);
    const surfaceHeader = readCssColorVar(styles, "--btn-grad-start", fallback.surfaceHeader);
    const surfaceSection = readCssColorVar(styles, "--surface-2", fallback.surfaceSection);
    const borderSection = readCssColorVar(styles, "--border", fallback.borderSection);
    const headingText = readCssColorVar(styles, "--text", fallback.headingText);

    const useDarkTextOnHeader = colorLuminance(surfaceHeader) >= 0.56;
    const textOnHeader = useDarkTextOnHeader ? ([0.08, 0.1, 0.16] as PdfColor) : ([0.96, 0.98, 1] as PdfColor);
    const subtitleOnHeader = blendColors(textOnHeader, surfaceHeader, useDarkTextOnHeader ? 0.3 : 0.45);
    const divider = blendColors(borderSection, surfaceSection, 0.45);

    return {
      textPrimary,
      textMuted,
      textOnHeader,
      subtitleOnHeader,
      textLink,
      surfaceHeader,
      surfaceSection,
      borderSection,
      divider,
      headingText,
      chromeTop: surfaceHeader,
      chromeBottom: surfaceSection
    };
  } catch {
    return fallback;
  }
};

const colorOps = (color: PdfColor, mode: "fill" | "stroke"): string =>
  `${clamp01(color[0]).toFixed(3)} ${clamp01(color[1]).toFixed(3)} ${clamp01(color[2]).toFixed(3)} ${mode === "fill" ? "rg" : "RG"}`;

const addFillRect = (
  page: PageLayout,
  x: number,
  y: number,
  width: number,
  height: number,
  fill: PdfColor
): void => {
  if (width <= 0 || height <= 0) return;
  page.commands.push(colorOps(fill, "fill"));
  page.commands.push(`${x.toFixed(2)} ${y.toFixed(2)} ${width.toFixed(2)} ${height.toFixed(2)} re f`);
};

const addStrokeRect = (
  page: PageLayout,
  x: number,
  y: number,
  width: number,
  height: number,
  stroke: PdfColor,
  lineWidth = 1
): void => {
  if (width <= 0 || height <= 0) return;
  page.commands.push(colorOps(stroke, "stroke"));
  page.commands.push(`${lineWidth.toFixed(2)} w`);
  page.commands.push(`${x.toFixed(2)} ${y.toFixed(2)} ${width.toFixed(2)} ${height.toFixed(2)} re S`);
};

const addHorizontalLine = (
  page: PageLayout,
  x1: number,
  x2: number,
  y: number,
  stroke: PdfColor,
  lineWidth = 1
): void => {
  if (x2 <= x1) return;
  page.commands.push(colorOps(stroke, "stroke"));
  page.commands.push(`${lineWidth.toFixed(2)} w`);
  page.commands.push(`${x1.toFixed(2)} ${y.toFixed(2)} m ${x2.toFixed(2)} ${y.toFixed(2)} l S`);
};

const addText = (
  page: PageLayout,
  x: number,
  y: number,
  text: string,
  font: typeof PDF_FONT_REGULAR | typeof PDF_FONT_BOLD,
  size: number,
  href?: string,
  color: PdfColor = PDF_DARK_PALETTE.textPrimary,
  linkUnderlineColor: PdfColor = color
): void => {
  const safeText = cleanText(text);
  if (!safeText) return;

  page.commands.push(colorOps(color, "fill"));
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
    addHorizontalLine(page, x, x + width, y - 1, linkUnderlineColor, 0.8);
  }
};

const buildPages = (doc: CvPdfDocument): PageLayout[] => {
  const palette = resolvePalette(doc);
  const pages: PageLayout[] = [createPage()];
  let page = pages[0];
  let y = PAGE_HEIGHT - MARGIN_TOP;

  const drawPageChrome = (currentPage: PageLayout): void => {
    // subtle brand rails at top/bottom so exported PDF matches app identity
    addFillRect(currentPage, 0, PAGE_HEIGHT - 12, PAGE_WIDTH, 12, palette.chromeTop);
    addFillRect(currentPage, 0, 0, PAGE_WIDTH, 8, palette.chromeBottom);
  };

  drawPageChrome(page);

  const ensureSpace = (lineHeight: number) => {
    if (y - lineHeight < MARGIN_BOTTOM) {
      page = createPage();
      pages.push(page);
      drawPageChrome(page);
      y = PAGE_HEIGHT - MARGIN_TOP;
    }
  };

  const addWrappedBodyLines = (inputLine: NormalizedLine, indent = 0): void => {
    const maxWidth = CONTENT_WIDTH - indent;
    const chunks = wrapTextByWidth(inputLine.text, maxWidth, FONT_SIZE_BODY, false);
    chunks.forEach((chunk, idx) => {
      ensureSpace(LINE_HEIGHT_BODY);
      const isLink = Boolean(idx === 0 && inputLine.href);
      addText(
        page,
        MARGIN_LEFT + indent,
        y,
        chunk,
        PDF_FONT_REGULAR,
        FONT_SIZE_BODY,
        idx === 0 ? inputLine.href : undefined,
        isLink ? palette.textLink : palette.textPrimary,
        palette.textLink
      );
      y -= LINE_HEIGHT_BODY;
    });
  };

  const hasSubtitle = Boolean(cleanText(doc.subtitle || ""));
  const headerTop = PAGE_HEIGHT - MARGIN_TOP + 10;
  const headerHeight = hasSubtitle ? 82 : 62;
  const headerX = MARGIN_LEFT - 8;
  const headerWidth = CONTENT_WIDTH + 16;
  const headerBottom = headerTop - headerHeight;
  addFillRect(page, headerX, headerBottom, headerWidth, headerHeight, palette.surfaceHeader);
  addStrokeRect(page, headerX, headerBottom, headerWidth, headerHeight, palette.borderSection, 1);

  const titleLines = wrapTextByWidth(doc.title, CONTENT_WIDTH - 20, FONT_SIZE_TITLE, true);
  let titleY = headerTop - 34;
  titleLines.slice(0, 2).forEach((line) => {
    addText(page, MARGIN_LEFT + 6, titleY, line, PDF_FONT_BOLD, FONT_SIZE_TITLE, undefined, palette.textOnHeader);
    titleY -= LINE_HEIGHT_TITLE;
  });

  if (hasSubtitle) {
    const subtitleLines = wrapTextByWidth(doc.subtitle || "", CONTENT_WIDTH - 20, FONT_SIZE_SUBTITLE, false);
    let subtitleY = headerBottom + 14;
    subtitleLines.slice(0, 2).forEach((line) => {
      addText(
        page,
        MARGIN_LEFT + 6,
        subtitleY,
        line,
        PDF_FONT_REGULAR,
        FONT_SIZE_SUBTITLE,
        undefined,
        palette.subtitleOnHeader
      );
      subtitleY -= LINE_HEIGHT_SUBTITLE;
    });
  }

  y = headerBottom - 14;

  for (const section of doc.sections || []) {
    const heading = cleanText(section.title || "");
    if (!heading) continue;

    const headingBoxHeight = 22;
    ensureSpace(headingBoxHeight + 8);
    const headingTop = y;
    const headingBottom = headingTop - headingBoxHeight;
    addFillRect(page, MARGIN_LEFT, headingBottom, CONTENT_WIDTH, headingBoxHeight, palette.surfaceSection);
    addStrokeRect(page, MARGIN_LEFT, headingBottom, CONTENT_WIDTH, headingBoxHeight, palette.borderSection, 0.8);
    addText(
      page,
      MARGIN_LEFT + 8,
      headingBottom + 6,
      heading.toUpperCase(),
      PDF_FONT_BOLD,
      FONT_SIZE_HEADING,
      undefined,
      palette.headingText
    );
    y = headingBottom - 8;

    for (const rawLine of section.lines || []) {
      const line = toNormalizedLine(rawLine);
      if (!line.text) continue;

      if (line.text.startsWith("- ")) {
        const bullet = { ...line, text: line.text.slice(2).trim() };
        addWrappedBodyLines({ text: `- ${bullet.text}`, href: bullet.href }, 10);
      } else {
        addWrappedBodyLines(line);
      }
    }

    y -= 4;
    addHorizontalLine(page, MARGIN_LEFT, MARGIN_LEFT + CONTENT_WIDTH, y + 2, palette.divider, 0.7);
    y -= 6;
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
