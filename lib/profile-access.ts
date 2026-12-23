import { getChatGPTUser } from "@/app/chatgpt-auth";
import { rawDb } from "@/lib/raw-db";
import { validGrantSql } from "@/lib/care-policy";
export const validCareGrantSql=validGrantSql();

export async function profileIdentity() {
  const u=await getChatGPTUser();
  return u ? {id:u.userId,email:u.email.toLowerCase()} : null;
}

export async function spaceAccess(space: string, user: { id: string; email: string }) {
  const s = await rawDb().prepare("SELECT owner,avatar_version FROM care_spaces WHERE id=?").bind(space).first<{ owner: string; avatar_version: number }>();
  if (!s) return null;
  if (s.owner === user.id) return { owner: true, canEditPatient: true, version: s.avatar_version };
  const m = await rawDb().prepare(`SELECT role,scope FROM care_members WHERE space=? AND email=? AND active=1 AND ${validCareGrantSql}`).bind(space,user.email).first<{role:string;scope:string}>();
  return m ? { owner: false, canEditPatient:m.role==="Parent / guardian"&&m.scope==="All", version: s.avatar_version } : null;
}

export const profileJson = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
