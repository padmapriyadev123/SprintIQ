export default function ChartTooltip({active,payload,label}){
 if(!active||!payload?.length) return null;
 return <div style={{background:"#fff",border:"1px solid #ddd",padding:8,borderRadius:8}}><b>{label}</b>{payload.map((p,i)=><div key={i}>{p.name}: {p.value}</div>)}</div>;
}

