#!/usr/bin/env node
import{createInterface as Wt}from"node:readline";import{parseArgs as jt}from"node:util";var ge={name:"@zaherg/umami-skill",version:"0.2.0",description:"Read-only CLI and AI agent skill for Umami v3 analytics (self-hosted and Umami Cloud).",type:"module",packageManager:"bun@1.4.5",engines:{node:">=20"},bin:{umami:"skills/umami/bin/umami.mjs"},files:["skills/umami","src","README.md"],repository:{type:"git",url:"https://github.com/zaherg/umami-skill.git"},scripts:{build:"bun build --target=node --minify --banner '#!/usr/bin/env node' src/cli.ts --outfile skills/umami/bin/umami.mjs && chmod +x skills/umami/bin/umami.mjs",dev:"bun run src/cli.ts",prepack:"bun run build",test:"bun run build && bun test tests/*.test.ts"}};import{chmodSync as He,existsSync as We,mkdirSync as It,readFileSync as Et,renameSync as At,rmdirSync as St,statSync as Tt,unlinkSync as je,writeFileSync as Ut}from"node:fs";import{homedir as vt}from"node:os";import{dirname as Pe,join as he}from"node:path";var B=0,Ne=1,W=2;class d extends Error{code;exitCode;details;constructor(e,t={}){super(e);this.name="CliError",this.code=t.code??"CLI_ERROR",this.exitCode=t.exitCode??Ne,this.details=t.details}}function De(){let e=process.env.UMAMI_CONFIG_PATH?.trim();if(e){if(e.endsWith(".json"))return{configRoot:Pe(e),configFile:e};return{configRoot:e,configFile:he(e,"config.json")}}let t=he(vt(),".config","umami");return{configRoot:t,configFile:he(t,"config.json")}}function Rt(){try{let e=Intl.DateTimeFormat().resolvedOptions().timeZone;if(e)return e}catch{}return"UTC"}function Xe(e){return e.replace(/^\[|\]$/g,"").toLowerCase()}function Be(e){let t=/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(e);if(!t)return null;let i=[Number(t[1]),Number(t[2]),Number(t[3]),Number(t[4])];return i.some((n)=>n>255)?null:i}function Je(e){let t=Xe(e);if(t==="localhost"||t==="::1")return!0;let i=Be(t);return i!==null&&i[0]===127}function Pt(e){if(Je(e))return!0;let t=Xe(e);if(t.endsWith(".localhost")||t.endsWith(".local")||t.endsWith(".lan")||t.endsWith(".internal")||t.endsWith(".home.arpa"))return!0;if(!t.includes(".")&&!t.includes(":"))return!0;let i=Be(t);if(i){let[n,r]=i;if(n===10)return!0;if(n===172&&r>=16&&r<=31)return!0;if(n===192&&r===168)return!0;if(n===100&&r>=64&&r<=127)return!0}return!1}var oe="api.umami.is",Ze="cloud.umami.is",Qe=new Set(["/v1","/v1/us","/v1/eu"]);function et(e){try{let t=new URL(e),i=t.hostname.toLowerCase();if(i===oe||i===Ze)return!0;if(!Je(t.hostname))return!1;let n=t.pathname.replace(/\/+$/,"").toLowerCase();return Qe.has(n)}catch{return!1}}function q(e){let t=e.trim().replace(/\/+$/,"");if(!t)throw new d("UMAMI_URL must not be empty.",{code:"INVALID_URL"});let i;try{i=new URL(t)}catch{throw new d(`Invalid Umami URL '${t}'. Expected an http:// or https:// base URL (for example https://analytics.example.com or https://api.umami.is/v1).`,{code:"INVALID_URL"})}if(i.protocol!=="http:"&&i.protocol!=="https:")throw new d("UMAMI_URL must use http:// or https://.",{code:"INVALID_URL"});if(i.username||i.password)throw new d("UMAMI_URL must not include embedded credentials.",{code:"INVALID_URL"});if(i.search||i.hash||t.includes("?")||t.includes("#"))throw new d("UMAMI_URL must not contain a query string or fragment.",{code:"INVALID_URL"});if(i.protocol==="http:"&&!Pt(i.hostname))throw new d(`Refusing cleartext http:// for public host '${i.hostname}'. Use https:// so the API key is not transmitted unencrypted.`,{code:"INSECURE_URL"});let n=i.hostname.toLowerCase(),r=i.pathname.replace(/\/+$/,""),s=r.toLowerCase();if(n===Ze){if(r==="")return`https://${oe}/v1`;throw new d("For Umami Cloud, use https://api.umami.is/v1 (or regional https://api.umami.is/v1/us or https://api.umami.is/v1/eu).",{code:"INVALID_URL"})}if(n===oe){if(r==="")return`https://${oe}/v1`;if(Qe.has(s))return`https://${oe}${s}`;throw new d("Umami Cloud UMAMI_URL must be https://api.umami.is/v1 (or regional https://api.umami.is/v1/us or https://api.umami.is/v1/eu).",{code:"INVALID_URL"})}if(s==="/api"||s.endsWith("/api"))throw new d("UMAMI_URL should be the instance root URL without a trailing '/api' path (for example https://analytics.example.com).",{code:"INVALID_URL"});return t}function J(e){let t=e.trim();if(!t)throw new d("UMAMI_KEY must not be empty.",{code:"INVALID_KEY"});if(/[\s\x00-\x1f\x7f]/.test(t))throw new d("UMAMI_KEY must not contain whitespace or control characters.",{code:"INVALID_KEY"});return t}function z(e){let t=e.trim();if(!t)throw new d("Timezone must not be empty.",{code:"INVALID_TIMEZONE"});try{new Intl.DateTimeFormat("en-US",{timeZone:t}).format(new Date)}catch{throw new d(`Invalid timezone '${t}'. Use a valid IANA timezone such as UTC, America/New_York, or Europe/Istanbul.`,{code:"INVALID_TIMEZONE"})}return t}function Nt(e,t){let i=e.trim();if(!i)return{};let n;try{n=JSON.parse(i)}catch{throw new d(`Config file '${t}' contains invalid JSON.`,{code:"INVALID_CONFIG_FILE",exitCode:W})}if(typeof n!=="object"||n===null||Array.isArray(n))throw new d(`Config file '${t}' must contain a JSON object.`,{code:"INVALID_CONFIG_FILE",exitCode:W});let r=n,s=(a)=>{let o=r[a];if(o===void 0)return;if(typeof o!=="string")throw new d(`Config file '${t}' has a non-string '${a}' field.`,{code:"INVALID_CONFIG_FILE",exitCode:W});let u=o.trim();return u===""?void 0:u};return{url:s("url"),key:s("key"),timezone:s("timezone")}}function tt(e){if(!We(e))return{data:{},exists:!1};try{if(!Tt(e).isFile())return{data:{},exists:!0,error:`Config path '${e}' is not a regular file.`};let i=Et(e,"utf8"),n=Nt(i,e);if(n.url!==void 0)n.url=q(n.url);if(n.key!==void 0)n.key=J(n.key);if(n.timezone!==void 0)n.timezone=z(n.timezone);return{data:n,exists:!0}}catch(t){let i=t instanceof Error?t.message:"Could not read config file.";return{data:{},exists:!0,error:i}}}function te(){let{configRoot:e,configFile:t}=De(),i=tt(t),n=process.env.UMAMI_URL?.trim(),r=process.env.UMAMI_KEY?.trim(),s=process.env.UMAMI_TIMEZONE?.trim(),a,o="missing";if(n)a=q(n),o="env";else if(i.data.url)a=i.data.url,o="file";let u,m="missing";if(r)u=J(r),m="env";else if(i.data.key)u=i.data.key,m="file";let p,f;if(s)p=z(s),f="env";else if(i.data.timezone)p=i.data.timezone,f="file";else p=Rt(),f="system";return{url:a,urlSource:o,key:u,keySource:m,timezone:p,timezoneSource:f,configRoot:e,configFile:t,fileExists:i.exists,...i.error?{fileError:i.error}:{}}}function ke(e){let t=[];if(!e.url)t.push("UMAMI_URL");if(!e.key)t.push("UMAMI_KEY");if(t.length>0){if(e.fileError)throw new d(`${e.fileError} Fix or remove it with 'umami config clear', or set UMAMI_URL and UMAMI_KEY in the environment.`,{code:"INVALID_CONFIG_FILE",exitCode:W,details:{configPath:e.configFile,missing:t}});throw new d(`Missing Umami configuration: ${t.join(", ")}. Ask the user for their Umami URL (self-hosted instance URL or https://api.umami.is/v1 for Umami Cloud) and API key, then save them to ${e.configRoot} or set UMAMI_URL and UMAMI_KEY in the environment.`,{code:"CONFIG_MISSING",exitCode:W,details:{missing:t,configPath:e.configFile,setup:{saveViaStdin:"printf '%s' '<API_KEY>' | umami config set --url '<URL>' --key-stdin",interactive:"umami config init",environment:"export UMAMI_URL='<URL>' UMAMI_KEY='<API_KEY>'"}}})}return{url:e.url,key:e.key,timezone:e.timezone}}function xe(e){let{configRoot:t,configFile:i}=De(),n=tt(i);if(n.error&&(e.url===void 0||e.key===void 0))throw new d(`${n.error} Run 'umami config clear' first or pass both --url and --key-stdin to replace it.`,{code:"INVALID_CONFIG_FILE",exitCode:W});let r=n.error?{}:{...n.data};if(e.url!==void 0)r.url=q(e.url);if(e.key!==void 0)r.key=J(e.key);if(e.timezone!==void 0)r.timezone=z(e.timezone);return{configRoot:t,configFile:i,merged:r}}function Le(e){let{configRoot:t,configFile:i,merged:n}=xe(e),r=Pe(i);if(It(r,{recursive:!0,mode:448}),r===t)try{He(r,448)}catch{}let s={};if(n.url)s.url=n.url;if(n.key)s.key=n.key;if(n.timezone)s.timezone=n.timezone;let a=he(r,`.config.${process.pid}.${Date.now()}.${Math.random().toString(16).slice(2)}.tmp`),o=`${JSON.stringify(s,null,2)}
`;try{Ut(a,o,{encoding:"utf8",mode:384});try{He(a,384)}catch{}At(a,i)}catch(u){try{if(We(a))je(a)}catch{}let m=u instanceof Error?u.message:"unknown write error";throw new d(`Failed to save config to '${i}': ${m}`,{code:"CONFIG_WRITE_ERROR"})}return{filePath:i,saved:{url:n.url,keyConfigured:Boolean(n.key),timezone:n.timezone}}}function it(){let{configRoot:e,configFile:t}=De();try{je(t)}catch(i){if(i&&typeof i==="object"&&"code"in i&&i.code==="ENOENT")return{removed:!1,filePath:t};throw i}if(Pe(t)===e)try{St(e)}catch{}return{removed:!0,filePath:t}}function K(e,t){let i=e;if(t&&t.length>0)i=i.split(t).join("[REDACTED]");return i=i.replace(/Bearer\s+[A-Za-z0-9._~+/-]+=*/gi,"Bearer [REDACTED]"),i}var Dt=new Set(["token","authKey","accessCode"]);function be(e,t){if(typeof e==="string")return t&&e.includes(t)?e.split(t).join("[REDACTED]"):e;if(Array.isArray(e))return e.map((i)=>be(i,t));if(typeof e==="object"&&e!==null){let i={};for(let[n,r]of Object.entries(e)){let s=t&&t.length>0&&n.includes(t)?n.split(t).join("[REDACTED]"):n;if(Dt.has(n)&&typeof r==="string"&&r.length>0)i[s]="[REDACTED]";else i[s]=be(r,t)}return i}return e}var Oe=30000,kt=`umami-analytics-cli/${ge.version}`,xt=["/api/auth","/api/me/password","/api/me/api-keys","/api/2fa","/api/users","/api/admin"],Lt=/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$/,we=["pageviews","visitors","visits","bounces","totaltime"],Me=["path","referrer","title","query","os","browser","device","country","region","city","tag","hostname","distinctId","language","event","eventType","utmSource","utmMedium","utmCampaign","utmContent","utmTerm"],Ot=new Set(Me);class P extends d{status;constructor(e,t,i="API_ERROR"){super(t,{code:i,exitCode:e===401?W:1,details:e===null?void 0:{status:e}});this.name="ApiError",this.status=e}}function N(e){return typeof e==="object"&&e!==null&&!Array.isArray(e)}function k(e,t={}){let i={},n=[],r={};for(let s of e){let a=s.indexOf("=");if(a<=0)throw new d(`Invalid --param '${s}'. Expected KEY=VALUE with a non-empty key.`,{code:"INVALID_ARGS"});let o=s.slice(0,a).trim();if(!o)throw new d(`Invalid --param '${s}': key must not be empty.`,{code:"INVALID_ARGS"});if(!t.raw){let m=o.replace(/\d+$/,"");if(m==="entry"||m==="exit")throw new d(`Unsupported filter '${o}' in --param. Umami does not filter by '${m}'. Use --param path=<PATH> to filter by URL, 'umami metrics --type ${m}' to rank ${m} pages, or 'umami journeys' to anchor flows.`,{code:"INVALID_ARGS"});if(m==="domain")throw new d(`Unsupported filter '${o}' in --param. Umami does not filter by 'domain'. Use --param referrer=<DOMAIN> to filter by referrer or 'umami metrics --type domain' to rank grouped referrer domains.`,{code:"INVALID_ARGS"})}let u=s.slice(a+1);if(Ot.has(o))n.push([o,u]);else i[o]=u}for(let[s,a]of n){let o=r[s]??0;r[s]=o+1;let u=o===0?s:`${s}${o}`,m=o===0?1:o;while(Object.hasOwn(i,u))u=`${s}${m}`,m+=1;i[u]=a}return i}function Mt(e){let t=e.trim();if(/[\s\x00-\x1f\x7f]/.test(t))throw new d("API path must not contain whitespace or control characters.",{code:"INVALID_PATH"});if(t.includes("?")||t.includes("#")||t.includes("\\")||/%(?:2f|5c)/i.test(t))throw new d("API path must not contain query strings ('?'), fragments ('#'), backslashes, or encoded path separators. Pass query parameters via --param KEY=VALUE.",{code:"INVALID_PATH"});if(!/^\/(?:api|v1)(?:\/|$)/.test(t))throw new d("API path must start with '/api/' (or '/v1/' for Umami Cloud).",{code:"INVALID_PATH"});if(/^\/(?:api|v1(?:\/(?:us|eu))?)\/?$/i.test(t))throw new d("API path must include a resource segment after '/api/' or '/v1/'.",{code:"INVALID_PATH"});let i;try{i=decodeURIComponent(t)}catch{throw new d("API path contains invalid percent-encoding.",{code:"INVALID_PATH"})}if(/[\s\x00-\x1f\x7f]/.test(i))throw new d("API path must not contain whitespace or control characters.",{code:"INVALID_PATH"});let n=t.split("/"),r=i.split("/"),s,a;if(n[1]==="api")s="/api",a=2;else{let l=r[2]?.toLowerCase();if(l==="us")s="/v1/us",a=3;else if(l==="eu")s="/v1/eu",a=3;else s="/v1",a=2}for(let l=1;l<r.length;l+=1)if(r[l]==="..")throw new d("API path must not contain path traversal ('..').",{code:"INVALID_PATH"});for(let l=1;l<r.length;l+=1)if(r[l]===".")throw new d("API path must not contain dot segments ('.').",{code:"INVALID_PATH"});for(let l=1;l<r.length;l+=1)if(r[l]===""){if(l===r.length-1){if(r.length<=a+1)throw new d("API path must include a resource segment after '/api/' or '/v1/'.",{code:"INVALID_PATH"});throw new d("API path must not contain empty '//' segments or trailing slashes.",{code:"INVALID_PATH"})}throw new d("API path must not contain empty '//' segments.",{code:"INVALID_PATH"})}let o=n.slice(a),u=r.slice(a);if(u.length===0)throw new d("API path must include a resource segment after '/api/' or '/v1/'.",{code:"INVALID_PATH"});let m=`/api/${u.join("/").toLowerCase()}`;for(let l of xt)if(m===l||m.startsWith(`${l}/`))throw new d(`Path '${t}' is blocked because Umami API keys cannot access account, auth, or admin routes.`,{code:"BLOCKED_PATH"});let p=`/api/${o.join("/")}`,f=p.replaceAll("{websiteId}","00000000-0000-4000-8000-000000000000");if(new URL(`https://umami.invalid${f}`).pathname!==f)throw new d("API path contains unencoded special characters.",{code:"INVALID_PATH"});return{canonicalPath:p,sourcePrefix:s}}function Ie(e,t){let i=q(e),{canonicalPath:n,sourcePrefix:r}=Mt(t),s=et(i);if(r!=="/api"){if(!s)throw new d("Paths starting with '/v1/' are only valid for Umami Cloud. Use '/api/...' for self-hosted Umami.",{code:"INVALID_PATH"});if(r==="/v1/us"||r==="/v1/eu"){let m=new URL(i).pathname.toLowerCase();if(r!==m)throw new d(`Regional path '${r}/...' conflicts with configured UMAMI_URL '${i}'. Use '/v1/...' (or '/api/...') or update UMAMI_URL.`,{code:"INVALID_PATH"})}}let a=s?n.slice(4):n,o=new URL(i).pathname.replace(/\/+$/,""),u=a.includes("{websiteId}")?`${o}${a}`:new URL(`${i}${a}`).pathname;return{normalizedBaseUrl:i,cloudMode:s,wirePath:a,requestPath:u}}function _t(e,t){let i=e.trim();if(!i)return"empty response body";try{let n=JSON.parse(i);if(N(n)){let r=n.error;if(N(r)){let{message:s,code:a}=r;if(typeof s==="string"&&typeof a==="string")return K(`${s} (${a})`,t);if(typeof s==="string")return K(s,t)}if(typeof r==="string")return K(r,t);if(typeof n.message==="string")return K(n.message,t)}}catch{}return K(i.replace(/\s+/g," ").slice(0,300),t)}async function h(e){let{baseUrl:t,apiKey:i,path:n,params:r={},timeoutMs:s=Oe}=e,{normalizedBaseUrl:a,cloudMode:o,wirePath:u}=Ie(t,n),m=new URLSearchParams;for(let[c,g]of Object.entries(r)){if(g===void 0||g==="")continue;m.set(c,String(g))}let p=m.toString(),f=`${a}${u}${p?`?${p}`:""}`,l={Accept:"application/json","User-Agent":kt};if(i)l.Authorization=`Bearer ${i}`;let y,E;try{if(y=await fetch(f,{method:"GET",headers:l,redirect:"manual",signal:AbortSignal.timeout(s)}),y.status>=300&&y.status<400){let c=y.headers.get("location"),g=c?` (Location: ${K(c,i)})`:"";throw new P(y.status,`Unexpected HTTP ${y.status} redirect from ${a}${g}. Refusing to forward credentials across redirects; update UMAMI_URL to the canonical destination URL.`,"UNEXPECTED_REDIRECT")}E=await y.text()}catch(c){if(c instanceof P)throw c;let g=c instanceof Error?c.name:"";if(g==="TimeoutError"||g==="AbortError")throw new P(null,`Timed out reaching Umami at ${a} after ${s}ms.`,"TIMEOUT");throw new P(null,`Could not reach Umami at ${a}. Check UMAMI_URL and network access.`,"NETWORK_ERROR")}if(!y.ok){let c=_t(E,i),g="";if(y.status===401)g=" Verify UMAMI_KEY is a valid API key for this Umami instance.";else if(y.status===403)g=" This API key or account does not have permission to read the requested resource.";else if(y.status===404)g=" Verify the website ID, endpoint path, and Umami version.";else if(y.status===400)g=o&&!i?" Umami Cloud requires UMAMI_KEY on all requests, including heartbeat.":" Verify the query parameters, metric type, and date range.";throw new P(y.status,`Umami API returned HTTP ${y.status}: ${c}.${g}`,y.status===401?"UNAUTHORIZED":"API_ERROR")}if(!E.trim())return null;try{let c=JSON.parse(E);return be(c,i)}catch{throw new P(null,`Umami returned a non-JSON response from ${u}. Verify UMAMI_URL points to an Umami v3 or Umami Cloud endpoint.`,"NON_JSON_RESPONSE")}}async function Ee(e,t,i){if(!Number.isInteger(t)||t<1)throw new d(`Concurrency limit must be a positive integer, got ${t}.`,{code:"INVALID_ARGS"});let n=Array(e.length),r=0,s=!1,a=Math.min(t,e.length);return await Promise.all(Array.from({length:a},async()=>{while(!s&&r<e.length){let o=r;r+=1;try{n[o]=await i(e[o])}catch(u){throw s=!0,u}}})),n}async function j(e){let t=[],i=new Set,n=1;while(n<=100){let r=await h({baseUrl:e.baseUrl,apiKey:e.apiKey,path:e.path,params:{...e.params,page:n,pageSize:100},timeoutMs:e.timeoutMs});if(!N(r)||!Array.isArray(r.data))throw new P(null,`Unexpected response shape from ${e.path}: expected an object with a 'data' array.`,"UNEXPECTED_RESPONSE");let s=r.data,a=0;for(let m of s){let p=e.parseItem(m);if(p&&!i.has(p.id))i.add(p.id),t.push(p),a+=1}let o=Number(r.count),u=Number.isFinite(o)?o:t.length;if(s.length===0||a===0||t.length>=u)break;n+=1}return t}function mt(e){if(!N(e)||typeof e.id!=="string")return null;return{...e,id:e.id,name:typeof e.name==="string"?e.name:"",domain:typeof e.domain==="string"?e.domain:""}}function ut(e){if(!N(e)||typeof e.id!=="string")return null;return{...e,id:e.id,name:typeof e.name==="string"?e.name:"",url:typeof e.url==="string"?e.url:"",slug:typeof e.slug==="string"?e.slug:""}}function dt(e){if(!N(e)||typeof e.id!=="string")return null;return{...e,id:e.id,name:typeof e.name==="string"?e.name:"",slug:typeof e.slug==="string"?e.slug:""}}function Ct(e){if(!N(e)||typeof e.id!=="string")return null;return{...e,id:e.id,name:typeof e.name==="string"?e.name:""}}function Vt(e){if(!N(e)||typeof e.id!=="string")return null;return{...e,id:e.id,name:typeof e.name==="string"?e.name:""}}function nt(e){return{...e,id:e.id,name:e.name,domain:e.url||e.slug,slug:e.slug,url:e.url,entityType:"link"}}function rt(e){return{...e,id:e.id,name:e.name,domain:e.slug,slug:e.slug,entityType:"pixel"}}async function Ae(e){return j({baseUrl:e.baseUrl,apiKey:e.apiKey,path:"/api/websites",params:{includeTeams:e.includeTeams===!1?void 0:!0,search:e.search},parseItem:mt,timeoutMs:e.timeoutMs})}async function _e(e){return j({baseUrl:e.baseUrl,apiKey:e.apiKey,path:"/api/teams",parseItem:Ct,timeoutMs:e.timeoutMs})}async function Ce(e){let t=await j({baseUrl:e.baseUrl,apiKey:e.apiKey,path:e.personalPath,params:{search:e.search},parseItem:e.parseItem,timeoutMs:e.timeoutMs});if(e.includeTeams===!1)return t;let i=[];try{i=await _e({baseUrl:e.baseUrl,apiKey:e.apiKey,timeoutMs:e.timeoutMs})}catch(a){if(!(a instanceof P&&(a.status===403||a.status===404)))throw a}if(i.length===0)return t;let n=await Ee(i,5,async(a)=>{try{return await j({baseUrl:e.baseUrl,apiKey:e.apiKey,path:`/api/teams/${a.id}/${e.teamSubpath}`,params:{search:e.search},parseItem:e.parseItem,timeoutMs:e.timeoutMs})}catch(o){if(o instanceof P&&(o.status===401||o.status===403||o.status===404))return[];throw o}}),r=[...t],s=new Set(t.map((a)=>a.id));for(let a of n)for(let o of a)if(!s.has(o.id))s.add(o.id),r.push(o);return r}async function Ve(e){return Ce({...e,personalPath:"/api/links",teamSubpath:"links",parseItem:ut})}async function $e(e){return Ce({...e,personalPath:"/api/pixels",teamSubpath:"pixels",parseItem:dt})}async function ct(e){return Ce({...e,personalPath:"/api/boards",teamSubpath:"boards",parseItem:Vt})}function st(e){return e.trim().toLowerCase().replace(/^https?:\/\//,"").split("/")[0].replace(/^www\./,"")}function I(e){return{id:e.id,name:e.name,domain:e.domain,...e.entityType&&e.entityType!=="website"?{type:e.entityType}:{},...e.entityType&&e.entityType!=="website"&&typeof e.slug==="string"&&e.slug?{slug:e.slug}:{}}}async function me(e){let t=e.identifier.trim();if(!t)throw new d("--site must not be empty.",{code:"INVALID_SITE"});if(Lt.test(t)){try{let c=await h({baseUrl:e.baseUrl,apiKey:e.apiKey,path:`/api/websites/${t}`,timeoutMs:e.timeoutMs}),g=mt(c);if(g)return g}catch(c){if(!(c instanceof P&&c.status===404))throw c}if(!e.websitesOnly){try{let c=await h({baseUrl:e.baseUrl,apiKey:e.apiKey,path:`/api/links/${t}`,timeoutMs:e.timeoutMs}),g=ut(c);if(g)return nt(g)}catch(c){if(!(c instanceof P&&(c.status===401||c.status===403||c.status===404)))throw c}try{let c=await h({baseUrl:e.baseUrl,apiKey:e.apiKey,path:`/api/pixels/${t}`,timeoutMs:e.timeoutMs}),g=dt(c);if(g)return rt(g)}catch(c){if(!(c instanceof P&&(c.status===401||c.status===403||c.status===404)))throw c}}throw new d(`Site '${t}' not found.`,{code:"SITE_NOT_FOUND"})}let i=await Ae({baseUrl:e.baseUrl,apiKey:e.apiKey,includeTeams:!0,timeoutMs:e.timeoutMs}),n=t.toLowerCase(),r=st(t),s=i.filter((c)=>c.domain.trim().toLowerCase()===n),a=s.length>0?[]:i.filter((c)=>c.name.trim().toLowerCase()===n),o=s.length>0||a.length>0||r===""?[]:i.filter((c)=>st(c.domain)===r),u=s.length>0?s:a.length>0?a:o;if(u.length===1)return u[0];if(u.length>1){let c=u.map((g)=>`${g.name} (${g.domain}, ${g.id})`).join(", ");throw new d(`Site '${t}' is ambiguous. Matching websites: ${c}. Pass a domain or UUID.`,{code:"AMBIGUOUS_SITE"})}let m=[];if(!e.websitesOnly){let[c,g]=await Promise.all([Ve({baseUrl:e.baseUrl,apiKey:e.apiKey,includeTeams:!0,timeoutMs:e.timeoutMs}).catch((w)=>{if(w instanceof P&&(w.status===403||w.status===404))return[];throw w}),$e({baseUrl:e.baseUrl,apiKey:e.apiKey,includeTeams:!0,timeoutMs:e.timeoutMs}).catch((w)=>{if(w instanceof P&&(w.status===403||w.status===404))return[];throw w})]);m=[...c.map(nt),...g.map(rt)];let v=m.filter((w)=>{let A=(w.slug??"").trim().toLowerCase(),U=w.name.trim().toLowerCase();return A===n||U===n});if(v.length===1)return v[0];if(v.length>1){let w=v.map((A)=>`${A.name} (${A.entityType}:${A.slug??A.domain}, ${A.id})`).join(", ");throw new d(`Identifier '${t}' matched multiple links/pixels: ${w}. Pass the exact UUID.`,{code:"AMBIGUOUS_SITE"})}}let p=[...i,...m],f=p.filter((c)=>c.name.toLowerCase().includes(n)||c.domain.toLowerCase().includes(n)||typeof c.slug==="string"&&c.slug.toLowerCase().includes(n)),l=(c)=>c.entityType&&c.entityType!=="website"?`${c.name} (${c.entityType}:${c.slug??c.domain}, ${c.id})`:`${c.name} (${c.domain}, ${c.id})`,y=(c)=>c.map(l).join(", "),E=f.length>0?` Did you mean: ${y(f)}? Pass the exact domain, slug, name, or UUID.`:` Accessible targets: ${p.length>0?y(p):"none"}.`;throw new d(`Site '${t}' not found.${E}`,{code:"SITE_NOT_FOUND"})}function ue(e){if(typeof e==="number"&&Number.isFinite(e))return e;if(typeof e==="string"&&e.trim()!==""){let t=Number(e);if(Number.isFinite(t))return t}return null}function at(e,t=2){let i=10**t;return Math.round(e*i)/i}function de(e){if(e.visits<=0)return{bounceRate:0,avgVisitDurationSeconds:0};return{bounceRate:at(e.bounces/e.visits*100,2),avgVisitDurationSeconds:at(e.totaltime/e.visits,2)}}function ot(e,t){if(!N(e))throw new P(null,`Unexpected response shape for ${t}: expected an object.`,"UNEXPECTED_RESPONSE");let i={};for(let n of we){let r=ue(e[n]);if(r===null)throw new P(null,`Unexpected response shape for ${t}: missing or non-numeric '${n}' field.`,"UNEXPECTED_RESPONSE");i[n]=r}return{...i,...de(i)}}function ze(e){let t=ot(e,"/stats"),i=e,n=i.comparison!==void 0&&i.comparison!==null?ot(i.comparison,"/stats.comparison"):void 0;return n?{...t,comparison:n}:t}function Se(e){if(!N(e))throw new P(null,"Unexpected response shape from /active: expected an object with numeric 'visitors'.","UNEXPECTED_RESPONSE");let t=ue(e.visitors);if(t===null)throw new P(null,"Unexpected response shape from /active: missing or non-numeric 'visitors' field.","UNEXPECTED_RESPONSE");return t}var $t="7d";var ie=["today","yesterday","24h","7d","30d","90d","6m","12m","1y","all","0day","24hour","0week","7day","0month","30day","90day","0year","6month","12month"],lt=new Set(ie),Z=["minute","hour","day","month","year"],zt=new Set(Z),Gt={Sun:0,Mon:1,Tue:2,Wed:3,Thu:4,Fri:5,Sat:6};function ft(e,t){let n=new Intl.DateTimeFormat("en-US",{timeZone:t,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",weekday:"short",hourCycle:"h23"}).formatToParts(e),r=(a)=>Number(n.find((o)=>o.type===a)?.value),s=n.find((a)=>a.type==="weekday")?.value??"Sun";return{year:r("year"),month:r("month"),day:r("day"),hour:r("hour"),minute:r("minute"),second:r("second"),weekday:Gt[s]??0}}function ce(e,t){let i=ft(e,t),n=Date.UTC(i.year,i.month-1,i.day,i.hour,i.minute,i.second),r=Math.floor(e.getTime()/1000)*1000;return n-r}function V(e,t,i,n){if(!Number.isInteger(e)||e<t||e>i)throw new d(`${n} value ${e} is out of range.`,{code:"INVALID_DATE"});return e}function G(e,t,i,n,r,s,a,o){let u=Date.UTC(e,t-1,i,n,r,s,a),m=new Date(u);if(m.getUTCFullYear()!==e||m.getUTCMonth()!==t-1||m.getUTCDate()!==i||m.getUTCHours()!==n||m.getUTCMinutes()!==r||m.getUTCSeconds()!==s)throw new d(`Invalid calendar date '${e}-${String(t).padStart(2,"0")}-${String(i).padStart(2,"0")}'.`,{code:"INVALID_DATE"});let p=ce(m,o),f=u-p,l=ce(new Date(f),o);if(l===p)return f;let y=u-l;if(ce(new Date(y),o)===l)return y;let c=Math.floor(Math.min(f,y)/1000)*1000,g=Math.ceil(Math.max(f,y)/1000)*1000,v=ce(new Date(c),o);while(g-c>1000){let w=Math.floor((c+g)/2000)*1000;if(ce(new Date(w),o)===v)c=w;else g=w}return g}function Te(e,t,i,n){let r=new Date(Date.UTC(e,t-1,i+n));return{year:r.getUTCFullYear(),month:r.getUTCMonth()+1,day:r.getUTCDate()}}function Kt(e,t){return new Date(Date.UTC(e,t,0)).getUTCDate()}function Yt(e,t,i){let n=e*12+(t-1)+i;return{year:Math.floor(n/12),month:(n%12+12)%12+1}}function pt(e,t,i){let n=e.trim();if(!n)throw new d("Date value must not be empty.",{code:"INVALID_DATE"});if(/^\d+$/.test(n)){if(n.length!==10&&n.length!==13)throw new d(`Invalid numeric timestamp '${e}'. Use 10-digit Unix seconds, 13-digit Unix milliseconds, YYYY-MM-DD, or ISO 8601.`,{code:"INVALID_DATE"});let a=Number.parseInt(n,10);return n.length===10?a*1000:a}let r=/^(\d{4})-(\d{2})-(\d{2})$/.exec(n);if(r){let a=V(Number(r[1]),1,9999,"Year"),o=V(Number(r[2]),1,12,"Month"),u=V(Number(r[3]),1,31,"Day");return G(a,o,u,i?23:0,i?59:0,i?59:0,i?999:0,t)}let s;if(/(?:z|[+-]\d{2}:?\d{2})$/i.test(n)){let a=/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?(?:(Z)|([+-])(\d{2}):?(\d{2}))$/i.exec(n);if(!a)throw new d(`Invalid date '${e}'. Use YYYY-MM-DD, ISO 8601 (YYYY-MM-DDTHH:mm:ssZ), 10-digit Unix seconds, or 13-digit Unix milliseconds.`,{code:"INVALID_DATE"});let o=V(Number(a[1]),1,9999,"Year"),u=V(Number(a[2]),1,12,"Month"),m=V(Number(a[3]),1,31,"Day"),p=V(Number(a[4]),0,23,"Hour"),f=V(Number(a[5]),0,59,"Minute"),l=V(Number(a[6]??"0"),0,59,"Second"),y=Number((a[7]??"0").slice(0,3).padEnd(3,"0")),E=Date.UTC(o,u-1,m,p,f,l,y),c=new Date(E);if(c.getUTCFullYear()!==o||c.getUTCMonth()!==u-1||c.getUTCDate()!==m||c.getUTCHours()!==p||c.getUTCMinutes()!==f||c.getUTCSeconds()!==l)throw new d(`Invalid calendar date '${o}-${String(u).padStart(2,"0")}-${String(m).padStart(2,"0")}'.`,{code:"INVALID_DATE"});let g=0;if(!a[8]){let v=a[9]==="-"?-1:1,w=V(Number(a[10]),0,23,"Offset hour"),A=V(Number(a[11]),0,59,"Offset minute");g=v*(w*60+A)*60000}s=E-g}else{let a=/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/.exec(n);if(!a)throw new d(`Invalid date '${e}'. Use YYYY-MM-DD, ISO 8601 (YYYY-MM-DDTHH:mm:ssZ), 10-digit Unix seconds, or 13-digit Unix milliseconds.`,{code:"INVALID_DATE"});let o=Number((a[7]??"0").padEnd(3,"0"));s=G(V(Number(a[1]),1,9999,"Year"),V(Number(a[2]),1,12,"Month"),V(Number(a[3]),1,31,"Day"),V(Number(a[4]),0,23,"Hour"),V(Number(a[5]),0,59,"Minute"),V(Number(a[6]??"0"),0,59,"Second"),o,t)}if(!Number.isFinite(s))throw new d(`Invalid date '${e}'. Use YYYY-MM-DD, ISO 8601, 10-digit Unix seconds, or 13-digit Unix milliseconds.`,{code:"INVALID_DATE"});return s}function Ft(e,t,i=new Date){let n=z(t),r=i.getTime();if(!Number.isFinite(r))throw new d("Reference date must be a valid Date.",{code:"INVALID_DATE"});if(!lt.has(e))throw new d(`Unsupported period '${e}'. Supported values: ${ie.join(", ")}.`,{code:"INVALID_PERIOD"});let s=ft(i,n),a=3600000,o=86400000,u=()=>G(s.year,s.month,s.day,23,59,59,999,n),m=(f)=>{let l=Te(s.year,s.month,s.day,-f);return{startAt:G(l.year,l.month,l.day,0,0,0,0,n),endAt:u()}},p=(f)=>{let l=Yt(s.year,s.month,-f),y=Kt(s.year,s.month);return{startAt:G(l.year,l.month,1,0,0,0,0,n),endAt:G(s.year,s.month,y,23,59,59,999,n)}};switch(e){case"24h":return{startAt:r-24*a,endAt:r};case"7d":return{startAt:r-7*o,endAt:r};case"30d":return{startAt:r-30*o,endAt:r};case"90d":return{startAt:r-90*o,endAt:r};case"24hour":{let f=(r%1000+1000)%1000,l=(s.minute*60+s.second)*1000+f,y=r-l,E=y+a-1;return{startAt:y-24*a,endAt:E}}case"today":case"0day":return m(0);case"yesterday":{let f=Te(s.year,s.month,s.day,-1);return{startAt:G(f.year,f.month,f.day,0,0,0,0,n),endAt:G(f.year,f.month,f.day,23,59,59,999,n)}}case"0week":{let f=Te(s.year,s.month,s.day,-s.weekday),l=Te(f.year,f.month,f.day,6);return{startAt:G(f.year,f.month,f.day,0,0,0,0,n),endAt:G(l.year,l.month,l.day,23,59,59,999,n)}}case"7day":return m(7);case"0month":return p(0);case"30day":return m(30);case"90day":return m(90);case"6m":case"6month":return p(6);case"12m":case"12month":case"1y":return p(12);case"0year":return{startAt:G(s.year,1,1,0,0,0,0,n),endAt:G(s.year,12,31,23,59,59,999,n)};case"all":return{startAt:Math.min(Date.UTC(2000,0,1,0,0,0,0),r),endAt:r};default:throw new d(`Unsupported period '${e}'. Supported values: ${ie.join(", ")}.`,{code:"INVALID_PERIOD"})}}function Ge(e,t=new Date){let i=z(e.timezone);if(e.start!==void 0||e.end!==void 0){if(!e.start||!e.end)throw new d("--start and --end must be provided together.",{code:"INVALID_DATE_RANGE"});if(e.period)throw new d("Use either --period or --start/--end, not both.",{code:"INVALID_DATE_RANGE"});let o=pt(e.start,i,!1),u=pt(e.end,i,!0);if(u<o)throw new d("--end must not be earlier than --start.",{code:"INVALID_DATE_RANGE"});return{startAt:o,endAt:u,startIso:new Date(o).toISOString(),endIso:new Date(u).toISOString(),timezone:i}}let r=e.period??$t;if(!lt.has(r))throw new d(`Unsupported period '${r}'. Supported values: ${ie.join(", ")}.`,{code:"INVALID_PERIOD"});let{startAt:s,endAt:a}=Ft(r,i,t);return{startAt:s,endAt:a,startIso:new Date(s).toISOString(),endIso:new Date(a).toISOString(),timezone:i,period:r}}function yt(e,t){let i=new Date(e),n=new Date(t);return(n.getUTCFullYear()-i.getUTCFullYear())*12+(n.getUTCMonth()-i.getUTCMonth())}function qt(e,t,i){let n=Math.max(0,t-e),r=Math.trunc(n/60000),s=Math.trunc(n/86400000),a=yt(e,t),o=0;if(r>60)o=1;if(s>30)o=2;if(a>7)o=3;if(Z.indexOf(i)>=o)return i;if(o===3&&a>24)return"year";return Z[o]}function Q(e,t,i){if(i!==void 0){if(!zt.has(i))throw new d(`Invalid --unit '${i}'. Supported values: ${Z.join(", ")}.`,{code:"INVALID_UNIT"});let u=i,m=qt(e,t,u);return m!==u?{unit:m,requestedUnit:u}:{unit:m}}let n=Math.max(0,t-e),r=Math.trunc(n/60000),s=Math.trunc(n/3600000),a=Math.trunc(n/86400000),o=yt(e,t);if(r<=60)return{unit:"minute"};if(s<=48)return{unit:"hour"};if(o<=5||o<=7&&a<=180)return{unit:"day"};if(o<=24)return{unit:"month"};return{unit:"year"}}var Ke=ge.version,Ue=["path","fullPath","entry","exit","title","query","hostname","referrer","domain","channel","event","tag","browser","os","device","screen","language","country","region","city","distinctId","utmSource","utmMedium","utmCampaign","utmContent","utmTerm"],Ht=[...Me,"segment","cohort","excludeBounce","match"],ye=["path","referrer","title","query","os","browser","device","country","region","city","tag","hostname","distinctId","language","event","utmSource","utmMedium","utmCampaign","utmContent","utmTerm"],X=["device","browser","os","country"],pe=["lcp","inp","cls","fcp","ttfb"],ne=["path","title","device","browser"],re=["country","region","referrer","channel"],le=["unresolved","resolved","ignored"],fe=["release","environment","browser","urlPath"],Ye=`umami v${Ke} - Read-only CLI for Umami v3 analytics (self-hosted & Cloud)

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
    ${Ht.join(", ")}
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
  --period <PERIOD>    Relative period (${ie.join(", ")}; default: 7d)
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
  umami realtime --site <SITE> [--timezone <TZ>] [--param KEY=VALUE]... [--timeout <MS>] [--pretty]

DESCRIPTION
  Return the live realtime snapshot via GET /api/realtime/:websiteId with recent events,
  active countries, referrers, URLs, totals, and short-term series for the last 30 minutes.
  The realtime command defaults to UTC and ignores UMAMI_TIMEZONE.
  Passing --timezone <TZ> shifts series buckets to that IANA timezone, while individual
  event createdAt timestamps remain UTC.

OPTIONS
  --site <SITE>        REQUIRED. Website, link, or pixel UUID, domain, slug, or exact name
  --timezone <TZ>      IANA timezone for series buckets; defaults to UTC and ignores
                       UMAMI_TIMEZONE. Individual event createdAt timestamps remain UTC.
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
  If --unit is omitted, granularity is auto-selected (minute <= 60m, hour <= 48h, day <= 6mo,
  month <= 24mo, year > 24mo). If an explicit --unit exceeds Umami's server ceiling (minute > 60m,
  hour > 30d, day > 7 calendar months), it is promoted and "requestedUnit" is included in output.

OPTIONS
  --site <SITE>        REQUIRED. Website, link, or pixel UUID, domain, slug, or exact name
  --unit <UNIT>        Bucket size: ${Z.join(", ")} (auto-selected if omitted)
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
  --unit <UNIT>        Time bucket for --series: ${Z.join(", ")} (auto-selected if omitted)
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
  ${ye.join(", ")}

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
                               --breakdown ${X.join("|")}, or --definition)
    --type + --value:          Ad-hoc goal conversion stats (GET /api/websites/:websiteId/goals/stats)

