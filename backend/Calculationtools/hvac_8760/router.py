"""hvac-8760 计算程序 —— design 合入用 APIRouter（与独立部署版 main.py 同一套逻辑）。

★ 2026-12-25 合入 design 时对齐主程序约定：
- S-H15：路由级挂 get_current_active_user 鉴权（主程序所有 calculation-tools 均鉴权）；
- S-H16：参数/业务校验错误 → 400 中文提示；未预期异常记日志 → 500，不透传 str(e)。
★ 2026-12-26 补齐与上游 dc-hvac-v4 对齐的能力：
- 气象上传支持 .xlsx/.xlsm（CMA 逐时气象参数表 / 01_气象参数表 / 任意 9 列工作表）与 .csv；
- 新增 POST /export?mode=quick|full（移植原版 exporter：9 页比选报表 / 17 页全耦合公式版）。
"""
from __future__ import annotations

import csv
import io
import logging
import uuid
from urllib.parse import quote

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from fastapi.responses import StreamingResponse

from app.core.security import get_current_active_user

from . import engine as eng
from .excel import exporter as xls
from .presets import get_preset

logger = logging.getLogger("calculationtools.hvac_8760")

APP_VERSION = "1.0.0"
CODE = "hvac-8760"
API_BASE = f"/api/v2/calculation-tools/{CODE}"
MAX_UPLOAD_BYTES = 10 * 1024 * 1024
MAX_CUSTOM_WEATHERS = 16

router = APIRouter(prefix=API_BASE, tags=["calculation-tools"], dependencies=[Depends(get_current_active_user)])

_CUSTOM_WEATHERS: dict = {}


def _sanitize_label(value, limit: int = 40) -> str:
    bad = set('<>"&') | {chr(39), chr(96)}
    txt = "".join(ch for ch in str(value) if ch.isprintable() and ch not in bad)
    return txt.strip()[:limit] or "自定义城市"


def _resolve_weather(weather_id: str) -> dict:
    if weather_id in _CUSTOM_WEATHERS:
        return _CUSTOM_WEATHERS[weather_id]
    presets = eng.load_weather_presets()
    return presets.get(weather_id, presets["dongguan"])


def _weather_list() -> list:
    out = []
    for k, v in eng.load_weather_presets().items():
        out.append({"id": k, "name": v["name"], "altitude": v["altitude"], "max_tdb": round(max(v["tdb"]), 1),
                    "min_tdb": round(min(v["tdb"]), 1), "max_twb": round(max(v["twb"]), 1), "is_custom": False})
    for k, v in _CUSTOM_WEATHERS.items():
        out.append({"id": k, "name": v["name"], "altitude": v["altitude"], "max_tdb": round(max(v["tdb"]), 1),
                    "min_tdb": round(min(v["tdb"]), 1), "max_twb": round(max(v["twb"]), 1), "is_custom": True})
    return out


def _merge_cfg(cfg: dict) -> dict:
    """与 run_full_simulation 相同的默认值合并（供导出器使用，保证 cfg 结构完整）。"""
    d = eng.get_default_config()
    out = {**cfg, "params": {**d["params"], **(cfg.get("params") or {})}}
    for k in ("s1", "s2", "s3", "s4", "s5", "s6"):
        out[k] = {**d[k], **(cfg.get(k) or {})}
    return out


def _run(cfg: dict, include_hourly: bool = False) -> dict:
    if not isinstance(cfg, dict):
        raise HTTPException(status_code=400, detail="请求体必须是一个 JSON 对象")
    w = _resolve_weather(str(cfg.get("weather_id", "dongguan")))
    try:
        return eng.run_full_simulation(cfg, w, include_hourly=include_hourly)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=f"参数校验未通过: {exc}")
    except HTTPException:
        raise
    except Exception:  # noqa: BLE001
        logger.exception("hvac_8760 计算引擎内部错误")
        raise HTTPException(status_code=500, detail="计算引擎内部错误，请联系管理员查看后端日志")


