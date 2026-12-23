import { isUsStateCode } from "@/lib/us-states";
type Attributes={OBJECTID?:number;SITE_NM?:string;SITE_PHONE_NUM?:string;SITE_ADDRESS?:string;SITE_CITY?:string;SITE_STATE_ABBR?:string;SITE_ZIP_CD?:string;CMN_ZIP_CD?:string};
type Feature={attributes?:Attributes};
export async function GET(request:Request){
 const params=new URL(request.url).searchParams;
 const state=(params.get("state")||"").toUpperCase(),zip=params.get("zip")||"";
 if(!isUsStateCode(state)||!/^\d{5}$/.test(zip))return Response.json({error:"Choose a state and enter a five-digit ZIP."},{status:400});
 const offsets=[params.get("localOffset")||"0",params.get("stateOffset")||"0"];
 if(offsets.some(value=>!/^\d{1,6}$/.test(value)))return Response.json({error:"Invalid result page."},{status:400});
 async function query(local:boolean){
  const offset=Number(offsets[local?0:1]);
  const url=new URL("https://gisportal.hrsa.gov/server/rest/services/HealthCareFacilities/PrimaryHealthCareFacilities_FS/MapServer/0/query");
  url.search=new URLSearchParams({where:`SITE_STATE_ABBR='${state}' AND ${local?`CMN_ZIP_CD='${zip}'`:`(CMN_ZIP_CD<>'${zip}' OR CMN_ZIP_CD IS NULL)`}`,outFields:"OBJECTID,SITE_NM,SITE_PHONE_NUM,SITE_ADDRESS,SITE_CITY,SITE_STATE_ABBR,SITE_ZIP_CD,CMN_ZIP_CD",returnGeometry:"false",resultRecordCount:"100",resultOffset:String(offset),orderByFields:"SITE_NM ASC,OBJECTID ASC",f:"json"}).toString();
  const response=await fetch(url,{signal:AbortSignal.timeout(12000),headers:{Accept:"application/json"}});
  if(!response.ok)throw Error("HRSA unavailable");
  const body=await response.json() as {features?:Feature[];error?:unknown;exceededTransferLimit?:boolean};
  if(body.error||!Array.isArray(body.features))throw Error("HRSA returned invalid data");
  return {items:body.features.flatMap(({attributes:a})=>{
   if(!a?.SITE_NM||a.SITE_STATE_ABBR?.toUpperCase()!==state)return [];
   const locationZip=(a.CMN_ZIP_CD||a.SITE_ZIP_CD||"").slice(0,5);
   if(local!== (locationZip===zip))return [];
   return [{id:a.OBJECTID||0,name:a.SITE_NM,address:[a.SITE_ADDRESS,a.SITE_CITY,a.SITE_STATE_ABBR,a.SITE_ZIP_CD].filter(Boolean).join(", "),phone:a.SITE_PHONE_NUM||null}];
  }),partial:body.exceededTransferLimit===true,nextOffset:body.exceededTransferLimit===true?offset+body.features.length:null};
 }
 try{
  const [local,statewide]=await Promise.all([query(true),query(false)]);
  return Response.json({local:local.items,statewide:statewide.items,partial:local.partial||statewide.partial,localNext:local.nextOffset,stateNext:statewide.nextOffset,sourceUrl:"https://findahealthcenter.hrsa.gov/",retrievedAt:new Date().toISOString()},{headers:{"Cache-Control":"public, max-age=300"}});
 }catch{return Response.json({error:"Health center results are temporarily unavailable."},{status:502});}
}
