"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Config, Equip, HxSpec, Result, Scheme } from "@/services/api/hvac-8760";

interface Props {
  cfg: Config;
  res: Result;
  onChange: (patch: Partial<Config>) => void;
}

const SCHEME_IDS = ["s1", "s2", "s3", "s4", "s5", "s6"] as const;
type SchemeKey = (typeof SCHEME_IDS)[number];

const fmt = (v: number, d = 1) => v.toLocaleString("zh-CN", { minimumFractionDigits: d, maximumFractionDigits: d });

function Sel({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (v: string) => void }) {
  return (
    <div className="space-y-1">
      <label className="text-xs text-muted-foreground">{label}</label>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="h-8 w-full rounded-lg border bg-background px-2 text-sm">
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    </div>
  );
}

function HxSel({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  const opts = [1.0, 1.5, 2.0, 2.5];
  return (
    <div className="space-y-1">
      <label className="text-xs text-muted-foreground">{label}</label>
      <select
        value={opts.reduce((best, v) => (Math.abs(v - Number(value)) < Math.abs(best - Number(value)) ? v : best), 1.5)}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-8 w-full rounded-lg border bg-background px-2 text-sm"
      >
        {opts.map((v) => (
          <option key={v} value={v}>{`${v.toFixed(1)} ℃${v === 1.5 ? " (推荐)" : v === 1.0 ? " (高能效/大面积)" : ""}`}</option>
        ))}
      </select>
    </div>
  );
}

function NumField({ label, value, step = 1, onChange }: { label: string; value: number; step?: number; onChange: (v: number) => void }) {
  return (
    <div className="space-y-1">
      <label className="text-xs text-muted-foreground">{label}</label>
      <input
        type="number"
        step={step}
        value={Number.isFinite(value) ? value : 0}
        onChange={(e) => onChange(Number(e.target.value) || 0)}
        className="h-8 w-full rounded-lg border bg-background px-2 text-right text-sm tabular-nums"
      />
    </div>
  );
}

function ReadOnlyField({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1">
      <label className="text-xs text-muted-foreground">{label}</label>
      <div className="flex h-8 items-center rounded-lg border bg-muted/40 px-2 text-xs font-semibold tabular-nums">{value}</div>
    </div>
  );
}

function KpiCards({ sc }: { sc: Scheme }) {
  const k = sc.kpis;
  const items: [string, string][] = [
    ["全年加权 PUE", k.pue.toFixed(4)],
    ["原水 WUE L/kWh", k.wue_raw.toFixed(4)],
    ["净水 WUE L/kWh", k.wue_net.toFixed(4)],
    ["CLF", k.clf.toFixed(4)],
    ["年总耗电 GWh", k.total_gwh.toFixed(2)],
    ["年原水 万m³", k.raw_water_wan_m3.toFixed(2)],
    ["CAPEX 万元", k.capex_total_wan.toFixed(0)],
    ["TCO 万元", k.tco_wan.toFixed(0)],
  ];
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {items.map(([label, val]) => (
        <Card size="sm" key={label}>
          <CardHeader className="pb-0"><CardDescription className="text-xs">{label}</CardDescription></CardHeader>
          <CardContent><div className="text-lg font-semibold tabular-nums">{val}</div></CardContent>
        </Card>
      ))}
    </div>
  );
}

