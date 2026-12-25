import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import type { RemoteClient } from "../src/infrastructure/supabase/client";
import { SupabaseMediaService } from "../src/infrastructure/supabase/SupabaseMediaService";
// The real client, with the network replaced: what matters is what is sent.
function service() {
  const sent: string[] = [];
  const client = createClient("http://localhost", "test", {
    auth: { persistSession: false },
    global: {
      fetch: async (_url, init) => {
        if (init?.body instanceof FormData)
          for (const [, value] of init.body)
            if (value instanceof Blob) sent.push(value.type);
        return Response.json({ Id: "1", Key: "k", signedURL: "/signed" });
      },
    },
  });
  client.auth.getUser = (async () => ({
    data: { user: { id: "someone" } },
    error: null,
  })) as unknown as typeof client.auth.getUser;
  return {
    sent,
    media: new SupabaseMediaService(() => client as unknown as RemoteClient),
  };
}
const upload = (path: string, type: string) =>
  new File([readFileSync(path)], path.split("/").at(-1)!, { type });
it("tells the bucket what each file is, so it is not refused", async () => {
  const { sent, media } = service();
  await media.prepare(upload("public/shop/caneca.webp", "image/webp"), "image");
  // Browsers do not know the type of a GLB.
  await media.prepare(upload("src/assets/recepcao.glb", ""), "model");
  expect(sent).toEqual(["image/webp", "model/gltf-binary"]);
  const bucket = readFileSync(
    "supabase/migrations/20261103090000_desvio_schema_improvements.sql",
    "utf8",
  );
  for (const type of sent) expect(bucket).toContain(`'${type}'`);
});
