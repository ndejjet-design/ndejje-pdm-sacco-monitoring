import { createClient } from "npm:@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"GET, POST, OPTIONS"};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 const url=Deno.env.get("SUPABASE_URL")??"",key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")??"";
 if(!url||!key)return json({error:"Server configuration is incomplete"},500);
 const admin=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 if(req.method==="GET"){
  const {data,error}=await admin.from("user_profiles").select("id").limit(1);
  if(error)return json({error:"Could not check first-time setup"},500);
  return json({bootstrap_available:(data??[]).length===0});
 }
 if(req.method!=="POST")return json({error:"Method not allowed"},405);
 let createdId:string|null=null;
 try{
  const body=await req.json();
  const full_name=String(body?.full_name??"").trim();
  const email=String(body?.email??"").trim().toLowerCase();
  const password=String(body?.password??"");
  if(!full_name||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return json({error:"Enter a valid full name and email address"},400);
  if(password.length<12)return json({error:"Use a password of at least 12 characters"},400);
  const {data:existing,error:checkError}=await admin.from("user_profiles").select("id").limit(1);
  if(checkError)throw checkError;
  if((existing??[]).length)return json({error:"Initial supervisor already exists. Ask the Town Council Supervisor to create your account."},409);
  const {data,error}=await admin.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{full_name}});
  if(error)throw error;
  createdId=data.user.id;
  const {error:claimError}=await admin.rpc("bootstrap_first_town_supervisor",{p_user_id:createdId,p_full_name:full_name});
  if(claimError)throw claimError;
  return json({success:true});
 }catch(e){
  if(createdId)await admin.auth.admin.deleteUser(createdId);
  return json({error:e instanceof Error?e.message:"Bootstrap failed"},400);
 }
});