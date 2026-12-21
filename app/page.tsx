"use client";
import {useEffect,useState,useRef,FormEvent} from "react";
type Source={title:string;url:string|null;page:number|null;excerpt:string;kind:string};
type Message={role:string;text:string;sources:Source[];mode:string;retrieval?:string};
type University={id:string;name:string;city:string;program:string;degree:string;language:string;focus:string;url:string;summary:string};
type Doc={id:string;title:string;chunks:number};
type Application={id:string;programme:string;university:string;deadline:string|null;status:string;notes:string};
type Health={ollama_reachable:boolean;model:string;embedding_model:string;model_ready:boolean;embedding_ready:boolean};
type Tab="assistant"|"universities"|"documents"|"applications"|"budget";
const statuses=["Shortlisted","Preparing","Submitted","Accepted","Rejected"];
const blank={programme:"",university:"",deadline:"",status:"Shortlisted",notes:""};
const navigation:{id:Tab;name:string;de:string;symbol:string}[]=[{id:"assistant",name:"AI assistant",de:"KI-Assistent",symbol:"✳"},{id:"universities",name:"Universities",de:"Hochschulen",symbol:"◇"},{id:"documents",name:"My documents",de:"Dokumente",symbol:"▤"},{id:"applications",name:"Applications",de:"Bewerbungen",symbol:"▣"},{id:"budget",name:"Budget planner",de:"Budgetplaner",symbol:"€"}];
async function api<T>(path:string,init?:RequestInit):Promise<T>{const r=await fetch("/api/"+path,init);const data=await r.json();if(!r.ok)throw new Error(typeof data.detail==="string"?data.detail:"The request could not be completed. Check your inputs.");return data;}
function json(method:string,data:unknown):RequestInit{return {method,headers:{"Content-Type":"application/json"},body:JSON.stringify(data)};}
// Render a safe subset of Markdown as React elements, never raw HTML.
function inlineText(text:string){
 return text.split(/(\*\*[^*\n]+\*\*|__[^_\n]+__|`[^`\n]+`|\*[^*\n]+\*)/g).map((part,i)=>{
 if(part.startsWith("**")&&part.endsWith("**")||part.startsWith("__")&&part.endsWith("__"))return <strong key={i}>{part.slice(2,-2)}</strong>;
 if(part.startsWith("`")&&part.endsWith("`"))return <code key={i}>{part.slice(1,-1)}</code>;
 if(part.startsWith("*")&&part.endsWith("*")&&part.length>2)return <em key={i}>{part.slice(1,-1)}</em>;
 return part;
 });
}
function AnswerText({text}:{text:string}){
 const lines=text.replace(/\r\n/g,"\n").split("\n");
 const blocks:React.ReactNode[]=[];
 for(let i=0;i<lines.length;){
 const line=lines[i].trim();
 if(!line){i++;continue;}
 const heading=line.match(/^#{1,6}\s+(.+)$/);
 if(heading){blocks.push(<h3 key={i}>{inlineText(heading[1])}</h3>);i++;continue;}
 const ordered=/^\d+\.\s+/;
 const bullet=/^[-*+]\s+/;
 if(ordered.test(line)||bullet.test(line)){
 const isOrdered=ordered.test(line), pattern=isOrdered?ordered:bullet,start=i,items=[];
 while(i<lines.length&&pattern.test(lines[i].trim())){items.push(<li key={i}>{inlineText(lines[i].trim().replace(pattern,""))}</li>);i++;}
 blocks.push(isOrdered?<ol key={start} start={Number(line.match(/^\d+/)?.[0]||1)}>{items}</ol>:<ul key={start}>{items}</ul>);continue;
 }
 blocks.push(<p key={i}>{inlineText(line)}</p>);i++;
 }
 return <div className="formatted-answer">{blocks}</div>;
}

export default function StudyCompass(){
 const [tab,setTab]=useState<Tab>("assistant"),[lang,setLang]=useState<"en"|"de">("en"),[dark,setDark]=useState(false),[health,setHealth]=useState<Health|null>(null);
 const [messages,setMessages]=useState<Message[]>([]),[question,setQuestion]=useState(""),[busy,setBusy]=useState(false),[useAI,setUseAI]=useState(true),[error,setError]=useState("");
 const [universities,setUniversities]=useState<University[]>([]),[search,setSearch]=useState(""),[compare,setCompare]=useState<string[]>([]),[docs,setDocs]=useState<Doc[]>([]),[apps,setApps]=useState<Application[]>([]);
 const [draft,setDraft]=useState(blank),[editing,setEditing]=useState<string|null>(null),[formOpen,setFormOpen]=useState(false),[uploading,setUploading]=useState(false);
 const [costs,setCosts]=useState({rent:450,food:220,transport:50,insurance:140,other:150,semester:300,months:12});
 const [ready,setReady]=useState(false),[checking,setChecking]=useState(false);
 const end=useRef<HTMLDivElement>(null),fileRef=useRef<HTMLInputElement>(null);
 const t=(en:string,de:string)=>lang==="de"?de:en;
 async function reload(){const [h,u,d,a]=await Promise.all([api<{messages:Message[]}>("history"),api<{universities:University[]}>("universities"),api<{documents:Doc[]}>("documents"),api<{applications:Application[]}>("applications")]);setMessages(h.messages);setUniversities(u.universities);setDocs(d.documents);setApps(a.applications);}
 async function refreshHealth(){setChecking(true);try{setHealth(await api<Health>("health"));}catch{setHealth(null);}finally{setChecking(false);}}
 useEffect(()=>{setLang(localStorage.getItem("sc-language")==="de"?"de":"en");setDark(localStorage.getItem("sc-theme")==="dark");api("health").then(h=>{setHealth(h as Health);return reload()}).then(()=>setReady(true)).catch(e=>{setError(e.message);setReady(true)});},[]);
 useEffect(()=>{document.documentElement.lang=lang;document.documentElement.dataset.theme=dark?"dark":"light";},[lang,dark]);
 useEffect(()=>{if(tab==="assistant"&&messages.length)end.current?.scrollIntoView({behavior:"smooth",block:"end"});},[messages,tab,busy]);
 function navigate(next:Tab){setTab(next);setError("");}
 async function ask(text:string){if(busy||!text.trim()||!ready)return;setBusy(true);setError("");setQuestion("");setMessages(m=>[...m,{role:"user",text,sources:[],mode:"user"}]);try{const answer=await api<Message>("chat",json("POST",{question:text,use_ai:useAI,language:lang}));setMessages(m=>[...m,answer]);}catch(e){setError((e as Error).message);setMessages(m=>m.slice(0,-1));setQuestion(text);}finally{setBusy(false);}}
 async function clear(){if(busy||!window.confirm(t("Clear this conversation?","Unterhaltung löschen?")))return;try{await api("history",{method:"DELETE"});setMessages([]);}catch(e){setError((e as Error).message);}}
 async function upload(file:File){setUploading(true);setError("");try{const fd=new FormData();fd.append("file",file);const d=await api<Doc>("documents",{method:"POST",body:fd});setDocs(v=>[...v,d]);}catch(e){setError((e as Error).message);}finally{setUploading(false);if(fileRef.current)fileRef.current.value="";}}
 async function removeDocument(id:string){if(busy||!window.confirm(t("Remove this PDF and clear conversation history that may contain its excerpts?","PDF und bisherigen Chatverlauf entfernen?")))return;try{await api("documents/"+id,{method:"DELETE"});setDocs(v=>v.filter(d=>d.id!==id));setMessages([]);}catch(e){setError((e as Error).message);}}
 function startApplication(u?:University){setDraft(u?{...blank,university:u.name,programme:u.program}:blank);setEditing(null);setFormOpen(true);navigate("applications");}
 async function saveApplication(e:FormEvent){e.preventDefault();setError("");try{const result=await api<Application>(editing?"applications/"+editing:"applications",json(editing?"PUT":"POST",{...draft,deadline:draft.deadline||null}));setApps(v=>editing?v.map(a=>a.id===editing?result:a):[...v,result]);setFormOpen(false);setEditing(null);setDraft(blank);}catch(e){setError((e as Error).message);}}
 async function removeApplication(id:string){if(!window.confirm(t("Remove this application?","Bewerbung entfernen?")))return;try{await api("applications/"+id,{method:"DELETE"});setApps(v=>v.filter(a=>a.id!==id));}catch(e){setError((e as Error).message);}}
 const selected=universities.filter(u=>compare.includes(u.id));
 const filtered=universities.filter(u=>[u.name,u.city,u.program,u.focus,u.language].join(" ").toLowerCase().includes(search.toLowerCase()));
 const monthly=costs.rent+costs.food+costs.transport+costs.insurance+costs.other;
 return <div className={"shell chat-container"+(tab==="assistant"?" chat-layout":"")}>
  <header className="chat-header">
   <h1>StudyCompass AI</h1>
   <div className="top-actions">
    <div className="language" aria-label="Language"><button aria-pressed={lang==="en"} onClick={()=>{setLang("en");localStorage.setItem("sc-language","en")}}>EN</button><button aria-pressed={lang==="de"} onClick={()=>{setLang("de");localStorage.setItem("sc-language","de")}}>DE</button></div>
    <button className="theme-toggle" aria-label="Toggle dark mode" onClick={()=>{setDark(!dark);localStorage.setItem("sc-theme",!dark?"dark":"light")}}>{dark?"☀️":"🌙"}</button>
   </div>
  </header>
  <nav aria-label="Workspace">{navigation.map(n=><button key={n.id} aria-current={tab===n.id?"page":undefined} className={tab===n.id?"active":""} onClick={()=>navigate(n.id)}>{lang==="de"?n.de:n.name}{n.id==="applications"&&apps.length>0&&<small> ({apps.length})</small>}</button>)}</nav>
  <main>
   <div className="content">
    {error&&<div className="error" role="alert">{error}<button onClick={()=>setError("")} aria-label="Dismiss error">×</button></div>}
    {tab==="assistant"&&<section className="chat-section">
     <div className="chat-panel">
      <div className="chat-top">
       <div className="model-controls"><span className="model-status"><span className={health?.model_ready?"dot online":"dot"}/>{!useAI?t("Source-only mode","Quellenmodus"):!ready||checking?t("Checking Ollama…","Ollama wird geprüft…"):health?.model_ready?t("Ollama connected","Ollama verbunden"):health?.ollama_reachable?t("Chat model missing","Chatmodell fehlt"):t("Ollama not connected","Ollama nicht verbunden")}</span><button className="quiet" disabled={checking} onClick={refreshHealth}>{t("Check connection","Verbindung prüfen")}</button></div>
       <div className="chat-options"><label className="switch"><input type="checkbox" checked={useAI} onChange={e=>setUseAI(e.target.checked)}/>{t("Use local AI","Lokale KI nutzen")}</label><button className="quiet" disabled={busy||!messages.length} onClick={clear}>{t("New chat","Neuer Chat")}</button></div>
      </div>
      {ready&&useAI&&!health?.model_ready&&<div className="connection-note" role="status">{health?.ollama_reachable?t("Download the chat model with ollama pull "+health.model+". Until then, source search still works.","Lade das Chatmodell mit ollama pull "+health.model+". Die Quellensuche funktioniert weiterhin."):t("Start Ollama locally, then click Check connection. Source search still works.","Starte Ollama lokal und prüfe die Verbindung. Die Quellensuche funktioniert weiterhin.")}</div>}
      <div className="chat-body" aria-live="polite">
       {!messages.length&&<div className="message assistant"><div className="message-text">{t("Hey, how may I help you with studying abroad?","Hallo, wie kann ich dir beim Auslandsstudium helfen?")}</div></div>}
       {messages.map((m,i)=><div key={i} className={"message "+m.role}><div className="message-label">{m.role==="user"?t("You","Du"):"StudyCompass"}{m.role==="assistant"&&<span className="mode">{m.mode==="ollama"?"Local LLM":m.mode==="workspace_help"?t("Assistant","Assistent"):"Source notes"}{m.retrieval&&m.retrieval!=="none"?" · "+m.retrieval:""}</span>}</div><div className="message-text">{m.role==="assistant"?<AnswerText text={m.text}/>:m.text}</div>{m.sources.length>0&&<div className="sources"><strong>{t("Source material","Quellen")}</strong>{m.sources.map((s,j)=><details key={j}><summary>[{j+1}] {s.title}{s.page?" · p. "+s.page:""}</summary><p>{s.excerpt}</p>{s.url&&<a href={s.url} target="_blank" rel="noreferrer">{t("Official source","Offizielle Quelle")} ↗</a>}</details>)}</div>}</div>)}
       {busy&&<div className="thinking" role="status">{t("Searching your sources…","Quellen werden durchsucht…")}</div>}<div ref={end}/>
      </div>
      <form className="composer" onSubmit={e=>{e.preventDefault();ask(question);}}><label className="sr-only" htmlFor="question">{t("Ask a question","Frage stellen")}</label><textarea id="question" value={question} maxLength={1500} placeholder={t("Type your message...","Schreibe deine Nachricht...")} onChange={e=>setQuestion(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();ask(question)}}}/><button className="send" disabled={busy||!question.trim()||!ready} aria-label="Send question">{busy?"…":t("Send","Senden")}</button></form>
      <p className="disclaimer">{t("Verify admission details with official sources. Use public or fictional documents only.","Prüfe Zulassungsdetails bei offiziellen Quellen. Verwende nur öffentliche oder fiktive Dokumente.")}</p>
     </div>
    </section>}
    {tab==="universities"&&<section><div className="section-heading"><div><h2>{t("Universities","Hochschulen")}</h2><p>{t("Explore a curated collection of English-taught master's programmes. Confirm current details on official sites.","Entdecke ausgewählte englischsprachige Masterstudiengänge.")}</p></div><a className="secondary" target="_blank" rel="noreferrer" href="https://www.daad.de/en/studying-in-germany/universities/all-degree-programmes/">DAAD directory ↗</a></div><div className="searchbox"><label htmlFor="university-search">{t("Search programmes","Studiengänge suchen")}</label><input id="university-search" placeholder="City, university, subject…" value={search} onChange={e=>setSearch(e.target.value)}/><small>{filtered.length} {t("curated programmes","ausgewählte Studiengänge")}</small></div><div className="university-grid">{filtered.map(u=><article className="university-card" key={u.id}><p className="eyebrow">{u.city} · Germany</p><h2>{u.name}</h2><h3>{u.program}, {u.degree}</h3><div className="tag">{u.language}</div><p>{u.summary}</p><p className="small">{u.focus}</p><a href={u.url} target="_blank" rel="noreferrer">{t("Official programme","Studiengang")} ↗</a><div className="card-actions"><button className="primary" onClick={()=>startApplication(u)}>{t("Track programme","Vormerken")}</button><label><input type="checkbox" checked={compare.includes(u.id)} onChange={e=>setCompare(v=>e.target.checked?[...v,u.id]:v.filter(id=>id!==u.id))}/>{t("Compare","Vergleichen")}</label></div></article>)}</div>{!filtered.length&&<p className="empty">{t("No matching programmes in this sample. Try the DAAD directory.","Keine passenden Studiengänge. Nutze das DAAD-Verzeichnis.")}</p>}{selected.length>1&&<div className="panel compare"><h2>{t("Programme comparison","Studiengangsvergleich")}</h2><div className="table-scroll"><table><thead><tr><th>Programme</th>{selected.map(u=><th key={u.id}>{u.name}</th>)}</tr></thead><tbody>{(["program","city","language","focus"] as const).map(k=><tr key={k}><th>{k}</th>{selected.map(u=><td key={u.id}>{u[k]}</td>)}</tr>)}</tbody></table></div></div>}</section>}
    {tab==="documents"&&<section><div className="section-heading"><div><h2>{t("My documents","Meine Dokumente")}</h2><p>{t("Upload public course brochures or fictional admission documents, then ask questions in the assistant.","Lade öffentliche Broschüren oder fiktive Dokumente hoch und stelle Fragen im Chat.")}</p></div></div><div className="panel upload-zone"><h2>{t("Add a PDF","PDF hinzufügen")}</h2><p>{t("Text-based PDFs · 5 MB each · 30 pages max · 5 documents","Textbasierte PDFs · je 5 MB · max. 30 Seiten · 5 Dokumente")}</p><input ref={fileRef} type="file" accept=".pdf,application/pdf" aria-label="Upload PDF" onChange={e=>e.target.files?.[0]&&upload(e.target.files[0])} disabled={uploading||busy}/><button className="primary" onClick={()=>fileRef.current?.click()} disabled={uploading||busy}>{uploading?t("Processing…","Verarbeitung…"):t("Choose PDF","PDF auswählen")}</button><small>{t("Extracted text stays in your local workspace. Scanned PDFs require OCR first.","Extrahierter Text bleibt lokal. Gescannte PDFs benötigen OCR.")}</small></div><div className="panel"><h2>{t("Your library","Deine Bibliothek")} ({docs.length})</h2>{docs.length?docs.map(d=><div className="doc-row" key={d.id}><div><strong>{d.title}</strong><small>{d.chunks} {t("searchable chunks","durchsuchbare Abschnitte")}</small></div><button className="secondary" onClick={()=>{navigate("assistant");setQuestion("Summarize "+d.title)}}>{t("Ask assistant","Chat öffnen")}</button><button className="danger" onClick={()=>removeDocument(d.id)} disabled={busy}>{t("Remove","Entfernen")}</button></div>):<p className="empty">{t("No PDFs uploaded yet. The assistant already includes a few official source notes.","Noch keine PDFs. Einige offizielle Quellen sind bereits enthalten.")}</p>}</div></section>}
    {tab==="applications"&&<section><div className="section-heading"><div><h2>{t("Applications","Bewerbungen")}</h2><p>{t("Save programmes, deadlines and application status. Dates are entered by you.","Speichere Studiengänge, Fristen und Bewerbungsstatus.")}</p></div><button className="primary" onClick={()=>startApplication()}>{t("+ Add application","+ Bewerbung")}</button></div><div className="stats">{statuses.map(s=><div className="panel" key={s}><strong>{apps.filter(a=>a.status===s).length}</strong><small>{s}</small></div>)}</div>{formOpen&&<form className="panel app-form" onSubmit={saveApplication}><h2>{editing?t("Edit application","Bewerbung bearbeiten"):t("New application","Neue Bewerbung")}</h2><div className="form-grid"><label>University<input required maxLength={180} value={draft.university} onChange={e=>setDraft({...draft,university:e.target.value})}/></label><label>Programme<input required maxLength={180} value={draft.programme} onChange={e=>setDraft({...draft,programme:e.target.value})}/></label><label>Deadline<input type="date" value={draft.deadline} onChange={e=>setDraft({...draft,deadline:e.target.value})}/></label><label>Status<select value={draft.status} onChange={e=>setDraft({...draft,status:e.target.value})}>{statuses.map(s=><option key={s}>{s}</option>)}</select></label></div><label>Notes<textarea maxLength={1500} value={draft.notes} onChange={e=>setDraft({...draft,notes:e.target.value})}/></label><div className="card-actions"><button className="primary" type="submit">{t("Save application","Speichern")}</button><button className="secondary" type="button" onClick={()=>setFormOpen(false)}>{t("Cancel","Abbrechen")}</button></div></form>}<div className="panel"><h2>{t("Your applications","Deine Bewerbungen")}</h2>{apps.length?apps.map(a=><div className="application-row" key={a.id}><div><strong>{a.university}</strong><p>{a.programme}</p><small>{a.deadline?t("Deadline: ","Frist: ")+a.deadline:t("No deadline set","Keine Frist")}{a.notes?" · "+a.notes:""}</small></div><span className="tag">{a.status}</span><button className="secondary" onClick={()=>{setDraft({...a,deadline:a.deadline||""});setEditing(a.id);setFormOpen(true)}}>{t("Edit","Bearbeiten")}</button><button className="danger" onClick={()=>removeApplication(a.id)}>{t("Remove","Entfernen")}</button></div>):<p className="empty">{t("Your tracker is empty. Add a programme from the university finder.","Deine Liste ist leer. Füge einen Studiengang hinzu.")}</p>}</div></section>}
    {tab==="budget"&&<section><div className="section-heading"><div><h2>{t("Budget planner","Budgetplaner")}</h2><p>{t("Enter your own cost estimates. Defaults are illustrative, not verified prices or visa requirements.","Trage deine eigenen Schätzwerte ein. Vorgaben sind nur Beispiele.")}</p></div></div><div className="budget-layout"><div className="panel form-grid">{(Object.keys(costs) as (keyof typeof costs)[]).map(k=><label key={k}>{({rent:"Rent / month (€)",food:"Food / month (€)",transport:"Transport / month (€)",insurance:"Insurance / month (€)",other:"Other / month (€)",semester:"Semester contribution (€)",months:"Duration (months)"})[k]}<input type="number" min={k==="months"?1:0} max={k==="months"?120:100000} value={costs[k]} onChange={e=>setCosts({...costs,[k]:Math.min(k==="months"?120:100000,Math.max(k==="months"?1:0,Number(e.target.value)||0))})}/></label>)}</div><div className="panel budget-total"><p className="eyebrow">{t("Estimated monthly living costs","Monatliche Lebenshaltungskosten")}</p><strong>€{monthly.toLocaleString(lang==="de"?"de-DE":"en-IE")}</strong><hr/><p>{t("Living costs plus semester contributions","Lebenshaltung und Semesterbeiträge")}</p><strong>€{(monthly*costs.months+Math.ceil(costs.months/6)*costs.semester).toLocaleString(lang==="de"?"de-DE":"en-IE")}</strong><small>{costs.months} {t("months · excludes tuition, flights and one-off costs","Monate · ohne Studiengebühren, Flüge und einmalige Kosten")}</small></div></div></section>}
   </div>
   <footer><span>{t("Local workspace","Lokaler Arbeitsbereich")}</span><a href="/docs" target="_blank" rel="noreferrer">API documentation ↗</a></footer>
  </main>
 </div>
}
