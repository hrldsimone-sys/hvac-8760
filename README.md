# hvac-8760 · 数据中心暖通 8760h 全耦合计算（Web 版）

面向数据中心 / 智算中心暖通工程师的网页计算工具：**逐层风/液机柜负荷校核 → 六大冷源 8760 小时逐时耦合仿真 → 总工深化校核与跨专业提资 → 一键导出 Excel 报表**。

本项目是 [dc-hvac-v4](https://github.com/LEONLAI0926/dc-hvac-v4)（MIT）计算内核的 Web 移植版：
后端引擎、Excel 报表模块、COP 曲线库与气象预设全部沿用上游；前端按 [HVAC-Designer design 主程序] 的组件与鉴权约定重写，作为 design「专业计算程序」里的一个独立工具运行。

> ⚠️ 数据与工程免责声明：内置冷机 / 氟泵 / 间接蒸发冷性能曲线与气象示例均为匿名化行业典型参考值，不代表任何具体厂家承诺或商业排名，不构成施工图设计、招标或商务报价依据；正式设计请以正规设计院计算书及厂家盖章选型单为准。

---

## 功能一览

| 模块 | 内容 |
|---|---|
| ① 项目与负荷 | 表一 机房逐房间负荷与风冷末端/CDU 校核（含「一键按满足校核配齐所有末端」）；表二 配电房/电池室发热量与末端校核；表三 全局参数（冷备/热备、配电间耦合策略、PLF/OLF 快速与精细分项、电价水价碳排等） |
| ② 冷源配置 | 方案 1~6 架构/水温/塔型/板换端差配置；实时 KPI；动态 COP/EER 曲线；同工况机型 PK（S4 五机型 / S5 四机型冷热备）；板式换热器一/二次侧温度与热工选型表；主设备与水处理 BOM（含国标电机功率匹配） |
| ③ 方案对比 | 六方案 KPI 比选矩阵；PUE 横向对比；主选方案 PUE 8 项能耗拆解（含合计行与贡献横条）；全生命周期 TCO 构成与水耗/碳排核算表；月度 PUE/WUE；合规判定 |
| ④ 8760 逐时与月度 | 全年运行模式小时数分布（自然冷/混合/机械）；07 新风预处理与恒湿机全年指标；1~12 月六方案月度气象与 PUE 明细；逐时 PUE / 总功率曲线 |
| ⑤ 总工复核与提资 | 总工评审结论与 PUE/WUE 合规判定；板换汇总；双环路主干管径（流速/比摩阻/水容量）；冬季乙二醇防冻与机房露点防结露校核；提结构（占地/屋面荷载/水池）；提电气（装机/峰值/UPS 连续供冷/变压器） |
| ⑥ 实测曲线库 | 水冷冷机 COP 库、风冷冷机 EER 库、多联氟泵 7 档曲线、DX 双冷源 17 点实测曲线、SHU 四机型矩阵、IEC/AHU 三工况参数表 |
| 导出 | 「六方案比选报表（9 页，~1s）」与「V4 全耦合公式版（17 页含原生 8760h 公式，~30-60s）」两种 Excel 导出 |
| 气象 | 内置 6 城 TMY 预设；支持上传 `.xlsx/.xlsm`（中国气象局逐时气象参数表 / 01_气象参数表）与 9 列 `.csv` |

六大冷源：① 风液同源 / 冷却塔 + 水冷 DX 双冷源；② 离心/磁悬浮冷机 + 板换 + 冷却塔；③ 风冷冷机 + 液冷冷塔；④ 风冷氟泵磁悬浮多联；⑤ 一拖一风冷氟泵（SHU）；⑥ 间接蒸发冷却（IEC/AHU）。

---

## 目录结构

```
backend/Calculationtools/hvac_8760/
  engine.py        六大冷源 8760h 逐时耦合引擎（移植自上游）
  chief_eng.py     总工复核：板换/水力/防冻结露/结构/电气提资
  cop_v4.py        COP 曲线库查表（17 点 DX / SHU 矩阵 / 多联 / IEC）
  presets.py       示例项目预设（华中 20MW / 华南 51MW）
  router.py        FastAPI APIRouter（/api/v2/calculation-tools/hvac-8760）
  excel/           Excel 报表模块（exporter + v3_sheets_core/8760/dashboard/styles，移植自上游）
  data/            cop_library_v4.json · weather_presets.json
frontend/src/
  app/workspace/engineering-calculation/hvac-8760/
    page.tsx       工具主页（7 个页签 + 导出/上传/预设总控）
    components/    LoadsTab / SchemesTab / CompareTab / HourlyTab / ChiefTab / CopDbTab / GuideTab / LineChart
  services/api/hvac-8760.ts    API 服务层（design 的 v2Api，JWT 注入）
```

## 合入 design 主程序

1. 后端：把 `backend/Calculationtools/hvac_8760/` 拷到 design 的 `Calculationtools/hvac_8760/`；在 `backend/app/__init__.py` 注册：
   ```python
   from Calculationtools.hvac_8760.router import router as hvac_8760_router
   app.include_router(hvac_8760_router)
   ```
2. 前端：把 `frontend/src/app/workspace/engineering-calculation/hvac-8760/` 与 `frontend/src/services/api/hvac-8760.ts` 拷到 design 前端同路径；在 `engineering-calculation/page.tsx` 的 `TOOLS` 数组加一张卡片（`code: "hvac-8760"`）。
3. 依赖：后端 `openpyxl>=3.1.5`、`python-multipart`（导出与上传）。**本工具免登录**（纯计算器，不写库、无用户数据）：后端路由不挂鉴权（manifest `auth: none`），前端用同源 fetch 打 `/api/v2/...`；若放在 design 的登录态工作台内，还需在 `frontend/src/app/workspace/layout.tsx` 的免登录白名单里放行该路径。

## HTTP 接口（前缀 `/api/v2/calculation-tools/hvac-8760`，免登录）

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/manifest` | 能力清单（code/version/auth/entry_url） |
| GET | `/defaults?preset=loudi_48\|loudi_78\|dongguan` | 预设配置 + 气象列表 + 首次计算结果 |
| GET | `/weathers` | 气象列表（内置 + 已上传） |
| POST | `/calculate` | 传配置 JSON → 六方案结果（loads/fresh_air/schemes/chief_review/cop_db） |
| POST | `/hourly?scheme=s1..s6` | 传配置 JSON → 该方案 8760 点逐时 PUE/功率/水耗/COP |
| POST | `/export?mode=quick\|full` | 传配置 JSON → 下载 xlsx（quick 9 页 / full 17 页） |
| POST | `/weathers/upload` | multipart 上传 8760h 气象表（xlsx/xlsm/csv） |

## 数据与致谢

- 计算模型、Excel 模板、COP 库与气象数据来自 [LEONLAI0926/dc-hvac-v4](https://github.com/LEONLAI0926/dc-hvac-v4)（MIT License）。
- 本仓库代码同样以 MIT License 发布，见 [LICENSE](LICENSE)。
