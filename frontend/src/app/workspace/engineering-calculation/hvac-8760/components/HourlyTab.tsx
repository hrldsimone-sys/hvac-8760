"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, Play } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { fetchHourly, type Config, type HourlyResponse, type Result } from "@/services/api/hvac-8760";
import LineChart from "./LineChart";

const SCHEMES = ["s1", "s2", "s3", "s4", "s5", "s6"];
const SHORT = ["方案1 风液同源", "方案2 离心冷机", "方案3 风冷冷机", "方案4 氟泵多联", "方案5 一拖一SHU", "方案6 间接蒸发冷"];
const fmt = (v: number, d = 1) => v.toLocaleString("zh-CN", { minimumFractionDigits: d, maximumFractionDigits: d });

/** 10 8760 工况与月度对比：运行模式分布 + 新风恒湿表 + 月度 6 方案明细 + 逐时曲线 */
export default function HourlyTab({ cfg, res }: { cfg: Config; res: Result }) {
  const [scheme, setScheme] = useState("s1");
  const [month, setMonth] = useState(0); // 0 = 全年
  const [data, setData] = useState<HourlyResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reqId = useRef(0);

  const load = useCallback(async (s: string) => {
    const id = ++reqId.current;
    setLoading(true);
    setError(null);
    try {
      const out = await fetchHourly(cfg, s);
      if (id === reqId.current) setData(out);
    } catch (e) {
      if (id === reqId.current) setError(e instanceof Error ? e.message : String(e));
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, [cfg]);

  useEffect(() => {
    void load(scheme);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scheme]);

  const idx: number[] = [];
  if (data) {
    for (let i = 0; i < data.dates.length; i++) {
      if (month === 0 || Number(data.dates[i].slice(5, 7)) === month) idx.push(i);
    }
  }
  const pueVals = data ? idx.map((i) => data.hourly.pue[i]) : [];
  const kwVals = data ? idx.map((i) => data.hourly.total_kw[i]) : [];
  const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
  const peak = (a: number[]) => (a.length ? Math.max(...a) : 0);

  // ---- 运行模式小时数（对齐原版 chartModes 取键规则）----
  const mc = res.schemes.map((s) => s.kpis.mode_counts || {});
  const freeH = [
    mc[0]["DX全自然冷(≤18℃)"] ?? mc[0]["干冷运行"] ?? 0,
    mc[1]["完全自然冷"] || 0,
    mc[2]["完全自然冷"] || 0,
    mc[3]["低温氟泵自然冷"] || 0,
    mc[4]["低温氟泵自然冷"] || 0,
    mc[5]["干工况(零耗水)"] || 0,
  ];
  const hybH = [
    0,
    mc[1]["部分自然冷"] || 0,
    mc[2]["部分自然冷"] || 0,
    mc[3]["喷淋增效DX"] || 0,
    mc[4]["氟泵+DX混合"] || 0,
    mc[5]["湿喷淋自然冷"] || 0,
  ];
  const mechH = [
    mc[0]["DX混合/补冷"] ?? mc[0]["湿运行"] ?? 0,
    mc[1]["纯机械制冷"] || 0,
    mc[2]["纯机械制冷"] || 0,
    mc[3]["磁悬浮DX"] || 0,
    mc[4]["变频DX机械冷"] || 0,
    mc[5]["湿+DX补冷"] || 0,
  ];

  // ---- 07 新风预处理与恒湿机系统全年 8760h 指标 ----
  const fa = res.fresh_air;
  const faRows: [string, string, string, string][] = [
    ["设计新风总风量", fmt(fa.design_m3h, 0), "m³/h", "按表一机房体积×换气次数自动取整汇总"],
    ["全年总新风量", fmt(fa.total_wan_m3, 1), "万m³/年", `含海拔密度修正 ρ = ${res.weather.air_density} kg/m³`],
    ["夏季新风预冷 / 冬季防冻预热", `${fa.precool_h} / ${fa.preheat_h}`, "h/年", "室外干球低于防冻下限自动电预热防冻"],
    ["恒湿机加湿 / 除湿运行时长", `${fa.humid_h} / ${fa.dehumid_h}`, "h/年", `主用恒湿机自动选型 ${fa.humid_main_cnt} 台`],
    ["最大小时加湿量 / 除湿量", `${fmt(fa.max_humid_kgh, 1)} / ${fmt(fa.max_dehumid_kgh, 1)}`, "kg/h", "决定 RO 纯水机组与恒湿机包络规模"],
    ["全年加湿总量 / 除湿总冷凝水", `${fmt(fa.humid_t_yr, 1)} / ${fmt(fa.condensate_m3_yr, 1)}`, "t/年 · m³", "冷凝水可按比例回收抵扣冷却塔补水"],
    ["新风系统 + 恒湿机年耗电", `${fmt(fa.fan_mwh, 1)} + ${fmt(fa.humid_mwh, 1)}`, "MWh/年", "六套冷源 8760h 引擎共享该负荷与电耗"],
  ];

  // ---- 月度 6 方案明细 ----
  const bestPueSc = res.schemes.reduce((a, b) => (a.kpis.pue < b.kpis.pue ? a : b));

  return (
    <div className="space-y-4">
      {/* 运行模式小时数分布 */}
      <Card size="sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">四大冷源全年 8760h 运行模式小时数分布（自然冷 / 混合 / 机械）</CardTitle>
          <CardDescription className="text-xs">按逐时工况判定统计，三种工况小时数之和 = 8760h</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="flex flex-wrap items-center gap-4 text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1"><i className="inline-block size-2.5 rounded-sm bg-emerald-600" />干冷 / 全自然冷 / 氟泵</span>
            <span className="flex items-center gap-1"><i className="inline-block size-2.5 rounded-sm bg-sky-600" />部分自然冷 / 湿喷淋 / 混合</span>
            <span className="flex items-center gap-1"><i className="inline-block size-2.5 rounded-sm bg-slate-700" />机械制冷 / 湿+DX补冷</span>
          </div>
          {res.schemes.map((s, i) => (
            <div key={s.id} className="flex items-center gap-2">
              <span className="w-28 shrink-0 text-[11px] text-muted-foreground">{SHORT[i]}</span>
              <div className="flex h-4 flex-1 overflow-hidden rounded bg-muted text-[10px] leading-4 text-white">
                <div className="bg-emerald-600 text-center" style={{ width: `${(freeH[i] / 87.6).toFixed(2)}%` }} title={`${freeH[i]} h`}>{freeH[i] >= 500 ? `${freeH[i]}h` : ""}</div>
                <div className="bg-sky-600 text-center" style={{ width: `${(hybH[i] / 87.6).toFixed(2)}%` }} title={`${hybH[i]} h`}>{hybH[i] >= 500 ? `${hybH[i]}h` : ""}</div>
                <div className="bg-slate-700 text-center" style={{ width: `${(mechH[i] / 87.6).toFixed(2)}%` }} title={`${mechH[i]} h`}>{mechH[i] >= 500 ? `${mechH[i]}h` : ""}</div>
              </div>
              <span className="w-28 shrink-0 text-right text-[11px] tabular-nums">{freeH[i]} / {hybH[i]} / {mechH[i]}</span>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* 07 新风与恒湿 */}
      <Card size="sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">07 新风预处理与恒湿机系统全年 8760h 仿真指标（六冷源共用）</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader><TableRow><TableHead>新风与恒湿指标</TableHead><TableHead className="text-right">全年核算值</TableHead><TableHead>单位</TableHead><TableHead>工程说明</TableHead></TableRow></TableHeader>
            <TableBody>
              {faRows.map(([label, val, unit, note]) => (
                <TableRow key={label}>
                  <TableCell className="text-xs font-medium">{label}</TableCell>
                  <TableCell className="text-right tabular-nums">{val}</TableCell>
                  <TableCell className="whitespace-nowrap text-xs">{unit}</TableCell>
                  <TableCell className="text-[11px] text-muted-foreground">{note}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* 月度 6 方案明细 */}
      <Card size="sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">1~12 月六大冷源系统月度气象与 PUE 完整明细表</CardTitle>
          <CardDescription className="text-xs">加粗=当月最低 PUE；末行为全年加权</CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>月份</TableHead><TableHead className="text-right">平均干球℃</TableHead><TableHead className="text-right">平均湿球℃</TableHead><TableHead className="text-right">月IT耗电MWh</TableHead>
                {SCHEMES.map((s, i) => <TableHead key={s} className="text-right">方案{i + 1} PUE</TableHead>)}
                <TableHead>当月最低PUE方案</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {Array.from({ length: 12 }, (_, m) => {
                const ms = res.schemes.map((s) => s.monthly[m]);
                const minP = Math.min(...ms.map((x) => x.pue));
                const bestIdx = ms.findIndex((x) => x.pue === minP);
                return (
                  <TableRow key={m}>
                    <TableCell className="text-xs font-medium">{m + 1} 月</TableCell>
                    <TableCell className="text-right tabular-nums">{ms[0].avg_tdb.toFixed(1)}</TableCell>
                    <TableCell className="text-right tabular-nums">{ms[0].avg_twb.toFixed(1)}</TableCell>
                    <TableCell className="text-right tabular-nums">{fmt(ms[0].it_mwh, 1)}</TableCell>
                    {ms.map((x, k) => (
                      <TableCell key={k} className={`text-right tabular-nums ${x.pue === minP ? "font-semibold" : ""}`}>{x.pue.toFixed(4)}</TableCell>
                    ))}
                    <TableCell><Badge variant="default" className="text-[10px]">{res.schemes[bestIdx].name.split("：")[1]}</Badge></TableCell>
                  </TableRow>
                );
              })}
              <TableRow className="bg-muted/40 font-semibold">
                <TableCell className="text-xs">全年加权</TableCell>
                <TableCell className="text-right tabular-nums">{res.weather.avg_tdb.toFixed(1)}</TableCell>
                <TableCell className="text-right tabular-nums">{res.weather.avg_twb.toFixed(1)}</TableCell>
                <TableCell className="text-right tabular-nums">{fmt(res.loads.summary.it_running * 8.76, 1)}</TableCell>
                {res.schemes.map((s) => <TableCell key={s.id} className="text-right tabular-nums">{s.kpis.pue.toFixed(4)}</TableCell>)}
                <TableCell><Badge variant="secondary" className="text-[10px]">{bestPueSc.name.split("：")[1]}</Badge></TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* 逐时曲线 */}
      <Card size="sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">8760h 逐时曲线</CardTitle>
          <CardDescription className="text-xs">
            典型气象年（TMY）逐时；数据来自当前配置的 8760 次能量平衡计算。切换方案/月份后重新取数。
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">方案</label>
            <select value={scheme} onChange={(e) => setScheme(e.target.value)} className="h-8 rounded-lg border bg-background px-2 text-sm">
              {SCHEMES.map((s) => <option key={s} value={s}>方案 {s.slice(1)}</option>)}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">月份</label>
            <select value={month} onChange={(e) => setMonth(Number(e.target.value))} className="h-8 rounded-lg border bg-background px-2 text-sm">
              <option value={0}>全年</option>
              {Array.from({ length: 12 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1} 月</option>)}
            </select>
          </div>
          <Button size="sm" onClick={() => void load(scheme)} disabled={loading}>
            {loading ? <Loader2 className="size-3.5 animate-spin" /> : <Play className="size-3.5" />}
            重新取数
          </Button>
          {data && (
            <div className="ml-auto flex gap-4 text-xs text-muted-foreground">
              <span>平均 PUE <b className="text-foreground tabular-nums">{avg(pueVals).toFixed(4)}</b></span>
              <span>峰值 {peak(pueVals).toFixed(3)}</span>
              <span>平均功率 <b className="text-foreground tabular-nums">{avg(kwVals).toFixed(0)}</b> kW</span>
            </div>
          )}
        </CardContent>
      </Card>

      {error && (
        <Alert variant="destructive"><AlertTitle>取数失败</AlertTitle><AlertDescription>{error}</AlertDescription></Alert>
      )}

      {data && (
        <>
          <Card size="sm">
            <CardHeader className="pb-1"><CardTitle className="text-sm">逐时 PUE（{month === 0 ? "全年" : month + " 月"}，{pueVals.length} 小时）</CardTitle></CardHeader>
            <CardContent>
              <LineChart values={pueVals} label="" unit="" />
            </CardContent>
          </Card>
          <Card size="sm">
            <CardHeader className="pb-1"><CardTitle className="text-sm">逐时总功率 kW</CardTitle></CardHeader>
            <CardContent>
              <LineChart values={kwVals} color="var(--chart-2)" unit=" kW" />
            </CardContent>
          </Card>
        </>
      )}

      <Card size="sm">
        <CardHeader className="pb-1"><CardTitle className="text-sm">这一页在算什么</CardTitle></CardHeader>
        <CardContent className="space-y-1 text-xs leading-relaxed text-muted-foreground">
          <p>· 每个小时：IT 功率 × 负载率 → 机房/配电间冷负荷 → 新风与恒湿负荷 → 按室外干球/湿球选择冷源工况（自然冷/混合/机械）→ 查设备 COP 曲线 → 累加主机、塔、泵、CDU、新风、PLF/OLF 电耗。</p>
          <p>· PUE = 逐时总电耗 ÷ 逐时 IT 电耗；WUE = 逐时原水 ÷ 逐时 IT 电耗（L/kWh）。</p>
          <p>· 这是「逐时能量平衡」模型：气象是 TMY，IT 负荷按恒定负载率处理，围护/热惰性为简化指标法。适合方案比选与年度能效估算，不替代逐时负荷模拟软件。</p>
        </CardContent>
      </Card>
    </div>
  );
}
