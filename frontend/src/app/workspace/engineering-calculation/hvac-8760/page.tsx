"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Calculator, Download, FileSpreadsheet, RefreshCw, Upload, BookOpen, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  calculate,
  exportExcel,
  fetchDefaults,
  uploadWeather,
  type Config,
  type Result,
  type WeatherMeta,
} from "@/services/api/hvac-8760";
import LoadsTab from "./components/LoadsTab";
import SchemesTab from "./components/SchemesTab";
import CompareTab from "./components/CompareTab";
import HourlyTab from "./components/HourlyTab";
import ChiefTab from "./components/ChiefTab";
import CopDbTab from "./components/CopDbTab";
import GuideTab from "./components/GuideTab";

const STORAGE_KEY = "hvac8760_config_v1";
const PRESETS = [
  { id: "loudi_48", label: "华中 20MW（6层×48柜液冷）" },
  { id: "loudi_78", label: "华中 20MW（6层×78柜液冷）" },
  { id: "dongguan", label: "华南 51MW（东莞）" },
];

export default function Hvac8760Page() {
  const [cfg, setCfg] = useState<Config | null>(null);
  const [res, setRes] = useState<Result | null>(null);
  const [weatherList, setWeatherList] = useState<WeatherMeta[]>([]);
  const [tab, setTab] = useState("loads");
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [preset, setPreset] = useState("loudi_48");
  const [exporting, setExporting] = useState<"quick" | "full" | null>(null);
  const [uploading, setUploading] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const weatherFileRef = useRef<HTMLInputElement | null>(null);

  const runCalc = useCallback(async (c: Config) => {
    setBusy(true);
    setError(null);
    try {
      const out = await calculate(c);
      setRes(out.result);
      setDirty(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }, []);

  // 首次加载：默认预设 + 本地草稿（草稿优先，并立即重算）
  useEffect(() => {
    let alive = true;
    (async () => {
      setBusy(true);
      try {
        const d = await fetchDefaults("loudi_48");
        if (!alive) return;
        setWeatherList(d.weather_list);
        let c = d.config;
        let hasDraft = false;
        try {
          const raw = window.localStorage.getItem(STORAGE_KEY);
          if (raw) {
            const s = JSON.parse(raw) as Partial<Config>;
            if (s && Array.isArray(s.rooms) && s.rooms.length > 0) {
              c = { ...c, ...s } as Config;
              hasDraft = true;
            }
          }
        } catch {
          /* 草稿损坏则忽略 */
        }
        setCfg(c);
        if (hasDraft) {
          await runCalc(c);
        } else {
          setRes(d.result);
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        if (alive) setBusy(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [runCalc]);

  // 配置变更 → 0.9s 防抖重算 + 写本地草稿
  useEffect(() => {
    if (!cfg || !dirty) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
    } catch {
      /* 存储满等异常忽略 */
    }
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void runCalc(cfg), 900);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [cfg, dirty, runCalc]);

  const update = useCallback((patch: Partial<Config>) => {
    setCfg((prev) => (prev ? { ...prev, ...patch } : prev));
    setDirty(true);
  }, []);

  const loadPreset = useCallback(
    async (id: string) => {
      setBusy(true);
      setError(null);
      try {
        const d = await fetchDefaults(id);
        setWeatherList(d.weather_list);
        setCfg(d.config);
        setRes(d.result);
        setDirty(false);
        setPreset(id);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setBusy(false);
      }
    },
    [],
  );

  const saveJson = () => {
    if (!cfg) return;
    const blob = new Blob([JSON.stringify(cfg, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${(cfg.project_name || "hvac8760").replace(/[\\/:*?"<>|]/g, "_")}_配置.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };

  const loadJson = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text()) as Config;
      if (!parsed || !Array.isArray(parsed.rooms)) throw new Error("不是有效的项目配置 JSON");
      setCfg(parsed);
      setDirty(true);
      await runCalc(parsed);
    } catch (e) {
      setError(e instanceof Error ? e.message : "配置 JSON 解析失败");
    }
  };

  /** 上传 8760h 气象表（.xlsx/.xlsm/.csv），成功后切换到自定义气象并重算 */
  const uploadWeatherFile = async (file: File) => {
    if (!cfg) return;
    setUploading(true);
    setError(null);
    setNotice(null);
    try {
      const cur = weatherList.find((w) => w.id === cfg.weather_id);
      const out = await uploadWeather(file, "自定义城市", cur?.altitude ?? 15);
      setWeatherList(out.weather_list);
      update({ weather_id: out.weather_id });
      setNotice(`气象表已导入：${out.weather_list.find((w) => w.id === out.weather_id)?.name ?? out.weather_id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setUploading(false);
    }
  };

  /** 导出 Excel：quick = 9 页六方案比选报表；full = 17 页全耦合公式版 */
  const doExport = async (mode: "quick" | "full") => {
    if (!cfg) return;
    setExporting(mode);
    setError(null);
    setNotice(null);
    try {
      const { blob, filename } = await exportExcel(cfg, mode);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      setNotice(`已导出：${filename}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setExporting(null);
    }
  };

  if (!cfg || !res) {
    return (
      <div className="mx-auto max-w-5xl p-6">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          {error ? `加载失败：${error}` : "正在加载 8760h 计算引擎与气象数据…"}
        </div>
      </div>
    );
  }

  const sum = res.loads.summary;

  return (
    <div className="mx-auto max-w-7xl space-y-4 p-4 sm:p-6">
      {/* 标题区 */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight sm:text-2xl">
            <Calculator className="size-5 text-primary sm:size-6" />
            数据中心暖通 8760h 计算
            <Badge variant="secondary">v1.0</Badge>
          </h1>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            逐层负荷校核 + 六大冷源 8760h 逐时耦合（PUE / WUE / CLF / 水耗 / 投资 / 总工提资）· design 专业计算程序
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={sum.all_ok ? "default" : "destructive"}>{sum.status_text}</Badge>
          <Button size="sm" onClick={() => void runCalc(cfg)} disabled={busy}>
            {busy ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />}
            重新计算
          </Button>
          <Button size="sm" variant="outline" onClick={() => void doExport("quick")} disabled={exporting !== null}>
            {exporting === "quick" ? <Loader2 className="size-3.5 animate-spin" /> : <FileSpreadsheet className="size-3.5" />}
            导出六方案比选报表 (.xlsx)
          </Button>
          <Button size="sm" variant="outline" onClick={() => void doExport("full")} disabled={exporting !== null}>
            {exporting === "full" ? <Loader2 className="size-3.5 animate-spin" /> : <FileSpreadsheet className="size-3.5" />}
            导出 V4 全耦合公式版 (.xlsx)
          </Button>
        </div>
      </div>

      {/* 总控条 */}
      <Card size="sm">
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="space-y-1 lg:col-span-2">
            <Label htmlFor="projectName" className="text-xs">项目名称</Label>
            <Input
              id="projectName"
              value={cfg.project_name}
              onChange={(e) => update({ project_name: e.target.value })}
              className="h-8"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="preset" className="text-xs">示例预设</Label>
            <select
              id="preset"
              value={preset}
              onChange={(e) => void loadPreset(e.target.value)}
              className="h-8 w-full rounded-lg border bg-background px-2 text-sm"
            >
              {PRESETS.map((p) => (
                <option key={p.id} value={p.id}>{p.label}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="weather" className="text-xs">城市气象（TMY 8760h）</Label>
            <select
              id="weather"
              value={cfg.weather_id}
              onChange={(e) => update({ weather_id: e.target.value })}
              className="h-8 w-full rounded-lg border bg-background px-2 text-sm"
            >
              {weatherList.map((w) => (
                <option key={w.id} value={w.id}>{w.name}（{w.altitude}m）</option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="lr" className="text-xs">
              IT 负载率 {Math.round(cfg.params.it_load_ratio * 100)}%
            </Label>
            <input
              id="lr"
              type="range"
              min={30}
              max={100}
              step={5}
              value={Math.round(cfg.params.it_load_ratio * 100)}
              onChange={(e) =>
                update({ params: { ...cfg.params, it_load_ratio: Number(e.target.value) / 100 } })
              }
              className="w-full accent-primary"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">自定义气象表</Label>
            <Button
              size="sm"
              variant="outline"
              className="h-8 w-full"
              onClick={() => weatherFileRef.current?.click()}
              disabled={uploading}
            >
              {uploading ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
              上传8760表 (.xlsx/.csv)
            </Button>
            <input
              ref={weatherFileRef}
              type="file"
              accept=".xlsx,.xlsm,.csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void uploadWeatherFile(f);
                e.target.value = "";
              }}
            />
          </div>
        </CardContent>
      </Card>

      {error && (
        <Alert variant="destructive">
          <AlertTitle>计算出错</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {notice && !error && (
        <Alert>
          <AlertTitle>提示</AlertTitle>
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      )}

      {/* 主标签页 */}
      <Tabs value={tab} onValueChange={setTab}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <TabsList className="flex-wrap">
            <TabsTrigger value="loads">① 项目与负荷</TabsTrigger>
            <TabsTrigger value="schemes">② 冷源配置</TabsTrigger>
            <TabsTrigger value="compare">③ 方案对比</TabsTrigger>
            <TabsTrigger value="hourly">④ 8760逐时与月度</TabsTrigger>
            <TabsTrigger value="chief">⑤ 总工复核与提资</TabsTrigger>
            <TabsTrigger value="copdb">⑥ 实测曲线库</TabsTrigger>
            <TabsTrigger value="guide"><BookOpen className="size-3.5" />新手引导</TabsTrigger>
          </TabsList>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={saveJson}><Download className="size-3.5" />保存配置</Button>
            <Button size="sm" variant="outline" onClick={() => fileRef.current?.click()}><Upload className="size-3.5" />载入配置</Button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void loadJson(f);
                e.target.value = "";
              }}
            />
          </div>
        </div>

        <TabsContent value="loads" className="mt-3">
          <LoadsTab cfg={cfg} res={res} onChange={update} />
        </TabsContent>
        <TabsContent value="schemes" className="mt-3">
          <SchemesTab cfg={cfg} res={res} onChange={update} />
        </TabsContent>
        <TabsContent value="compare" className="mt-3">
          <CompareTab res={res} cfg={cfg} />
        </TabsContent>
        <TabsContent value="hourly" className="mt-3">
          <HourlyTab cfg={cfg} res={res} />
        </TabsContent>
        <TabsContent value="chief" className="mt-3">
          <ChiefTab res={res} />
        </TabsContent>
        <TabsContent value="copdb" className="mt-3">
          <CopDbTab res={res} />
        </TabsContent>
        <TabsContent value="guide" className="mt-3">
          <GuideTab />
        </TabsContent>
      </Tabs>

      <p className="text-center text-[11px] text-muted-foreground">
        计算引擎 v1.0 · 基于 dc-hvac-v4 开源计算平台（MIT）移植 · 结果用于方案前期估算，正式设计请以设计院计算书与厂家选型单为准
      </p>
    </div>
  );
}