OPTIONS
  --site <SITE>           REQUIRED. Website, link, or pixel UUID, domain, slug, or exact name
  --id <GOAL_ID>          Saved goal UUID
  --stats                 With --id: conversion stats (default when --id is given)
  --summary               With --id: goal summary totals
  --chart                 With --id: goal conversion time series
  --breakdown <FIELD>     With --id: breakdown by ${X.join(", ")}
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
                               --breakdown ${X.join("|")}, or --definition)
    --step ... (2 to 8 steps): Ad-hoc funnel conversion stats (GET /api/websites/:websiteId/funnels/stats)

OPTIONS
  --site <SITE>           REQUIRED. Website, link, or pixel UUID, domain, slug, or exact name
  --id <FUNNEL_ID>        Saved funnel UUID
  --stats                 With --id: step conversion stats (default when --id is given)
  --chart                 With --id: funnel conversion time series
  --times                 With --id: step-to-step conversion timing distribution
  --breakdown <FIELD>     With --id: breakdown by ${X.join(", ")}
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
  umami performance --site <SITE> [--chart | --type <${ne.join("|")}>]
                    [--metric <${pe.join("|")}>] [--unit <UNIT>] [--limit <N>]
                    [--period <PERIOD> | --start <VAL> --end <VAL>] [--timezone <TZ>]
                    [--param KEY=VALUE]... [--timeout <MS>] [--pretty]

