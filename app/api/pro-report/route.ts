import { rawDb } from "@/lib/raw-db";
import { profileIdentity,profileJson } from "@/lib/profile-access";
export async function GET(){const user=await profileIdentity();if(!user)return profileJson({error:"Sign in required."},401);
 try{const result=await rawDb().prepare(`SELECT s.id,s.name,s.type,
  (SELECT COUNT(*) FROM care_entries e WHERE e.space=s.id) AS records,
  (SELECT COUNT(*) FROM care_entries e WHERE e.space=s.id AND e.kind='Follow-up' AND e.date<=date('now') AND e.reviewed_at IS NULL) AS due_followups,
  (SELECT COUNT(*) FROM care_entries e WHERE e.space=s.id AND e.reviewed_at IS NULL) AS awaiting_review
  FROM care_spaces s WHERE s.owner=? ORDER BY s.created DESC LIMIT 100`).bind(user.id).all();
  return profileJson({workspaces:result.results});}catch{return profileJson({error:"Report unavailable."},503)}
}
