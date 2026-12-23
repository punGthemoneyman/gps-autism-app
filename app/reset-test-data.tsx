"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";

type Preview = { workspaces:number; records:number; invitations:number; files:number; supportRequests:number };

export function ResetTestData(){
 const [preview,setPreview]=useState<Preview|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
 async function inspect(){setBusy(true);setError("");try{const r=await fetch("/api/reset-test-data");const d=await r.json() as Preview & {error?:string};if(!r.ok)throw Error(d.error||"Unable to inspect data.");setPreview(d);}catch(e){setError(e instanceof Error?e.message:"Unable to inspect data.");}finally{setBusy(false)}}
 async function clear(){
  if(window.prompt("This permanently clears your workspaces and their shared records and invitations, plus your personal test data, files, and support requests. Other people lose access to your workspaces. Type CLEAR MY TEST DATA to continue.")!=="CLEAR MY TEST DATA")return;
  setBusy(true);setError("");
  try{const r=await fetch("/api/reset-test-data",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({confirmation:"CLEAR MY TEST DATA"})});const d=await r.json() as {error?:string;filesCleaned?:boolean};if(!r.ok)throw Error(d.error||"Reset failed.");if(!d.filesCleaned)throw Error("Records were cleared, but some file cleanup failed. Contact support.");window.location.assign("/");}
  catch(e){setError(e instanceof Error?e.message:"Reset failed.");setBusy(false)}
 }
 return <details className="mt-5 border-t pt-4"><summary className="cursor-pointer font-bold">Clear my testing data</summary><p className="mt-2 text-sm">Removes every workspace you own and its records, team invitations, messages and access, plus your personal profile, tasks, sample files and support requests. It does not delete anyone else’s account or the GPS Autism app.</p>
  {!preview?<Button type="button" variant="outline" className="mt-3" disabled={busy} onClick={()=>void inspect()}>{busy?"Checking…":"Review what will be cleared"}</Button>:<div className="mt-3 space-y-3"><p>{preview.workspaces} workspaces · {preview.records} records · {preview.invitations} invitations · {preview.files} files · {preview.supportRequests} support requests, plus your personal profile and tasks.</p><Button type="button" variant="destructive" disabled={busy} onClick={()=>void clear()}>{busy?"Clearing…":"Clear my testing data"}</Button></div>}
  {error&&<p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}</details>;
}