DESCRIPTION
  Inspect Core Web Vitals and browser performance metrics (LCP, INP, CLS, FCP, TTFB):
    Default:         Aggregate Web Vitals summary (GET /api/websites/:websiteId/performance/stats)
    --chart:         Performance time series (GET /api/websites/:websiteId/performance/chart)
    --type <TYPE>:   Performance grouped by ${ne.join(", ")} (GET /api/websites/:websiteId/performance/metrics)

OPTIONS
  --site <SITE>        REQUIRED. Website, link, or pixel UUID, domain, slug, or exact name
  --chart              Fetch performance time series
  --type <TYPE>        Group metrics by: ${ne.join(", ")}
  --metric <METRIC>    Specific Web Vital: ${pe.join(", ")}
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
               [--status <${le.join("|")}>] [--release <VER>] [--environment <ENV>]
               [--browser <NAME>] [--url-path <PATH>] [--search <TEXT>] [--limit <1..100>] [--page <N>]
               [--period <PERIOD> | --start <VAL> --end <VAL>] [--timezone <TZ>] [--timeout <MS>] [--pretty]

DESCRIPTION
  Inspect tracked client JavaScript errors in Umami v3:
    Default:                   Paginated error issues (GET /api/websites/:websiteId/errors)
    --stats:                   Error volume and issue counts (GET /api/websites/:websiteId/errors/stats)
    --values <FIELD>:          Distinct values for ${fe.join(", ")}
    --issue <ISSUE_ID>:        Single error issue detail + stats, occurrences (--events), or field values (--values)

