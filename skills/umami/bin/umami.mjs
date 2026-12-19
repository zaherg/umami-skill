#!/usr/bin/env node
import{createInterface as Mt}from"node:readline";import{parseArgs as _t}from"node:util";var fe={name:"@zaherg/umami-skill",version:"0.1.0",description:"Read-only CLI and AI agent skill for self-hosted Umami v3 analytics.",type:"module",packageManager:"bun@1.4.5",engines:{node:">=20"},bin:{umami:"skills/umami/bin/umami.mjs"},files:["skills/umami","src","README.md"],repository:{type:"git",url:"https://github.com/zaherg/umami-skill.git"},scripts:{build:"bun build --target=node --minify --banner '#!/usr/bin/env node' src/cli.ts --outfile skills/umami/bin/umami.mjs && chmod +x skills/umami/bin/umami.mjs",dev:"bun run src/cli.ts",prepack:"bun run build",test:"bun run build && bun test tests/*.test.ts"}};import{chmodSync as Ye,existsSync as Ue,mkdirSync as ut,readFileSync as dt,renameSync as ct,rmdirSync as pt,statSync as lt,unlinkSync as Fe,writeFileSync as ft}from"node:fs";import{homedir as yt}from"node:os";import{dirname as ve,join as ye}from"node:path";var X=0,Re=1,q=2;class c extends Error{code;exitCode;details;constructor(e,t={}){super(e);this.name="CliError",this.code=t.code??"CLI_ERROR",this.exitCode=t.exitCode??Re,this.details=t.details}}function Ne(){let e=process.env.UMAMI_CONFIG_PATH?.trim();if(e){if(e.endsWith(".json"))return{configRoot:ve(e),configFile:e};return{configRoot:e,configFile:ye(e,"config.json")}}let t=ye(yt(),".config","umami");return{configRoot:t,configFile:ye(t,"config.json")}}function gt(){try{let e=Intl.DateTimeFormat().resolvedOptions().timeZone;if(e)return e}catch{}return"UTC"}function ht(e){let t=e.toLowerCase().replace(/^\[|\]$/g,"");if(t==="localhost"||t==="127.0.0.1"||t==="::1"||t.endsWith(".localhost")||t.endsWith(".local")||t.endsWith(".lan")||t.endsWith(".internal")||t.endsWith(".home.arpa"))return!0;if(!t.includes(".")&&!t.includes(":"))return!0;let i=/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(t);if(i){let n=Number(i[1]),s=Number(i[2]),r=Number(i[3]),a=Number(i[4]);if([n,s,r,a].some((o)=>o>255))return!1;if(n===10||n===127)return!0;if(n===172&&s>=16&&s<=31)return!0;if(n===192&&s===168)return!0;if(n===100&&s>=64&&s<=127)return!0}return!1}function B(e){let t=e.trim().replace(/\/+$/,"");if(!t)throw new c("UMAMI_URL must not be empty.",{code:"INVALID_URL"});let i;try{i=new URL(t)}catch{throw new c(`Invalid Umami URL '${t}'. Expected an http:// or https:// base URL (for example https://analytics.example.com).`,{code:"INVALID_URL"})}if(i.protocol!=="http:"&&i.protocol!=="https:")throw new c("UMAMI_URL must use http:// or https://.",{code:"INVALID_URL"});if(i.username||i.password)throw new c("UMAMI_URL must not include embedded credentials.",{code:"INVALID_URL"});if(i.search||i.hash)throw new c("UMAMI_URL must not contain a query string or fragment.",{code:"INVALID_URL"});let n=i.pathname.replace(/\/+$/,"");if(n==="/api"||n.endsWith("/api"))throw new c("UMAMI_URL should be the instance root URL without a trailing '/api' path (for example https://analytics.example.com).",{code:"INVALID_URL"});if(i.protocol==="http:"&&!ht(i.hostname))throw new c(`Refusing cleartext http:// for public host '${i.hostname}'. Use https:// so the API key is not transmitted unencrypted.`,{code:"INSECURE_URL"});return t}function J(e){let t=e.trim();if(!t)throw new c("UMAMI_KEY must not be empty.",{code:"INVALID_KEY"});if(/[\s\x00-\x1f\x7f]/.test(t))throw new c("UMAMI_KEY must not contain whitespace or control characters.",{code:"INVALID_KEY"});return t}function G(e){let t=e.trim();if(!t)throw new c("Timezone must not be empty.",{code:"INVALID_TIMEZONE"});try{new Intl.DateTimeFormat("en-US",{timeZone:t}).format(new Date)}catch{throw new c(`Invalid timezone '${t}'. Use a valid IANA timezone such as UTC, America/New_York, or Europe/Istanbul.`,{code:"INVALID_TIMEZONE"})}return t}function bt(e,t){let i=e.trim();if(!i)return{};let n;try{n=JSON.parse(i)}catch{throw new c(`Config file '${t}' contains invalid JSON.`,{code:"INVALID_CONFIG_FILE",exitCode:q})}if(typeof n!=="object"||n===null||Array.isArray(n))throw new c(`Config file '${t}' must contain a JSON object.`,{code:"INVALID_CONFIG_FILE",exitCode:q});let s=n,r=(a)=>{let o=s[a];if(o===void 0)return;if(typeof o!=="string")throw new c(`Config file '${t}' has a non-string '${a}' field.`,{code:"INVALID_CONFIG_FILE",exitCode:q});let p=o.trim();return p===""?void 0:p};return{url:r("url"),key:r("key"),timezone:r("timezone")}}function qe(e){if(!Ue(e))return{data:{},exists:!1};try{if(!lt(e).isFile())return{data:{},exists:!0,error:`Config path '${e}' is not a regular file.`};let i=dt(e,"utf8"),n=bt(i,e);if(n.url!==void 0)n.url=B(n.url);if(n.key!==void 0)n.key=J(n.key);if(n.timezone!==void 0)n.timezone=G(n.timezone);return{data:n,exists:!0}}catch(t){let i=t instanceof Error?t.message:"Could not read config file.";return{data:{},exists:!0,error:i}}}function Z(){let{configRoot:e,configFile:t}=Ne(),i=qe(t),n=process.env.UMAMI_URL?.trim(),s=process.env.UMAMI_KEY?.trim(),r=process.env.UMAMI_TIMEZONE?.trim(),a,o="missing";if(n)a=B(n),o="env";else if(i.data.url)a=i.data.url,o="file";let p,u="missing";if(s)p=J(s),u="env";else if(i.data.key)p=i.data.key,u="file";let m,l;if(r)m=G(r),l="env";else if(i.data.timezone)m=i.data.timezone,l="file";else m=gt(),l="system";return{url:a,urlSource:o,key:p,keySource:u,timezone:m,timezoneSource:l,configRoot:e,configFile:t,fileExists:i.exists,...i.error?{fileError:i.error}:{}}}function ke(e){let t=[];if(!e.url)t.push("UMAMI_URL");if(!e.key)t.push("UMAMI_KEY");if(t.length>0){if(e.fileError)throw new c(`${e.fileError} Fix or remove it with 'umami config clear', or set UMAMI_URL and UMAMI_KEY in the environment.`,{code:"INVALID_CONFIG_FILE",exitCode:q,details:{configPath:e.configFile,missing:t}});throw new c(`Missing Umami configuration: ${t.join(", ")}. Ask the user for their self-hosted Umami URL and API key, then save them to ${e.configRoot} or set UMAMI_URL and UMAMI_KEY in the environment.`,{code:"CONFIG_MISSING",exitCode:q,details:{missing:t,configPath:e.configFile,setup:{saveViaStdin:"printf '%s' '<API_KEY>' | umami config set --url '<URL>' --key-stdin",interactive:"umami config init",environment:"export UMAMI_URL='<URL>' UMAMI_KEY='<API_KEY>'"}}})}return{url:e.url,key:e.key,timezone:e.timezone}}function Pe(e){let{configRoot:t,configFile:i}=Ne(),n=qe(i);if(n.error&&(e.url===void 0||e.key===void 0))throw new c(`${n.error} Run 'umami config clear' first or pass both --url and --key-stdin to replace it.`,{code:"INVALID_CONFIG_FILE",exitCode:q});let s=n.error?{}:{...n.data};if(e.url!==void 0)s.url=B(e.url);if(e.key!==void 0)s.key=J(e.key);if(e.timezone!==void 0)s.timezone=G(e.timezone);let r=ve(i);if(ut(r,{recursive:!0,mode:448}),r===t)try{Ye(r,448)}catch{}let a={};if(s.url)a.url=s.url;if(s.key)a.key=s.key;if(s.timezone)a.timezone=s.timezone;let o=ye(r,`.config.${process.pid}.${Date.now()}.${Math.random().toString(16).slice(2)}.tmp`),p=`${JSON.stringify(a,null,2)}
`;try{ft(o,p,{encoding:"utf8",mode:384});try{Ye(o,384)}catch{}ct(o,i)}catch(u){try{if(Ue(o))Fe(o)}catch{}let m=u instanceof Error?u.message:"unknown write error";throw new c(`Failed to save config to '${i}': ${m}`,{code:"CONFIG_WRITE_ERROR"})}return{filePath:i,saved:{url:s.url,keyConfigured:Boolean(s.key),timezone:s.timezone}}}function We(){let{configRoot:e,configFile:t}=Ne();if(!Ue(t))return{removed:!1,filePath:t};if(Fe(t),ve(t)===e)try{pt(e)}catch{}return{removed:!0,filePath:t}}function K(e,t){let i=e;if(t&&t.length>0)i=i.split(t).join("[REDACTED]");return i=i.replace(/Bearer\s+[A-Za-z0-9._~+/-]+=*/gi,"Bearer [REDACTED]"),i}var wt=new Set(["token","authKey","accessCode"]);function ge(e,t){if(typeof e==="string")return t&&e.includes(t)?e.split(t).join("[REDACTED]"):e;if(Array.isArray(e))return e.map((i)=>ge(i,t));if(typeof e==="object"&&e!==null){let i={};for(let[n,s]of Object.entries(e))if(wt.has(n)&&typeof s==="string"&&s.length>0)i[n]="[REDACTED]";else i[n]=ge(s,t);return i}return e}var De=30000,It=`umami-analytics-cli/${fe.version}`,Et=["/api/auth","/api/me/password","/api/me/api-keys","/api/2fa","/api/users","/api/admin"],St=/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$/,he=["pageviews","visitors","visits","bounces","totaltime"];class N extends c{status;constructor(e,t,i="API_ERROR"){super(t,{code:i,exitCode:e===401?q:1,details:e===null?void 0:{status:e}});this.name="ApiError",this.status=e}}function k(e){return typeof e==="object"&&e!==null&&!Array.isArray(e)}function At(e){let t=e.trim();if(!t.startsWith("/api/"))throw new c("API path must start with '/api/'.",{code:"INVALID_PATH"});if(t.includes("?")||t.includes("#")||t.includes("\\"))throw new c("API path must not contain query strings ('?'), fragments ('#'), or backslashes. Pass query parameters via --param KEY=VALUE.",{code:"INVALID_PATH"});let i;try{i=decodeURIComponent(t)}catch{throw new c("API path contains invalid percent-encoding.",{code:"INVALID_PATH"})}let n=i.replace(/[\\/]+/g,"/").toLowerCase();if(n.split("/").includes(".."))throw new c("API path must not contain path traversal ('..').",{code:"INVALID_PATH"});for(let s of Et)if(n===s||n.startsWith(`${s}/`))throw new c(`Path '${t}' is blocked because Umami API keys cannot access account, auth, or admin routes.`,{code:"BLOCKED_PATH"});return t}function Tt(e,t){let i=e.trim();if(!i)return"empty response body";try{let n=JSON.parse(i);if(k(n)){let s=n.error;if(k(s)){let{message:r,code:a}=s;if(typeof r==="string"&&typeof a==="string")return K(`${r} (${a})`,t);if(typeof r==="string")return K(r,t)}if(typeof s==="string")return K(s,t);if(typeof n.message==="string")return K(n.message,t)}}catch{}return K(i.replace(/\s+/g," ").slice(0,300),t)}async function y(e){let{baseUrl:t,apiKey:i,path:n,params:s={},timeoutMs:r=De}=e,a=At(n),o=new URLSearchParams;for(let[f,h]of Object.entries(s)){if(h===void 0||h==="")continue;o.set(f,String(h))}let p=o.toString(),u=`${t}${a}${p?`?${p}`:""}`,m={Accept:"application/json","User-Agent":It};if(i)m.Authorization=`Bearer ${i}`;let l,d;try{if(l=await fetch(u,{method:"GET",headers:m,redirect:"manual",signal:AbortSignal.timeout(r)}),l.status>=300&&l.status<400){let f=l.headers.get("location"),h=f?` (Location: ${K(f,i)})`:"";throw new N(l.status,`Unexpected HTTP ${l.status} redirect from ${t}${h}. Refusing to forward credentials across redirects; update UMAMI_URL to the canonical destination URL.`,"UNEXPECTED_REDIRECT")}d=await l.text()}catch(f){if(f instanceof N)throw f;let h=f instanceof Error?f.name:"";if(h==="TimeoutError"||h==="AbortError")throw new N(null,`Timed out reaching Umami at ${t} after ${r}ms.`,"TIMEOUT");throw new N(null,`Could not reach Umami at ${t}. Check UMAMI_URL and network access.`,"NETWORK_ERROR")}if(!l.ok){let f=Tt(d,i),h="";if(l.status===401)h=" Verify UMAMI_KEY is a valid API key for this self-hosted instance.";else if(l.status===403)h=" This API key or account does not have permission to read the requested resource.";else if(l.status===404)h=" Verify the website ID, endpoint path, and Umami version.";else if(l.status===400)h=" Verify the query parameters, metric type, and date range.";throw new N(l.status,`Umami API returned HTTP ${l.status}: ${f}.${h}`,l.status===401?"UNAUTHORIZED":"API_ERROR")}if(!d.trim())return null;try{let f=JSON.parse(d);return ge(f,i)}catch{throw new N(null,`Umami returned a non-JSON response from ${a}. Verify UMAMI_URL points to a self-hosted Umami instance.`,"NON_JSON_RESPONSE")}}async function be(e,t,i){let n=Array(e.length),s=0,r=Math.min(t,e.length);return await Promise.all(Array.from({length:r},async()=>{while(s<e.length){let a=s;s+=1,n[a]=await i(e[a])}})),n}async function W(e){let t=[],i=new Set,n=1;while(n<=100){let s=await y({baseUrl:e.baseUrl,apiKey:e.apiKey,path:e.path,params:{...e.params,page:n,pageSize:100},timeoutMs:e.timeoutMs});if(!k(s)||!Array.isArray(s.data))throw new N(null,`Unexpected response shape from ${e.path}: expected an object with a 'data' array.`,"UNEXPECTED_RESPONSE");let r=s.data,a=0;for(let u of r){let m=e.parseItem(u);if(m&&!i.has(m.id))i.add(m.id),t.push(m),a+=1}let o=Number(s.count),p=Number.isFinite(o)?o:t.length;if(r.length===0||a===0||t.length>=p)break;n+=1}return t}function Ze(e){if(!k(e)||typeof e.id!=="string")return null;return{...e,id:e.id,name:typeof e.name==="string"?e.name:"",domain:typeof e.domain==="string"?e.domain:""}}function Qe(e){if(!k(e)||typeof e.id!=="string")return null;return{...e,id:e.id,name:typeof e.name==="string"?e.name:"",url:typeof e.url==="string"?e.url:"",slug:typeof e.slug==="string"?e.slug:""}}function et(e){if(!k(e)||typeof e.id!=="string")return null;return{...e,id:e.id,name:typeof e.name==="string"?e.name:"",slug:typeof e.slug==="string"?e.slug:""}}function Ut(e){if(!k(e)||typeof e.id!=="string")return null;return{...e,id:e.id,name:typeof e.name==="string"?e.name:""}}function vt(e){if(!k(e)||typeof e.id!=="string")return null;return{...e,id:e.id,name:typeof e.name==="string"?e.name:""}}function je(e){return{...e,id:e.id,name:e.name,domain:e.url||e.slug,slug:e.slug,url:e.url,entityType:"link"}}function He(e){return{...e,id:e.id,name:e.name,domain:e.slug,slug:e.slug,entityType:"pixel"}}async function we(e){return W({baseUrl:e.baseUrl,apiKey:e.apiKey,path:"/api/websites",params:{includeTeams:e.includeTeams===!1?void 0:!0,search:e.search},parseItem:Ze,timeoutMs:e.timeoutMs})}async function xe(e){return W({baseUrl:e.baseUrl,apiKey:e.apiKey,path:"/api/teams",parseItem:Ut,timeoutMs:e.timeoutMs})}async function Le(e){let t=await W({baseUrl:e.baseUrl,apiKey:e.apiKey,path:e.personalPath,params:{search:e.search},parseItem:e.parseItem,timeoutMs:e.timeoutMs});if(e.includeTeams===!1)return t;let i=[];try{i=await xe({baseUrl:e.baseUrl,apiKey:e.apiKey,timeoutMs:e.timeoutMs})}catch(a){if(!(a instanceof N&&(a.status===403||a.status===404)))throw a}if(i.length===0)return t;let n=await be(i,5,async(a)=>{try{return await W({baseUrl:e.baseUrl,apiKey:e.apiKey,path:`/api/teams/${a.id}/${e.teamSubpath}`,params:{search:e.search},parseItem:e.parseItem,timeoutMs:e.timeoutMs})}catch(o){if(o instanceof N&&(o.status===401||o.status===403||o.status===404))return[];throw o}}),s=[...t],r=new Set(t.map((a)=>a.id));for(let a of n)for(let o of a)if(!r.has(o.id))r.add(o.id),s.push(o);return s}async function Oe(e){return Le({...e,personalPath:"/api/links",teamSubpath:"links",parseItem:Qe})}async function Me(e){return Le({...e,personalPath:"/api/pixels",teamSubpath:"pixels",parseItem:et})}async function tt(e){return Le({...e,personalPath:"/api/boards",teamSubpath:"boards",parseItem:vt})}function Xe(e){return e.trim().toLowerCase().replace(/^https?:\/\//,"").split("/")[0].replace(/^www\./,"")}function b(e){return{id:e.id,name:e.name,domain:e.domain,...e.entityType&&e.entityType!=="website"?{type:e.entityType}:{},...e.entityType&&e.entityType!=="website"&&typeof e.slug==="string"&&e.slug?{slug:e.slug}:{}}}async function re(e){let t=e.identifier.trim();if(!t)throw new c("--site must not be empty.",{code:"INVALID_SITE"});if(St.test(t)){try{let d=await y({baseUrl:e.baseUrl,apiKey:e.apiKey,path:`/api/websites/${t}`,timeoutMs:e.timeoutMs}),f=Ze(d);if(f)return f}catch(d){if(!(d instanceof N&&d.status===404))throw d}if(!e.websitesOnly){try{let d=await y({baseUrl:e.baseUrl,apiKey:e.apiKey,path:`/api/links/${t}`,timeoutMs:e.timeoutMs}),f=Qe(d);if(f)return je(f)}catch(d){if(!(d instanceof N&&(d.status===401||d.status===403||d.status===404)))throw d}try{let d=await y({baseUrl:e.baseUrl,apiKey:e.apiKey,path:`/api/pixels/${t}`,timeoutMs:e.timeoutMs}),f=et(d);if(f)return He(f)}catch(d){if(!(d instanceof N&&(d.status===401||d.status===403||d.status===404)))throw d}}throw new c(`Site '${t}' not found.`,{code:"SITE_NOT_FOUND"})}let i=await we({baseUrl:e.baseUrl,apiKey:e.apiKey,includeTeams:!0,timeoutMs:e.timeoutMs}),n=t.toLowerCase(),s=Xe(t),r=i.filter((d)=>{let f=d.domain.trim().toLowerCase(),h=d.name.trim().toLowerCase();return f===n||s!==""&&Xe(f)===s||h===n});if(r.length===1)return r[0];if(r.length>1){let d=r.map((f)=>`${f.name} (${f.domain}, ${f.id})`).join(", ");throw new c(`Site '${t}' is ambiguous. Matching websites: ${d}. Pass a domain or UUID.`,{code:"AMBIGUOUS_SITE"})}let a=[];if(!e.websitesOnly){let[d,f]=await Promise.all([Oe({baseUrl:e.baseUrl,apiKey:e.apiKey,includeTeams:!0,timeoutMs:e.timeoutMs}).catch((I)=>{if(I instanceof N&&(I.status===403||I.status===404))return[];throw I}),Me({baseUrl:e.baseUrl,apiKey:e.apiKey,includeTeams:!0,timeoutMs:e.timeoutMs}).catch((I)=>{if(I instanceof N&&(I.status===403||I.status===404))return[];throw I})]);a=[...d.map(je),...f.map(He)];let h=a.filter((I)=>{let w=(I.slug??"").trim().toLowerCase(),v=I.name.trim().toLowerCase();return w===n||v===n});if(h.length===1)return h[0];if(h.length>1){let I=h.map((w)=>`${w.name} (${w.entityType}:${w.slug??w.domain}, ${w.id})`).join(", ");throw new c(`Identifier '${t}' matched multiple links/pixels: ${I}. Pass the exact UUID.`,{code:"AMBIGUOUS_SITE"})}}let o=[...i,...a],p=o.filter((d)=>d.name.toLowerCase().includes(n)||d.domain.toLowerCase().includes(n)||typeof d.slug==="string"&&d.slug.toLowerCase().includes(n)),u=(d)=>d.entityType&&d.entityType!=="website"?`${d.name} (${d.entityType}:${d.slug??d.domain}, ${d.id})`:`${d.name} (${d.domain}, ${d.id})`,m=(d)=>d.map(u).join(", "),l=p.length>0?` Did you mean: ${m(p)}? Pass the exact domain, slug, name, or UUID.`:` Accessible targets: ${o.length>0?m(o):"none"}.`;throw new c(`Site '${t}' not found.${l}`,{code:"SITE_NOT_FOUND"})}function ae(e){if(typeof e==="number"&&Number.isFinite(e))return e;if(typeof e==="string"&&e.trim()!==""){let t=Number(e);if(Number.isFinite(t))return t}return null}function Be(e,t=2){let i=10**t;return Math.round(e*i)/i}function oe(e){if(e.visits<=0)return{bounceRate:0,avgVisitDurationSeconds:0};return{bounceRate:Be(e.bounces/e.visits*100,2),avgVisitDurationSeconds:Be(e.totaltime/e.visits,2)}}function Je(e,t){if(!k(e))throw new N(null,`Unexpected response shape for ${t}: expected an object.`,"UNEXPECTED_RESPONSE");let i={};for(let n of he){let s=ae(e[n]);if(s===null)throw new N(null,`Unexpected response shape for ${t}: missing or non-numeric '${n}' field.`,"UNEXPECTED_RESPONSE");i[n]=s}return{...i,...oe(i)}}function _e(e){let t=Je(e,"/stats"),i=e,n=i.comparison!==void 0&&i.comparison!==null?Je(i.comparison,"/stats.comparison"):void 0;return n?{...t,comparison:n}:t}function Ie(e){if(!k(e))throw new N(null,"Unexpected response shape from /active: expected an object with numeric 'visitors'.","UNEXPECTED_RESPONSE");let t=ae(e.visitors);if(t===null)throw new N(null,"Unexpected response shape from /active: missing or non-numeric 'visitors' field.","UNEXPECTED_RESPONSE");return t}var Rt="7d",me=["today","yesterday","24h","7d","30d","90d","6m","12m","1y","all","0day","24hour","0week","7day","0month","30day","90day","0year","6month","12month"],Nt=new Set(me),ue=["minute","hour","day","month","year"],kt=new Set(ue),Pt={Sun:0,Mon:1,Tue:2,Wed:3,Thu:4,Fri:5,Sat:6};function st(e,t){let n=new Intl.DateTimeFormat("en-US",{timeZone:t,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",weekday:"short",hourCycle:"h23"}).formatToParts(e),s=(a)=>Number(n.find((o)=>o.type===a)?.value),r=n.find((a)=>a.type==="weekday")?.value??"Sun";return{year:s("year"),month:s("month"),day:s("day"),hour:s("hour"),minute:s("minute"),second:s("second"),weekday:Pt[r]??0}}function it(e,t){let i=st(e,t),n=Date.UTC(i.year,i.month-1,i.day,i.hour,i.minute,i.second),s=Math.floor(e.getTime()/1000)*1000;return n-s}function Y(e,t,i,n){if(!Number.isInteger(e)||e<t||e>i)throw new c(`${n} value ${e} is out of range.`,{code:"INVALID_DATE"});return e}function V(e,t,i,n,s,r,a,o){let p=Date.UTC(e,t-1,i,n,s,r,a),u=new Date(p);if(u.getUTCFullYear()!==e||u.getUTCMonth()!==t-1||u.getUTCDate()!==i||u.getUTCHours()!==n||u.getUTCMinutes()!==s||u.getUTCSeconds()!==r)throw new c(`Invalid calendar date '${e}-${String(t).padStart(2,"0")}-${String(i).padStart(2,"0")}'.`,{code:"INVALID_DATE"});let m=it(u,o),l=p-m,d=it(new Date(l),o);if(d!==m)l=p-d;return l}function Ee(e,t,i,n){let s=new Date(Date.UTC(e,t-1,i+n));return{year:s.getUTCFullYear(),month:s.getUTCMonth()+1,day:s.getUTCDate()}}function Dt(e,t){return new Date(Date.UTC(e,t,0)).getUTCDate()}function xt(e,t,i){let n=e*12+(t-1)+i;return{year:Math.floor(n/12),month:(n%12+12)%12+1}}function nt(e,t,i){let n=e.trim();if(!n)throw new c("Date value must not be empty.",{code:"INVALID_DATE"});if(/^\d+$/.test(n)){if(n.length!==10&&n.length!==13)throw new c(`Invalid numeric timestamp '${e}'. Use 10-digit Unix seconds, 13-digit Unix milliseconds, YYYY-MM-DD, or ISO 8601.`,{code:"INVALID_DATE"});let a=Number.parseInt(n,10);return n.length===10?a*1000:a}let s=/^(\d{4})-(\d{2})-(\d{2})$/.exec(n);if(s){let a=Y(Number(s[1]),1,9999,"Year"),o=Y(Number(s[2]),1,12,"Month"),p=Y(Number(s[3]),1,31,"Day");return V(a,o,p,i?23:0,i?59:0,i?59:0,i?999:0,t)}let r;if(/(?:z|[+-]\d{2}:?\d{2})$/i.test(n))r=Date.parse(n);else{let a=/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/.exec(n);if(!a)throw new c(`Invalid date '${e}'. Use YYYY-MM-DD, ISO 8601 (YYYY-MM-DDTHH:mm:ssZ), 10-digit Unix seconds, or 13-digit Unix milliseconds.`,{code:"INVALID_DATE"});let o=Number((a[7]??"0").padEnd(3,"0"));r=V(Y(Number(a[1]),1,9999,"Year"),Y(Number(a[2]),1,12,"Month"),Y(Number(a[3]),1,31,"Day"),Y(Number(a[4]),0,23,"Hour"),Y(Number(a[5]),0,59,"Minute"),Y(Number(a[6]??"0"),0,59,"Second"),o,t)}if(!Number.isFinite(r))throw new c(`Invalid date '${e}'. Use YYYY-MM-DD, ISO 8601, 10-digit Unix seconds, or 13-digit Unix milliseconds.`,{code:"INVALID_DATE"});return r}function Lt(e,t,i=new Date){let n=i.getTime(),s=st(i,t),r=3600000,a=86400000,o=()=>V(s.year,s.month,s.day,23,59,59,999,t),p=(m)=>{let l=Ee(s.year,s.month,s.day,-m);return{startAt:V(l.year,l.month,l.day,0,0,0,0,t),endAt:o()}},u=(m)=>{let l=xt(s.year,s.month,-m),d=Dt(s.year,s.month);return{startAt:V(l.year,l.month,1,0,0,0,0,t),endAt:V(s.year,s.month,d,23,59,59,999,t)}};switch(e){case"24h":return{startAt:n-86400000,endAt:n};case"7d":return{startAt:n-604800000,endAt:n};case"30d":return{startAt:n-2592000000,endAt:n};case"90d":return{startAt:n-7776000000,endAt:n};case"24hour":{let m=V(s.year,s.month,s.day,s.hour,0,0,0,t),l=V(s.year,s.month,s.day,s.hour,59,59,999,t);return{startAt:m-86400000,endAt:l}}case"today":case"0day":return p(0);case"yesterday":{let m=Ee(s.year,s.month,s.day,-1);return{startAt:V(m.year,m.month,m.day,0,0,0,0,t),endAt:V(m.year,m.month,m.day,23,59,59,999,t)}}case"0week":{let m=Ee(s.year,s.month,s.day,-s.weekday),l=Ee(m.year,m.month,m.day,6);return{startAt:V(m.year,m.month,m.day,0,0,0,0,t),endAt:V(l.year,l.month,l.day,23,59,59,999,t)}}case"7day":return p(7);case"0month":return u(0);case"30day":return p(30);case"90day":return p(90);case"6m":case"6month":return u(6);case"12m":case"12month":case"1y":return u(12);case"0year":return{startAt:V(s.year,1,1,0,0,0,0,t),endAt:V(s.year,12,31,23,59,59,999,t)};case"all":return{startAt:Date.UTC(2000,0,1,0,0,0,0),endAt:n};default:throw new c(`Unsupported period '${e}'. Supported values: ${me.join(", ")}.`,{code:"INVALID_PERIOD"})}}function Ce(e,t=new Date){let i=G(e.timezone);if(e.start!==void 0||e.end!==void 0){if(!e.start||!e.end)throw new c("--start and --end must be provided together.",{code:"INVALID_DATE_RANGE"});if(e.period)throw new c("Use either --period or --start/--end, not both.",{code:"INVALID_DATE_RANGE"});let o=nt(e.start,i,!1),p=nt(e.end,i,!0);if(p<o)throw new c("--end must not be earlier than --start.",{code:"INVALID_DATE_RANGE"});return{startAt:o,endAt:p,startIso:new Date(o).toISOString(),endIso:new Date(p).toISOString(),timezone:i}}let s=e.period??Rt;if(!Nt.has(s))throw new c(`Unsupported period '${s}'. Supported values: ${me.join(", ")}.`,{code:"INVALID_PERIOD"});let{startAt:r,endAt:a}=Lt(s,i,t);return{startAt:r,endAt:a,startIso:new Date(r).toISOString(),endIso:new Date(a).toISOString(),timezone:i,period:s}}function Q(e,t,i){if(i!==void 0){if(!kt.has(i))throw new c(`Invalid --unit '${i}'. Supported values: ${ue.join(", ")}.`,{code:"INVALID_UNIT"});return i}let n=Math.max(0,t-e),s=3600000,r=86400000;if(n<=2*s)return"minute";if(n<=48*s)return"hour";if(n<=180*r)return"day";if(n<=730*r)return"month";return"year"}var Ve=fe.version,Se=["path","fullPath","entry","exit","title","query","hostname","referrer","domain","channel","event","tag","browser","os","device","screen","language","country","region","city","distinctId","utmSource","utmMedium","utmCampaign","utmContent","utmTerm"],$e=["path","entry","exit","referrer","domain","title","query","os","browser","device","country","region","city","tag","hostname","distinctId","language","event","eventType","utmSource","utmMedium","utmCampaign","utmContent","utmTerm"],Ot=[...$e,"segment","cohort","excludeBounce","match"],le=["path","referrer","title","query","os","browser","device","country","region","city","tag","hostname","distinctId","language","event","utmSource","utmMedium","utmCampaign","utmContent","utmTerm"],j=["device","browser","os","country"],de=["lcp","inp","cls","fcp","ttfb"],te=["path","title","device","browser"],ie=["country","region","referrer","channel"],ce=["unresolved","resolved","ignored"],pe=["release","environment","browser","urlPath"],Ge=`umami v${Ve} - Read-only CLI for self-hosted Umami v3 analytics

USAGE
  umami <command> [options]
  umami <command> --help
  umami help [command [subcommand]]

DESCRIPTION
  Queries a self-hosted Umami v3 instance using its REST API (/api/*) and prints
  compact JSON to stdout. Strictly read-only (HTTP GET only; never mutates websites,
  users, or tracking data). Does not support Umami Cloud (https://api.umami.is/v1).

FIRST-TIME SETUP & AUTHENTICATION
  Configuration resolves in this order (highest precedence first):
    1. Environment variables:
         UMAMI_URL       Base URL of the Umami instance (e.g. https://analytics.example.com)
         UMAMI_KEY       API key from Umami (Settings -> API keys; e.g. umami_...)
         UMAMI_TIMEZONE  Optional default IANA timezone (default: local system timezone)
    2. JSON config file at $HOME/.config/umami/config.json (mode 0600).
       Override directory or file path with UMAMI_CONFIG_PATH.

  To inspect current setup without exposing secrets:
    umami config status

  If unconfigured (exit code 2, code "CONFIG_MISSING"), ask the user for:
    1. Their self-hosted Umami instance URL
    2. Their Umami API key
  Then choose one of two options:
    Option A (save to $HOME/.config/umami/config.json with 0600 permissions):
      printf '%s' '<API_KEY>' | umami config set --url '<URL>' --key-stdin
      (or let the user run "umami config init" interactively in their terminal)
    Option B (environment variables):
      export UMAMI_URL='<URL>'
      export UMAMI_KEY='<API_KEY>'

COMMANDS
  config        Inspect, save, interactively configure, test, or clear credentials
  heartbeat     Check instance availability via GET /api/heartbeat (no key needed)
  websites      List accessible websites (auto-paginated) or inspect one site
  links         List tracked short links (personal + team) or inspect one link
  pixels        List tracking pixels (personal + team) or inspect one pixel
  teams         List accessible teams or inspect one team and its members
  boards        List dashboards/boards (personal + team) or inspect one board
  summary       Cross-site (or single-site) KPIs, comparisons, totals, and active users
  stats         Aggregate KPIs for one target (pageviews, visitors, bounce rate, etc.)
  active        Current active visitors (last ~5 minutes)
  realtime      Live realtime activity snapshot (events, countries, referrers, series)
  pageviews     Pageviews and sessions time series over a date range
  metrics       Ranked breakdown for one of 26 dimensions (path, fullPath, referrer, etc.)
  breakdown     Multi-dimension breakdown (--fields country,device)
  retention     Daily returning-visitor retention cohorts
  journeys      Multi-step user navigation and event flows
  attribution   First-click or last-click conversion attribution
  goals         Saved goals list, per-goal reports (--id), or ad-hoc goal conversions
  funnels       Saved funnels list, per-funnel reports (--id), or ad-hoc funnel steps
  performance   Web Vitals (LCP, INP, CLS, FCP, TTFB) stats, chart, and metrics
  errors        Tracked client JS error issues, stats, values, and occurrences
  revenue       Revenue totals, chart, dimension metrics, and sessions (--currency)
  events        List recent events, event time series (--series), or event stats (--stats)
  event-data    Custom event properties, fields, values, and stats
  sessions      List visitor sessions, session detail (--id), stats (--stats), or heatmap (--weekly)
  session-data  Custom session properties, values, and stats
  daterange     Earliest and latest recorded timestamps
  raw           Read-only GET escape hatch for any other /api/... endpoint
  help          Show root or command-specific help

GLOBAL OPTIONS
  -h, --help          Show help for the root CLI or a specific command
  -v, --version       Print CLI version
  --pretty            Pretty-print JSON output (default is compact single-line JSON)
  --timeout <MS>      HTTP request timeout in milliseconds (default: 30000)

SITE & ENTITY RESOLUTION (--site)
  Analytics commands that take --site resolve websites AND tracked links/pixels:
    - Website, link, or pixel UUID  (direct lookup; fastest)
    - Website domain                (case-insensitive, ignores leading http(s):// and www.)
    - Exact website, link, or pixel name or link/pixel slug (case-insensitive)
  Run "umami websites", "umami links", or "umami pixels" to see available targets.

DATE RANGES & TIMEZONES
  Default range: --period 7d.
  Provide EITHER --period OR both --start and --end (never both together).
  Relative periods (--period):
    Rolling:   24h, 7d, 30d, 90d
    Calendar:  today, yesterday, 0day, 24hour, 0week, 7day, 0month, 30day, 90day,
               0year, 6m, 6month, 12m, 12month, 1y
    Lifetime:  all (resolves the target's recorded daterange up to now)
    (Calendar periods match the Umami dashboard's startOf/endOf day/hour/month bounds.)
  Explicit dates (--start / --end):
    - YYYY-MM-DD             Start uses 00:00:00.000, end uses 23:59:59.999 in --timezone
    - YYYY-MM-DDTHH:mm[:ss]  Interpreted in --timezone
    - ISO 8601 with offset   e.g. 2026-12-01T00:00:00Z
    - Unix timestamp         10-digit seconds or 13-digit milliseconds
  Timezone (--timezone):
    Any IANA timezone (e.g. UTC, America/New_York, Europe/Istanbul).
    Defaults to UMAMI_TIMEZONE, saved config timezone, or local system timezone.

FILTERING (--param KEY=VALUE)
  Analytics commands accept repeatable --param KEY=VALUE filters.
  Repeating a filter column (e.g. --param path=c./blog --param path=dnc./blog/draft)
  automatically numbers duplicate keys (path, path1, path2) as required by Umami v3.
  Combine multiple filters with --param match=all (default) or --param match=any.
  Common filter keys:
    ${Ot.join(", ")}
  Operator prefixes supported by Umami v3:
    exact match (default / eq.)   --param country=US  (or comma list: country=US,DE)
    not equal (neq.)              --param path=neq./admin
    contains / not contains       --param path=c./blog   --param path=dnc./draft
    regex / not regex             --param referrer=re.google|bing   (or nre.)
    is set / not set              --param tag=s.1   --param tag=ns.1
    boolean true / false          --param flag=t.1  --param flag=f.1
    numeric / date comparisons    gt., lt., gte., lte., bf. (before), af. (after)
  Custom property filters (dataType: 1=string, 2=number, 3=boolean, 4=date, 5=array):
    event property:   --param epf0=1.eq.plan.pro
    session property: --param spf0=1.eq.tier.enterprise

OUTPUT & EXIT CODES
  - Success: compact JSON written to stdout (use --pretty for indentation), exit code 0.
  - Errors:  structured JSON written to stderr:
      {"error":{"code":"...","message":"...","details":{...}}}
  - Exit codes:
      0  Success
      1  CLI argument error, network error, or API error
      2  Missing/invalid configuration or HTTP 401 Unauthorized

QUICK EXAMPLES
  umami config status
  umami websites
  umami links
  umami summary --period 7day
  umami stats --site example.com --period 30day --compare yoy
  umami metrics --site example.com --type fullPath --limit 10 --period 30d --expanded
  umami breakdown --site example.com --fields country,device --period 30d
  umami retention --site example.com --period 30d
  umami funnels --site example.com --step path:/ --step path:/pricing --step event:signup
  umami performance --site example.com --period 7d
  umami errors --site example.com --status unresolved --period 7d
  umami event-data --site example.com --values --property plan --event signup --period 30d

Run "umami <command> --help" for complete flags, response shapes, and examples.
`,T={config:`USAGE
  umami config <subcommand> [options]

DESCRIPTION
  Manage self-hosted Umami credentials stored in $HOME/.config/umami/config.json
  (mode 0600) or inspect effective configuration resolved from environment variables
  (UMAMI_URL, UMAMI_KEY) and disk.

SUBCOMMANDS
  status   Show whether URL and key are configured, their sources (env|file|missing),
           config file path, and any fileError. Never outputs the raw API key.
  init     Interactively prompt in a TTY for instance URL, API key (masked), and
           optional timezone; verifies connectivity before saving.
  set      Save URL, API key, and/or timezone non-interactively to config.json.
           Verifies connectivity against the instance unless --skip-verify is passed.
  test     Check server heartbeat (GET /api/heartbeat) and API key auth
           (GET /api/websites?pageSize=1), reporting latency and site count.
  clear    Remove $HOME/.config/umami/config.json.

EXAMPLES
  umami config status
  umami config init
  printf '%s' "$MY_KEY" | umami config set --url https://analytics.example.com --key-stdin
  umami config set --timezone UTC --skip-verify
  umami config test
  umami config clear

Run "umami config <subcommand> --help" for detailed options.
`,"config status":`USAGE
  umami config status [--pretty]

DESCRIPTION
  Inspect effective configuration without contacting the server and without printing
  any secret material. Always exits 0, reporting any corrupt config file in fileError.

OUTPUT SCHEMA
  {
    "configured": boolean,
    "url": string | null,
    "urlSource": "env" | "file" | "missing",
    "keyConfigured": boolean,
    "keySource": "env" | "file" | "missing",
    "timezone": string,
    "timezoneSource": "env" | "file" | "system",
    "configRoot": string,
    "configFile": string,
    "fileExists": boolean,
    "fileError": string | null
  }
`,"config init":`USAGE
  umami config init [--skip-verify] [--timeout <MS>] [--pretty]

DESCRIPTION
  Interactive terminal setup wizard. Prompts for:
    1. Umami instance URL (e.g. https://analytics.example.com)
    2. Umami API key (masked input; created under Settings -> API keys)
    3. Optional default IANA timezone

  Verifies reachability and authentication before writing $HOME/.config/umami/config.json
  with owner-only permissions (0700 directory, 0600 file). Requires an interactive TTY.
  For non-interactive agent execution, use "umami config set --url <URL> --key-stdin".

OPTIONS
  --skip-verify     Save without verifying against the Umami server
  --timeout <MS>    Verification timeout in milliseconds (default: 30000)
  --pretty          Pretty-print JSON output
`,"config set":`USAGE
  umami config set [--url <URL>] [--key-stdin | --key <KEY>] [--timezone <TZ>] [--skip-verify] [--timeout <MS>] [--pretty]

DESCRIPTION
  Save one or more settings into $HOME/.config/umami/config.json (0600 permissions),
  merging with any already-saved values. Verifies the resulting URL and key against
  GET /api/heartbeat and GET /api/websites?pageSize=1 before saving unless --skip-verify
  is specified.

OPTIONS
  --url <URL>       Base URL of the Umami instance (without trailing /api)
  --key-stdin       Read UMAMI_KEY from stdin (RECOMMENDED; times out after 5s if stdin stays open)
  --key <KEY>       Pass UMAMI_KEY directly as an argument (avoid on shared systems)
  --timezone <TZ>   Save a default IANA timezone (e.g. UTC, Europe/Istanbul)
  --skip-verify     Skip live server verification before saving
  --timeout <MS>    Verification timeout in milliseconds (default: 30000)
  --pretty          Pretty-print JSON output

EXAMPLES
  printf '%s' '<API_KEY>' | umami config set --url https://analytics.example.com --key-stdin
  umami config set --timezone America/New_York --skip-verify
`,"config test":`USAGE
  umami config test [--timeout <MS>] [--pretty]

DESCRIPTION
  Verify live connectivity and authentication using the resolved UMAMI_URL and UMAMI_KEY.
  Calls GET /api/heartbeat (availability) and GET /api/websites?pageSize=1 (auth check).

OUTPUT SCHEMA
  {
    "ok": true,
    "url": string,
    "heartbeat": { "ok": boolean, "latencyMs": number },
    "auth": { "ok": true, "accessibleWebsites": number, "latencyMs": number }
  }
`,"config clear":`USAGE
  umami config clear [--pretty]

DESCRIPTION
  Delete $HOME/.config/umami/config.json. Does not modify shell environment variables
  (UMAMI_URL, UMAMI_KEY).
`,heartbeat:`USAGE
  umami heartbeat [--url <URL>] [--timeout <MS>] [--pretty]

DESCRIPTION
  Ping the Umami availability endpoint (GET /api/heartbeat) to confirm the instance is
  reachable and responding. Does not require an API key.

OPTIONS
  --url <URL>       Override UMAMI_URL for this check
  --timeout <MS>    HTTP timeout in milliseconds (default: 30000)
  --pretty          Pretty-print JSON output

OUTPUT SCHEMA
  {
    "ok": boolean,
    "url": string,
    "latencyMs": number,
    "response": { "ok": true }
  }

EXAMPLES
  umami heartbeat
  umami heartbeat --url https://analytics.example.com
`,websites:`USAGE
  umami websites [--search <TEXT>] [--site <SITE>] [--no-teams] [--timeout <MS>] [--pretty]

DESCRIPTION
  List all websites accessible to the configured API key via GET /api/websites
  (automatically paginating all pages), or return a single resolved website if --site
  is supplied.

OPTIONS
  --search <TEXT>   Filter websites by name or domain substring
  --site <SITE>     Return a single website matching UUID, exact domain, or exact name
  --no-teams        Exclude team-owned websites (team websites are included by default)
  --timeout <MS>    HTTP timeout in milliseconds (default: 30000)
  --pretty          Pretty-print JSON output

OUTPUT SCHEMA
  Without --site:
    { "count": number, "websites": [{ "id", "name", "domain", "shareId", "teamId", "createdAt" }] }
  With --site:
    { "website": { "id", "name", "domain", ... } }

EXAMPLES
  umami websites
  umami websites --search blog
  umami websites --site example.com
`,summary:`USAGE
  umami summary [--site <SITE>] [--active-only] [--period <PERIOD> | --start <VAL> --end <VAL>]
                [--timezone <TZ>] [--compare prev|yoy] [--param KEY=VALUE]... [--timeout <MS>] [--pretty]

DESCRIPTION
  Fetch an executive traffic summary for all accessible websites (or one --site).
  Combines GET /api/websites/:id/stats (with comparison) and GET /api/websites/:id/active,
  computes bounceRate (%) and avgVisitDurationSeconds for every site, and aggregates
  totals across succeeding sites.

  In multi-site mode, if individual sites fail (for example HTTP 403), succeeding sites
  and totals are still returned alongside failedCount and an errors array. Cross-site
  visitor totals are sums of per-site visitors (not de-duplicated across domains).

OPTIONS
  --site <SITE>        Limit summary to one website (UUID, exact domain, or exact name)
  --active-only        Skip stats calls and only return current active visitors per site
  --period <PERIOD>    Relative period (${me.join(", ")}; default: 7d)
  --start <VAL>        Range start (YYYY-MM-DD, ISO 8601, 10/13-digit Unix). Requires --end.
  --end <VAL>          Range end (YYYY-MM-DD, ISO 8601, 10/13-digit Unix). Requires --start.
  --timezone <TZ>      IANA timezone (default: UMAMI_TIMEZONE / config / system)
  --compare <MODE>     Comparison period: prev (default) or yoy (year over year)
  --param KEY=VALUE    Repeatable Umami filter (e.g. --param country=US --param device=mobile)
  --timeout <MS>       HTTP timeout in milliseconds (default: 30000)
  --pretty             Pretty-print JSON output

EXAMPLES
  umami summary
  umami summary --period 30d --compare yoy
  umami summary --site example.com --period 24h
  umami summary --active-only
  umami summary --start 2026-12-01 --end 2026-12-15 --timezone UTC
`,stats:`USAGE
  umami stats --site <SITE> [--period <PERIOD> | --start <VAL> --end <VAL>]
              [--timezone <TZ>] [--compare prev|yoy] [--param KEY=VALUE]... [--timeout <MS>] [--pretty]

DESCRIPTION
  Fetch aggregate statistics for one website via GET /api/websites/:websiteId/stats
  and add derived bounceRate (%) and avgVisitDurationSeconds.

OPTIONS
  --site <SITE>        REQUIRED. Website UUID, exact domain, or exact name
  --period <PERIOD>    Relative period (default: 7d)
  --start <VAL>        Explicit range start (must pair with --end)
  --end <VAL>          Explicit range end (must pair with --start)
  --timezone <TZ>      IANA timezone
  --compare <MODE>     Comparison period: prev (default) or yoy
  --param KEY=VALUE    Repeatable Umami filter (country, path, referrer, browser, utmSource, etc.)
  --timeout <MS>       HTTP timeout in milliseconds (default: 30000)
  --pretty             Pretty-print JSON output

OUTPUT SCHEMA
  {
    "site": { "id", "name", "domain" },
    "range": { "startAt", "endAt", "startIso", "endIso", "timezone", "period?" },
    "compare": "prev" | "yoy",
    "stats": {
      "pageviews": number,
      "visitors": number,
      "visits": number,
      "bounces": number,
      "totaltime": number,
      "bounceRate": number,
      "avgVisitDurationSeconds": number,
      "comparison": { ... }
    }
  }

EXAMPLES
  umami stats --site example.com --period 24h
  umami stats --site example.com --period 30d --param country=US --param device=mobile
  umami stats --site example.com --start 2026-11-01 --end 2026-11-30 --compare yoy
`,active:`USAGE
  umami active --site <SITE> [--timeout <MS>] [--pretty]

DESCRIPTION
  Return the number of currently active visitors (last ~5 minutes) for a single website
  via GET /api/websites/:websiteId/active.

OPTIONS
  --site <SITE>     REQUIRED. Website UUID, exact domain, or exact name
  --timeout <MS>    HTTP timeout in milliseconds (default: 30000)
  --pretty          Pretty-print JSON output

OUTPUT SCHEMA
  { "site": { "id", "name", "domain" }, "visitors": number }

EXAMPLES
  umami active --site example.com
`,realtime:`USAGE
  umami realtime --site <SITE> [--timezone <TZ>] [--param KEY=VALUE]... [--timeout <MS>] [--pretty]

DESCRIPTION
  Return the live realtime snapshot via GET /api/realtime/:websiteId, including recent
  events, active countries, referrers, URLs, totals, and short-term series (last 30 minutes).

OPTIONS
  --site <SITE>        REQUIRED. Website UUID, exact domain, or exact name
  --timezone <TZ>      IANA timezone
  --param KEY=VALUE    Repeatable Umami filter
  --timeout <MS>       HTTP timeout in milliseconds (default: 30000)
  --pretty             Pretty-print JSON output

EXAMPLES
  umami realtime --site example.com
  umami realtime --site example.com --timezone Europe/Istanbul
`,pageviews:`USAGE
  umami pageviews --site <SITE> [--unit <UNIT>] [--period <PERIOD> | --start <VAL> --end <VAL>]
                  [--timezone <TZ>] [--compare prev|yoy] [--param KEY=VALUE]... [--timeout <MS>] [--pretty]

DESCRIPTION
  Return pageviews and sessions as time-bucketed series via GET /api/websites/:websiteId/pageviews.
  If --unit is omitted, an appropriate granularity is automatically selected from the range length.

OPTIONS
  --site <SITE>        REQUIRED. Website UUID, exact domain, or exact name
  --unit <UNIT>        Bucket size: ${ue.join(", ")} (auto-selected if omitted)
  --period <PERIOD>    Relative period (default: 7d)
  --start <VAL>        Explicit range start (must pair with --end)
  --end <VAL>          Explicit range end (must pair with --start)
  --timezone <TZ>      IANA timezone
  --compare <MODE>     Include comparison series: prev or yoy
  --param KEY=VALUE    Repeatable Umami filter
  --timeout <MS>       HTTP timeout in milliseconds (default: 30000)
  --pretty             Pretty-print JSON output

EXAMPLES
  umami pageviews --site example.com --period 7d --unit day
  umami pageviews --site example.com --period 24h --unit hour --timezone UTC
  umami pageviews --site example.com --period 30d --compare prev --param path=/pricing
`,metrics:`USAGE
  umami metrics --site <SITE> --type <TYPE> [--expanded] [--limit <N>] [--offset <N>]
                [--search <TEXT>] [--period <PERIOD> | --start <VAL> --end <VAL>]
                [--timezone <TZ>] [--param KEY=VALUE]... [--timeout <MS>] [--pretty]

DESCRIPTION
  Return ranked top values for a single analytics dimension via GET /api/websites/:websiteId/metrics
  (or GET /api/websites/:websiteId/metrics/expanded with --expanded).

VALID --type VALUES (26 Umami v3 dimensions)
  Page & navigation:  path, fullPath, entry, exit, title, query, hostname
  Acquisition:        referrer, domain, channel, utmSource, utmMedium, utmCampaign, utmContent, utmTerm
  Events & tags:      event, tag
  Visitor & tech:     country, region, city, browser, os, device, screen, language, distinctId
  Note: Without --expanded, page/event dimensions count views/events in "y", while
  visitor/channel dimensions count unique visitors in "y". Pass --expanded for both.

OPTIONS
  --site <SITE>        REQUIRED. Website UUID, exact domain, or exact name
  --type <TYPE>        REQUIRED. Dimension from the list above
  --expanded           Call /metrics/expanded for full per-row metrics (pageviews, visitors,
                       visits, bounces, totaltime, bounceRate, avgVisitDurationSeconds)
  --limit <N>          Max rows to return (integer >= 1)
  --offset <N>         Row offset for pagination (integer >= 0)
  --search <TEXT>      Filter dimension values containing TEXT
  --period <PERIOD>    Relative period (default: 7d)
  --start <VAL>        Explicit range start (must pair with --end)
  --end <VAL>          Explicit range end (must pair with --start)
  --timezone <TZ>      IANA timezone
  --param KEY=VALUE    Repeatable Umami filter
  --timeout <MS>       HTTP timeout in milliseconds (default: 30000)
  --pretty             Pretty-print JSON output

EXAMPLES
  umami metrics --site example.com --type path --limit 10 --period 30d
  umami metrics --site example.com --type referrer --expanded --limit 15 --period 30d
  umami metrics --site example.com --type country --period 7d --param path=c./blog
  umami metrics --site example.com --type utmCampaign --period 30d
`,events:`USAGE
  umami events --site <SITE> [--series | --stats] [--unit <UNIT>] [--limit <N>] [--page <N>]
               [--search <TEXT>] [--period <PERIOD> | --start <VAL> --end <VAL>]
               [--timezone <TZ>] [--param KEY=VALUE]... [--timeout <MS>] [--pretty]

DESCRIPTION
  Inspect pageview and custom events for a website:
    Default:   List recent events newest-first (GET /api/websites/:websiteId/events)
    --series:  Custom event counts over time (GET /api/websites/:websiteId/events/series)
    --stats:   Aggregate custom event totals (GET /api/websites/:websiteId/events/stats)

OPTIONS
  --site <SITE>        REQUIRED. Website UUID, exact domain, or exact name
  --series             Fetch time series of custom events (cannot combine with --stats)
  --stats              Fetch aggregate custom event statistics (cannot combine with --series)
  --unit <UNIT>        Time bucket for --series: ${ue.join(", ")} (auto-selected if omitted)
  --limit <N>          Page size (default list: 20) or max series items
  --page <N>           Page number for list mode (default: 1)
  --search <TEXT>      Search filter in list mode
  --period <PERIOD>    Relative period (default: 7d)
  --start <VAL>        Explicit range start (must pair with --end)
  --end <VAL>          Explicit range end (must pair with --start)
  --timezone <TZ>      IANA timezone
  --param KEY=VALUE    Repeatable Umami filter (e.g. --param eventType=2 for custom events only)
  --timeout <MS>       HTTP timeout in milliseconds (default: 30000)
  --pretty             Pretty-print JSON output

EXAMPLES
  umami events --site example.com --period 24h --limit 25
  umami events --site example.com --series --period 30d --unit day
  umami events --site example.com --stats --period 30d
`,sessions:`USAGE
  umami sessions --site <SITE> [--stats | --weekly | --id <SESSION_ID> [--activity | --properties]]
                 [--limit <N>] [--page <N>] [--search <TEXT>] [--period <PERIOD> | --start <VAL> --end <VAL>]
                 [--timezone <TZ>] [--param KEY=VALUE]... [--timeout <MS>] [--pretty]

DESCRIPTION
  Inspect visitor sessions for a website, link, or pixel:
    Default:                List sessions newest-first (GET /api/websites/:websiteId/sessions)
    --stats:                Aggregate session statistics (GET /api/websites/:websiteId/sessions/stats)
    --weekly:               Weekday-by-hour traffic distribution (GET /api/websites/:websiteId/sessions/weekly)
    --id <SESSION_ID>:      Single session detail (GET /api/websites/:websiteId/sessions/:sessionId),
                            or chronological events (--activity) or custom properties (--properties)

OPTIONS
  --site <SITE>        REQUIRED. Website/link/pixel UUID, domain, slug, or exact name
  --stats              Fetch session summary stats
  --weekly             Fetch weekday x hour traffic matrix
  --id <SESSION_ID>    Inspect one visitor session UUID
  --activity           With --id: chronological events for that session
  --properties         With --id: custom properties attached to that session
  --limit <N>          Page size for list mode (default: 20)
  --page <N>           Page number for list mode (default: 1)
  --search <TEXT>      Search filter in list mode
  --period <PERIOD>    Relative period (default: 7d)
  --start <VAL>        Explicit range start (must pair with --end)
  --end <VAL>          Explicit range end (must pair with --start)
  --timezone <TZ>      IANA timezone (used for --weekly bucketing and date parsing)
  --param KEY=VALUE    Repeatable Umami filter
  --timeout <MS>       HTTP timeout in milliseconds (default: 30000)
  --pretty             Pretty-print JSON output

EXAMPLES
  umami sessions --site example.com --period 24h --limit 20
  umami sessions --site example.com --stats --period 30d
  umami sessions --site example.com --weekly --period 30d --timezone Europe/Istanbul
  umami sessions --site example.com --id <SESSION_UUID> --activity --period 30d
`,links:`USAGE
  umami links [--search <TEXT>] [--id <LINK_ID>] [--no-teams] [--timeout <MS>] [--pretty]

DESCRIPTION
  List all tracked short links accessible to the API key (merging personal GET /api/links
  and team GET /api/teams/:teamId/links), or inspect a single link with --id.
  Pass any link UUID, slug, or name as --site to analytics commands (stats, pageviews,
  metrics, events, sessions) to read click analytics.

OPTIONS
  --search <TEXT>   Filter links by name, URL, or slug substring
  --id <LINK_ID>    Inspect a single tracked link UUID via GET /api/links/:linkId
  --no-teams        Exclude team-owned links (included by default)
  --timeout <MS>    HTTP timeout in milliseconds (default: 30000)
  --pretty          Pretty-print JSON output

EXAMPLES
  umami links
  umami links --search launch
  umami stats --site launch-promo --period 30d
`,pixels:`USAGE
  umami pixels [--search <TEXT>] [--id <PIXEL_ID>] [--no-teams] [--timeout <MS>] [--pretty]

DESCRIPTION
  List all tracking pixels accessible to the API key (merging personal GET /api/pixels
  and team GET /api/teams/:teamId/pixels), or inspect a single pixel with --id.
  Pass any pixel UUID, slug, or name as --site to analytics commands (stats, pageviews,
  metrics, events, sessions) to read impression analytics.

OPTIONS
  --search <TEXT>    Filter pixels by name or slug substring
  --id <PIXEL_ID>    Inspect a single tracking pixel UUID via GET /api/pixels/:pixelId
  --no-teams         Exclude team-owned pixels (included by default)
  --timeout <MS>     HTTP timeout in milliseconds (default: 30000)
  --pretty           Pretty-print JSON output

EXAMPLES
  umami pixels
  umami stats --site newsletter-open --period 30d
`,teams:`USAGE
  umami teams [--id <TEAM_ID>] [--members] [--timeout <MS>] [--pretty]

DESCRIPTION
  List teams accessible to the configured API key via GET /api/teams, or inspect one
  team (and optionally its members via GET /api/teams/:teamId/users) with --id.

OPTIONS
  --id <TEAM_ID>    Inspect a single team UUID via GET /api/teams/:teamId
  --members         With --id: also fetch team members
  --timeout <MS>    HTTP timeout in milliseconds (default: 30000)
  --pretty          Pretty-print JSON output

EXAMPLES
  umami teams
  umami teams --id <TEAM_UUID> --members
`,boards:`USAGE
  umami boards [--search <TEXT>] [--id <BOARD_ID> | --dashboard] [--no-teams] [--timeout <MS>] [--pretty]

DESCRIPTION
  List saved custom boards (merging personal GET /api/boards and team
  GET /api/teams/:teamId/boards), inspect one board with --id, or read the user's
  custom overview dashboard via GET /api/dashboard with --dashboard.

OPTIONS
  --search <TEXT>    Filter boards by name or description substring
  --id <BOARD_ID>    Inspect one board UUID via GET /api/boards/:boardId
  --dashboard        Inspect the user's overview dashboard board
  --no-teams         Exclude team-owned boards (included by default)
  --timeout <MS>     HTTP timeout in milliseconds (default: 30000)
  --pretty           Pretty-print JSON output

EXAMPLES
  umami boards
  umami boards --id <BOARD_UUID>
  umami boards --dashboard
`,retention:`USAGE
  umami retention --site <SITE> [--period <PERIOD> | --start <VAL> --end <VAL>]
                  [--timezone <TZ>] [--param KEY=VALUE]... [--timeout <MS>] [--pretty]

DESCRIPTION
  Return daily returning-visitor retention cohorts via GET /api/websites/:websiteId/retention.

OPTIONS
  --site <SITE>        REQUIRED. Website/link/pixel UUID, domain, slug, or exact name
  --period <PERIOD>    Relative period (default: 7d; pass 30d or 90d for multi-week cohorts)
  --start <VAL>        Explicit range start (must pair with --end)
  --end <VAL>          Explicit range end (must pair with --start)
  --timezone <TZ>      IANA timezone
  --param KEY=VALUE    Repeatable Umami filter
  --timeout <MS>       HTTP timeout in milliseconds (default: 30000)
  --pretty             Pretty-print JSON output

EXAMPLES
  umami retention --site example.com --period 30d
  umami retention --site example.com --start 2026-11-01 --end 2026-11-30 --timezone UTC
`,breakdown:`USAGE
  umami breakdown --site <SITE> --fields <DIM1,DIM2,...> [--period <PERIOD> | --start <VAL> --end <VAL>]
                  [--timezone <TZ>] [--param KEY=VALUE]... [--timeout <MS>] [--pretty]

DESCRIPTION
  Group traffic totals across one or more dimensions simultaneously via
  GET /api/websites/:websiteId/breakdown, automatically JSON-encoding the fields array.

VALID --fields DIMENSIONS
  ${le.join(", ")}

OPTIONS
  --site <SITE>        REQUIRED. Website/link/pixel UUID, domain, slug, or exact name
  --fields <LIST>      REQUIRED. Comma-separated (or repeatable) dimension names
  --period <PERIOD>    Relative period (default: 7d)
  --start <VAL>        Explicit range start (must pair with --end)
  --end <VAL>          Explicit range end (must pair with --start)
  --timezone <TZ>      IANA timezone
  --param KEY=VALUE    Repeatable Umami filter
  --timeout <MS>       HTTP timeout in milliseconds (default: 30000)
  --pretty             Pretty-print JSON output

EXAMPLES
  umami breakdown --site example.com --fields country,device --period 30d
  umami breakdown --site example.com --fields utmSource,utmCampaign,path --period 7day
`,journeys:`USAGE
  umami journeys --site <SITE> [--steps <2..7>] [--start-step <VAL>] [--end-step <VAL>]
                 [--period <PERIOD> | --start <VAL> --end <VAL>] [--timezone <TZ>]
                 [--param KEY=VALUE]... [--timeout <MS>] [--pretty]

DESCRIPTION
  Return multi-step user navigation and custom-event journeys via
  GET /api/websites/:websiteId/journeys.

OPTIONS
  --site <SITE>          REQUIRED. Website/link/pixel UUID, domain, slug, or exact name
  --steps <N>            Number of steps from 2 to 7 (default: 3)
  --start-step <VAL>     Anchor journeys starting at a URL path or event name
  --end-step <VAL>       Anchor journeys ending at a URL path or event name
  --period <PERIOD>      Relative period (default: 7d)
  --start <VAL>          Explicit range start (must pair with --end)
  --end <VAL>            Explicit range end (must pair with --start)
  --timezone <TZ>        IANA timezone
  --param KEY=VALUE      Repeatable Umami filter
  --timeout <MS>         HTTP timeout in milliseconds (default: 30000)
  --pretty               Pretty-print JSON output

EXAMPLES
  umami journeys --site example.com --steps 4 --period 30d
  umami journeys --site example.com --steps 3 --start-step /pricing --period 30d
`,attribution:`USAGE
  umami attribution --site <SITE> --type <path|event> --step <TARGET>
                    [--model <first-click|last-click>] [--currency <CODE>]
                    [--period <PERIOD> | --start <VAL> --end <VAL>] [--timezone <TZ>]
                    [--param KEY=VALUE]... [--timeout <MS>] [--pretty]

DESCRIPTION
  Compute first-click or last-click conversion attribution across channels, referrers,
  and UTM parameters via GET /api/websites/:websiteId/attribution.

OPTIONS
  --site <SITE>        REQUIRED. Website/link/pixel UUID, domain, slug, or exact name
  --type <TYPE>        REQUIRED. Conversion step type: path or event
  --step <TARGET>      REQUIRED. Target URL path (e.g. /thank-you) or custom event name
  --model <MODEL>      Attribution model: first-click (default) or last-click
  --currency <CODE>    Optional 3-letter currency code for revenue attribution (e.g. USD)
  --period <PERIOD>    Relative period (default: 7d)
  --start <VAL>        Explicit range start (must pair with --end)
  --end <VAL>          Explicit range end (must pair with --start)
  --timezone <TZ>      IANA timezone
  --param KEY=VALUE    Repeatable Umami filter
  --timeout <MS>       HTTP timeout in milliseconds (default: 30000)
  --pretty             Pretty-print JSON output

EXAMPLES
  umami attribution --site example.com --type event --step signup --model first-click --period 30d
  umami attribution --site example.com --type path --step /checkout/success --model last-click --currency USD --period 30d
`,goals:`USAGE
  umami goals --site <SITE> [--search <TEXT>]
  umami goals --site <SITE> --id <GOAL_ID> [--stats | --summary | --chart | --breakdown <FIELD> | --definition]
              [--unit <UNIT>] [--period <PERIOD> | --start <VAL> --end <VAL>] [--timezone <TZ>] [--param KEY=VALUE]...
  umami goals --site <SITE> --type <path|event> --value <TARGET>
              [--period <PERIOD> | --start <VAL> --end <VAL>] [--timezone <TZ>] [--param KEY=VALUE]...

DESCRIPTION
  Inspect saved goals or run ad-hoc goal conversion queries:
    Default:                   List saved goals (GET /api/websites/:websiteId/goals)
    --id <GOAL_ID>:            Run saved goal report (--stats default, --summary, --chart,
                               --breakdown ${j.join("|")}, or --definition)
    --type + --value:          Ad-hoc goal conversion stats (GET /api/websites/:websiteId/goals/stats)

OPTIONS
  --site <SITE>           REQUIRED. Website/link/pixel UUID, domain, slug, or exact name
  --id <GOAL_ID>          Saved goal UUID
  --stats                 With --id: conversion stats (default when --id is given)
  --summary               With --id: goal summary totals
  --chart                 With --id: goal conversion time series
  --breakdown <FIELD>     With --id: breakdown by ${j.join(", ")}
  --definition            With --id: return saved goal definition
  --type <path|event>     Ad-hoc goal target type (requires --value)
  --value <TARGET>        Ad-hoc goal target URL path or custom event name (requires --type)
  --search <TEXT>         Filter saved goal names when listing
  --unit <UNIT>           Time bucket for --chart
  --period <PERIOD>       Relative period (default: 7d)
  --start <VAL>           Explicit range start (must pair with --end)
  --end <VAL>             Explicit range end (must pair with --start)
  --timezone <TZ>         IANA timezone
  --param KEY=VALUE       Repeatable Umami filter
  --timeout <MS>          HTTP timeout in milliseconds (default: 30000)
  --pretty                Pretty-print JSON output

EXAMPLES
  umami goals --site example.com
  umami goals --site example.com --id <GOAL_UUID> --period 30d
  umami goals --site example.com --id <GOAL_UUID> --breakdown country --period 30d
  umami goals --site example.com --type event --value signup --period 30d
`,funnels:`USAGE
  umami funnels --site <SITE> [--search <TEXT>]
  umami funnels --site <SITE> --id <FUNNEL_ID> [--stats | --chart | --times | --breakdown <FIELD> | --definition]
                [--unit <UNIT>] [--period <PERIOD> | --start <VAL> --end <VAL>] [--timezone <TZ>] [--param KEY=VALUE]...
  umami funnels --site <SITE> --step <path|event>:<VALUE> --step <path|event>:<VALUE>...
                [--window <MINUTES>] [--strict] [--period <PERIOD> | --start <VAL> --end <VAL>] [--timezone <TZ>]

DESCRIPTION
  Inspect saved funnels or evaluate ad-hoc multi-step conversion funnels (automatically
  encoding the steps JSON array for Umami v3):
    Default:                   List saved funnels (GET /api/websites/:websiteId/funnels)
    --id <FUNNEL_ID>:          Run saved funnel report (--stats default, --chart, --times,
                               --breakdown ${j.join("|")}, or --definition)
    --step ... (2 to 8 steps): Ad-hoc funnel conversion stats (GET /api/websites/:websiteId/funnels/stats)

OPTIONS
  --site <SITE>           REQUIRED. Website/link/pixel UUID, domain, slug, or exact name
  --id <FUNNEL_ID>        Saved funnel UUID
  --stats                 With --id: step conversion stats (default when --id is given)
  --chart                 With --id: funnel conversion time series
  --times                 With --id: step-to-step conversion timing distribution
  --breakdown <FIELD>     With --id: breakdown by ${j.join(", ")}
  --definition            With --id: return saved funnel definition
  --step <SPEC>           Repeatable ad-hoc step as "path:/url" or "event:name" (2 to 8 steps)
  --steps <JSON>          Alternative raw JSON steps array for complex property-filtered steps
  --window <MINUTES>      Conversion window in minutes for ad-hoc funnels (default: 60)
  --strict                Require strict step order for ad-hoc funnels
  --search <TEXT>         Filter saved funnel names when listing
  --unit <UNIT>           Time bucket for --chart
  --period <PERIOD>       Relative period (default: 7d)
  --start <VAL>           Explicit range start (must pair with --end)
  --end <VAL>             Explicit range end (must pair with --start)
  --timezone <TZ>         IANA timezone
  --param KEY=VALUE       Repeatable Umami filter
  --timeout <MS>          HTTP timeout in milliseconds (default: 30000)
  --pretty                Pretty-print JSON output

EXAMPLES
  umami funnels --site example.com
  umami funnels --site example.com --id <FUNNEL_UUID> --times --period 30d
  umami funnels --site example.com --step path:/ --step path:/pricing --step event:signup --window 60 --period 30d
`,performance:`USAGE
  umami performance --site <SITE> [--chart | --type <${te.join("|")}>]
                    [--metric <${de.join("|")}>] [--unit <UNIT>] [--limit <N>]
                    [--period <PERIOD> | --start <VAL> --end <VAL>] [--timezone <TZ>]
                    [--param KEY=VALUE]... [--timeout <MS>] [--pretty]

DESCRIPTION
  Inspect Core Web Vitals and browser performance metrics (LCP, INP, CLS, FCP, TTFB):
    Default:         Aggregate Web Vitals summary (GET /api/websites/:websiteId/performance/stats)
    --chart:         Performance time series (GET /api/websites/:websiteId/performance/chart)
    --type <TYPE>:   Performance grouped by ${te.join(", ")} (GET /api/websites/:websiteId/performance/metrics)

OPTIONS
  --site <SITE>        REQUIRED. Website UUID, exact domain, or exact name
  --chart              Fetch performance time series
  --type <TYPE>        Group metrics by: ${te.join(", ")}
  --metric <METRIC>    Specific Web Vital: ${de.join(", ")}
  --unit <UNIT>        Time bucket for --chart (auto-selected if omitted)
  --limit <N>          Max rows for --type (1..500)
  --period <PERIOD>    Relative period (default: 7d)
  --start <VAL>        Explicit range start (must pair with --end)
  --end <VAL>          Explicit range end (must pair with --start)
  --timezone <TZ>      IANA timezone
  --param KEY=VALUE    Repeatable Umami filter
  --timeout <MS>       HTTP timeout in milliseconds (default: 30000)
  --pretty             Pretty-print JSON output

EXAMPLES
  umami performance --site example.com --period 7d
  umami performance --site example.com --chart --metric lcp --period 7d
  umami performance --site example.com --type path --metric inp --limit 20 --period 30d
`,errors:`USAGE
  umami errors --site <SITE> [--stats | --values <FIELD> | --issue <ISSUE_ID> [--events | --values <FIELD>]]
               [--status <${ce.join("|")}>] [--release <VER>] [--environment <ENV>]
               [--browser <NAME>] [--url-path <PATH>] [--search <TEXT>] [--limit <1..100>] [--page <N>]
               [--period <PERIOD> | --start <VAL> --end <VAL>] [--timezone <TZ>] [--timeout <MS>] [--pretty]

DESCRIPTION
  Inspect tracked client JavaScript errors in Umami v3:
    Default:                   Paginated error issues (GET /api/websites/:websiteId/errors)
    --stats:                   Error volume and issue counts (GET /api/websites/:websiteId/errors/stats)
    --values <FIELD>:          Distinct values for ${pe.join(", ")}
    --issue <ISSUE_ID>:        Single error issue detail + stats, occurrences (--events), or field values (--values)

OPTIONS
  --site <SITE>          REQUIRED. Website UUID, exact domain, or exact name
  --stats                Fetch aggregate error statistics
  --values <FIELD>       Return distinct values for: ${pe.join(", ")}
  --issue <ISSUE_ID>     Inspect a specific error issue ID
  --events               With --issue: list individual error occurrences
  --status <STATUS>      Filter issues by status: ${ce.join(", ")}
  --release <VER>        Filter by release tag
  --environment <ENV>    Filter by environment (e.g. production)
  --browser <NAME>       Filter by browser
  --url-path <PATH>      Filter by page URL path
  --search <TEXT>        Search error message/name (or filter --values results)
  --limit <N>            Page size (1..100, default: 25)
  --page <N>             Page number (default: 1)
  --period <PERIOD>      Relative period (default: 7d)
  --start <VAL>          Explicit range start (must pair with --end)
  --end <VAL>            Explicit range end (must pair with --start)
  --timezone <TZ>        IANA timezone (used for parsing dates)
  --timeout <MS>         HTTP timeout in milliseconds (default: 30000)
  --pretty               Pretty-print JSON output

EXAMPLES
  umami errors --site example.com --status unresolved --period 7d
  umami errors --site example.com --stats --period 30d
  umami errors --site example.com --issue <ISSUE_ID> --events --period 7d
  umami errors --site example.com --values release --period 30d
`,revenue:`USAGE
  umami revenue --site <SITE> --currency <CODE> [--chart | --type <${ie.join("|")}> | --sessions]
                [--unit <UNIT>] [--compare prev|yoy] [--limit <N>] [--page <N>] [--search <TEXT>]
                [--period <PERIOD> | --start <VAL> --end <VAL>] [--timezone <TZ>]
                [--param KEY=VALUE]... [--timeout <MS>] [--pretty]

DESCRIPTION
  Inspect e-commerce and conversion revenue tracked in Umami v3:
    Default:        Aggregate revenue totals + comparison (GET /api/websites/:websiteId/revenue/stats)
    --chart:        Revenue time series (GET /api/websites/:websiteId/revenue/chart)
    --type <TYPE>:  Revenue grouped by ${ie.join(", ")} (GET /api/websites/:websiteId/revenue/metrics)
    --sessions:     Paginated visitor sessions with revenue (GET /api/websites/:websiteId/revenue/sessions)

OPTIONS
  --site <SITE>        REQUIRED. Website UUID, exact domain, or exact name
  --currency <CODE>    REQUIRED. 3-letter ISO currency code (e.g. USD, EUR, GBP, TRY)
  --chart              Fetch revenue time series
  --type <TYPE>        Group revenue by: ${ie.join(", ")}
  --sessions           List sessions with recorded revenue
  --unit <UNIT>        Time bucket for --chart (auto-selected if omitted)
  --compare <MODE>     Comparison period for stats: prev (default) or yoy
  --limit <N>          Page size for --sessions (default: 20)
  --page <N>           Page number for --sessions (default: 1)
  --search <TEXT>      Search filter for --sessions
  --period <PERIOD>    Relative period (default: 7d)
  --start <VAL>        Explicit range start (must pair with --end)
  --end <VAL>          Explicit range end (must pair with --start)
  --timezone <TZ>      IANA timezone
  --param KEY=VALUE    Repeatable Umami filter
  --timeout <MS>       HTTP timeout in milliseconds (default: 30000)
  --pretty             Pretty-print JSON output

EXAMPLES
  umami revenue --site example.com --currency USD --period 30d --compare yoy
  umami revenue --site example.com --currency EUR --chart --period 30d
  umami revenue --site example.com --currency USD --type country --period 30d
`,"event-data":`USAGE
  umami event-data --site <SITE> [--id <EVENT_ID> | --stats | --properties | --fields | --events | --values --property <NAME>]
                   [--event <EVENT_NAME>] [--limit <N>] [--page <N>]
                   [--period <PERIOD> | --start <VAL> --end <VAL>] [--timezone <TZ>]
                   [--param KEY=VALUE]... [--timeout <MS>] [--pretty]

DESCRIPTION
  Inspect custom event properties recorded with tracked events:
    Default:                   Paginated events with attached properties (GET /api/websites/:websiteId/event-data)
    --id <EVENT_ID>:           Properties for a single event (GET /api/websites/:websiteId/event-data/:eventId)
    --stats:                   Aggregate custom property totals (GET /api/websites/:websiteId/event-data/stats)
    --properties:              Event property usage summary (GET /api/websites/:websiteId/event-data/properties)
    --fields:                  Property field names and types (GET /api/websites/:websiteId/event-data/fields)
    --events:                  Property counts per custom event (GET /api/websites/:websiteId/event-data/events)
    --values --property <KEY>: Value distribution for a property (GET /api/websites/:websiteId/event-data/values)

OPTIONS
  --site <SITE>        REQUIRED. Website/link/pixel UUID, domain, slug, or exact name
  --id <EVENT_ID>      Inspect properties of one event UUID
  --stats              Aggregate event property counts
  --properties         List event+property combinations with counts
  --fields             List custom property field names (filterable by --event)
  --events             List property counts grouped by event (filterable by --event)
  --values             List distinct values and counts (requires --property, optional --event)
  --property <NAME>    Property name for --values
  --event <NAME>       Optional custom event name filter for --fields, --events, or --values
  --limit <N>          Page size for default list mode (default: 20)
  --page <N>           Page number for default list mode (default: 1)
  --period <PERIOD>    Relative period (default: 7d)
  --start <VAL>        Explicit range start (must pair with --end)
  --end <VAL>          Explicit range end (must pair with --start)
  --timezone <TZ>      IANA timezone
  --param KEY=VALUE    Repeatable Umami filter
  --timeout <MS>       HTTP timeout in milliseconds (default: 30000)
  --pretty             Pretty-print JSON output

EXAMPLES
  umami event-data --site example.com --stats --period 30d
  umami event-data --site example.com --properties --period 30d
  umami event-data --site example.com --values --property plan --event signup --period 30d
`,"session-data":`USAGE
  umami session-data --site <SITE> [--properties | --values | --stats --property <NAME>]
                     [--property <NAME>] [--period <PERIOD> | --start <VAL> --end <VAL>]
                     [--timezone <TZ>] [--param KEY=VALUE]... [--timeout <MS>] [--pretty]

DESCRIPTION
  Inspect custom visitor/session properties recorded via umami.identify():
    Default / --properties:    Session property usage summary (GET /api/websites/:websiteId/session-data/properties)
    --values:                  Distinct values for session properties (GET /api/websites/:websiteId/session-data/values)
    --stats --property <KEY>:  Activity stats grouped by a session property (GET /api/websites/:websiteId/session-data/stats)

OPTIONS
  --site <SITE>        REQUIRED. Website/link/pixel UUID, domain, slug, or exact name
  --properties         List session properties with counts (default mode)
  --values             List values and counts (optional --property)
  --stats              Activity stats for a session property (requires --property)
  --property <NAME>    Session property key (required for --stats, optional for --properties/--values)
  --period <PERIOD>    Relative period (default: 7d)
  --start <VAL>        Explicit range start (must pair with --end)
  --end <VAL>          Explicit range end (must pair with --start)
  --timezone <TZ>      IANA timezone
  --param KEY=VALUE    Repeatable Umami filter
  --timeout <MS>       HTTP timeout in milliseconds (default: 30000)
  --pretty             Pretty-print JSON output

EXAMPLES
  umami session-data --site example.com --period 30d
  umami session-data --site example.com --values --property tier --period 30d
  umami session-data --site example.com --stats --property tier --period 30d
`,daterange:`USAGE
  umami daterange --site <SITE> [--timeout <MS>] [--pretty]

DESCRIPTION
  Return the earliest and latest recorded analytics timestamps for a website via
  GET /api/websites/:websiteId/daterange. Useful before running historical queries.

OPTIONS
  --site <SITE>     REQUIRED. Website UUID, exact domain, or exact name
  --timeout <MS>    HTTP timeout in milliseconds (default: 30000)
  --pretty          Pretty-print JSON output

EXAMPLES
  umami daterange --site example.com
`,raw:`USAGE
  umami raw <PATH> [--site <SITE>] [--period <PERIOD> | --start <VAL> --end <VAL>]
            [--timezone <TZ>] [--param KEY=VALUE]... [--timeout <MS>] [--pretty]

DESCRIPTION
  Strictly read-only GET escape hatch for any Umami /api/... endpoint not covered by a
  dedicated command (such as values, heatmaps, annotations, segments, replays, recorder,
  event-data-pivot, session-data-pivot, export, shares, websites/charts, links/charts,
  pixels/charts, or me).

  Convenience features:
    - If <PATH> contains "{websiteId}" and --site <SITE> is passed, the site is resolved
      and "{websiteId}" is automatically replaced with the website UUID.
    - If --period or --start/--end is passed, startAt, endAt, and timezone query parameters
      are automatically computed and added (explicit --param overrides them if needed).

  Security guardrails:
    - Only HTTP GET is ever issued.
    - <PATH> must start with "/api/", contain no query/fragment/traversal ("..").
    - Account/auth/admin routes (/api/auth, /api/me/password, /api/me/api-keys, /api/2fa,
      /api/users, /api/admin) are blocked, and any leaked secret token is redacted.

OPTIONS
  <PATH>               REQUIRED positional. API path starting with /api/
  --site <SITE>        Optional website to substitute into {websiteId} in <PATH>
  --period <PERIOD>    Optional relative period (computes startAt, endAt, timezone)
  --start <VAL>        Optional explicit range start (requires --end)
  --end <VAL>          Optional explicit range end (requires --start)
  --timezone <TZ>      Optional IANA timezone
  --param KEY=VALUE    Repeatable query parameter
  --timeout <MS>       HTTP timeout in milliseconds (default: 30000)
  --pretty             Pretty-print JSON output

EXAMPLES
  umami raw /api/websites/{websiteId}/retention --site example.com --period 30d
  umami raw /api/websites/{websiteId}/values --site example.com --period 30d --param type=country
  umami raw /api/websites/{websiteId}/utm/metrics --site example.com --period 30d --param type=utm_source
  umami raw /api/websites/{websiteId}/goals --site example.com
  umami raw /api/websites/{websiteId}/funnels --site example.com
  umami raw /api/websites/{websiteId}/annotations --site example.com
  umami raw /api/websites/{websiteId}/performance/stats --site example.com --period 7d
`,help:`USAGE
  umami help [command [subcommand]]

DESCRIPTION
  Print extensive usage documentation for the CLI or a specific command.

EXAMPLES
  umami help
  umami help metrics
  umami help config set
`};var Ct=new Set(Se),Vt=new Set($e),$t=new Set(le),rt=new Set(j),Gt=new Set(de),Kt=new Set(te),zt=new Set(ie),Yt=new Set(ce),Ft=new Set(pe),qt=5000,Wt={help:{type:"boolean",short:"h"},timeout:{type:"string"},pretty:{type:"boolean"}},_={period:{type:"string"},start:{type:"string"},end:{type:"string"},timezone:{type:"string"}},O={param:{type:"string",multiple:!0}},D={site:{type:"string"}};function ze(e,t){return`${t?JSON.stringify(e,null,2):JSON.stringify(e)}
`}function ne(e,t){process.stdout.write(ze(e,t))}function jt(e,t,i){if(e instanceof c){let s={code:e.code,message:K(e.message,t)};if(e.details)s.details=e.details;return process.stderr.write(ze({error:s},i)),e.exitCode}let n=e instanceof Error?e.message:String(e);return process.stderr.write(ze({error:{code:"UNEXPECTED_ERROR",message:K(n,t)}},i)),Re}function se(e,t,i=!1){try{let n=_t({args:e,options:{...Wt,...t},allowPositionals:i,strict:!0});return{values:n.values,positionals:n.positionals}}catch(n){let s=n instanceof Error?n.message:"Invalid CLI arguments.";throw new c(`${s} Run with --help for usage details.`,{code:"INVALID_ARGS"})}}function g(e,t){let i=e[t];return typeof i==="string"?i:void 0}function E(e,t){return e[t]===!0}function P(e,t){let i=e[t];if(Array.isArray(i))return i.filter((n)=>typeof n==="string");return typeof i==="string"?[i]:[]}function M(e,t,i={}){let n=g(e,t);if(n===void 0)return;let s=n.trim();if(!/^-?\d+$/.test(s))throw new c(`--${t} must be an integer, got '${n}'.`,{code:"INVALID_ARGS"});let r=Number.parseInt(s,10);if(!Number.isSafeInteger(r))throw new c(`--${t} is out of range.`,{code:"INVALID_ARGS"});if(i.min!==void 0&&r<i.min)throw new c(`--${t} must be at least ${i.min}.`,{code:"INVALID_ARGS"});if(i.max!==void 0&&r>i.max)throw new c(`--${t} must be at most ${i.max}.`,{code:"INVALID_ARGS"});return r}function Te(e){return M(e,"timeout",{min:100,max:300000})??De}function x(e){let t={},i={};for(let n of e){let s=n.indexOf("=");if(s<=0)throw new c(`Invalid --param '${n}'. Expected KEY=VALUE with a non-empty key.`,{code:"INVALID_ARGS"});let r=n.slice(0,s).trim();if(!r)throw new c(`Invalid --param '${n}': key must not be empty.`,{code:"INVALID_ARGS"});let a=n.slice(s+1);if(Vt.has(r)){let o=i[r]??0;i[r]=o+1;let p=o===0?r:`${r}${o}`,u=o===0?1:o;while(p in t)p=`${r}${u}`,u+=1;t[p]=a}else t[r]=a}return t}function F(e,t){let i=e.trim();if(!i||/[/?#\\\s]/.test(i)||i==="."||i==="..")throw new c(`Invalid ${t} '${e}'.`,{code:"INVALID_ARGS"});return encodeURIComponent(i)}function ee(e,t,i,n){let s=g(e,t);if(s===void 0)return;let r=s.trim();if(!i.has(r))throw new c(`Invalid --${t} '${s}'. Valid values: ${n.join(", ")}.`,{code:"INVALID_ARGS"});return r}function Ht(e,t){if(e.length>0&&t!==void 0)throw new c("Use either repeatable --step or --steps <JSON>, not both.",{code:"INVALID_ARGS"});let i=[];if(t!==void 0){let n;try{n=JSON.parse(t)}catch{throw new c("--steps must be valid JSON (array of {type, value} step objects).",{code:"INVALID_ARGS"})}if(!Array.isArray(n))throw new c("--steps must be a JSON array of 2 to 8 step objects.",{code:"INVALID_ARGS"});i=n.map((s,r)=>{if(!k(s)||s.type!=="path"&&s.type!=="event"||typeof s.value!=="string"||!s.value.trim())throw new c(`Invalid step at index ${r} in --steps: expected {"type":"path"|"event","value":"..."}.`,{code:"INVALID_ARGS"});return{type:s.type,value:s.value.trim(),...s.filters!==void 0?{filters:s.filters}:{}}})}else i=e.map((n)=>{let s=n.indexOf(":"),r=s>0?n.slice(0,s).trim():"",a=s>0?n.slice(s+1).trim():"";if(r!=="path"&&r!=="event"||!a)throw new c(`Invalid --step '${n}'. Expected 'path:<URL_PATH>' or 'event:<EVENT_NAME>' (for example --step path:/pricing or --step event:signup).`,{code:"INVALID_ARGS"});return{type:r,value:a}});if(i.length<2||i.length>8)throw new c(`Ad-hoc funnels require between 2 and 8 steps (got ${i.length}).`,{code:"INVALID_ARGS"});return i}function Ae(e){let t=g(e,"compare");if(t===void 0)return;if(t!=="prev"&&t!=="yoy")throw new c(`Invalid --compare '${t}'. Expected 'prev' or 'yoy'.`,{code:"INVALID_ARGS"});return t}function Xt(e,t){return Ce({period:g(e,"period"),start:g(e,"start"),end:g(e,"end"),timezone:g(e,"timezone")??t})}async function L(e){let t=Xt(e.values,e.creds.timezone);if(t.period!=="all"||!e.site)return t;let i=await y({baseUrl:e.creds.url,apiKey:e.creds.key,path:`/api/websites/${e.site.id}/daterange`,timeoutMs:e.timeoutMs});if(k(i)){let s=typeof i.startDate==="string"?i.startDate:typeof i.mindate==="string"?i.mindate:void 0,r=typeof i.endDate==="string"?i.endDate:typeof i.maxdate==="string"?i.maxdate:void 0;if(s){let a=Date.parse(s);if(Number.isFinite(a)&&a>=0){let o=Date.now(),p=r?Date.parse(r):Number.NaN,u=Math.min(a,o),m=Number.isFinite(p)?Math.max(o,p):o;return{startAt:u,endAt:m,startIso:new Date(u).toISOString(),endIso:new Date(m).toISOString(),timezone:t.timezone,period:"all"}}}}return{...Ce({period:"today",timezone:t.timezone}),period:"all"}}function R(e){return{startAt:e.startAt,endAt:e.endAt,timezone:e.timezone}}async function Bt(e){if(process.stdin.isTTY)throw new c("--key-stdin requires piping the API key via stdin (for example: printf '%s' '<KEY>' | umami config set --url '<URL>' --key-stdin), or run 'umami config init' interactively.",{code:"INVALID_ARGS"});let t=Math.min(e,qt),i=await new Promise((n,s)=>{let r=[],a=process.stdin,o=()=>{clearTimeout(p),a.removeListener("data",u),a.removeListener("end",m),a.removeListener("error",l),a.pause()},p=setTimeout(()=>{o(),s(new c(`Timed out waiting for API key on stdin after ${t}ms. Pipe the key and close stdin (for example: printf '%s' '<KEY>' | umami config set --url '<URL>' --key-stdin).`,{code:"STDIN_TIMEOUT"}))},t),u=(d)=>{r.push(typeof d==="string"?Buffer.from(d):d)},m=()=>{o(),n(Buffer.concat(r).toString("utf8").trim())},l=(d)=>{o(),s(new c(`Failed to read API key from stdin: ${d.message}`,{code:"STDIN_ERROR"}))};a.on("data",u),a.once("end",m),a.once("error",l),a.resume()});return J(i)}async function at(e){let t=Mt({input:process.stdin,output:process.stderr});return new Promise((i)=>{t.question(e,(n)=>{t.close(),i(n.trim())})})}async function Jt(e){return process.stderr.write(e),new Promise((t,i)=>{let n=process.stdin,s=n.isRaw;if(n.isTTY&&typeof n.setRawMode==="function")n.setRawMode(!0);n.resume();let r="",a=()=>{if(n.removeListener("data",o),n.isTTY&&typeof n.setRawMode==="function")n.setRawMode(Boolean(s));n.pause()},o=(p)=>{let u=p.toString("utf8");for(let m of u){if(m==="\x03"){a(),process.stderr.write(`
`),i(new c("Interactive setup cancelled by user.",{code:"CANCELLED"}));return}if(m==="\r"||m===`
`){a(),process.stderr.write(`
`),t(r.trim());return}if(m===""||m==="\b"){if(r.length>0)r=r.slice(0,-1),process.stderr.write("\b \b");continue}if(m>=" ")r+=m,process.stderr.write("*")}};n.on("data",o)})}async function Ke(e,t,i){let n=Date.now(),s=!1;try{let m=await y({baseUrl:e,path:"/api/heartbeat",timeoutMs:i});s=k(m)?m.ok!==!1:!0}catch{s=!1}let r=Date.now()-n,a=Date.now(),o=await y({baseUrl:e,apiKey:t,path:"/api/websites",params:{page:1,pageSize:1,includeTeams:!0},timeoutMs:i}),p=Date.now()-a;if(!k(o)||!Array.isArray(o.data))throw new N(null,"Unexpected response shape from /api/websites during verification.","UNEXPECTED_RESPONSE");let u=ae(o.count)??o.data.length;return{heartbeat:{ok:s,latencyMs:r},auth:{ok:!0,accessibleWebsites:u,latencyMs:p}}}function Zt(e,t){if(!k(e))throw new N(null,`Unexpected response shape from /metrics/expanded: row ${t} is not an object.`,"UNEXPECTED_RESPONSE");let i={};for(let n of he){let s=ae(e[n]);if(s===null)throw new N(null,`Unexpected response shape from /metrics/expanded: row ${t} has missing or non-numeric '${n}'.`,"UNEXPECTED_RESPONSE");i[n]=s}return{name:typeof e.name==="string"?e.name:String(e.name??e.x??""),...i,...oe(i)}}async function Qt(e,t){let i=e[0];if(!i||i==="--help"||i==="-h"){process.stdout.write(T.config);return}let n=e.slice(1);if(i==="status"){let{values:s}=se(n,{});if(E(s,"help")){process.stdout.write(T["config status"]);return}let r=Z();t.value=r.key,ne({configured:Boolean(r.url&&r.key),url:r.url??null,urlSource:r.urlSource,keyConfigured:Boolean(r.key),keySource:r.keySource,timezone:r.timezone,timezoneSource:r.timezoneSource,configRoot:r.configRoot,configFile:r.configFile,fileExists:r.fileExists,fileError:r.fileError??null},E(s,"pretty"));return}if(i==="clear"){let{values:s}=se(n,{});if(E(s,"help")){process.stdout.write(T["config clear"]);return}let r=We();ne({cleared:r.removed,filePath:r.filePath},E(s,"pretty"));return}if(i==="test"){let{values:s}=se(n,{});if(E(s,"help")){process.stdout.write(T["config test"]);return}let r=Te(s),a=Z();t.value=a.key;let o=ke(a),p=await Ke(o.url,o.key,r);ne({ok:!0,url:o.url,...p},E(s,"pretty"));return}if(i==="set"){let{values:s}=se(n,{url:{type:"string"},key:{type:"string"},"key-stdin":{type:"boolean"},timezone:{type:"string"},"skip-verify":{type:"boolean"}});if(E(s,"help")){process.stdout.write(T["config set"]);return}let r=g(s,"url"),a=g(s,"key"),o=E(s,"key-stdin"),p=g(s,"timezone"),u=E(s,"skip-verify"),m=Te(s);if(a!==void 0&&o)throw new c("Use either --key-stdin or --key, not both.",{code:"INVALID_ARGS"});let l;if(o)l=await Bt(m);else if(a!==void 0)l=J(a);let d=r!==void 0?B(r):void 0,f=p!==void 0?G(p):void 0;if(d===void 0&&l===void 0&&f===void 0)throw new c("Provide at least one of --url, --key-stdin, --key, or --timezone. Run 'umami config set --help' for examples.",{code:"MISSING_ARG"});let h=Z(),I=d??h.url,w=l??h.key;t.value=w;let v;if(!u&&I&&w)v=await Ke(I,w,m);let S=Pe({url:d,key:l,timezone:f});ne({saved:!0,filePath:S.filePath,url:S.saved.url??null,keyConfigured:S.saved.keyConfigured,timezone:S.saved.timezone??null,verified:Boolean(v),...v?{verification:v}:{}},E(s,"pretty"));return}if(i==="init"){let{values:s}=se(n,{"skip-verify":{type:"boolean"}});if(E(s,"help")){process.stdout.write(T["config init"]);return}if(!process.stdin.isTTY)throw new c("'umami config init' requires an interactive terminal. In non-interactive environments, run: printf '%s' '<API_KEY>' | umami config set --url '<URL>' --key-stdin",{code:"NON_INTERACTIVE"});let r=Te(s),a=E(s,"skip-verify"),o=Z(),p=o.url?`Umami instance URL [${o.url}]: `:"Umami instance URL (e.g. https://analytics.example.com): ",u=await at(p)||o.url||"",m=B(u),l=o.key?"Umami API key [leave blank to keep existing]: ":"Umami API key: ",d=await Jt(l),f=d?J(d):o.key;if(!f)throw new c("Umami API key is required.",{code:"INVALID_KEY"});t.value=f;let h=`Default IANA timezone [${o.timezone}]: `,I=await at(h),w=I?G(I):o.timezone,v;if(!a)v=await Ke(m,f,r);let S=Pe({url:m,key:f,timezone:w});ne({saved:!0,filePath:S.filePath,url:S.saved.url??null,keyConfigured:S.saved.keyConfigured,timezone:S.saved.timezone??null,verified:Boolean(v),...v?{verification:v}:{}},E(s,"pretty"));return}throw new c(`Unknown config subcommand '${i}'. Valid subcommands: status, init, set, test, clear.`,{code:"UNKNOWN_COMMAND"})}var ei={heartbeat:{help:T.heartbeat,options:{url:{type:"string"}},async run({values:e,timeoutMs:t}){let i=g(e,"url"),n;if(i)n=B(i);else{let p=Z();if(!p.url)throw new c("No Umami URL configured. Pass --url <URL>, set UMAMI_URL, or configure with 'umami config set'.",{code:"CONFIG_MISSING",exitCode:2});n=p.url}let s=Date.now(),r=await y({baseUrl:n,path:"/api/heartbeat",timeoutMs:t}),a=Date.now()-s;return{ok:k(r)?r.ok!==!1:!0,url:n,latencyMs:a,response:r}}},websites:{help:T.websites,options:{...D,search:{type:"string"},"no-teams":{type:"boolean"}},requiresAuth:!0,async run({values:e,creds:t,timeoutMs:i}){let n=g(e,"site");if(n!==void 0)return{website:await re({baseUrl:t.url,apiKey:t.key,identifier:n,websitesOnly:!0,timeoutMs:i})};let s=await we({baseUrl:t.url,apiKey:t.key,search:g(e,"search"),includeTeams:!E(e,"no-teams"),timeoutMs:i});return{count:s.length,websites:s}}},summary:{help:T.summary,options:{...D,..._,...O,"active-only":{type:"boolean"},compare:{type:"string"}},requiresAuth:!0,async run({values:e,creds:t,timeoutMs:i}){let n=g(e,"site"),s=E(e,"active-only"),r=n!==void 0,a=r?[b(await re({baseUrl:t.url,apiKey:t.key,identifier:n,timeoutMs:i}))]:(await we({baseUrl:t.url,apiKey:t.key,includeTeams:!0,timeoutMs:i})).map(b);if(s){let S=await be(a,5,async(C)=>{try{let z=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${C.id}/active`,timeoutMs:i});return{ok:!0,site:C,active:Ie(z)}}catch(z){if(r||!(z instanceof N))throw z;return{ok:!1,site:C,error:{code:z.code,message:z.message,status:z.status}}}}),A=S.filter((C)=>C.ok).map((C)=>({site:C.site,active:C.active})),U=S.filter((C)=>!C.ok).map((C)=>({site:C.site,error:C.error}));if(a.length>0&&A.length===0&&U.length>0)throw new N(U[0].error.status,`All ${U.length} websites failed: ${U[0].error.message}`,U[0].error.code);let H=A.reduce((C,z)=>C+z.active,0);return{siteCount:A.length,...U.length>0?{failedCount:U.length}:{},totalActive:H,sites:A,...U.length>0?{errors:U}:{}}}let o=await L({values:e,creds:t,site:r?a[0]:void 0,timeoutMs:i}),p=Ae(e)??"prev",u=x(P(e,"param")),m=await be(a,5,async(S)=>{try{let[A,U]=await Promise.all([y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${S.id}/stats`,params:{...R(o),compare:p,...u},timeoutMs:i}),y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${S.id}/active`,timeoutMs:i})]);return{ok:!0,site:S,active:Ie(U),stats:_e(A)}}catch(A){if(r||!(A instanceof N))throw A;return{ok:!1,site:S,error:{code:A.code,message:A.message,status:A.status}}}}),l=m.filter((S)=>S.ok).map(({site:S,active:A,stats:U})=>({site:S,active:A,stats:U})),d=m.filter((S)=>!S.ok).map(({site:S,error:A})=>({site:S,error:A}));if(a.length>0&&l.length===0&&d.length>0)throw new N(d[0].error.status,`All ${d.length} websites failed: ${d[0].error.message}`,d[0].error.code);let f={pageviews:0,visitors:0,visits:0,bounces:0,totaltime:0},h={pageviews:0,visitors:0,visits:0,bounces:0,totaltime:0},I=0,w=!1;for(let S of l){I+=S.active;for(let A of he)if(f[A]+=S.stats[A],S.stats.comparison)w=!0,h[A]+=S.stats.comparison[A]}let v={...f,...oe(f),active:I,...w?{comparison:{...h,...oe(h)}}:{}};return{range:o,compare:p,siteCount:l.length,...d.length>0?{failedCount:d.length}:{},totals:v,sites:l,...d.length>0?{errors:d}:{}}}},stats:{help:T.stats,options:{...D,..._,...O,compare:{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:n}){let s=await L({values:e,creds:t,site:i,timeoutMs:n}),r=Ae(e)??"prev",a=x(P(e,"param")),o=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/stats`,params:{...R(s),compare:r,...a},timeoutMs:n});return{site:b(i),range:s,compare:r,stats:_e(o)}}},active:{help:T.active,options:{...D},requiresAuth:!0,requiresSite:!0,async run({creds:e,site:t,timeoutMs:i}){let n=await y({baseUrl:e.url,apiKey:e.key,path:`/api/websites/${t.id}/active`,timeoutMs:i});return{site:b(t),visitors:Ie(n)}}},realtime:{help:T.realtime,options:{...D,...O,timezone:{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:n}){let s=G(g(e,"timezone")??t.timezone),r=x(P(e,"param")),a=await y({baseUrl:t.url,apiKey:t.key,path:`/api/realtime/${i.id}`,params:{timezone:s,...r},timeoutMs:n});return{site:b(i),timezone:s,data:a}}},pageviews:{help:T.pageviews,options:{...D,..._,...O,unit:{type:"string"},compare:{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:n}){let s=await L({values:e,creds:t,site:i,timeoutMs:n}),r=Q(s.startAt,s.endAt,g(e,"unit")),a=Ae(e),o=x(P(e,"param")),p=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/pageviews`,params:{...R(s),unit:r,compare:a,...o},timeoutMs:n});return{site:b(i),range:s,unit:r,...a?{compare:a}:{},data:p}}},metrics:{help:T.metrics,options:{...D,..._,...O,type:{type:"string"},expanded:{type:"boolean"},limit:{type:"string"},offset:{type:"string"},search:{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:n}){let s=g(e,"type")?.trim();if(!s)throw new c(`--type <TYPE> is required for 'metrics'. Valid types: ${Se.join(", ")}.`,{code:"MISSING_ARG"});if(!Ct.has(s))throw new c(`Unsupported metric --type '${s}'. Valid types: ${Se.join(", ")}.`,{code:"INVALID_ARGS"});let r=E(e,"expanded"),a=M(e,"limit",{min:1}),o=M(e,"offset",{min:0}),p=g(e,"search"),u=await L({values:e,creds:t,site:i,timeoutMs:n}),m=x(P(e,"param")),l=r?`/api/websites/${i.id}/metrics/expanded`:`/api/websites/${i.id}/metrics`,d=await y({baseUrl:t.url,apiKey:t.key,path:l,params:{...R(u),type:s,limit:a,offset:o,search:p,...m},timeoutMs:n});if(!Array.isArray(d))throw new N(null,`Unexpected response shape from ${l}: expected a JSON array.`,"UNEXPECTED_RESPONSE");let f=r?d.map((h,I)=>Zt(h,I)):d;return{site:b(i),range:u,type:s,expanded:r,count:f.length,rows:f}}},events:{help:T.events,options:{...D,..._,...O,series:{type:"boolean"},stats:{type:"boolean"},unit:{type:"string"},limit:{type:"string"},page:{type:"string"},search:{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:n}){let s=E(e,"series"),r=E(e,"stats");if(s&&r)throw new c("Use either --series or --stats, not both.",{code:"INVALID_ARGS"});let a=await L({values:e,creds:t,site:i,timeoutMs:n}),o=x(P(e,"param"));if(s){let d=Q(a.startAt,a.endAt,g(e,"unit")),f=M(e,"limit",{min:1}),h=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/events/series`,params:{...R(a),unit:d,limit:f,...o},timeoutMs:n});return{site:b(i),range:a,mode:"series",unit:d,data:h}}if(r){let d=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/events/stats`,params:{...R(a),...o},timeoutMs:n});return{site:b(i),range:a,mode:"stats",data:d}}let p=M(e,"limit",{min:1})??20,u=M(e,"page",{min:1})??1,m=g(e,"search"),l=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/events`,params:{...R(a),page:u,pageSize:p,search:m,...o},timeoutMs:n});return{site:b(i),range:a,mode:"list",data:l}}},sessions:{help:T.sessions,options:{...D,..._,...O,id:{type:"string"},activity:{type:"boolean"},properties:{type:"boolean"},stats:{type:"boolean"},weekly:{type:"boolean"},limit:{type:"string"},page:{type:"string"},search:{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:n}){let s=g(e,"id"),r=E(e,"activity"),a=E(e,"properties"),o=E(e,"stats"),p=E(e,"weekly");if([s!==void 0,o,p].filter(Boolean).length>1)throw new c("Combine at most one of --id, --stats, or --weekly.",{code:"INVALID_ARGS"});if((r||a)&&s===void 0)throw new c("--activity and --properties require --id <SESSION_ID>.",{code:"INVALID_ARGS"});if(r&&a)throw new c("Use either --activity or --properties with --id, not both.",{code:"INVALID_ARGS"});if(s!==void 0){let w=F(s,"--id");if(a){let S=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/sessions/${w}/properties`,timeoutMs:n});return{site:b(i),sessionId:s.trim(),mode:"properties",data:S}}if(r){let S=await L({values:e,creds:t,site:i,timeoutMs:n}),A=x(P(e,"param")),U=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/sessions/${w}/activity`,params:{startAt:S.startAt,endAt:S.endAt,...A},timeoutMs:n});return{site:b(i),sessionId:s.trim(),range:S,mode:"activity",data:U}}let v=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/sessions/${w}`,timeoutMs:n});return{site:b(i),sessionId:s.trim(),mode:"detail",session:v}}let m=await L({values:e,creds:t,site:i,timeoutMs:n}),l=x(P(e,"param"));if(o){let w=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/sessions/stats`,params:{startAt:m.startAt,endAt:m.endAt,...l},timeoutMs:n});return{site:b(i),range:m,mode:"stats",data:w}}if(p){let w=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/sessions/weekly`,params:{...R(m),...l},timeoutMs:n});return{site:b(i),range:m,mode:"weekly",data:w}}let d=M(e,"limit",{min:1})??20,f=M(e,"page",{min:1})??1,h=g(e,"search"),I=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/sessions`,params:{...R(m),page:f,pageSize:d,search:h,...l},timeoutMs:n});return{site:b(i),range:m,mode:"list",data:I}}},links:{help:T.links,options:{search:{type:"string"},id:{type:"string"},"no-teams":{type:"boolean"}},requiresAuth:!0,async run({values:e,creds:t,timeoutMs:i}){let n=g(e,"id");if(n!==void 0){let r=F(n,"--id"),a=await y({baseUrl:t.url,apiKey:t.key,path:`/api/links/${r}`,timeoutMs:i});if(!k(a)||typeof a.id!=="string")throw new c(`Link '${n.trim()}' not found.`,{code:"NOT_FOUND"});return{link:a}}let s=await Oe({baseUrl:t.url,apiKey:t.key,search:g(e,"search"),includeTeams:!E(e,"no-teams"),timeoutMs:i});return{count:s.length,links:s}}},pixels:{help:T.pixels,options:{search:{type:"string"},id:{type:"string"},"no-teams":{type:"boolean"}},requiresAuth:!0,async run({values:e,creds:t,timeoutMs:i}){let n=g(e,"id");if(n!==void 0){let r=F(n,"--id"),a=await y({baseUrl:t.url,apiKey:t.key,path:`/api/pixels/${r}`,timeoutMs:i});if(!k(a)||typeof a.id!=="string")throw new c(`Pixel '${n.trim()}' not found.`,{code:"NOT_FOUND"});return{pixel:a}}let s=await Me({baseUrl:t.url,apiKey:t.key,search:g(e,"search"),includeTeams:!E(e,"no-teams"),timeoutMs:i});return{count:s.length,pixels:s}}},teams:{help:T.teams,options:{id:{type:"string"},members:{type:"boolean"}},requiresAuth:!0,async run({values:e,creds:t,timeoutMs:i}){let n=g(e,"id"),s=E(e,"members");if(s&&n===void 0)throw new c("--members requires --id <TEAM_ID>.",{code:"INVALID_ARGS"});if(n!==void 0){let a=F(n,"--id"),o=await y({baseUrl:t.url,apiKey:t.key,path:`/api/teams/${a}`,timeoutMs:i});if(!k(o)||typeof o.id!=="string")throw new c(`Team '${n.trim()}' not found.`,{code:"NOT_FOUND"});if(!s)return{team:o};let p=await W({baseUrl:t.url,apiKey:t.key,path:`/api/teams/${a}/users`,parseItem:(u)=>{if(!k(u))return null;let m=typeof u.id==="string"?u.id:typeof u.userId==="string"?u.userId:null;return m?{...u,id:m}:null},timeoutMs:i});return{team:o,memberCount:p.length,members:p}}let r=await xe({baseUrl:t.url,apiKey:t.key,timeoutMs:i});return{count:r.length,teams:r}}},boards:{help:T.boards,options:{search:{type:"string"},id:{type:"string"},dashboard:{type:"boolean"},"no-teams":{type:"boolean"}},requiresAuth:!0,async run({values:e,creds:t,timeoutMs:i}){let n=g(e,"id"),s=E(e,"dashboard");if(n!==void 0&&s)throw new c("Use either --id or --dashboard, not both.",{code:"INVALID_ARGS"});if(s)return{board:await y({baseUrl:t.url,apiKey:t.key,path:"/api/dashboard",timeoutMs:i})};if(n!==void 0){let a=F(n,"--id"),o=await y({baseUrl:t.url,apiKey:t.key,path:`/api/boards/${a}`,timeoutMs:i});if(!k(o)||typeof o.id!=="string")throw new c(`Board '${n.trim()}' not found.`,{code:"NOT_FOUND"});return{board:o}}let r=await tt({baseUrl:t.url,apiKey:t.key,search:g(e,"search"),includeTeams:!E(e,"no-teams"),timeoutMs:i});return{count:r.length,boards:r}}},retention:{help:T.retention,options:{...D,..._,...O},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:n}){let s=await L({values:e,creds:t,site:i,timeoutMs:n}),r=x(P(e,"param")),a=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/retention`,params:{...R(s),...r},timeoutMs:n});return{site:b(i),range:s,data:a}}},breakdown:{help:T.breakdown,options:{...D,..._,...O,fields:{type:"string",multiple:!0}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:n}){let s=P(e,"fields").flatMap((u)=>u.split(",")).map((u)=>u.trim()).filter(Boolean),r=Array.from(new Set(s));if(r.length===0)throw new c(`--fields <DIM1,DIM2,...> is required for 'breakdown'. Valid dimensions: ${le.join(", ")}.`,{code:"MISSING_ARG"});for(let u of r)if(!$t.has(u))throw new c(`Unsupported breakdown field '${u}'. Valid dimensions: ${le.join(", ")}.`,{code:"INVALID_ARGS"});let a=await L({values:e,creds:t,site:i,timeoutMs:n}),o=x(P(e,"param")),p=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/breakdown`,params:{...R(a),fields:JSON.stringify(r),...o},timeoutMs:n});return{site:b(i),range:a,fields:r,data:p}}},journeys:{help:T.journeys,options:{...D,..._,...O,steps:{type:"string"},"start-step":{type:"string"},"end-step":{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:n}){let s=M(e,"steps",{min:2,max:7})??3,r=g(e,"start-step")?.trim()||void 0,a=g(e,"end-step")?.trim()||void 0,o=await L({values:e,creds:t,site:i,timeoutMs:n}),p=x(P(e,"param")),u=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/journeys`,params:{...R(o),steps:s,startStep:r,endStep:a,...p},timeoutMs:n});return{site:b(i),range:o,steps:s,...r?{startStep:r}:{},...a?{endStep:a}:{},data:u}}},attribution:{help:T.attribution,options:{...D,..._,...O,type:{type:"string"},step:{type:"string"},model:{type:"string"},currency:{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:n}){let s=g(e,"type")?.trim();if(s!=="path"&&s!=="event")throw new c("--type <path|event> is required for 'attribution'.",{code:s?"INVALID_ARGS":"MISSING_ARG"});let r=g(e,"step")?.trim();if(!r)throw new c("--step <TARGET> is required for 'attribution'.",{code:"MISSING_ARG"});let a=g(e,"model")?.trim()??"first-click";if(a!=="first-click"&&a!=="last-click")throw new c("Invalid --model. Expected 'first-click' or 'last-click'.",{code:"INVALID_ARGS"});let o=g(e,"currency")?.trim().toUpperCase()||void 0,p=await L({values:e,creds:t,site:i,timeoutMs:n}),u=x(P(e,"param")),m=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/attribution`,params:{...R(p),model:a,type:s,step:r,currency:o,...u},timeoutMs:n});return{site:b(i),range:p,model:a,type:s,step:r,...o?{currency:o}:{},data:m}}},goals:{help:T.goals,options:{...D,..._,...O,id:{type:"string"},stats:{type:"boolean"},summary:{type:"boolean"},chart:{type:"boolean"},breakdown:{type:"string"},definition:{type:"boolean"},type:{type:"string"},value:{type:"string"},search:{type:"string"},unit:{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:n}){let s=g(e,"id"),r=g(e,"type")?.trim(),a=g(e,"value")?.trim(),o=E(e,"stats"),p=E(e,"summary"),u=E(e,"chart"),m=ee(e,"breakdown",rt,j),l=E(e,"definition");if(s!==void 0){if(r!==void 0||a!==void 0)throw new c("Do not combine --id with ad-hoc --type/--value.",{code:"INVALID_ARGS"});if([o,p,u,m!==void 0,l].filter(Boolean).length>1)throw new c("Combine at most one of --stats, --summary, --chart, --breakdown, or --definition with --id.",{code:"INVALID_ARGS"});let h=F(s,"--id"),I=s.trim();if(l){let U=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/goals/${h}`,timeoutMs:n});return{site:b(i),goalId:I,mode:"definition",goal:U}}let w=await L({values:e,creds:t,site:i,timeoutMs:n}),v=x(P(e,"param"));if(m!==void 0){let U=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/goals/${h}/breakdown`,params:{...R(w),field:m,...v},timeoutMs:n});return{site:b(i),goalId:I,range:w,mode:"breakdown",field:m,data:U}}if(u){let U=Q(w.startAt,w.endAt,g(e,"unit")),H=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/goals/${h}/chart`,params:{...R(w),unit:U,...v},timeoutMs:n});return{site:b(i),goalId:I,range:w,mode:"chart",unit:U,data:H}}let S=p?"summary":"stats",A=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/goals/${h}/${S}`,params:{...R(w),...v},timeoutMs:n});return{site:b(i),goalId:I,range:w,mode:S,data:A}}if(o||p||u||m!==void 0||l)throw new c("--stats, --summary, --chart, --breakdown, and --definition require --id <GOAL_ID>.",{code:"INVALID_ARGS"});if(r!==void 0||a!==void 0){if(r!=="path"&&r!=="event"||!a)throw new c("Ad-hoc goal queries require both --type <path|event> and --value <TARGET>.",{code:"INVALID_ARGS"});let f=await L({values:e,creds:t,site:i,timeoutMs:n}),h=x(P(e,"param")),I=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/goals/stats`,params:{...R(f),type:r,value:a,...h},timeoutMs:n});return{site:b(i),range:f,mode:"adhoc-stats",type:r,value:a,data:I}}let d=await W({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/goals`,params:{search:g(e,"search")},parseItem:(f)=>k(f)&&typeof f.id==="string"?f:null,timeoutMs:n});return{site:b(i),count:d.length,goals:d}}},funnels:{help:T.funnels,options:{...D,..._,...O,id:{type:"string"},stats:{type:"boolean"},chart:{type:"boolean"},times:{type:"boolean"},breakdown:{type:"string"},definition:{type:"boolean"},step:{type:"string",multiple:!0},steps:{type:"string"},window:{type:"string"},strict:{type:"boolean"},search:{type:"string"},unit:{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:n}){let s=g(e,"id"),r=P(e,"step"),a=g(e,"steps"),o=E(e,"stats"),p=E(e,"chart"),u=E(e,"times"),m=ee(e,"breakdown",rt,j),l=E(e,"definition");if(s!==void 0){if(r.length>0||a!==void 0)throw new c("Do not combine --id with ad-hoc --step/--steps.",{code:"INVALID_ARGS"});if([o,p,u,m!==void 0,l].filter(Boolean).length>1)throw new c("Combine at most one of --stats, --chart, --times, --breakdown, or --definition with --id.",{code:"INVALID_ARGS"});let h=F(s,"--id"),I=s.trim();if(l){let U=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/funnels/${h}`,timeoutMs:n});return{site:b(i),funnelId:I,mode:"definition",funnel:U}}let w=await L({values:e,creds:t,site:i,timeoutMs:n}),v=x(P(e,"param"));if(m!==void 0){let U=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/funnels/${h}/breakdown`,params:{...R(w),field:m,...v},timeoutMs:n});return{site:b(i),funnelId:I,range:w,mode:"breakdown",field:m,data:U}}if(p){let U=Q(w.startAt,w.endAt,g(e,"unit")),H=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/funnels/${h}/chart`,params:{...R(w),unit:U,...v},timeoutMs:n});return{site:b(i),funnelId:I,range:w,mode:"chart",unit:U,data:H}}let S=u?"times":"stats",A=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/funnels/${h}/${S}`,params:{...R(w),...v},timeoutMs:n});return{site:b(i),funnelId:I,range:w,mode:S,data:A}}if(o||p||u||m!==void 0||l)throw new c("--stats, --chart, --times, --breakdown, and --definition require --id <FUNNEL_ID>.",{code:"INVALID_ARGS"});if(r.length>0||a!==void 0){let f=Ht(r,a),h=M(e,"window",{min:1})??60,I=E(e,"strict"),w=await L({values:e,creds:t,site:i,timeoutMs:n}),v=x(P(e,"param")),S=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/funnels/stats`,params:{...R(w),window:h,...I?{strict:"true"}:{},steps:JSON.stringify(f),...v},timeoutMs:n});return{site:b(i),range:w,mode:"adhoc-stats",window:h,...I?{strict:!0}:{},steps:f,data:S}}let d=await W({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/funnels`,params:{search:g(e,"search")},parseItem:(f)=>k(f)&&typeof f.id==="string"?f:null,timeoutMs:n});return{site:b(i),count:d.length,funnels:d}}},performance:{help:T.performance,options:{...D,..._,...O,chart:{type:"boolean"},type:{type:"string"},metric:{type:"string"},unit:{type:"string"},limit:{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:n}){let s=E(e,"chart"),r=ee(e,"type",Kt,te),a=ee(e,"metric",Gt,de);if(s&&r!==void 0)throw new c("Use either --chart or --type, not both.",{code:"INVALID_ARGS"});let o=await L({values:e,creds:t,site:i,timeoutMs:n}),p=x(P(e,"param"));if(s){let m=Q(o.startAt,o.endAt,g(e,"unit")),l=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/performance/chart`,params:{...R(o),unit:m,metric:a,...p},timeoutMs:n});return{site:b(i),range:o,mode:"chart",unit:m,...a?{metric:a}:{},data:l}}if(r!==void 0){let m=M(e,"limit",{min:1,max:500}),l=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/performance/metrics`,params:{...R(o),type:r,metric:a,limit:m,...p},timeoutMs:n});return{site:b(i),range:o,mode:"metrics",type:r,...a?{metric:a}:{},data:l}}let u=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/performance/stats`,params:{...R(o),...p},timeoutMs:n});return{site:b(i),range:o,mode:"stats",data:u}}},errors:{help:T.errors,options:{...D,..._,...O,stats:{type:"boolean"},values:{type:"string"},issue:{type:"string"},events:{type:"boolean"},status:{type:"string"},release:{type:"string"},environment:{type:"string"},browser:{type:"string"},"url-path":{type:"string"},search:{type:"string"},limit:{type:"string"},page:{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:n}){let s=E(e,"stats"),r=ee(e,"values",Ft,pe),a=g(e,"issue"),o=E(e,"events"),p=ee(e,"status",Yt,ce);if(s&&(r!==void 0||a!==void 0||o))throw new c("Do not combine --stats with --values, --issue, or --events.",{code:"INVALID_ARGS"});if(o&&a===void 0)throw new c("--events requires --issue <ISSUE_ID>.",{code:"INVALID_ARGS"});if(o&&r!==void 0)throw new c("Use either --events or --values with --issue, not both.",{code:"INVALID_ARGS"});let u=await L({values:e,creds:t,site:i,timeoutMs:n}),m=x(P(e,"param")),l={startAt:u.startAt,endAt:u.endAt,status:p,release:g(e,"release"),environment:g(e,"environment"),browser:g(e,"browser"),urlPath:g(e,"url-path")},d=g(e,"search");if(s){let w=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/errors/stats`,params:{...l,search:d,...m},timeoutMs:n});return{site:b(i),range:u,mode:"stats",data:w}}if(a!==void 0){let w=F(a,"--issue"),v=a.trim();if(r!==void 0){let A=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/errors/${w}/values`,params:{...l,type:r,value:d,...m},timeoutMs:n});return{site:b(i),issueId:v,range:u,mode:"issue-values",type:r,data:A}}if(o){let A=M(e,"limit",{min:1,max:100})??25,U=M(e,"page",{min:1})??1,H=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/errors/${w}/events`,params:{...l,search:d,page:U,pageSize:A,...m},timeoutMs:n});return{site:b(i),issueId:v,range:u,mode:"issue-events",data:H}}let S=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/errors/${w}`,params:{...l,search:d,...m},timeoutMs:n});return{site:b(i),issueId:v,range:u,mode:"issue-detail",issue:S}}if(r!==void 0){let w=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/errors/values`,params:{...l,type:r,value:d,...m},timeoutMs:n});return{site:b(i),range:u,mode:"values",type:r,data:w}}let f=M(e,"limit",{min:1,max:100})??25,h=M(e,"page",{min:1})??1,I=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/errors`,params:{...l,search:d,page:h,pageSize:f,...m},timeoutMs:n});return{site:b(i),range:u,mode:"list",data:I}}},revenue:{help:T.revenue,options:{...D,..._,...O,currency:{type:"string"},chart:{type:"boolean"},type:{type:"string"},sessions:{type:"boolean"},unit:{type:"string"},compare:{type:"string"},limit:{type:"string"},page:{type:"string"},search:{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:n}){let s=g(e,"currency")?.trim().toUpperCase();if(!s)throw new c("--currency <CODE> is required for 'revenue' (for example --currency USD or --currency EUR).",{code:"MISSING_ARG"});let r=E(e,"chart"),a=ee(e,"type",zt,ie),o=E(e,"sessions");if([r,a!==void 0,o].filter(Boolean).length>1)throw new c("Combine at most one of --chart, --type, or --sessions.",{code:"INVALID_ARGS"});let u=await L({values:e,creds:t,site:i,timeoutMs:n}),m=x(P(e,"param"));if(r){let f=Q(u.startAt,u.endAt,g(e,"unit")),h=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/revenue/chart`,params:{...R(u),currency:s,unit:f,...m},timeoutMs:n});return{site:b(i),range:u,currency:s,mode:"chart",unit:f,data:h}}if(a!==void 0){let f=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/revenue/metrics`,params:{...R(u),currency:s,type:a,...m},timeoutMs:n});return{site:b(i),range:u,currency:s,mode:"metrics",type:a,data:f}}if(o){let f=M(e,"limit",{min:1})??20,h=M(e,"page",{min:1})??1,I=g(e,"search"),w=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/revenue/sessions`,params:{...R(u),currency:s,page:h,pageSize:f,search:I,...m},timeoutMs:n});return{site:b(i),range:u,currency:s,mode:"sessions",data:w}}let l=Ae(e)??"prev",d=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/revenue/stats`,params:{...R(u),currency:s,compare:l,...m},timeoutMs:n});return{site:b(i),range:u,currency:s,compare:l,mode:"stats",data:d}}},"event-data":{help:T["event-data"],options:{...D,..._,...O,id:{type:"string"},stats:{type:"boolean"},properties:{type:"boolean"},fields:{type:"boolean"},events:{type:"boolean"},values:{type:"boolean"},property:{type:"string"},event:{type:"string"},limit:{type:"string"},page:{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:n}){let s=g(e,"id"),r=E(e,"stats"),a=E(e,"properties"),o=E(e,"fields"),p=E(e,"events"),u=E(e,"values");if([s!==void 0,r,a,o,p,u].filter(Boolean).length>1)throw new c("Combine at most one of --id, --stats, --properties, --fields, --events, or --values.",{code:"INVALID_ARGS"});if(s!==void 0){let A=F(s,"--id"),U=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/event-data/${A}`,timeoutMs:n});return{site:b(i),eventId:s.trim(),mode:"detail",data:U}}let l=await L({values:e,creds:t,site:i,timeoutMs:n}),d=x(P(e,"param")),f=g(e,"event")?.trim()||void 0,h=g(e,"property")?.trim()||void 0,I={startAt:l.startAt,endAt:l.endAt};if(u){if(!h)throw new c("--property <NAME> is required with --values.",{code:"MISSING_ARG"});let A=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/event-data/values`,params:{...I,propertyName:h,eventName:f,...d},timeoutMs:n});return{site:b(i),range:l,mode:"values",property:h,...f?{event:f}:{},data:A}}if(o){let A=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/event-data/fields`,params:{...I,eventName:f,...d},timeoutMs:n});return{site:b(i),range:l,mode:"fields",...f?{event:f}:{},data:A}}if(p){let A=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/event-data/events`,params:{...I,event:f,...d},timeoutMs:n});return{site:b(i),range:l,mode:"events",...f?{event:f}:{},data:A}}if(a){let A=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/event-data/properties`,params:{...I,...d},timeoutMs:n});return{site:b(i),range:l,mode:"properties",data:A}}if(r){let A=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/event-data/stats`,params:{...I,...d},timeoutMs:n});return{site:b(i),range:l,mode:"stats",data:A}}let w=M(e,"limit",{min:1})??20,v=M(e,"page",{min:1})??1,S=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/event-data`,params:{...I,page:v,pageSize:w,...d},timeoutMs:n});return{site:b(i),range:l,mode:"list",data:S}}},"session-data":{help:T["session-data"],options:{...D,..._,...O,properties:{type:"boolean"},values:{type:"boolean"},stats:{type:"boolean"},property:{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:n}){let s=E(e,"properties"),r=E(e,"values"),a=E(e,"stats");if([s,r,a].filter(Boolean).length>1)throw new c("Combine at most one of --properties, --values, or --stats.",{code:"INVALID_ARGS"});let p=g(e,"property")?.trim()||void 0,u=await L({values:e,creds:t,site:i,timeoutMs:n}),m=x(P(e,"param")),l={startAt:u.startAt,endAt:u.endAt};if(a){if(!p)throw new c("--property <NAME> is required with --stats.",{code:"MISSING_ARG"});let f=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/session-data/stats`,params:{...R(u),propertyName:p,...m},timeoutMs:n});return{site:b(i),range:u,mode:"stats",property:p,data:f}}if(r){let f=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/session-data/values`,params:{...l,propertyName:p,...m},timeoutMs:n});return{site:b(i),range:u,mode:"values",...p?{property:p}:{},data:f}}let d=await y({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/session-data/properties`,params:{...l,propertyName:p,...m},timeoutMs:n});return{site:b(i),range:u,mode:"properties",...p?{property:p}:{},data:d}}},daterange:{help:T.daterange,options:{...D},requiresAuth:!0,requiresSite:!0,async run({creds:e,site:t,timeoutMs:i}){let n=await y({baseUrl:e.url,apiKey:e.key,path:`/api/websites/${t.id}/daterange`,timeoutMs:i});return{site:b(t),data:n}}},raw:{help:T.raw,options:{...D,..._,...O},allowPositionals:!0,requiresAuth:!0,async run({values:e,positionals:t,creds:i,timeoutMs:n}){if(t.length!==1)throw new c("Expected exactly one positional API path starting with '/api/' (for example: umami raw /api/websites/{websiteId}/retention --site example.com --period 30d).",{code:"INVALID_ARGS"});let s=t[0],r=g(e,"site"),a;if(s.includes("{websiteId}")){if(!r)throw new c("Path contains '{websiteId}' placeholder; pass --site <SITE> to resolve it automatically.",{code:"MISSING_ARG"});let l=await re({baseUrl:i.url,apiKey:i.key,identifier:r,timeoutMs:n});a=b(l),s=s.replaceAll("{websiteId}",l.id)}else if(r)throw new c("--site on 'raw' is only used to replace '{websiteId}' in <PATH> (for example /api/websites/{websiteId}/retention).",{code:"INVALID_ARGS"});let o={},p=g(e,"period")!==void 0||g(e,"start")!==void 0||g(e,"end")!==void 0,u;if(p)u=await L({values:e,creds:i,site:a,timeoutMs:n}),Object.assign(o,R(u));else if(g(e,"timezone")!==void 0)o.timezone=G(g(e,"timezone"));Object.assign(o,x(P(e,"param")));let m=await y({baseUrl:i.url,apiKey:i.key,path:s,params:o,timeoutMs:n});return{path:s,...a?{site:a}:{},...u?{range:u}:{},data:m}}}};function ti(e){if(e.length===0){process.stdout.write(Ge);return}if(e[0]==="--help"||e[0]==="-h"){process.stdout.write(T.help);return}let t=e.slice(0,2).join(" ");if(T[t]){process.stdout.write(T[t]);return}let i=e[0];if(T[i]){process.stdout.write(T[i]);return}throw new c(`Unknown help topic '${e.join(" ")}'. Run 'umami --help' to list all commands.`,{code:"UNKNOWN_COMMAND"})}async function ii(e,t){let i=e[0],n=e.slice(1);if(!i||i==="--help"||i==="-h")return process.stdout.write(Ge),X;if(i==="--version"||i==="-v")return process.stdout.write(`umami ${Ve}
`),X;if(i==="help")return ti(n),X;if(i==="config")return await Qt(n,t),X;let s=ei[i];if(!s)throw new c(`Unknown command '${i}'. Run 'umami --help' to see available commands.`,{code:"UNKNOWN_COMMAND"});let{values:r,positionals:a}=se(n,s.options,s.allowPositionals);if(E(r,"help"))return process.stdout.write(s.help),X;let o=Te(r),p=E(r,"pretty"),u,m,l;if(s.requiresAuth)u=Z(),t.value=u.key,m=ke(u);if(s.requiresSite){let f=g(r,"site")?.trim();if(!f)throw new c(`--site <SITE> is required for '${i}'. Run 'umami websites' to list available sites.`,{code:"MISSING_ARG"});l=await re({baseUrl:m.url,apiKey:m.key,identifier:f,timeoutMs:o})}let d=await s.run({values:r,positionals:a,timeoutMs:o,pretty:p,config:u,creds:m,site:l,secretRef:t});return ne(d,p),X}var ot={},ni=process.argv.slice(2).includes("--pretty");try{let e=await ii(process.argv.slice(2),ot);process.exit(e)}catch(e){let t=jt(e,ot.value,ni);process.exit(t)}