/** 当前工况 COP/EER 曲线（极简 SVG：折线 + 点 + 数值 + x 轴标签） */
function CopCurve({ curve }: { curve: { label: string; value: number }[] }) {
  const n = curve.length;
  if (n === 0) return null;
  const W = 760;
  const H = 200;
  const padL = 44;
  const padR = 24;
  const padT = 26;
  const padB = 34;
  const vals = curve.map((c) => c.value);
  const vmax = Math.max(...vals);
  const vmin = Math.min(...vals);
  const span = vmax - vmin || 1;
  const stepX = (W - padL - padR) / Math.max(1, n - 1);
  const yOf = (v: number) => H - padB - ((v - vmin) / span) * (H - padT - padB);
  const pts = curve.map((c, i) => `${(padL + i * stepX).toFixed(1)},${yOf(c.value).toFixed(1)}`).join(" ");
  const gridVals = [vmax, (vmax + vmin) / 2, vmin];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="COP/EER 曲线">
      {gridVals.map((gv) => (
        <g key={gv}>
          <line x1={padL} y1={yOf(gv)} x2={W - padR} y2={yOf(gv)} stroke="currentColor" strokeOpacity="0.15" strokeDasharray="3 3" />
          <text x={padL - 6} y={yOf(gv) + 3} textAnchor="end" fontSize="10" fill="currentColor" opacity="0.6">{gv.toFixed(2)}</text>
        </g>
      ))}
      <polyline points={pts} fill="none" stroke="#0d9488" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      {curve.map((c, i) => {
        const x = padL + i * stepX;
        const y = yOf(c.value);
        return (
          <g key={`${c.label}-${i}`}>
            <circle cx={x} cy={y} r="3.5" fill="#1b365d" />
            <text x={x} y={y - 8} textAnchor="middle" fontSize="10" fontWeight="600" fill="currentColor">{c.value.toFixed(2)}</text>
            <text x={x} y={H - 10} textAnchor="middle" fontSize="9.5" fill="currentColor" opacity="0.6">{c.label}</text>
          </g>
        );
      })}
    </svg>
  );
}