OPTIONS
  --site <SITE>          REQUIRED. Website, link, or pixel UUID, domain, slug, or exact name
  --stats                Fetch aggregate error statistics
  --values <FIELD>       Return distinct values for: ${fe.join(", ")}
  --issue <ISSUE_ID>     Inspect a specific error issue ID
  --events               With --issue: list individual error occurrences
  --status <STATUS>      Filter issues by status: ${le.join(", ")}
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
  umami revenue --site <SITE> --currency <CODE> [--chart | --type <${re.join("|")}> | --sessions]
                [--unit <UNIT>] [--compare prev|yoy] [--limit <N>] [--page <N>] [--search <TEXT>]
                [--period <PERIOD> | --start <VAL> --end <VAL>] [--timezone <TZ>]
                [--param KEY=VALUE]... [--timeout <MS>] [--pretty]

DESCRIPTION
  Inspect e-commerce and conversion revenue tracked in Umami v3:
    Default:        Aggregate revenue totals + comparison (GET /api/websites/:websiteId/revenue/stats)
    --chart:        Revenue time series (GET /api/websites/:websiteId/revenue/chart)
    --type <TYPE>:  Revenue grouped by ${re.join(", ")} (GET /api/websites/:websiteId/revenue/metrics)
    --sessions:     Paginated visitor sessions with revenue (GET /api/websites/:websiteId/revenue/sessions)

