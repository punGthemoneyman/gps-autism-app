import { isUsStateCode, type UsStateCode } from "@/lib/us-states";

const specialties = {
  speech: "Speech-Language Pathologist",
  occupational: "Occupational Therapist",
  physical: "Physical Therapist",
  counseling: "Counselor",
  psychology: "Psychologist",
  pediatric: "Pediatrics",
  audiology: "Audiologist",
  developmental: "Developmental - Behavioral Pediatrics Physician",
  neurology: "Neurology Physician",
  behavioral: "Behavior Analyst",
} as const;

type NpiAddress = {address_1?:string;address_2?:string;address_purpose?:string;city?:string;state?:string;postal_code?:string;telephone_number?:string};
type NpiResult = {number?:number|string;enumeration_type?:string;basic?:{first_name?:string;last_name?:string;organization_name?:string;status?:string;last_updated?:string};addresses?:NpiAddress[];taxonomies?:{desc?:string;primary?:boolean}[]};

export async function GET(request:Request) {
  const url=new URL(request.url);
  const zip=url.searchParams.get("zip")||"";
  const state=(url.searchParams.get("state")||"").toUpperCase();
  const specialty=url.searchParams.get("specialty")||"speech";
  const scope=url.searchParams.get("scope")||"zip";
  const page=Number(url.searchParams.get("page")||"0");
  if(!/^\d{5}$/.test(zip)||!["zip","state"].includes(scope)||!isUsStateCode(state)||!Object.hasOwn(specialties,specialty)||!Number.isInteger(page)||page<0||page>19)
    return Response.json({error:"Enter a five-digit ZIP, choose a U.S. state, and select a valid specialty."},{status:400});

  const upstream=new URL("https://npiregistry.cms.hhs.gov/api/");
  const params=new URLSearchParams({version:"2.1",state:state as UsStateCode,taxonomy_description:specialties[specialty as keyof typeof specialties],address_purpose:"LOCATION",limit:"50",skip:String(page*50)});
  if(scope==="zip")params.set("postal_code",zip);
  upstream.search=params.toString();
  try {
    const response=await fetch(upstream,{signal:AbortSignal.timeout(12000),headers:{Accept:"application/json"}});
    if(!response.ok)throw new Error("Registry unavailable");
    const data=await response.json() as {result_count?:number;results?:NpiResult[];Errors?:unknown};
    if(data.Errors && !Array.isArray(data.results))return Response.json({error:"The provider registry could not complete this search. Try another specialty or ZIP."},{status:502});
    const providers=(data.results||[]).flatMap(entry=>{
      const npi=String(entry.number||"");
      if(!/^\d{10}$/.test(npi)||entry.basic?.status!=="A")return [];
      const name=entry.basic?.organization_name || [entry.basic?.first_name,entry.basic?.last_name].filter(Boolean).join(" ");
      if(!name)return [];
      return (entry.addresses||[]).filter(address=>address.address_purpose==="LOCATION"&&(scope==="state"?/^\d{5}/.test(address.postal_code||"")&&address.postal_code?.slice(0,5)!==zip:address.postal_code?.slice(0,5)===zip)&&address.state===state&&address.address_1&&address.city&&address.state).map(address=>({
        npi,name,kind:entry.enumeration_type==="NPI-2"?"Organization":"Individual",
        specialty:entry.taxonomies?.find(t=>t.primary)?.desc?.trim()||specialties[specialty as keyof typeof specialties],
        address:[address.address_1,address.address_2,address.city,address.state,address.postal_code].filter(Boolean).join(", "),
        phone:address.telephone_number||null,lastUpdated:entry.basic?.last_updated||null,
      }));
    });
    return Response.json({providers,page,scope,hasMore:(data.result_count||0)===50,source:"CMS NPPES NPI Registry",state,searchedAt:new Date().toISOString(),coverage:scope==="state"?"Limited sample of active NPI practice locations in the selected state outside the chosen ZIP. Listings do not verify autism experience, insurance, availability, licensing, or service quality.":"Active NPI records reporting a practice location in this exact ZIP and selected state, matching this taxonomy. Listings do not verify autism experience, insurance, availability, licensing, or service quality."},{headers:{"Cache-Control":"public, max-age=300"}});
  }catch{return Response.json({error:"The live provider registry is unavailable right now. Try again later or open the official directory below."},{status:502});}
}
