import { env } from "cloudflare:workers";
import { z } from "zod";
import { profileIdentity, profileJson } from "@/lib/profile-access";
import { rawDb } from "@/lib/raw-db";
import { usStates, type UsStateCode } from "@/lib/us-states";

const key=()=> (env as unknown as {OPENAI_API_KEY?:string}).OPENAI_API_KEY;
const stateCodes=usStates.map(([code])=>code) as [UsStateCode,...UsStateCode[]];
const input=z.object({state:z.enum(stateCodes).optional(),zip:z.string().regex(/^\d{5}$/).optional(),messages:z.array(z.object({who:z.enum(["gps","user"]),text:z.string().trim().min(1).max(1200)})).min(1).max(8)});
const guidance=`You are Ask GPS, a plain-language autism and disability navigation assistant for people and families across the United States. Give practical next steps that respect the user's state and ZIP when supplied. You cannot access GPS Autism account or patient records, provider directories, or the live web. Do not invent a state-specific program, URL, contact, eligibility decision, deadline, covered service, provider quality rating, or current availability. When rules may vary or change, direct the user to the official state or federal agency and say what to verify. Do not diagnose, give individualized medical or legal advice, or claim a payment or benefit is guaranteed. For urgent safety risk, direct the user to local emergency services. This is a public testing beta: ask users to use fictional or redacted details, not real medical, school, or financial records. Keep answers brief and supportive.`;

export async function GET(){const user=await profileIdentity();return profileJson({configured:!!key(),signedIn:!!user});}
export async function POST(req:Request){
 const user=await profileIdentity();if(!user)return profileJson({error:"Sign in to use live Ask GPS."},401);
 if(req.headers.get("origin")!==new URL(req.url).origin)return profileJson({error:"Invalid request origin."},403);
 if(!key())return profileJson({error:"Live Ask GPS is awaiting the API connection."},503);
 if(Number(req.headers.get("content-length"))>16000)return profileJson({error:"Conversation is too long. Start a new one."},413);
 const parsed=input.safeParse(await req.json().catch(()=>null));if(!parsed.success||parsed.data.messages.at(-1)?.who!=="user")return profileJson({error:"Please enter a short question and valid state/ZIP."},400);
 const id=`${user.id}:${new Date().toISOString().slice(0,10)}`;
 let charged=false, completed=false;
 try{
  const update=await rawDb().prepare("INSERT INTO ai_usage(id,count) VALUES(?,1) ON CONFLICT(id) DO UPDATE SET count=count+1 WHERE count<20").bind(id).run();
  if(!update.meta.changes)return profileJson({error:"You reached the 20-question daily beta limit. Please try again tomorrow."},429);
  charged=true;
  const timeout=AbortSignal.timeout(25000);
  const location=parsed.data.state?` The user's selected location is ${parsed.data.state}${parsed.data.zip?`, ZIP ${parsed.data.zip}`:""}. Use it only to frame which official state agency they should check; do not infer exact local programs from ZIP.`:" The user's state and ZIP were not provided; do not guess their location.";
  const result=await fetch("https://api.openai.com/v1/responses",{method:"POST",signal:timeout,headers:{"Authorization":`Bearer ${key()}`,"Content-Type":"application/json"},body:JSON.stringify({model:"gpt-6-luna",instructions:guidance+location,input:parsed.data.messages.map(m=>({role:m.who==="user"?"user":"assistant",content:m.text})),max_output_tokens:650,store:false})});
  if(!result.ok){if(result.status===429)return profileJson({error:"Ask GPS is busy or has reached its usage limit. Try again later."},503);return profileJson({error:"Live Ask GPS is temporarily unavailable. Try again later."},503)}
  const data=await result.json() as {output?:Array<{type?:string;content?:Array<{type?:string;text?:string}>}>};
  const answer=data.output?.flatMap(item=>item.type==="message"?(item.content||[]).filter(part=>part.type==="output_text").map(part=>part.text||""):[]).join("\n").trim();
  if(!answer)return profileJson({error:"No answer was returned. Please try again."},503);
  completed=true;return profileJson({answer});
 }catch{return profileJson({error:"Ask GPS could not connect. Please try again later."},503)}
 finally{if(charged&&!completed)await rawDb().prepare("UPDATE ai_usage SET count=count-1 WHERE id=? AND count>0").bind(id).run().catch(()=>{});}
}
