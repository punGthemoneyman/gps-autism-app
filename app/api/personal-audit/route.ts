import { profileIdentity, profileJson } from "@/lib/profile-access";
import { rawDb } from "@/lib/raw-db";

export async function GET() {
  const user=await profileIdentity();
  if(!user)return profileJson({error:"Sign in to see your activity."},401);
  try {
    const rows=await rawDb().prepare("SELECT action,subject_id,created_at FROM personal_audit WHERE owner_id=? ORDER BY created_at DESC LIMIT 100").bind(user.id).all();
    return profileJson({events:rows.results});
  }catch{return profileJson({error:"Activity history is unavailable."},503)}
}