@router.get("/manifest")
def manifest():
    return {"code": CODE, "name": "数据中心暖通 8760h 计算", "version": APP_VERSION,
            "description": "逐层负荷校核 + 六大冷源 8760h 逐时耦合（PUE/WUE/CLF/水耗/投资）",
            "entry_url": "/workspace/engineering-calculation/hvac-8760", "api_base": API_BASE,
            "auth": "bearer",
            "capabilities": ["load-check", "six-cold-sources", "8760-hourly", "pue-wue-clf",
                             "chief-review", "cop-library", "excel-export-quick", "excel-export-full"],
            "result_linkage": False}


@router.get("/defaults")
def defaults(preset: str = Query(default="loudi_48")):
    cfg = get_preset(preset)
    return {"config": cfg, "weather_list": _weather_list(), "result": _run(cfg)}


@router.get("/weathers")
def weathers():
    return {"weather_list": _weather_list()}


@router.post("/calculate")
def calculate(cfg: dict):
    return {"result": _run(cfg, include_hourly=False)}


@router.post("/hourly")
def hourly(cfg: dict, scheme: str = Query(default="s1")):
    res = _run(cfg, include_hourly=True)
    sc = next((s for s in res["schemes"] if s["id"] == scheme), None)
    if sc is None:
        raise HTTPException(status_code=404, detail=f"未知方案: {scheme}")
    return {"scheme": scheme, "dates": res.get("dates", []), "hours": res.get("hours", []), "hourly": sc.get("hourly"), "kpis": sc["kpis"]}


@router.post("/export")
def export_excel(cfg: dict, mode: str = Query(default="full")):
    """导出 Excel：mode=quick（9 页六方案比选报表，~0.3s）/ mode=full（17 页全耦合公式版，~30s）。"""
    if mode not in ("quick", "full"):
        raise HTTPException(status_code=400, detail="mode 只能是 quick 或 full")
    if not isinstance(cfg, dict):
        raise HTTPException(status_code=400, detail="请求体必须是一个 JSON 对象")
    merged = _merge_cfg(cfg)
    w = _resolve_weather(str(merged.get("weather_id", "dongguan")))
    res = _run(merged)
    proj = _sanitize_label(merged.get("project_name") or "数据中心暖通评估", limit=60).replace("/", "_").replace("\\", "_")
    try:
        if mode == "quick":
            data = xls.export_quick_report_excel(merged, res)
            fname = f"{proj}_六方案比选与设备清单报表V4.xlsx"
        else:
            data = xls.export_full_v3_excel(merged, w, res)
            fname = f"{proj}_V4全耦合公式版计算平台.xlsx"
    except HTTPException:
        raise
    except Exception:  # noqa: BLE001
        logger.exception("hvac_8760 Excel 导出失败")
        raise HTTPException(status_code=500, detail="Excel 导出失败，请联系管理员查看后端日志")
    encoded = quote(fname)
    headers = {
        "Content-Disposition": f"attachment; filename=\"export.xlsx\"; filename*=UTF-8''{encoded}",
        "Cache-Control": "no-store",
    }
    return StreamingResponse(
        io.BytesIO(data),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers=headers,
    )


def _read_weather_xlsx(raw: bytes, city_name: str, altitude: float):
    """解析 .xlsx/.xlsm 气象文件（对齐上游 app.py 的两种表头约定）。返回 (rows, city_name, altitude)。"""
    import openpyxl

    wb = openpyxl.load_workbook(io.BytesIO(raw), data_only=True, read_only=True)
    rows = []
    try:
        if "逐时气象参数" in wb.sheetnames:
            # 中国气象局标准 TMY 工作簿（如 株洲.xlsx）
            if "封面" in wb.sheetnames:
                ws_cov = wb["封面"]
                for rc in ws_cov.iter_rows(min_row=1, max_row=20, max_col=6, values_only=True):
                    if rc[2] and "台站名称" in str(rc[2]) and rc[3]:
                        city_name = str(rc[3])
                    if rc[2] and "拔海高度" in str(rc[2]) and rc[3] is not None:
                        altitude = round(float(rc[3]), 1)
            ws = wb["逐时气象参数"]
            for r in ws.iter_rows(min_row=4, max_row=8763, min_col=2, max_col=13, values_only=True):
                if r[3] is not None and r[8] is not None:
                    # 统一成 9 列：(date, hr, idx, tdb, rh, w, twb, tdp, h)
                    rows.append((r[0], r[1], r[2], r[3], r[4], r[5], r[8], r[9], r[11]))
        else:
            ws = wb["01_气象参数"] if "01_气象参数" in wb.sheetnames else wb.active
            if "01_气象参数" in wb.sheetnames:
                c_cell = ws["B3"].value
                a_cell = ws["D3"].value
                if c_cell:
                    city_name = str(c_cell)
                if a_cell is not None:
                    altitude = float(a_cell)
                start_r = 5
            else:
                start_r = 2
            for r in ws.iter_rows(min_row=start_r, max_col=9, values_only=True):
                if len(r) >= 9 and r[3] is not None and r[6] is not None:
                    rows.append(r[:9])
    finally:
        wb.close()
    return rows, city_name, altitude


