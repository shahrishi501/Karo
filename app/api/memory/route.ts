import {
  json,
  list,
  ownerId,
  sqlClient,
  memoryService,
  sameOrigin,
} from "@/services/memory";
import { z } from "zod";
export async function GET() {
  const owner = await ownerId();
  if (!owner) return json({ error: "Sign in to open personal memory." }, 401);
  return json(await list(owner));
}
export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "Invalid origin" }, 403);
  const owner = await ownerId();
  if (!owner) return json({ error: "Sign in to save a memory." }, 401);
  const size = Number(req.headers.get("content-length"));
  if (!size || size > 2200000)
    return json({ error: "Choose a PDF up to 2 MB." }, 413);
  try {
    const form = await req.formData();
    const label = z.string().trim().min(1).max(80).parse(form.get("label"));
    const kind = z.enum(["link", "text", "pdf"]).parse(form.get("kind"));
    const id = z.uuid().nullable().parse(form.get("id"));
    let value = "",
      encoded: string | null = null,
      extracted = "";
    if (kind === "pdf") {
      const file = form.get("file");
      if (
        !(file instanceof File) ||
        !file.size ||
        file.size > 2097152 ||
        !file.name.toLowerCase().endsWith(".pdf")
      )
        return json({ error: "Select a PDF up to 2 MB." }, 400);
      const bytes = await file.arrayBuffer();
      const r = await memoryService("extract", bytes, req.signal);
      if (!r.ok)
        return json(
          {
            error:
              r.status === 400
                ? "Choose a valid, unlocked PDF with up to 20 pages."
                : "PDF reader unavailable. Please retry.",
          },
          r.status,
        );
      extracted = (await r.json()).text;
      value = file.name.slice(0, 250);
      encoded = Buffer.from(bytes).toString("base64");
    } else {
      value = z.string().trim().min(1).max(4000).parse(form.get("value"));
      if (
        kind === "link" &&
        !z.url({ protocol: /^https?$/ }).safeParse(value).success
      )
        return json({ error: "Enter a full http or https URL." }, 400);
    }
    const sql = sqlClient();
    const [row] = id
      ? await sql`UPDATE karigar_memory SET label=${label},kind=${kind},value=${value},document=decode(${encoded},'base64'),extracted=${extracted},updated_at=now() WHERE owner_id=${owner} AND id=${id} RETURNING id`
      : await sql`INSERT INTO karigar_memory(owner_id,label,kind,value,document,extracted) VALUES(${owner},${label},${kind},${value},decode(${encoded},'base64'),${extracted}) RETURNING id`;
    return row ? json(row) : json({ error: "Memory not found." }, 404);
  } catch (e) {
    if (e instanceof z.ZodError)
      return json({ error: "Check the label and value." }, 400);
    if ((e as { code?: string })?.code === "23505")
      return json(
        {
          error:
            "That label is already saved. Edit it or use a different name.",
        },
        409,
      );
    return json({ error: "Couldn’t save this memory. Please retry." }, 503);
  }
}
