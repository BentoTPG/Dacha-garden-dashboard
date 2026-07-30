"use client";
import { useState, useEffect, useRef, useCallback } from "react";
import {
  AreaChart, Area, XAxis, YAxis,
  Tooltip, ResponsiveContainer, CartesianGrid
} from "recharts";

// ── Palette ───────────────────────────────────────────────────────────────
const C = {
  bg:      "#0f1a07",
  surface: "#162310",
  border:  "#253d12",
  green:   "#7DBF5A",
  yellow:  "#E8A020",
  blue:    "#4A90B8",
  muted:   "#4a6a32",
  dim:     "#2a4018",
  text:    "#E8F0DC",
  sub:     "#8aaa6a",
};

// ── Supabase fetch helpers ────────────────────────────────────────────────
function makeClient(url, key) {
  const h = {
    apikey: key,
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/json",
  };
  return {
    async get(table, qs = "") {
      const r = await fetch(`${url}/rest/v1/${table}${qs}`, { headers: h });
      if (!r.ok) throw new Error(r.status);
      return r.json();
    },
    async post(table, body) {
      const r = await fetch(`${url}/rest/v1/${table}`, {
        method: "POST",
        headers: { ...h, Prefer: "return=minimal" },
        body: JSON.stringify(body),
      });
      if (!r.ok) throw new Error(r.status);
    },
  };
}

// ── Helpers ───────────────────────────────────────────────────────────────
const f1  = v => (v == null ? "--" : Number(v).toFixed(1));
const f0  = v => (v == null ? "--" : Math.round(v));
function fmtTime(iso) {
  if (!iso) return "--";
  return new Date(iso).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" });
}
function fmtFull(iso) {
  if (!iso) return "--";
  return new Date(iso).toLocaleString("th-TH", {
    day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit",
  });
}
function timeAgo(iso) {
  if (!iso) return "--";
  const s = Math.floor((Date.now() - new Date(iso)) / 1000);
  if (s < 60)   return `${s} วิที่แล้ว`;
  if (s < 3600) return `${Math.floor(s / 60)} นาทีที่แล้ว`;
  return `${Math.floor(s / 3600)} ชั่วโมงที่แล้ว`;
}

// ── Setup screen ──────────────────────────────────────────────────────────
function Setup({ onSave }) {
  const [url,  setUrl]  = useState("");
  const [key,  setKey]  = useState("");
  const [node, setNode] = useState("weather-01");

  function save() {
    if (!url || !key) return;
    onSave(url.trim(), key.trim(), node.trim());
  }

  const inp = {
    style: {
      width: "100%", background: C.bg, border: `1px solid ${C.border}`,
      borderRadius: 8, padding: "10px 12px", color: C.text,
      fontFamily: "monospace", fontSize: 13, outline: "none",
      marginTop: 6,
    }
  };
  const lbl = { style: { fontSize: 11, letterSpacing: "0.12em", textTransform: "uppercase", color: C.muted } };

  return (
    <div style={{
      position: "fixed", inset: 0, background: "#080f04",
      display: "flex", alignItems: "center", justifyContent: "center",
    }}>
      <div style={{
        background: C.surface, border: `1px solid ${C.border}`,
        borderRadius: 16, padding: 36, maxWidth: 420, width: "90%",
      }}>
        <div style={{ fontSize: 28, marginBottom: 4 }}>🌿</div>
        <div style={{ fontSize: 22, fontWeight: 700, color: C.text, marginBottom: 4 }}>Farm Dashboard</div>
        <div style={{ fontSize: 13, color: C.muted, marginBottom: 24 }}>
          ใส่ข้อมูล Supabase project ของคุณ
        </div>

        {[
          { label: "Project URL", val: url, set: setUrl, ph: "https://xxxx.supabase.co" },
          { label: "Anon Key",    val: key, set: setKey, ph: "eyJhbGciOiJIUzI1NiIs..." },
          { label: "Node ID",     val: node,set: setNode,ph: "weather-01" },
        ].map(({ label, val, set, ph }) => (
          <div key={label} style={{ marginBottom: 14 }}>
            <label {...lbl}>{label}</label>
            <input {...inp} value={val} onChange={e => set(e.target.value)} placeholder={ph} />
          </div>
        ))}

        <button onClick={save} style={{
          width: "100%", padding: 12, marginTop: 8,
          background: C.green, border: "none", borderRadius: 8,
          color: "#0f1a07", fontWeight: 700, fontSize: 15, cursor: "pointer",
        }}>
          เชื่อมต่อ →
        </button>
      </div>
    </div>
  );
}

