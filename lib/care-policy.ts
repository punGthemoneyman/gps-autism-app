export const teamRoles = ["Parent / guardian", "Caregiver", "Paid caregiver", "Teacher", "School administrator", "Nurse", "Therapist", "ABA provider", "Speech therapist", "Occupational therapist", "Physical therapist", "Doctor / healthcare provider", "Counselor", "DDD / support coordinator", "Family member", "Administrator", "Organization administrator", "Viewer"] as const;
export const accountRoles = ["Self advocate", ...teamRoles] as const;
export const specialties = ["General support", "Mental health", "Occupational therapy", "Physical therapy", "Speech therapy", "Behavioral support", "Developmental pediatrics", "Neurology", "School administration", "DDD services"] as const;
export function scopesForRole(role:string):string[] {
  if(role==="Parent / guardian")return ["All"];
  if(role==="Teacher"||role==="School administrator")return ["School"];
  if(["Nurse","Therapist","ABA provider","Speech therapist","Occupational therapist","Physical therapist","Doctor / healthcare provider","Counselor"].includes(role))return ["Therapy"];
  if(["Caregiver","Paid caregiver","Family member","DDD / support coordinator"].includes(role))return ["Home"];
  if(role==="Administrator"||role==="Viewer")return ["Home","School","Therapy"];
  if(role==="Organization administrator")return ["All"];
  return [];
}
export const allowedScope=(role:string,scope:string)=>scopesForRole(role).includes(scope);
export const canWriteRecords=(role:string)=>["Owner","Parent / guardian","Teacher","School administrator","Nurse","Therapist","ABA provider","Speech therapist","Occupational therapist","Physical therapist","Doctor / healthcare provider","Counselor","Caregiver","Paid caregiver","DDD / support coordinator"].includes(role);
// Alias is an application constant, never request input.
export function validGrantSql(alias=""):string {
 const p=alias?alias+".":"";
 return `((${p}role='Parent / guardian' AND ${p}scope='All') OR (${p}role='Organization administrator' AND ${p}scope='All') OR (${p}role IN ('Teacher','School administrator') AND ${p}scope='School') OR (${p}role IN ('Nurse','Therapist','ABA provider','Speech therapist','Occupational therapist','Physical therapist','Doctor / healthcare provider','Counselor') AND ${p}scope='Therapy') OR (${p}role IN ('Caregiver','Paid caregiver','DDD / support coordinator','Family member') AND ${p}scope='Home') OR (${p}role IN ('Viewer','Administrator') AND ${p}scope IN ('Home','School','Therapy')))`;
}