function BOM({ title, equip, subtotalLabel, noteLabel }: { title: string; equip: Equip; subtotalLabel: string; noteLabel: string }) {
  return (
    <Card size="sm">
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-sm">{title}</CardTitle>
          <Badge variant="secondary" className="text-[10px]">
            {`合计：${fmt(equip.total_pwr, 1)} kW · ${equip.total_cnt} 台套 · ${fmt(equip.total_capex, 1)} 万元`}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>序号</TableHead><TableHead>设备名称</TableHead>
              <TableHead className="text-right">100%设计需求</TableHead><TableHead>单位</TableHead>
              <TableHead className="text-right">单台规格</TableHead><TableHead className="text-right">单台功率kW</TableHead>
              <TableHead className="text-right">主用</TableHead><TableHead className="text-right">备用</TableHead><TableHead className="text-right">总数</TableHead>
              <TableHead className="text-right">主用总能力</TableHead><TableHead>校核</TableHead>
              <TableHead className="text-right">参考单价万</TableHead><TableHead className="text-right">投资估算万</TableHead><TableHead>选型依据</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {equip.items.map((it) => (
              <TableRow key={it.idx}>
                <TableCell>{it.idx}</TableCell>
                <TableCell className="min-w-[170px] text-xs font-medium">{it.name}</TableCell>
                <TableCell className="text-right tabular-nums">{fmt(it.req, 1)}</TableCell>
                <TableCell className="text-xs">{it.unit}</TableCell>
                <TableCell className="text-right tabular-nums">{it.spec === "-" ? "-" : fmt(Number(it.spec), 0)}</TableCell>
                <TableCell className="text-right tabular-nums">{fmt(it.pwr, 1)}</TableCell>
                <TableCell className="text-right font-medium tabular-nums">{it.main}</TableCell>
                <TableCell className="text-right tabular-nums">{it.bak}</TableCell>
                <TableCell className="text-right font-medium tabular-nums">{it.tot}</TableCell>
                <TableCell className="text-right tabular-nums">{fmt(it.cap, 1)}</TableCell>
                <TableCell><Badge variant={it.ok ? "default" : "destructive"} className="text-[10px]">{it.status}</Badge></TableCell>
                <TableCell className="text-right tabular-nums">{fmt(it.price, 1)}</TableCell>
                <TableCell className="text-right font-medium tabular-nums">{fmt(it.capex, 1)}</TableCell>
                <TableCell className="min-w-[220px] text-[11px] text-muted-foreground">{it.note}</TableCell>
              </TableRow>
            ))}
            <TableRow className="bg-muted/40 font-semibold">
              <TableCell />
              <TableCell className="text-xs">{subtotalLabel}</TableCell>
              <TableCell colSpan={3} />
              <TableCell className="text-right tabular-nums">{fmt(equip.total_pwr, 1)}</TableCell>
              <TableCell colSpan={2} />
              <TableCell className="text-right tabular-nums">{equip.total_cnt}</TableCell>
              <TableCell colSpan={3} />
              <TableCell className="text-right tabular-nums">{fmt(equip.total_capex, 1)}</TableCell>
              <TableCell className="text-[11px] font-normal text-muted-foreground">{noteLabel}</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

function HxTable({ specs }: { specs: HxSpec[] }) {
  if (!specs || specs.length === 0) return null;
  return (
    <Card size="sm">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">板式换热器端差选择与一/二次侧进出口温度及热工选型表</CardTitle>
        <CardDescription className="text-xs">与上方端差下拉实时联动；LMTD 按逆流对数平均温差，换热面积含 0.85 污垢裕量</CardDescription>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>板换用途 / 位置</TableHead><TableHead>状态</TableHead><TableHead className="text-right">换热量kW</TableHead>
              <TableHead>主/备(台)</TableHead><TableHead>一次侧进/出水℃</TableHead><TableHead>二次侧回/供水℃</TableHead>
              <TableHead className="text-right">设计端差</TableHead><TableHead className="text-right">LMTD℃</TableHead>
              <TableHead>一/二次流量 m³/h</TableHead><TableHead>单台/总换热㎡</TableHead><TableHead className="text-right">单侧水阻kPa</TableHead>
              <TableHead>板片材质与说明</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {specs.map((h, i) => (
              <TableRow key={i} className={h.active ? "" : "opacity-55"}>
                <TableCell className="text-xs font-medium">{h.role}</TableCell>
                <TableCell><Badge variant={h.active ? "default" : "secondary"} className="text-[10px]">{h.active ? "✓ 启用" : "未启用"}</Badge></TableCell>
                <TableCell className="text-right tabular-nums">{h.active ? fmt(h.q_kw, 1) : "-"}</TableCell>
                <TableCell className="text-center text-xs">{h.active ? `${h.main} + ${h.bak}` : "-"}</TableCell>
                <TableCell className="text-center text-xs font-medium tabular-nums">{h.p_in.toFixed(1)}℃ → {h.p_out.toFixed(1)}℃</TableCell>
                <TableCell className="text-center text-xs font-medium tabular-nums">{h.s_in.toFixed(1)}℃ → {h.s_out.toFixed(1)}℃</TableCell>
                <TableCell className="text-right font-medium tabular-nums">{h.approach.toFixed(1)}℃</TableCell>
                <TableCell className="text-right tabular-nums">{h.lmtd.toFixed(2)}</TableCell>
                <TableCell className="text-center text-xs tabular-nums">{h.active ? `${fmt(h.flow_p, 0)} / ${fmt(h.flow_s, 0)}` : "-"}</TableCell>
                <TableCell className="text-center text-xs tabular-nums">{h.active ? `${fmt(h.area_unit, 0)} / ${fmt(h.area_total, 0)}` : "-"}</TableCell>
                <TableCell className="text-right tabular-nums">{h.dp_kpa.toFixed(0)}</TableCell>
                <TableCell className="min-w-[220px] text-[11px] text-muted-foreground">{h.material} · {h.note}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

export default function SchemesTab({ cfg, res, onChange }: Props) {
  const [idx, setIdx] = useState<SchemeKey>("s1");
  const sc = res.schemes.find((s) => s.id === idx) ?? res.schemes[0];
  const k = sc.kpis;

  const setS = (key: SchemeKey, field: string, value: string | number) => {
    const cur = cfg[key] as unknown as Record<string, unknown>;
    onChange({ [key]: { ...cur, [field]: value } } as unknown as Partial<Config>);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {SCHEME_IDS.map((id, i) => (
          <button
            key={id}
            onClick={() => setIdx(id)}
            className={`rounded-lg border px-3 py-1.5 text-xs transition-colors ${idx === id ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:bg-muted"}`}
          >
            {res.schemes.find((s) => s.id === id)?.name.split("：")[0] ?? `方案${i + 1}`}：{res.schemes.find((s) => s.id === id)?.name.split("：")[1] ?? ""}
          </button>
        ))}
      </div>

      <Card size="sm">
        <CardHeader className="pb-2">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <CardTitle className="text-base">{sc.name} — 架构、温度工况与运行策略配置</CardTitle>
              <CardDescription className="text-xs">{sc.arch}</CardDescription>
            </div>
            <Badge variant="secondary" className="shrink-0 text-[11px]">
              {`PUE ${k.pue.toFixed(4)} | 原水 WUE ${k.wue_raw.toFixed(4)} | ${cfg.params.tco_years}年TCO ${fmt(k.tco_wan, 0)}万`}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {idx === "s1" && (
            <>
              <Sel label="★ 冷却塔系统架构" value={cfg.s1.mode} options={["闭式冷却塔直供", "开式冷却塔+板式换热器"]} onChange={(v) => setS("s1", "mode", v)} />
              <Sel label="★ 水冷 DX 双冷源 COP 曲线模式" value={cfg.s1.dx_curve_mode} options={["实测17点水进温曲线(17~33℃)", "自定义6档水进温曲线"]} onChange={(v) => setS("s1", "dx_curve_mode", v)} />
              <HxSel label="★ 板式换热器端差 ΔT_hx (开式+板换生效)" value={cfg.s1.hx_dt} onChange={(v) => setS("s1", "hx_dt", v)} />
              <NumField label="冷却水供回水温差 ΔT (℃)" value={cfg.s1.dt} step={0.5} onChange={(v) => setS("s1", "dt", v)} />
              <NumField label="闭式塔干冷切换干球 (℃)" value={cfg.s1.dry_tdb} step={1} onChange={(v) => setS("s1", "dry_tdb", v)} />
              <NumField label="主循环冷却水泵扬程 (m)" value={cfg.s1.pump_head} step={1} onChange={(v) => setS("s1", "pump_head", v)} />
            </>
          )}
          {idx === "s2" && (
            <>
              <Sel label="★ 冷水机组类型（联动实测COP库）" value={cfg.s2.chiller_type} options={["磁悬浮变频离心机", "常规变频离心机", "高温水变频离心机"]} onChange={(v) => setS("s2", "chiller_type", v)} />
              <Sel label="★ 冷冻水供回水温度工况（多温联动）" value={cfg.s2.water_temp} options={["7/12℃", "12/18℃", "15/21℃", "18/24℃", "27/37℃"]} onChange={(v) => setS("s2", "water_temp", v)} />
              <HxSel label="★ 自然冷板式换热器端差 ΔT_hx" value={cfg.s2.hx_dt} onChange={(v) => setS("s2", "hx_dt", v)} />
              <Sel label="★ 冷机侧冷却塔型式" value={cfg.s2.tower_type} options={["开式冷却塔", "闭式冷却塔"]} onChange={(v) => setS("s2", "tower_type", v)} />
              <Sel label="★ 液冷侧冷源耦合方式" value={cfg.s2.liq_mode} options={["独立冷塔直供液冷", "由冷机统一供冷"]} onChange={(v) => setS("s2", "liq_mode", v)} />
              <NumField label="冷冻水泵扬程 (m)" value={cfg.s2.chwp_head} step={1} onChange={(v) => setS("s2", "chwp_head", v)} />
            </>
          )}
          {idx === "s3" && (
            <>
              <Sel label="★ 风冷冷水机组类型" value={cfg.s3.chiller_type} options={["风冷磁悬浮冷机", "风冷自然冷螺杆机"]} onChange={(v) => setS("s3", "chiller_type", v)} />
              <Sel label="★ 冷冻水供回水温度工况（多温联动）" value={cfg.s3.water_temp} options={["7/12℃", "12/18℃", "15/21℃", "18/24℃", "27/37℃"]} onChange={(v) => setS("s3", "water_temp", v)} />
              <Sel label="★ 液冷侧冷塔 / 无水干冷器型式" value={cfg.s3.liq_tower_type} options={["闭式冷却塔", "开式冷却塔+板换", "闭式干冷器(无水)"]} onChange={(v) => setS("s3", "liq_tower_type", v)} />
              <HxSel label="★ 液冷隔离板换端差 ΔT_hx (开塔用)" value={cfg.s3.liq_hx_dt} onChange={(v) => setS("s3", "liq_hx_dt", v)} />
              <NumField label="风冷全自然冷盘管风机 EER" value={cfg.s3.fc_eer} step={1} onChange={(v) => setS("s3", "fc_eer", v)} />
              <NumField label="冷冻水泵扬程 (m)" value={cfg.s3.chwp_head} step={1} onChange={(v) => setS("s3", "chwp_head", v)} />
            </>
          )}
          {idx === "s4" && (
            <>
              <Sel label="★ 多联氟泵参考机型 / 机型" value={cfg.s4.vendor} options={["典型磁悬浮多联(450kW)", "参考多联A", "参考多联B", "参考多联C", "参考多联D"]} onChange={(v) => setS("s4", "vendor", v)} />
              <Sel label="★ 夏季高温辅助微喷淋策略" value={cfg.s4.spray_mode} options={["不配置喷淋", "开启高温微喷淋"]} onChange={(v) => setS("s4", "spray_mode", v)} />
              <Sel label="★ 液冷侧冷塔 / 无水干冷器型式" value={cfg.s4.liq_tower_type} options={["闭式冷却塔", "开式冷却塔+板换", "闭式干冷器(无水)"]} onChange={(v) => setS("s4", "liq_tower_type", v)} />
              <HxSel label="★ 液冷隔离板换端差 ΔT_hx (开塔用)" value={cfg.s4.liq_hx_dt} onChange={(v) => setS("s4", "liq_hx_dt", v)} />
              <NumField label="多联室外主机单台冷量 (kW)" value={cfg.s4.unit_cap} step={50} onChange={(v) => setS("s4", "unit_cap", v)} />
              <NumField label="液冷侧供回水温差 ΔT (℃)" value={cfg.s4.liq_dt} step={0.5} onChange={(v) => setS("s4", "liq_dt", v)} />
            </>
          )}
          {idx === "s5" && (
            <>
              <Sel label="★ 一拖一风冷氟泵(SHU) 参考机型" value={cfg.s5.vendor} options={["参考机型A", "参考机型B", "参考机型C", "参考机型D"]} onChange={(v) => setS("s5", "vendor", v)} />
              <NumField label="单台 SHU 额定显冷量 (kW)" value={cfg.s5.unit_cap} step={10} onChange={(v) => setS("s5", "unit_cap", v)} />
              <Sel label="★ 液冷侧冷塔 / 无水干冷器型式" value={cfg.s5.liq_tower_type} options={["闭式冷却塔", "开式冷却塔+板换", "闭式干冷器(无水)"]} onChange={(v) => setS("s5", "liq_tower_type", v)} />
              <HxSel label="★ 液冷隔离板换端差 ΔT_hx (开塔用)" value={cfg.s5.liq_hx_dt} onChange={(v) => setS("s5", "liq_hx_dt", v)} />
              <NumField label="液冷侧供回水温差 ΔT (℃)" value={cfg.s5.liq_dt} step={0.5} onChange={(v) => setS("s5", "liq_dt", v)} />
              <NumField label="液冷循环泵扬程 (m)" value={cfg.s5.liq_pump_head} step={1} onChange={(v) => setS("s5", "liq_pump_head", v)} />
            </>
          )}
          {idx === "s6" && (
            <>
              <NumField label="单台 IEC/AHU 额定冷量 (kW)" value={cfg.s6.unit_cap} step={10} onChange={(v) => setS("s6", "unit_cap", v)} />
              <Sel label="★ 液冷侧冷塔 / 无水干冷器型式" value={cfg.s6.liq_tower_type} options={["闭式冷却塔", "开式冷却塔+板换", "闭式干冷器(无水)"]} onChange={(v) => setS("s6", "liq_tower_type", v)} />
              <HxSel label="★ 液冷隔离板换端差 ΔT_hx (开塔用)" value={cfg.s6.liq_hx_dt} onChange={(v) => setS("s6", "liq_hx_dt", v)} />
              <NumField label="液冷侧供回水温差 ΔT (℃)" value={cfg.s6.liq_dt} step={0.5} onChange={(v) => setS("s6", "liq_dt", v)} />
              <ReadOnlyField label="12h / 24h 峰值原水需求 (自动核算)" value={`${fmt(k.max_12h_water, 1)} / ${fmt(k.max_24h_water, 1)} m³`} />
              <ReadOnlyField
                label="三工况运行时长 (干 / 湿 / 湿+DX)"
                value={`${k.mode_counts["干工况(零耗水)"] || 0}h / ${k.mode_counts["湿喷淋自然冷"] || 0}h / ${k.mode_counts["湿+DX补冷"] || 0}h`}
              />
            </>
          )}
        </CardContent>
      </Card>

      <KpiCards sc={sc} />

      {/* 当前工况动态 COP / EER 曲线 */}
      <Card size="sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">当前工况动态 COP / EER 曲线与实时能效预览</CardTitle>
          <CardDescription className="text-xs">{sc.name} · 随上方水温工况 / 负载率 / 机型实时联动</CardDescription>
        </CardHeader>
        <CardContent>
          <CopCurve curve={sc.cop_curve} />
        </CardContent>
      </Card>

      {/* 同工况机型比选（S4 / S5） */}
      {sc.vendor_pk && sc.vendor_pk.length > 0 && (
        <Card size="sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">
              {idx === "s5"
                ? "一拖一风冷氟泵 (SHU 200kW) 四组参考机型同工况比选（冷备 vs 热备对比）"
                : "风冷氟泵多联五组参考机型同工况实测 PK（典型多联450kW + 参考机型A / B / C / D）"}
            </CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>参考机型</TableHead>
                  {"pue_cold" in sc.vendor_pk[0]
                    ? <><TableHead className="text-right">冷备年均COP</TableHead><TableHead className="text-right">冷备全年PUE</TableHead><TableHead className="text-right">热备年均COP</TableHead><TableHead className="text-right">热备全年PUE</TableHead><TableHead className="text-right">热备降PUE收益</TableHead></>
                    : <><TableHead className="text-right">年均综合COP</TableHead><TableHead className="text-right">全年加权PUE</TableHead><TableHead className="text-right">制冷因子CLF</TableHead></>}
                  <TableHead className="text-center">操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sc.vendor_pk.map((v) => {
                  const bestHot = "pue_hot" in v && v.pue_hot === Math.min(...sc.vendor_pk!.map((x) => x.pue_hot ?? Infinity));
                  const bestPue = "pue" in v && v.pue === Math.min(...sc.vendor_pk!.map((x) => x.pue ?? Infinity));
                  return (
                    <TableRow key={v.vendor} className={v.active ? "bg-muted/50" : ""}>
                      <TableCell className="text-xs">
                        <span className="font-medium">{v.vendor}</span>
                        {bestHot && <Badge variant="secondary" className="ml-1 text-[10px]">★热备最优</Badge>}
                        {bestPue && <Badge variant="secondary" className="ml-1 text-[10px]">★最低PUE</Badge>}
                      </TableCell>
                      {"pue_cold" in v
                        ? <><TableCell className="text-right tabular-nums">{v.cop_cold?.toFixed(2)}</TableCell><TableCell className="text-right tabular-nums">{v.pue_cold?.toFixed(4)}</TableCell><TableCell className="text-right font-medium tabular-nums">{v.cop_hot?.toFixed(2)}</TableCell><TableCell className="text-right font-medium tabular-nums">{v.pue_hot?.toFixed(4)}</TableCell><TableCell className="text-right tabular-nums">{(v.hot_delta ?? 0) >= 0 ? "+" : ""}{(v.hot_delta ?? 0).toFixed(4)}</TableCell></>
                        : <><TableCell className="text-right tabular-nums">{v.avg_cop?.toFixed(2)}</TableCell><TableCell className="text-right font-medium tabular-nums">{v.pue?.toFixed(4)}</TableCell><TableCell className="text-right tabular-nums">{v.clf?.toFixed(4)}</TableCell></>}
                      <TableCell className="text-center">
                        {v.active
                          ? <Badge variant="default" className="text-[10px]">✓ 当前选用</Badge>
                          : <Button size="sm" variant="outline" onClick={() => setS(idx, "vendor", v.vendor)}>切换选用</Button>}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <HxTable specs={sc.hx_specs} />

      <BOM title="100% 满载核心主设备选型清单（自动匹配国标电机功率）" equip={sc.equip_main} subtotalLabel="核心主设备小计" noteLabel="主用总装机功率(kW) / 总投资估算(万元)" />
      <BOM title="配套辅助水处理系统（超滤UF / 软化水 / RO纯水 / 智能加药 / 旁滤 / 定压补水 / 12h水池）同步选型" equip={sc.equip_wt} subtotalLabel="辅助水处理及水系统配套小计" noteLabel="主用总装机功率(kW) / 总投资估算(万元)" />
    </div>
  );
}
