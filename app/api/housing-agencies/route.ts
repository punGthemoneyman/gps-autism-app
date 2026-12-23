import { isUsStateCode } from "@/lib/us-states";

type Attributes={PARTICIPANT_CODE?:string;FORMAL_PARTICIPANT_NAME?:string;HA_PHN_NUM?:string;STD_ADDR?:string;STD_CITY?:string;STD_ST?:string;STD_ZIP5?:string};
export async function GET(request:Request){
 const params=new URL(request.url).searchParams;
 const state=(params.get("state")||"").toUpperCase(),zip=params.get("zip")||"";
 if(!isUsStateCode(state)||!/^\d{5}$/.test(zip))return Response.json({error:"Choose a state and enter a five-digit ZIP."},{status:400});
 async function query(where:string){
  const url=new URL("https://egis.hud.gov/arcgis/rest/services/gotit/PublicHousing/MapServer/0/query");
  url.search=new URLSearchParams({where,outFields:"PARTICIPANT_CODE,FORMAL_PARTICIPANT_NAME,HA_PHN_NUM,STD_ADDR,STD_CITY,STD_ST,STD_ZIP5",returnGeometry:"false",resultRecordCount:"500",orderByFields:"FORMAL_PARTICIPANT_NAME ASC",f:"json"}).toString();
  const response=await fetch(url,{signal:AbortSignal.timeout(12000),headers:{Accept:"application/json"}});
  if(!response.ok)throw Error("HUD unavailable");
  const body=await response.json() as {features?:{attributes?:Attributes}[];error?:unknown;exceededTransferLimit?:boolean};
  if(body.error||!Array.isArray(body.features))throw Error("HUD returned invalid data");
  const agencies=body.features.flatMap(({attributes:a})=>{
   if(!a?.FORMAL_PARTICIPANT_NAME||a.STD_ST?.toUpperCase()!==state||!/^\d{5}$/.test(a.STD_ZIP5||""))return [];
   return [{id:a.PARTICIPANT_CODE||"",name:a.FORMAL_PARTICIPANT_NAME,address:[a.STD_ADDR,a.STD_CITY,a.STD_ST,a.STD_ZIP5].filter(Boolean).join(", "),zip:a.STD_ZIP5,phone:a.HA_PHN_NUM||null}];
  });
  return {agencies,partial:body.exceededTransferLimit===true};
 }
 try{
  const [local,statewide]=await Promise.all([query(`STD_ST='${state}' AND STD_ZIP5='${zip}'`),query(`STD_ST='${state}'`)]);
  return Response.json({local:local.agencies.filter(a=>a.zip===zip),statewide:statewide.agencies.filter(a=>a.zip!==zip),partial:local.partial||statewide.partial,source:"U.S. Department of Housing and Urban Development",sourceUrl:"https://www.hud.gov/program_offices/public_indian_housing/pha/contacts",retrievedAt:new Date().toISOString()},{headers:{"Cache-Control":"public, max-age=300"}});
 }catch{return Response.json({error:"Housing agency results are temporarily unavailable. Open the HUD directory to continue."},{status:502});}
}
