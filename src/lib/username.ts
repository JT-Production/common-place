/** Suggest a username from a display name: lowercase, ascii, dots between words, 3–20 chars. */
export const toUsername = (name: string) => {
  const base =
    name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, ".")
      .replace(/^\.+|\.+$/g, "")
      .slice(0, 20) || "member";
  return base.length >= 3 ? base : `${base}.cp`;
};
