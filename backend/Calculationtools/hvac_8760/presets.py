"""内置示例项目预设（与 dc-hvac-v4 保持一致）。"""
import math

from .engine import get_default_config


def get_loudi_config(n_liq_per_floor: int = 48):
    cfg = get_default_config()
    cfg["project_name"] = f"华中20MW算力中心示例项目(6层×3408kW·单层{n_liq_per_floor}台液冷)"
    cfg["weather_id"] = "zhuzhou"
    n_air_per_floor = round((3408.0 - 40.0 * n_liq_per_floor) / 12.0)
    rooms, elec_rooms = [], []
    for flr in range(1, 7):
        q_liq_flr = 40.0 * n_liq_per_floor * 0.70
        q_air_it_flr = 3408.0 - q_liq_flr
        area = 1160.0
        q_air_req = q_air_it_flr + area * 30.0 / 1000.0 + area * 10.0 / 1000.0 + 0.4
        ac_m = math.ceil(q_air_req / 200.0) if q_air_req > 0 else 0
        ac_b = max(2, math.ceil(ac_m / 4.0)) if ac_m > 0 else 0
        cdu_m = math.ceil(q_liq_flr / 450.0) if q_liq_flr > 0 else 0
        cdu_b = max(1, math.ceil(cdu_m / 4.0)) if cdu_m > 0 else 0
        rooms.append({
            "floor": f"{flr}F", "name": f"{flr}F算力机房(液冷+风冷混布)", "area": area, "height": 6.5,
            "env": 30, "light": 10, "people": 4,
            "a_kw": 40, "a_n": n_liq_per_floor, "a_liq": 0.70,
            "b_kw": 12, "b_n": n_air_per_floor, "b_liq": 0.0,
            "c_kw": 0, "c_n": 0, "c_liq": 0.0,
            "ac_type": "风墙/精密空调", "ac_cap": 200, "ac_pwr": 12.5, "ac_m": ac_m, "ac_b": ac_b,
            "cdu_cap": 450, "cdu_pwr": 12.5, "cdu_m": cdu_m, "cdu_b": cdu_b,
        })
        e_q = 460.0 * 28.0 / 1000.0 + 45.0 + 152.0 + 25.0
        elec_rooms.append({
            "floor": f"{flr}F", "name": f"{flr}F高低压配电及UPS电池区", "area": 460, "env": 28,
            "tx_kw": 45, "ups_kw": 152, "fix_kw": 25.0,
            "ac_type": "机房同源末端", "ac_cap": 120, "ac_pwr": 7.5, "ac_m": math.ceil(e_q / 120.0), "ac_b": 1,
        })
    cfg["rooms"] = rooms
    cfg["elec_rooms"] = elec_rooms
    return cfg


def get_preset(preset: str = "loudi_48"):
    if preset == "dongguan":
        return get_default_config()
    if preset == "loudi_78":
        return get_loudi_config(78)
    return get_loudi_config(48)
