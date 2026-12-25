"use client";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Result } from "@/services/api/hvac-8760";

const fmt = (v: number, d = 1) => v.toLocaleString("zh-CN", { minimumFractionDigits: d, maximumFractionDigits: d });

/** 09 总工深化校核与提资（对齐上游 dc-hvac-v4 的 chief_review 全部内容） */
export default function ChiefTab({ res }: { res: Result }) {
  const cr = res.chief_review;
  if (!cr) return <p className="text-sm text-muted-foreground">当前结果未包含总工复核数据。</p>;
  const fr = cr.freeze;

  return (
    <div className="space-y-4">
      {/* 总工评审结论与合规判定 */}
      <Card size="sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">一、暖通设计总工专业评审结论与国家/东数西算 PUE·WUE 合规性判定</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-2">
            {cr.advisories.map((txt, i) => (
              <div key={i} className="rounded-md border-l-4 border-teal-600 bg-muted/40 px-3 py-2 text-xs leading-relaxed">{txt}</div>
            ))}
          </div>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>冷源方案</TableHead><TableHead className="text-right">全年加权 PUE</TableHead><TableHead>PUE 合规等级</TableHead>
                  <TableHead className="text-right">全年原水 WUE</TableHead><TableHead>WUE 节水评价</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {cr.compliance.map((c) => (
                  <TableRow key={c.scheme}>
                    <TableCell className="text-xs font-medium">{c.scheme}</TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">{c.pue.toFixed(4)}</TableCell>
                    <TableCell><Badge variant={c.pue_ok ? "default" : "destructive"} className="text-[10px]">{c.pue_grade}</Badge></TableCell>
                    <TableCell className="text-right tabular-nums">{c.wue.toFixed(4)}</TableCell>
                    <TableCell><Badge variant="secondary" className="text-[10px]">{c.wue_grade}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* 二、板换汇总 */}
      <Card size="sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">二、四大方案板式换热器一/二次侧温度、端差 ΔT_hx 及换热面积汇总对照表</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>所属方案</TableHead><TableHead>板换名称 / 用途</TableHead><TableHead>启用</TableHead>
                <TableHead className="text-right">设计换热量kW</TableHead><TableHead className="text-center">主+备</TableHead>
                <TableHead className="text-center">一次侧进/出水℃</TableHead><TableHead className="text-center">二次侧回/供水℃</TableHead>
                <TableHead className="text-right">端差ΔT_hx</TableHead><TableHead className="text-right">LMTD</TableHead>
                <TableHead className="text-right">总换热面积㎡</TableHead><TableHead className="text-right">水阻kPa</TableHead>
                <TableHead>材质与工况说明</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {cr.hx_master.map((h, i) => (
                <TableRow key={i} className={h.active ? "" : "opacity-55"}>
                  <TableCell className="text-xs font-medium">{h.scheme}</TableCell>
                  <TableCell className="text-xs">{h.role}</TableCell>
                  <TableCell><Badge variant={h.active ? "default" : "secondary"} className="text-[10px]">{h.active ? "启用" : "未启用"}</Badge></TableCell>
                  <TableCell className="text-right tabular-nums">{h.active ? fmt(h.q_kw, 1) : "-"}</TableCell>
                  <TableCell className="text-center text-xs">{h.active ? `${h.main}+${h.bak}` : "-"}</TableCell>
                  <TableCell className="text-center text-xs font-medium tabular-nums">{h.p_in.toFixed(1)} → {h.p_out.toFixed(1)}℃</TableCell>
                  <TableCell className="text-center text-xs font-medium tabular-nums">{h.s_in.toFixed(1)} → {h.s_out.toFixed(1)}℃</TableCell>
                  <TableCell className="text-right font-medium tabular-nums">{h.approach.toFixed(1)}℃</TableCell>
                  <TableCell className="text-right tabular-nums">{h.lmtd.toFixed(2)}</TableCell>
                  <TableCell className="text-right tabular-nums">{h.active ? fmt(h.area_total, 0) : "-"}</TableCell>
                  <TableCell className="text-right tabular-nums">{h.dp_kpa.toFixed(0)}</TableCell>
                  <TableCell className="min-w-[220px] text-[11px] text-muted-foreground">{h.material} · {h.note}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* 三、水力管网 */}
      <Card size="sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">三、水力管网主干管径（双环路N+1）、经济流速与闭式水容量核算</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>方案</TableHead><TableHead>主干管环路</TableHead><TableHead className="text-right">总流量m³/h</TableHead>
                <TableHead className="text-center">双管管径</TableHead><TableHead className="text-right">流速m/s</TableHead>
                <TableHead className="text-right">比摩阻Pa/m</TableHead><TableHead className="text-right">水容量m³</TableHead><TableHead>流速校核</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {cr.hydraulics.map((h, i) => (
                <TableRow key={i}>
                  <TableCell className="text-xs font-medium">{h.scheme}</TableCell>
                  <TableCell className="min-w-[220px] text-xs">{h.loop}</TableCell>
                  <TableCell className="text-right tabular-nums">{fmt(h.flow, 1)}</TableCell>
                  <TableCell className="text-center text-xs font-medium">{h.headers}×{h.dn}</TableCell>
                  <TableCell className="text-right tabular-nums">{h.vel_ms.toFixed(2)}</TableCell>
                  <TableCell className="text-right tabular-nums">{h.r_pam.toFixed(1)}</TableCell>
                  <TableCell className="text-right tabular-nums">{fmt(h.vol_m3, 0)}</TableCell>
                  <TableCell><Badge variant={h.ok ? "default" : "destructive"} className="text-[10px]">{h.status}</Badge></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* 四、防冻与防结露 */}
      <Card size="sm">
        <CardHeader className="pb-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-sm">四、冬季防冻（乙二醇选型）与机房露点防结露安全裕度校核</CardTitle>
            <Badge variant="secondary" className="text-[10px]">{`极低干球 ${fr.min_tdb}℃ · 推荐乙二醇 ${fr.glycol_pct}%`}</Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="rounded-md bg-muted/40 p-3 text-xs leading-relaxed">
            <strong>冬季防冻设计结论：</strong>当地年最低干球 <strong>{fr.min_tdb}℃</strong>（最高干/湿球 {fr.max_tdb}/{fr.max_twb}℃，海拔 {fr.altitude}m），推荐室外闭式环路乙二醇浓度 <strong className="text-teal-600">{fr.glycol_pct}%</strong>（冰点 {fr.freeze_pt}℃，比热流量修正系数 {fr.flow_corr.toFixed(2)}×）。
            <br /><span className="text-muted-foreground">{fr.note}</span>
          </div>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>冷源方案</TableHead><TableHead className="text-right">末端供水℃</TableHead><TableHead className="text-right">机房露点℃</TableHead>
                  <TableHead className="text-right">安全裕度℃</TableHead><TableHead>防结露判定</TableHead><TableHead>保温与控制要求</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {fr.cond_checks.map((c, i) => (
                  <TableRow key={i}>
                    <TableCell className="text-xs font-medium">{c.scheme}</TableCell>
                    <TableCell className="text-right tabular-nums">{c.supply_t.toFixed(1)}</TableCell>
                    <TableCell className="text-right tabular-nums">{c.room_dp.toFixed(1)}</TableCell>
                    <TableCell className="text-right font-medium tabular-nums">{c.margin >= 0 ? "+" : ""}{c.margin.toFixed(1)}</TableCell>
                    <TableCell><Badge variant={c.ok ? "default" : "destructive"} className="text-[10px]">{c.status}</Badge></TableCell>
                    <TableCell className="min-w-[240px] text-[11px] text-muted-foreground">{c.note}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* 五、提结构 */}
      <Card size="sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">五、提结构 / 建筑专业：冷源占地面积、屋面均布荷载与水池提资表</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>冷源方案</TableHead><TableHead className="text-right">室外占地㎡</TableHead><TableHead className="text-right">室外湿重t</TableHead>
                <TableHead className="text-right">屋面荷载kN/㎡</TableHead><TableHead className="text-right">冷站机房㎡</TableHead>
                <TableHead className="text-right">蓄冷罐满水t</TableHead><TableHead className="text-right">12h水池㎡</TableHead><TableHead>提结构建议</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {cr.structural.map((s, i) => (
                <TableRow key={i}>
                  <TableCell className="text-xs font-medium">{s.scheme}</TableCell>
                  <TableCell className="text-right font-medium tabular-nums">{fmt(s.outdoor_area, 0)}</TableCell>
                  <TableCell className="text-right tabular-nums">{fmt(s.outdoor_wet_t, 1)}</TableCell>
                  <TableCell className="text-right font-medium tabular-nums">{s.roof_load_kn.toFixed(2)}</TableCell>
                  <TableCell className="text-right tabular-nums">{fmt(s.plant_area, 0)}</TableCell>
                  <TableCell className="text-right tabular-nums">{s.tes_wet_t > 0 ? fmt(s.tes_wet_t, 0) : "-"}</TableCell>
                  <TableCell className="text-right tabular-nums">{fmt(s.water_tank_area, 0)}</TableCell>
                  <TableCell className="min-w-[200px] text-[11px] text-muted-foreground">{s.note}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* 六、提电气 */}
      <Card size="sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">六、提电气专业：暖通总装机、峰值负荷、UPS连续供冷与变压器提资表</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>冷源方案</TableHead><TableHead className="text-right">总装机kW</TableHead><TableHead className="text-right">夏季峰值kW</TableHead>
                <TableHead className="text-right">连续供冷UPS kW</TableHead><TableHead className="text-right">推荐变压器kVA</TableHead><TableHead>供电等级与柴发建议</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {cr.electrical.map((e, i) => (
                <TableRow key={i}>
                  <TableCell className="text-xs font-medium">{e.scheme}</TableCell>
                  <TableCell className="text-right tabular-nums">{fmt(e.installed_kw, 0)}</TableCell>
                  <TableCell className="text-right font-medium tabular-nums">{fmt(e.peak_run_kw, 0)}</TableCell>
                  <TableCell className="text-right font-medium tabular-nums">{fmt(e.cont_ups_kw, 0)}</TableCell>
                  <TableCell className="text-right font-medium tabular-nums">{fmt(e.tx_kva, 0)}</TableCell>
                  <TableCell className="min-w-[260px] text-[11px] text-muted-foreground">{e.note}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
