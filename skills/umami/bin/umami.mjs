#!/usr/bin/env node
import{createInterface as dt}from"node:readline";import{parseArgs as lt}from"node:util";var ie={name:"@zaherg/umami-skill",version:"0.1.0",description:"Read-only CLI and AI agent skill for self-hosted Umami v3 analytics.",type:"module",packageManager:"bun@1.4.5",engines:{node:">=20"},bin:{umami:"skills/umami/bin/umami.mjs"},files:["skills/umami","src","README.md"],repository:{type:"git",url:"https://github.com/zaherg/umami-skill.git"},scripts:{build:"bun build --target=node --minify --banner '#!/usr/bin/env node' src/cli.ts --outfile skills/umami/bin/umami.mjs && chmod +x skills/umami/bin/umami.mjs",dev:"bun run src/cli.ts",prepack:"bun run build",test:"bun run build && bun test tests/*.test.ts"}};import{chmodSync as Ue,existsSync as de,mkdirSync as Ge,readFileSync as Ke,renameSync as Fe,rmdirSync as He,statSync as qe,unlinkSync as ve,writeFileSync as We}from"node:fs";import{homedir as je}from"node:os";import{dirname as le,join as ne}from"node:path";var K=0,pe=1,_=2;class u extends Error{code;exitCode;details;constructor(e,t={}){super(e);this.name="CliError",this.code=t.code??"CLI_ERROR",this.exitCode=t.exitCode??pe,this.details=t.details}}function fe(){let e=process.env.UMAMI_CONFIG_PATH?.trim();if(e){if(e.endsWith(".json"))return{configRoot:le(e),configFile:e};return{configRoot:e,configFile:ne(e,"config.json")}}let t=ne(je(),".config","umami");return{configRoot:t,configFile:ne(t,"config.json")}}function Xe(){try{let e=Intl.DateTimeFormat().resolvedOptions().timeZone;if(e)return e}catch{}return"UTC"}function Je(e){let t=e.toLowerCase().replace(/^\[|\]$/g,"");if(t==="localhost"||t==="127.0.0.1"||t==="::1"||t.endsWith(".localhost")||t.endsWith(".local")||t.endsWith(".lan")||t.endsWith(".internal")||t.endsWith(".home.arpa"))return!0;if(!t.includes(".")&&!t.includes(":"))return!0;let i=/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(t);if(i){let r=Number(i[1]),n=Number(i[2]),s=Number(i[3]),o=Number(i[4]);if([r,n,s,o].some((a)=>a>255))return!1;if(r===10||r===127)return!0;if(r===172&&n>=16&&n<=31)return!0;if(r===192&&n===168)return!0;if(r===100&&n>=64&&n<=127)return!0}return!1}function F(e){let t=e.trim().replace(/\/+$/,"");if(!t)throw new u("UMAMI_URL must not be empty.",{code:"INVALID_URL"});let i;try{i=new URL(t)}catch{throw new u(`Invalid Umami URL '${t}'. Expected an http:// or https:// base URL (for example https://analytics.example.com).`,{code:"INVALID_URL"})}if(i.protocol!=="http:"&&i.protocol!=="https:")throw new u("UMAMI_URL must use http:// or https://.",{code:"INVALID_URL"});if(i.username||i.password)throw new u("UMAMI_URL must not include embedded credentials.",{code:"INVALID_URL"});if(i.search||i.hash)throw new u("UMAMI_URL must not contain a query string or fragment.",{code:"INVALID_URL"});let r=i.pathname.replace(/\/+$/,"");if(r==="/api"||r.endsWith("/api"))throw new u("UMAMI_URL should be the instance root URL without a trailing '/api' path (for example https://analytics.example.com).",{code:"INVALID_URL"});if(i.protocol==="http:"&&!Je(i.hostname))throw new u(`Refusing cleartext http:// for public host '${i.hostname}'. Use https:// so the API key is not transmitted unencrypted.`,{code:"INSECURE_URL"});return t}function H(e){let t=e.trim();if(!t)throw new u("UMAMI_KEY must not be empty.",{code:"INVALID_KEY"});if(/[\s\x00-\x1f\x7f]/.test(t))throw new u("UMAMI_KEY must not contain whitespace or control characters.",{code:"INVALID_KEY"});return t}function x(e){let t=e.trim();if(!t)throw new u("Timezone must not be empty.",{code:"INVALID_TIMEZONE"});try{new Intl.DateTimeFormat("en-US",{timeZone:t}).format(new Date)}catch{throw new u(`Invalid timezone '${t}'. Use a valid IANA timezone such as UTC, America/New_York, or Europe/Istanbul.`,{code:"INVALID_TIMEZONE"})}return t}function Be(e,t){let i=e.trim();if(!i)return{};let r;try{r=JSON.parse(i)}catch{throw new u(`Config file '${t}' contains invalid JSON.`,{code:"INVALID_CONFIG_FILE",exitCode:_})}if(typeof r!=="object"||r===null||Array.isArray(r))throw new u(`Config file '${t}' must contain a JSON object.`,{code:"INVALID_CONFIG_FILE",exitCode:_});let n=r,s=(o)=>{let a=n[o];if(a===void 0)return;if(typeof a!=="string")throw new u(`Config file '${t}' has a non-string '${o}' field.`,{code:"INVALID_CONFIG_FILE",exitCode:_});let l=a.trim();return l===""?void 0:l};return{url:s("url"),key:s("key"),timezone:s("timezone")}}function Re(e){if(!de(e))return{data:{},exists:!1};try{if(!qe(e).isFile())return{data:{},exists:!0,error:`Config path '${e}' is not a regular file.`};let i=Ke(e,"utf8"),r=Be(i,e);if(r.url!==void 0)r.url=F(r.url);if(r.key!==void 0)r.key=H(r.key);if(r.timezone!==void 0)r.timezone=x(r.timezone);return{data:r,exists:!0}}catch(t){let i=t instanceof Error?t.message:"Could not read config file.";return{data:{},exists:!0,error:i}}}function q(){let{configRoot:e,configFile:t}=fe(),i=Re(t),r=process.env.UMAMI_URL?.trim(),n=process.env.UMAMI_KEY?.trim(),s=process.env.UMAMI_TIMEZONE?.trim(),o,a="missing";if(r)o=F(r),a="env";else if(i.data.url)o=i.data.url,a="file";let l,d="missing";if(n)l=H(n),d="env";else if(i.data.key)l=i.data.key,d="file";let m,c;if(s)m=x(s),c="env";else if(i.data.timezone)m=i.data.timezone,c="file";else m=Xe(),c="system";return{url:o,urlSource:a,key:l,keySource:d,timezone:m,timezoneSource:c,configRoot:e,configFile:t,fileExists:i.exists,...i.error?{fileError:i.error}:{}}}function ge(e){let t=[];if(!e.url)t.push("UMAMI_URL");if(!e.key)t.push("UMAMI_KEY");if(t.length>0){if(e.fileError)throw new u(`${e.fileError} Fix or remove it with 'umami config clear', or set UMAMI_URL and UMAMI_KEY in the environment.`,{code:"INVALID_CONFIG_FILE",exitCode:_,details:{configPath:e.configFile,missing:t}});throw new u(`Missing Umami configuration: ${t.join(", ")}. Ask the user for their self-hosted Umami URL and API key, then save them to ${e.configRoot} or set UMAMI_URL and UMAMI_KEY in the environment.`,{code:"CONFIG_MISSING",exitCode:_,details:{missing:t,configPath:e.configFile,setup:{saveViaStdin:"printf '%s' '<API_KEY>' | umami config set --url '<URL>' --key-stdin",interactive:"umami config init",environment:"export UMAMI_URL='<URL>' UMAMI_KEY='<API_KEY>'"}}})}return{url:e.url,key:e.key,timezone:e.timezone}}function ye(e){let{configRoot:t,configFile:i}=fe(),r=Re(i);if(r.error&&(e.url===void 0||e.key===void 0))throw new u(`${r.error} Run 'umami config clear' first or pass both --url and --key-stdin to replace it.`,{code:"INVALID_CONFIG_FILE",exitCode:_});let n=r.error?{}:{...r.data};if(e.url!==void 0)n.url=F(e.url);if(e.key!==void 0)n.key=H(e.key);if(e.timezone!==void 0)n.timezone=x(e.timezone);let s=le(i);if(Ge(s,{recursive:!0,mode:448}),s===t)try{Ue(s,448)}catch{}let o={};if(n.url)o.url=n.url;if(n.key)o.key=n.key;if(n.timezone)o.timezone=n.timezone;let a=ne(s,`.config.${process.pid}.${Date.now()}.${Math.random().toString(16).slice(2)}.tmp`),l=`${JSON.stringify(o,null,2)}
`;try{We(a,l,{encoding:"utf8",mode:384});try{Ue(a,384)}catch{}Fe(a,i)}catch(d){try{if(de(a))ve(a)}catch{}let m=d instanceof Error?d.message:"unknown write error";throw new u(`Failed to save config to '${i}': ${m}`,{code:"CONFIG_WRITE_ERROR"})}return{filePath:i,saved:{url:n.url,keyConfigured:Boolean(n.key),timezone:n.timezone}}}function ke(){let{configRoot:e,configFile:t}=fe();if(!de(t))return{removed:!1,filePath:t};if(ve(t),le(t)===e)try{He(e)}catch{}return{removed:!0,filePath:t}}function M(e,t){let i=e;if(t&&t.length>0)i=i.split(t).join("[REDACTED]");return i=i.replace(/Bearer\s+[A-Za-z0-9._~+/-]+=*/gi,"Bearer [REDACTED]"),i}function re(e,t){if(!t)return e;if(typeof e==="string")return e.includes(t)?e.split(t).join("[REDACTED]"):e;if(Array.isArray(e))return e.map((i)=>re(i,t));if(typeof e==="object"&&e!==null){let i={};for(let[r,n]of Object.entries(e))if(r==="token"&&typeof n==="string"&&n===t)i[r]="[REDACTED]";else i[r]=re(n,t);return i}return e}var he=30000,Ze=`umami-analytics-cli/${ie.version}`,Qe=["/api/auth","/api/me/password","/api/me/api-keys","/api/2fa","/api/users","/api/admin"],et=/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$/,se=["pageviews","visitors","visits","bounces","totaltime"];class b extends u{status;constructor(e,t,i="API_ERROR"){super(t,{code:i,exitCode:e===401?_:1,details:e===null?void 0:{status:e}});this.name="ApiError",this.status=e}}function k(e){return typeof e==="object"&&e!==null&&!Array.isArray(e)}function tt(e){let t=e.trim();if(!t.startsWith("/api/"))throw new u("API path must start with '/api/'.",{code:"INVALID_PATH"});if(t.includes("?")||t.includes("#")||t.includes("\\"))throw new u("API path must not contain query strings ('?'), fragments ('#'), or backslashes. Pass query parameters via --param KEY=VALUE.",{code:"INVALID_PATH"});let i;try{i=decodeURIComponent(t)}catch{throw new u("API path contains invalid percent-encoding.",{code:"INVALID_PATH"})}let r=i.replace(/[\\/]+/g,"/").toLowerCase();if(r.split("/").includes(".."))throw new u("API path must not contain path traversal ('..').",{code:"INVALID_PATH"});for(let n of Qe)if(r===n||r.startsWith(`${n}/`))throw new u(`Path '${t}' is blocked because Umami API keys cannot access account, auth, or admin routes.`,{code:"BLOCKED_PATH"});return t}function it(e,t){let i=e.trim();if(!i)return"empty response body";try{let r=JSON.parse(i);if(k(r)){let n=r.error;if(k(n)){let{message:s,code:o}=n;if(typeof s==="string"&&typeof o==="string")return M(`${s} (${o})`,t);if(typeof s==="string")return M(s,t)}if(typeof n==="string")return M(n,t);if(typeof r.message==="string")return M(r.message,t)}}catch{}return M(i.replace(/\s+/g," ").slice(0,300),t)}async function I(e){let{baseUrl:t,apiKey:i,path:r,params:n={},timeoutMs:s=he}=e,o=tt(r),a=new URLSearchParams;for(let[f,y]of Object.entries(n)){if(y===void 0||y==="")continue;a.set(f,String(y))}let l=a.toString(),d=`${t}${o}${l?`?${l}`:""}`,m={Accept:"application/json","User-Agent":Ze};if(i)m.Authorization=`Bearer ${i}`;let c,p;try{if(c=await fetch(d,{method:"GET",headers:m,redirect:"manual",signal:AbortSignal.timeout(s)}),c.status>=300&&c.status<400){let f=c.headers.get("location"),y=f?` (Location: ${M(f,i)})`:"";throw new b(c.status,`Unexpected HTTP ${c.status} redirect from ${t}${y}. Refusing to forward credentials across redirects; update UMAMI_URL to the canonical destination URL.`,"UNEXPECTED_REDIRECT")}p=await c.text()}catch(f){if(f instanceof b)throw f;let y=f instanceof Error?f.name:"";if(y==="TimeoutError"||y==="AbortError")throw new b(null,`Timed out reaching Umami at ${t} after ${s}ms.`,"TIMEOUT");throw new b(null,`Could not reach Umami at ${t}. Check UMAMI_URL and network access.`,"NETWORK_ERROR")}if(!c.ok){let f=it(p,i),y="";if(c.status===401)y=" Verify UMAMI_KEY is a valid API key for this self-hosted instance.";else if(c.status===403)y=" This API key or account does not have permission to read the requested resource.";else if(c.status===404)y=" Verify the website ID, endpoint path, and Umami version.";else if(c.status===400)y=" Verify the query parameters, metric type, and date range.";throw new b(c.status,`Umami API returned HTTP ${c.status}: ${f}.${y}`,c.status===401?"UNAUTHORIZED":"API_ERROR")}if(!p.trim())return null;try{let f=JSON.parse(p);return re(f,i)}catch{throw new b(null,`Umami returned a non-JSON response from ${o}. Verify UMAMI_URL points to a self-hosted Umami instance.`,"NON_JSON_RESPONSE")}}function Me(e){if(!k(e)||typeof e.id!=="string")return null;return{...e,id:e.id,name:typeof e.name==="string"?e.name:"",domain:typeof e.domain==="string"?e.domain:""}}async function oe(e){let t=[],i=new Set,r=1;while(r<=100){let n={page:r,pageSize:100,includeTeams:e.includeTeams===!1?void 0:!0,search:e.search},s=await I({baseUrl:e.baseUrl,apiKey:e.apiKey,path:"/api/websites",params:n,timeoutMs:e.timeoutMs});if(!k(s)||!Array.isArray(s.data))throw new b(null,"Unexpected response shape from /api/websites: expected an object with a 'data' array.","UNEXPECTED_RESPONSE");let o=s.data,a=0;for(let m of o){let c=Me(m);if(c&&!i.has(c.id))i.add(c.id),t.push(c),a+=1}let l=Number(s.count),d=Number.isFinite(l)?l:t.length;if(o.length===0||a===0||t.length>=d)break;r+=1}return t}function Pe(e){return e.trim().toLowerCase().replace(/^https?:\/\//,"").split("/")[0].replace(/^www\./,"")}function A(e){return{id:e.id,name:e.name,domain:e.domain}}async function B(e){let t=e.identifier.trim();if(!t)throw new u("--site must not be empty.",{code:"INVALID_SITE"});if(et.test(t)){try{let d=await I({baseUrl:e.baseUrl,apiKey:e.apiKey,path:`/api/websites/${t}`,timeoutMs:e.timeoutMs}),m=Me(d);if(m)return m}catch(d){if(!(d instanceof b&&d.status===404))throw d}throw new u(`Site '${t}' not found.`,{code:"SITE_NOT_FOUND"})}let i=await oe({baseUrl:e.baseUrl,apiKey:e.apiKey,includeTeams:!0,timeoutMs:e.timeoutMs}),r=t.toLowerCase(),n=Pe(t),s=i.filter((d)=>{let m=d.domain.trim().toLowerCase(),c=d.name.trim().toLowerCase();return m===r||n!==""&&Pe(m)===n||c===r});if(s.length===1)return s[0];if(s.length>1){let d=s.map((m)=>`${m.name} (${m.domain}, ${m.id})`).join(", ");throw new u(`Site '${t}' is ambiguous. Matching websites: ${d}. Pass a domain or UUID.`,{code:"AMBIGUOUS_SITE"})}let o=i.filter((d)=>d.name.toLowerCase().includes(r)||d.domain.toLowerCase().includes(r)),a=(d)=>d.map((m)=>`${m.name} (${m.domain}, ${m.id})`).join(", "),l=o.length>0?` Did you mean: ${a(o)}? Pass the exact domain, name, or UUID.`:` Accessible websites: ${i.length>0?a(i):"none"}.`;throw new u(`Site '${t}' not found.${l}`,{code:"SITE_NOT_FOUND"})}function Z(e){if(typeof e==="number"&&Number.isFinite(e))return e;if(typeof e==="string"&&e.trim()!==""){let t=Number(e);if(Number.isFinite(t))return t}return null}function Ne(e,t=2){let i=10**t;return Math.round(e*i)/i}function Q(e){if(e.visits<=0)return{bounceRate:0,avgVisitDurationSeconds:0};return{bounceRate:Ne(e.bounces/e.visits*100,2),avgVisitDurationSeconds:Ne(e.totaltime/e.visits,2)}}function xe(e,t){if(!k(e))throw new b(null,`Unexpected response shape for ${t}: expected an object.`,"UNEXPECTED_RESPONSE");let i={};for(let r of se){let n=Z(e[r]);if(n===null)throw new b(null,`Unexpected response shape for ${t}: missing or non-numeric '${r}' field.`,"UNEXPECTED_RESPONSE");i[r]=n}return{...i,...Q(i)}}function we(e){let t=xe(e,"/stats"),i=e,r=i.comparison!==void 0&&i.comparison!==null?xe(i.comparison,"/stats.comparison"):void 0;return r?{...t,comparison:r}:t}function ae(e){if(!k(e))throw new b(null,"Unexpected response shape from /active: expected an object with numeric 'visitors'.","UNEXPECTED_RESPONSE");let t=Z(e.visitors);if(t===null)throw new b(null,"Unexpected response shape from /active: missing or non-numeric 'visitors' field.","UNEXPECTED_RESPONSE");return t}var nt="7d",ee=["today","yesterday","24h","7d","30d","90d","6m","12m","1y","0day","24hour","0week","7day","0month","30day","90day","0year","6month","12month"],rt=new Set(ee),te=["minute","hour","day","month","year"],st=new Set(te),ot={Sun:0,Mon:1,Tue:2,Wed:3,Thu:4,Fri:5,Sat:6};function Le(e,t){let r=new Intl.DateTimeFormat("en-US",{timeZone:t,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",weekday:"short",hourCycle:"h23"}).formatToParts(e),n=(o)=>Number(r.find((a)=>a.type===o)?.value),s=r.find((o)=>o.type==="weekday")?.value??"Sun";return{year:n("year"),month:n("month"),day:n("day"),hour:n("hour"),minute:n("minute"),second:n("second"),weekday:ot[s]??0}}function Oe(e,t){let i=Le(e,t),r=Date.UTC(i.year,i.month-1,i.day,i.hour,i.minute,i.second),n=Math.floor(e.getTime()/1000)*1000;return r-n}function L(e,t,i,r){if(!Number.isInteger(e)||e<t||e>i)throw new u(`${r} value ${e} is out of range.`,{code:"INVALID_DATE"});return e}function U(e,t,i,r,n,s,o,a){let l=Date.UTC(e,t-1,i,r,n,s,o),d=new Date(l);if(d.getUTCFullYear()!==e||d.getUTCMonth()!==t-1||d.getUTCDate()!==i||d.getUTCHours()!==r||d.getUTCMinutes()!==n||d.getUTCSeconds()!==s)throw new u(`Invalid calendar date '${e}-${String(t).padStart(2,"0")}-${String(i).padStart(2,"0")}'.`,{code:"INVALID_DATE"});let m=Oe(d,a),c=l-m,p=Oe(new Date(c),a);if(p!==m)c=l-p;return c}function me(e,t,i,r){let n=new Date(Date.UTC(e,t-1,i+r));return{year:n.getUTCFullYear(),month:n.getUTCMonth()+1,day:n.getUTCDate()}}function at(e,t){return new Date(Date.UTC(e,t,0)).getUTCDate()}function mt(e,t,i){let r=e*12+(t-1)+i;return{year:Math.floor(r/12),month:(r%12+12)%12+1}}function De(e,t,i){let r=e.trim();if(!r)throw new u("Date value must not be empty.",{code:"INVALID_DATE"});if(/^\d+$/.test(r)){if(r.length!==10&&r.length!==13)throw new u(`Invalid numeric timestamp '${e}'. Use 10-digit Unix seconds, 13-digit Unix milliseconds, YYYY-MM-DD, or ISO 8601.`,{code:"INVALID_DATE"});let o=Number.parseInt(r,10);return r.length===10?o*1000:o}let n=/^(\d{4})-(\d{2})-(\d{2})$/.exec(r);if(n){let o=L(Number(n[1]),1,9999,"Year"),a=L(Number(n[2]),1,12,"Month"),l=L(Number(n[3]),1,31,"Day");return U(o,a,l,i?23:0,i?59:0,i?59:0,i?999:0,t)}let s;if(/(?:z|[+-]\d{2}:?\d{2})$/i.test(r))s=Date.parse(r);else{let o=/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/.exec(r);if(!o)throw new u(`Invalid date '${e}'. Use YYYY-MM-DD, ISO 8601 (YYYY-MM-DDTHH:mm:ssZ), 10-digit Unix seconds, or 13-digit Unix milliseconds.`,{code:"INVALID_DATE"});let a=Number((o[7]??"0").padEnd(3,"0"));s=U(L(Number(o[1]),1,9999,"Year"),L(Number(o[2]),1,12,"Month"),L(Number(o[3]),1,31,"Day"),L(Number(o[4]),0,23,"Hour"),L(Number(o[5]),0,59,"Minute"),L(Number(o[6]??"0"),0,59,"Second"),a,t)}if(!Number.isFinite(s))throw new u(`Invalid date '${e}'. Use YYYY-MM-DD, ISO 8601, 10-digit Unix seconds, or 13-digit Unix milliseconds.`,{code:"INVALID_DATE"});return s}function ct(e,t,i=new Date){let r=i.getTime(),n=Le(i,t),s=3600000,o=86400000,a=()=>U(n.year,n.month,n.day,23,59,59,999,t),l=(m)=>{let c=me(n.year,n.month,n.day,-m);return{startAt:U(c.year,c.month,c.day,0,0,0,0,t),endAt:a()}},d=(m)=>{let c=mt(n.year,n.month,-m),p=at(n.year,n.month);return{startAt:U(c.year,c.month,1,0,0,0,0,t),endAt:U(n.year,n.month,p,23,59,59,999,t)}};switch(e){case"24h":return{startAt:r-86400000,endAt:r};case"7d":return{startAt:r-604800000,endAt:r};case"30d":return{startAt:r-2592000000,endAt:r};case"90d":return{startAt:r-7776000000,endAt:r};case"24hour":{let m=U(n.year,n.month,n.day,n.hour,0,0,0,t),c=U(n.year,n.month,n.day,n.hour,59,59,999,t);return{startAt:m-86400000,endAt:c}}case"today":case"0day":return l(0);case"yesterday":{let m=me(n.year,n.month,n.day,-1);return{startAt:U(m.year,m.month,m.day,0,0,0,0,t),endAt:U(m.year,m.month,m.day,23,59,59,999,t)}}case"0week":{let m=me(n.year,n.month,n.day,-n.weekday),c=me(m.year,m.month,m.day,6);return{startAt:U(m.year,m.month,m.day,0,0,0,0,t),endAt:U(c.year,c.month,c.day,23,59,59,999,t)}}case"7day":return l(7);case"0month":return d(0);case"30day":return l(30);case"90day":return l(90);case"6m":case"6month":return d(6);case"12m":case"12month":case"1y":return d(12);case"0year":return{startAt:U(n.year,1,1,0,0,0,0,t),endAt:U(n.year,12,31,23,59,59,999,t)};default:throw new u(`Unsupported period '${e}'. Supported values: ${ee.join(", ")}.`,{code:"INVALID_PERIOD"})}}function Ce(e,t=new Date){let i=x(e.timezone);if(e.start!==void 0||e.end!==void 0){if(!e.start||!e.end)throw new u("--start and --end must be provided together.",{code:"INVALID_DATE_RANGE"});if(e.period)throw new u("Use either --period or --start/--end, not both.",{code:"INVALID_DATE_RANGE"});let a=De(e.start,i,!1),l=De(e.end,i,!0);if(l<a)throw new u("--end must not be earlier than --start.",{code:"INVALID_DATE_RANGE"});return{startAt:a,endAt:l,startIso:new Date(a).toISOString(),endIso:new Date(l).toISOString(),timezone:i}}let n=e.period??nt;if(!rt.has(n))throw new u(`Unsupported period '${n}'. Supported values: ${ee.join(", ")}.`,{code:"INVALID_PERIOD"});let{startAt:s,endAt:o}=ct(n,i,t);return{startAt:s,endAt:o,startIso:new Date(s).toISOString(),endIso:new Date(o).toISOString(),timezone:i,period:n}}function be(e,t,i){if(i!==void 0){if(!st.has(i))throw new u(`Invalid --unit '${i}'. Supported values: ${te.join(", ")}.`,{code:"INVALID_UNIT"});return i}let r=Math.max(0,t-e),n=3600000,s=86400000;if(r<=2*n)return"minute";if(r<=48*n)return"hour";if(r<=180*s)return"day";if(r<=730*s)return"month";return"year"}var Ie=ie.version,ce=["path","entry","exit","title","query","hostname","referrer","domain","channel","event","tag","browser","os","device","screen","language","country","region","city","distinctId","utmSource","utmMedium","utmCampaign","utmContent","utmTerm"],ut=["path","referrer","title","query","os","browser","device","country","region","city","tag","hostname","distinctId","language","event","utmSource","utmMedium","utmCampaign","utmContent","utmTerm","segment","cohort","eventType","excludeBounce","match"],Ee=`umami v${Ie} - Read-only CLI for self-hosted Umami v3 analytics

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
  config       Inspect, save, interactively configure, test, or clear credentials
  heartbeat    Check instance availability via GET /api/heartbeat (no key needed)
  websites     List accessible websites (auto-paginated) or inspect one site
  summary      Cross-site (or single-site) KPIs, comparisons, totals, and active users
  stats        Aggregate KPIs for one website (pageviews, visitors, bounce rate, etc.)
  active       Current active visitors (last ~5 minutes) for one website
  realtime     Live realtime activity snapshot (events, countries, referrers, series)
  pageviews    Pageviews and sessions time series over a date range
  metrics      Ranked breakdown for a dimension (path, referrer, country, browser, etc.)
  events       List recent events, event time series (--series), or event stats (--stats)
  sessions     List visitor sessions, session stats (--stats), or weekly heatmap (--weekly)
  daterange    Earliest and latest recorded timestamps for a website
  raw          Read-only GET escape hatch for any other /api/... endpoint
  help         Show root or command-specific help

GLOBAL OPTIONS
  -h, --help          Show help for the root CLI or a specific command
  -v, --version       Print CLI version
  --pretty            Pretty-print JSON output (default is compact single-line JSON)
  --timeout <MS>      HTTP request timeout in milliseconds (default: 30000)

SITE RESOLUTION (--site)
  Commands that take --site accept an exact match on any of:
    - Website UUID        (direct GET /api/websites/{id}; fastest)
    - Domain              (case-insensitive, ignores leading http(s):// and www.)
    - Exact website name  (case-insensitive)
  Run "umami websites" first if you need to see available sites.

DATE RANGES & TIMEZONES
  Default range: --period 7d.
  Provide EITHER --period OR both --start and --end (never both together).
  Relative periods (--period):
    Rolling:   24h, 7d, 30d, 90d
    Calendar:  today, yesterday, 0day, 24hour, 0week, 7day, 0month, 30day, 90day,
               0year, 6m, 6month, 12m, 12month, 1y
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
  Common filter keys:
    ${ut.join(", ")}
  Operator prefixes supported by Umami v3:
    exact match (default)   --param country=US
    not equal (neq.)        --param path=neq./admin
    contains (c.)           --param path=c./blog
    regex (re.)             --param referrer=re.google|bing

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
  umami heartbeat
  umami websites
  umami summary --period 7d
  umami summary --active-only
  umami stats --site example.com --period 30d --compare yoy
  umami metrics --site example.com --type path --limit 10 --period 30d --expanded
  umami pageviews --site example.com --period 30d --unit day
  umami events --site example.com --stats --period 7d
  umami sessions --site example.com --weekly --period 30d
  umami raw /api/websites/{websiteId}/retention --site example.com --period 30d

Run "umami <command> --help" for complete flags, response shapes, and examples.
`,w={config:`USAGE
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
  --period <PERIOD>    Relative period (${ee.join(", ")}; default: 7d)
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
  --unit <UNIT>        Bucket size: ${te.join(", ")} (auto-selected if omitted)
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

VALID --type VALUES (25 documented Umami v3 dimensions)
  Page & navigation:  path, entry, exit, title, query, hostname
  Acquisition:        referrer, domain, channel, utmSource, utmMedium, utmCampaign, utmContent, utmTerm
  Events & tags:      event, tag
  Visitor & tech:     country, region, city, browser, os, device, screen, language, distinctId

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
  --unit <UNIT>        Time bucket for --series: ${te.join(", ")} (auto-selected if omitted)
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
  umami sessions --site <SITE> [--stats | --weekly] [--limit <N>] [--page <N>]
                 [--search <TEXT>] [--period <PERIOD> | --start <VAL> --end <VAL>]
                 [--timezone <TZ>] [--param KEY=VALUE]... [--timeout <MS>] [--pretty]

DESCRIPTION
  Inspect visitor sessions for a website:
    Default:   List sessions newest-first (GET /api/websites/:websiteId/sessions)
    --stats:   Aggregate session statistics (GET /api/websites/:websiteId/sessions/stats)
    --weekly:  Weekday-by-hour traffic distribution (GET /api/websites/:websiteId/sessions/weekly)

OPTIONS
  --site <SITE>        REQUIRED. Website UUID, exact domain, or exact name
  --stats              Fetch session summary stats (cannot combine with --weekly)
  --weekly             Fetch weekday x hour traffic matrix (cannot combine with --stats)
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
  dedicated command (such as retention, breakdown, attribution, goals, funnels, journeys,
  heatmaps, annotations, segments, utm/metrics, performance/stats, errors, revenue/stats,
  values, event-data, session-data, links, pixels, boards, or teams).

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
`};var pt=new Set(ce),ft=5000,gt={help:{type:"boolean",short:"h"},timeout:{type:"string"},pretty:{type:"boolean"}},W={period:{type:"string"},start:{type:"string"},end:{type:"string"},timezone:{type:"string"}},z={param:{type:"string",multiple:!0}},P={site:{type:"string"}};function Te(e,t){return`${t?JSON.stringify(e,null,2):JSON.stringify(e)}
`}function X(e,t){process.stdout.write(Te(e,t))}function yt(e,t,i){if(e instanceof u){let n={code:e.code,message:M(e.message,t)};if(e.details)n.details=e.details;return process.stderr.write(Te({error:n},i)),e.exitCode}let r=e instanceof Error?e.message:String(e);return process.stderr.write(Te({error:{code:"UNEXPECTED_ERROR",message:M(r,t)}},i)),pe}function J(e,t,i=!1){try{let r=lt({args:e,options:{...gt,...t},allowPositionals:i,strict:!0});return{values:r.values,positionals:r.positionals}}catch(r){let n=r instanceof Error?r.message:"Invalid CLI arguments.";throw new u(`${n} Run with --help for usage details.`,{code:"INVALID_ARGS"})}}function h(e,t){let i=e[t];return typeof i==="string"?i:void 0}function E(e,t){return e[t]===!0}function V(e,t){let i=e[t];if(Array.isArray(i))return i.filter((r)=>typeof r==="string");return typeof i==="string"?[i]:[]}function G(e,t,i={}){let r=h(e,t);if(r===void 0)return;let n=r.trim();if(!/^-?\d+$/.test(n))throw new u(`--${t} must be an integer, got '${r}'.`,{code:"INVALID_ARGS"});let s=Number.parseInt(n,10);if(!Number.isSafeInteger(s))throw new u(`--${t} is out of range.`,{code:"INVALID_ARGS"});if(i.min!==void 0&&s<i.min)throw new u(`--${t} must be at least ${i.min}.`,{code:"INVALID_ARGS"});if(i.max!==void 0&&s>i.max)throw new u(`--${t} must be at most ${i.max}.`,{code:"INVALID_ARGS"});return s}function ue(e){return G(e,"timeout",{min:100,max:300000})??he}function Y(e){let t={};for(let i of e){let r=i.indexOf("=");if(r<=0)throw new u(`Invalid --param '${i}'. Expected KEY=VALUE with a non-empty key.`,{code:"INVALID_ARGS"});let n=i.slice(0,r).trim();if(!n)throw new u(`Invalid --param '${i}': key must not be empty.`,{code:"INVALID_ARGS"});t[n]=i.slice(r+1)}return t}function Se(e){let t=h(e,"compare");if(t===void 0)return;if(t!=="prev"&&t!=="yoy")throw new u(`Invalid --compare '${t}'. Expected 'prev' or 'yoy'.`,{code:"INVALID_ARGS"});return t}function j(e,t){return Ce({period:h(e,"period"),start:h(e,"start"),end:h(e,"end"),timezone:h(e,"timezone")??t})}function O(e){return{startAt:e.startAt,endAt:e.endAt,timezone:e.timezone}}async function ht(e){if(process.stdin.isTTY)throw new u("--key-stdin requires piping the API key via stdin (for example: printf '%s' '<KEY>' | umami config set --url '<URL>' --key-stdin), or run 'umami config init' interactively.",{code:"INVALID_ARGS"});let t=Math.min(e,ft),i=await new Promise((r,n)=>{let s=[],o=process.stdin,a=()=>{clearTimeout(l),o.removeListener("data",d),o.removeListener("end",m),o.removeListener("error",c),o.pause()},l=setTimeout(()=>{a(),n(new u(`Timed out waiting for API key on stdin after ${t}ms. Pipe the key and close stdin (for example: printf '%s' '<KEY>' | umami config set --url '<URL>' --key-stdin).`,{code:"STDIN_TIMEOUT"}))},t),d=(p)=>{s.push(typeof p==="string"?Buffer.from(p):p)},m=()=>{a(),r(Buffer.concat(s).toString("utf8").trim())},c=(p)=>{a(),n(new u(`Failed to read API key from stdin: ${p.message}`,{code:"STDIN_ERROR"}))};o.on("data",d),o.once("end",m),o.once("error",c),o.resume()});return H(i)}async function _e(e){let t=dt({input:process.stdin,output:process.stderr});return new Promise((i)=>{t.question(e,(r)=>{t.close(),i(r.trim())})})}async function wt(e){return process.stderr.write(e),new Promise((t,i)=>{let r=process.stdin,n=r.isRaw;if(r.isTTY&&typeof r.setRawMode==="function")r.setRawMode(!0);r.resume();let s="",o=()=>{if(r.removeListener("data",a),r.isTTY&&typeof r.setRawMode==="function")r.setRawMode(Boolean(n));r.pause()},a=(l)=>{let d=l.toString("utf8");for(let m of d){if(m==="\x03"){o(),process.stderr.write(`
`),i(new u("Interactive setup cancelled by user.",{code:"CANCELLED"}));return}if(m==="\r"||m===`
`){o(),process.stderr.write(`
`),t(s.trim());return}if(m===""||m==="\b"){if(s.length>0)s=s.slice(0,-1),process.stderr.write("\b \b");continue}if(m>=" ")s+=m,process.stderr.write("*")}};r.on("data",a)})}async function Ae(e,t,i){let r=Date.now(),n=!1;try{let m=await I({baseUrl:e,path:"/api/heartbeat",timeoutMs:i});n=k(m)?m.ok!==!1:!0}catch{n=!1}let s=Date.now()-r,o=Date.now(),a=await I({baseUrl:e,apiKey:t,path:"/api/websites",params:{page:1,pageSize:1,includeTeams:!0},timeoutMs:i}),l=Date.now()-o;if(!k(a)||!Array.isArray(a.data))throw new b(null,"Unexpected response shape from /api/websites during verification.","UNEXPECTED_RESPONSE");let d=Z(a.count)??a.data.length;return{heartbeat:{ok:n,latencyMs:s},auth:{ok:!0,accessibleWebsites:d,latencyMs:l}}}async function ze(e,t,i){let r=Array(e.length),n=0,s=Math.min(t,e.length);return await Promise.all(Array.from({length:s},async()=>{while(n<e.length){let o=n;n+=1,r[o]=await i(e[o])}})),r}function bt(e,t){if(!k(e))throw new b(null,`Unexpected response shape from /metrics/expanded: row ${t} is not an object.`,"UNEXPECTED_RESPONSE");let i={};for(let r of se){let n=Z(e[r]);if(n===null)throw new b(null,`Unexpected response shape from /metrics/expanded: row ${t} has missing or non-numeric '${r}'.`,"UNEXPECTED_RESPONSE");i[r]=n}return{name:typeof e.name==="string"?e.name:String(e.name??e.x??""),...i,...Q(i)}}async function It(e,t){let i=e[0];if(!i||i==="--help"||i==="-h"){process.stdout.write(w.config);return}let r=e.slice(1);if(i==="status"){let{values:n}=J(r,{});if(E(n,"help")){process.stdout.write(w["config status"]);return}let s=q();t.value=s.key,X({configured:Boolean(s.url&&s.key),url:s.url??null,urlSource:s.urlSource,keyConfigured:Boolean(s.key),keySource:s.keySource,timezone:s.timezone,timezoneSource:s.timezoneSource,configRoot:s.configRoot,configFile:s.configFile,fileExists:s.fileExists,fileError:s.fileError??null},E(n,"pretty"));return}if(i==="clear"){let{values:n}=J(r,{});if(E(n,"help")){process.stdout.write(w["config clear"]);return}let s=ke();X({cleared:s.removed,filePath:s.filePath},E(n,"pretty"));return}if(i==="test"){let{values:n}=J(r,{});if(E(n,"help")){process.stdout.write(w["config test"]);return}let s=ue(n),o=q();t.value=o.key;let a=ge(o),l=await Ae(a.url,a.key,s);X({ok:!0,url:a.url,...l},E(n,"pretty"));return}if(i==="set"){let{values:n}=J(r,{url:{type:"string"},key:{type:"string"},"key-stdin":{type:"boolean"},timezone:{type:"string"},"skip-verify":{type:"boolean"}});if(E(n,"help")){process.stdout.write(w["config set"]);return}let s=h(n,"url"),o=h(n,"key"),a=E(n,"key-stdin"),l=h(n,"timezone"),d=E(n,"skip-verify"),m=ue(n);if(o!==void 0&&a)throw new u("Use either --key-stdin or --key, not both.",{code:"INVALID_ARGS"});let c;if(a)c=await ht(m);else if(o!==void 0)c=H(o);let p=s!==void 0?F(s):void 0,f=l!==void 0?x(l):void 0;if(p===void 0&&c===void 0&&f===void 0)throw new u("Provide at least one of --url, --key-stdin, --key, or --timezone. Run 'umami config set --help' for examples.",{code:"MISSING_ARG"});let y=q(),N=p??y.url,C=c??y.key;t.value=C;let R;if(!d&&N&&C)R=await Ae(N,C,m);let g=ye({url:p,key:c,timezone:f});X({saved:!0,filePath:g.filePath,url:g.saved.url??null,keyConfigured:g.saved.keyConfigured,timezone:g.saved.timezone??null,verified:Boolean(R),...R?{verification:R}:{}},E(n,"pretty"));return}if(i==="init"){let{values:n}=J(r,{"skip-verify":{type:"boolean"}});if(E(n,"help")){process.stdout.write(w["config init"]);return}if(!process.stdin.isTTY)throw new u("'umami config init' requires an interactive terminal. In non-interactive environments, run: printf '%s' '<API_KEY>' | umami config set --url '<URL>' --key-stdin",{code:"NON_INTERACTIVE"});let s=ue(n),o=E(n,"skip-verify"),a=q(),l=a.url?`Umami instance URL [${a.url}]: `:"Umami instance URL (e.g. https://analytics.example.com): ",d=await _e(l)||a.url||"",m=F(d),c=a.key?"Umami API key [leave blank to keep existing]: ":"Umami API key: ",p=await wt(c),f=p?H(p):a.key;if(!f)throw new u("Umami API key is required.",{code:"INVALID_KEY"});t.value=f;let y=`Default IANA timezone [${a.timezone}]: `,N=await _e(y),C=N?x(N):a.timezone,R;if(!o)R=await Ae(m,f,s);let g=ye({url:m,key:f,timezone:C});X({saved:!0,filePath:g.filePath,url:g.saved.url??null,keyConfigured:g.saved.keyConfigured,timezone:g.saved.timezone??null,verified:Boolean(R),...R?{verification:R}:{}},E(n,"pretty"));return}throw new u(`Unknown config subcommand '${i}'. Valid subcommands: status, init, set, test, clear.`,{code:"UNKNOWN_COMMAND"})}var Et={heartbeat:{help:w.heartbeat,options:{url:{type:"string"}},async run({values:e,timeoutMs:t}){let i=h(e,"url"),r;if(i)r=F(i);else{let l=q();if(!l.url)throw new u("No Umami URL configured. Pass --url <URL>, set UMAMI_URL, or configure with 'umami config set'.",{code:"CONFIG_MISSING",exitCode:2});r=l.url}let n=Date.now(),s=await I({baseUrl:r,path:"/api/heartbeat",timeoutMs:t}),o=Date.now()-n;return{ok:k(s)?s.ok!==!1:!0,url:r,latencyMs:o,response:s}}},websites:{help:w.websites,options:{...P,search:{type:"string"},"no-teams":{type:"boolean"}},requiresAuth:!0,async run({values:e,creds:t,timeoutMs:i}){let r=h(e,"site");if(r!==void 0)return{website:await B({baseUrl:t.url,apiKey:t.key,identifier:r,timeoutMs:i})};let n=await oe({baseUrl:t.url,apiKey:t.key,search:h(e,"search"),includeTeams:!E(e,"no-teams"),timeoutMs:i});return{count:n.length,websites:n}}},summary:{help:w.summary,options:{...P,...W,...z,"active-only":{type:"boolean"},compare:{type:"string"}},requiresAuth:!0,async run({values:e,creds:t,timeoutMs:i}){let r=h(e,"site"),n=E(e,"active-only"),s=r!==void 0,o=s?[A(await B({baseUrl:t.url,apiKey:t.key,identifier:r,timeoutMs:i}))]:(await oe({baseUrl:t.url,apiKey:t.key,includeTeams:!0,timeoutMs:i})).map(A);if(n){let g=await ze(o,5,async(T)=>{try{let D=await I({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${T.id}/active`,timeoutMs:i});return{ok:!0,site:T,active:ae(D)}}catch(D){if(s||!(D instanceof b))throw D;return{ok:!1,site:T,error:{code:D.code,message:D.message,status:D.status}}}}),S=g.filter((T)=>T.ok).map((T)=>({site:T.site,active:T.active})),v=g.filter((T)=>!T.ok).map((T)=>({site:T.site,error:T.error}));if(o.length>0&&S.length===0&&v.length>0)throw new b(v[0].error.status,`All ${v.length} websites failed: ${v[0].error.message}`,v[0].error.code);let $e=S.reduce((T,D)=>T+D.active,0);return{siteCount:S.length,...v.length>0?{failedCount:v.length}:{},totalActive:$e,sites:S,...v.length>0?{errors:v}:{}}}let a=j(e,t.timezone),l=Se(e)??"prev",d=Y(V(e,"param")),m=await ze(o,5,async(g)=>{try{let[S,v]=await Promise.all([I({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${g.id}/stats`,params:{...O(a),compare:l,...d},timeoutMs:i}),I({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${g.id}/active`,timeoutMs:i})]);return{ok:!0,site:g,active:ae(v),stats:we(S)}}catch(S){if(s||!(S instanceof b))throw S;return{ok:!1,site:g,error:{code:S.code,message:S.message,status:S.status}}}}),c=m.filter((g)=>g.ok).map(({site:g,active:S,stats:v})=>({site:g,active:S,stats:v})),p=m.filter((g)=>!g.ok).map(({site:g,error:S})=>({site:g,error:S}));if(o.length>0&&c.length===0&&p.length>0)throw new b(p[0].error.status,`All ${p.length} websites failed: ${p[0].error.message}`,p[0].error.code);let f={pageviews:0,visitors:0,visits:0,bounces:0,totaltime:0},y={pageviews:0,visitors:0,visits:0,bounces:0,totaltime:0},N=0,C=!1;for(let g of c){N+=g.active;for(let S of se)if(f[S]+=g.stats[S],g.stats.comparison)C=!0,y[S]+=g.stats.comparison[S]}let R={...f,...Q(f),active:N,...C?{comparison:{...y,...Q(y)}}:{}};return{range:a,compare:l,siteCount:c.length,...p.length>0?{failedCount:p.length}:{},totals:R,sites:c,...p.length>0?{errors:p}:{}}}},stats:{help:w.stats,options:{...P,...W,...z,compare:{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:r}){let n=j(e,t.timezone),s=Se(e)??"prev",o=Y(V(e,"param")),a=await I({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/stats`,params:{...O(n),compare:s,...o},timeoutMs:r});return{site:A(i),range:n,compare:s,stats:we(a)}}},active:{help:w.active,options:{...P},requiresAuth:!0,requiresSite:!0,async run({creds:e,site:t,timeoutMs:i}){let r=await I({baseUrl:e.url,apiKey:e.key,path:`/api/websites/${t.id}/active`,timeoutMs:i});return{site:A(t),visitors:ae(r)}}},realtime:{help:w.realtime,options:{...P,...z,timezone:{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:r}){let n=x(h(e,"timezone")??t.timezone),s=Y(V(e,"param")),o=await I({baseUrl:t.url,apiKey:t.key,path:`/api/realtime/${i.id}`,params:{timezone:n,...s},timeoutMs:r});return{site:A(i),timezone:n,data:o}}},pageviews:{help:w.pageviews,options:{...P,...W,...z,unit:{type:"string"},compare:{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:r}){let n=j(e,t.timezone),s=be(n.startAt,n.endAt,h(e,"unit")),o=Se(e),a=Y(V(e,"param")),l=await I({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/pageviews`,params:{...O(n),unit:s,compare:o,...a},timeoutMs:r});return{site:A(i),range:n,unit:s,...o?{compare:o}:{},data:l}}},metrics:{help:w.metrics,options:{...P,...W,...z,type:{type:"string"},expanded:{type:"boolean"},limit:{type:"string"},offset:{type:"string"},search:{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:r}){let n=h(e,"type")?.trim();if(!n)throw new u(`--type <TYPE> is required for 'metrics'. Valid types: ${ce.join(", ")}.`,{code:"MISSING_ARG"});if(!pt.has(n))throw new u(`Unsupported metric --type '${n}'. Valid types: ${ce.join(", ")}.`,{code:"INVALID_ARGS"});let s=E(e,"expanded"),o=G(e,"limit",{min:1}),a=G(e,"offset",{min:0}),l=h(e,"search"),d=j(e,t.timezone),m=Y(V(e,"param")),c=s?`/api/websites/${i.id}/metrics/expanded`:`/api/websites/${i.id}/metrics`,p=await I({baseUrl:t.url,apiKey:t.key,path:c,params:{...O(d),type:n,limit:o,offset:a,search:l,...m},timeoutMs:r});if(!Array.isArray(p))throw new b(null,`Unexpected response shape from ${c}: expected a JSON array.`,"UNEXPECTED_RESPONSE");let f=s?p.map((y,N)=>bt(y,N)):p;return{site:A(i),range:d,type:n,expanded:s,count:f.length,rows:f}}},events:{help:w.events,options:{...P,...W,...z,series:{type:"boolean"},stats:{type:"boolean"},unit:{type:"string"},limit:{type:"string"},page:{type:"string"},search:{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:r}){let n=E(e,"series"),s=E(e,"stats");if(n&&s)throw new u("Use either --series or --stats, not both.",{code:"INVALID_ARGS"});let o=j(e,t.timezone),a=Y(V(e,"param"));if(n){let p=be(o.startAt,o.endAt,h(e,"unit")),f=G(e,"limit",{min:1}),y=await I({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/events/series`,params:{...O(o),unit:p,limit:f,...a},timeoutMs:r});return{site:A(i),range:o,mode:"series",unit:p,data:y}}if(s){let p=await I({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/events/stats`,params:{...O(o),...a},timeoutMs:r});return{site:A(i),range:o,mode:"stats",data:p}}let l=G(e,"limit",{min:1})??20,d=G(e,"page",{min:1})??1,m=h(e,"search"),c=await I({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/events`,params:{...O(o),page:d,pageSize:l,search:m,...a},timeoutMs:r});return{site:A(i),range:o,mode:"list",data:c}}},sessions:{help:w.sessions,options:{...P,...W,...z,stats:{type:"boolean"},weekly:{type:"boolean"},limit:{type:"string"},page:{type:"string"},search:{type:"string"}},requiresAuth:!0,requiresSite:!0,async run({values:e,creds:t,site:i,timeoutMs:r}){let n=E(e,"stats"),s=E(e,"weekly");if(n&&s)throw new u("Use either --stats or --weekly, not both.",{code:"INVALID_ARGS"});let o=j(e,t.timezone),a=Y(V(e,"param"));if(n){let p=await I({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/sessions/stats`,params:{startAt:o.startAt,endAt:o.endAt,...a},timeoutMs:r});return{site:A(i),range:o,mode:"stats",data:p}}if(s){let p=await I({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/sessions/weekly`,params:{...O(o),...a},timeoutMs:r});return{site:A(i),range:o,mode:"weekly",data:p}}let l=G(e,"limit",{min:1})??20,d=G(e,"page",{min:1})??1,m=h(e,"search"),c=await I({baseUrl:t.url,apiKey:t.key,path:`/api/websites/${i.id}/sessions`,params:{...O(o),page:d,pageSize:l,search:m,...a},timeoutMs:r});return{site:A(i),range:o,mode:"list",data:c}}},daterange:{help:w.daterange,options:{...P},requiresAuth:!0,requiresSite:!0,async run({creds:e,site:t,timeoutMs:i}){let r=await I({baseUrl:e.url,apiKey:e.key,path:`/api/websites/${t.id}/daterange`,timeoutMs:i});return{site:A(t),data:r}}},raw:{help:w.raw,options:{...P,...W,...z},allowPositionals:!0,requiresAuth:!0,async run({values:e,positionals:t,creds:i,timeoutMs:r}){if(t.length!==1)throw new u("Expected exactly one positional API path starting with '/api/' (for example: umami raw /api/websites/{websiteId}/retention --site example.com --period 30d).",{code:"INVALID_ARGS"});let n=t[0],s=h(e,"site"),o;if(n.includes("{websiteId}")){if(!s)throw new u("Path contains '{websiteId}' placeholder; pass --site <SITE> to resolve it automatically.",{code:"MISSING_ARG"});let c=await B({baseUrl:i.url,apiKey:i.key,identifier:s,timeoutMs:r});o=A(c),n=n.replaceAll("{websiteId}",c.id)}else if(s)throw new u("--site on 'raw' is only used to replace '{websiteId}' in <PATH> (for example /api/websites/{websiteId}/retention).",{code:"INVALID_ARGS"});let a={},l=h(e,"period")!==void 0||h(e,"start")!==void 0||h(e,"end")!==void 0,d;if(l)d=j(e,i.timezone),Object.assign(a,O(d));else if(h(e,"timezone")!==void 0)a.timezone=x(h(e,"timezone"));Object.assign(a,Y(V(e,"param")));let m=await I({baseUrl:i.url,apiKey:i.key,path:n,params:a,timeoutMs:r});return{path:n,...o?{site:o}:{},...d?{range:d}:{},data:m}}}};function St(e){if(e.length===0){process.stdout.write(Ee);return}if(e[0]==="--help"||e[0]==="-h"){process.stdout.write(w.help);return}let t=e.slice(0,2).join(" ");if(w[t]){process.stdout.write(w[t]);return}let i=e[0];if(w[i]){process.stdout.write(w[i]);return}throw new u(`Unknown help topic '${e.join(" ")}'. Run 'umami --help' to list all commands.`,{code:"UNKNOWN_COMMAND"})}async function At(e,t){let i=e[0],r=e.slice(1);if(!i||i==="--help"||i==="-h")return process.stdout.write(Ee),K;if(i==="--version"||i==="-v")return process.stdout.write(`umami ${Ie}
`),K;if(i==="help")return St(r),K;if(i==="config")return await It(r,t),K;let n=Et[i];if(!n)throw new u(`Unknown command '${i}'. Run 'umami --help' to see available commands.`,{code:"UNKNOWN_COMMAND"});let{values:s,positionals:o}=J(r,n.options,n.allowPositionals);if(E(s,"help"))return process.stdout.write(n.help),K;let a=ue(s),l=E(s,"pretty"),d,m,c;if(n.requiresAuth)d=q(),t.value=d.key,m=ge(d);if(n.requiresSite){let f=h(s,"site")?.trim();if(!f)throw new u(`--site <SITE> is required for '${i}'. Run 'umami websites' to list available sites.`,{code:"MISSING_ARG"});c=await B({baseUrl:m.url,apiKey:m.key,identifier:f,timeoutMs:a})}let p=await n.run({values:s,positionals:o,timeoutMs:a,pretty:l,config:d,creds:m,site:c,secretRef:t});return X(p,l),K}var Ve={},Tt=process.argv.slice(2).includes("--pretty");try{let e=await At(process.argv.slice(2),Ve);process.exit(e)}catch(e){let t=yt(e,Ve.value,Tt);process.exit(t)}
