import {createContext,useCallback,useContext,useEffect,useMemo,useRef,useState} from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import Login from '../pages/Login';
import { DEMO, API_BASE, ApiError, clientId, fetchState, postSync, request } from '../lib/api';
import { buildPointTransactions, summarizePoints } from '../utils/points';
import { getMemberTier } from '../utils/memberTier';
import { getNowParts } from '../utils/formatDate';
import { useToast } from './ToastContext';
import { batch, remaining } from '../utils/queue';

const AppContext = createContext(null);
export function useApp() {
  return useContext(AppContext);
}

// Never display a previous member's cache until cookie ownership has been checked.
export function AppProvider({ children }) {
  const [member, setMember] = useState(undefined);
  const {pathname} = useLocation();
  useEffect(() => {
    let active = true;
    async function bootstrap() {
      if (DEMO) {
        const data = await import('../data/mockData');
        return {user:data.initialUser, cupHistory:data.initialCupHistory, redemptions:data.initialRedemptions,
          rewards:data.initialRewards,policy:{pointsPerCup:1,silver:20,gold:50}};
      }
      return fetchState();
    }
    bootstrap().then(s => {if(active)setMember(s)}).catch(e => {
      if(active)setMember(e.status===401 ? null : false);
    });
    return ()=>{active=false};
  },[]);
  const end = useCallback(()=>setMember(null),[]);
  if (member === undefined) return <main className="p-8 text-center">กำลังตรวจสอบบัญชี…</main>;
  if (member === false) return <main className="p-8 text-center">ติดต่อระบบสมาชิกไม่ได้ <button onClick={()=>location.reload()}>ลองอีกครั้ง</button></main>;
  if (!member) return <Login onLogin={setMember}/>;
  if(pathname==='/login') return <Navigate to="/" replace/>;
  return <MemberProvider key={member.user.id} initial={member} end={end}>{children}</MemberProvider>;
}

function readQueue(key) {
  const list=JSON.parse(localStorage.getItem(key)||'[]');
  if (!Array.isArray(list)) throw Error('invalid queue');
  return list;
}

