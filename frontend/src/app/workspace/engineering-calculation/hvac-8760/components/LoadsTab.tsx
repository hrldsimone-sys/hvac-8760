"use client";

import { Plus, Trash2, Wand2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Config, ElecRoomCfg, Result, RoomCfg } from "@/services/api/hvac-8760";

interface Props {
  cfg: Config;
  res: Result;
  onChange: (patch: Partial<Config>) => void;
}

const fmt = (v: number, d = 1) => v.toLocaleString("zh-CN", { minimumFractionDigits: d, maximumFractionDigits: d });

function Num({
  value,
  onChange,
  step = 1,
  className = "",
  title,
}: {
  value: number;
  onChange: (v: number) => void;
  step?: number;
  className?: string;
  title?: string;
}) {
  return (
    <input
      type="number"
      step={step}
      value={Number.isFinite(value) ? value : 0}
      title={title}
      onChange={(e) => onChange(Number(e.target.value) || 0)}
      className={`h-7 w-full min-w-[52px] rounded-md border bg-background px-1.5 text-right text-xs tabular-nums ${className}`}
    />
  );
}

const emptyRoom = (): RoomCfg => ({
  floor: "", name: "新机房", area: 500, height: 6.5, env: 30, light: 10, people: 2,
  a_kw: 20, a_n: 20, a_liq: 0, b_kw: 0, b_n: 0, b_liq: 0, c_kw: 0, c_n: 0, c_liq: 0,
  ac_type: "风墙/精密空调", ac_cap: 200, ac_pwr: 12.5, ac_m: 4, ac_b: 1,
  cdu_cap: 600, cdu_pwr: 12.5, cdu_m: 0, cdu_b: 0,
});

const emptyElec = (): ElecRoomCfg => ({
  floor: "", name: "新配电间", area: 200, env: 28, tx_kw: 20, ups_kw: 50, fix_kw: 10,
  ac_type: "机房同源末端", ac_cap: 120, ac_pwr: 7.5, ac_m: 2, ac_b: 1,
});

const G_FIELDS: [string, string, number][] = [
  ["elec_price", "当地工业综合电价 (元/kWh)", 0.01],
  ["water_price", "当地自来水价含排污 (元/m³)", 0.1],
  ["carbon_factor", "电网碳排放因子 (kgCO₂/kWh)", 0.001],
  ["tco_years", "TCO 全生命周期年限 (年)", 1],
  ["conc_n", "冷却塔循环水浓缩倍数 N", 0.5],
  ["tower_wt_yield", "超滤+软化水产水率 (0~1)", 0.01],
  ["ro_yield", "加湿/喷淋 RO 纯水产水率", 0.01],
  ["cond_recov", "凝结水回收利用率 (0~1)", 0.05],
  ["ach", "机房设计新风换气次数 (次/h)", 0.05],
  ["fresh_flow_ratio", "新风逐时运行风量系数 (0~1)", 0.05],
  ["plf_full", "满载配电损耗因子 PLF (快速模式)", 0.005],
  ["olf_full", "满载照明动力因子 OLF (快速模式)", 0.002],
  ["cdu_pwr_ratio", "液冷 CDU 泵比功率 (kW/kW)", 0.001],
  ["tes_minutes", "应急水蓄冷罐保障时间 (min)", 1],
  ["tank_hours", "应急原水/净水池保障 (h)", 1],
  ["fresh_preheat_tdb", "冬季新风防冻预热下限 (℃)", 1],
];

const FINE_FIELDS: [string, string, number][] = [
  ["plf_it_ups", "精细PLF: IT UPS转换损耗", 0.001],
  ["plf_ac_ups", "精细PLF: 空调UPS转换损耗", 0.0005],
  ["plf_batt", "精细PLF: 电池充放电损耗", 0.0002],
  ["plf_tx", "精细PLF: 干式变压器损耗", 0.0005],
  ["plf_line", "精细PLF: 线路损耗", 0.001],
  ["olf_light", "精细OLF: 照明及其他", 0.0005],
  ["olf_power", "精细OLF: 监控/电梯动力", 0.0005],
];

