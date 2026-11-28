export const DAY_MS=86400000;export const same=(a,b)=>a!==undefined&&a!==null&&b!==undefined&&b!==null&&String(a)===String(b);
export function parseDay(v){if(!v)return null;if(typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)){const[y,m,d]=v.split("-").map(Number);return new Date(y,m-1,d);}const dt=new Date(v);if(isNaN(dt))return null;return new Date(dt.getFullYear(),dt.getMonth(),dt.getDate());}
export const addDays=(d,n)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()+n);export const endOfDay=(d)=>new Date(d.getFullYear(),d.getMonth(),d.getDate(),23,59,59,999);
export const startOfToday=()=>{const n=new Date();return new Date(n.getFullYear(),n.getMonth(),n.getDate());};
export const dayLabel=(d)=>d.toLocaleDateString(undefined,{day:"numeric",month:"short"});
export const isDone=(t)=>t.status==="DONE";export const isSprintActive=(s)=>String(s.status||"").toUpperCase()==="ACTIVE";export const isSprintCompleted=(s)=>String(s.status||"").toUpperCase()==="COMPLETED";
export function completionDate(t){const raw=t.completedAt||t.doneAt||t.updatedAt;if(!raw)return null;const d=new Date(raw);return isNaN(d)?null:d;}
export const hasRealCompletionField=(t)=>Boolean(t.completedAt||t.doneAt);export const usesSprintIds=(tasks)=>tasks.some((t)=>t.sprintId!==undefined&&t.sprintId!==null);
export function tasksForSprint(sprint,tasks){if(usesSprintIds(tasks))return tasks.filter((t)=>same(t.sprintId,sprint.id));if(sprint.projectId!==undefined&&sprint.projectId!==null&&sprint.projectId!=="")return tasks.filter((t)=>same(t.projectId,sprint.projectId));return[];}
export const pointsMode=(tasks)=>tasks.length>0&&tasks.every((t)=>Number.isFinite(Number(t.storyPoints))&&Number(t.storyPoints)>0);export const weight=(t,p)=>(p?Number(t.storyPoints):1);
export function assigneeName(t,members=[]){const raw=t.assigneeName??t.assignee??t.assignedTo??t.owner??null;if(raw===null||raw===undefined||raw==="")return null;if(typeof raw==="object")return raw.name||raw.fullName||raw.username||null;const member=members.find((m)=>same(m.id,raw));if(member)return member.name||member.fullName||member.username||String(raw);return String(raw);}

