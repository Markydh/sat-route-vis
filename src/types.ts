// 卫星星座信息
export type SatRecord = {
  id: number;
  name: string;
  line1: string;
  line2: string;
};

// 星间链路信息
export type IslEdge = {
  a: number;
  b: number;
};

// 卫星经纬度高度信息
export type SatPosition = {
  id: number;
  name: string;
  lon: number;
  lat: number;
  heightMeters: number;
};
