import { z } from "zod";
import { ORPCError } from "@orpc/server";
import { base } from "../__core/app";
import { getJson, getText } from "../lib/http";
import { folderListing } from "../lib/upstream-schemas";

const SYM = "https://sym.gg/databrowser";
const path = z
  .string()
  .max(400)
  .refine((p) => !p.includes(".."), "Invalid path");

export const databrowser = {
  list: base.input(z.object({ path: path.default("") })).handler(async ({ input }) => {
    const data = await getJson<Record<string, boolean>>(`${SYM}/scandir.php?f=${encodeURIComponent(input.path)}`, 3_600_000, 20_000, { schema: folderListing });
    if (!data || typeof data !== "object") throw new ORPCError("NOT_FOUND", { message: "Folder not found" });
    const entries = Object.entries(data).map(([p, isFolder]) => ({
      path: p,
      name: p.split("/").filter(Boolean).pop() ?? p,
      folder: !!isFolder,
    }));
    entries.sort((a, b) => Number(b.folder) - Number(a.folder) || a.name.localeCompare(b.name));
    return { path: input.path, entries };
  }),

  file: base.input(z.object({ path: path.min(1) })).handler(async ({ input }) => {
    const raw = await getText(`${SYM}/getfile.php?f=${encodeURIComponent(input.path)}`, 3_600_000);
    // sym.gg embeds <a href="#path">name</a> links to other files; keep them as data, strip all other markup.
    const links: string[] = [];
    const text = raw
      .replace(/<a[^>]*href="#([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, (_m, href: string, label: string) => {
        links.push(href);
        return `\u0001${href}\u0002${label.replace(/<[^>]+>/g, "")}\u0003`;
      })
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<[^>]+>/g, "")
      .replace(/&nbsp;/g, " ")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&amp;/g, "&");
    if (text.length > 1_500_000) return { path: input.path, text: text.slice(0, 1_500_000), truncated: true, links: links.length };
    return { path: input.path, text, truncated: false, links: links.length };
  }),
};