export default function LoadsTab({ cfg, res, onChange }: Props) {
  const s = res.loads.summary;
  const rooms = res.loads.rooms;
  const elec = res.loads.elec_rooms;
  const p = cfg.params;

  const setRoom = (i: number, field: keyof RoomCfg, value: number | string) => {
    const next = cfg.rooms.map((r, idx) => (idx === i ? { ...r, [field]: value } : r));
    onChange({ rooms: next });
  };
  const setElec = (i: number, field: keyof ElecRoomCfg, value: number | string) => {
    const next = cfg.elec_rooms.map((r, idx) => (idx === i ? { ...r, [field]: value } : r));
    onChange({ elec_rooms: next });
  };
  const setParam = (key: string, value: number | string) => {
    onChange({ params: { ...cfg.params, [key]: value } });
  };

  /** 一键按满足校核配齐所有末端（同原版 btnAutoSizeTerm 算法） */
  const autoSizeTerminals = () => {
    const nextRooms = cfg.rooms.map((r, i) => {
      const row = rooms[i];
      if (!row) return r;
      const ac_m = row.q_wind_req > 0 && r.ac_cap > 0 ? Math.ceil(row.q_wind_req / r.ac_cap) : 0;
      const ac_b = ac_m > 0 ? Math.max(1, Math.ceil(ac_m / 4)) : 0;
      const cdu_m = row.it_liq > 0 && r.cdu_cap > 0 ? Math.ceil(row.it_liq / r.cdu_cap) : 0;
      const cdu_b = cdu_m > 0 ? Math.max(1, Math.ceil(cdu_m / 4)) : 0;
      return { ...r, ac_m, ac_b, cdu_m, cdu_b };
    });
    const nextElec = cfg.elec_rooms.map((r, i) => {
      const row = elec[i];
      if (!row) return r;
      const ac_m = row.q_tot > 0 && r.ac_cap > 0 ? Math.ceil(row.q_tot / r.ac_cap) : 0;
      const ac_b = ac_m > 0 ? Math.max(1, Math.ceil(ac_m / 5)) : 0;
      return { ...r, ac_m, ac_b };
    });
    onChange({ rooms: nextRooms, elec_rooms: nextElec });
  };

  return (
    <div className="space-y-4">
      {/* 概览 */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card size="sm"><CardHeader className="pb-1"><CardDescription className="text-xs">总 IT 功率</CardDescription><CardTitle className="text-lg tabular-nums">{(s.it_total / 1000).toFixed(2)} MW</CardTitle></CardHeader>
          <CardContent className="text-xs text-muted-foreground">运行 {(s.it_running / 1000).toFixed(2)} MW（{Math.round(s.it_load_ratio * 100)}%）· 液冷整柜占比 {(s.liq_ratio * 100).toFixed(1)}%</CardContent></Card>
        <Card size="sm"><CardHeader className="pb-1"><CardDescription className="text-xs">全楼设计总冷负荷</CardDescription><CardTitle className="text-lg tabular-nums">{Math.round(s.q_bldg_design).toLocaleString()} kW</CardTitle></CardHeader>
          <CardContent className="text-xs text-muted-foreground">风冷 {Math.round(s.q_wind_design).toLocaleString()} + 液冷 {Math.round(s.q_liq_design).toLocaleString()}</CardContent></Card>
        <Card size="sm"><CardHeader className="pb-1"><CardDescription className="text-xs">液冷机柜整柜 IT 占比</CardDescription><CardTitle className="text-lg tabular-nums">{(s.liq_ratio * 100).toFixed(1)}%</CardTitle></CardHeader>
          <CardContent className="text-xs text-muted-foreground">液冷散热占 IT {(s.liq_heat_ratio * 100).toFixed(1)}% · 占暖通 {(s.liq_hvac_ratio * 100).toFixed(1)}%</CardContent></Card>
        <Card size="sm"><CardHeader className="pb-1"><CardDescription className="text-xs">末端校核</CardDescription><CardTitle className="text-lg">{s.all_ok ? "全部满足" : "存在欠配"}</CardTitle></CardHeader>
          <CardContent className="text-xs text-muted-foreground">风冷欠配 {s.warn_rooms_ac} 间 · CDU 欠配 {s.warn_rooms_cdu} 间 · 配电间 {s.warn_elec} 间</CardContent></Card>
      </div>

      {/* 表一 机房 */}
      <Card size="sm">
        <CardHeader className="pb-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>表一、数据机房区逐房间冷负荷与末端（风冷末端 + 液冷CDU）选型校核表</CardTitle>
              <CardDescription className="text-xs">填面积、机柜功率/台数/液冷比；右侧为引擎自动算出的冷负荷与校核结果</CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" onClick={autoSizeTerminals} title="按各房间风冷需冷 / 液冷 IT 自动配齐末端台数（主用 + 备用）">
                <Wand2 className="size-3.5" />一键按满足校核配齐所有末端
              </Button>
              <Button size="sm" variant="outline" onClick={() => onChange({ rooms: [...cfg.rooms, emptyRoom()] })}>
                <Plus className="size-3.5" />新增机房行
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>楼层</TableHead><TableHead>机房名称</TableHead>
                <TableHead className="text-right">面积㎡</TableHead><TableHead className="text-right">层高m</TableHead>
                <TableHead className="text-right">A柜kW</TableHead><TableHead className="text-right">A柜数</TableHead><TableHead className="text-right">A液冷%</TableHead>
                <TableHead className="text-right">B柜kW</TableHead><TableHead className="text-right">B柜数</TableHead><TableHead className="text-right">B液冷%</TableHead>
                <TableHead className="text-right">总IT kW</TableHead><TableHead className="text-right">液冷IT kW</TableHead>
                <TableHead className="text-right">风冷需冷kW</TableHead>
                <TableHead className="text-right">风冷单台kW</TableHead><TableHead className="text-right">风冷主用</TableHead><TableHead className="text-right">风冷备用</TableHead>
                <TableHead className="text-right">风冷校核比</TableHead><TableHead>风冷判定</TableHead>
                <TableHead className="text-right">CDU单台kW</TableHead><TableHead className="text-right">CDU主用</TableHead><TableHead className="text-right">CDU备用</TableHead>
                <TableHead className="text-right">液冷校核比</TableHead><TableHead>CDU判定</TableHead><TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {cfg.rooms.map((r, i) => {
                const row = rooms[i];
                return (
                  <TableRow key={i}>
                    <TableCell className="w-14"><input value={r.floor} onChange={(e) => setRoom(i, "floor", e.target.value)} className="h-7 w-14 rounded-md border bg-background px-1.5 text-xs" /></TableCell>
                    <TableCell className="min-w-[120px]"><input value={r.name} onChange={(e) => setRoom(i, "name", e.target.value)} className="h-7 w-full rounded-md border bg-background px-1.5 text-xs" /></TableCell>
                    <TableCell><Num value={r.area} onChange={(v) => setRoom(i, "area", v)} step={10} /></TableCell>
                    <TableCell><Num value={r.height} onChange={(v) => setRoom(i, "height", v)} step={0.5} /></TableCell>
                    <TableCell><Num value={r.a_kw} onChange={(v) => setRoom(i, "a_kw", v)} /></TableCell>
                    <TableCell><Num value={r.a_n} onChange={(v) => setRoom(i, "a_n", v)} /></TableCell>
                    <TableCell><Num value={Math.round(r.a_liq * 100)} onChange={(v) => setRoom(i, "a_liq", Math.max(0, Math.min(100, v)) / 100)} step={5} /></TableCell>
                    <TableCell><Num value={r.b_kw} onChange={(v) => setRoom(i, "b_kw", v)} /></TableCell>
                    <TableCell><Num value={r.b_n} onChange={(v) => setRoom(i, "b_n", v)} /></TableCell>
                    <TableCell><Num value={Math.round(r.b_liq * 100)} onChange={(v) => setRoom(i, "b_liq", Math.max(0, Math.min(100, v)) / 100)} step={5} /></TableCell>
                    <TableCell className="text-right tabular-nums">{row ? fmt(row.it_tot, 0) : "-"}</TableCell>
                    <TableCell className="text-right tabular-nums">{row ? fmt(row.it_liq, 0) : "-"}</TableCell>
                    <TableCell className="text-right font-medium tabular-nums">{row ? fmt(row.q_wind_req, 1) : "-"}</TableCell>
                    <TableCell><Num value={r.ac_cap} onChange={(v) => setRoom(i, "ac_cap", v)} step={10} /></TableCell>
                    <TableCell><Num value={r.ac_m} onChange={(v) => setRoom(i, "ac_m", v)} /></TableCell>
                    <TableCell><Num value={r.ac_b} onChange={(v) => setRoom(i, "ac_b", v)} /></TableCell>
                    <TableCell className="text-right tabular-nums">{row ? row.ac_ratio.toFixed(2) : "-"}</TableCell>
                    <TableCell>{row && <Badge variant={row.ac_ok ? "default" : "destructive"} className="text-[10px]">{row.ac_status}</Badge>}</TableCell>
                    <TableCell><Num value={r.cdu_cap} onChange={(v) => setRoom(i, "cdu_cap", v)} step={50} /></TableCell>
                    <TableCell><Num value={r.cdu_m} onChange={(v) => setRoom(i, "cdu_m", v)} /></TableCell>
                    <TableCell><Num value={r.cdu_b} onChange={(v) => setRoom(i, "cdu_b", v)} /></TableCell>
                    <TableCell className="text-right tabular-nums">{row ? row.cdu_ratio.toFixed(2) : "-"}</TableCell>
                    <TableCell>{row && <Badge variant={row.cdu_ok ? "default" : "destructive"} className="text-[10px]">{row.cdu_status}</Badge>}</TableCell>
                    <TableCell>
                      <Button size="icon-sm" variant="ghost" onClick={() => onChange({ rooms: cfg.rooms.filter((_, idx) => idx !== i) })} title="删除该机房">
                        <Trash2 className="size-3.5" />
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
              <TableRow className="bg-muted/40 font-semibold">
                <TableCell>合计</TableCell>
                <TableCell className="text-xs">{s.active_rooms} 个机房 / {s.total_racks} 机柜</TableCell>
                <TableCell className="text-right tabular-nums">{fmt(s.total_area, 0)}</TableCell>
                <TableCell>-</TableCell>
                <TableCell colSpan={6} className="text-center text-xs">液冷整柜IT占比 {fmt(s.liq_ratio * 100, 1)}%（散热占IT {fmt(s.liq_heat_ratio * 100, 1)}%）</TableCell>
                <TableCell className="text-right tabular-nums">{fmt(s.it_total, 0)}</TableCell>
                <TableCell className="text-right tabular-nums">{fmt(s.it_liq, 0)}</TableCell>
                <TableCell className="text-right tabular-nums">{fmt(s.q_wind_design - s.q_elec_design, 1)}</TableCell>
                <TableCell>-</TableCell>
                <TableCell className="text-right tabular-nums">{s.wind_main_cnt - elec.reduce((a, b) => a + b.ac_m, 0)}</TableCell>
                <TableCell>-</TableCell>
                <TableCell className="text-right tabular-nums">{s.ac_check_ratio.toFixed(2)}</TableCell>
                <TableCell><Badge variant={s.warn_rooms_ac === 0 ? "default" : "destructive"} className="text-[10px]">{s.warn_rooms_ac === 0 ? "✓ 全部满足" : `⚠ ${s.warn_rooms_ac}间欠配`}</Badge></TableCell>
                <TableCell>-</TableCell>
                <TableCell className="text-right tabular-nums">{s.cdu_main_cnt}</TableCell>
                <TableCell className="text-right tabular-nums">{s.cdu_bak_cnt}</TableCell>
                <TableCell className="text-right tabular-nums">{s.cdu_check_ratio.toFixed(2)}</TableCell>
                <TableCell><Badge variant={s.warn_rooms_cdu === 0 ? "default" : "destructive"} className="text-[10px]">{s.warn_rooms_cdu === 0 ? "✓ 全部满足" : `⚠ ${s.warn_rooms_cdu}间欠配`}</Badge></TableCell>
                <TableCell />
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* 表二 配电间 */}
      <Card size="sm">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>表二、配电房 / 电池室电气发热量与空调末端校核表</CardTitle>
              <CardDescription className="text-xs">变压器、UPS、照明与围护得热；末端空调按台数校核</CardDescription>
            </div>
            <Button size="sm" variant="outline" onClick={() => onChange({ elec_rooms: [...cfg.elec_rooms, emptyElec()] })}>
              <Plus className="size-3.5" />新增配电区
            </Button>
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>楼层</TableHead><TableHead>区域名称</TableHead><TableHead className="text-right">面积㎡</TableHead><TableHead className="text-right">围护W/㎡</TableHead>
                <TableHead className="text-right">变/低压发热kW</TableHead><TableHead className="text-right">UPS/HVDC发热kW</TableHead><TableHead className="text-right">固定发热kW</TableHead>
                <TableHead className="text-right">总冷负荷kW</TableHead>
                <TableHead className="text-right">单台冷量kW</TableHead><TableHead className="text-right">主用台数</TableHead><TableHead className="text-right">备用台数</TableHead>
                <TableHead className="text-right">配置总冷量</TableHead><TableHead className="text-right">校核比</TableHead><TableHead>满足判定</TableHead><TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {cfg.elec_rooms.map((r, i) => {
                const row = elec[i];
                return (
                  <TableRow key={i}>
                    <TableCell className="w-14"><input value={r.floor} onChange={(e) => setElec(i, "floor", e.target.value)} className="h-7 w-14 rounded-md border bg-background px-1.5 text-xs" /></TableCell>
                    <TableCell className="min-w-[120px]"><input value={r.name} onChange={(e) => setElec(i, "name", e.target.value)} className="h-7 w-full rounded-md border bg-background px-1.5 text-xs" /></TableCell>
                    <TableCell><Num value={r.area} onChange={(v) => setElec(i, "area", v)} step={10} /></TableCell>
                    <TableCell><Num value={r.env} onChange={(v) => setElec(i, "env", v)} step={1} /></TableCell>
                    <TableCell><Num value={r.tx_kw} onChange={(v) => setElec(i, "tx_kw", v)} /></TableCell>
                    <TableCell><Num value={r.ups_kw} onChange={(v) => setElec(i, "ups_kw", v)} /></TableCell>
                    <TableCell><Num value={r.fix_kw} onChange={(v) => setElec(i, "fix_kw", v)} /></TableCell>
                    <TableCell className="text-right font-medium tabular-nums">{row ? row.q_tot.toFixed(1) : "-"}</TableCell>
                    <TableCell><Num value={r.ac_cap} onChange={(v) => setElec(i, "ac_cap", v)} step={10} /></TableCell>
                    <TableCell><Num value={r.ac_m} onChange={(v) => setElec(i, "ac_m", v)} /></TableCell>
                    <TableCell><Num value={r.ac_b} onChange={(v) => setElec(i, "ac_b", v)} /></TableCell>
                    <TableCell className="text-right tabular-nums">{row ? row.ac_cap_tot.toFixed(1) : "-"}</TableCell>
                    <TableCell className="text-right tabular-nums">{row ? row.ac_ratio.toFixed(2) : "-"}</TableCell>
                    <TableCell>{row && <Badge variant={row.ac_ok ? "default" : "destructive"} className="text-[10px]">{row.ac_status}</Badge>}</TableCell>
                    <TableCell>
                      <Button size="icon-sm" variant="ghost" onClick={() => onChange({ elec_rooms: cfg.elec_rooms.filter((_, idx) => idx !== i) })}>
                        <Trash2 className="size-3.5" />
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
              <TableRow className="bg-muted/40 font-semibold">
                <TableCell>合计</TableCell><TableCell className="text-xs">配电及电池区汇总</TableCell>
                <TableCell colSpan={5} />
                <TableCell className="text-right tabular-nums">{fmt(s.q_elec_design, 1)}</TableCell>
                <TableCell>-</TableCell>
                <TableCell className="text-right tabular-nums">{elec.reduce((a, b) => a + b.ac_m, 0)}</TableCell>
                <TableCell className="text-right tabular-nums">{elec.reduce((a, b) => a + b.ac_b, 0)}</TableCell>
                <TableCell className="text-right tabular-nums">{fmt(elec.reduce((a, b) => a + b.ac_cap_tot, 0), 1)}</TableCell>
                <TableCell>-</TableCell>
                <TableCell><Badge variant={s.warn_elec === 0 ? "default" : "destructive"} className="text-[10px]">{s.warn_elec === 0 ? "✓ 全部满足" : `⚠ ${s.warn_elec}处欠配`}</Badge></TableCell>
                <TableCell />
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* 表三 全局参数 */}
      <Card size="sm">
        <CardHeader className="pb-2">
          <CardTitle>表三、全局运行策略、水处理产水率、电水价、碳排与 PLF/OLF 总控参数</CardTitle>
          <CardDescription className="text-xs">改完自动重算；PLF/OLF 支持「快速系数」与「精细分项」两种模式</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">★ 末端与冷源运行策略 (冷备 vs 热备)</label>
              <select
                value={String(p.standby_mode || "冷备运行(N台满载)")}
                onChange={(e) => setParam("standby_mode", e.target.value)}
                className="h-8 w-full rounded-lg border bg-background px-2 text-xs"
              >
                <option value="冷备运行(N台满载)">冷备运行 (N台满载)</option>
                <option value="热备运行(N+M全开均载)">{`热备运行 (N+M全开均载 · 当前折算${Math.round((s.hot_ratio || 0.8) * 100)}%)`}</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">★ 配电间/电池间冷源耦合策略</label>
              <select
                value={String(p.elec_ac_mode || "跟随主机房同源")}
                onChange={(e) => setParam("elec_ac_mode", e.target.value)}
                className="h-8 w-full rounded-lg border bg-background px-2 text-xs"
              >
                <option value="跟随主机房同源">跟随主机房同源</option>
                <option value="配电间独立氟泵多联">配电间独立氟泵多联 (大型运营商机楼典型做法)</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">{`★ PLF / OLF 核算模式 (有效PLF=${Number(s.plf_effective ?? p.plf_full).toFixed(4)})`}</label>
              <select
                value={String(p.plf_mode || "快速系数模式")}
                onChange={(e) => setParam("plf_mode", e.target.value)}
                className="h-8 w-full rounded-lg border bg-background px-2 text-xs"
              >
                <option value="快速系数模式">快速系数模式 (PLF + OLF)</option>
                <option value="精细分项模式">精细分项模式 (5项配电+2项动力)</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {[...G_FIELDS, ...(p.plf_mode === "精细分项模式" ? FINE_FIELDS : [])].map(([key, label, step]) => (
              <div key={key} className="space-y-1">
                <label className="text-xs text-muted-foreground">{label}</label>
                <Num value={Number(p[key] ?? 0)} step={step} onChange={(v) => setParam(key, v)} />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
