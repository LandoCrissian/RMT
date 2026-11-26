import { catalog } from "@/lib/server/repository";
import { database } from "@/lib/server/runtime";
import { handle, json } from "@/lib/server/http";
export const dynamic = "force-dynamic";
export async function GET(request:Request) {
  const radarReference=new URL(request.url).searchParams.get("reference")??undefined;
  return handle(async () => json(await catalog(database(),{radarReference})));
}
