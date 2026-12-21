import type {CharSpec} from './Character';

/** The seven principal characters. Reused unchanged across every scene. */
export const CEO: CharSpec = {
  id: 'ceo', skin: '#C58E69', skinShade: '#A9724F', hair: '#17110E', hairStyle: 'side',
  outfit: 'suit', top: '#1B2D55', topDark: '#101D3A', inner: '#FFFFFF', pants: '#101D3A', tie: '#008C7A',
  beard: 'none',
};
export const SALES: CharSpec = {
  id: 'sales', skin: '#CF9A74', skinShade: '#B27B57', hair: '#1D1511', hairStyle: 'short',
  outfit: 'shirt', top: '#3C78D8', topDark: '#2A5CB0', pants: '#1E2433', beard: 'none',
};
export const HR: CharSpec = {
  id: 'hr', female: true, skin: '#D9A581', skinShade: '#BC8663', hair: '#120D0B', hairStyle: 'long',
  outfit: 'blouse', top: '#008C7A', topDark: '#005F56', pants: '#1E2433', lips: '#B2455A',
};
export const OPS: CharSpec = {
  id: 'ops', skin: '#BC855E', skinShade: '#9F6B47', hair: '#1A1411', hairStyle: 'short',
  outfit: 'shirt', top: '#7C8794', topDark: '#5F6A77', pants: '#262B36', glasses: true, beard: 'stubble',
};
export const CARE: CharSpec = {
  id: 'care', female: true, skin: '#D2A07C', skinShade: '#B58261', hair: '#1A110E', hairStyle: 'bun',
  outfit: 'blouse', top: '#A998E8', topDark: '#7D68C9', pants: '#2A2F3B', headset: true, lips: '#B8506A',
};
export const EMPLOYEE: CharSpec = {
  id: 'employee', skin: '#C9916A', skinShade: '#AC7550', hair: '#17110E', hairStyle: 'wavy',
  outfit: 'shirt', top: '#6FD1B2', topDark: '#3FA98A', pants: '#2A3042', lanyard: '#008C7A',
};
export const CLIENT: CharSpec = {
  id: 'client', skin: '#B9835C', skinShade: '#9A6945', hair: '#1B130F', hairStyle: 'short',
  outfit: 'casual', top: '#8A5A3B', topDark: '#6B4128', pants: '#33384A', beard: 'short',
};

/** Supporting characters built from the same rig (employees, IT agent, audience). */
export const IT_AGENT: CharSpec = {
  id: 'it', skin: '#C58E69', skinShade: '#A9724F', hair: '#201713', hairStyle: 'short',
  outfit: 'casual', top: '#2F6FDB', topDark: '#1F4FA8', pants: '#2A3042', headset: true, glasses: true, beard: 'stubble',
};
export const EXTRAS: CharSpec[] = [
  {id: 'x1', skin: '#D1A078', skinShade: '#B3825C', hair: '#1D1511', hairStyle: 'wavy', outfit: 'shirt', top: '#F4A62A', topDark: '#C4821A', pants: '#2A3042'},
  {id: 'x2', female: true, skin: '#C68D66', skinShade: '#A8704C', hair: '#150F0D', hairStyle: 'long', outfit: 'blouse', top: '#E5484D', topDark: '#B63337', pants: '#2A3042'},
  {id: 'x3', skin: '#D8A783', skinShade: '#BA8963', hair: '#241A15', hairStyle: 'short', outfit: 'shirt', top: '#2FC9B3', topDark: '#1E9C89', pants: '#33384A', glasses: true},
  {id: 'x4', female: true, skin: '#BF8A64', skinShade: '#A06F4B', hair: '#17100D', hairStyle: 'bun', outfit: 'blouse', top: '#F7C9A8', topDark: '#D69F78', pants: '#2A2F3B'},
  {id: 'x5', skin: '#B88058', skinShade: '#98653F', hair: '#17100D', hairStyle: 'side', outfit: 'suit', top: '#3A4F7A', topDark: '#26385C', inner: '#FFFFFF', pants: '#1E2433', tie: '#F4A62A'},
];
