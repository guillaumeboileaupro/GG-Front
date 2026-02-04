export const normalizeFilenameForDisplay = (value: string): string => {
  if (!value) return value;
  try {
    if (typeof TextDecoder === "undefined") return value;
    for (let i = 0; i < value.length; i++) {
      if (value.charCodeAt(i) > 255) return value;
    }
    const bytes = new Uint8Array(value.length);
    for (let i = 0; i < value.length; i++) {
      bytes[i] = value.charCodeAt(i);
    }
    const decoded = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
    if (!decoded || decoded === value || decoded.includes("\uFFFD")) return value;
    return decoded;
  } catch {
    return value;
  }
};
