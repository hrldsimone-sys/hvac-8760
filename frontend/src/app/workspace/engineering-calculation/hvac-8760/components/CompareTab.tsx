"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Config, Result } from "@/services/api/hvac-8760";

const fmt = (v: number, d = 1) =>
  v.toLocaleString("zh-CN", { minimumFractionDigits: d, maximumFractionDigits: d });
const pct = (v: number) => `${(v * 100).toFixed(1)}%`;

export default function CompareTab({ res, cfg }: { res: Result; cfg: Config }) {
  const schemes = res.schemes;
  const [primary, setPrimary] = useState(0);
  const sc = schemes[primary] ?? schemes[0];
  const k = sc.kpis;
  const fa = res.fresh_air;
  const tcoY = Number(cfg.params.tco_years) || 10;
  const maxPue = Math.max(...schemes.map((s) => s.kpis.pue));
  const maxTco = Math.max(...schemes.map((s) => s.kpis.tco_wan));
  const nonIt = sc.breakdown.slice(1);
  const maxDelta = Math.max(...nonIt.map((b) => b.pue_delta), 1e-6);

  const ecoRows: [string, string, string, string, boolean][] = [
    ["全年末端净耗水 / 净水WUE", fmt(k.net_water_wan_m3 * 10000, 1), "m³/年", `末端净水 WUE = ${k.wue_net.toFixed(4)} L/kWh`, false],
    ["水处理再生反洗自耗水", fmt(k.wt_self_water_wan_m3 * 10000, 1), "m³/年", `占总原水 ${pct(k.raw_water_wan_m3 > 0 ? k.wt_self_water_wan_m3 / k.raw_water_wan_m3 : 0)}`, false],
    ["★ 全年市政原水总耗水 / WUE", fmt(k.raw_water_wan_m3 * 10000, 1), "m³/年", `原水 WUE = ${k.wue_raw.toFixed(4)} L/kWh`, true],
    ["最大时 / 最大日市政原水", `${fmt(k.max_hour_water, 1)} / ${fmt(k.max_day_water, 0)}`, "m³/h · m³/d", `12h 应急蓄水池需求 ${fmt(k.tank_12h_m3, 0)} m³`, false],
    ["年运行电费 + 水费 (OPEX)", fmt(k.opex_wan, 1), "万元/年", `电价 ${cfg.params.elec_price}元/kWh · 水价 ${cfg.params.water_price}元/m³`, false],
    ["冷源主设备 + 水处理 CAPEX", fmt(k.capex_total_wan, 1), "万元", `主设备 ${fmt(k.capex_main_wan, 0)}万 + 水处理 ${fmt(k.capex_wt_wan, 0)}万`, false],
    ["新风预处理与恒湿系统电耗", fmt(fa.fan_mwh + fa.humid_mwh, 1), "MWh/年", `设计新风 ${fmt(fa.design_m3h, 0)} m³/h · 加湿 ${fmt(fa.humid_t_yr, 0)} t/年`, false],
    ["★ 主选方案全年碳排放量", fmt(k.carbon_t, 1), "tCO₂/年", `电网碳排因子 ${cfg.params.carbon_factor} kgCO₂/kWh`, true],
  ];

  return (
    <div className="space-y-4">
      {/* 一、六方案比选 */}
      <Card size="sm">
        <CardHeader className="pb-2">
          <CardTitle>六方案比选</CardTitle>
          <CardDescription className="text-xs">
            气象：{res.weather.name}（{res.weather.altitude}m）· 运行 IT {Math.round(res.loads.summary.it_running).toLocaleString()} kW
          </CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>冷源方案</TableHead>
                <TableHead>当前架构 / 水温 / 厂家</TableHead>
                <TableHead className="text-right">PUE</TableHead>
                <TableHead className="text-right">夏/冬峰值</TableHead>
                <TableHead className="text-right">CLF</TableHead>
                <TableHead className="text-right">原水WUE</TableHead>
                <TableHead className="text-right">净水WUE</TableHead>
                <TableHead className="text-right">年耗电GWh</TableHead>
                <TableHead className="text-right">年原水万m³</TableHead>
                <TableHead className="text-right">电+水费万</TableHead>
                <TableHead className="text-right">CAPEX万</TableHead>
                <TableHead className="text-right">TCO万</TableHead>
                <TableHead>评优</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {schemes.map((s, i) => (
                <TableRow key={s.id} onClick={() => setPrimary(i)} className={`cursor-pointer ${i === primary ? "bg-muted/50" : ""}`}>
                  <TableCell className="text-xs">{s.name}</TableCell>
                  <TableCell className="min-w-[180px] text-xs text-muted-foreground">{s.arch}</TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">{s.kpis.pue.toFixed(4)}</TableCell>
                  <TableCell className="text-right tabular-nums text-xs">{s.kpis.pue_max.toFixed(3)} / {s.kpis.pue_min.toFixed(3)}</TableCell>
                  <TableCell className="text-right tabular-nums">{s.kpis.clf.toFixed(4)}</TableCell>
                  <TableCell className="text-right tabular-nums">{s.kpis.wue_raw.toFixed(4)}</TableCell>
                  <TableCell className="text-right tabular-nums">{s.kpis.wue_net.toFixed(4)}</TableCell>
                  <TableCell className="text-right tabular-nums">{s.kpis.total_gwh.toFixed(2)}</TableCell>
                  <TableCell className="text-right tabular-nums">{s.kpis.raw_water_wan_m3.toFixed(2)}</TableCell>
                  <TableCell className="text-right tabular-nums">{s.kpis.opex_wan.toFixed(1)}</TableCell>
                  <TableCell className="text-right tabular-nums">{s.kpis.capex_total_wan.toFixed(0)}</TableCell>
                  <TableCell className="text-right tabular-nums">{s.kpis.tco_wan.toFixed(0)}</TableCell>
                  <TableCell><div className="flex flex-wrap gap-1">{s.kpis.awards.map((a) => <Badge key={a} variant="secondary" className="text-[10px]">{a}</Badge>)}</div></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <p className="mt-2 text-[11px] text-muted-foreground">点击任意一行可切换下方「主选方案」。</p>
        </CardContent>
      </Card>

      {/* 二、全年加权 PUE 对比 */}
      <Card size="sm">
        <CardHeader className="pb-2"><CardTitle className="text-sm">二、六大冷源全年加权 PUE 横向对比</CardTitle></CardHeader>
        <CardContent>
          <div className="space-y-2">
            {schemes.map((s) => (
              <div key={s.id} className="flex items-center gap-2">
                <span className="w-16 shrink-0 text-xs text-muted-foreground">方案{s.id.slice(1)}</span>
                <div className="h-4 flex-1 overflow-hidden rounded bg-muted">
                  <div
                    className="h-full rounded bg-primary/70"
                    style={{ width: `${Math.max(2, ((s.kpis.pue - 1) / (maxPue - 1 || 1)) * 100)}%` }}
                  />
                </div>
                <span className="w-14 shrink-0 text-right text-xs tabular-nums">{s.kpis.pue.toFixed(4)}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* 四、五 并排（同原版布局） */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* 四、主选方案 PUE 8项能耗拆解 */}
        <Card size="sm">
          <CardHeader className="pb-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="text-sm">四、主选方案 PUE 8项能耗拆解</CardTitle>
                <CardDescription className="text-xs">{sc.name}</CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <select
                  aria-label="主选方案"
                  value={primary}
                  onChange={(e) => setPrimary(Number(e.target.value))}
                  className="h-8 max-w-[180px] rounded-lg border bg-background px-2 text-xs"
                >
                  {schemes.map((s, i) => (
                    <option key={s.id} value={i}>{s.name}</option>
                  ))}
                </select>
                <Badge variant="secondary" className="shrink-0 text-[10px]">年碳排放 {fmt(k.carbon_t, 0)} tCO₂</Badge>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader><TableRow><TableHead>能耗分项</TableHead><TableHead className="text-right">年耗电MWh</TableHead><TableHead className="text-right">平均功率kW</TableHead><TableHead className="text-right">占比</TableHead><TableHead className="text-right">PUE贡献</TableHead></TableRow></TableHeader>
                <TableBody>
                  {sc.breakdown.map((b) => (
                    <TableRow key={b.label}>
                      <TableCell className="text-xs">{b.label}</TableCell>
                      <TableCell className="text-right tabular-nums">{b.mwh.toFixed(1)}</TableCell>
                      <TableCell className="text-right tabular-nums">{b.avg_kw.toFixed(1)}</TableCell>
                      <TableCell className="text-right tabular-nums">{(b.share * 100).toFixed(1)}%</TableCell>
                      <TableCell className="text-right font-medium tabular-nums">{b.pue_delta.toFixed(4)}</TableCell>
                    </TableRow>
                  ))}
                  <TableRow className="bg-muted/40 font-semibold">
                    <TableCell className="text-xs">★ 合计 / 全年加权 PUE</TableCell>
                    <TableCell className="text-right tabular-nums">{fmt(k.total_gwh * 1000, 1)}</TableCell>
                    <TableCell className="text-right tabular-nums">{fmt(k.total_gwh * 1000000 / 8760, 1)}</TableCell>
                    <TableCell className="text-right tabular-nums">100.0%</TableCell>
                    <TableCell className="text-right tabular-nums">{k.pue.toFixed(4)}</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>
            {/* 非 IT 分项 PUE 贡献横条 */}
            <div className="space-y-1">
              {nonIt.map((b) => (
                <div key={b.label} className="flex items-center gap-2">
                  <span className="w-44 shrink-0 truncate text-[11px] text-muted-foreground">{b.label}</span>
                  <div className="h-3 flex-1 overflow-hidden rounded bg-muted">
                    <div className="h-full rounded bg-primary/60" style={{ width: `${Math.max(1, (b.pue_delta / maxDelta) * 100)}%` }} />
                  </div>
                  <span className="w-16 shrink-0 text-right text-[11px] tabular-nums">+{b.pue_delta.toFixed(4)}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* 五、全生命周期 TCO 构成与水耗/碳排核算 */}
        <Card size="sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">五、全生命周期 TCO 构成与水耗/碳排核算</CardTitle>
            <CardDescription className="text-xs">主选方案：{sc.name}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader><TableRow><TableHead>水耗 / 碳排 / 经济核算项</TableHead><TableHead className="text-right">全年核算值</TableHead><TableHead>单位</TableHead><TableHead>关键指标说明</TableHead></TableRow></TableHeader>
                <TableBody>
                  {ecoRows.map(([label, val, unit, note, hl]) => (
                    <TableRow key={label} className={hl ? "bg-muted/40 font-semibold" : ""}>
                      <TableCell className="text-xs">{label}</TableCell>
                      <TableCell className="text-right tabular-nums">{val}</TableCell>
                      <TableCell className="whitespace-nowrap text-xs">{unit}</TableCell>
                      <TableCell className="text-[11px] text-muted-foreground">{note}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            {/* TCO 堆叠横条：CAPEX + N 年 OPEX */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                <span className="font-medium text-foreground">全生命周期 TCO 构成（万元）</span>
                <span className="flex items-center gap-3">
                  <span className="flex items-center gap-1"><i className="inline-block size-2.5 rounded-sm bg-primary" />冷源+水处理CAPEX</span>
                  <span className="flex items-center gap-1"><i className="inline-block size-2.5 rounded-sm bg-teal-600" />{tcoY}年累计电水费OPEX</span>
                </span>
              </div>
              {schemes.map((s) => {
                const capex = s.kpis.capex_total_wan;
                const wTotal = (s.kpis.tco_wan / maxTco) * 100;
                const wCapex = wTotal * (capex / s.kpis.tco_wan);
                const wOpex = Math.max(0, wTotal - wCapex);
                return (
                  <div key={s.id} className="flex items-center gap-2">
                    <span className="w-12 shrink-0 text-[11px] text-muted-foreground">方案{s.id.slice(1)}</span>
                    <div className="flex h-4 flex-1 overflow-hidden rounded bg-muted">
                      <div className="h-full bg-primary" style={{ width: `${wCapex}%` }} />
                      <div className="h-full bg-teal-600" style={{ width: `${wOpex}%` }} />
                    </div>
                    <span className="w-20 shrink-0 text-right text-[11px] tabular-nums">{fmt(s.kpis.tco_wan, 0)}</span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 月度明细 + 合规判定 */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card size="sm">
          <CardHeader className="pb-2"><CardTitle className="text-sm">{sc.name} · 月度 PUE / WUE</CardTitle></CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader><TableRow><TableHead>月</TableHead><TableHead className="text-right">平均干球</TableHead><TableHead className="text-right">PUE</TableHead><TableHead className="text-right">WUE</TableHead><TableHead className="text-right">耗电MWh</TableHead></TableRow></TableHeader>
              <TableBody>
                {sc.monthly.map((m) => (
                  <TableRow key={m.month}>
                    <TableCell>{m.month} 月</TableCell>
                    <TableCell className="text-right tabular-nums">{m.avg_tdb.toFixed(1)}℃</TableCell>
                    <TableCell className="text-right tabular-nums">{m.pue.toFixed(4)}</TableCell>
                    <TableCell className="text-right tabular-nums">{m.wue.toFixed(4)}</TableCell>
                    <TableCell className="text-right tabular-nums">{m.total_mwh.toFixed(0)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card size="sm">
          <CardHeader className="pb-2"><CardTitle className="text-sm">合规判定（引擎内置分档）</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader><TableRow><TableHead>方案</TableHead><TableHead className="text-right">PUE</TableHead><TableHead>PUE 判定</TableHead><TableHead className="text-right">WUE</TableHead><TableHead>WUE 判定</TableHead></TableRow></TableHeader>
              <TableBody>
                {res.chief_review.compliance.map((c) => (
                  <TableRow key={c.scheme}>
                    <TableCell className="text-xs">{c.scheme}</TableCell>
                    <TableCell className="text-right tabular-nums">{c.pue.toFixed(4)}</TableCell>
                    <TableCell className="text-xs">{c.pue_grade}</TableCell>
                    <TableCell className="text-right tabular-nums">{c.wue.toFixed(4)}</TableCell>
                    <TableCell className="text-xs">{c.wue_grade}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <p className="mt-2 text-[11px] text-muted-foreground">
              分档阈值由引擎内置，仅作方案阶段参考，不代表具体标准条款判定。
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
