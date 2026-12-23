"use client";

import { useRef, useState } from "react";
import { UserButton } from "@clerk/nextjs";
import Mark from "../mark";

function Counts({data}) {
  return <dl>{["rows","columns","missing","duplicates","outliers"].map(key=>
    <div key={key}><dt>{key}</dt><dd>{data[key].toLocaleString()}</dd></div>)}</dl>;
}

export default function Workspace({enabled, signedIn, storage}) {
  const frame = useRef(null);
  const modal = useRef(null);
  const [pending,setPending] = useState(null);
  const [history,setHistory] = useState([]);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [confirmId,setConfirmId] = useState(null);
  const cloud = signedIn && storage;

  async function update(method, body) {
    setError("");
    setBusy(true);
    try {
      if (cloud) {
        const res = await fetch("/api/summaries", {
          method, cache:"no-store",
          headers:{"Content-Type":"application/json"},
          body: JSON.stringify(body)
        });
        if (!res.ok) throw Error(res.status===401 ? "Session expired. Sign in again." : "Unable to sync. Reopen history to check the latest saved summaries.");
        setHistory(await res.json());
      } else if (method === "POST") {
        setHistory(items=>[{...body,id:crypto.randomUUID(),created:Date.now()},...items]);
      } else if (method === "DELETE") {
        setHistory(items=>items.filter(item=>item.id!==body.id));
      }
      setPending(null);
      setConfirmId(null);
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  function open(save) {
    setConfirmId(null);
    setError("");
    setPending(null);
    if (save) {
      const summary = frame.current.contentWindow.readCounts?.();
      if (!summary) setError("Analyze a CSV first, then save the summary.");
      else setPending(summary);
    } else if (cloud) {
      setHistory([]);
      update("GET");
    }
    modal.current.showModal();
  }

  return <main className="shell">
    <header className="rail">
      <a className="home" href="/" aria-label="Home"><Mark/></a>
      <span className="mode">{cloud ? "Private workspace" : "Session only"}</span>
      <button disabled={busy} onClick={()=>open(false)}>History</button>
      <button className="mint" disabled={busy} onClick={()=>open(true)}>Save summary</button>
      {signedIn ? <UserButton/> : enabled && <a href="/sign-in">Sign in</a>}
    </header>
    <iframe ref={frame} title="CSV investigation dashboard" src="/analyzer.html"/>
    <dialog ref={modal} aria-labelledby="dialog-title">
      <div className="title"><h2 id="dialog-title">{pending ? "Save summary?" : "Summary history"}</h2>
        <button aria-label="Close" onClick={()=>modal.current.close()}>×</button></div>
      <p>{cloud ? "Only these five counts and the save time go to your private database." :
        "Session only. Summaries disappear when you reload or leave this page."}</p>
      {error && <p role="alert">{error}</p>}
      {pending ? <><Counts data={pending}/><button className="mint" disabled={busy} onClick={()=>update("POST",pending)}>
        {cloud ? "Save to my account" : "Save for this session"}</button></> :
        <>{!busy && !history.length && !error && <p>No summaries yet.</p>}
        {cloud && history.length===100 && <p>Showing the latest 100 summaries.</p>}
        {history.map(item=><article key={item.id}>
          <div className="title"><time>{new Date(item.created).toLocaleString()}</time>
          <button disabled={busy} onClick={()=>confirmId===item.id ? update("DELETE",{id:item.id}) : setConfirmId(item.id)}>
            {confirmId===item.id ? "Confirm deletion" : "Delete"}</button></div>
          <Counts data={item}/>
        </article>)}</>}
      {busy && <p role="status">Syncing…</p>}
    </dialog>
  </main>;
}
