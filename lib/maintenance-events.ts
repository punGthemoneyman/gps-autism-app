import { env } from "cloudflare:workers";
import { rawDb } from "@/lib/raw-db";

export async function recordMaintenanceIncident(code:string,severity:"warning"|"high",summary:string,origin:string) {
  const db=rawDb(), now=Date.now();
  const recent=await db.prepare("SELECT id FROM maintenance_events WHERE code=? AND created_at>? LIMIT 1").bind(code,now-55*60_000).first();
  if(recent)return {recorded:true,deduplicated:true,emailAlert:"deduplicated" as const};
  await db.prepare("INSERT INTO maintenance_events(id,code,severity,status,summary,created_at) VALUES(?,?,?,'open',?,?)").bind(crypto.randomUUID(),code,severity,summary,now).run();
  const bindings=env as typeof env & {RESEND_API_KEY?:string;RESEND_FROM_EMAIL?:string;GPS_MAINTENANCE_ALERT_EMAIL?:string};
  let emailAlert:"sent"|"not-configured"|"failed"="not-configured";
  if(bindings.RESEND_API_KEY&&bindings.RESEND_FROM_EMAIL){
    try{
      const response=await fetch("https://api.resend.com/emails",{method:"POST",signal:AbortSignal.timeout(4_000),headers:{Authorization:`Bearer ${bindings.RESEND_API_KEY}`,"Content-Type":"application/json"},body:JSON.stringify({from:bindings.RESEND_FROM_EMAIL,to:[bindings.GPS_MAINTENANCE_ALERT_EMAIL||"yougotthispun@gmail.com"],subject:`GPS Autism maintenance alert: ${code}`,text:`A GPS Autism system check reported ${code} at ${new Date(now).toISOString()}. No user prompts, names, diagnoses, ZIP codes, or message text were included. Review it in the designer-only Maintenance Center: ${new URL("/sections/support",origin).toString()}`})});
      emailAlert=response.ok?"sent":"failed";
    }catch{emailAlert="failed";}
  }
  await db.prepare("DELETE FROM maintenance_events WHERE id NOT IN (SELECT id FROM maintenance_events ORDER BY created_at DESC LIMIT 1000)").run();
  return {recorded:true,deduplicated:false,emailAlert};
}