function MemberProvider({initial,end,children}){
  const toast=useToast();
  const uid=initial.user.id;
  const key='cupcare-pending-v2:'+uid;
  const [snapshot,setSnapshot]=useState(initial);
  const [connection,setConnection]=useState('online');
  const [syncing,setSyncing]=useState(false);
  const [lastSyncedAt,setLast]=useState(Date.now);
  const [queue,setQueue]=useState(()=>{try{return readQueue(key)}catch{return null}});
  const listeners=useRef(new Set());
  const control=useRef({running:false,again:false});
  const alive=useRef(true);
  const onMachineEvent=useCallback(fn=>{
    listeners.current.add(fn);
    return ()=>listeners.current.delete(fn);
  },[]);
  const apply=useCallback(next=>{
    if(!alive.current)return;
    if(next?.user?.id!==uid){end();return}
    setSnapshot(next);
    setLast(Date.now());
    setConnection('online');
  },[uid,end]);
  const sync=useCallback(async()=>{
    if(DEMO)return;
    const job=control.current;
    if(job.running){job.again=true;return}
    job.running=true;
    setSyncing(true);
    try{
      do {
        job.again=false;
        let pending;
        try{pending=readQueue(key)}catch{setQueue(null);apply(await fetchState());break}
        setQueue(pending);
        if(!pending.length){apply(await fetchState());continue}
        while(pending.length && alive.current){
          const sent=batch(pending);
          const {results,state}=await postSync({userId:uid,redemptions:sent});
          if(!alive.current)return;
          if(state?.user?.id!==uid){end();return}
          pending=remaining(readQueue(key),sent,results.redemptions);
          localStorage.setItem(key,JSON.stringify(pending));
          setQueue(pending);
          apply(state);
          for(const result of results.redemptions){
            if(result.status==='rejected') toast.error('ระบบไม่อนุมัติการใช้คะแนน กรุณาตรวจยอดและสิทธิ์อีกครั้ง');
            else if(result.status==='inserted'||result.status==='duplicate') toast.success('ระบบยืนยันการใช้คะแนนแล้ว');
          }
        }
      } while(job.again && alive.current);
    }catch(e){
      if(e instanceof ApiError && e.status===401)end();
      else {
        setConnection('offline');
        if(e.status>=400&&e.status<500)toast.error('ยังส่งรายการไม่ได้ คำขอยังคงอยู่ในคิว');
      }
    }finally{job.running=false;setSyncing(false)}
  },[uid,key,end,apply,toast]);

  useEffect(()=>{
    alive.current=true;
    if(DEMO)return;
    const es=new EventSource(API_BASE+'/api/stream',{withCredentials:true});
    let timer;
    const changed=()=>{clearTimeout(timer);timer=setTimeout(sync,150)};
    es.addEventListener('connected',()=>{sync();listeners.current.forEach(fn=>fn({status:'refresh'}))});
    es.addEventListener('data:changed',e=>{
      try{if(JSON.parse(e.data).lagged)listeners.current.forEach(fn=>fn({status:'refresh'}))}catch{}
      changed();
    });
    es.addEventListener('machine:session',e=>{
      const event=JSON.parse(e.data);
      listeners.current.forEach(fn=>fn(event));
    });
    es.onerror=()=>setConnection('offline');
    const visible=()=>{if(!document.hidden)sync()};
    const storage=e=>{if(e.key==='cupcare-account')end();else if(e.key===key)changed()};
    const offline=()=>setConnection('offline');
    const retry=setInterval(()=>{
      try{if(es.readyState!==EventSource.OPEN||readQueue(key).length)sync()}catch{setQueue(null)}
    },15000);
    window.addEventListener('online',sync);
    window.addEventListener('offline',offline);
    window.addEventListener('storage',storage);
    document.addEventListener('visibilitychange',visible);
    return ()=>{
      alive.current=false;
      clearTimeout(timer);
      clearInterval(retry);
      es.close();
      window.removeEventListener('online',sync);
      window.removeEventListener('offline',offline);
      window.removeEventListener('storage',storage);
      document.removeEventListener('visibilitychange',visible);
    };
  },[sync,key,end]);

  const {user,policy,rewards,cupHistory}=snapshot;
  const redemptions=useMemo(()=>{
    const ids=new Set(snapshot.redemptions.map(r=>r.id));
    return [...(queue||[]).filter(r=>!ids.has(r.id)).map(r=>({...r,pending:true})),...snapshot.redemptions];
  },[queue,snapshot]);
  const pointTransactions=useMemo(()=>buildPointTransactions(cupHistory,redemptions),[cupHistory,redemptions]);
  const pointSummary=summarizePoints(pointTransactions);
  const memberTier=getMemberTier(pointSummary.earned,policy);
  const cupStats={totalCups:cupHistory.reduce((s,c)=>s+c.quantity,0),totalPoints:pointSummary.earned,sessions:cupHistory.length};

  const recordCupReturn=useCallback(({sessionId,quantity,machineId})=>{
    if(!DEMO)throw Error('Only a machine can confirm a return');
    const record={...getNowParts(new Date()),id:clientId('DEMO'),sessionId,machineId,quantity,pointsEarned:quantity*policy.pointsPerCup,status:'success'};
    setSnapshot(s=>s.cupHistory.some(c=>c.sessionId===sessionId)?s:{...s,cupHistory:[record,...s.cupHistory]});
    return {ok:true,record};
  },[policy]);
  function redeemReward(rewardId){
    const reward=rewards.find(r=>r.id===rewardId);
    if(!reward)return {ok:false,reason:'not-found'};
    const shortfall=reward.pointsRequired-pointSummary.balance;
    if(shortfall>0)return {ok:false,reason:'insufficient',shortfall};
    const now=new Date();
    const item={id:clientId('RDM'),rewardId,rewardName:reward.name,pointsUsed:reward.pointsRequired,...getNowParts(now),occurredAt:now.toISOString()};
    if(DEMO){
      setSnapshot(s=>({...s,redemptions:[item,...s.redemptions]}));
      return {ok:true};
    }
    try{
      const next=[...readQueue(key),item];
      localStorage.setItem(key,JSON.stringify(next));
      setQueue(next);
    }catch{return {ok:false,reason:'storage'}}
    sync();
    return {ok:true,queued:true};
  }
  async function logout(){
    if(DEMO){location.reload();return}
    try{await request('/api/member/logout',{method:'POST',body:{}})}
    catch(e){if(e.status!==401){toast.error('ออกจากระบบไม่ได้ กรุณาเชื่อมต่อแล้วลองใหม่');return}}
    try{localStorage.setItem('cupcare-account',clientId('OUT'))}catch{}
    end();
  }
  return <AppContext.Provider value={{user,rewards,cupHistory,redemptions,pointTransactions,points:pointSummary.balance,
    pointSummary,memberTier,cupStats,recordCupReturn,redeemReward,logout,sync,onMachineEvent,policy,
    syncStatus:{connection,syncing,loaded:true,lastSyncedAt,pendingCount:queue?.length||0}}}>
    {queue===null&&<p role="alert">อ่านคิวไม่ได้ ระบบระงับการใช้คะแนน กรุณาตรวจพื้นที่เก็บข้อมูล</p>}
    {children}
  </AppContext.Provider>;
}

