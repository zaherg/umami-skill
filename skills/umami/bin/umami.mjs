#!/usr/bin/env node
import{createInterface as zt}from"node:readline";import{parseArgs as Yt}from"node:util";var ye={name:"@zaherg/umami-skill",version:"0.2.0",description:"Read-only CLI and AI agent skill for Umami v3 analytics (self-hosted and Umami Cloud).",type:"module",packageManager:"bun@1.4.5",engines:{node:">=20"},bin:{umami:"skills/umami/bin/umami.mjs"},files:["skills/umami","src","README.md"],repository:{type:"git",url:"https://github.com/zaherg/umami-skill.git"},scripts:{build:"bun build --target=node --minify --banner '#!/usr/bin/env node' src/cli.ts --outfile skills/umami/bin/umami.mjs && chmod +x skills/umami/bin/umami.mjs",dev:"bun run src/cli.ts",prepack:"bun run build",test:"bun run build && bun test tests/*.test.ts"}};import{chmodSync as Fe,existsSync as ve,mkdirSync as lt,readFileSync as ft,renameSync as yt,rmdirSync as gt,statSync as ht,unlinkSync as qe,writeFileSync as bt}from"node:fs";import{homedir as wt}from"node:os";import{dirname as Re,join as ge}from"node:path";var X=0,ke=1,W=2;class c extends Error{code;exitCode;details;constructor(e,t={}){super(e);this.name="CliError",this.code=t.code??"CLI_ERROR",this.exitCode=t.exitCode??ke,this.details=t.details}}function Pe(){let e=process.env.UMAMI_CONFIG_PATH?.trim();if(e){if(e.endsWith(".json"))return{configRoot:Re(e),configFile:e};return{configRoot:e,configFile:ge(e,"config.json")}}let t=ge(wt(),".config","umami");return{configRoot:t,configFile:ge(t,"config.json")}}function It(){try{let e=Intl.DateTimeFormat().resolvedOptions().timeZone;if(e)return e}catch{}return"UTC"}function Et(e){let t=e.toLowerCase().replace(/^\[|\]$/g,"");if(t==="localhost"||t==="127.0.0.1"||t==="::1"||t.endsWith(".localhost")||t.endsWith(".local")||t.endsWith(".lan")||t.endsWith(".internal")||t.endsWith(".home.arpa"))return!0;if(!t.includes(".")&&!t.includes(":"))return!0;let i=/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(t);if(i){let r=Number(i[1]),n=Number(i[2]),a=Number(i[3]),s=Number(i[4]);if([r,n,a,s].some((o)=>o>255))return!1;if(r===10||r===127)return!0;if(r===172&&n>=16&&n<=31)return!0;if(r===192&&n===168)return!0;if(r===100&&n>=64&&n<=127)return!0}return!1}var ae="api.umami.is",St="cloud.umami.is",We=new Set(["/v1","/v1/us","/v1/eu"]);function He(e){try{let t=new URL(e);if(t.hostname.toLowerCase()===ae)return!0;let i=t.pathname.replace(/\/+$/,"").toLowerCase();return We.has(i)}catch{return!1}}function J(e){let t=e.trim().replace(/\/+$/,"");if(!t)throw new c("UMAMI_URL must not be empty.",{code:"INVALID_URL"});let i;try{i=new URL(t)}catch{throw new c(`Invalid Umami URL '${t}'. Expected an http:// or https:// base URL (for example https://analytics.example.com or https://api.umami.is/v1).`,{code:"INVALID_URL"})}if(i.protocol!=="http:"&&i.protocol!=="https:")throw new c("UMAMI_URL must use http:// or https://.",{code:"INVALID_URL"});if(i.username||i.password)throw new c("UMAMI_URL must not include embedded credentials.",{code:"INVALID_URL"});if(i.search||i.hash)throw new c("UMAMI_URL must not contain a query string or fragment.",{code:"INVALID_URL"});if(i.protocol==="http:"&&!Et(i.hostname))throw new c(`Refusing cleartext http:// for public host '${i.hostname}'. Use https:// so the API key is not transmitted unencrypted.`,{code:"INSECURE_URL"});let r=i.hostname.toLowerCase(),n=i.pathname.replace(/\/+$/,""),a=n.toLowerCase();if(r===St){if(n==="")return`https://${ae}/v1`;throw new c("For Umami Cloud, use https://api.umami.is/v1 (or regional https://api.umami.is/v1/us or https://api.umami.is/v1/eu).",{code:"INVALID_URL"})}if(r===ae){if(n==="")return`https://${ae}/v1`;if(We.has(a))return`https://${ae}${a}`;throw new c("Umami Cloud UMAMI_URL must be https://api.umami.is/v1 (or regional https://api.umami.is/v1/us or https://api.umami.is/v1/eu).",{code:"INVALID_URL"})}if(n==="/api"||n.endsWith("/api"))throw new c("UMAMI_URL should be the instance root URL without a trailing '/api' path (for example https://analytics.example.com).",{code:"INVALID_URL"});return t}function B(e){let t=e.trim();if(!t)throw new c("UMAMI_KEY must not be empty.",{code:"INVALID_KEY"});if(/[\s\x00-\x1f\x7f]/.test(t))throw new c("UMAMI_KEY must not contain whitespace or control characters.",{code:"INVALID_KEY"});return t}function G(e){let t=e.trim();if(!t)throw new c("Timezone must not be empty.",{code:"INVALID_TIMEZONE"});try{new Intl.DateTimeFormat("en-US",{timeZone:t}).format(new Date)}catch{throw new c(`Invalid timezone '${t}'. Use a valid IANA timezone such as UTC, America/New_York, or Europe/Istanbul.`,{code:"INVALID_TIMEZONE"})}return t}function At(e,t){let i=e.trim();if(!i)return{};let r;try{r=JSON.parse(i)}catch{throw new c(`Config file '${t}' contains invalid JSON.`,{code:"INVALID_CONFIG_FILE",exitCode:W})}if(typeof r!=="object"||r===null||Array.isArray(r))throw new c(`Config file '${t}' must contain a JSON object.`,{code:"INVALID_CONFIG_FILE",exitCode:W});let n=r,a=(s)=>{let o=n[s];if(o===void 0)return;if(typeof o!=="string")throw new c(`Config file '${t}' has a non-string '${s}' field.`,{code:"INVALID_CONFIG_FILE",exitCode:W});let d=o.trim();return d===""?void 0:d};return{url:a("url"),key:a("key"),timezone:a("timezone")}}function je(e){if(!ve(e))return{data:{},exists:!1};try{if(!ht(e).isFile())return{data:{},exists:!0,error:`Config path '${e}' is not a regular file.`};let i=ft(e,"utf8"),r=At(i,e);if(r.url!==void 0)r.url=J(r.url);if(r.key!==void 0)r.key=B(r.key);if(r.timezone!==void 0)r.timezone=G(r.timezone);return{data:r,exists:!0}}catch(t){let i=t instanceof Error?t.message:"Could not read config file.";return{data:{},exists:!0,error:i}}}function Z(){let{configRoot:e,configFile:t}=Pe(),i=je(t),r=process.env.UMAMI_URL?.trim(),n=process.env.UMAMI_KEY?.trim(),a=process.env.UMAMI_TIMEZONE?.trim(),s,o="missing";if(r)s=J(r),o="env";else if(i.data.url)s=i.data.url,o="file";let d,u="missing";if(n)d=B(n),u="env";else if(i.data.key)d=i.data.key,u="file";let m,f;if(a)m=G(a),f="env";else if(i.data.timezone)m=i.data.timezone,f="file";else m=It(),f="system";return{url:s,urlSource:o,key:d,keySource:u,timezone:m,timezoneSource:f,configRoot:e,configFile:t,fileExists:i.exists,...i.error?{fileError:i.error}:{}}}function Ne(e){let t=[];if(!e.url)t.push("UMAMI_URL");if(!e.key)t.push("UMAMI_KEY");if(t.length>0){if(e.fileError)throw new c(`${e.fileError} Fix or remove it with 'umami config clear', or set UMAMI_URL and UMAMI_KEY in the environment.`,{code:"INVALID_CONFIG_FILE",exitCode:W,details:{configPath:e.configFile,missing:t}});throw new c(`Missing Umami configuration: ${t.join(", ")}. Ask the user for their Umami URL (self-hosted instance URL or https://api.umami.is/v1 for Umami Cloud) and API key, then save them to ${e.configRoot} or set UMAMI_URL and UMAMI_KEY in the environment.`,{code:"CONFIG_MISSING",exitCode:W,details:{missing:t,configPath:e.configFile,setup:{saveViaStdin:"printf '%s' '<API_KEY>' | umami config set --url '<URL>' --key-stdin",interactive:"umami config init",environment:"export UMAMI_URL='<URL>' UMAMI_KEY='<API_KEY>'"}}})}return{url:e.url,key:e.key,timezone:e.timezone}}function De(e){let{configRoot:t,configFile:i}=Pe(),r=je(i);if(r.error&&(e.url===void 0||e.key===void 0))throw new c(`${r.error} Run 'umami config clear' first or pass both --url and --key-stdin to replace it.`,{code:"INVALID_CONFIG_FILE",exitCode:W});let n=r.error?{}:{...r.data};if(e.url!==void 0)n.url=J(e.url);if(e.key!==void 0)n.key=B(e.key);if(e.timezone!==void 0)n.timezone=G(e.timezone);let a=Re(i);if(lt(a,{recursive:!0,mode:448}),a===t)try{Fe(a,448)}catch{}let s={};if(n.url)s.url=n.url;if(n.key)s.key=n.key;if(n.timezone)s.timezone=n.timezone;let o=ge(a,`.config.${process.pid}.${Date.now()}.${Math.random().toString(16).slice(2)}.tmp`),d=`${JSON.stringify(s,null,2)}
`;try{bt(o,d,{encoding:"utf8",mode:384});try{Fe(o,384)}catch{}yt(o,i)}catch(u){try{if(ve(o))qe(o)}catch{}let m=u instanceof Error?u.message:"unknown write error";throw new c(`Failed to save config to '${i}': ${m}`,{code:"CONFIG_WRITE_ERROR"})}return{filePath:i,saved:{url:n.url,keyConfigured:Boolean(n.key),timezone:n.timezone}}}function Xe(){let{configRoot:e,configFile:t}=Pe();if(!ve(t))return{removed:!1,filePath:t};if(qe(t),Re(t)===e)try{gt(e)}catch{}return{removed:!0,filePath:t}}function K(e,t){let i=e;if(t&&t.length>0)i=i.split(t).join("[REDACTED]");return i=i.replace(/Bearer\s+[A-Za-z0-9._~+/-]+=*/gi,"Bearer [REDACTED]"),i}var Tt=new Set(["token","authKey","accessCode"]);function he(e,t){if(typeof e==="string")return t&&e.includes(t)?e.split(t).join("[REDACTED]"):e;if(Array.isArray(e))return e.map((i)=>he(i,t));if(typeof e==="object"&&e!==null){let i={};for(let[r,n]of Object.entries(e))if(Tt.has(r)&&typeof n==="string"&&n.length>0)i[r]="[REDACTED]";else i[r]=he(n,t);return i}return e}var xe=30000,Ut=`umami-analytics-cli/${ye.version}`,vt=["/api/auth","/api/me/password","/api/me/api-keys","/api/2fa","/api/users","/api/admin"],Rt=/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$/,be=["pageviews","visitors","visits","bounces","totaltime"],Le=["path","referrer","title","query","os","browser","device","country","region","city","tag","hostname","distinctId","language","event","eventType","utmSource","utmMedium","utmCampaign","utmContent","utmTerm"],kt=new Set(Le);class k extends c{status;constructor(e,t,i="API_ERROR"){super(t,{code:i,exitCode:e===401?W:1,details:e===null?void 0:{status:e}});this.name="ApiError",this.status=e}}function P(e){return typeof e==="object"&&e!==null&&!Array.isArray(e)}function D(e,t={}){let i={},r={};for(let n of e){let a=n.indexOf("=");if(a<=0)throw new c(`Invalid --param '${n}'. Expected KEY=VALUE with a non-empty key.`,{code:"INVALID_ARGS"});let s=n.slice(0,a).trim();if(!s)throw new c(`Invalid --param '${n}': key must not be empty.`,{code:"INVALID_ARGS"});if(!t.raw){let d=s.replace(/\d+$/,"");if(d==="entry"||d==="exit")throw new c(`Unsupported filter '${s}' in --param. Umami does not filter by '${d}'. Use --param path=<PATH> to filter by URL, 'umami metrics --type ${d}' to rank ${d} pages, or 'umami journeys' to anchor flows.`,{code:"INVALID_ARGS"});if(d==="domain")throw new c(`Unsupported filter '${s}' in --param. Umami does not filter by 'domain'. Use --param referrer=<DOMAIN> to filter by referrer or 'umami metrics --type domain' to rank grouped referrer domains.`,{code:"INVALID_ARGS"})}let o=n.slice(a+1);if(kt.has(s)){let d=r[s]??0;r[s]=d+1;let u=d===0?s:`${s}${d}`,m=d===0?1:d;while(u in i)u=`${s}${m}`,m+=1;i[u]=o}else i[s]=o}return i}function Pt(e){let t=e.trim();if(!t.startsWith("/api/")&&!t.startsWith("/v1/"))throw new c("API path must start with '/api/' (or '/v1/' for Umami Cloud).",{code:"INVALID_PATH"});if(t.includes("?")||t.includes("#")||t.includes("\\"))throw new c("API path must not contain query strings ('?'), fragments ('#'), or backslashes. Pass query parameters via --param KEY=VALUE.",{code:"INVALID_PATH"});let i;try{i=decodeURIComponent(t)}catch{throw new c("API path contains invalid percent-encoding.",{code:"INVALID_PATH"})}let r=i.replace(/[\\/]+/g,"/").toLowerCase();if(r.split("/").includes(".."))throw new c("API path must not contain path traversal ('..').",{code:"INVALID_PATH"});let n=r.replace(/^\/v1(?:\/(?:us|eu))?(?=\/)/,"/api");for(let s of vt)if(n===s||n.startsWith(`${s}/`))throw new c(`Path '${t}' is blocked because Umami API keys cannot access account, auth, or admin routes.`,{code:"BLOCKED_PATH"});let a=t.replace(/^\/v1(?:\/(?:us|eu))?(?=\/)/i,"/api");if(!a.startsWith("/api/")||a==="/api/")throw new c("API path must include a resource segment after '/api/' or '/v1/'.",{code:"INVALID_PATH"});return a}function Nt(e,t){let i=e.trim();if(!i)return"empty response body";try{let r=JSON.parse(i);if(P(r)){let n=r.error;if(P(n)){let{message:a,code:s}=n;if(typeof a==="string"&&typeof s==="string")return K(`${a} (${s})`,t);if(typeof a==="string")return K(a,t)}if(typeof n==="string")return K(n,t);if(typeof r.message==="string")return K(r.message,t)}}catch{}return K(i.replace(/\s+/g," ").slice(0,300),t)}async function h(e){let{baseUrl:t,apiKey:i,path:r,params:n={},timeoutMs:a=xe}=e,s=Pt(r),o=He(t),d=o?s.slice(4):s,u=new URLSearchParams;for(let[g,y]of Object.entries(n)){if(y===void 0||y==="")continue;u.set(g,String(y))}let m=u.toString(),f=`${t}${d}${m?`?${m}`:""}`,p={Accept:"application/json","User-Agent":Ut};if(i)p.Authorization=`Bearer ${i}`;let l,I;try{if(l=await fetch(f,{method:"GET",headers:p,redirect:"manual",signal:AbortSignal.timeout(a)}),l.status>=300&&l.status<400){let g=l.headers.get("location"),y=g?` (Location: ${K(g,i)})`:"";throw new k(l.status,`Unexpected HTTP ${l.status} redirect from ${t}${y}. Refusing to forward credentials across redirects; update UMAMI_URL to the canonical destination URL.`,"UNEXPECTED_REDIRECT")}I=await l.text()}catch(g){if(g instanceof k)throw g;let y=g instanceof Error?g.name:"";if(y==="TimeoutError"||y==="AbortError")throw new k(null,`Timed out reaching Umami at ${t} after ${a}ms.`,"TIMEOUT");throw new k(null,`Could not reach Umami at ${t}. Check UMAMI_URL and network access.`,"NETWORK_ERROR")}if(!l.ok){let g=Nt(I,i),y="";if(l.status===401)y=" Verify UMAMI_KEY is a valid API key for this Umami instance.";else if(l.status===403)y=" This API key or account does not have permission to read the requested resource.";else if(l.status===404)y=" Verify the website ID, endpoint path, and Umami version.";else if(l.status===400)y=o&&!i?" Umami Cloud requires UMAMI_KEY on all requests, including heartbeat.":" Verify the query parameters, metric type, and date range.";throw new k(l.status,`Umami API returned HTTP ${l.status}: ${g}.${y}`,l.status===401?"UNAUTHORIZED":"API_ERROR")}if(!I.trim())return null;try{let g=JSON.parse(I);return he(g,i)}catch{throw new k(null,`Umami returned a non-JSON response from ${d}. Verify UMAMI_URL points to an Umami v3 or Umami Cloud endpoint.`,"NON_JSON_RESPONSE")}}async function we(e,t,i){let r=Array(e.length),n=0,a=Math.min(t,e.length);return await Promise.all(Array.from({length:a},async()=>{while(n<e.length){let s=n;n+=1,r[s]=await i(e[s])}})),r}async function H(e){let t=[],i=new Set,r=1;while(r<=100){let n=await h({baseUrl:e.baseUrl,apiKey:e.apiKey,path:e.path,params:{...e.params,page:r,pageSize:100},timeoutMs:e.timeoutMs});if(!P(n)||!Array.isArray(n.data))throw new k(null,`Unexpected response shape from ${e.path}: expected an object with a 'data' array.`,"UNEXPECTED_RESPONSE");let a=n.data,s=0;for(let u of a){let m=e.parseItem(u);if(m&&!i.has(m.id))i.add(m.id),t.push(m),s+=1}let o=Number(n.count),d=Number.isFinite(o)?o:t.length;if(a.length===0||s===0||t.length>=d)break;r+=1}return t}function tt(e){if(!P(e)||typeof e.id!=="string")return null;return{...e,id:e.id,name:typeof e.name==="string"?e.name:"",domain:typeof e.domain==="string"?e.domain:""}}function it(e){if(!P(e)||typeof e.id!=="string")return null;return{...e,id:e.id,name:typeof e.name==="string"?e.name:"",url:typeof e.url==="string"?e.url:"",slug:typeof e.slug==="string"?e.slug:""}}function nt(e){if(!P(e)||typeof e.id!=="string")return null;return{...e,id:e.id,name:typeof e.name==="string"?e.name:"",slug:typeof e.slug==="string"?e.slug:""}}function Dt(e){if(!P(e)||typeof e.id!=="string")return null;return{...e,id:e.id,name:typeof e.name==="string"?e.name:""}}function xt(e){if(!P(e)||typeof e.id!=="string")return null;return{...e,id:e.id,name:typeof e.name==="string"?e.name:""}}function Je(e){return{...e,id:e.id,name:e.name,domain:e.url||e.slug,slug:e.slug,url:e.url,entityType:"link"}}function Be(e){return{...e,id:e.id,name:e.name,domain:e.slug,slug:e.slug,entityType:"pixel"}}async function Ie(e){return H({baseUrl:e.baseUrl,apiKey:e.apiKey,path:"/api/websites",params:{includeTeams:e.includeTeams===!1?void 0:!0,search:e.search},parseItem:tt,timeoutMs:e.timeoutMs})}async function Oe(e){return H({baseUrl:e.baseUrl,apiKey:e.apiKey,path:"/api/teams",parseItem:Dt,timeoutMs:e.timeoutMs})}async function Me(e){let t=await H({baseUrl:e.baseUrl,apiKey:e.apiKey,path:e.personalPath,params:{search:e.search},parseItem:e.parseItem,timeoutMs:e.timeoutMs});if(e.includeTeams===!1)return t;let i=[];try{i=await Oe({baseUrl:e.baseUrl,apiKey:e.apiKey,timeoutMs:e.timeoutMs})}catch(s){if(!(s instanceof k&&(s.status===403||s.status===404)))throw s}if(i.length===0)return t;let r=await we(i,5,async(s)=>{try{return await H({baseUrl:e.baseUrl,apiKey:e.apiKey,path:`/api/teams/${s.id}/${e.teamSubpath}`,params:{search:e.search},parseItem:e.parseItem,timeoutMs:e.timeoutMs})}catch(o){if(o instanceof k&&(o.status===401||o.status===403||o.status===404))return[];throw o}}),n=[...t],a=new Set(t.map((s)=>s.id));for(let s of r)for(let o of s)if(!a.has(o.id))a.add(o.id),n.push(o);return n}async function _e(e){return Me({...e,personalPath:"/api/links",teamSubpath:"links",parseItem:it})}async function Ce(e){return Me({...e,personalPath:"/api/pixels",teamSubpath:"pixels",parseItem:nt})}async function rt(e){return Me({...e,personalPath:"/api/boards",teamSubpath:"boards",parseItem:xt})}function Ze(e){return e.trim().toLowerCase().replace(/^https?:\/\//,"").split("/")[0].replace(/^www\./,"")}function w(e){return{id:e.id,name:e.name,domain:e.domain,...e.entityType&&e.entityType!=="website"?{type:e.entityType}:{},...e.entityType&&e.entityType!=="website"&&typeof e.slug==="string"&&e.slug?{slug:e.slug}:{}}}async function oe(e){let t=e.identifier.trim();if(!t)throw new c("--site must not be empty.",{code:"INVALID_SITE"});if(Rt.test(t)){try{let p=await h({baseUrl:e.baseUrl,apiKey:e.apiKey,path:`/api/websites/${t}`,timeoutMs:e.timeoutMs}),l=tt(p);if(l)return l}catch(p){if(!(p instanceof k&&p.status===404))throw p}if(!e.websitesOnly){try{let p=await h({baseUrl:e.baseUrl,apiKey:e.apiKey,path:`/api/links/${t}`,timeoutMs:e.timeoutMs}),l=it(p);if(l)return Je(l)}catch(p){if(!(p instanceof k&&(p.status===401||p.status===403||p.status===404)))throw p}try{let p=await h({baseUrl:e.baseUrl,apiKey:e.apiKey,path:`/api/pixels/${t}`,timeoutMs:e.timeoutMs}),l=nt(p);if(l)return Be(l)}catch(p){if(!(p instanceof k&&(p.status===401||p.status===403||p.status===404)))throw p}}throw new c(`Site '${t}' not found.`,{code:"SITE_NOT_FOUND"})}let i=await Ie({baseUrl:e.baseUrl,apiKey:e.apiKey,includeTeams:!0,timeoutMs:e.timeoutMs}),r=t.toLowerCase(),n=Ze(t),a=i.filter((p)=>{let l=p.domain.trim().toLowerCase(),I=p.name.trim().toLowerCase();return l===r||n!==""&&Ze(l)===n||I===r});if(a.length===1)return a[0];if(a.length>1){let p=a.map((l)=>`${l.name} (${l.domain}, ${l.id})`).join(", ");throw new c(`Site '${t}' is ambiguous. Matching websites: ${p}. Pass a domain or UUID.`,{code:"AMBIGUOUS_SITE"})}let s=[];if(!e.websitesOnly){let[p,l]=await Promise.all([_e({baseUrl:e.baseUrl,apiKey:e.apiKey,includeTeams:!0,timeoutMs:e.timeoutMs}).catch((g)=>{if(g instanceof k&&(g.status===403||g.status===404))return[];throw g}),Ce({baseUrl:e.baseUrl,apiKey:e.apiKey,includeTeams:!0,timeoutMs:e.timeoutMs}).catch((g)=>{if(g instanceof k&&(g.status===403||g.status===404))return[];throw g})]);s=[...p.map(Je),...l.map(Be)];let I=s.filter((g)=>{let y=(g.slug??"").trim().toLowerCase(),v=g.name.trim().toLowerCase();return y===r||v===r});if(I.length===1)return I[0];if(I.length>1){let g=I.map((y)=>`${y.name} (${y.entityType}:${y.slug??y.domain}, ${y.id})`).join(", ");throw new c(`Identifier '${t}' matched multiple links/pixels: ${g}. Pass the exact UUID.`,{code:"AMBIGUOUS_SITE"})}}let o=[...i,...s],d=o.filter((p)=>p.name.toLowerCase().includes(r)||p.domain.toLowerCase().includes(r)||typeof p.slug==="string"&&p.slug.toLowerCase().includes(r)),u=(p)=>p.entityType&&p.entityType!=="website"?`${p.name} (${p.entityType}:${p.slug??p.domain}, ${p.id})`:`${p.name} (${p.domain}, ${p.id})`,m=(p)=>p.map(u).join(", "),f=d.length>0?` Did you mean: ${m(d)}? Pass the exact domain, slug, name, or UUID.`:` Accessible targets: ${o.length>0?m(o):"none"}.`;throw new c(`Site '${t}' not found.${f}`,{code:"SITE_NOT_FOUND"})}function me(e){if(typeof e==="number"&&Number.isFinite(e))return e;if(typeof e==="string"&&e.trim()!==""){let t=Number(e);if(Number.isFinite(t))return t}return null}function Qe(e,t=2){let i=10**t;return Math.round(e*i)/i}function ue(e){if(e.visits<=0)return{bounceRate:0,avgVisitDurationSeconds:0};return{bounceRate:Qe(e.bounces/e.visits*100,2),avgVisitDurationSeconds:Qe(e.totaltime/e.visits,2)}}function et(e,t){if(!P(e))throw new k(null,`Unexpected response shape for ${t}: expected an object.`,"UNEXPECTED_RESPONSE");let i={};for(let r of be){let n=me(e[r]);if(n===null)throw new k(null,`Unexpected response shape for ${t}: missing or non-numeric '${r}' field.`,"UNEXPECTED_RESPONSE");i[r]=n}return{...i,...ue(i)}}function Ve(e){let t=et(e,"/stats"),i=e,r=i.comparison!==void 0&&i.comparison!==null?et(i.comparison,"/stats.comparison"):void 0;return r?{...t,comparison:r}:t}function Ee(e){if(!P(e))throw new k(null,"Unexpected response shape from /active: expected an object with numeric 'visitors'.","UNEXPECTED_RESPONSE");let t=me(e.visitors);if(t===null)throw new k(null,"Unexpected response shape from /active: missing or non-numeric 'visitors' field.","UNEXPECTED_RESPONSE");return t}var Lt="7d";var de=["today","yesterday","24h","7d","30d","90d","6m","12m","1y","all","0day","24hour","0week","7day","0month","30day","90day","0year","6month","12month"],Ot=new Set(de),Q=["minute","hour","day","month","year"],Mt=new Set(Q),_t={Sun:0,Mon:1,Tue:2,Wed:3,Thu:4,Fri:5,Sat:6};function ot(e,t){let r=new Intl.DateTimeFormat("en-US",{timeZone:t,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",weekday:"short",hourCycle:"h23"}).formatToParts(e),n=(s)=>Number(r.find((o)=>o.type===s)?.value),a=r.find((s)=>s.type==="weekday")?.value??"Sun";return{year:n("year"),month:n("month"),day:n("day"),hour:n("hour"),minute:n("minute"),second:n("second"),weekday:_t[a]??0}}function st(e,t){let i=ot(e,t),r=Date.UTC(i.year,i.month-1,i.day,i.hour,i.minute,i.second),n=Math.floor(e.getTime()/1000)*1000;return r-n}function F(e,t,i,r){if(!Number.isInteger(e)||e<t||e>i)throw new c(`${r} value ${e} is out of range.`,{code:"INVALID_DATE"});return e}function V(e,t,i,r,n,a,s,o){let d=Date.UTC(e,t-1,i,r,n,a,s),u=new Date(d);if(u.getUTCFullYear()!==e||u.getUTCMonth()!==t-1||u.getUTCDate()!==i||u.getUTCHours()!==r||u.getUTCMinutes()!==n||u.getUTCSeconds()!==a)throw new c(`Invalid calendar date '${e}-${String(t).padStart(2,"0")}-${String(i).padStart(2,"0")}'.`,{code:"INVALID_DATE"});let m=st(u,o),f=d-m,p=st(new Date(f),o);if(p!==m)f=d-p;return f}function Se(e,t,i,r){let n=new Date(Date.UTC(e,t-1,i+r));return{year:n.getUTCFullYear(),month:n.getUTCMonth()+1,day:n.getUTCDate()}}function Ct(e,t){return new Date(Date.UTC(e,t,0)).getUTCDate()}function Vt(e,t,i){let r=e*12+(t-1)+i;return{year:Math.floor(r/12),month:(r%12+12)%12+1}}function at(e,t,i){let r=e.trim();if(!r)throw new c("Date value must not be empty.",{code:"INVALID_DATE"});if(/^\d+$/.test(r)){if(r.length!==10&&r.length!==13)throw new c(`Invalid numeric timestamp '${e}'. Use 10-digit Unix seconds, 13-digit Unix milliseconds, YYYY-MM-DD, or ISO 8601.`,{code:"INVALID_DATE"});let s=Number.parseInt(r,10);return r.length===10?s*1000:s}let n=/^(\d{4})-(\d{2})-(\d{2})$/.exec(r);if(n){let s=F(Number(n[1]),1,9999,"Year"),o=F(Number(n[2]),1,12,"Month"),d=F(Number(n[3]),1,31,"Day");return V(s,o,d,i?23:0,i?59:0,i?59:0,i?999:0,t)}let a;if(/(?:z|[+-]\d{2}:?\d{2})$/i.test(r))a=Date.parse(r);else{let s=/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/.exec(r);if(!s)throw new c(`Invalid date '${e}'. Use YYYY-MM-DD, ISO 8601 (YYYY-MM-DDTHH:mm:ssZ), 10-digit Unix seconds, or 13-digit Unix milliseconds.`,{code:"INVALID_DATE"});let o=Number((s[7]??"0").padEnd(3,"0"));a=V(F(Number(s[1]),1,9999,"Year"),F(Number(s[2]),1,12,"Month"),F(Number(s[3]),1,31,"Day"),F(Number(s[4]),0,23,"Hour"),F(Number(s[5]),0,59,"Minute"),F(Number(s[6]??"0"),0,59,"Second"),o,t)}if(!Number.isFinite(a))throw new c(`Invalid date '${e}'. Use YYYY-MM-DD, ISO 8601, 10-digit Unix seconds, or 13-digit Unix milliseconds.`,{code:"INVALID_DATE"});return a}function $t(e,t,i=new Date){let r=i.getTime(),n=ot(i,t),a=3600000,s=86400000,o=()=>V(n.year,n.month,n.day,23,59,59,999,t),d=(m)=>{let f=Se(n.year,n.month,n.day,-m);return{startAt:V(f.year,f.month,f.day,0,0,0,0,t),endAt:o()}},u=(m)=>{let f=Vt(n.year,n.month,-m),p=Ct(n.year,n.month);return{startAt:V(f.year,f.month,1,0,0,0,0,t),endAt:V(n.year,n.month,p,23,59,59,999,t)}};switch(e){case"24h":return{startAt:r-86400000,endAt:r};case"7d":return{startAt:r-604800000,endAt:r};case"30d":return{startAt:r-2592000000,endAt:r};case"90d":return{startAt:r-7776000000,endAt:r};case"24hour":{let m=V(n.year,n.month,n.day,n.hour,0,0,0,t),f=V(n.year,n.month,n.day,n.hour,59,59,999,t);return{startAt:m-86400000,endAt:f}}case"today":case"0day":return d(0);case"yesterday":{let m=Se(n.year,n.month,n.day,-1);return{startAt:V(m.year,m.month,m.day,0,0,0,0,t),endAt:V(m.year,m.month,m.day,23,59,59,999,t)}}case"0week":{let m=Se(n.year,n.month,n.day,-n.weekday),f=Se(m.year,m.month,m.day,6);return{startAt:V(m.year,m.month,m.day,0,0,0,0,t),endAt:V(f.year,f.month,f.day,23,59,59,999,t)}}case"7day":return d(7);case"0month":return u(0);case"30day":return d(30);case"90day":return d(90);case"6m":case"6month":return u(6);case"12m":case"12month":case"1y":return u(12);case"0year":return{startAt:V(n.year,1,1,0,0,0,0,t),endAt:V(n.year,12,31,23,59,59,999,t)};case"all":return{startAt:Date.UTC(2000,0,1,0,0,0,0),endAt:r};default:throw new c(`Unsupported period '${e}'. Supported values: ${de.join(", ")}.`,{code:"INVALID_PERIOD"})}}function $e(e,t=new Date){let i=G(e.timezone);if(e.start!==void 0||e.end!==void 0){if(!e.start||!e.end)throw new c("--start and --end must be provided together.",{code:"INVALID_DATE_RANGE"});if(e.period)throw new c("Use either --period or --start/--end, not both.",{code:"INVALID_DATE_RANGE"});let o=at(e.start,i,!1),d=at(e.end,i,!0);if(d<o)throw new c("--end must not be earlier than --start.",{code:"INVALID_DATE_RANGE"});return{startAt:o,endAt:d,startIso:new Date(o).toISOString(),endIso:new Date(d).toISOString(),timezone:i}}let n=e.period??Lt;if(!Ot.has(n))throw new c(`Unsupported period '${n}'. Supported values: ${de.join(", ")}.`,{code:"INVALID_PERIOD"});let{startAt:a,endAt:s}=$t(n,i,t);return{startAt:a,endAt:s,startIso:new Date(a).toISOString(),endIso:new Date(s).toISOString(),timezone:i,period:n}}function mt(e,t){let i=new Date(e),r=new Date(t);return(r.getUTCFullYear()-i.getUTCFullYear())*12+(r.getUTCMonth()-i.getUTCMonth())}function Gt(e,t,i){let r=Math.max(0,t-e),n=Math.trunc(r/60000),a=Math.trunc(r/86400000),s=mt(e,t),o=0;if(n>60)o=1;if(a>30)o=2;if(s>7)o=3;if(Q.indexOf(i)>=o)return i;if(o===3&&s>24)return"year";return Q[o]}function ee(e,t,i){if(i!==void 0){if(!Mt.has(i))throw new c(`Invalid --unit '${i}'. Supported values: ${Q.join(", ")}.`,{code:"INVALID_UNIT"});let d=i,u=Gt(e,t,d);return u!==d?{unit:u,requestedUnit:d}:{unit:u}}let r=Math.max(0,t-e),n=Math.trunc(r/60000),a=Math.trunc(r/3600000),s=Math.trunc(r/86400000),o=mt(e,t);if(n<=60)return{unit:"minute"};if(a<=48)return{unit:"hour"};if(o<=5||o<=7&&s<=180)return{unit:"day"};if(o<=24)return{unit:"month"};return{unit:"year"}}var Ge=ye.version,Ae=["path","fullPath","entry","exit","title","query","hostname","referrer","domain","channel","event","tag","browser","os","device","screen","language","country","region","city","distinctId","utmSource","utmMedium","utmCampaign","utmContent","utmTerm"],Kt=[...Le,"segment","cohort","excludeBounce","match"],fe=["path","referrer","title","query","os","browser","device","country","region","city","tag","hostname","distinctId","language","event","utmSource","utmMedium","utmCampaign","utmContent","utmTerm"],j=["device","browser","os","country"],ce=["lcp","inp","cls","fcp","ttfb"],ie=["path","title","device","browser"],ne=["country","region","referrer","channel"],pe=["unresolved","resolved","ignored"],le=["release","environment","browser","urlPath"],Ke=`umami v${Ge} - Read-only CLI for Umami v3 analytics (self-hosted & Cloud)

USAGE
  umami <command> [options]
  umami <command> --help
  umami help [command [subcommand]]

DESCRIPTION
  Queries a self-hosted Umami v3 instance (/api/*) or Umami Cloud (https://api.umami.is/v1,
  including regional /v1/us and /v1/eu endpoints) and prints compact JSON to stdout.
  Strictly read-only (HTTP GET only; never mutates websites, users, or tracking data).

FIRST-TIME SETUP & AUTHENTICATION
  Configuration resolves in this order (highest precedence first):
    1. Environment variables:
         UMAMI_URL       Self-hosted base URL (e.g. https://analytics.example.com)
                         or Umami Cloud URL (https://api.umami.is/v1, /v1/us, or /v1/eu)
         UMAMI_KEY       API key from Umami (Settings -> API keys; umami_... or api_...)
         UMAMI_TIMEZONE  Optional default IANA timezone (default: local system timezone)
    2. JSON config file at $HOME/.config/umami/config.json (mode 0600).
       Override directory or file path with UMAMI_CONFIG_PATH.

  To inspect current setup without exposing secrets:
    umami config status

  If unconfigured (exit code 2, code "CONFIG_MISSING"), ask the user for:
    1. Their Umami URL (self-hosted root URL, or https://api.umami.is/v1 for Umami Cloud)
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
  heartbeat     Check availability via GET /api/heartbeat (key required on Umami Cloud)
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
  Analytics commands that take --site resolve websites, tracked links, and pixels:
    - Website, link, or pixel UUID  (direct lookup; fastest)
    - Website domain                (case-insensitive, ignores leading http(s):// and www.)
    - Exact website, link, or pixel name or link or pixel slug (case-insensitive)
  Run "umami websites", "umami links", or "umami pixels" to see available targets.

DATE RANGES, PERIODS & TIME UNITS
  Default range: --period 7d.
  Provide EITHER --period OR both --start and --end (never both together).
  Every --period is resolved client-side to startAt and endAt (Unix ms) so all commands
  work uniformly across Umami v3.0-v3.5+, Umami Cloud, and report routes:
    Native Umami v3.5 presets:
      Rolling:   24h, 7d, 30d
      Calendar:  today, 0day, 24hour, 0week, 7day, 0month, 30day, 90day, 0year, 6month, 12month
    CLI convenience aliases:
      Rolling:   90d
      Calendar:  yesterday, 6m (=6month), 12m / 1y (=12month)
      Lifetime:  all (resolves the target's recorded /daterange up to now)
    (Calendar presets match Umami dashboard bounds; e.g. 7day spans startOfDay(now-7d)..endOfDay(now),
     and 12month/1y spans startOfMonth(now-12mo)..endOfMonth(now).)
  Time bucket ceilings (--unit):
    minute (<= 60 minutes), hour (<= 30 days), day (<= 7 calendar months), month, year.
    When an explicit --unit exceeds Umami's server ceiling, the CLI promotes it to match
    Umami's server behavior and records the original value in "requestedUnit".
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
    ${Kt.join(", ")}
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
  Manage self-hosted Umami v3 or Umami Cloud credentials stored in
  $HOME/.config/umami/config.json (mode 0600) or inspect effective configuration
  resolved from environment variables (UMAMI_URL, UMAMI_KEY) and disk.

SUBCOMMANDS
  status   Show whether URL and key are configured, their sources (env|file|missing),
           config file path, and any fileError. Never outputs the raw API key.
  init     Interactively prompt in a TTY for Umami URL, API key (masked), and
           optional timezone; verifies connectivity before saving.
  set      Save URL, API key, and/or timezone non-interactively to config.json.
           Verifies connectivity against the server unless --skip-verify is passed.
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
    1. Umami URL (self-hosted root URL or https://api.umami.is/v1 for Umami Cloud)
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
  --url <URL>       Self-hosted root URL (without trailing /api) or Umami Cloud URL
                    (https://api.umami.is/v1, /v1/us, or /v1/eu)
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
  Ping the Umami availability endpoint (GET /api/heartbeat) to confirm the server is
  reachable and responding. Self-hosted Umami does not require an API key. Umami Cloud
  requires UMAMI_KEY on all /v1/* requests; the CLI sends the configured key automatically
  only when pinging the configured UMAMI_URL.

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
  --site <SITE>        Limit summary to one website, link, or pixel (UUID, domain, slug, or exact name)
  --active-only        Skip stats calls and only return current active visitors per site
  --period <PERIOD>    Relative period (${de.join(", ")}; default: 7d)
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
  --site <SITE>        REQUIRED. Website, link, or pixel UUID, domain, slug, or exact name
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
  --site <SITE>     REQUIRED. Website, link, or pixel UUID, domain, slug, or exact name
  --timeout <MS>    HTTP timeout in milliseconds (default: 30000)
  --pretty          Pretty-print JSON output

OUTPUT SCHEMA
  { "site": { "id", "name", "domain" }, "visitors": number }

EXAMPLES
  umami active --site example.com
`,realtime:`USAGE
  umami realtime --site <SITE> [--param KEY=VALUE]... [--timeout <MS>] [--pretty]

DESCRIPTION
  Return the live realtime snapshot via GET /api/realtime/:websiteId, including recent
  events, active countries, referrers, URLs, totals, and short-term series (last 30 minutes).
  Umami always returns realtime series and event timestamps in UTC.

OPTIONS
  --site <SITE>        REQUIRED. Website, link, or pixel UUID, domain, slug, or exact name
  --timezone <TZ>      Accepted for compatibility (validated, though Umami returns UTC)
  --param KEY=VALUE    Repeatable Umami filter
  --timeout <MS>       HTTP timeout in milliseconds (default: 30000)
  --pretty             Pretty-print JSON output

EXAMPLES
  umami realtime --site example.com
`,pageviews:`USAGE
  umami pageviews --site <SITE> [--unit <UNIT>] [--period <PERIOD> | --start <VAL> --end <VAL>]
                  [--timezone <TZ>] [--compare prev|yoy] [--param KEY=VALUE]... [--timeout <MS>] [--pretty]

DESCRIPTION
  Return pageviews and sessions as time-bucketed series via GET /api/websites/:websiteId/pageviews.
  If --unit is omitted, granularity is auto-selected (minute <= 60m, hour <= 48h, day <= 6mo,
  month <= 24mo, year > 24mo). If an explicit --unit exceeds Umami's server ceiling (minute > 60m,
  hour > 30d, day > 7 calendar months), it is promoted and "requestedUnit" is included in output.

OPTIONS
  --site <SITE>        REQUIRED. Website, link, or pixel UUID, domain, slug, or exact name
  --unit <UNIT>        Bucket size: ${Q.join(", ")} (auto-selected if omitted)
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
  --site <SITE>        REQUIRED. Website, link, or pixel UUID, domain, slug, or exact name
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
  --site <SITE>        REQUIRED. Website, link, or pixel UUID, domain, slug, or exact name
  --series             Fetch time series of custom events (cannot combine with --stats)
  --stats              Fetch aggregate custom event statistics (cannot combine with --series)
  --unit <UNIT>        Time bucket for --series: ${Q.join(", ")} (auto-selected if omitted)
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
  --site <SITE>        REQUIRED. Website, link, or pixel UUID, domain, slug, or exact name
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
  --site <SITE>        REQUIRED. Website, link, or pixel UUID, domain, slug, or exact name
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
  ${fe.join(", ")}

OPTIONS
  --site <SITE>        REQUIRED. Website, link, or pixel UUID, domain, slug, or exact name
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
  --site <SITE>          REQUIRED. Website, link, or pixel UUID, domain, slug, or exact name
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
  --site <SITE>        REQUIRED. Website, link, or pixel UUID, domain, slug, or exact name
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
  --site <SITE>           REQUIRED. Website, link, or pixel UUID, domain, slug, or exact name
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
  --site <SITE>           REQUIRED. Website, link, or pixel UUID, domain, slug, or exact name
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
  umami performance --site <SITE> [--chart | --type <${ie.join("|")}>]
                    [--metric <${ce.join("|")}>] [--unit <UNIT>] [--limit <N>]
                    [--period <PERIOD> | --start <VAL> --end <VAL>] [--timezone <TZ>]
                    [--param KEY=VALUE]... [--timeout <MS>] [--pretty]

DESCRIPTION
  Inspect Core Web Vitals and browser performance metrics (LCP, INP, CLS, FCP, TTFB):
    Default:         Aggregate Web Vitals summary (GET /api/websites/:websiteId/performance/stats)
    --chart:         Performance time series (GET /api/websites/:websiteId/performance/chart)
    --type <TYPE>:   Performance grouped by ${ie.join(", ")} (GET /api/websites/:websiteId/performance/metrics)

OPTIONS
  --site <SITE>        REQUIRED. Website, link, or pixel UUID, domain, slug, or exact name
  --chart              Fetch performance time series
  --type <TYPE>        Group metrics by: ${ie.join(", ")}
  --metric <METRIC>    Specific Web Vital: ${ce.join(", ")}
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
               [--status <${pe.join("|")}>] [--release <VER>] [--environment <ENV>]
               [--browser <NAME>] [--url-path <PATH>] [--search <TEXT>] [--limit <1..100>] [--page <N>]
               [--period <PERIOD> | --start <VAL> --end <VAL>] [--timezone <TZ>] [--timeout <MS>] [--pretty]

DESCRIPTION
  Inspect tracked client JavaScript errors in Umami v3:
    Default:                   Paginated error issues (GET /api/websites/:websiteId/errors)
    --stats:                   Error volume and issue counts (GET /api/websites/:websiteId/errors/stats)
    --values <FIELD>:          Distinct values for ${le.join(", ")}
    --issue <ISSUE_ID>:        Single error issue detail + stats, occurrences (--events), or field values (--values)

OPTIONS
  --site <SITE>          REQUIRED. Website, link, or pixel UUID, domain, slug, or exact name
  --stats                Fetch aggregate error statistics
  --values <FIELD>       Return distinct values for: ${le.join(", ")}
  --issue <ISSUE_ID>     Inspect a specific error issue ID
  --events               With --issue: list individual error occurrences
  --status <STATUS>      Filter issues by status: ${pe.join(", ")}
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
  umami revenue --site <SITE> --currency <CODE> [--chart | --type <${ne.join("|")}> | --sessions]
                [--unit <UNIT>] [--compare prev|yoy] [--limit <N>] [--page <N>] [--search <TEXT>]
                [--period <PERIOD> | --start <VAL> --end <VAL>] [--timezone <TZ>]
                [--param KEY=VALUE]... [--timeout <MS>] [--pretty]

DESCRIPTION
  Inspect e-commerce and conversion revenue tracked in Umami v3:
    Default:        Aggregate revenue totals + comparison (GET /api/websites/:websiteId/revenue/stats)
    --chart:        Revenue time series (GET /api/websites/:websiteId/revenue/chart)
    --type <TYPE>:  Revenue grouped by ${ne.join(", ")} (GET /api/websites/:websiteId/revenue/metrics)
    --sessions:     Paginated visitor sessions with revenue (GET /api/websites/:websiteId/revenue/sessions)

OPTIONS
  --site <SITE>        REQUIRED. Website, link, or pixel UUID, domain, slug, or exact name
  --currency <CODE>    REQUIRED. 3-letter ISO currency code (e.g. USD, EUR, GBP, TRY)
  --chart              Fetch revenue time series
  --type <TYPE>        Group revenue by: ${ne.join(", ")}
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
  --site <SITE>        REQUIRED. Website, link, or pixel UUID, domain, slug, or exact name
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
  --site <SITE>        REQUIRED. Website, link, or pixel UUID, domain, slug, or exact name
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
  --site <SITE>     REQUIRED. Website, link, or pixel UUID, domain, slug, or exact name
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
    - <PATH> must start with "/api/" (or "/v1/" on Umami Cloud), contain no query/fragment/traversal ("..").
    - Account/auth/admin routes (/api/auth, /api/me/password, /api/me/api-keys, /api/2fa,
      /api/users, /api/admin) are blocked, and sensitive token fields are redacted.

OPTIONS
  <PATH>               REQUIRED positional. API path starting with /api/ or /v1/
  --site <SITE>        Optional website, link, or pixel to substitute into {websiteId} in <PATH>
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
`};var Ft=new Set(Ae),qt=new Set(fe),ut=new Set(j),Wt=new Set(ce),Ht=new Set(ie),jt=new Set(ne),Xt=new Set(pe),Jt=new Set(le),Bt=5000,Zt={help:{type:"boolean",short:"h"},timeout:{type:"string"},pretty:{type:"boolean"}},C={period:{type:"string"},start:{type:"string"},end:{type:"string"},timezone:{type:"string"}},M={param:{type:"string",multiple:!0}},x={site:{type:"string"}};function Ye(e,t){return`${t?JSON.stringify(e,null,2):JSON.stringify(e)}
`}function re(e,t){process.stdout.write(Ye(e,t))}function Qt(e,t,i){if(e instanceof c){let n={code:e.code,message:K(e.message,t)};if(e.details)n.details=e.details;return process.stderr.write(Ye({error:n},i)),e.exitCode}let r=e instanceof Error?e.message:String(e);return process.stderr.write(Ye({error:{code:"UNEXPECTED_ERROR",message:K(r,t)}},i)),ke}function se(e,t,i=!1){try{let r=Yt({args:e,options:{...Zt,...t},allowPositionals:i,strict:!0});return{values:r.values,positionals:r.positionals}}catch(r){let n=r instanceof Error?r.message:"Invalid CLI arguments.";throw new c(`${n} Run with --help for usage details.`,{code:"INVALID_ARGS"})}}function b(e,t){let i=e[t];return typeof i==="string"?i:void 0}function E(e,t){return e[t]===!0}function N(e,t){let i=e[t];if(Array.isArray(i))return i.filter((r)=>typeof r==="string");return typeof i==="string"?[i]:[]}function _(e,t,i={}){let r=b(e,t);if(r===void 0)return;let n=r.trim();if(!/^-?\d+$/.test(n))throw new c(`--${t} must be an integer, got '${r}'.`,{code:"INVALID_ARGS"});let a=Number.parseInt(n,10);if(!Number.isSafeInteger(a))throw new c(`--${t} is out of range.`,{code:"INVALID_ARGS"});if(i.min!==void 0&&a<i.min)throw new c(`--${t} must be at least ${i.min}.`,{code:"INVALID_ARGS"});if(i.max!==void 0&&a>i.max)throw new c(`--${t} must be at most ${i.max}.`,{code:"INVALID_ARGS"});return a}function Ue(e){return _(e,"timeout",{min:100,max:300000})??xe}function q(e,t){let i=e.trim();if(!i||/[/?#\\\s]/.test(i)||i==="."||i==="..")throw new c(`Invalid ${t} '${e}'.`,{code:"INVALID_ARGS"});return encodeURIComponent(i)}function te(e,t,i,r){let n=b(e,t);if(n===void 0)return;let a=n.trim();if(!i.has(a))throw new c(`Invalid --${t} '${n}'. Valid values: ${r.join(", ")}.`,{code:"INVALID_ARGS"});return a}function ei(e,t){if(e.length>0&&t!==void 0)throw new c("Use either repeatable --step or --steps <JSON>, not both.",{code:"INVALID_ARGS"});let i=[];if(t!==void 0){let r;try{r=JSON.parse(t)}catch{throw new c("--steps must be valid JSON (array of {type, value} step objects).",{code:"INVALID_ARGS"})}if(!Array.isArray(r))throw new c("--steps must be a JSON array of 2 to 8 step objects.",{code:"INVALID_ARGS"});i=r.map((n,a)=>{if(!P(n)||n.type!=="path"&&n.type!=="event"||typeof n.value!=="string"||!n.value.trim())throw new c(`Invalid step at index ${a} in --steps: expected {"type":"path"|"event","value":"..."}.`,{code:"INVALID_ARGS"});return{type:n.type,value:n.value.trim(),...n.filters!==void 0?{filters:n.filters}:{}}})}else i=e.map((r)=>{let n=r.indexOf(":"),a=n>0?r.slice(0,n).trim():"",s=n>0?r.slice(n+1).trim():"";if(a!=="path"&&a!=="event"||!s)throw new c(`Invalid --step '${r}'. Expected 'path:<URL_PATH>' or 'event:<EVENT_NAME>' (for example --step path:/pricing or --step event:signup).`,{code:"INVALID_ARGS"});return{type:a,value:s}});if(i.length<2||i.length>8)throw new c(`Ad-hoc funnels require between 2 and 8 steps (got ${i.length}).`,{code:"INVALID_ARGS"});return i}function Te(e){let t=b(e,"compare");if(t===void 0)return;if(t!=="prev"&&t!=="yoy")throw new c(`Invalid --compare '${t}'. Expected 'prev' or 'yoy'.`,{code:"INVALID_ARGS"});return t}function ti(e,t){return $e({period:b(e,"period"),start:b(e,"start"),end:b(e,"end"),timezone:b(e,"timezone")??t})}async function L(e){let t=ti(e.values,e.creds.timezone);if(t.period!=="all"||!e.site)return t;let i=await h({baseUrl:e.creds.url,apiKey:e.creds.key,path:`/api/websites/${e.site.id}/daterange`,timeoutMs:e.timeoutMs});if(P(i)){let n=typeof i.startDate==="string"?i.startDate:typeof i.mindate==="string"?i.mindate:void 0,a=typeof i.endDate==="string"?i.endDate:typeof i.maxdate==="string"?i.maxdate:void 0;if(n){let s=Date.parse(n);if(Number.isFinite(s)&&s>=0){let o=Date.now(),d=a?Date.parse(a):Number.NaN,u=Math.min(s,o),m=Number.isFinite(d)?Math.max(o,d):o;return{startAt:u,endAt:m,startIso:new Date(u).toISOString(),endIso:new Date(m).toISOString(),timezone:t.timezone,period:"all"}}}}return{...$e({period:"today",timezone:t.timezone}),period:"all"}}function R(e){return{startAt:e.startAt,endAt:e.endAt,timezone:e.timezone}}async function ii(e){if(process.stdin.isTTY)throw new c("--key-stdin requires piping the API key via stdin (for example: printf '%s' '<KEY>' | umami config set --url '<URL>' --key-stdin), or run 'umami config init' interactively.",{code:"INVALID_ARGS"});let t=Math.min(e,Bt),i=await new Promise((r,n)=>{let a=[],s=process.stdin,o=()=>{clearTimeout(d),s.removeListener("data",u),s.removeListener("end",m),s.removeListener("error",f),s.pause()},d=setTimeout(()=>{o(),n(new c(`Timed out waiting for API key on stdin after ${t}ms. Pipe the key and close stdin (for example: printf '%s' '<KEY>' | umami config set --url '<URL>' --key-stdin).`,{code:"STDIN_TIMEOUT"}))},t),u=(p)=>{a.push(typeof p==="string"?Buffer.from(p):p)},m=()=>{o(),r(Buffer.concat(a).toString("utf8").trim())},f=(p)=>{o(),n(new c(`Failed to read API key from stdin: ${p.message}`,{code:"STDIN_ERROR"}))};s.on("data",u),s.once("end",m),s.once("error",f),s.resume()});return B(i)}async function dt(e){let t=zt({input:process.stdin,output:process.stderr});return new Promise((i)=>{t.question(e,(r)=>{t.close(),i(r.trim())})})}async function ni(e){return process.stderr.write(e),new Promise((t,i)=>{let r=process.stdin,n=r.isRaw;if(r.isTTY&&typeof r.setRawMode==="function")r.setRawMode(!0);r.resume();let a="",s=()=>{if(r.removeListener("data",o),r.isTTY&&typeof r.setRawMode==="function")r.setRawMode(Boolean(n));r.pause()},o=(d)=>{let u=d.toString("utf8");for(let m of u){if(m==="\x03"){s(),process.stderr.write(`
`),i(new c("Interactive setup cancelled by user.",{code:"CANCELLED"}));return}if(m==="\r"||m===`
`){s(),process.stderr.write(`
`),t(a.trim());return}if(m===""||m==="\b"){if(a.length>0)a=a.slice(0,-1),process.stderr.write("\b \b");continue}if(m>=" ")a+=m,process.stderr.write("*")}};r.on("data",o)})}async function ze(e,t,i){let r=Date.now(),n=!1;try{let m=await h({baseUrl:e,apiKey:t,path:"/api/heartbeat",timeoutMs:i});n=P(m)?m.ok!==!1:!0}catch{n=!1}let a=Date.now()-r,s=Date.now(),o=await h({baseUrl:e,apiKey:t,path:"/api/websites",params:{page:1,pageSize:1,includeTeams:!0},timeoutMs:i}),d=Date.now()-s;if(!P(o)||!Array.isArray(o.data))throw new k(null,"Unexpected response shape from /api/websites during verification.","UNEXPECTED_RESPONSE");let u=me(o.count)??o.data.length;return{heartbeat:{ok:n,latencyMs:a},auth:{ok:!0,accessibleWebsites:u,latencyMs:d}}}function ri(e,t){if(!P(e))throw new k(null,`Unexpected response shape from /metrics/expanded: row ${t} is not an object.`,"UNEXPECTED_RESPONSE");let i={};for(let r of be){let n=me(e[r]);if(n===null)throw new k(null,`Unexpected response shape from /metrics/expanded: row ${t} has missing or non-numeric '${r}'.`,"UNEXPECTED_RESPONSE");i[r]=n}return{name:typeof e.name==="string"?e.name:String(e.name??e.x??""),...i,...ue(i)}}async function si(e,t){let i=e[0];if(!i||i==="--help"||i==="-h"){process.stdout.write(T.config);return}let r=e.slice(1);if(i==="status"){let{values:n}=se(r,{});if(E(n,"help")){process.stdout.write(T["config status"]);return}let a=Z();t.value=a.key,re({configured:Boolean(a.url&&a.key),url:a.url??null,urlSource:a.urlSource,keyConfigured:Boolean(a.key),keySource:a.keySource,timezone:a.timezone,timezoneSource:a.timezoneSource,configRoot:a.configRoot,configFile:a.configFile,fileExists:a.fileExists,fileError:a.fileError??null},E(n,"pretty"));return}if(i==="clear"){let{values:n}=se(r,{});if(E(n,"help")){process.stdout.write(T["config clear"]);return}let a=Xe();re({cleared:a.removed,filePath:a.filePath},E(n,"pretty"));return}if(i==="test"){let{values:n}=se(r,{});if(E(n,"help")){process.stdout.write(T["config test"]);return}let a=Ue(n),s=Z();t.value=s.key;let o=Ne(s),d=await ze(o.url,o.key,a);re({ok:!0,url:o.url,...d},E(n,"pretty"));return}if(i==="set"){let{values:n}=se(r,{url:{type:"string"},key:{type:"string"},"key-stdin":{type:"boolean"},timezone:{type:"string"},"skip-verify":{type:"boolean"}});if(E(n,"help")){process.stdout.write(T["config set"]);return}let a=b(n,"url"),s=b(n,"key"),o=E(n,"key-stdin"),d=b(n,"timezone"),u=E(n,"skip-verify"),m=Ue(n);if(s!==void 0&&o)throw new c("Use either --key-stdin or --key, not both.",{code:"INVALID_ARGS"});let f;if(o)f=await ii(m);else if(s!==void 0)f=B(s);let p=a!==void 0?J(a):void 0,l=d!==void 0?G(d):void 0;if(p===void 0&&f===void 0&&l===void 0)throw new c("Provide at least one of --url, --key-stdin, --key, or --timezone. Run 'umami config set --help' for examples.",{code:"MISSING_ARG"});let I=Z(),g=p??I.url,y=f??I.key;t.value=y;let v;if(!u&&g&&y)v=await ze(g,y,m);let S=De({url:p,key:f,timezone:l});re({saved:!0,filePath:S.filePath,url:S.saved.url??null,keyConfigured:S.saved.keyConfigured,timezone:S.saved.timezone??null,verified:Boolean(v),...v?{verification:v}:{}},E(n,"pretty"));return}if(i==="init"){let{values:n}=se(r,{"skip-verify":{type:"boolean"}});if(E(n,"help")){process.stdout.write(T["config init"]);return}if(!process.stdin.isTTY)throw new c("'umami config init' requires an interactive terminal. In non-interactive environments, run: printf '%s' '<API_KEY>' | umami config set --url '<URL>' --key-stdin",{code:"NON_INTERACTIVE"});let a=Ue(n),s=E(n,"skip-verify"),o=Z(),d=o.url?`Umami URL [${o.url}]: `:"Umami URL (for example https://analytics.example.com or https://api.umami.is/v1): ",u=await dt(d)||o.url||"",m=J(u),f=o.key?"Umami API key [leave blank to keep existing]: ":"Umami API key: ",p=await ni(f),l=p?B(p):o.key;if(!l)throw new c("Umami API key is required.",{code:"INVALID_KEY"});t.value=l;let I=`Default IANA timezone [${o.timezone}]: `,g=await dt(I),y=g?G(g):o.timezone,v;if(!s)v=await ze(m,l,a);let S=De({url:m,key:l,timezone:y});re({saved:!0,filePath:S.filePath,url:S.saved.url??null,keyConfigured:S.saved.keyConfigured,timezone:S.saved.timezone??null,verified:Boolean(v),...v?{verification:v}:{}},E(n,"pretty"));return}throw new c(`Unknown config subcommand '${i}'. Valid subcommands: status, init, set, test, clear.`,{code:"UNKNOWN_COMMAND"})}var ai={heartbeat:{help:T.heartbeat,options:{url:{type:"string"}},async run({values:e,timeoutMs:t,secretRef:i}){let r=b(e,"url"),n=Z(),a,s;if(r){if(a=J(r),n.url&&n.url===a)s=n.key}else{if(!n.url)throw new c("No Umami URL configured. Pass --url <URL>, set UMAMI_URL, or configure with 'umami config set'.",{code:"CONFIG_MISSING",exitCode:2});a=n.url,s=n.key}i.value=s;let o=Date.now(),d=await h({baseUrl:a,apiKey:s,path:"/api/heartbeat",timeoutMs:t}),u=Date.now()-o;return{ok:P(d)?d.ok!==!1:!0,url:a,latencyMs:u,response:d}}},websites:{help:T.websites,options:{...x,search:{type:"string"},"no-teams":{type:"boolean"}},requiresAuth:!0,async run({values:e,creds:t,timeoutMs:i}){let r=b(e,"site");if(r!==void 0)return{website:await oe({baseUrl:t.url,apiKey:t.key,identifier:r,websitesOnly:!0,timeoutMs:i})};let n=await Ie({baseUrl:t.url,apiKey:t.key,search:b(e,"search"),includeTeams:!E(e,"no-teams"),timeoutMs:i});return{count:n.length,websites:n}}},summary:{help:T.summary,options:{...x,...C,...M,"active-only":{type:"boolean"},compare:{type:"string"}},requiresAuth:!0,async run({values:e,creds:t,timeoutMs:i}){let r=b(e,"site"),n=E(e,"active-only"),a=r!==void 0,s=a?[w(await oe({baseUrl:t.url,apiKey:t.key,identifier:r,timeoutMs:i}))]:(await Ie({baseUrl:t.url,apiKey:t.key,includeTeams:!0,timeoutMs:i})).map(w);if(n){let S=await we(s,5,async(O)=>{try{let Y=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${O.id}/active`,timeoutMs:i});return{ok:!0,site:O,active:Ee(Y)}}catch(Y){if(a||!(Y instanceof k))throw Y;return{ok:!1,site:O,error:{code:Y.code,message:Y.message,status:Y.status}}}}),A=S.filter((O)=>O.ok).map((O)=>({site:O.site,active:O.active})),U=S.filter((O)=>!O.ok).map((O)=>({site:O.site,error:O.error}));if(s.length>0&&A.length===0&&U.length>0)throw new k(U[0].error.status,`All ${U.length} websites failed: ${U[0].error.message}`,U[0].error.code);let z=A.reduce((O,Y)=>O+Y.active,0);return{siteCount:A.length,...U.length>0?{failedCount:U.length}:{},totalActive:z,sites:A,...U.length>0?{errors:U}:{}}}let o=await L({values:e,creds:t,site:a?s[0]:void 0,timeoutMs:i}),d=Te(e)??"prev",u=D(N(e,"param")),m=await we(s,5,async(S)=>{try{let[A,U]=await Promise.all([h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${S.id}/stats`,params:{...R(o),compare:d,...u},timeoutMs:i}),h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${S.id}/active`,timeoutMs:i})]);return{ok:!0,site:S,active:Ee(U),stats:Ve(A)}}catch(A){if(a||!(A instanceof k))throw A;return{ok:!1,site:S,error:{code:A.code,message:A.message,status:A.status}}}}),f=m.filter((S)=>S.ok).map(({site:S,active:A,stats:U})=>({site:S,active:A,stats:U})),p=m.filter((S)=>!S.ok).map(({site:S,error:A})=>({site:S,error:A}));if(s.length>0&&f.length===0&&p.length>0)throw new k(p[0].error.status,`All ${p.length} websites failed: ${p[0].error.message}`,p[0].error.code);let l={pageviews:0,visitors:0,visits:0,bounces:0,totaltime:0},I={pageviews:0,visitors:0,visits:0,bounces:0,totaltime:0},g=0,y=!1;for(let S of f){g+=S.active;for(let A of be)if(l[A]+=S.stats[A],S.stats.comparison)y=!0,I[A]+=S.stats.comparison[A]}let v={...l,...ue(l),active:g,...y?{comparison:{...I,...ue(I)}}:{}};return{range:o,compare:d,siteCount:f.length,...p.length>0?{failedCount:p.length}:{},totals:v,sites:f,...p.length>0?{errors:p}:{}}}},stats:{help:T.stats,options:{...x,...C,...M,compare:{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:r}){let n=await L({values:e,creds:t,site:i,timeoutMs:r}),a=Te(e)??"prev",s=D(N(e,"param")),o=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/stats`,params:{...R(n),compare:a,...s},timeoutMs:r});return{site:w(i),range:n,compare:a,stats:Ve(o)}}},active:{help:T.active,options:{...x},requiresAuth:!0,requiresSite:!0,async run({creds:e,site:t,timeoutMs:i}){let r=await h({baseUrl:e.url,apiKey:e.key,path:`/api/websites/${t.id}/active`,timeoutMs:i});return{site:w(t),visitors:Ee(r)}}},realtime:{help:T.realtime,options:{...x,...M,timezone:{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:r}){let n=b(e,"timezone");if(n!==void 0)G(n);let a=D(N(e,"param")),s=await h({baseUrl:t.url,apiKey:t.key,path:`/api/realtime/${i.id}`,params:{...a},timeoutMs:r});return{site:w(i),timezone:"UTC",data:s}}},pageviews:{help:T.pageviews,options:{...x,...C,...M,unit:{type:"string"},compare:{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:r}){let n=await L({values:e,creds:t,site:i,timeoutMs:r}),{unit:a,requestedUnit:s}=ee(n.startAt,n.endAt,b(e,"unit")),o=Te(e),d=D(N(e,"param")),u=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/pageviews`,params:{...R(n),unit:a,compare:o,...d},timeoutMs:r});return{site:w(i),range:n,unit:a,...s?{requestedUnit:s}:{},...o?{compare:o}:{},data:u}}},metrics:{help:T.metrics,options:{...x,...C,...M,type:{type:"string"},expanded:{type:"boolean"},limit:{type:"string"},offset:{type:"string"},search:{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:r}){let n=b(e,"type")?.trim();if(!n)throw new c(`--type <TYPE> is required for 'metrics'. Valid types: ${Ae.join(", ")}.`,{code:"MISSING_ARG"});if(!Ft.has(n))throw new c(`Unsupported metric --type '${n}'. Valid types: ${Ae.join(", ")}.`,{code:"INVALID_ARGS"});let a=E(e,"expanded"),s=_(e,"limit",{min:1}),o=_(e,"offset",{min:0}),d=b(e,"search"),u=await L({values:e,creds:t,site:i,timeoutMs:r}),m=D(N(e,"param")),f=a?`/api/websites/${i.id}/metrics/expanded`:`/api/websites/${i.id}/metrics`,p=await h({baseUrl:t.url,apiKey:t.key,path:f,params:{...R(u),type:n,limit:s,offset:o,search:d,...m},timeoutMs:r});if(!Array.isArray(p))throw new k(null,`Unexpected response shape from ${f}: expected a JSON array.`,"UNEXPECTED_RESPONSE");let l=a?p.map((I,g)=>ri(I,g)):p;return{site:w(i),range:u,type:n,expanded:a,count:l.length,rows:l}}},events:{help:T.events,options:{...x,...C,...M,series:{type:"boolean"},stats:{type:"boolean"},unit:{type:"string"},limit:{type:"string"},page:{type:"string"},search:{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:r}){let n=E(e,"series"),a=E(e,"stats");if(n&&a)throw new c("Use either --series or --stats, not both.",{code:"INVALID_ARGS"});let s=await L({values:e,creds:t,site:i,timeoutMs:r}),o=D(N(e,"param"));if(n){let{unit:p,requestedUnit:l}=ee(s.startAt,s.endAt,b(e,"unit")),I=_(e,"limit",{min:1}),g=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/events/series`,params:{...R(s),unit:p,limit:I,...o},timeoutMs:r});return{site:w(i),range:s,mode:"series",unit:p,...l?{requestedUnit:l}:{},data:g}}if(a){let p=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/events/stats`,params:{...R(s),...o},timeoutMs:r});return{site:w(i),range:s,mode:"stats",data:p}}let d=_(e,"limit",{min:1})??20,u=_(e,"page",{min:1})??1,m=b(e,"search"),f=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/events`,params:{...R(s),page:u,pageSize:d,search:m,...o},timeoutMs:r});return{site:w(i),range:s,mode:"list",data:f}}},sessions:{help:T.sessions,options:{...x,...C,...M,id:{type:"string"},activity:{type:"boolean"},properties:{type:"boolean"},stats:{type:"boolean"},weekly:{type:"boolean"},limit:{type:"string"},page:{type:"string"},search:{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:r}){let n=b(e,"id"),a=E(e,"activity"),s=E(e,"properties"),o=E(e,"stats"),d=E(e,"weekly");if([n!==void 0,o,d].filter(Boolean).length>1)throw new c("Combine at most one of --id, --stats, or --weekly.",{code:"INVALID_ARGS"});if((a||s)&&n===void 0)throw new c("--activity and --properties require --id <SESSION_ID>.",{code:"INVALID_ARGS"});if(a&&s)throw new c("Use either --activity or --properties with --id, not both.",{code:"INVALID_ARGS"});if(n!==void 0){let y=q(n,"--id");if(s){let S=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/sessions/${y}/properties`,timeoutMs:r});return{site:w(i),sessionId:n.trim(),mode:"properties",data:S}}if(a){let S=await L({values:e,creds:t,site:i,timeoutMs:r}),A=D(N(e,"param")),U=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/sessions/${y}/activity`,params:{startAt:S.startAt,endAt:S.endAt,...A},timeoutMs:r});return{site:w(i),sessionId:n.trim(),range:S,mode:"activity",data:U}}let v=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/sessions/${y}`,timeoutMs:r});return{site:w(i),sessionId:n.trim(),mode:"detail",session:v}}let m=await L({values:e,creds:t,site:i,timeoutMs:r}),f=D(N(e,"param"));if(o){let y=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/sessions/stats`,params:{startAt:m.startAt,endAt:m.endAt,...f},timeoutMs:r});return{site:w(i),range:m,mode:"stats",data:y}}if(d){let y=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/sessions/weekly`,params:{...R(m),...f},timeoutMs:r});return{site:w(i),range:m,mode:"weekly",data:y}}let p=_(e,"limit",{min:1})??20,l=_(e,"page",{min:1})??1,I=b(e,"search"),g=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/sessions`,params:{...R(m),page:l,pageSize:p,search:I,...f},timeoutMs:r});return{site:w(i),range:m,mode:"list",data:g}}},links:{help:T.links,options:{search:{type:"string"},id:{type:"string"},"no-teams":{type:"boolean"}},requiresAuth:!0,async run({values:e,creds:t,timeoutMs:i}){let r=b(e,"id");if(r!==void 0){let a=q(r,"--id"),s=await h({baseUrl:t.url,apiKey:t.key,path:`/api/links/${a}`,timeoutMs:i});if(!P(s)||typeof s.id!=="string")throw new c(`Link '${r.trim()}' not found.`,{code:"NOT_FOUND"});return{link:s}}let n=await _e({baseUrl:t.url,apiKey:t.key,search:b(e,"search"),includeTeams:!E(e,"no-teams"),timeoutMs:i});return{count:n.length,links:n}}},pixels:{help:T.pixels,options:{search:{type:"string"},id:{type:"string"},"no-teams":{type:"boolean"}},requiresAuth:!0,async run({values:e,creds:t,timeoutMs:i}){let r=b(e,"id");if(r!==void 0){let a=q(r,"--id"),s=await h({baseUrl:t.url,apiKey:t.key,path:`/api/pixels/${a}`,timeoutMs:i});if(!P(s)||typeof s.id!=="string")throw new c(`Pixel '${r.trim()}' not found.`,{code:"NOT_FOUND"});return{pixel:s}}let n=await Ce({baseUrl:t.url,apiKey:t.key,search:b(e,"search"),includeTeams:!E(e,"no-teams"),timeoutMs:i});return{count:n.length,pixels:n}}},teams:{help:T.teams,options:{id:{type:"string"},members:{type:"boolean"}},requiresAuth:!0,async run({values:e,creds:t,timeoutMs:i}){let r=b(e,"id"),n=E(e,"members");if(n&&r===void 0)throw new c("--members requires --id <TEAM_ID>.",{code:"INVALID_ARGS"});if(r!==void 0){let s=q(r,"--id"),o=await h({baseUrl:t.url,apiKey:t.key,path:`/api/teams/${s}`,timeoutMs:i});if(!P(o)||typeof o.id!=="string")throw new c(`Team '${r.trim()}' not found.`,{code:"NOT_FOUND"});if(!n)return{team:o};let d=await H({baseUrl:t.url,apiKey:t.key,path:`/api/teams/${s}/users`,parseItem:(u)=>{if(!P(u))return null;let m=typeof u.id==="string"?u.id:typeof u.userId==="string"?u.userId:null;return m?{...u,id:m}:null},timeoutMs:i});return{team:o,memberCount:d.length,members:d}}let a=await Oe({baseUrl:t.url,apiKey:t.key,timeoutMs:i});return{count:a.length,teams:a}}},boards:{help:T.boards,options:{search:{type:"string"},id:{type:"string"},dashboard:{type:"boolean"},"no-teams":{type:"boolean"}},requiresAuth:!0,async run({values:e,creds:t,timeoutMs:i}){let r=b(e,"id"),n=E(e,"dashboard");if(r!==void 0&&n)throw new c("Use either --id or --dashboard, not both.",{code:"INVALID_ARGS"});if(n)return{board:await h({baseUrl:t.url,apiKey:t.key,path:"/api/dashboard",timeoutMs:i})};if(r!==void 0){let s=q(r,"--id"),o=await h({baseUrl:t.url,apiKey:t.key,path:`/api/boards/${s}`,timeoutMs:i});if(!P(o)||typeof o.id!=="string")throw new c(`Board '${r.trim()}' not found.`,{code:"NOT_FOUND"});return{board:o}}let a=await rt({baseUrl:t.url,apiKey:t.key,search:b(e,"search"),includeTeams:!E(e,"no-teams"),timeoutMs:i});return{count:a.length,boards:a}}},retention:{help:T.retention,options:{...x,...C,...M},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:r}){let n=await L({values:e,creds:t,site:i,timeoutMs:r}),a=D(N(e,"param")),s=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/retention`,params:{...R(n),...a},timeoutMs:r});return{site:w(i),range:n,data:s}}},breakdown:{help:T.breakdown,options:{...x,...C,...M,fields:{type:"string",multiple:!0}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:r}){let n=N(e,"fields").flatMap((u)=>u.split(",")).map((u)=>u.trim()).filter(Boolean),a=Array.from(new Set(n));if(a.length===0)throw new c(`--fields <DIM1,DIM2,...> is required for 'breakdown'. Valid dimensions: ${fe.join(", ")}.`,{code:"MISSING_ARG"});for(let u of a)if(!qt.has(u))throw new c(`Unsupported breakdown field '${u}'. Valid dimensions: ${fe.join(", ")}.`,{code:"INVALID_ARGS"});let s=await L({values:e,creds:t,site:i,timeoutMs:r}),o=D(N(e,"param")),d=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/breakdown`,params:{...R(s),fields:JSON.stringify(a),...o},timeoutMs:r});return{site:w(i),range:s,fields:a,data:d}}},journeys:{help:T.journeys,options:{...x,...C,...M,steps:{type:"string"},"start-step":{type:"string"},"end-step":{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:r}){let n=_(e,"steps",{min:2,max:7})??3,a=b(e,"start-step")?.trim()||void 0,s=b(e,"end-step")?.trim()||void 0,o=await L({values:e,creds:t,site:i,timeoutMs:r}),d=D(N(e,"param")),u=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/journeys`,params:{...R(o),steps:n,startStep:a,endStep:s,...d},timeoutMs:r});return{site:w(i),range:o,steps:n,...a?{startStep:a}:{},...s?{endStep:s}:{},data:u}}},attribution:{help:T.attribution,options:{...x,...C,...M,type:{type:"string"},step:{type:"string"},model:{type:"string"},currency:{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:r}){let n=b(e,"type")?.trim();if(n!=="path"&&n!=="event")throw new c("--type <path|event> is required for 'attribution'.",{code:n?"INVALID_ARGS":"MISSING_ARG"});let a=b(e,"step")?.trim();if(!a)throw new c("--step <TARGET> is required for 'attribution'.",{code:"MISSING_ARG"});let s=b(e,"model")?.trim()??"first-click";if(s!=="first-click"&&s!=="last-click")throw new c("Invalid --model. Expected 'first-click' or 'last-click'.",{code:"INVALID_ARGS"});let o=b(e,"currency")?.trim().toUpperCase()||void 0,d=await L({values:e,creds:t,site:i,timeoutMs:r}),u=D(N(e,"param")),m=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/attribution`,params:{...R(d),model:s,type:n,step:a,currency:o,...u},timeoutMs:r});return{site:w(i),range:d,model:s,type:n,step:a,...o?{currency:o}:{},data:m}}},goals:{help:T.goals,options:{...x,...C,...M,id:{type:"string"},stats:{type:"boolean"},summary:{type:"boolean"},chart:{type:"boolean"},breakdown:{type:"string"},definition:{type:"boolean"},type:{type:"string"},value:{type:"string"},search:{type:"string"},unit:{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:r}){let n=b(e,"id"),a=b(e,"type")?.trim(),s=b(e,"value")?.trim(),o=E(e,"stats"),d=E(e,"summary"),u=E(e,"chart"),m=te(e,"breakdown",ut,j),f=E(e,"definition");if(n!==void 0){if(a!==void 0||s!==void 0)throw new c("Do not combine --id with ad-hoc --type/--value.",{code:"INVALID_ARGS"});if([o,d,u,m!==void 0,f].filter(Boolean).length>1)throw new c("Combine at most one of --stats, --summary, --chart, --breakdown, or --definition with --id.",{code:"INVALID_ARGS"});let I=q(n,"--id"),g=n.trim();if(f){let U=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/goals/${I}`,timeoutMs:r});return{site:w(i),goalId:g,mode:"definition",goal:U}}let y=await L({values:e,creds:t,site:i,timeoutMs:r}),v=D(N(e,"param"));if(m!==void 0){let U=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/goals/${I}/breakdown`,params:{...R(y),field:m,...v},timeoutMs:r});return{site:w(i),goalId:g,range:y,mode:"breakdown",field:m,data:U}}if(u){let{unit:U,requestedUnit:z}=ee(y.startAt,y.endAt,b(e,"unit")),O=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/goals/${I}/chart`,params:{...R(y),unit:U,...v},timeoutMs:r});return{site:w(i),goalId:g,range:y,mode:"chart",unit:U,...z?{requestedUnit:z}:{},data:O}}let S=d?"summary":"stats",A=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/goals/${I}/${S}`,params:{...R(y),...v},timeoutMs:r});return{site:w(i),goalId:g,range:y,mode:S,data:A}}if(o||d||u||m!==void 0||f)throw new c("--stats, --summary, --chart, --breakdown, and --definition require --id <GOAL_ID>.",{code:"INVALID_ARGS"});if(a!==void 0||s!==void 0){if(a!=="path"&&a!=="event"||!s)throw new c("Ad-hoc goal queries require both --type <path|event> and --value <TARGET>.",{code:"INVALID_ARGS"});let l=await L({values:e,creds:t,site:i,timeoutMs:r}),I=D(N(e,"param")),g=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/goals/stats`,params:{...R(l),type:a,value:s,...I},timeoutMs:r});return{site:w(i),range:l,mode:"adhoc-stats",type:a,value:s,data:g}}let p=await H({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/goals`,params:{search:b(e,"search")},parseItem:(l)=>P(l)&&typeof l.id==="string"?l:null,timeoutMs:r});return{site:w(i),count:p.length,goals:p}}},funnels:{help:T.funnels,options:{...x,...C,...M,id:{type:"string"},stats:{type:"boolean"},chart:{type:"boolean"},times:{type:"boolean"},breakdown:{type:"string"},definition:{type:"boolean"},step:{type:"string",multiple:!0},steps:{type:"string"},window:{type:"string"},strict:{type:"boolean"},search:{type:"string"},unit:{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:r}){let n=b(e,"id"),a=N(e,"step"),s=b(e,"steps"),o=E(e,"stats"),d=E(e,"chart"),u=E(e,"times"),m=te(e,"breakdown",ut,j),f=E(e,"definition");if(n!==void 0){if(a.length>0||s!==void 0)throw new c("Do not combine --id with ad-hoc --step/--steps.",{code:"INVALID_ARGS"});if([o,d,u,m!==void 0,f].filter(Boolean).length>1)throw new c("Combine at most one of --stats, --chart, --times, --breakdown, or --definition with --id.",{code:"INVALID_ARGS"});let I=q(n,"--id"),g=n.trim();if(f){let U=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/funnels/${I}`,timeoutMs:r});return{site:w(i),funnelId:g,mode:"definition",funnel:U}}let y=await L({values:e,creds:t,site:i,timeoutMs:r}),v=D(N(e,"param"));if(m!==void 0){let U=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/funnels/${I}/breakdown`,params:{...R(y),field:m,...v},timeoutMs:r});return{site:w(i),funnelId:g,range:y,mode:"breakdown",field:m,data:U}}if(d){let{unit:U,requestedUnit:z}=ee(y.startAt,y.endAt,b(e,"unit")),O=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/funnels/${I}/chart`,params:{...R(y),unit:U,...v},timeoutMs:r});return{site:w(i),funnelId:g,range:y,mode:"chart",unit:U,...z?{requestedUnit:z}:{},data:O}}let S=u?"times":"stats",A=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/funnels/${I}/${S}`,params:{...R(y),...v},timeoutMs:r});return{site:w(i),funnelId:g,range:y,mode:S,data:A}}if(o||d||u||m!==void 0||f)throw new c("--stats, --chart, --times, --breakdown, and --definition require --id <FUNNEL_ID>.",{code:"INVALID_ARGS"});if(a.length>0||s!==void 0){let l=ei(a,s),I=_(e,"window",{min:1})??60,g=E(e,"strict"),y=await L({values:e,creds:t,site:i,timeoutMs:r}),v=D(N(e,"param")),S=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/funnels/stats`,params:{...R(y),window:I,...g?{strict:"true"}:{},steps:JSON.stringify(l),...v},timeoutMs:r});return{site:w(i),range:y,mode:"adhoc-stats",window:I,...g?{strict:!0}:{},steps:l,data:S}}let p=await H({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/funnels`,params:{search:b(e,"search")},parseItem:(l)=>P(l)&&typeof l.id==="string"?l:null,timeoutMs:r});return{site:w(i),count:p.length,funnels:p}}},performance:{help:T.performance,options:{...x,...C,...M,chart:{type:"boolean"},type:{type:"string"},metric:{type:"string"},unit:{type:"string"},limit:{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:r}){let n=E(e,"chart"),a=te(e,"type",Ht,ie),s=te(e,"metric",Wt,ce);if(n&&a!==void 0)throw new c("Use either --chart or --type, not both.",{code:"INVALID_ARGS"});let o=await L({values:e,creds:t,site:i,timeoutMs:r}),d=D(N(e,"param"));if(n){let{unit:m,requestedUnit:f}=ee(o.startAt,o.endAt,b(e,"unit")),p=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/performance/chart`,params:{...R(o),unit:m,metric:s,...d},timeoutMs:r});return{site:w(i),range:o,mode:"chart",unit:m,...f?{requestedUnit:f}:{},...s?{metric:s}:{},data:p}}if(a!==void 0){let m=_(e,"limit",{min:1,max:500}),f=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/performance/metrics`,params:{...R(o),type:a,metric:s,limit:m,...d},timeoutMs:r});return{site:w(i),range:o,mode:"metrics",type:a,...s?{metric:s}:{},data:f}}let u=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/performance/stats`,params:{...R(o),...d},timeoutMs:r});return{site:w(i),range:o,mode:"stats",data:u}}},errors:{help:T.errors,options:{...x,...C,...M,stats:{type:"boolean"},values:{type:"string"},issue:{type:"string"},events:{type:"boolean"},status:{type:"string"},release:{type:"string"},environment:{type:"string"},browser:{type:"string"},"url-path":{type:"string"},search:{type:"string"},limit:{type:"string"},page:{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:r}){let n=E(e,"stats"),a=te(e,"values",Jt,le),s=b(e,"issue"),o=E(e,"events"),d=te(e,"status",Xt,pe);if(n&&(a!==void 0||s!==void 0||o))throw new c("Do not combine --stats with --values, --issue, or --events.",{code:"INVALID_ARGS"});if(o&&s===void 0)throw new c("--events requires --issue <ISSUE_ID>.",{code:"INVALID_ARGS"});if(o&&a!==void 0)throw new c("Use either --events or --values with --issue, not both.",{code:"INVALID_ARGS"});let u=await L({values:e,creds:t,site:i,timeoutMs:r}),m=D(N(e,"param")),f={startAt:u.startAt,endAt:u.endAt,status:d,release:b(e,"release"),environment:b(e,"environment"),browser:b(e,"browser"),urlPath:b(e,"url-path")},p=b(e,"search");if(n){let y=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/errors/stats`,params:{...f,search:p,...m},timeoutMs:r});return{site:w(i),range:u,mode:"stats",data:y}}if(s!==void 0){let y=q(s,"--issue"),v=s.trim();if(a!==void 0){let A=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/errors/${y}/values`,params:{...f,type:a,value:p,...m},timeoutMs:r});return{site:w(i),issueId:v,range:u,mode:"issue-values",type:a,data:A}}if(o){let A=_(e,"limit",{min:1,max:100})??25,U=_(e,"page",{min:1})??1,z=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/errors/${y}/events`,params:{...f,search:p,page:U,pageSize:A,...m},timeoutMs:r});return{site:w(i),issueId:v,range:u,mode:"issue-events",data:z}}let S=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/errors/${y}`,params:{...f,search:p,...m},timeoutMs:r});return{site:w(i),issueId:v,range:u,mode:"issue-detail",issue:S}}if(a!==void 0){let y=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/errors/values`,params:{...f,type:a,value:p,...m},timeoutMs:r});return{site:w(i),range:u,mode:"values",type:a,data:y}}let l=_(e,"limit",{min:1,max:100})??25,I=_(e,"page",{min:1})??1,g=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/errors`,params:{...f,search:p,page:I,pageSize:l,...m},timeoutMs:r});return{site:w(i),range:u,mode:"list",data:g}}},revenue:{help:T.revenue,options:{...x,...C,...M,currency:{type:"string"},chart:{type:"boolean"},type:{type:"string"},sessions:{type:"boolean"},unit:{type:"string"},compare:{type:"string"},limit:{type:"string"},page:{type:"string"},search:{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:r}){let n=b(e,"currency")?.trim().toUpperCase();if(!n)throw new c("--currency <CODE> is required for 'revenue' (for example --currency USD or --currency EUR).",{code:"MISSING_ARG"});let a=E(e,"chart"),s=te(e,"type",jt,ne),o=E(e,"sessions");if([a,s!==void 0,o].filter(Boolean).length>1)throw new c("Combine at most one of --chart, --type, or --sessions.",{code:"INVALID_ARGS"});let u=await L({values:e,creds:t,site:i,timeoutMs:r}),m=D(N(e,"param"));if(a){let{unit:l,requestedUnit:I}=ee(u.startAt,u.endAt,b(e,"unit")),g=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/revenue/chart`,params:{...R(u),currency:n,unit:l,...m},timeoutMs:r});return{site:w(i),range:u,currency:n,mode:"chart",unit:l,...I?{requestedUnit:I}:{},data:g}}if(s!==void 0){let l=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/revenue/metrics`,params:{...R(u),currency:n,type:s,...m},timeoutMs:r});return{site:w(i),range:u,currency:n,mode:"metrics",type:s,data:l}}if(o){let l=_(e,"limit",{min:1})??20,I=_(e,"page",{min:1})??1,g=b(e,"search"),y=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/revenue/sessions`,params:{...R(u),currency:n,page:I,pageSize:l,search:g,...m},timeoutMs:r});return{site:w(i),range:u,currency:n,mode:"sessions",data:y}}let f=Te(e)??"prev",p=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/revenue/stats`,params:{...R(u),currency:n,compare:f,...m},timeoutMs:r});return{site:w(i),range:u,currency:n,compare:f,mode:"stats",data:p}}},"event-data":{help:T["event-data"],options:{...x,...C,...M,id:{type:"string"},stats:{type:"boolean"},properties:{type:"boolean"},fields:{type:"boolean"},events:{type:"boolean"},values:{type:"boolean"},property:{type:"string"},event:{type:"string"},limit:{type:"string"},page:{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:r}){let n=b(e,"id"),a=E(e,"stats"),s=E(e,"properties"),o=E(e,"fields"),d=E(e,"events"),u=E(e,"values");if([n!==void 0,a,s,o,d,u].filter(Boolean).length>1)throw new c("Combine at most one of --id, --stats, --properties, --fields, --events, or --values.",{code:"INVALID_ARGS"});if(n!==void 0){let A=q(n,"--id"),U=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/event-data/${A}`,timeoutMs:r});return{site:w(i),eventId:n.trim(),mode:"detail",data:U}}let f=await L({values:e,creds:t,site:i,timeoutMs:r}),p=D(N(e,"param")),l=b(e,"event")?.trim()||void 0,I=b(e,"property")?.trim()||void 0,g={startAt:f.startAt,endAt:f.endAt};if(u){if(!I)throw new c("--property <NAME> is required with --values.",{code:"MISSING_ARG"});let A=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/event-data/values`,params:{...g,propertyName:I,eventName:l,...p},timeoutMs:r});return{site:w(i),range:f,mode:"values",property:I,...l?{event:l}:{},data:A}}if(o){let A=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/event-data/fields`,params:{...g,eventName:l,...p},timeoutMs:r});return{site:w(i),range:f,mode:"fields",...l?{event:l}:{},data:A}}if(d){let A=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/event-data/events`,params:{...g,event:l,...p},timeoutMs:r});return{site:w(i),range:f,mode:"events",...l?{event:l}:{},data:A}}if(s){let A=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/event-data/properties`,params:{...g,...p},timeoutMs:r});return{site:w(i),range:f,mode:"properties",data:A}}if(a){let A=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/event-data/stats`,params:{...g,...p},timeoutMs:r});return{site:w(i),range:f,mode:"stats",data:A}}let y=_(e,"limit",{min:1})??20,v=_(e,"page",{min:1})??1,S=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/event-data`,params:{...g,page:v,pageSize:y,...p},timeoutMs:r});return{site:w(i),range:f,mode:"list",data:S}}},"session-data":{help:T["session-data"],options:{...x,...C,...M,properties:{type:"boolean"},values:{type:"boolean"},stats:{type:"boolean"},property:{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:r}){let n=E(e,"properties"),a=E(e,"values"),s=E(e,"stats");if([n,a,s].filter(Boolean).length>1)throw new c("Combine at most one of --properties, --values, or --stats.",{code:"INVALID_ARGS"});let d=b(e,"property")?.trim()||void 0,u=await L({values:e,creds:t,site:i,timeoutMs:r}),m=D(N(e,"param")),f={startAt:u.startAt,endAt:u.endAt};if(s){if(!d)throw new c("--property <NAME> is required with --stats.",{code:"MISSING_ARG"});let l=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/session-data/stats`,params:{...R(u),propertyName:d,...m},timeoutMs:r});return{site:w(i),range:u,mode:"stats",property:d,data:l}}if(a){let l=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/session-data/values`,params:{...f,propertyName:d,...m},timeoutMs:r});return{site:w(i),range:u,mode:"values",...d?{property:d}:{},data:l}}let p=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/session-data/properties`,params:{...f,propertyName:d,...m},timeoutMs:r});return{site:w(i),range:u,mode:"properties",...d?{property:d}:{},data:p}}},daterange:{help:T.daterange,options:{...x},requiresAuth:!0,requiresSite:!0,async run({creds:e,site:t,timeoutMs:i}){let r=await h({baseUrl:e.url,apiKey:e.key,path:`/api/websites/${t.id}/daterange`,timeoutMs:i});return{site:w(t),data:r}}},raw:{help:T.raw,options:{...x,...C,...M},allowPositionals:!0,requiresAuth:!0,async run({values:e,positionals:t,creds:i,timeoutMs:r}){if(t.length!==1)throw new c("Expected exactly one positional API path starting with '/api/' or '/v1/' (for example: umami raw /api/websites/{websiteId}/annotations --site example.com --period 30d).",{code:"INVALID_ARGS"});let n=t[0],a=b(e,"site"),s;if(n.includes("{websiteId}")){if(!a)throw new c("Path contains '{websiteId}' placeholder; pass --site <SITE> to resolve it automatically.",{code:"MISSING_ARG"});let f=await oe({baseUrl:i.url,apiKey:i.key,identifier:a,timeoutMs:r});s=w(f),n=n.replaceAll("{websiteId}",f.id)}else if(a)throw new c("--site on 'raw' is only used to replace '{websiteId}' in <PATH> (for example /api/websites/{websiteId}/retention).",{code:"INVALID_ARGS"});let o={},d=b(e,"period")!==void 0||b(e,"start")!==void 0||b(e,"end")!==void 0,u;if(d)u=await L({values:e,creds:i,site:s,timeoutMs:r}),Object.assign(o,R(u));else if(b(e,"timezone")!==void 0)o.timezone=G(b(e,"timezone"));Object.assign(o,D(N(e,"param"),{raw:!0}));let m=await h({baseUrl:i.url,apiKey:i.key,path:n,params:o,timeoutMs:r});return{path:n,...s?{site:s}:{},...u?{range:u}:{},data:m}}}};function oi(e){if(e.length===0){process.stdout.write(Ke);return}if(e[0]==="--help"||e[0]==="-h"){process.stdout.write(T.help);return}let t=e.slice(0,2).join(" ");if(T[t]){process.stdout.write(T[t]);return}let i=e[0];if(T[i]){process.stdout.write(T[i]);return}throw new c(`Unknown help topic '${e.join(" ")}'. Run 'umami --help' to list all commands.`,{code:"UNKNOWN_COMMAND"})}async function mi(e,t){let i=e[0],r=e.slice(1);if(!i||i==="--help"||i==="-h")return process.stdout.write(Ke),X;if(i==="--version"||i==="-v")return process.stdout.write(`umami ${Ge}
`),X;if(i==="help")return oi(r),X;if(i==="config")return await si(r,t),X;let n=ai[i];if(!n)throw new c(`Unknown command '${i}'. Run 'umami --help' to see available commands.`,{code:"UNKNOWN_COMMAND"});let{values:a,positionals:s}=se(r,n.options,n.allowPositionals);if(E(a,"help"))return process.stdout.write(n.help),X;let o=Ue(a),d=E(a,"pretty"),u,m,f;if(n.requiresAuth)u=Z(),t.value=u.key,m=Ne(u);if(n.requiresSite){let l=b(a,"site")?.trim();if(!l)throw new c(`--site <SITE> is required for '${i}'. Run 'umami websites' to list available sites.`,{code:"MISSING_ARG"});f=await oe({baseUrl:m.url,apiKey:m.key,identifier:l,timeoutMs:o})}let p=await n.run({values:a,positionals:s,timeoutMs:o,pretty:d,config:u,creds:m,site:f,secretRef:t});return re(p,d),X}var ct={},ui=process.argv.slice(2).includes("--pretty");try{let e=await mi(process.argv.slice(2),ct);process.exit(e)}catch(e){let t=Qt(e,ct.value,ui);process.exit(t)}