@router.post("/weathers/upload")
async def upload_weather(file: UploadFile = File(...), city_name: str = Query(default="自定义城市"), altitude: float = Query(default=15.0)):
    raw = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(raw) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail=f"气象文件超过 {MAX_UPLOAD_BYTES // (1024 * 1024)} MB 上限")
    city_name = _sanitize_label(city_name)
    fname = (file.filename or "").lower()
    rows = []
    try:
        if fname.endswith((".xlsx", ".xlsm")):
            rows, city_name, altitude = _read_weather_xlsx(raw, city_name, altitude)
            city_name = _sanitize_label(city_name)
        elif fname.endswith(".csv"):
            text = raw.decode("utf-8-sig", errors="replace")
            for idx_r, r in enumerate(csv.reader(io.StringIO(text))):
                if idx_r == 0 or len(r) < 9:
                    continue
                try:
                    float(r[3]); rows.append(r[:9])
                except ValueError:
                    continue
        else:
            raise ValueError("仅支持 .xlsx / .xlsm / .csv 格式的 8760h 气象文件")
        if len(rows) < 8760:
            raise ValueError(f"有效气象数据仅 {len(rows)} 行，需满足 8760 小时")
        rows = rows[:8760]
        dates, hours, months, tdbs, rhs, ws_a, twbs, tdps, hs = [], [], [], [], [], [], [], [], []
        for idx_r, r in enumerate(rows):
            dt = r[0]
            if hasattr(dt, "strftime"):
                ds = dt.strftime("%Y-%m-%d")
                mo = dt.month
            else:
                ds = str(dt)[:10] if dt else "2025-01-01"
                try:
                    mo = int(ds.split("-")[1])
                except Exception:
                    mo = min(12, idx_r // 730 + 1)
            dates.append(ds); hours.append(int(float(r[1])) if r[1] is not None else (idx_r % 24)); months.append(max(1, min(12, mo)))
            tdbs.append(round(float(r[3]), 2)); rhs.append(round(float(r[4]), 2)); ws_a.append(round(float(r[5]), 2))
            twbs.append(round(float(r[6]), 2)); tdps.append(round(float(r[7]), 2)); hs.append(round(float(r[8]), 2))
        wid = f"custom_{uuid.uuid4().hex[:8]}"
        if len(_CUSTOM_WEATHERS) >= MAX_CUSTOM_WEATHERS:
            _CUSTOM_WEATHERS.pop(next(iter(_CUSTOM_WEATHERS)), None)
        _CUSTOM_WEATHERS[wid] = {"name": f"{city_name} (自定义上传)", "altitude": float(altitude), "is_measured": True,
                                 "dates": dates, "hours": hours, "months": months, "tdb": tdbs, "rh": rhs, "w": ws_a, "twb": twbs, "tdp": tdps, "h": hs}
        return {"weather_id": wid, "weather_list": _weather_list()}
    except HTTPException:
        raise
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=f"气象文件解析失败: {exc}")
    except Exception:  # noqa: BLE001
        logger.exception("hvac_8760 气象文件解析内部错误")
        raise HTTPException(status_code=400, detail="气象文件解析失败：文件格式不符合 8760h 气象表约定")
