"use client";

import { BookOpen, CircleHelp, Lightbulb, ListChecks, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const STEPS = [
  { title: "1 · 选项目预设", desc: "顶部「示例预设」里选一个最接近你项目的模板（华中 20MW / 华南 51MW），或直接改项目名称。" },
  { title: "2 · 填机房负荷", desc: "在「项目与负荷」里填每个机房的面积、机柜功率/台数/液冷比，右侧会自动算出风冷需冷与 CDU 需冷。" },
  { title: "3 · 选气象与负载率", desc: "顶部选城市 TMY 气象，拖 IT 负载率滑块（30%~100%），选冷备/热备运行方式。" },
  { title: "4 · 调冷源参数", desc: "在「冷源配置」里切换 6 个方案，改水温工况、塔型、液冷侧型式；每个方案都有实时 KPI 与设备清单。" },
  { title: "5 · 看对比与逐时", desc: "「方案对比」看 6 个方案的 PUE/WUE/CAPEX/TCO/水耗碳排；「8760逐时与月度」看运行模式分布、新风恒湿、月度明细与逐时曲线。" },
  { title: "6 · 总工复核与提资", desc: "「总工复核与提资」看板换汇总、主干管径、冬季防冻与结露校核、提结构/提电气清单及总工评审结论。" },
  { title: "7 · 导出 Excel", desc: "右上角可一键导出「六方案比选报表（9 页）」或「V4 全耦合公式版（17 页，含 8760h 原生公式，约 30 秒）」。", },
];

const GLOSSARY: [string, string][] = [
  ["PUE", "总耗电 ÷ IT 耗电。越接近 1 越好；本工具给出全年加权值与逐时最高/最低值。"],
  ["CLF", "制冷因子 = 制冷系统耗电 ÷ IT 耗电。"],
  ["WUE", "水利用效率 = 原水耗量 ÷ IT 耗电（L/kWh）。原水 WUE 含冷却塔补水与加湿/喷淋。"],
  ["冷备 N 台满载", "备用设备不运行，主用设备按负载率满载/部分负载运行。"],
  ["热备 N+M 全开均载", "主用 + 备用全部开启，均摊负荷，单台负载率 = N/(N+M)。"],
  ["当量满负荷小时数", "把全年冷量折算成「满负荷运行多少小时」，方案阶段常用；本工具的 8760h 可反算校验它。"],
  ["TMY 典型气象年", "由多年实测挑出的 12 个代表月拼成的 8760 小时气象序列，用于年度能耗估算。"],
];

const FAQ: [string, string][] = [
  ["为什么 PUE 比咨询报告低？", "COP 曲线为行业典型参考值，且本模型按逐时能量平衡简化（无围护热惰性、IT 恒定）。正式可研请以厂家选型单与设计院计算书复核。"],
  ["改了参数多久重算？", "停止输入约 0.9 秒后自动重算；也可以点右上角「重新计算」。"],
  ["配置会丢吗？", "不会上传服务器；配置只保存在本机浏览器 localStorage（按账号登录后使用，但配置不上云）。换浏览器/清缓存后用「保存配置 / 载入配置」JSON 迁移。"],
  ["能导入自己的气象吗？", "可以，顶部「上传8760表」支持 .xlsx/.xlsm（中国气象局逐时气象参数表、或本平台导出的 01_气象参数表）与 9 列 .csv（日期,时刻,序号,干球,相对湿度,含湿量,湿球,露点,焓值），需满 8760 行。"],
  ["Excel 导出和网页结果一致吗？", "「六方案比选报表」约 0.3 秒，数值与网页一致；「V4 全耦合公式版」17 页含原生公式母版，首次打开由 Excel 重算约 30 秒，与网页 17 点曲线已对齐。"],
  ["为什么和上游 dc-hvac-v4 显示不一样？", "本工具在 design 里按同一套引擎移植并补齐了总工复核、曲线库、Excel 导出；个别版面/图表配色按 design 组件风格重排，数值口径一致。"],
];

export default function GuideTab() {
  return (
    <div className="space-y-4">
      <Card size="sm">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base"><BookOpen className="size-4" />5 分钟上手</CardTitle>
          <CardDescription className="text-xs">第一次用就按这 5 步走；每一步对应的标签页见括号。</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {STEPS.map((s) => (
            <div key={s.title} className="rounded-lg border p-3">
              <div className="text-sm font-medium">{s.title}</div>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{s.desc}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card size="sm">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base"><Lightbulb className="size-4" />名词解释</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2 sm:grid-cols-2">
          {GLOSSARY.map(([k, v]) => (
            <div key={k} className="flex gap-2 text-xs">
              <Badge variant="secondary" className="h-auto shrink-0 py-0.5">{k}</Badge>
              <span className="leading-relaxed text-muted-foreground">{v}</span>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card size="sm">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base"><CircleHelp className="size-4" />常见问题</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {FAQ.map(([q, a]) => (
            <div key={q}>
              <div className="text-sm font-medium">{q}</div>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{a}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card size="sm">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base"><ListChecks className="size-4" />六套冷源怎么选</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th className="py-1.5 pr-2">方案</th><th className="py-1.5 pr-2">适合场景</th><th className="py-1.5">关键取舍</th>
              </tr>
            </thead>
            <tbody className="align-top">
              {[
                ["1 风液同源 / 水冷DX", "风冷为主、液冷为辅，全年可湿塔", "初投资低；耗水较高，依赖塔水质"],
                ["2 离心冷机 + 板换 + 塔", "中大冷量、需要自然冷", "能效高；系统复杂、板换端差敏感"],
                ["3 风冷冷机 + 冷却塔", "缺水地区、液冷侧可干冷", "省水；风冷主机 EER 受干球影响大"],
                ["4 氟泵多联", "风冷机柜、分期建设", "模块化、无冷冻水；多联 COP 曲线依赖厂家"],
                ["5 一拖一 SHU 氟泵", "风冷机柜、高显热比", "一拖一独立回路；台数多、占地大"],
                ["6 间接蒸发冷 IEC", "干燥/温和气候、全年自然冷", "WUE 低；湿球温度与水质决定补冷时长"],
              ].map(([a, b, c]) => (
                <tr key={a} className="border-b last:border-0">
                  <td className="py-1.5 pr-2 font-medium whitespace-nowrap">{a}</td>
                  <td className="py-1.5 pr-2 text-muted-foreground">{b}</td>
                  <td className="py-1.5 text-muted-foreground">{c}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Card size="sm">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base"><ShieldCheck className="size-4" />数据与免责声明</CardTitle>
        </CardHeader>
        <CardContent className="space-y-1 text-xs leading-relaxed text-muted-foreground">
          <p>· 内置冷机/氟泵/间接蒸发冷性能曲线与气象示例均为匿名化的行业典型参考值，不代表任何具体厂家承诺或商业排名。</p>
          <p>· 本工具用于方案前期估算与技术交流；施工图设计、招标、商务报价请以正规设计院计算书及设备厂家盖章选型单为准。</p>
          <p>· 本程序为 design 专业计算程序之一；当前版本不向 design 回写计算结果，仅提供单一 manifest 连接接口。</p>
        </CardContent>
      </Card>
    </div>
  );
}
