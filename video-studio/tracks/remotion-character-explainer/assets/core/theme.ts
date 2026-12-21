import {loadFont as loadInter} from '@remotion/google-fonts/Inter';
import {loadFont as loadPoppins} from '@remotion/google-fonts/Poppins';
import {loadFont as loadBengali} from '@remotion/google-fonts/NotoSansBengali';

const inter = loadInter('normal', {weights: ['400', '500', '600', '700'], subsets: ['latin']});
const poppins = loadPoppins('normal', {weights: ['500', '600', '700', '800'], subsets: ['latin']});
const bengali = loadBengali('normal', {weights: ['500', '700'], subsets: ['bengali', 'latin']});

export const FONT_UI = `${inter.fontFamily}, ${bengali.fontFamily}, sans-serif`;
export const FONT_HEAD = `${poppins.fontFamily}, ${bengali.fontFamily}, sans-serif`;

export const W = 2560;
export const H = 1440;
export const FPS = 30;
/** 7% safe margin */
export const SAFE_X = Math.round(W * 0.07);
export const SAFE_Y = Math.round(H * 0.07);

export const C = {
  teal: '#008C7A',
  tealDark: '#005F56',
  tealLight: '#2FC9B3',
  navy: '#101D3A',
  navy2: '#1B2D55',
  mint: '#DDF7F0',
  mintDeep: '#BFEBDF',
  beige: '#F5E8D8',
  beigeDeep: '#E9D3B8',
  white: '#FFFFFF',
  text: '#172B36',
  muted: '#5C6F7B',
  line: '#D5E3E0',
  amber: '#F4A62A',
  amberSoft: '#FCEBC8',
  green: '#1FB67A',
  red: '#E5484D',
  redSoft: '#FDE4E4',
  lavender: '#A998E8',
  lavenderDark: '#7D68C9',
  blue: '#2F6FDB',
  blueDark: '#1F4FA8',
  sky: '#CFE8F5',
  wood: '#B88A5B',
  woodDark: '#8F6740',
  grey: '#8A97A3',
  greyShirt: '#7C8794',
  brown: '#8A5A3B',
};

export const SHADOW = '0 18px 44px rgba(16,29,58,0.16)';
export const SHADOW_SM = '0 8px 22px rgba(16,29,58,0.14)';
