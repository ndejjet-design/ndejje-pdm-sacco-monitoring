import { createClient } from "npm:@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return json({error:"Method not allowed"},405);
 const url=Deno.env.get("SUPABASE_URL")??"",anon=Deno.env.get("SUPABASE_ANON_KEY")??"",service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")??"";
 if(!url||!anon||!service)return json({error:"Server configuration is incomplete"},500);
 const token=(req.headers.get("Authorization")??"").replace(/^Bearer\s+/i,"");
 if(!token)return json({error:"Sign in is required"},401);
 const auth=createClient(url,anon,{auth:{persistSession:false,autoRefreshToken:false}});
 const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:authData,error:authError}=await auth.auth.getUser(token);
 const caller=authData?.user;
 if(authError||!caller)return json({error:"Invalid session"},401);
 try{
  const {data:profile,error:profileError}=await admin.from("user_profiles").select("role,sacco_id,active").eq("id",caller.id).maybeSingle();
  if(profileError||!profile||!profile.active)return json({error:"Account is inactive or has no profile"},403);
  if(!["DATA_ENTRY","SACCO_SUPERVISOR"].includes(profile.role))return json({error:"This role cannot complete member information"},403);
  const body=await req.json();
  const id=String(body?.beneficiary_id??"");
  if(!id)return json({error:"Beneficiary ID is required"},400);
  const {data:member,error:memberError}=await admin.from("beneficiaries").select("id,sacco_id,nin,wendi_account_no").eq("id",id).maybeSingle();
  if(memberError||!member)return json({error:"Beneficiary was not found"},404);
  if(member.sacco_id!==profile.sacco_id)return json({error:"You can only complete records in your assigned SACCO"},403);
  const updates:Record<string,unknown>={updated_by:caller.id};
  const nin=String(body?.nin??"").trim().toUpperCase();
  const wendi=String(body?.wendi_account_no??"").trim();
  if(nin){if(member.nin)return json({error:"An existing NIN cannot be overwritten"},409);if(nin.length>20)return json({error:"NIN is too long"},400);updates.nin=nin;}
  if(wendi){if(member.wendi_account_no)return json({error:"An existing Wendi account number cannot be overwritten"},409);if(wendi.length>80)return json({error:"Wendi account number is too long"},400);updates.wendi_account_no=wendi;}
  if(Object.keys(updates).length===1)return json({error:"No missing information was supplied"},400);
  const {error:updateError}=await admin.from("beneficiaries").update(updates).eq("id",id).eq("sacco_id",profile.sacco_id);
  if(updateError)throw updateError;
  return json({success:true,message:"Only previously empty NIN/Wendi fields were completed."});
 }catch(e){return json({error:e instanceof Error?e.message:"Could not complete beneficiary information"},400);}
});