"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

type BillingStatus = { plan: string; checkoutReady: boolean; portalReady: boolean; subscription?: { status: string } | null };
export function SubscriptionPlans() {
  const [status,setStatus]=useState<BillingStatus|null>(null),[busy,setBusy]=useState(false),[notice,setNotice]=useState("");
  useEffect(()=>{let active=true;fetch("/api/billing/status",{cache:"no-store"}).then(async response=>response.ok?await response.json() as BillingStatus:null).then(value=>{if(active)setStatus(value)}).catch(()=>{if(active)setStatus(null)});return()=>{active=false}},[]);
  async function go(path:string,body?:object){setBusy(true);setNotice("");try{const response=await fetch(path,{method:body?"POST":"GET",...(body?{headers:{"content-type":"application/json"},body:JSON.stringify(body)}:{})});const result=await response.json() as {url?:string;error?:string};if(!response.ok)throw Error(result.error||"Billing is not available yet.");if(!result.url)throw Error("The secure billing link was missing.");window.location.assign(result.url)}catch(error){setNotice(error instanceof Error?error.message:"Billing is temporarily unavailable.")}finally{setBusy(false)}}
  return <section className="card space-y-4"><div><h2 className="text-xl font-bold">GPS Family Plus</h2><p className="mt-2">Planned pricing: <strong>$22.99/month</strong> or <strong>$229.99/year</strong> (about $19.17/month when billed annually). These are proposed test prices and no charge is made in this beta.</p></div>
    <p className="text-sm text-slate-600">Checkout and subscription access are being prepared. A working button appears after Stripe test prices and secure keys are configured.</p>
    <div className="flex flex-wrap gap-3"><Button disabled={busy||!status?.checkoutReady} onClick={()=>void go("/api/stripe/checkout",{interval:"month"})}>Monthly · $22.99</Button><Button disabled={busy||!status?.checkoutReady} variant="outline" onClick={()=>void go("/api/stripe/checkout",{interval:"year"})}>Annual · $229.99</Button>{status?.portalReady&&<Button disabled={busy} variant="outline" onClick={()=>void go("/api/stripe/portal",{})}>Manage subscription</Button>}</div>
    {status?.plan==="family_plus"&&<p className="text-sm font-bold">Current subscription: {status.subscription?.status||"active"}.</p>}{!status&&<p className="text-sm text-slate-600">Sign in to view billing options.</p>}{notice&&<p role="alert" className="text-sm text-red-800">{notice}</p>}</section>;
}
