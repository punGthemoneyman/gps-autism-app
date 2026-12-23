const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),ts=require("typescript"),vm=require("node:vm");
const {DatabaseSync}=require("node:sqlite"),db=new DatabaseSync(":memory:");
for(const f of fs.readdirSync("drizzle").filter(x=>x.endsWith(".sql")).sort())db.exec(fs.readFileSync(`drizzle/${f}`,"utf8").replaceAll("--> statement-breakpoint",""));
let user=null;
const raw={prepare(sql){let args=[];return{bind(...a){args=a;return this},async first(){return db.prepare(sql).get(...args)||null},async all(){return{results:db.prepare(sql).all(...args)}},async run(){return{meta:{changes:Number(db.prepare(sql).run(...args).changes)}}}}},async batch(rows){for(const q of rows)await q.run()}};
function load(file){const out={exports:{}};const js=ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;vm.runInNewContext(js,{exports:out.exports,require(n){if(n==="@/lib/profile-access")return{profileIdentity:async()=>user,profileJson:(d,s=200)=>Response.json(d,{status:s})};if(n==="@/lib/email-auth")return{digest:async value=>`hash:${value}`};if(n==="@/lib/raw-db")return{rawDb:()=>raw};if(n==="cloudflare:workers")return{env:{BUCKET:{delete:async()=>{}}}};return require(n)},Response,Request,URL,crypto,Date});return out.exports}
const self=load("app/api/account/route.ts"),owner=load("app/api/owner/accounts/route.ts"),origin="https://gps.test";
test("only the signed-in owner can request deletion of their own account",async()=>{
 user=null;assert.equal((await self.DELETE(new Request(origin+"/api/account",{method:"DELETE",headers:{origin}}))).status,401);
 user={id:"u-1",email:"owner@test.invalid"};
 db.prepare("INSERT INTO email_accounts(email,user_id,created_at) VALUES('owner@test.invalid','u-1',1)").run();
 db.prepare("INSERT INTO community_profiles(user_id,display_name,bio,region,joined,discoverable,created_at,updated_at) VALUES('u-1','Owner','','',1,1,1,1)").run();
 db.prepare("INSERT INTO community_posts(id,author_id,kind,content,created_at) VALUES('post-1','u-1','post','My own fictional post',1)").run();
 db.prepare("INSERT INTO community_profiles(user_id,display_name,bio,region,joined,discoverable,created_at,updated_at) VALUES('u-2','Other','','',1,1,1,1)").run();
 db.prepare("INSERT INTO community_posts(id,author_id,kind,content,created_at) VALUES('post-2','u-2','post','Other person content',1)").run();
 const call=(confirmEmail)=>self.DELETE(new Request(origin+"/api/account",{method:"DELETE",headers:{origin,"content-type":"application/json"},body:JSON.stringify({confirmEmail})}));
 assert.equal((await call("wrong@test.invalid")).status,400);
 assert.equal((await call("owner@test.invalid")).status,200);
 assert.equal(db.prepare("SELECT 1 FROM email_accounts WHERE user_id='u-1'").get(),undefined);
 assert.equal(db.prepare("SELECT 1 FROM community_posts WHERE id='post-1'").get(),undefined);
 assert.ok(db.prepare("SELECT 1 FROM community_posts WHERE id='post-2'").get());
});
test("the owner operations endpoint cannot delete or enumerate other users",async()=>{
 user={id:"founder",email:"yougotthispun@gmail.com"};assert.equal((await owner.GET()).status,403);
 assert.equal((await owner.DELETE(new Request(origin+"/api/owner/accounts",{method:"DELETE",headers:{origin,"content-type":"application/json"},body:JSON.stringify({email:"other@test.invalid",confirmEmail:"other@test.invalid"})}))).status,403);
 assert.ok(db.prepare("SELECT 1 FROM community_profiles WHERE user_id='u-2'").get());
});
