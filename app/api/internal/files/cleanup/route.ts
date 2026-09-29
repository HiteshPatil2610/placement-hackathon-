import { timingSafeEqual } from "node:crypto";
import { sweepExpiredFiles } from "@/lib/files/stored-files";
import { sweepRateLimitBuckets } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET;
  const supplied = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret ?? ""}`);
  if (!secret || supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
    return new Response("Unauthorized", { status: 401 });
  }
  try {
    let released = 0;
    for (let page = 0; page < 10; page++) {
      const count = await sweepExpiredFiles(new Date(), 100);
      released += count;
      if (count < 100) break;
    }
    await sweepRateLimitBuckets();
    return Response.json({ released }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return new Response("Cleanup failed", { status: 503 });
  }
}
