"use client";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Result } from "@/services/api/hvac-8760";

const fmt = (v: number, d = 0) => v.toLocaleString("zh-CN", { minimumFractionDigits: d, maximumFractionDigits: d });

interface WcRow { type: string; temp: string; dt: number; cops: number[]; pl_boost: number; source: string; }
interface AcRow { type: string; temp: string; fc_dt: number; eers: number[]; source: string; }
interface VrfRow { tier: string; range: string; c100: number; c75: number; c50: number; spray_boost: number; spray_kgh: number; mode: string; source: string; }
interface ShuVendor { unit_cap_kw?: number; temps: number[]; load_pcts: number[]; cop_by_load: Record<string, number[]>; source: string; }
interface IecProfile { cap_kw: number; in_fan_kw: number; pump_kw: number; dry_tdb_max: number; wet_tdb_min?: number; dx_twb_min: number; }
interface IecAhu { unit_cap_kw?: number; source: string; profiles: Record<string, IecProfile>; }

/** 12 实测冷机 / 氟泵 / IEC 曲线库（六张表，全部来自接口 cop_db） */
export default function CopDbTab({ res }: { res: Result }) {
  const db = res.cop_db as unknown as {
    water_cooled: WcRow[];
    air_cooled: AcRow[];
    vrf: VrfRow[];
    dx_dual: { temps: number[]; cops: number[]; source?: string };
    shu_vendors: Record<string, ShuVendor>;
    iec_ahu: IecAhu;
  };

  const sampleTs = [5, 10, 15, 20, 25, 30, 35, 40];

  return (
    <div className="space-y-4">
      {/* 一、水冷冷机 COP 库 */}
      <Card size="sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">一、水冷离心式 / 磁悬浮 / 高温水冷水机组典型多工况 COP 数据库（行业典型水冷离心/磁悬浮基准曲线）</CardTitle>
          <CardDescription className="text-xs">支持按 data/cop_library_v4.json 替换为本地厂家曲线</CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>冷机类型</TableHead><TableHead>冷冻水温</TableHead><TableHead className="text-right">供/回温差</TableHead>
                <TableHead className="text-right">CEFT≤18℃</TableHead><TableHead className="text-right">18~21℃</TableHead><TableHead className="text-right">21~24℃</TableHead>
                <TableHead className="text-right">24~27℃</TableHead><TableHead className="text-right">27~30℃</TableHead><TableHead className="text-right">32℃满载</TableHead>
                <TableHead className="text-right">部分负载增益</TableHead><TableHead>典型曲线参考说明</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {db.water_cooled.map((r, i) => (
                <TableRow key={i}>
                  <TableCell className="text-xs font-medium">{r.type}</TableCell>
                  <TableCell><Badge variant="secondary" className="text-[10px]">{r.temp}</Badge></TableCell>
                  <TableCell className="text-right tabular-nums">{r.dt.toFixed(1)}℃</TableCell>
                  {r.cops.map((v, k) => <TableCell key={k} className="text-right tabular-nums">{v.toFixed(2)}</TableCell>)}
                  <TableCell className="text-right tabular-nums">{r.pl_boost.toFixed(2)}×</TableCell>
                  <TableCell className="min-w-[220px] text-[11px] text-muted-foreground">{r.source}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* 二、风冷冷机 EER 库 */}
      <Card size="sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">二、风冷磁悬浮 / 风冷自然冷螺杆机组典型多工况 EER 数据库（行业风冷磁悬浮基准 等）</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>风冷冷机类型</TableHead><TableHead>冷冻水温</TableHead><TableHead className="text-right">自然冷温差</TableHead>
                <TableHead className="text-right">Tdb≤10℃</TableHead><TableHead className="text-right">10~15℃</TableHead><TableHead className="text-right">15~20℃</TableHead>
                <TableHead className="text-right">20~25℃</TableHead><TableHead className="text-right">25~30℃</TableHead><TableHead className="text-right">35℃满载</TableHead>
                <TableHead>典型曲线参考说明</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {db.air_cooled.map((r, i) => (
                <TableRow key={i}>
                  <TableCell className="text-xs font-medium">{r.type}</TableCell>
                  <TableCell><Badge variant="secondary" className="text-[10px]">{r.temp}</Badge></TableCell>
                  <TableCell className="text-right tabular-nums">{r.fc_dt.toFixed(1)}℃</TableCell>
                  {r.eers.map((v, k) => <TableCell key={k} className="text-right tabular-nums">{v.toFixed(2)}</TableCell>)}
                  <TableCell className="min-w-[220px] text-[11px] text-muted-foreground">{r.source}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* 三、多联氟泵 7 档 COP 曲线 */}
      <Card size="sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">三、风冷氟泵磁悬浮多联系统（典型磁悬浮多联 450kW + 室内风墙）多负载率 COP 曲线</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>档位</TableHead><TableHead>室外干球区间</TableHead>
                <TableHead className="text-right">100%负载主机COP</TableHead><TableHead className="text-right">75%负载主机COP</TableHead><TableHead className="text-right">50%负载主机COP</TableHead>
                <TableHead className="text-right">喷淋增效比</TableHead><TableHead className="text-right">喷淋耗水kg/h</TableHead>
                <TableHead>运行模式</TableHead><TableHead>数据来源</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {db.vrf.map((r, i) => (
                <TableRow key={i}>
                  <TableCell className="text-center text-xs font-medium">{r.tier}</TableCell>
                  <TableCell className="text-center text-xs">{r.range}</TableCell>
                  <TableCell className="text-right font-medium tabular-nums">{r.c100.toFixed(2)}</TableCell>
                  <TableCell className="text-right tabular-nums">{r.c75.toFixed(2)}</TableCell>
                  <TableCell className="text-right tabular-nums">{r.c50.toFixed(2)}</TableCell>
                  <TableCell className="text-right tabular-nums">{r.spray_boost.toFixed(2)}×</TableCell>
                  <TableCell className="text-right tabular-nums">{fmt(r.spray_kgh, 0)}</TableCell>
                  <TableCell className="text-xs">{r.mode}</TableCell>
                  <TableCell className="min-w-[200px] text-[11px] text-muted-foreground">{r.source}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* 四、DX 双冷源 17 点曲线 */}
      <Card size="sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">四、水冷 DX 双冷源（250kW，含压机+风机）17 点水进温实测 COP 曲线（17~33℃）</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>进水温度(℃)</TableHead>
                {db.dx_dual.temps.map((t) => <TableHead key={t} className="text-center">{t}℃</TableHead>)}
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell className="text-xs font-medium">实测整机COP</TableCell>
                {db.dx_dual.cops.map((c, i) => <TableCell key={i} className="text-center font-medium tabular-nums">{c.toFixed(2)}</TableCell>)}
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* 五、SHU 4 机型矩阵 */}
      <Card size="sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">五、一拖一风冷氟泵（SHU 200kW）四组参考机型多温度/多负荷率 COP 对照表（参考机型A/B/C/D）</CardTitle>
          <CardDescription className="text-xs">取 100% 冷备与 80% 热备两档，按 5~40℃ 抽样展示（完整矩阵为 44 温度档 × 11 负荷率）</CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>参考机型</TableHead><TableHead>负荷率</TableHead>
                {sampleTs.map((t) => <TableHead key={t} className="text-right">{t}℃</TableHead>)}
                <TableHead>典型曲线参考说明</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {Object.entries(db.shu_vendors).flatMap(([vn, vd]) =>
                ["100", "80"].map((lp) => {
                  const arr = vd.cop_by_load[lp];
                  if (!arr) return null;
                  return (
                    <TableRow key={`${vn}-${lp}`}>
                      <TableCell className="text-xs font-medium">{vn}</TableCell>
                      <TableCell><Badge variant={lp === "80" ? "default" : "secondary"} className="text-[10px]">{lp === "100" ? "100%冷备" : "80%热备"}</Badge></TableCell>
                      {sampleTs.map((t) => {
                        const idx = vd.temps.indexOf(t);
                        return <TableCell key={t} className="text-right tabular-nums">{idx >= 0 ? arr[idx].toFixed(2) : "-"}</TableCell>;
                      })}
                      <TableCell className="min-w-[200px] text-[11px] text-muted-foreground">{vd.source}</TableCell>
                    </TableRow>
                  );
                }),
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* 六、IEC/AHU */}
      <Card size="sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">六、间接蒸发冷却机组（IEC/AHU 250kW）干/湿/DX 三工况与冷备/热备实测参数表</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>运行模式</TableHead><TableHead className="text-right">单台冷量kW</TableHead><TableHead className="text-right">内风机kW</TableHead>
                <TableHead className="text-right">喷淋泵kW</TableHead><TableHead className="text-right">干→湿切换干球</TableHead><TableHead className="text-right">湿→DX切换湿球</TableHead>
                <TableHead className="text-right">干冷5℃ EER</TableHead><TableHead className="text-right">湿冷14℃ EER</TableHead><TableHead className="text-right">湿+DX25℃ EER</TableHead>
                <TableHead>典型曲线参考说明</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {([
                ["100% 冷备运行 (250kW)", db.iec_ahu.profiles["100"], "11.5", "10.5", "4.0"],
                ["80% 热备均载 (200kW)", db.iec_ahu.profiles["80"], "13.9", "12.5", "5.3"],
              ] as [string, IecProfile | undefined, string, string, string][]).map(([lbl, pr, e1, e2, e3]) => pr && (
                <TableRow key={lbl}>
                  <TableCell className="text-xs font-medium">{lbl}</TableCell>
                  <TableCell className="text-right tabular-nums">{pr.cap_kw}</TableCell>
                  <TableCell className="text-right tabular-nums">{pr.in_fan_kw}</TableCell>
                  <TableCell className="text-right tabular-nums">{pr.pump_kw}</TableCell>
                  <TableCell className="text-right tabular-nums">{pr.dry_tdb_max}℃</TableCell>
                  <TableCell className="text-right tabular-nums">{pr.dx_twb_min}℃</TableCell>
                  <TableCell className="text-right tabular-nums">{e1}</TableCell>
                  <TableCell className="text-right tabular-nums">{e2}</TableCell>
                  <TableCell className="text-right tabular-nums">{e3}</TableCell>
                  <TableCell className="min-w-[200px] text-[11px] text-muted-foreground">{db.iec_ahu.source}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
