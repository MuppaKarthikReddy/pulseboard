import { useState, useEffect, useCallback } from 'react';
import { GoogleGenerativeAI } from '@google/generative-ai';
import {
  LineChart, Line, AreaChart, Area, BarChart, Bar,
  PieChart, Pie, Cell, RadarChart, Radar, PolarGrid,
  PolarAngleAxis, ResponsiveContainer, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend
} from 'recharts';

const API_KEY = import.meta.env.VITE_GEMINI_API_KEY;
const genAI = API_KEY ? new GoogleGenerativeAI(API_KEY) : null;

// ── Data Generators ──────────────────────────────────────────────
const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const genRevenue = () => months.map((m,i) => ({ month: m, revenue: 40000+Math.random()*60000+i*3000, target: 50000+i*4000, expenses: 20000+Math.random()*20000 }));
const genUsers = () => months.map((m,i) => ({ month: m, users: 1200+Math.random()*800+i*150, churn: 80+Math.random()*120, newUsers: 200+Math.random()*400 }));
const genConversions = () => ['Direct','Organic','Social','Email','Paid','Referral'].map(s => ({ name: s, value: Math.floor(Math.random()*400+100) }));
const genPerformance = () => ['Speed','Security','SEO','Accessibility','UX','Reliability'].map(s => ({ metric: s, score: Math.floor(Math.random()*30+70), target: 90 }));
const genHourly = () => Array.from({length:24},(_,i)=>({ hour: `${i}:00`, sessions: Math.floor(Math.random()*500+100*(Math.sin(i/4)+2)) }));

const COLORS = ['#3b82f6','#06b6d4','#8b5cf6','#10b981','#f59e0b','#ec4899'];

const TABLE_DATA = [
  { page: '/dashboard', sessions: 12430, bounce: '32%', duration: '4m 12s', trend: 'up' },
  { page: '/analytics', sessions: 8920, bounce: '28%', duration: '5m 44s', trend: 'up' },
  { page: '/reports', sessions: 6310, bounce: '41%', duration: '3m 18s', trend: 'down' },
  { page: '/settings', sessions: 4120, bounce: '55%', duration: '1m 52s', trend: 'down' },
  { page: '/billing', sessions: 3800, bounce: '38%', duration: '2m 30s', trend: 'up' },
];

const DASHBOARDS = ['Overview', 'Revenue', 'Users', 'Performance'];

const TOOLTIP_STYLE = {
  contentStyle: { background: '#111827', border: '1px solid #1e2d4a', borderRadius: 10, fontSize: 12 },
  labelStyle: { color: '#94a3b8' },
  itemStyle: { color: '#f0f4ff' }
};

