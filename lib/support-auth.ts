import { profileIdentity } from "@/lib/profile-access";
export async function supportIdentity() {
  const u=await profileIdentity();
  if (!u) return null;
  // Initial founder allowlist. Identity headers are supplied by Sites dispatch.
  return { id:u.id, staff:u.email === "yougotthispun@gmail.com" };
}
