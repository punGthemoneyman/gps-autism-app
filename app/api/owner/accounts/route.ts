import { profileJson } from "@/lib/profile-access";
const disabled=()=>profileJson({error:"Account owners can delete only their own GPS Autism account from Your account. Another person cannot delete your account."},403);
export async function GET(){return disabled()}
export async function DELETE(){return disabled()}
