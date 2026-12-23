import { clearEmailSession } from "@/lib/email-auth";
export async function POST(req:Request){
  if(req.headers.get("origin")!==new URL(req.url).origin)return Response.json({error:"Invalid origin."},{status:403});
  try{await clearEmailSession();return Response.json({signedOut:true},{headers:{"Cache-Control":"no-store"}})}
  catch{return Response.json({error:"Could not sign out."},{status:503})}
}
