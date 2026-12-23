const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),ts=require("typescript"),vm=require("node:vm");
const {DatabaseSync}=require("node:sqlite");
const db=new DatabaseSync(":memory:");
for(const file of fs.readdirSync("drizzle").filter(name=>name.endsWith(".sql")).sort())db.exec(fs.readFileSync("drizzle/"+file,"utf8").replaceAll("--> statement-breakpoint",""));
let user=null,env={GOOGLE_TRANSLATE_API_KEY:"test-google-key",STRIPE_SECRET_KEY:"sk_test_fake",STRIPE_WEBHOOK_SECRET:"whsec_test_fake",STRIPE_PRICE_FAMILY_PLUS_MONTHLY:"price_month",STRIPE_PRICE_FAMILY_PLUS_ANNUAL:"price_year"};
let upstream=async()=>Response.json({data:{translations:[]}}),checkoutInput=null;
const raw={prepare(sql){let args=[];return{bind(...values){args=values;return this},async first(){return db.prepare(sql).get(...args)||null},async all(){return{results:db.prepare(sql).all(...args)}},async run(){return db.prepare(sql).run(...args)},sql:()=>sql,args:()=>args}},async batch(stmts){for(const stmt of stmts)db.prepare(stmt.sql()).run(...stmt.args())}};
const identity={profileIdentity:async()=>user,profileJson:(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}})};
function load(file){const out={exports:{}};const js=ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;vm.runInNewContext(js,{exports:out.exports,require(name){if(name==="@/lib/profile-access")return identity;if(name==="@/lib/translation-catalog")return translationCatalog;if(name==="@/lib/app-languages")return{appLanguageCodes:["en","es","zh-CN","tl","vi","ar","fr","ko","ru","de"]};if(name==="@/lib/billing-entitlements")return billingHelpers;if(name==="@/lib/raw-db")return{rawDb:()=>raw};if(name==="@/lib/stripe")return{...stripeHelpers,stripeEnv:env,safeAppOrigin:request=>new URL(request.url).origin,stripePost:async(path,form)=>{checkoutInput={path,form};return{url:"https://checkout.stripe.test/session"}}};if(name==="cloudflare:workers")return{env};return require(name)},Response,Request,Headers,URL,URLSearchParams,AbortSignal,Date,crypto,TextEncoder,Uint8Array,fetch:(...args)=>upstream(...args)});return out.exports}
const translationCatalog=(()=>{const out={exports:{}};const js=ts.transpileModule(fs.readFileSync("lib/translation-catalog.ts","utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;vm.runInNewContext(js,{exports:out.exports,Set});return out.exports})();
const stripeHelpers=(()=>{const out={exports:{}};const js=ts.transpileModule(fs.readFileSync("lib/stripe.ts","utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;vm.runInNewContext(js,{exports:out.exports,require(name){if(name==="cloudflare:workers")return{env};return require(name)},crypto,TextEncoder,Uint8Array,fetch,URL,AbortSignal,Date});return out.exports})();
const billingHelpers=(()=>{const out={exports:{}};const js=ts.transpileModule(fs.readFileSync("lib/billing-entitlements.ts","utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;vm.runInNewContext(js,{exports:out.exports});return out.exports})();
const translate=load("app/api/translate/route.ts"),profile=load("app/api/profile/route.ts"),checkout=load("app/api/stripe/checkout/route.ts"),portal=load("app/api/stripe/portal/route.ts"),webhook=load("app/api/stripe/webhook/route.ts"),billingStatus=load("app/api/billing/status/route.ts");
const origin="https://gps.test",make=(path,body,from=origin,requestOrigin=from)=>new Request(from+path,{method:"POST",headers:{origin:requestOrigin,"content-type":"application/json"},body:JSON.stringify(body)});
test("translation accepts only approved interface copy and keeps API credentials out of request URLs",async()=>{
 assert.equal(translationCatalog.isApprovedTranslationText("Sign in to GPS Autism"),true);
 for(const text of ["Planning a move?","Help plan a move to another state","Gather the records your child’s next team may need","Ask the destination Medicaid agency about starting coverage","This step-by-step benefits roadmap currently covers Arizona. For another state, use Resources for state directories and the move-transition checklist."])assert.equal(translationCatalog.isApprovedTranslationText(text),true,text);
 assert.equal(translationCatalog.isApprovedTranslationText("Christina's SSI approval expires October 2"),false);
 const request=()=>make("/api/translate",{texts:["Sign in to GPS Autism","Arizona family journey"],target:"es"});
 user=null;assert.equal((await translate.POST(request())).status,401);
 user={id:"family-1",email:"family@example.test"};assert.equal((await translate.POST(make("/api/translate",{texts:["Sign in to GPS Autism"],target:"es"},origin,"https://evil.test"))).status,403);
 env.GOOGLE_TRANSLATE_API_KEY="";assert.equal((await translate.POST(request())).status,503);env.GOOGLE_TRANSLATE_API_KEY="test-google-key";
 upstream=async(url,options)=>{assert.equal(String(url),"https://translation.googleapis.com/language/translate/v2");assert.equal(options.headers["x-goog-api-key"],"test-google-key");assert.doesNotMatch(String(url),/key=/);const posted=JSON.parse(options.body);assert.equal(posted.target,"es");assert.deepEqual(posted.q,["Sign in to GPS Autism","Arizona family journey"]);return Response.json({data:{translations:[{translatedText:"Inicia sesión en GPS Autism"},{translatedText:"Recorrido familiar de Arizona"}]}})};
 const response=await translate.POST(request());assert.equal(response.status,200);assert.deepEqual((await response.json()).translations,["Inicia sesión en GPS Autism","Recorrido familiar de Arizona"]);
 upstream=async(url,options)=>{const posted=JSON.parse(options.body);assert.equal(posted.target,"zh-CN");return Response.json({data:{translations:[{translatedText:"设置"}]}})};
 assert.equal((await translate.POST(make("/api/translate",{texts:["Settings"],target:"zh-CN"}))).status,200);
 const personalText=await translate.POST(make("/api/translate",{texts:["Christina's SSI approval expires October 2"],target:"es"}));assert.equal(personalText.status,400);
 assert.equal((await translate.POST(make("/api/translate",{texts:Array(101).fill("hello"),target:"es"}))).status,400);
});
test("language preference is account-owned, validated and persists in the profile",async()=>{
 user=null;assert.equal((await profile.GET()).status,401);
 user={id:"caregiver-es",email:"caregiver@example.test"};
 assert.equal((await profile.PUT(make("/api/profile",{name:"Nancy",connection:"Caregiver",bio:"",preferredLanguage:"es"}))).status,200);
 const saved=await profile.GET();assert.equal(saved.status,200);assert.equal((await saved.json()).profile.preferredLanguage,"es");
 assert.equal((await profile.PUT(make("/api/profile",{name:"Nancy",connection:"Caregiver",bio:"",preferredLanguage:"zh-CN"}))).status,200);
 assert.equal((await(await profile.GET()).json()).profile.preferredLanguage,"zh-CN");
 assert.equal((await profile.PUT(make("/api/profile",{name:"Nancy",connection:"Caregiver",bio:"",preferredLanguage:"it"}))).status,400);
 assert.equal((await profile.PUT(make("/api/profile",{name:"Nancy",connection:"Caregiver",bio:"",preferredLanguage:"en"},origin,"https://evil.test"))).status,403);
});
test("Stripe checkout is account-scoped, rejects cross-origin and only creates the selected configured price",async()=>{
 user=null;assert.equal((await checkout.POST(make("/api/stripe/checkout",{interval:"month"}))).status,401);
 user={id:"family-1",email:"family@example.test"};assert.equal((await checkout.POST(make("/api/stripe/checkout",{interval:"month"},origin,"https://evil.test"))).status,403);
 env.STRIPE_SECRET_KEY="";assert.equal((await checkout.POST(make("/api/stripe/checkout",{interval:"month"}))).status,503);env.STRIPE_SECRET_KEY="sk_test_fake";
 assert.equal((await checkout.POST(make("/api/stripe/checkout",{interval:"month"}))).status,200);assert.equal(checkoutInput.path,"checkout/sessions");assert.equal(checkoutInput.form.get("line_items[0][price]"),"price_month");assert.equal(checkoutInput.form.get("subscription_data[metadata][gps_user_id]"),"family-1");
 env.STRIPE_SECRET_KEY="sk_live_never-use";assert.equal((await checkout.POST(make("/api/stripe/checkout",{interval:"month"}))).status,503);env.STRIPE_SECRET_KEY="sk_test_fake";
 assert.equal((await checkout.POST(make("/api/stripe/checkout",{interval:"lifetime"}))).status,400);
 assert.equal((await portal.POST(make("/api/stripe/portal",{}))).status,404);
});
test("provider-neutral entitlements keep test/live isolated and reject expired or unpaid access",()=>{
 const now=Date.now(),base={userId:"family",providerSubscriptionId:"sub",planKey:"family_plus",status:"active",currentPeriodEnd:now+60000,cancelAtPeriodEnd:false,verifiedAt:now};
 for(const provider of ["stripe","apple","google_play"])assert.equal(billingHelpers.hasPlanEntitlement([{...base,provider,environment:"test"}],"family_plus","test",now),true);
 assert.equal(billingHelpers.hasPlanEntitlement([{...base,provider:"apple",environment:"test"}],"family_plus","live",now),false);
 assert.equal(billingHelpers.hasPlanEntitlement([{...base,provider:"google_play",environment:"test",currentPeriodEnd:now-1}],"family_plus","test",now),false);
 assert.equal(billingHelpers.hasPlanEntitlement([{...base,provider:"stripe",environment:"test",status:"past_due"}],"family_plus","test",now),false);
});
test("signed Stripe checkout stays pending until a subscription event verifies active access",async()=>{
 async function signed(event){const body=JSON.stringify(event),now=Math.floor(Date.now()/1000),key=await crypto.subtle.importKey("raw",new TextEncoder().encode("whsec_test_fake"),{name:"HMAC",hash:"SHA-256"},false,["sign"]),signature=new Uint8Array(await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(now+"."+body))),hex=[...signature].map(value=>value.toString(16).padStart(2,"0")).join("");return{now,hex,body,request:value=>new Request(origin+"/api/stripe/webhook",{method:"POST",headers:{"stripe-signature":value},body})}}
 const checkoutEvent=await signed({id:"evt_test_checkout",type:"checkout.session.completed",livemode:false,data:{object:{id:"cs_test_1",mode:"subscription",customer:"cus_test_1",subscription:"sub_test_1",client_reference_id:"family-1",customer_email:"family@example.test",metadata:{gps_user_id:"family-1",gps_user_email:"family@example.test"}}}});
 assert.equal((await webhook.POST(checkoutEvent.request(`t=${checkoutEvent.now},v1=00`))).status,400);
 assert.equal((await webhook.POST(checkoutEvent.request(`t=${checkoutEvent.now},v1=${checkoutEvent.hex}`))).status,200);
 let account=db.prepare("SELECT status,customer_id FROM billing_accounts WHERE user_id=?").get("family-1");assert.equal(account.status,"pending");assert.equal(account.customer_id,"cus_test_1");
 assert.equal(db.prepare("SELECT status,plan_key FROM billing_subscriptions WHERE provider_subscription_id=?").get("sub_test_1").status,"pending");
 const subscriptionEvent=await signed({id:"evt_test_subscription",type:"customer.subscription.created",livemode:false,data:{object:{id:"sub_test_1",customer:"cus_test_1",status:"active",current_period_end:Math.floor(Date.now()/1000)+86400,metadata:{gps_user_id:"family-1",gps_user_email:"family@example.test"},items:{data:[{price:{id:"price_month"}}]}}}});
 assert.equal((await webhook.POST(subscriptionEvent.request(`t=${subscriptionEvent.now},v1=${subscriptionEvent.hex}`))).status,200);
 account=db.prepare("SELECT status,customer_id FROM billing_accounts WHERE user_id=?").get("family-1");assert.equal(account.status,"active");
 assert.equal(db.prepare("SELECT status,plan_key,environment FROM billing_subscriptions WHERE provider_subscription_id=?").get("sub_test_1").plan_key,"family_plus");
 user={id:"family-1",email:"family@example.test"};const status=await billingStatus.GET();assert.equal(status.status,200);assert.equal((await status.json()).plan,"family_plus");
 assert.equal((await webhook.POST(subscriptionEvent.request(`t=${subscriptionEvent.now},v1=${subscriptionEvent.hex}`))).status,200);
 env.STRIPE_WEBHOOK_SECRET="";assert.equal((await webhook.POST(subscriptionEvent.request(`t=${subscriptionEvent.now},v1=${subscriptionEvent.hex}`))).status,503);
});
