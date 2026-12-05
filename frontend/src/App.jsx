import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './App.css';
import Preview from './Preview';

const api = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';
async function request(path, options) {
  const response = await fetch(api + path, options);
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(typeof body.detail === 'string' ? body.detail : body.detail?.message || 'API request failed (' + response.status + ').');
  }
  return response.json();
}

function BuildReport({ build }) {
  const qa = build.qa_results;
  return <section className="panel">
    <p className="section-label">Build status</p><h2 aria-live="polite">{build.status.replaceAll('_', ' ')}</h2>
    {build.error && <p role="alert">{build.error}</p>}
    {build.specification && <p>{build.specification.app_name} · {build.specification.region} · NDVI decline threshold {build.specification.decline_threshold}</p>}
    {qa && <details><summary>QA · {qa.results.filter(row => row.passed).length} of {qa.results.length} checks passed</summary>
      <div className="table-wrap"><table><thead><tr>{['Test','Expected alert','Actual alert','Expected Δ','Actual Δ','Result'].map(x => <th key={x}>{x}</th>)}</tr></thead>
      <tbody>{qa.results.map((r,i) => <tr key={i}><td>{r.description}</td><td>{String(r.expected_alert)}</td><td>{String(r.actual_alert)}</td><td>{r.expected_delta.toFixed(4)}</td><td>{r.actual_delta.toFixed(4)}</td><td>{r.passed?'Pass':'Fail'}</td></tr>)}</tbody></table></div></details>}
    {Object.entries(build.artifacts || {}).map(([name, value]) => <details key={name}><summary>{name}</summary><pre>{typeof value === 'string' ? value : JSON.stringify(value,null,2)}</pre></details>)}
    {build.status === 'completed' && <a className="analyze-button" href={'#/app/'+build.id}>Open {build.specification.app_name} →</a>}
  </section>;
}

function CellMap({ cells }) {
  const container = useRef(null);
  useEffect(() => {
    const map = L.map(container.current, {preferCanvas:true});
    const bounds = L.latLngBounds([]);
    for (const cell of cells) {
      const point = [cell.latitude, cell.longitude];
      const color = cell.inspection_alert === null ? '#888' : cell.inspection_alert ? '#ba4629' : '#218451';
      const label = document.createElement('span');
      label.textContent = cell.id + ' · Δ NDVI ' + (cell.delta_ndvi?.toFixed(3) ?? 'unavailable');
      L.circleMarker(point,{radius:5,color,fillOpacity:0.8}).bindTooltip(label).addTo(map);
      bounds.extend(point);
    }
    map.fitBounds(bounds,{maxZoom:17,padding:[15,15]});
    return () => map.remove();
  },[cells]);
  return <><h3>Change map</h3><div className="cell-map" ref={container}/><p>Orange: inspection alert · Green: below alert threshold · Gray: unavailable</p></>;
}

function Dashboard({ id }) {
  const [config,setConfig] = useState(null);
  const [data,setData] = useState(null);
  const [error,setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const options = {signal:controller.signal};
      setConfig(await request('/api/app/'+id,options));
      setData(await request('/api/analysis/'+id,options));
    }
    load().catch(e => {if (!controller.signal.aborted) setError(e.message);});
    return () => controller.abort();
  },[id]);
  return <>
    <section className="panel"><a href={'#/build/'+id}>← Build details</a>
      <h2>{config?.app_name || 'Generated application'}</h2>
      {config && <p>{config.region} · Inspection threshold {config.decline_threshold} NDVI</p>}
      {error && <p role="status">{error}</p>}
      {data && <>
        <p>{data.illustrative ? 'Illustrative dataset' : data.data_source} · {data.valid_cell_count} valid observation pairs</p>
        <div className="image-grid">{[data.earlier,data.later].map(o=><article className="image-card" key={o.product_id}>
          <h3>{o.acquired_on}</h3>{config.features.includes('image_comparison') && <img alt={'Satellite observation on '+o.acquired_on} src={o.image_url}/>}
          <a href={o.provenance_url}>{o.product_id}</a></article>)}</div>
        {config.features.includes('change_map') && <CellMap cells={data.cells}/>}
        {config.features.includes('inspection_alerts') && <><h3>{data.alert_count} grid cells flagged for inspection</h3>
          <ul>{data.cells.filter(c=>c.inspection_alert).map(c=><li key={c.id}>{c.id} · {c.latitude}, {c.longitude} · Δ NDVI {c.delta_ndvi.toFixed(3)}</li>)}</ul></>}
      </>}
    </section>
    {config && !data && error && <Preview/>}
  </>;
}

function Factory({id}) {
  const [prompt,setPrompt] = useState('Build TerraWatch for Ganmaru, Yachimata, Japan. Compare the satellite images, show a change map and flag NDVI declines of at least 0.10 for inspection.');
  const [build,setBuild] = useState(null);
  const [error,setError] = useState('');
  const [sending,setSending] = useState(false);
  useEffect(()=>{
    if (!id) return;
    const controller = new AbortController();
    let timer;
    async function poll() {
      try {
        const current = await request('/api/build/'+id,{signal:controller.signal});
        setBuild(current);
        if (!['completed','failed'].includes(current.status)) timer=setTimeout(poll,750);
      } catch(e) {if (!controller.signal.aborted) setError(e.message);}
    }
    poll();
    return ()=>{controller.abort();clearTimeout(timer);};
  },[id]);
  async function submit(event) {
    event.preventDefault();
    setSending(true);setError('');
    try {
      const result=await request('/api/build',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({request:prompt})});
      location.hash='/build/'+result.id;
    } catch(e) {setError(e.message);}
    finally {setSending(false);}
  }
  return <>
    <form className="panel" onSubmit={submit}><label htmlFor="request"><h2>What should your monitor do?</h2></label>
      <textarea id="request" value={prompt} maxLength={4000} onChange={e=>setPrompt(e.target.value)} required/>
      <button className="analyze-button" disabled={sending || !prompt.trim()}>Build application</button>
      {error && <p role="alert">{error}</p>}
    </form>
    {build && <BuildReport build={build}/>}
  </>;
}

export default function App() {
  const [route,setRoute] = useState(location.hash);
  useEffect(()=>{const change=()=>setRoute(location.hash);window.addEventListener('hashchange',change);return ()=>window.removeEventListener('hashchange',change);},[]);
  const [,view,id]=route.match(/^#\/(app|build)\/([\da-f-]{36})$/i)||[];
  return <div className="app"><header className="hero"><nav className="navigation"><a className="brand" href="#"><span className="brand-icon">T</span><strong>TerraForge</strong></a></nav>
    <div className="intro"><h1>{view==='app'?'Vegetation monitor':'Earth observation software factory'}</h1></div></header>
    <main className="main-content">{view==='app'?<Dashboard key={id} id={id}/>:<Factory key={id || 'new'} id={id}/>}</main></div>;
}
