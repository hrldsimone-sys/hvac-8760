/**
 * HVAC 8760h — API 服务层
 *
 * ★ 2026-12-25 合入 design 时对齐主程序约定（同 cold-storage.ts / hvac-source-selection.ts）：
 *   统一走 @/lib/api 的 v2Api（baseURL 已含 /api/v2，自带 JWT 注入 + 401 续期拦截器）；
 *   BASE 必须为相对路径（去 /api/v2 前缀），否则二次双前缀 404。
 */
import { v2Api } from "@/lib/api";

export const BASE = "/calculation-tools/hvac-8760";

function errMsg(e: unknown, fallback: string): Error {
  const detail = (e as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
  if (typeof detail === "string" && detail) return new Error(detail);
  return e instanceof Error ? e : new Error(fallback);
}

async function request<T>(path: string, body?: unknown): Promise<T> {
  try {
    const res = body === undefined
      ? await v2Api.get(`${BASE}${path}`)
      : await v2Api.post(`${BASE}${path}`, body);
    return res.data as T;
  } catch (e) {
    throw errMsg(e, `请求失败`);
  }
}

// ── 配置类型 ──────────────────────────────────────────────
export interface RoomCfg {
  floor: string; name: string; area: number; height: number;
  env: number; light: number; people: number;
  a_kw: number; a_n: number; a_liq: number;
  b_kw: number; b_n: number; b_liq: number;
  c_kw: number; c_n: number; c_liq: number;
  ac_type: string; ac_cap: number; ac_pwr: number; ac_m: number; ac_b: number;
  cdu_cap: number; cdu_pwr: number; cdu_m: number; cdu_b: number;
}

export interface ElecRoomCfg {
  floor: string; name: string; area: number; env: number;
  tx_kw: number; ups_kw: number; fix_kw: number;
  ac_type: string; ac_cap: number; ac_pwr: number; ac_m: number; ac_b: number;
}

export interface ParamsCfg {
  it_load_ratio: number; standby_mode: string; elec_ac_mode: string;
  plf_mode: string; plf_it_ups: number; plf_ac_ups: number; plf_batt: number; plf_tx: number; plf_line: number;
  olf_light: number; olf_power: number; plf_full: number; plf_fixed_share: number; olf_full: number;
  ach: number; fresh_flow_ratio: number; fresh_fan_pa: number; fresh_fan_eff: number;
  fresh_cool_tdb: number; fresh_cool_h: number; fresh_out_w: number; fresh_cop: number; fresh_preheat_tdb: number;
  humid_d_min: number; humid_d_max: number; humid_kw_per_kg: number; dehumid_kw_per_kg: number; humid_fan_kw: number;
  conc_n: number; tower_wt_yield: number; ro_yield: number; cond_recov: number; makeup_kwh_m3: number;
  cdu_pwr_ratio: number; elec_price: number; water_price: number; carbon_factor: number;
  tco_years: number; tes_minutes: number; tank_hours: number;
  [key: string]: number | string;
}

export interface S1Cfg { mode: string; dx_curve_mode: string; dt: number; hx_dt: number; dry_tdb: number; dry_approach: number; dry_max_tcw: number; min_tcw: number; dry_kwh_m3: number; pump_head: number; pump_eff: number; dx_fan_eer: number; dx_cop_limits: number[]; dx_cops: number[]; }
export interface S2Cfg { chiller_type: string; water_temp: string; tower_type: string; liq_mode: string; hx_dt: number; cw_dt: number; chwp_head: number; fan_eer: number; }
export interface S3Cfg { chiller_type: string; water_temp: string; liq_tower_type: string; liq_hx_dt: number; fc_eer: number; chwp_head: number; fan_eer: number; liq_dt: number; liq_dry_tdb: number; liq_pump_head: number; }
export interface S4Cfg { vendor: string; spray_mode: string; liq_tower_type: string; liq_hx_dt: number; unit_cap: number; fan_eer: number; spray_tdb: number; spray_rate: number; liq_dt: number; liq_dry_tdb: number; liq_pump_head: number; }
export interface S5Cfg { vendor: string; unit_cap: number; liq_tower_type: string; liq_hx_dt: number; liq_dt: number; liq_dry_tdb: number; liq_pump_head: number; }
export interface S6Cfg { unit_cap: number; liq_tower_type: string; liq_hx_dt: number; liq_dt: number; liq_dry_tdb: number; liq_pump_head: number; }

export interface Config {
  project_name: string; weather_id: string;
  rooms: RoomCfg[]; elec_rooms: ElecRoomCfg[]; params: ParamsCfg;
  s1: S1Cfg; s2: S2Cfg; s3: S3Cfg; s4: S4Cfg; s5: S5Cfg; s6: S6Cfg;
}

// ── 结果类型 ──────────────────────────────────────────────
export interface Kpis {
  pue: number; pue_max: number; pue_min: number; clf: number; wue_raw: number; wue_net: number;
  total_gwh: number; cooling_gwh: number; raw_water_wan_m3: number; net_water_wan_m3: number;
  wt_self_water_wan_m3: number; max_hour_water: number; max_12h_water: number; max_24h_water: number;
  max_day_water: number; tank_12h_m3: number; opex_wan: number; capex_main_wan: number; capex_wt_wan: number;
  capex_total_wan: number; tco_wan: number; carbon_t: number; avg_cop: number;
  mode_counts: Record<string, number>; awards: string[];
}

export interface EquipItem {
  idx: number; name: string; req: number; unit: string; spec: number | string; pwr: number;
  main: number; bak: number; tot: number; cap: number; price: number; capex: number;
  ok: boolean; status: string; note: string;
}

export interface Equip { items: EquipItem[]; total_pwr: number; total_cnt: number; total_capex: number; }

export interface BreakdownItem { label: string; mwh: number; avg_kw: number; share: number; pue_delta: number; }
export interface MonthlyItem { month: number; avg_tdb: number; avg_twb: number; it_mwh: number; pue: number; wue: number; total_mwh: number; raw_water_m3: number; }
export interface HxSpec { scheme: string; role: string; active: boolean; q_kw: number; main: number; bak: number; p_in: number; p_out: number; s_in: number; s_out: number; approach: number; lmtd: number; flow_p: number; flow_s: number; area_unit: number; area_total: number; dp_kpa: number; material: string; note: string; }
export interface VendorPk { vendor: string; avg_cop?: number; cop_cold?: number; pue?: number; pue_cold?: number; cop_hot?: number; pue_hot?: number; hot_delta?: number; clf?: number; active: boolean; }

export interface Scheme {
  id: string; name: string; arch: string; kpis: Kpis;
  breakdown: BreakdownItem[]; monthly: MonthlyItem[];
  cop_curve: { label: string; value: number }[];
  equip_main: Equip; equip_wt: Equip; hx_specs: HxSpec[]; vendor_pk?: VendorPk[];
}

export interface LoadSummary {
  active_rooms: number; total_area: number; total_racks: number; it_total: number; it_running: number;
  it_load_ratio: number; standby_mode: string; hot_ratio: number; eff_unit_lr: number;
  plf_effective: number; olf_effective: number; elec_ac_mode?: string;
  it_liq: number; it_liq_rack: number; it_wind: number; liq_ratio: number; liq_heat_ratio: number; liq_hvac_ratio: number;
  q_wind_design: number; q_liq_design: number; q_bldg_design: number; q_elec_design: number;
  ac_cap_total: number; ac_check_ratio: number; cdu_cap_total: number; cdu_check_ratio: number;
  wind_main_cnt: number; wind_bak_cnt: number; cdu_main_cnt: number; cdu_bak_cnt: number;
  warn_rooms_ac: number; warn_rooms_cdu: number; warn_elec: number; all_ok: boolean; status_text: string;
}

export interface RoomRow extends RoomCfg {
  it_tot: number; it_liq: number; it_wind: number; q_env: number; q_lp: number; q_wind_req: number; q_tot: number; fa: number;
  ac_cap_tot: number; ac_ratio: number; ac_ok: boolean; ac_status: string;
  cdu_cap_tot: number; cdu_ratio: number; cdu_ok: boolean; cdu_status: string;
}
export interface ElecRow extends ElecRoomCfg { q_env: number; q_dyn: number; q_tot: number; ac_cap_tot: number; ac_ratio: number; ac_ok: boolean; ac_status: string; }

export interface WeatherMeta { id: string; name: string; altitude: number; max_tdb: number; min_tdb: number; max_twb: number; is_custom: boolean; }
export interface WeatherSummary { name: string; altitude: number; air_density: number; max_tdb: number; min_tdb: number; max_twb: number; avg_tdb: number; avg_twb: number; }

export interface ChiefReview {
  compliance: { scheme: string; pue: number; pue_grade: string; pue_ok: boolean; wue: number; wue_grade: string }[];
  advisories: string[];
  hx_master: HxSpec[];
  hydraulics: { scheme: string; loop: string; flow: number; headers: number; dn: string; flow_per_pipe: number; vel_ms: number; r_pam: number; vol_m3: number; ok: boolean; status: string }[];
  freeze: { min_tdb: number; max_tdb: number; max_twb: number; altitude: number; glycol_pct: number; freeze_pt: number; flow_corr: number; note: string; room_dp: number; cond_checks: { scheme: string; supply_t: number; room_dp: number; margin: number; ok: boolean; status: string; note: string }[] };
  structural: { scheme: string; outdoor_area: number; outdoor_wet_t: number; roof_load_kn: number; plant_area: number; tes_wet_t: number; water_tank_area: number; note: string }[];
  electrical: { scheme: string; installed_kw: number; peak_run_kw: number; cont_ups_kw: number; tx_kva: number; note: string }[];
}

export interface Result {
  weather: WeatherSummary;
  loads: { rooms: RoomRow[]; elec_rooms: ElecRow[]; summary: LoadSummary };
  fresh_air: { design_m3h: number; total_wan_m3: number; precool_h: number; preheat_h: number; humid_h: number; dehumid_h: number; max_humid_kgh: number; max_dehumid_kgh: number; humid_t_yr: number; dehumid_t_yr: number; condensate_m3_yr: number; fan_mwh: number; humid_mwh: number; humid_main_cnt: number };
  schemes: Scheme[];
  chief_review: ChiefReview;
  cop_db: { water_cooled: Record<string, unknown>[]; air_cooled: Record<string, unknown>[]; vrf: Record<string, unknown>[]; dx_dual: { temps: number[]; cops: number[] }; shu_vendors: Record<string, unknown>; multi_fp_vendors: Record<string, unknown>; iec_ahu: Record<string, unknown> };
}

export interface DefaultsResponse { config: Config; weather_list: WeatherMeta[]; result: Result; }
export interface HourlyResponse { scheme: string; dates: string[]; hours: number[]; hourly: { pue: number[]; total_kw: number[]; raw_water_m3h: number[]; cop: number[] }; kpis: Kpis; }

// ── 接口 ──────────────────────────────────────────────────
export function fetchDefaults(preset = "loudi_48") {
  return request<DefaultsResponse>(`/defaults?preset=${encodeURIComponent(preset)}`);
}
export function calculate(config: Config) {
  return request<{ result: Result }>("/calculate", config);
}
export function fetchHourly(config: Config, scheme: string) {
  return request<HourlyResponse>(`/hourly?scheme=${encodeURIComponent(scheme)}`, config);
}
export async function uploadWeather(file: File, cityName: string, altitude: number) {
  const fd = new FormData();
  fd.append("file", file);
  try {
    // axios 1.x 对 FormData 会自动去掉实例默认的 application/json，由浏览器生成带 boundary 的 multipart 头
    const res = await v2Api.post(
      `${BASE}/weathers/upload?city_name=${encodeURIComponent(cityName)}&altitude=${altitude}`,
      fd,
    );
    return res.data as { weather_id: string; weather_list: WeatherMeta[] };
  } catch (e) {
    throw errMsg(e, "上传失败");
  }
}
export function fetchManifest() {
  return request<Record<string, unknown>>("/manifest");
}

/** 导出 Excel：quick = 9 页六方案比选报表（~0.3s）；full = 17 页全耦合公式版（~30s）。 */
export async function exportExcel(config: Config, mode: "quick" | "full"): Promise<{ blob: Blob; filename: string }> {
  try {
    const res = await v2Api.post(`${BASE}/export?mode=${mode}`, config, { responseType: "blob", timeout: 240_000 });
    const cd = String(res.headers["content-disposition"] || "");
    const m = /filename\*=UTF-8''([^;]+)/i.exec(cd);
    let filename = `hvac-8760_${mode}.xlsx`;
    if (m) { try { filename = decodeURIComponent(m[1]); } catch { /* 保留默认文件名 */ } }
    return { blob: res.data as Blob, filename };
  } catch (e) {
    // 后端错误时 data 是 Blob（JSON 文本），尝试读出 detail
    const data = (e as { response?: { data?: unknown } })?.response?.data;
    if (typeof Blob !== "undefined" && data instanceof Blob) {
      try {
        const txt = await data.text();
        const j = JSON.parse(txt) as { detail?: string };
        if (j?.detail) throw new Error(j.detail);
      } catch (inner) {
        if (inner instanceof Error && !(inner instanceof SyntaxError)) throw inner;
      }
    }
    throw errMsg(e, "导出失败");
  }
}