// ── Gauge card ────────────────────────────────────────────────────────────
function Gauge({ label, value, unit, sub, accent, topBar }) {
  return (
    <div style={{
      background: C.surface, border: `1px solid ${C.border}`,
      borderRadius: 12, padding: "18px 20px 14px", position: "relative", overflow: "hidden",
    }}>
      <div style={{
        position: "absolute", top: 0, left: 0, right: 0, height: 3,
        background: topBar || accent,
      }} />
      <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.14em", textTransform: "uppercase", color: C.muted, marginBottom: 10 }}>
        {label}
      </div>
      <div style={{ display: "flex", alignItems: "baseline", gap: 4 }}>
        <span style={{ fontFamily: "monospace", fontSize: 46, fontWeight: 700, lineHeight: 1, color: accent }}>
          {value}
        </span>
        <span style={{ fontFamily: "monospace", fontSize: 16, color: C.sub }}>{unit}</span>
      </div>
      {sub && <div style={{ fontSize: 12, color: C.muted, marginTop: 8 }}>{sub}</div>}
    </div>
  );
}

// ── Chart card ───────────────────────────────────────────────────────────
function ChartCard({ title, data, dataKey, unit, color }) {
  const CustomTip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null;
    return (
      <div style={{
        background: C.bg, border: `1px solid ${C.border}`,
        borderRadius: 6, padding: "6px 12px", fontSize: 12,
      }}>
        <div style={{ color: C.muted, marginBottom: 2 }}>{label}</div>
        <div style={{ fontFamily: "monospace", color: C.text }}>
          {payload[0].value} {unit}
        </div>
      </div>
    );
  };

  return (
    <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: 18 }}>
      <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.14em", textTransform: "uppercase", color: C.muted, marginBottom: 12 }}>
        {title}
      </div>
      <ResponsiveContainer width="100%" height={150}>
        <AreaChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: -24 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={C.dim} />
          <XAxis dataKey="time" tick={{ fill: C.muted, fontSize: 10 }} interval="preserveStartEnd" />
          <YAxis tick={{ fill: C.muted, fontSize: 10 }} domain={["auto", "auto"]} />
          <Tooltip content={<CustomTip />} />
          <Area type="monotone" dataKey={dataKey}
            stroke={color} fill={color + "22"} strokeWidth={2} dot={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

// ── Main App ──────────────────────────────────────────────────────────────
export default function App() {
  const [cfg,     setCfg]     = useState(null);
  const [latest,  setLatest]  = useState(null);
  const [history, setHistory] = useState([]);
  const [alerts,  setAlerts]  = useState([]);
  const [online,  setOnline]  = useState(false);
  const [lastUp,  setLastUp]  = useState(null);
  const [loading, setLoading] = useState(false);
  const [cmdBusy, setCmdBusy] = useState(false);
  const [cmdMsg,  setCmdMsg]  = useState("");
  const db = useRef(null);

  // ── Init ────────────────────────────────────────────────────────────────
  useEffect(() => {
    // Demo mode: ถ้าไม่มี config → แสดง mock data ให้ดูก่อน
    const savedUrl  = "https://vssgvyfmjabikchxolgb.supabase.co";  // ← แก้ตรงนี้ก่อน deploy
    const savedKey  = "sb_publishable_rkoQN9CUN4cS1tKMiHh_kg_n4F2e7ki"; // ← แก้ตรงนี้ก่อน deploy
    const savedNode = "weather-01";

    if (savedUrl !== "SUPABASE_URL_HERE") {
      db.current = makeClient(savedUrl, savedKey);
      setCfg({ url: savedUrl, key: savedKey, node: savedNode });
    }
    // ถ้ายังไม่ได้ใส่ → แสดง Setup screen
  }, []);

  function connect(url, key, node) {
    db.current = makeClient(url, key);
    setCfg({ url, key, node });
  }

  // ── Fetch ───────────────────────────────────────────────────────────────
  const fetchAll = useCallback(async () => {
    if (!db.current || !cfg) return;
    setLoading(true);
    try {
      const node = cfg.node;

      // Latest reading
      const rows = await db.current.get("sensor_readings",
        `?node_id=eq.${node}&order=created_at.desc&limit=1`);
      if (rows.length) {
        setLatest(rows[0]);
        setLastUp(rows[0].created_at);
        setOnline((Date.now() - new Date(rows[0].created_at)) / 60000 < 10);
      }

      // 24h history
      const since = new Date(Date.now() - 86400000).toISOString();
      const hist = await db.current.get("sensor_readings",
        `?node_id=eq.${node}&created_at=gte.${since}&order=created_at.asc&limit=288`);
      setHistory(hist.map(r => ({
        time: fmtTime(r.created_at),
        temp: +Number(r.temp).toFixed(1),
        hum:  +Number(r.humidity).toFixed(1),
        soil: r.soil,
        rain: +Number(r.rainfall).toFixed(1),
      })));

      // Alerts
      const al = await db.current.get("alerts",
        `?node_id=eq.${node}&order=created_at.desc&limit=8`);
      setAlerts(al);

    } catch (e) {
      console.error(e);
      setOnline(false);
    }
    setLoading(false);
  }, [cfg]);

  useEffect(() => {
    if (!cfg) return;
    fetchAll();
    const t = setInterval(fetchAll, 60000);
    return () => clearInterval(t);
  }, [cfg, fetchAll]);

  // ── Valve command ───────────────────────────────────────────────────────
  async function sendValve(cmd) {
    if (!db.current) return;
    setCmdBusy(true);
    setCmdMsg("");
    try {
      await db.current.post("actuator_commands", {
        node_id: cfg.node, command: cmd, executed: false,
      });
      setCmdMsg(`✓ ส่งคำสั่ง "${cmd}" แล้ว — ESP8266 จะรับใน ~10 วิ`);
    } catch (e) {
      setCmdMsg("❌ ส่งคำสั่งไม่สำเร็จ ตรวจสอบ WiFi/Supabase");
    }
    setCmdBusy(false);
    setTimeout(() => setCmdMsg(""), 5000);
  }

  // ── Render: setup ───────────────────────────────────────────────────────
  if (!cfg) return <Setup onSave={connect} />;

  const l = latest || {};
  const isRaining = l.rain_state;
  const alertIcon = { rain_start:"🌧️", rain_stop:"🌈", sensor_offline:"📡", soil_dry:"🌱" };

  // ── Render: dashboard ───────────────────────────────────────────────────
  return (
    <div style={{ background: C.bg, minHeight: "100vh", fontFamily: "Sarabun, sans-serif", color: C.text }}>
      <link href="https://fonts.googleapis.com/css2?family=Sarabun:wght@300;400;600;700&display=swap" rel="stylesheet" />

      <div style={{ maxWidth: 1060, margin: "0 auto", padding: "24px 16px 60px" }}>

        {/* ── Header ──────────────────────────────────────────────── */}
        <div style={{
          display: "flex", alignItems: "flex-end", justifyContent: "space-between",
          borderBottom: `1px solid ${C.border}`, paddingBottom: 16, marginBottom: 28,
          flexWrap: "wrap", gap: 12,
        }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.14em", textTransform: "uppercase", color: C.muted }}>
              Farm Weather Station
            </div>
            <div style={{ fontSize: 30, fontWeight: 700, lineHeight: 1.1, marginTop: 4 }}>
              สวนเดชา 🌿
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{
              display: "inline-flex", alignItems: "center", gap: 6,
              background: C.surface, border: `1px solid ${C.border}`,
              borderRadius: 20, padding: "4px 12px", fontSize: 12, color: C.sub,
            }}>
              <span style={{
                width: 7, height: 7, borderRadius: "50%",
                background: online ? "#4caf50" : "#c0392b",
                boxShadow: online ? "0 0 6px #4caf50" : "none",
                display: "inline-block",
                animation: online ? "pulse 2s infinite" : "none",
              }} />
              {online ? "Online" : "Offline"} · {cfg.node}
            </div>
            <div style={{ fontSize: 11, color: C.muted, marginTop: 6 }}>
              อัปเดต: {timeAgo(lastUp)}
            </div>
            <div
              onClick={() => setCfg(null)}
              style={{ fontSize: 11, color: C.blue, marginTop: 4, cursor: "pointer", textDecoration: "underline" }}
            >
              เปลี่ยน project
            </div>
          </div>
        </div>

        {/* ── Status strip ────────────────────────────────────────── */}
        <div style={{
          display: "flex", gap: 20, flexWrap: "wrap",
          background: C.surface, border: `1px solid ${C.border}`,
          borderRadius: 10, padding: "10px 18px", marginBottom: 24,
          fontSize: 12, color: C.muted, alignItems: "center",
        }}>
          <span>🌧️ ฝน: <b style={{ color: C.text }}>{isRaining ? "กำลังตก" : "ไม่มี"}</b></span>
          <span>💾 จุดข้อมูล 24h: <b style={{ color: C.text }}>{history.length}</b></span>
          {loading && <span style={{ color: C.yellow }}>⏳ กำลังโหลด...</span>}
          <span
            onClick={fetchAll}
            style={{ marginLeft: "auto", color: C.blue, cursor: "pointer" }}
          >
            ↻ รีเฟรช
          </span>
        </div>

        {/* ── Gauges ──────────────────────────────────────────────── */}
        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
          gap: 14, marginBottom: 24,
        }}>
          <Gauge label="อุณหภูมิ" value={f1(l.temp)} unit="°C" accent={C.yellow}
            sub={`ความชื้น ${f0(l.humidity)}%`} />
          <Gauge label="ความชื้นอากาศ" value={f0(l.humidity)} unit="%" accent={C.blue}
            sub="Relative Humidity" />
          <Gauge label="ความชื้นดิน" value={f0(l.soil)} unit="%" accent={C.green}
            sub={l.soil < 30 ? "⚠️ ดินแห้ง — ควรรดน้ำ" : l.soil > 80 ? "💧 ดินชื้นมาก" : "ปกติ"} />
          <div style={{
            background: C.surface, border: `1px solid ${C.border}`,
            borderRadius: 12, padding: "18px 20px 14px", position: "relative", overflow: "hidden",
          }}>
            <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 3, background: C.blue }} />
            <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.14em", textTransform: "uppercase", color: C.muted, marginBottom: 10 }}>
              ปริมาณฝนวันนี้
            </div>
            <div style={{ display: "flex", alignItems: "baseline", gap: 4 }}>
              <span style={{ fontFamily: "monospace", fontSize: 46, fontWeight: 700, color: C.blue }}>
                {f1(l.rainfall)}
              </span>
              <span style={{ fontFamily: "monospace", fontSize: 16, color: C.sub }}>mm</span>
            </div>
            <div style={{
              display: "inline-block", marginTop: 8,
              padding: "3px 10px", borderRadius: 12,
              background: isRaining ? "#1a3a52" : C.dim,
              color: isRaining ? C.blue : C.muted,
              fontSize: 11, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase",
            }}>
              {isRaining ? "🌧 กำลังตก" : "☀️ ไม่มีฝน"}
            </div>
          </div>
        </div>

        {/* ── Valve control ────────────────────────────────────────── */}
        <div style={{
          background: C.surface, border: `1px solid ${C.border}`,
          borderRadius: 12, padding: "18px 20px", marginBottom: 24,
          display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap",
        }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.14em", textTransform: "uppercase", color: C.muted, marginBottom: 4 }}>
              ควบคุมวาล์วน้ำ
            </div>
            <div style={{ fontSize: 12, color: C.muted }}>
              {cmdMsg || "ESP8266 จะรับคำสั่งภายใน 10 วินาที"}
            </div>
          </div>
          <button disabled={cmdBusy} onClick={() => sendValve("open")} style={{
            padding: "10px 24px", borderRadius: 8, border: "none",
            background: C.blue, color: "#fff", fontWeight: 700, fontSize: 14,
            cursor: "pointer", opacity: cmdBusy ? 0.6 : 1,
          }}>
            💧 เปิดน้ำ
          </button>
          <button disabled={cmdBusy} onClick={() => sendValve("close")} style={{
            padding: "10px 24px", borderRadius: 8,
            border: `1px solid ${C.border}`,
            background: C.dim, color: C.sub, fontWeight: 700, fontSize: 14,
            cursor: "pointer", opacity: cmdBusy ? 0.6 : 1,
          }}>
            🔒 ปิดน้ำ
          </button>
        </div>

        {/* ── Charts ──────────────────────────────────────────────── */}
        <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.14em", textTransform: "uppercase", color: C.muted, marginBottom: 14 }}>
          กราฟ 24 ชั่วโมงที่ผ่านมา
        </div>

        {history.length === 0 ? (
          <div style={{ textAlign: "center", padding: "48px 20px", color: C.muted, fontSize: 14 }}>
            <div style={{
              width: 32, height: 32, border: `3px solid ${C.border}`,
              borderTopColor: C.green, borderRadius: "50%",
              animation: "spin 1s linear infinite", margin: "0 auto 12px",
            }} />
            รอข้อมูลจาก sensor...
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 28 }}>
            <ChartCard title="🌡️ อุณหภูมิ (°C)"     data={history} dataKey="temp" unit="°C"  color={C.yellow} />
            <ChartCard title="💧 ความชื้นอากาศ (%)" data={history} dataKey="hum"  unit="%"   color={C.blue}   />
            <ChartCard title="🌱 ความชื้นดิน (%)"    data={history} dataKey="soil" unit="%"   color={C.green}  />
            <ChartCard title="🌧️ ปริมาณฝน (mm)"     data={history} dataKey="rain" unit="mm"  color={C.blue}   />
          </div>
        )}

        {/* ── Alerts log ──────────────────────────────────────────── */}
        <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.14em", textTransform: "uppercase", color: C.muted, marginBottom: 14 }}>
          ประวัติการแจ้งเตือน
        </div>
        {alerts.length === 0 ? (
          <div style={{ color: C.muted, fontSize: 13, padding: "16px 0" }}>ยังไม่มีการแจ้งเตือน</div>
        ) : (
          <div style={{ display: "grid", gap: 8 }}>
            {alerts.map((a, i) => (
              <div key={i} style={{
                display: "flex", alignItems: "center", gap: 12,
                background: C.surface, border: `1px solid ${C.border}`,
                borderRadius: 8, padding: "10px 14px", fontSize: 13,
              }}>
                <span style={{ fontSize: 18 }}>{alertIcon[a.type] || "🔔"}</span>
                <span style={{ flex: 1, color: "#c8d8b8" }}>{a.message || a.type}</span>
                <span style={{ fontFamily: "monospace", fontSize: 11, color: C.muted }}>
                  {fmtFull(a.created_at)}
                </span>
              </div>
            ))}
          </div>
        )}

      </div>

      <style>{`
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:.3} }
        @keyframes spin  { to{transform:rotate(360deg)} }
        @media(max-width:600px){
          .charts-grid{ grid-template-columns:1fr !important }
        }
      `}</style>
    </div>
  );
}
