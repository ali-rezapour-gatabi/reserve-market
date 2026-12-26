import fs from "node:fs/promises";

import {
  IMAGE_TYPES,
  type ImageExtension,
  uploadPath,
} from "@/lib/server/uploads";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ name: string }> },
) {
  try {
    const { name } = await params;
    const extension = name.split(".").pop()?.toLowerCase() as
      | ImageExtension
      | undefined;

    if (!extension || !(extension in IMAGE_TYPES)) {
      return new Response("Not found", { status: 404 });
    }

    const filePath = uploadPath(name);
    const data = await fs.readFile(filePath);

    return new Response(new Uint8Array(data), {
      status: 200,
      headers: {
        "Content-Type": IMAGE_TYPES[extension],
        "Content-Length": String(data.byteLength),
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