// ── Sparkline ────────────────────────────────────────────────────
function Sparkline({ data, color }) {
  return (
    <ResponsiveContainer width="100%" height={32}>
      <AreaChart data={data.slice(-10)} margin={{ top:0,right:0,bottom:0,left:0 }}>
        <defs>
          <linearGradient id={`sg-${color}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.4}/>
            <stop offset="100%" stopColor={color} stopOpacity={0}/>
          </linearGradient>
        </defs>
        <Area type="monotone" dataKey="value" stroke={color} strokeWidth={2} fill={`url(#sg-${color})`} dot={false} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

// ── Main App ─────────────────────────────────────────────────────
export default function App() {
  const [activeDash, setActiveDash] = useState('Overview');
  const [activeRange, setActiveRange] = useState('12M');
  const [revenueData, setRevenueData] = useState(genRevenue());
  const [userData, setUserData] = useState(genUsers());
  const [convData, setConvData] = useState(genConversions());
  const [perfData, setPerfData] = useState(genPerformance());
  const [hourlyData] = useState(genHourly());
  const [aiQuery, setAiQuery] = useState('');
  const [aiResp, setAiResp] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [live, setLive] = useState(true);

  // Live data updates
  useEffect(() => {
    if (!live) return;
    const interval = setInterval(() => {
      setRevenueData(d => d.map(r => ({ ...r, revenue: Math.max(20000, r.revenue + (Math.random()-0.45)*2000) })));
      setUserData(d => d.map(u => ({ ...u, users: Math.max(500, u.users + (Math.random()-0.4)*50) })));
    }, 3000);
    return () => clearInterval(interval);
  }, [live]);

  const kpis = [
    { label: 'Total Revenue', value: '$2.4M', change: '+18.2%', up: true, color: '#3b82f6', spark: revenueData.map(r=>({value:r.revenue})) },
    { label: 'Active Users', value: '48,291', change: '+12.5%', up: true, color: '#10b981', spark: userData.map(u=>({value:u.users})) },
    { label: 'Conversion Rate', value: '6.84%', change: '+2.1%', up: true, color: '#8b5cf6', spark: Array.from({length:12},()=>({value:Math.random()*10})) },
    { label: 'Churn Rate', value: '1.2%', change: '-0.4%', up: true, color: '#f59e0b', spark: userData.map(u=>({value:u.churn})) },
  ];

  const askAI = useCallback(async () => {
    if (!aiQuery.trim()) return;
    setAiLoading(true);
    setAiResp('');
    try {
      if (genAI) {
        const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
        const summary = `Revenue data: ${revenueData.map(r=>`${r.month}:$${Math.round(r.revenue/1000)}k`).join(', ')}. Users: ${userData.map(u=>`${u.month}:${Math.round(u.users)}`).join(', ')}.`;
        const result = await model.generateContent(`You are a data analyst. Dashboard: ${summary}. Question: ${aiQuery}. Answer concisely in 2-3 sentences with specific numbers.`);
        setAiResp(result.response.text());
      } else {
        await new Promise(r=>setTimeout(r,1200));
        const demos = [
          'Revenue peaked in November at $98K, showing 18.2% YoY growth. The highest user acquisition was in Q3 with 2,847 new sign-ups. Recommend increasing ad spend in Q1 to combat the seasonal dip observed in February.',
          'Your conversion rate of 6.84% is 2.1% above industry average. Organic traffic drives 34% of conversions — your highest ROI channel. Consider A/B testing the landing page to push conversion above 8%.',
          'Churn rate decreased from 1.6% to 1.2% — a strong indicator that recent product improvements are working. The social media channel shows the highest engagement with 412 conversions last month.',
        ];
        setAiResp(demos[Math.floor(Math.random()*demos.length)]);
      }
    } catch { setAiResp('Unable to process query. Please check your connection and try again.'); }
    setAiLoading(false);
  }, [aiQuery, revenueData, userData]);

  return (
    <div className="app">
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="logo">
          <div className="logo-mark">P</div>
          <div>
            <span className="logo-name">PulseBoard</span>
            <span className="logo-tag">LIVE</span>
          </div>
        </div>

        <div className="nav-section">Dashboards</div>
        {DASHBOARDS.map(d => (
          <button key={d} className={`nav-item ${activeDash===d?'active':''}`} onClick={()=>setActiveDash(d)}>
            <span className="nav-icon">
              {d==='Overview'?'◈':d==='Revenue'?'◆':d==='Users'?'◇':'▦'}
            </span>
            {d}
          </button>
        ))}

        <div className="nav-section">Tools</div>
        {[['▸','Reports'],['◎','Exports'],['◈','Alerts'],['◇','Settings']].map(([icon,label]) => (
          <button key={label} className="nav-item">
            <span className="nav-icon">{icon}</span>
            {label}
          </button>
        ))}

        <div className="sidebar-footer">
          <div className="status-pill">
            <div className="status-dot"></div>
            <div>
              <div style={{fontWeight:600,fontSize:12}}>Live Data</div>
              <div style={{fontSize:10,color:'var(--text3)'}}>Updates every 3s</div>
            </div>
            <button onClick={()=>setLive(l=>!l)} style={{marginLeft:'auto',background:'none',border:'none',cursor:'pointer',color:live?'var(--green)':'var(--text3)',fontSize:11,fontFamily:'Inter',fontWeight:600}}>
              {live?'ON':'OFF'}
            </button>
          </div>
        </div>
      </aside>

      {/* Main */}
      <main className="main">
        {/* Topbar */}
        <div className="topbar">
          <div>
            <div className="page-title">{activeDash} Dashboard</div>
            <div className="page-sub">Real-time analytics · Last updated just now</div>
          </div>
          <div className="topbar-right">
            {['7D','30D','3M','12M'].map(r => (
              <button key={r} className={`date-btn ${activeRange===r?'active':''}`} onClick={()=>setActiveRange(r)}>{r}</button>
            ))}
            <button className="btn btn-primary">▸ Export</button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="kpi-grid">
          {kpis.map((k,i) => (
            <div className="kpi-card" key={i} style={{'--kpi-color':k.color, animationDelay:`${i*0.1}s`}}>
              <div className="kpi-header">
                <div className="kpi-label">{k.label}</div>
                <div className="kpi-icon" style={{background:`${k.color}20`,color:k.color}}>{['◆','◈','▦','◇'][i]}</div>
              </div>
              <div className="kpi-value" style={{color:k.color}}>{k.value}</div>
              <div className={`kpi-change ${k.up?'up':'down'}`}>
                {k.up ? '▲' : '▼'} {k.change} vs last period
              </div>
              <div className="kpi-sparkline">
                <Sparkline data={k.spark} color={k.color} />
              </div>
            </div>
          ))}
        </div>

        {/* AI Insight */}
        <div className="ai-insight">
          <div className="ai-insight-header">
            <div className="ai-orb">◇</div>
            <div>
              <div className="ai-insight-title">Data Insight Engine</div>
              <div className="ai-insight-sub">Ask questions about your data in plain language</div>
            </div>
          </div>
          <div className="ai-input-row">
            <input className="ai-input" placeholder='e.g. "What drove revenue growth in Q3?" or "Which channel has the best ROI?"'
              value={aiQuery} onChange={e=>setAiQuery(e.target.value)} onKeyDown={e=>e.key==='Enter'&&askAI()} />
            <button className="btn btn-primary" onClick={askAI} disabled={aiLoading} style={{whiteSpace:'nowrap'}}>
              {aiLoading?'...':'▸ Analyze'}
            </button>
          </div>
          {aiLoading && <div className="ai-response ai-loading"><div className="spinner"></div>Analyzing your data...</div>}
          {aiResp && !aiLoading && <div className="ai-response">{aiResp}</div>}
          <div style={{marginTop:10,display:'flex',gap:8,flexWrap:'wrap'}}>
            {['What is my best performing channel?','Show revenue trends','Compare Q1 vs Q4','User growth analysis'].map(q=>(
              <button key={q} onClick={()=>{setAiQuery(q);}} style={{padding:'5px 12px',background:'rgba(59,130,246,0.08)',border:'1px solid rgba(59,130,246,0.2)',borderRadius:7,color:'var(--blue)',fontSize:12,cursor:'pointer',fontFamily:'Inter'}}>
                {q}
              </button>
            ))}
          </div>
        </div>

        {/* Main Charts */}
        <div className="charts-grid">
          <div className="chart-card" style={{animationDelay:'0.2s'}}>
            <div className="chart-header">
              <div>
                <div className="chart-title">Revenue vs Target</div>
                <div className="chart-sub">Monthly performance with goal tracking</div>
              </div>
              <span className="chart-badge" style={{background:'rgba(16,185,129,0.1)',color:'var(--green)'}}>▲ 18.2%</span>
            </div>
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={revenueData} margin={{top:5,right:10,bottom:0,left:0}}>
                <defs>
                  <linearGradient id="gRev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.3}/>
                    <stop offset="100%" stopColor="#3b82f6" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="gExp" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#ef4444" stopOpacity={0.2}/>
                    <stop offset="100%" stopColor="#ef4444" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e2d4a" vertical={false}/>
                <XAxis dataKey="month" tick={{fontSize:11,fill:'#4b5e80'}} axisLine={false} tickLine={false}/>
                <YAxis tick={{fontSize:11,fill:'#4b5e80'}} axisLine={false} tickLine={false} tickFormatter={v=>`$${(v/1000).toFixed(0)}k`}/>
                <Tooltip {...TOOLTIP_STYLE} formatter={v=>`$${(v/1000).toFixed(1)}k`}/>
                <Area type="monotone" dataKey="revenue" stroke="#3b82f6" strokeWidth={2.5} fill="url(#gRev)" name="Revenue"/>
                <Area type="monotone" dataKey="expenses" stroke="#ef4444" strokeWidth={1.5} fill="url(#gExp)" name="Expenses" strokeDasharray="4 2"/>
                <Line type="monotone" dataKey="target" stroke="#10b981" strokeWidth={1.5} strokeDasharray="6 3" dot={false} name="Target"/>
                <Legend wrapperStyle={{fontSize:12}}/>
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="chart-card" style={{animationDelay:'0.3s'}}>
            <div className="chart-header">
              <div>
                <div className="chart-title">Traffic Sources</div>
                <div className="chart-sub">Conversion by channel</div>
              </div>
            </div>
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <Pie data={convData} cx="50%" cy="45%" innerRadius={55} outerRadius={90} paddingAngle={3} dataKey="value">
                  {convData.map((_, i) => <Cell key={i} fill={COLORS[i]} />)}
                </Pie>
                <Tooltip {...TOOLTIP_STYLE}/>
                <Legend wrapperStyle={{fontSize:11}}/>
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Second Row Charts */}
        <div className="charts-row">
          <div className="chart-card" style={{animationDelay:'0.4s'}}>
            <div className="chart-header">
              <div>
                <div className="chart-title">User Growth</div>
                <div className="chart-sub">Active users & churn</div>
              </div>
              <span className="chart-badge" style={{background:'rgba(139,92,246,0.1)',color:'var(--purple)'}}>+12.5%</span>
            </div>
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={revenueData.slice(0,8)} margin={{top:5,right:10,bottom:0,left:0}}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e2d4a" vertical={false}/>
                <XAxis dataKey="month" tick={{fontSize:11,fill:'#4b5e80'}} axisLine={false} tickLine={false}/>
                <YAxis tick={{fontSize:10,fill:'#4b5e80'}} axisLine={false} tickLine={false} tickFormatter={v=>`${(v/1000).toFixed(0)}k`}/>
                <Tooltip {...TOOLTIP_STYLE} formatter={v=>`$${(v/1000).toFixed(1)}k`}/>
                <Bar dataKey="revenue" fill="#8b5cf6" radius={[4,4,0,0]} name="Revenue"/>
                <Bar dataKey="expenses" fill="#3b82f6" radius={[4,4,0,0]} name="Expenses"/>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="chart-card" style={{animationDelay:'0.5s'}}>
            <div className="chart-header">
              <div>
                <div className="chart-title">System Performance</div>
                <div className="chart-sub">Health metrics radar</div>
              </div>
            </div>
            <ResponsiveContainer width="100%" height={180}>
              <RadarChart data={perfData} margin={{top:0,right:20,bottom:0,left:20}}>
                <PolarGrid stroke="#1e2d4a"/>
                <PolarAngleAxis dataKey="metric" tick={{fontSize:10,fill:'#4b5e80'}}/>
                <Radar name="Score" dataKey="score" stroke="#06b6d4" fill="#06b6d4" fillOpacity={0.2}/>
                <Radar name="Target" dataKey="target" stroke="#10b981" fill="#10b981" fillOpacity={0.1} strokeDasharray="4 2"/>
                <Tooltip {...TOOLTIP_STYLE}/>
              </RadarChart>
            </ResponsiveContainer>
          </div>

          <div className="chart-card" style={{animationDelay:'0.6s'}}>
            <div className="chart-header">
              <div>
                <div className="chart-title">Hourly Sessions</div>
                <div className="chart-sub">Traffic by hour of day</div>
              </div>
            </div>
            <ResponsiveContainer width="100%" height={180}>
              <AreaChart data={hourlyData} margin={{top:5,right:10,bottom:0,left:0}}>
                <defs>
                  <linearGradient id="gHour" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#f59e0b" stopOpacity={0.4}/>
                    <stop offset="100%" stopColor="#f59e0b" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e2d4a" vertical={false}/>
                <XAxis dataKey="hour" tick={{fontSize:9,fill:'#4b5e80'}} axisLine={false} tickLine={false} interval={3}/>
                <YAxis tick={{fontSize:10,fill:'#4b5e80'}} axisLine={false} tickLine={false}/>
                <Tooltip {...TOOLTIP_STYLE}/>
                <Area type="monotone" dataKey="sessions" stroke="#f59e0b" strokeWidth={2} fill="url(#gHour)" name="Sessions"/>
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Table */}
        <div className="data-table">
          <div className="table-header">
            <div>
              <div className="chart-title">Top Pages</div>
              <div className="chart-sub" style={{marginTop:2}}>Traffic performance by page</div>
            </div>
            <button className="btn btn-primary" style={{fontSize:12,padding:'7px 14px'}}>▸ View All</button>
          </div>
          <table>
            <thead>
              <tr>
                <th>Page</th>
                <th>Sessions</th>
                <th>Bounce Rate</th>
                <th>Avg Duration</th>
                <th>Trend</th>
              </tr>
            </thead>
            <tbody>
              {TABLE_DATA.map((row,i) => (
                <tr key={i}>
                  <td style={{color:'var(--text)',fontWeight:600}}>{row.page}</td>
                  <td>{row.sessions.toLocaleString()}</td>
                  <td>{row.bounce}</td>
                  <td>{row.duration}</td>
                  <td>
                    <span className={`badge ${row.trend==='up'?'badge-green':'badge-red'}`}>
                      {row.trend==='up'?'▲ Up':'▼ Down'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
