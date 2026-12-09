// Đơn vị hành chính Việt Nam 2 cấp (Tỉnh/Thành phố -> Phường/Xã) theo sắp xếp từ 01/07/2025: 34 tỉnh, 3.321 phường/xã.
// Nguồn: provinces.open-api.vn (API v2). fe/src/data/vnAdministrativeUnits.json là bản sao, có test so khớp.
import { readFileSync } from 'node:fs';

const units = JSON.parse(readFileSync(new URL('./vnAdministrativeUnits.json', import.meta.url), 'utf8'));
const wardsByProvince = new Map(units.map((province) => [province.name, new Set(province.wards)]));

export const isKnownProvince = (province) => wardsByProvince.has(province);
export const isWardOfProvince = (province, ward) => Boolean(wardsByProvince.get(province)?.has(ward));
