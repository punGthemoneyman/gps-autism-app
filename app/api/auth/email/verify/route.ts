import { z } from "zod";
import { codeDigest, emailAccountRemoved, setEmailSession, validReturnTo } from "@/lib/email-auth";
import { rawDb } from "@/lib/raw-db";
import { appLanguageCodes } from "@/lib/app-languages";

const schema = z.object({ email:z.string().trim().email().max(254), code:z.string().regex(/^\d{6}$/), returnTo:z.string().optional(), preferredLanguage:z.enum(appLanguageCodes).default("en") }).strict();
const reply = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(req: Request) {
  if (req.headers.get("origin") !== new URL(req.url).origin) return reply({ error:"Invalid origin." },403);
  const parsed=schema.safeParse(await req.json().catch(()=>null));
  if(!parsed.success)return reply({error:"Check the email and six-digit code."},400);
  const {code,preferredLanguage}=parsed.data,email=parsed.data.email.toLowerCase(),now=Date.now();
  if (await emailAccountRemoved(email)) return reply({error:"This account is not active in GPS Autism."},403);
  try{
    const db=rawDb(),hash=await codeDigest(email,code);
    const claimed=await db.prepare("UPDATE email_login_codes SET expires_at=0 WHERE email=? AND code_hash=? AND expires_at>? AND attempts<5")
      .bind(email,hash,now).run();
    if(!claimed.meta.changes){
      await db.prepare("UPDATE email_login_codes SET attempts=attempts+1 WHERE email=? AND expires_at>? AND attempts<5").bind(email,now).run();
      return reply({error:"That code is invalid or expired. Request a new code if needed."},401);
    }
    let account=await db.prepare("SELECT user_id AS userId FROM email_accounts WHERE email=?").bind(email).first<{userId:string}>();
    if(!account){
      // A previously saved personal profile may predate the account mapping.
      const prior=await db.prepare("SELECT user_id AS userId FROM person_profiles WHERE email=?").bind(email).first<{userId:string}>();
      const id=prior?.userId||"email:"+crypto.randomUUID();
      await db.prepare("INSERT OR IGNORE INTO email_accounts(email,user_id,created_at) VALUES(?,?,?)").bind(email,id,now).run();
      account=await db.prepare("SELECT user_id AS userId FROM email_accounts WHERE email=?").bind(email).first<{userId:string}>();
    }
    if(!account)throw Error("Account unavailable");
    await db.prepare(`INSERT INTO person_profiles(user_id,email,name,connection,bio,avatar_version,preferred_language)
      VALUES(?,?, '', '', '',0,?) ON CONFLICT(user_id) DO UPDATE SET email=excluded.email,
      preferred_language=CASE WHEN person_profiles.name='' THEN excluded.preferred_language ELSE person_profiles.preferred_language END`)
      .bind(account.userId,email,preferredLanguage).run();
    await setEmailSession(email,account.userId);
    return reply({signedIn:true,path:validReturnTo(parsed.data.returnTo)});
  }catch{return reply({error:"Could not finish sign-in. Please retry."},503);}
}
