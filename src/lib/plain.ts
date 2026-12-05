// Markdown → plain text for one-line titles and previews (the entries list).

/** One line without its markdown: "## **Big** idea" → "Big idea". */
export function plainLine(line: string): string {
  return line
    .replace(/^\s{0,3}(#{1,6}\s+|>\s?|[-*+]\s+(\[[ xX]\]\s+)?|\d+[.)]\s+)/, "") // heading, quote, list
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1") // links and images keep their text
    .replace(/(\*\*|__|~~|`)/g, "") // bold, strike, code
    .replace(/(^|[^\p{L}\p{N}])[*_](?=\S)(.+?)(?<=\S)[*_](?![\p{L}\p{N}])/gu, "$1$2") // *italic*, _italic_
    .replace(/^\s*([-*_])(\s*\1){2,}\s*$/, "") // horizontal rule
    .trim();
}

/** Whole text as one plain paragraph. */
export function plainText(markdown: string): string {
  return markdown
    .split("\n")
    .map(plainLine)
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}