OPTIONS
  --site <SITE>        REQUIRED. Website, link, or pixel UUID, domain, slug, or exact name
  --currency <CODE>    REQUIRED. 3-letter ISO currency code (e.g. USD, EUR, GBP, TRY)
  --chart              Fetch revenue time series
  --type <TYPE>        Group revenue by: ${re.join(", ")}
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
`};var Xt=new Set(Ue),Bt=new Set(ye),gt=new Set(X),Jt=new Set(pe),Zt=new Set(ne),Qt=new Set(re),ei=new Set(le),ti=new Set(fe),ii=5000,ni={help:{type:"boolean",short:"h"},timeout:{type:"string"},pretty:{type:"boolean"}},C={period:{type:"string"},start:{type:"string"},end:{type:"string"},timezone:{type:"string"}},M={param:{type:"string",multiple:!0}},x={site:{type:"string"}};function qe(e,t){return`${t?JSON.stringify(e,null,2):JSON.stringify(e)}
`}function se(e,t){process.stdout.write(qe(e,t))}function ri(e,t,i){if(e instanceof d){let r={code:e.code,message:K(e.message,t)};if(e.details)r.details=e.details;return process.stderr.write(qe({error:r},i)),e.exitCode}let n=e instanceof Error?e.message:String(e);return process.stderr.write(qe({error:{code:"UNEXPECTED_ERROR",message:K(n,t)}},i)),Ne}function ae(e,t,i=!1){try{let n=jt({args:e,options:{...ni,...t},allowPositionals:i,strict:!0});return{values:n.values,positionals:n.positionals}}catch(n){let r=n instanceof Error?n.message:"Invalid CLI arguments.";throw new d(`${r} Run with --help for usage details.`,{code:"INVALID_ARGS"})}}function b(e,t){let i=e[t];return typeof i==="string"?i:void 0}function S(e,t){return e[t]===!0}function D(e,t){let i=e[t];if(Array.isArray(i))return i.filter((n)=>typeof n==="string");return typeof i==="string"?[i]:[]}function _(e,t,i={}){let n=b(e,t);if(n===void 0)return;let r=n.trim();if(!/^-?\d+$/.test(r))throw new d(`--${t} must be an integer, got '${n}'.`,{code:"INVALID_ARGS"});let s=Number.parseInt(r,10);if(!Number.isSafeInteger(s))throw new d(`--${t} is out of range.`,{code:"INVALID_ARGS"});if(i.min!==void 0&&s<i.min)throw new d(`--${t} must be at least ${i.min}.`,{code:"INVALID_ARGS"});if(i.max!==void 0&&s>i.max)throw new d(`--${t} must be at most ${i.max}.`,{code:"INVALID_ARGS"});return s}function Re(e){return _(e,"timeout",{min:100,max:300000})??Oe}function H(e,t){let i=e.trim();if(!i||/[/?#\\\s\x00-\x1f\x7f]/.test(i)||i==="."||i==="..")throw new d(`Invalid ${t} '${e}'.`,{code:"INVALID_ARGS"});return encodeURIComponent(i)}function ee(e,t,i,n){let r=b(e,t);if(r===void 0)return;let s=r.trim();if(!i.has(s))throw new d(`Invalid --${t} '${r}'. Valid values: ${n.join(", ")}.`,{code:"INVALID_ARGS"});return s}function si(e,t){if(e.length>0&&t!==void 0)throw new d("Use either repeatable --step or --steps <JSON>, not both.",{code:"INVALID_ARGS"});let i=[];if(t!==void 0){let n;try{n=JSON.parse(t)}catch{throw new d("--steps must be valid JSON (array of {type, value} step objects).",{code:"INVALID_ARGS"})}if(!Array.isArray(n))throw new d("--steps must be a JSON array of 2 to 8 step objects.",{code:"INVALID_ARGS"});i=n.map((r,s)=>{if(!N(r)||r.type!=="path"&&r.type!=="event"||typeof r.value!=="string"||!r.value.trim())throw new d(`Invalid step at index ${s} in --steps: expected {"type":"path"|"event","value":"..."}.`,{code:"INVALID_ARGS"});return{type:r.type,value:r.value.trim(),...r.filters!==void 0?{filters:r.filters}:{}}})}else i=e.map((n)=>{let r=n.indexOf(":"),s=r>0?n.slice(0,r).trim():"",a=r>0?n.slice(r+1).trim():"";if(s!=="path"&&s!=="event"||!a)throw new d(`Invalid --step '${n}'. Expected 'path:<URL_PATH>' or 'event:<EVENT_NAME>' (for example --step path:/pricing or --step event:signup).`,{code:"INVALID_ARGS"});return{type:s,value:a}});if(i.length<2||i.length>8)throw new d(`Ad-hoc funnels require between 2 and 8 steps (got ${i.length}).`,{code:"INVALID_ARGS"});return i}function ve(e){let t=b(e,"compare");if(t===void 0)return;if(t!=="prev"&&t!=="yoy")throw new d(`Invalid --compare '${t}'. Expected 'prev' or 'yoy'.`,{code:"INVALID_ARGS"});return t}function ai(e,t){return Ge({period:b(e,"period"),start:b(e,"start"),end:b(e,"end"),timezone:b(e,"timezone")??t})}async function L(e){let t=ai(e.values,e.creds.timezone);if(t.period!=="all"||!e.site)return t;let i=await h({baseUrl:e.creds.url,apiKey:e.creds.key,path:`/api/websites/${e.site.id}/daterange`,timeoutMs:e.timeoutMs});if(N(i)){let r=typeof i.startDate==="string"?i.startDate:typeof i.mindate==="string"?i.mindate:void 0,s=typeof i.endDate==="string"?i.endDate:typeof i.maxdate==="string"?i.maxdate:void 0;if(r){let a=Date.parse(r);if(Number.isFinite(a)&&a>=0){let o=Date.now(),u=s?Date.parse(s):Number.NaN,m=Math.min(a,o),p=Number.isFinite(u)?Math.max(o,u):o;return{startAt:m,endAt:p,startIso:new Date(m).toISOString(),endIso:new Date(p).toISOString(),timezone:t.timezone,period:"all"}}}}return{...Ge({period:"today",timezone:t.timezone}),period:"all"}}function R(e){return{startAt:e.startAt,endAt:e.endAt,timezone:e.timezone}}async function oi(e){if(process.stdin.isTTY)throw new d("--key-stdin requires piping the API key via stdin (for example: printf '%s' '<KEY>' | umami config set --url '<URL>' --key-stdin), or run 'umami config init' interactively.",{code:"INVALID_ARGS"});let t=Math.min(e,ii),i=await new Promise((n,r)=>{let s=[],a=process.stdin,o=()=>{clearTimeout(u),a.removeListener("data",m),a.removeListener("end",p),a.removeListener("error",f),a.pause()},u=setTimeout(()=>{o(),r(new d(`Timed out waiting for API key on stdin after ${t}ms. Pipe the key and close stdin (for example: printf '%s' '<KEY>' | umami config set --url '<URL>' --key-stdin).`,{code:"STDIN_TIMEOUT"}))},t),m=(l)=>{s.push(typeof l==="string"?Buffer.from(l):l)},p=()=>{o(),n(Buffer.concat(s).toString("utf8").trim())},f=(l)=>{o(),r(new d(`Failed to read API key from stdin: ${l.message}`,{code:"STDIN_ERROR"}))};a.on("data",m),a.once("end",p),a.once("error",f),a.resume()});return J(i)}async function ht(e){let t=Wt({input:process.stdin,output:process.stderr});return new Promise((i)=>{t.question(e,(n)=>{t.close(),i(n.trim())})})}async function mi(e){return process.stderr.write(e),new Promise((t,i)=>{let n=process.stdin,r=n.isRaw;if(n.isTTY&&typeof n.setRawMode==="function")n.setRawMode(!0);n.resume();let s="",a=!1,o=()=>{if(a)return;if(a=!0,n.removeListener("data",p),n.removeListener("end",u),n.removeListener("error",m),n.isTTY&&typeof n.setRawMode==="function")n.setRawMode(Boolean(r));n.pause()},u=()=>{if(a)return;o(),process.stderr.write(`
`),i(new d("Interactive setup cancelled: input stream closed.",{code:"CANCELLED"}))},m=(f)=>{if(a)return;o(),process.stderr.write(`
`),i(new d(`Failed to read API key: ${f.message}`,{code:"STDIN_ERROR"}))},p=(f)=>{let l=f.toString("utf8");for(let y of l){if(y==="\x03"||y==="\x04"){o(),process.stderr.write(`
`),i(new d("Interactive setup cancelled by user.",{code:"CANCELLED"}));return}if(y==="\r"||y===`
`){o(),process.stderr.write(`
`),t(s.trim());return}if(y===""||y==="\b"){if(s.length>0)s=s.slice(0,-1),process.stderr.write("\b \b");continue}if(y>=" ")s+=y,process.stderr.write("*")}};n.on("data",p),n.once("end",u),n.once("error",m)})}async function Fe(e,t,i){let n=Date.now(),r=!1;try{let p=await h({baseUrl:e,apiKey:t,path:"/api/heartbeat",timeoutMs:i});r=N(p)?p.ok!==!1:!0}catch{r=!1}let s=Date.now()-n,a=Date.now(),o=await h({baseUrl:e,apiKey:t,path:"/api/websites",params:{page:1,pageSize:1,includeTeams:!0},timeoutMs:i}),u=Date.now()-a;if(!N(o)||!Array.isArray(o.data))throw new P(null,"Unexpected response shape from /api/websites during verification.","UNEXPECTED_RESPONSE");let m=ue(o.count)??o.data.length;return{heartbeat:{ok:r,latencyMs:s},auth:{ok:!0,accessibleWebsites:m,latencyMs:u}}}function ui(e,t){if(!N(e))throw new P(null,`Unexpected response shape from /metrics/expanded: row ${t} is not an object.`,"UNEXPECTED_RESPONSE");let i={};for(let n of we){let r=ue(e[n]);if(r===null)throw new P(null,`Unexpected response shape from /metrics/expanded: row ${t} has missing or non-numeric '${n}'.`,"UNEXPECTED_RESPONSE");i[n]=r}return{name:typeof e.name==="string"?e.name:String(e.name??e.x??""),...i,...de(i)}}async function di(e,t){let i=e[0];if(!i||i==="--help"||i==="-h"){process.stdout.write(T.config);return}let n=e.slice(1);if(i==="status"){let{values:r}=ae(n,{});if(S(r,"help")){process.stdout.write(T["config status"]);return}let s=te();t.value=s.key,se({configured:Boolean(s.url&&s.key),url:s.url??null,urlSource:s.urlSource,keyConfigured:Boolean(s.key),keySource:s.keySource,timezone:s.timezone,timezoneSource:s.timezoneSource,configRoot:s.configRoot,configFile:s.configFile,fileExists:s.fileExists,fileError:s.fileError??null},S(r,"pretty"));return}if(i==="clear"){let{values:r}=ae(n,{});if(S(r,"help")){process.stdout.write(T["config clear"]);return}let s=it();se({cleared:s.removed,filePath:s.filePath},S(r,"pretty"));return}if(i==="test"){let{values:r}=ae(n,{});if(S(r,"help")){process.stdout.write(T["config test"]);return}let s=Re(r),a=te();t.value=a.key;let o=ke(a),u=await Fe(o.url,o.key,s);se({ok:!0,url:o.url,...u},S(r,"pretty"));return}if(i==="set"){let{values:r}=ae(n,{url:{type:"string"},key:{type:"string"},"key-stdin":{type:"boolean"},timezone:{type:"string"},"skip-verify":{type:"boolean"}});if(S(r,"help")){process.stdout.write(T["config set"]);return}let s=b(r,"url"),a=b(r,"key"),o=S(r,"key-stdin"),u=b(r,"timezone"),m=S(r,"skip-verify"),p=Re(r);if(a!==void 0&&o)throw new d("Use either --key-stdin or --key, not both.",{code:"INVALID_ARGS"});let f;if(o)f=await oi(p);else if(a!==void 0)f=J(a);let l=s!==void 0?q(s):void 0,y=u!==void 0?z(u):void 0;if(l===void 0&&f===void 0&&y===void 0)throw new d("Provide at least one of --url, --key-stdin, --key, or --timezone. Run 'umami config set --help' for examples.",{code:"MISSING_ARG"});let{merged:E}=xe({url:l,key:f,timezone:y});t.value=E.key;let c;if(!m&&E.url&&E.key)c=await Fe(E.url,E.key,p);let g=Le({url:l,key:f,timezone:y});se({saved:!0,filePath:g.filePath,url:g.saved.url??null,keyConfigured:g.saved.keyConfigured,timezone:g.saved.timezone??null,verified:Boolean(c),...c?{verification:c}:{}},S(r,"pretty"));return}if(i==="init"){let{values:r}=ae(n,{"skip-verify":{type:"boolean"}});if(S(r,"help")){process.stdout.write(T["config init"]);return}if(!process.stdin.isTTY)throw new d("'umami config init' requires an interactive terminal. In non-interactive environments, run: printf '%s' '<API_KEY>' | umami config set --url '<URL>' --key-stdin",{code:"NON_INTERACTIVE"});let s=Re(r),a=S(r,"skip-verify"),o=te(),u=o.url?`Umami URL [${o.url}]: `:"Umami URL (for example https://analytics.example.com or https://api.umami.is/v1): ",m=await ht(u)||o.url||"",p=q(m),f=o.key?"Umami API key [leave blank to keep existing]: ":"Umami API key: ",l=await mi(f),y=l?J(l):o.key;if(!y)throw new d("Umami API key is required.",{code:"INVALID_KEY"});t.value=y;let E=`Default IANA timezone [${o.timezone}]: `,c=await ht(E),g=c?z(c):o.timezone,v;if(!a)v=await Fe(p,y,s);let w=Le({url:p,key:y,timezone:g});se({saved:!0,filePath:w.filePath,url:w.saved.url??null,keyConfigured:w.saved.keyConfigured,timezone:w.saved.timezone??null,verified:Boolean(v),...v?{verification:v}:{}},S(r,"pretty"));return}throw new d(`Unknown config subcommand '${i}'. Valid subcommands: status, init, set, test, clear.`,{code:"UNKNOWN_COMMAND"})}var ci={heartbeat:{help:T.heartbeat,options:{url:{type:"string"}},async run({values:e,timeoutMs:t,secretRef:i}){let n=b(e,"url"),r=te(),s,a;if(n){if(s=q(n),r.url&&r.url===s)a=r.key}else{if(!r.url)throw new d("No Umami URL configured. Pass --url <URL>, set UMAMI_URL, or configure with 'umami config set'.",{code:"CONFIG_MISSING",exitCode:2});s=r.url,a=r.key}i.value=a;let o=Date.now(),u=await h({baseUrl:s,apiKey:a,path:"/api/heartbeat",timeoutMs:t}),m=Date.now()-o;return{ok:N(u)?u.ok!==!1:!0,url:s,latencyMs:m,response:u}}},websites:{help:T.websites,options:{...x,search:{type:"string"},"no-teams":{type:"boolean"}},requiresAuth:!0,async run({values:e,creds:t,timeoutMs:i}){let n=b(e,"site");if(n!==void 0)return{website:await me({baseUrl:t.url,apiKey:t.key,identifier:n,websitesOnly:!0,timeoutMs:i})};let r=await Ae({baseUrl:t.url,apiKey:t.key,search:b(e,"search"),includeTeams:!S(e,"no-teams"),timeoutMs:i});return{count:r.length,websites:r}}},summary:{help:T.summary,options:{...x,...C,...M,"active-only":{type:"boolean"},compare:{type:"string"}},requiresAuth:!0,async run({values:e,creds:t,timeoutMs:i}){let n=b(e,"site"),r=S(e,"active-only"),s=n!==void 0,a=s?[I(await me({baseUrl:t.url,apiKey:t.key,identifier:n,timeoutMs:i}))]:(await Ae({baseUrl:t.url,apiKey:t.key,includeTeams:!0,timeoutMs:i})).map(I);if(r){let w=await Ee(a,5,async(O)=>{try{let F=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${O.id}/active`,timeoutMs:i});return{ok:!0,site:O,active:Se(F)}}catch(F){if(s||!(F instanceof P))throw F;return{ok:!1,site:O,error:{code:F.code,message:F.message,status:F.status}}}}),A=w.filter((O)=>O.ok).map((O)=>({site:O.site,active:O.active})),U=w.filter((O)=>!O.ok).map((O)=>({site:O.site,error:O.error}));if(a.length>0&&A.length===0&&U.length>0)throw new P(U[0].error.status,`All ${U.length} websites failed: ${U[0].error.message}`,U[0].error.code);let Y=A.reduce((O,F)=>O+F.active,0);return{siteCount:A.length,...U.length>0?{failedCount:U.length}:{},totalActive:Y,sites:A,...U.length>0?{errors:U}:{}}}let o=await L({values:e,creds:t,site:s?a[0]:void 0,timeoutMs:i}),u=ve(e)??"prev",m=k(D(e,"param")),p=await Ee(a,5,async(w)=>{try{let[A,U]=await Promise.all([h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${w.id}/stats`,params:{...R(o),compare:u,...m},timeoutMs:i}),h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${w.id}/active`,timeoutMs:i})]);return{ok:!0,site:w,active:Se(U),stats:ze(A)}}catch(A){if(s||!(A instanceof P))throw A;return{ok:!1,site:w,error:{code:A.code,message:A.message,status:A.status}}}}),f=p.filter((w)=>w.ok).map(({site:w,active:A,stats:U})=>({site:w,active:A,stats:U})),l=p.filter((w)=>!w.ok).map(({site:w,error:A})=>({site:w,error:A}));if(a.length>0&&f.length===0&&l.length>0)throw new P(l[0].error.status,`All ${l.length} websites failed: ${l[0].error.message}`,l[0].error.code);let y={pageviews:0,visitors:0,visits:0,bounces:0,totaltime:0},E={pageviews:0,visitors:0,visits:0,bounces:0,totaltime:0},c=0,g=!1;for(let w of f){c+=w.active;for(let A of we)if(y[A]+=w.stats[A],w.stats.comparison)g=!0,E[A]+=w.stats.comparison[A]}let v={...y,...de(y),active:c,...g?{comparison:{...E,...de(E)}}:{}};return{range:o,compare:u,siteCount:f.length,...l.length>0?{failedCount:l.length}:{},totals:v,sites:f,...l.length>0?{errors:l}:{}}}},stats:{help:T.stats,options:{...x,...C,...M,compare:{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:n}){let r=await L({values:e,creds:t,site:i,timeoutMs:n}),s=ve(e)??"prev",a=k(D(e,"param")),o=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/stats`,params:{...R(r),compare:s,...a},timeoutMs:n});return{site:I(i),range:r,compare:s,stats:ze(o)}}},active:{help:T.active,options:{...x},requiresAuth:!0,requiresSite:!0,async run({creds:e,site:t,timeoutMs:i}){let n=await h({baseUrl:e.url,apiKey:e.key,path:`/api/websites/${t.id}/active`,timeoutMs:i});return{site:I(t),visitors:Se(n)}}},realtime:{help:T.realtime,options:{...x,...M,timezone:{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:n}){let r=b(e,"timezone"),s=r!==void 0?z(r):void 0,a=k(D(e,"param")),u=(a.timezone!==void 0?z(String(a.timezone)):void 0)??s,m=await h({baseUrl:t.url,apiKey:t.key,path:`/api/realtime/${i.id}`,params:{...a,...u!==void 0?{timezone:u}:{}},timeoutMs:n});return{site:I(i),timezone:u??"UTC",data:m}}},pageviews:{help:T.pageviews,options:{...x,...C,...M,unit:{type:"string"},compare:{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:n}){let r=await L({values:e,creds:t,site:i,timeoutMs:n}),{unit:s,requestedUnit:a}=Q(r.startAt,r.endAt,b(e,"unit")),o=ve(e),u=k(D(e,"param")),m=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/pageviews`,params:{...R(r),unit:s,compare:o,...u},timeoutMs:n});return{site:I(i),range:r,unit:s,...a?{requestedUnit:a}:{},...o?{compare:o}:{},data:m}}},metrics:{help:T.metrics,options:{...x,...C,...M,type:{type:"string"},expanded:{type:"boolean"},limit:{type:"string"},offset:{type:"string"},search:{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:n}){let r=b(e,"type")?.trim();if(!r)throw new d(`--type <TYPE> is required for 'metrics'. Valid types: ${Ue.join(", ")}.`,{code:"MISSING_ARG"});if(!Xt.has(r))throw new d(`Unsupported metric --type '${r}'. Valid types: ${Ue.join(", ")}.`,{code:"INVALID_ARGS"});let s=S(e,"expanded"),a=_(e,"limit",{min:1}),o=_(e,"offset",{min:0}),u=b(e,"search"),m=await L({values:e,creds:t,site:i,timeoutMs:n}),p=k(D(e,"param")),f=s?`/api/websites/${i.id}/metrics/expanded`:`/api/websites/${i.id}/metrics`,l=await h({baseUrl:t.url,apiKey:t.key,path:f,params:{...R(m),type:r,limit:a,offset:o,search:u,...p},timeoutMs:n});if(!Array.isArray(l))throw new P(null,`Unexpected response shape from ${f}: expected a JSON array.`,"UNEXPECTED_RESPONSE");let y=s?l.map((E,c)=>ui(E,c)):l;return{site:I(i),range:m,type:r,expanded:s,count:y.length,rows:y}}},events:{help:T.events,options:{...x,...C,...M,series:{type:"boolean"},stats:{type:"boolean"},unit:{type:"string"},limit:{type:"string"},page:{type:"string"},search:{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:n}){let r=S(e,"series"),s=S(e,"stats");if(r&&s)throw new d("Use either --series or --stats, not both.",{code:"INVALID_ARGS"});let a=await L({values:e,creds:t,site:i,timeoutMs:n}),o=k(D(e,"param"));if(r){let{unit:l,requestedUnit:y}=Q(a.startAt,a.endAt,b(e,"unit")),E=_(e,"limit",{min:1}),c=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/events/series`,params:{...R(a),unit:l,limit:E,...o},timeoutMs:n});return{site:I(i),range:a,mode:"series",unit:l,...y?{requestedUnit:y}:{},data:c}}if(s){let l=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/events/stats`,params:{...R(a),...o},timeoutMs:n});return{site:I(i),range:a,mode:"stats",data:l}}let u=_(e,"limit",{min:1})??20,m=_(e,"page",{min:1})??1,p=b(e,"search"),f=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/events`,params:{...R(a),page:m,pageSize:u,search:p,...o},timeoutMs:n});return{site:I(i),range:a,mode:"list",data:f}}},sessions:{help:T.sessions,options:{...x,...C,...M,id:{type:"string"},activity:{type:"boolean"},properties:{type:"boolean"},stats:{type:"boolean"},weekly:{type:"boolean"},limit:{type:"string"},page:{type:"string"},search:{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:n}){let r=b(e,"id"),s=S(e,"activity"),a=S(e,"properties"),o=S(e,"stats"),u=S(e,"weekly");if([r!==void 0,o,u].filter(Boolean).length>1)throw new d("Combine at most one of --id, --stats, or --weekly.",{code:"INVALID_ARGS"});if((s||a)&&r===void 0)throw new d("--activity and --properties require --id <SESSION_ID>.",{code:"INVALID_ARGS"});if(s&&a)throw new d("Use either --activity or --properties with --id, not both.",{code:"INVALID_ARGS"});if(r!==void 0){let g=H(r,"--id");if(a){let w=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/sessions/${g}/properties`,timeoutMs:n});return{site:I(i),sessionId:r.trim(),mode:"properties",data:w}}if(s){let w=await L({values:e,creds:t,site:i,timeoutMs:n}),A=k(D(e,"param")),U=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/sessions/${g}/activity`,params:{startAt:w.startAt,endAt:w.endAt,...A},timeoutMs:n});return{site:I(i),sessionId:r.trim(),range:w,mode:"activity",data:U}}let v=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/sessions/${g}`,timeoutMs:n});return{site:I(i),sessionId:r.trim(),mode:"detail",session:v}}let p=await L({values:e,creds:t,site:i,timeoutMs:n}),f=k(D(e,"param"));if(o){let g=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/sessions/stats`,params:{startAt:p.startAt,endAt:p.endAt,...f},timeoutMs:n});return{site:I(i),range:p,mode:"stats",data:g}}if(u){let g=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/sessions/weekly`,params:{...R(p),...f},timeoutMs:n});return{site:I(i),range:p,mode:"weekly",data:g}}let l=_(e,"limit",{min:1})??20,y=_(e,"page",{min:1})??1,E=b(e,"search"),c=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/sessions`,params:{...R(p),page:y,pageSize:l,search:E,...f},timeoutMs:n});return{site:I(i),range:p,mode:"list",data:c}}},links:{help:T.links,options:{search:{type:"string"},id:{type:"string"},"no-teams":{type:"boolean"}},requiresAuth:!0,async run({values:e,creds:t,timeoutMs:i}){let n=b(e,"id");if(n!==void 0){let s=H(n,"--id"),a=await h({baseUrl:t.url,apiKey:t.key,path:`/api/links/${s}`,timeoutMs:i});if(!N(a)||typeof a.id!=="string")throw new d(`Link '${n.trim()}' not found.`,{code:"NOT_FOUND"});return{link:a}}let r=await Ve({baseUrl:t.url,apiKey:t.key,search:b(e,"search"),includeTeams:!S(e,"no-teams"),timeoutMs:i});return{count:r.length,links:r}}},pixels:{help:T.pixels,options:{search:{type:"string"},id:{type:"string"},"no-teams":{type:"boolean"}},requiresAuth:!0,async run({values:e,creds:t,timeoutMs:i}){let n=b(e,"id");if(n!==void 0){let s=H(n,"--id"),a=await h({baseUrl:t.url,apiKey:t.key,path:`/api/pixels/${s}`,timeoutMs:i});if(!N(a)||typeof a.id!=="string")throw new d(`Pixel '${n.trim()}' not found.`,{code:"NOT_FOUND"});return{pixel:a}}let r=await $e({baseUrl:t.url,apiKey:t.key,search:b(e,"search"),includeTeams:!S(e,"no-teams"),timeoutMs:i});return{count:r.length,pixels:r}}},teams:{help:T.teams,options:{id:{type:"string"},members:{type:"boolean"}},requiresAuth:!0,async run({values:e,creds:t,timeoutMs:i}){let n=b(e,"id"),r=S(e,"members");if(r&&n===void 0)throw new d("--members requires --id <TEAM_ID>.",{code:"INVALID_ARGS"});if(n!==void 0){let a=H(n,"--id"),o=await h({baseUrl:t.url,apiKey:t.key,path:`/api/teams/${a}`,timeoutMs:i});if(!N(o)||typeof o.id!=="string")throw new d(`Team '${n.trim()}' not found.`,{code:"NOT_FOUND"});if(!r)return{team:o};let u=await j({baseUrl:t.url,apiKey:t.key,path:`/api/teams/${a}/users`,parseItem:(m)=>{if(!N(m))return null;let p=typeof m.id==="string"?m.id:typeof m.userId==="string"?m.userId:null;return p?{...m,id:p}:null},timeoutMs:i});return{team:o,memberCount:u.length,members:u}}let s=await _e({baseUrl:t.url,apiKey:t.key,timeoutMs:i});return{count:s.length,teams:s}}},boards:{help:T.boards,options:{search:{type:"string"},id:{type:"string"},dashboard:{type:"boolean"},"no-teams":{type:"boolean"}},requiresAuth:!0,async run({values:e,creds:t,timeoutMs:i}){let n=b(e,"id"),r=S(e,"dashboard");if(n!==void 0&&r)throw new d("Use either --id or --dashboard, not both.",{code:"INVALID_ARGS"});if(r)return{board:await h({baseUrl:t.url,apiKey:t.key,path:"/api/dashboard",timeoutMs:i})};if(n!==void 0){let a=H(n,"--id"),o=await h({baseUrl:t.url,apiKey:t.key,path:`/api/boards/${a}`,timeoutMs:i});if(!N(o)||typeof o.id!=="string")throw new d(`Board '${n.trim()}' not found.`,{code:"NOT_FOUND"});return{board:o}}let s=await ct({baseUrl:t.url,apiKey:t.key,search:b(e,"search"),includeTeams:!S(e,"no-teams"),timeoutMs:i});return{count:s.length,boards:s}}},retention:{help:T.retention,options:{...x,...C,...M},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:n}){let r=await L({values:e,creds:t,site:i,timeoutMs:n}),s=k(D(e,"param")),a=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/retention`,params:{...R(r),...s},timeoutMs:n});return{site:I(i),range:r,data:a}}},breakdown:{help:T.breakdown,options:{...x,...C,...M,fields:{type:"string",multiple:!0}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:n}){let r=D(e,"fields").flatMap((m)=>m.split(",")).map((m)=>m.trim()).filter(Boolean),s=Array.from(new Set(r));if(s.length===0)throw new d(`--fields <DIM1,DIM2,...> is required for 'breakdown'. Valid dimensions: ${ye.join(", ")}.`,{code:"MISSING_ARG"});for(let m of s)if(!Bt.has(m))throw new d(`Unsupported breakdown field '${m}'. Valid dimensions: ${ye.join(", ")}.`,{code:"INVALID_ARGS"});let a=await L({values:e,creds:t,site:i,timeoutMs:n}),o=k(D(e,"param")),u=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/breakdown`,params:{...R(a),fields:JSON.stringify(s),...o},timeoutMs:n});return{site:I(i),range:a,fields:s,data:u}}},journeys:{help:T.journeys,options:{...x,...C,...M,steps:{type:"string"},"start-step":{type:"string"},"end-step":{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:n}){let r=_(e,"steps",{min:2,max:7})??3,s=b(e,"start-step")?.trim()||void 0,a=b(e,"end-step")?.trim()||void 0,o=await L({values:e,creds:t,site:i,timeoutMs:n}),u=k(D(e,"param")),m=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/journeys`,params:{...R(o),steps:r,startStep:s,endStep:a,...u},timeoutMs:n});return{site:I(i),range:o,steps:r,...s?{startStep:s}:{},...a?{endStep:a}:{},data:m}}},attribution:{help:T.attribution,options:{...x,...C,...M,type:{type:"string"},step:{type:"string"},model:{type:"string"},currency:{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:n}){let r=b(e,"type")?.trim();if(r!=="path"&&r!=="event")throw new d("--type <path|event> is required for 'attribution'.",{code:r?"INVALID_ARGS":"MISSING_ARG"});let s=b(e,"step")?.trim();if(!s)throw new d("--step <TARGET> is required for 'attribution'.",{code:"MISSING_ARG"});let a=b(e,"model")?.trim()??"first-click";if(a!=="first-click"&&a!=="last-click")throw new d("Invalid --model. Expected 'first-click' or 'last-click'.",{code:"INVALID_ARGS"});let o=b(e,"currency")?.trim().toUpperCase()||void 0,u=await L({values:e,creds:t,site:i,timeoutMs:n}),m=k(D(e,"param")),p=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/attribution`,params:{...R(u),model:a,type:r,step:s,currency:o,...m},timeoutMs:n});return{site:I(i),range:u,model:a,type:r,step:s,...o?{currency:o}:{},data:p}}},goals:{help:T.goals,options:{...x,...C,...M,id:{type:"string"},stats:{type:"boolean"},summary:{type:"boolean"},chart:{type:"boolean"},breakdown:{type:"string"},definition:{type:"boolean"},type:{type:"string"},value:{type:"string"},search:{type:"string"},unit:{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:n}){let r=b(e,"id"),s=b(e,"type")?.trim(),a=b(e,"value")?.trim(),o=S(e,"stats"),u=S(e,"summary"),m=S(e,"chart"),p=ee(e,"breakdown",gt,X),f=S(e,"definition");if(r!==void 0){if(s!==void 0||a!==void 0)throw new d("Do not combine --id with ad-hoc --type/--value.",{code:"INVALID_ARGS"});if([o,u,m,p!==void 0,f].filter(Boolean).length>1)throw new d("Combine at most one of --stats, --summary, --chart, --breakdown, or --definition with --id.",{code:"INVALID_ARGS"});let E=H(r,"--id"),c=r.trim();if(f){let U=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/goals/${E}`,timeoutMs:n});return{site:I(i),goalId:c,mode:"definition",goal:U}}let g=await L({values:e,creds:t,site:i,timeoutMs:n}),v=k(D(e,"param"));if(p!==void 0){let U=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/goals/${E}/breakdown`,params:{...R(g),field:p,...v},timeoutMs:n});return{site:I(i),goalId:c,range:g,mode:"breakdown",field:p,data:U}}if(m){let{unit:U,requestedUnit:Y}=Q(g.startAt,g.endAt,b(e,"unit")),O=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/goals/${E}/chart`,params:{...R(g),unit:U,...v},timeoutMs:n});return{site:I(i),goalId:c,range:g,mode:"chart",unit:U,...Y?{requestedUnit:Y}:{},data:O}}let w=u?"summary":"stats",A=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/goals/${E}/${w}`,params:{...R(g),...v},timeoutMs:n});return{site:I(i),goalId:c,range:g,mode:w,data:A}}if(o||u||m||p!==void 0||f)throw new d("--stats, --summary, --chart, --breakdown, and --definition require --id <GOAL_ID>.",{code:"INVALID_ARGS"});if(s!==void 0||a!==void 0){if(s!=="path"&&s!=="event"||!a)throw new d("Ad-hoc goal queries require both --type <path|event> and --value <TARGET>.",{code:"INVALID_ARGS"});let y=await L({values:e,creds:t,site:i,timeoutMs:n}),E=k(D(e,"param")),c=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/goals/stats`,params:{...R(y),type:s,value:a,...E},timeoutMs:n});return{site:I(i),range:y,mode:"adhoc-stats",type:s,value:a,data:c}}let l=await j({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/goals`,params:{search:b(e,"search")},parseItem:(y)=>N(y)&&typeof y.id==="string"?y:null,timeoutMs:n});return{site:I(i),count:l.length,goals:l}}},funnels:{help:T.funnels,options:{...x,...C,...M,id:{type:"string"},stats:{type:"boolean"},chart:{type:"boolean"},times:{type:"boolean"},breakdown:{type:"string"},definition:{type:"boolean"},step:{type:"string",multiple:!0},steps:{type:"string"},window:{type:"string"},strict:{type:"boolean"},search:{type:"string"},unit:{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:n}){let r=b(e,"id"),s=D(e,"step"),a=b(e,"steps"),o=S(e,"stats"),u=S(e,"chart"),m=S(e,"times"),p=ee(e,"breakdown",gt,X),f=S(e,"definition");if(r!==void 0){if(s.length>0||a!==void 0)throw new d("Do not combine --id with ad-hoc --step/--steps.",{code:"INVALID_ARGS"});if([o,u,m,p!==void 0,f].filter(Boolean).length>1)throw new d("Combine at most one of --stats, --chart, --times, --breakdown, or --definition with --id.",{code:"INVALID_ARGS"});let E=H(r,"--id"),c=r.trim();if(f){let U=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/funnels/${E}`,timeoutMs:n});return{site:I(i),funnelId:c,mode:"definition",funnel:U}}let g=await L({values:e,creds:t,site:i,timeoutMs:n}),v=k(D(e,"param"));if(p!==void 0){let U=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/funnels/${E}/breakdown`,params:{...R(g),field:p,...v},timeoutMs:n});return{site:I(i),funnelId:c,range:g,mode:"breakdown",field:p,data:U}}if(u){let{unit:U,requestedUnit:Y}=Q(g.startAt,g.endAt,b(e,"unit")),O=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/funnels/${E}/chart`,params:{...R(g),unit:U,...v},timeoutMs:n});return{site:I(i),funnelId:c,range:g,mode:"chart",unit:U,...Y?{requestedUnit:Y}:{},data:O}}let w=m?"times":"stats",A=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/funnels/${E}/${w}`,params:{...R(g),...v},timeoutMs:n});return{site:I(i),funnelId:c,range:g,mode:w,data:A}}if(o||u||m||p!==void 0||f)throw new d("--stats, --chart, --times, --breakdown, and --definition require --id <FUNNEL_ID>.",{code:"INVALID_ARGS"});if(s.length>0||a!==void 0){let y=si(s,a),E=_(e,"window",{min:1})??60,c=S(e,"strict"),g=await L({values:e,creds:t,site:i,timeoutMs:n}),v=k(D(e,"param")),w=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/funnels/stats`,params:{...R(g),window:E,...c?{strict:"true"}:{},steps:JSON.stringify(y),...v},timeoutMs:n});return{site:I(i),range:g,mode:"adhoc-stats",window:E,...c?{strict:!0}:{},steps:y,data:w}}let l=await j({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/funnels`,params:{search:b(e,"search")},parseItem:(y)=>N(y)&&typeof y.id==="string"?y:null,timeoutMs:n});return{site:I(i),count:l.length,funnels:l}}},performance:{help:T.performance,options:{...x,...C,...M,chart:{type:"boolean"},type:{type:"string"},metric:{type:"string"},unit:{type:"string"},limit:{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:n}){let r=S(e,"chart"),s=ee(e,"type",Zt,ne),a=ee(e,"metric",Jt,pe);if(r&&s!==void 0)throw new d("Use either --chart or --type, not both.",{code:"INVALID_ARGS"});let o=await L({values:e,creds:t,site:i,timeoutMs:n}),u=k(D(e,"param"));if(r){let{unit:p,requestedUnit:f}=Q(o.startAt,o.endAt,b(e,"unit")),l=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/performance/chart`,params:{...R(o),unit:p,metric:a,...u},timeoutMs:n});return{site:I(i),range:o,mode:"chart",unit:p,...f?{requestedUnit:f}:{},...a?{metric:a}:{},data:l}}if(s!==void 0){let p=_(e,"limit",{min:1,max:500}),f=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/performance/metrics`,params:{...R(o),type:s,metric:a,limit:p,...u},timeoutMs:n});return{site:I(i),range:o,mode:"metrics",type:s,...a?{metric:a}:{},data:f}}let m=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/performance/stats`,params:{...R(o),...u},timeoutMs:n});return{site:I(i),range:o,mode:"stats",data:m}}},errors:{help:T.errors,options:{...x,...C,...M,stats:{type:"boolean"},values:{type:"string"},issue:{type:"string"},events:{type:"boolean"},status:{type:"string"},release:{type:"string"},environment:{type:"string"},browser:{type:"string"},"url-path":{type:"string"},search:{type:"string"},limit:{type:"string"},page:{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:n}){let r=S(e,"stats"),s=ee(e,"values",ti,fe),a=b(e,"issue"),o=S(e,"events"),u=ee(e,"status",ei,le);if(r&&(s!==void 0||a!==void 0||o))throw new d("Do not combine --stats with --values, --issue, or --events.",{code:"INVALID_ARGS"});if(o&&a===void 0)throw new d("--events requires --issue <ISSUE_ID>.",{code:"INVALID_ARGS"});if(o&&s!==void 0)throw new d("Use either --events or --values with --issue, not both.",{code:"INVALID_ARGS"});let m=await L({values:e,creds:t,site:i,timeoutMs:n}),p=k(D(e,"param")),f={startAt:m.startAt,endAt:m.endAt,status:u,release:b(e,"release"),environment:b(e,"environment"),browser:b(e,"browser"),urlPath:b(e,"url-path")},l=b(e,"search");if(r){let g=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/errors/stats`,params:{...f,search:l,...p},timeoutMs:n});return{site:I(i),range:m,mode:"stats",data:g}}if(a!==void 0){let g=H(a,"--issue"),v=a.trim();if(s!==void 0){let A=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/errors/${g}/values`,params:{...f,type:s,value:l,...p},timeoutMs:n});return{site:I(i),issueId:v,range:m,mode:"issue-values",type:s,data:A}}if(o){let A=_(e,"limit",{min:1,max:100})??25,U=_(e,"page",{min:1})??1,Y=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/errors/${g}/events`,params:{...f,search:l,page:U,pageSize:A,...p},timeoutMs:n});return{site:I(i),issueId:v,range:m,mode:"issue-events",data:Y}}let w=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/errors/${g}`,params:{...f,search:l,...p},timeoutMs:n});return{site:I(i),issueId:v,range:m,mode:"issue-detail",issue:w}}if(s!==void 0){let g=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/errors/values`,params:{...f,type:s,value:l,...p},timeoutMs:n});return{site:I(i),range:m,mode:"values",type:s,data:g}}let y=_(e,"limit",{min:1,max:100})??25,E=_(e,"page",{min:1})??1,c=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/errors`,params:{...f,search:l,page:E,pageSize:y,...p},timeoutMs:n});return{site:I(i),range:m,mode:"list",data:c}}},revenue:{help:T.revenue,options:{...x,...C,...M,currency:{type:"string"},chart:{type:"boolean"},type:{type:"string"},sessions:{type:"boolean"},unit:{type:"string"},compare:{type:"string"},limit:{type:"string"},page:{type:"string"},search:{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:n}){let r=b(e,"currency")?.trim().toUpperCase();if(!r)throw new d("--currency <CODE> is required for 'revenue' (for example --currency USD or --currency EUR).",{code:"MISSING_ARG"});let s=S(e,"chart"),a=ee(e,"type",Qt,re),o=S(e,"sessions");if([s,a!==void 0,o].filter(Boolean).length>1)throw new d("Combine at most one of --chart, --type, or --sessions.",{code:"INVALID_ARGS"});let m=await L({values:e,creds:t,site:i,timeoutMs:n}),p=k(D(e,"param"));if(s){let{unit:y,requestedUnit:E}=Q(m.startAt,m.endAt,b(e,"unit")),c=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/revenue/chart`,params:{...R(m),currency:r,unit:y,...p},timeoutMs:n});return{site:I(i),range:m,currency:r,mode:"chart",unit:y,...E?{requestedUnit:E}:{},data:c}}if(a!==void 0){let y=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/revenue/metrics`,params:{...R(m),currency:r,type:a,...p},timeoutMs:n});return{site:I(i),range:m,currency:r,mode:"metrics",type:a,data:y}}if(o){let y=_(e,"limit",{min:1})??20,E=_(e,"page",{min:1})??1,c=b(e,"search"),g=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/revenue/sessions`,params:{...R(m),currency:r,page:E,pageSize:y,search:c,...p},timeoutMs:n});return{site:I(i),range:m,currency:r,mode:"sessions",data:g}}let f=ve(e)??"prev",l=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/revenue/stats`,params:{...R(m),currency:r,compare:f,...p},timeoutMs:n});return{site:I(i),range:m,currency:r,compare:f,mode:"stats",data:l}}},"event-data":{help:T["event-data"],options:{...x,...C,...M,id:{type:"string"},stats:{type:"boolean"},properties:{type:"boolean"},fields:{type:"boolean"},events:{type:"boolean"},values:{type:"boolean"},property:{type:"string"},event:{type:"string"},limit:{type:"string"},page:{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:n}){let r=b(e,"id"),s=S(e,"stats"),a=S(e,"properties"),o=S(e,"fields"),u=S(e,"events"),m=S(e,"values");if([r!==void 0,s,a,o,u,m].filter(Boolean).length>1)throw new d("Combine at most one of --id, --stats, --properties, --fields, --events, or --values.",{code:"INVALID_ARGS"});if(r!==void 0){let A=H(r,"--id"),U=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/event-data/${A}`,timeoutMs:n});return{site:I(i),eventId:r.trim(),mode:"detail",data:U}}let f=await L({values:e,creds:t,site:i,timeoutMs:n}),l=k(D(e,"param")),y=b(e,"event")?.trim()||void 0,E=b(e,"property")?.trim()||void 0,c={startAt:f.startAt,endAt:f.endAt};if(m){if(!E)throw new d("--property <NAME> is required with --values.",{code:"MISSING_ARG"});let A=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/event-data/values`,params:{...c,propertyName:E,eventName:y,...l},timeoutMs:n});return{site:I(i),range:f,mode:"values",property:E,...y?{event:y}:{},data:A}}if(o){let A=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/event-data/fields`,params:{...c,eventName:y,...l},timeoutMs:n});return{site:I(i),range:f,mode:"fields",...y?{event:y}:{},data:A}}if(u){let A=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/event-data/events`,params:{...c,event:y,...l},timeoutMs:n});return{site:I(i),range:f,mode:"events",...y?{event:y}:{},data:A}}if(a){let A=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/event-data/properties`,params:{...c,...l},timeoutMs:n});return{site:I(i),range:f,mode:"properties",data:A}}if(s){let A=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/event-data/stats`,params:{...c,...l},timeoutMs:n});return{site:I(i),range:f,mode:"stats",data:A}}let g=_(e,"limit",{min:1})??20,v=_(e,"page",{min:1})??1,w=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/event-data`,params:{...c,page:v,pageSize:g,...l},timeoutMs:n});return{site:I(i),range:f,mode:"list",data:w}}},"session-data":{help:T["session-data"],options:{...x,...C,...M,properties:{type:"boolean"},values:{type:"boolean"},stats:{type:"boolean"},property:{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:n}){let r=S(e,"properties"),s=S(e,"values"),a=S(e,"stats");if([r,s,a].filter(Boolean).length>1)throw new d("Combine at most one of --properties, --values, or --stats.",{code:"INVALID_ARGS"});let u=b(e,"property")?.trim()||void 0,m=await L({values:e,creds:t,site:i,timeoutMs:n}),p=k(D(e,"param")),f={startAt:m.startAt,endAt:m.endAt};if(a){if(!u)throw new d("--property <NAME> is required with --stats.",{code:"MISSING_ARG"});let y=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/session-data/stats`,params:{...R(m),propertyName:u,...p},timeoutMs:n});return{site:I(i),range:m,mode:"stats",property:u,data:y}}if(s){let y=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/session-data/values`,params:{...f,propertyName:u,...p},timeoutMs:n});return{site:I(i),range:m,mode:"values",...u?{property:u}:{},data:y}}let l=await h({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/session-data/properties`,params:{...f,propertyName:u,...p},timeoutMs:n});return{site:I(i),range:m,mode:"properties",...u?{property:u}:{},data:l}}},daterange:{help:T.daterange,options:{...x},requiresAuth:!0,requiresSite:!0,async run({creds:e,site:t,timeoutMs:i}){let n=await h({baseUrl:e.url,apiKey:e.key,path:`/api/websites/${t.id}/daterange`,timeoutMs:i});return{site:I(t),data:n}}},raw:{help:T.raw,options:{...x,...C,...M},allowPositionals:!0,requiresAuth:!0,async run({values:e,positionals:t,creds:i,timeoutMs:n}){if(t.length!==1)throw new d("Expected exactly one positional API path starting with '/api/' or '/v1/' (for example: umami raw /api/websites/{websiteId}/annotations --site example.com --period 30d).",{code:"INVALID_ARGS"});let r=t[0];Ie(i.url,r);let s=b(e,"site"),a;if(r.includes("{websiteId}")){if(!s)throw new d("Path contains '{websiteId}' placeholder; pass --site <SITE> to resolve it automatically.",{code:"MISSING_ARG"});let l=await me({baseUrl:i.url,apiKey:i.key,identifier:s,timeoutMs:n});a=I(l),r=r.replaceAll("{websiteId}",l.id)}else if(s)throw new d("--site on 'raw' is only used to replace '{websiteId}' in <PATH> (for example /api/websites/{websiteId}/retention).",{code:"INVALID_ARGS"});let{requestPath:o}=Ie(i.url,r),u={},m=b(e,"period")!==void 0||b(e,"start")!==void 0||b(e,"end")!==void 0,p;if(m)p=await L({values:e,creds:i,site:a,timeoutMs:n}),Object.assign(u,R(p));else if(b(e,"timezone")!==void 0)u.timezone=z(b(e,"timezone"));Object.assign(u,k(D(e,"param"),{raw:!0}));let f=await h({baseUrl:i.url,apiKey:i.key,path:r,params:u,timeoutMs:n});return{path:o,...a?{site:a}:{},...p?{range:p}:{},data:f}}}};function pi(e){if(e.length===0){process.stdout.write(Ye);return}if(e[0]==="--help"||e[0]==="-h"){process.stdout.write(T.help);return}let t=e.slice(0,2).join(" ");if(T[t]){process.stdout.write(T[t]);return}let i=e[0];if(T[i]){process.stdout.write(T[i]);return}throw new d(`Unknown help topic '${e.join(" ")}'. Run 'umami --help' to list all commands.`,{code:"UNKNOWN_COMMAND"})}async function li(e,t){let i=e[0],n=e.slice(1);if(!i||i==="--help"||i==="-h")return process.stdout.write(Ye),B;if(i==="--version"||i==="-v")return process.stdout.write(`umami ${Ke}
`),B;if(i==="help")return pi(n),B;if(i==="config")return await di(n,t),B;let r=ci[i];if(!r)throw new d(`Unknown command '${i}'. Run 'umami --help' to see available commands.`,{code:"UNKNOWN_COMMAND"});let{values:s,positionals:a}=ae(n,r.options,r.allowPositionals);if(S(s,"help"))return process.stdout.write(r.help),B;let o=Re(s),u=S(s,"pretty"),m,p,f;if(r.requiresAuth)m=te(),t.value=m.key,p=ke(m);if(r.requiresSite){let y=b(s,"site")?.trim();if(!y)throw new d(`--site <SITE> is required for '${i}'. Run 'umami websites' to list available sites.`,{code:"MISSING_ARG"});f=await me({baseUrl:p.url,apiKey:p.key,identifier:y,timeoutMs:o})}let l=await r.run({values:s,positionals:a,timeoutMs:o,pretty:u,config:m,creds:p,site:f,secretRef:t});return se(l,u),B}var bt={},fi=process.argv.slice(2).includes("--pretty");try{let e=await li(process.argv.slice(2),bt);process.exit(e)}catch(e){let t=ri(e,bt.value,fi);process.exit(t)}
