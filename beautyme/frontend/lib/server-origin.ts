import { cookies } from "next/headers";
import { ORIGIN_COOKIE, parseOrigin } from "@/lib/origin";

export async function getOrigin() {
  return parseOrigin((await cookies()).get(ORIGIN_COOKIE)?.value);
}
