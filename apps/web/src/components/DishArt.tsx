import type { ArtKind } from '@dta/shared'
import { Box, type SxProps, type Theme } from '@mui/material'
import { useState, type ReactNode } from 'react'
import { foodPhoto } from './foodPhotos'

// Hình minh họa món vẽ bằng mã: nhìn từ trên xuống, viền lam kiểu gốm sứ, mỗi món một biến thể theo `seed`.
// Chưa có ảnh chụp thật thì dùng cái này; khi có ảnh, thêm image_url và đổi chỗ gọi DishArt.
const INK = '#14213D'
const LAM = '#1D3E9A'
const LAM_NHAT = '#C9D4F2'
const CREAM = '#FFFDF7'
const NGHE = '#F6B800'
const OT = '#C8301C'
const LA = '#1B7F52'

const TINT: Record<ArtKind, string> = {
  rice: '#FFF0C2', noodle: '#E3E9F8', bread: '#F8E6CF', grill: '#F9DDD6', snack: '#FFEBB0', drink: '#DDF0E8', dessert: '#F6E1EC', veg: '#E0F1E4',
}

function rng(seed: number) {
  let a = (seed * 2654435761) >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const CX = 100
const CY = 76

/** Bát hoặc đĩa nhìn từ trên xuống, vành men lam có hàng chấm. */
function Vessel({ r = 54, fill = CREAM }: { r?: number; fill?: string }) {
  const dots = Array.from({ length: 18 }, (_, i) => {
    const a = (i / 18) * Math.PI * 2
    return <circle key={i} cx={CX + Math.cos(a) * (r - 6)} cy={CY + Math.sin(a) * (r - 6)} r={1.9} fill={LAM} opacity={0.75} />
  })
  return (
    <g>
      <ellipse cx={CX + 3} cy={CY + 7} rx={r} ry={r * 0.96} fill={INK} opacity={0.12} />
      <circle cx={CX} cy={CY} r={r} fill={CREAM} stroke={LAM} strokeWidth={3} />
      <circle cx={CX} cy={CY} r={r - 11} fill={fill} stroke={LAM_NHAT} strokeWidth={2} />
      {dots}
    </g>
  )
}

function Noodle(rand: () => number, seed: number) {
  const broth = ['#E8A94B', '#D9893A', '#EFC06A'][seed % 3]
  const strands = Array.from({ length: 7 }, (_, i) => {
    const y = CY - 28 + i * 9
    const k = (rand() - 0.5) * 14
    return <path key={i} d={`M${CX - 34} ${y} C ${CX - 14} ${y - 12 + k}, ${CX + 12} ${y + 12 - k}, ${CX + 34} ${y}`} fill="none" stroke="#FFF1CF" strokeWidth={3.2} strokeLinecap="round" />
  })
  const slices = Array.from({ length: 4 }, (_, i) => {
    const a = rand() * Math.PI * 2 + i * 1.6
    return <ellipse key={i} cx={CX + Math.cos(a) * 20} cy={CY + Math.sin(a) * 17} rx={9} ry={6} fill="#E58F8A" stroke="#B5524F" strokeWidth={1.2} transform={`rotate(${rand() * 90} ${CX + Math.cos(a) * 20} ${CY + Math.sin(a) * 17})`} />
  })
  const herbs = Array.from({ length: 9 }, (_, i) => <circle key={i} cx={CX + (rand() - 0.5) * 60} cy={CY + (rand() - 0.5) * 50} r={2.2} fill={LA} />)
  return (
    <g>
      <Vessel fill={broth} />
      {strands}{slices}{herbs}
      <g stroke="#8A5A2B" strokeWidth={3} strokeLinecap="round"><line x1={CX + 18} y1={CY - 62} x2={CX + 58} y2={CY - 20} /><line x1={CX + 26} y1={CY - 66} x2={CX + 64} y2={CY - 26} /></g>
    </g>
  )
}

function Rice(rand: () => number, seed: number) {
  const rot = (seed % 5) * 14 - 28
  const grains = Array.from({ length: 22 }, (_, i) => {
    const a = rand() * Math.PI * 2
    const d = Math.sqrt(rand()) * 20
    return <line key={i} x1={CX - 14 + Math.cos(a) * d} y1={CY + 2 + Math.sin(a) * d * 0.85} x2={CX - 10 + Math.cos(a) * d} y2={CY + 4 + Math.sin(a) * d * 0.85} stroke="#E4DCC4" strokeWidth={1.6} strokeLinecap="round" />
  })
  return (
    <g>
      <Vessel />
      <ellipse cx={CX - 14} cy={CY + 3} rx={25} ry={22} fill={CREAM} stroke="#E4DCC4" strokeWidth={1.5} />
      {grains}
      <g transform={`rotate(${rot} ${CX + 18} ${CY - 2})`}>
        <rect x={CX + 2} y={CY - 16} width={40} height={28} rx={10} fill="#A8622B" stroke="#6E3B14" strokeWidth={1.5} />
        {[0, 1, 2].map((i) => <line key={i} x1={CX + 10 + i * 11} y1={CY - 12} x2={CX + 6 + i * 11} y2={CY + 8} stroke="#6E3B14" strokeWidth={2} strokeLinecap="round" opacity={0.7} />)}
      </g>
      {[0, 1, 2].map((i) => <circle key={i} cx={CX - 28 + i * 9} cy={CY + 32 - (i % 2) * 5} r={6} fill="#8ED08F" stroke={LA} strokeWidth={1.3} />)}
      <circle cx={CX + 26} cy={CY + 28} r={5} fill={OT} opacity={0.85} />
    </g>
  )
}

function Veg(rand: () => number) {
  const leaves = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2 + rand() * 0.5
    const x = CX + Math.cos(a) * 20
    const y = CY + Math.sin(a) * 17
    return <ellipse key={i} cx={x} cy={y} rx={15} ry={8} fill={i % 2 ? '#2E9D63' : '#7FCB98'} stroke={LA} strokeWidth={1} transform={`rotate(${(a * 180) / Math.PI} ${x} ${y})`} />
  })
  return (
    <g>
      <Vessel />
      {leaves}
      {[0, 1].map((i) => <rect key={i} x={CX - 26 + i * 34} y={CY - 6 + i * 12} width={15} height={15} rx={3} fill="#FFF6DD" stroke="#E2C98C" strokeWidth={1.3} transform={`rotate(${rand() * 40} ${CX - 18 + i * 34} ${CY + 2 + i * 12})`} />)}
      {[0, 1, 2].map((i) => <circle key={i} cx={CX - 12 + i * 18} cy={CY - 22 + (i % 2) * 36} r={5.5} fill={OT} stroke="#8F1F10" strokeWidth={1} />)}
    </g>
  )
}

function Dessert(rand: () => number, seed: number) {
  const palette = ['#F2A0B8', '#8ED08F', NGHE, '#B9A3E3', '#F7C6A0']
  const cubes = Array.from({ length: 9 }, (_, i) => {
    const a = rand() * Math.PI * 2
    const d = 10 + rand() * 24
    const x = CX + Math.cos(a) * d - 6
    const y = CY + Math.sin(a) * d * 0.85 - 6
    return <rect key={i} x={x} y={y} width={12} height={12} rx={3} fill={palette[(i + seed) % palette.length]} stroke={INK} strokeOpacity={0.2} transform={`rotate(${rand() * 50} ${x + 6} ${y + 6})`} />
  })
  return (
    <g>
      <Vessel fill="#FFF8EC" />
      {cubes}
      <path d={`M${CX - 30} ${CY - 6} q 15 -14 30 0 t 30 0`} fill="none" stroke={CREAM} strokeWidth={5} strokeLinecap="round" opacity={0.95} />
      <circle cx={CX + 4} cy={CY - 2} r={6} fill={OT} stroke="#8F1F10" strokeWidth={1} />
    </g>
  )
}

function Bread(rand: () => number, seed: number) {
  const rot = -24 + (seed % 4) * 7
  return (
    <g>
      <ellipse cx={CX + 4} cy={CY + 24} rx={74} ry={14} fill={INK} opacity={0.12} />
      <g transform={`rotate(${rot} ${CX} ${CY})`}>
        <rect x={CX - 70} y={CY - 19} width={140} height={38} rx={19} fill="#E7B35F" stroke="#A9741F" strokeWidth={2.5} />
        {[-36, -14, 8, 30].map((x, i) => <path key={i} d={`M${CX + x} ${CY - 13} q 8 8 4 24`} fill="none" stroke="#F8DCA4" strokeWidth={4} strokeLinecap="round" />)}
        {Array.from({ length: 6 }, (_, i) => <ellipse key={i} cx={CX - 52 + i * 21} cy={CY - 18 + (rand() - 0.5) * 3} rx={7} ry={4} fill={i % 2 ? '#6CC48E' : '#2E9D63'} />)}
        {Array.from({ length: 4 }, (_, i) => <circle key={i} cx={CX - 40 + i * 26} cy={CY - 21} r={3} fill={OT} />)}
      </g>
    </g>
  )
}

function Grill(rand: () => number) {
  const pieces = Array.from({ length: 5 }, (_, i) => {
    const x = CX - 42 + i * 19
    const y = CY - 16 + (i % 2) * 22 + (rand() - 0.5) * 6
    return (
      <g key={i} transform={`rotate(${(rand() - 0.5) * 30} ${x + 9} ${y + 10})`}>
        <rect x={x} y={y} width={20} height={20} rx={6} fill="#B4502B" stroke="#6B2A12" strokeWidth={1.3} />
        <line x1={x + 4} y1={y + 6} x2={x + 16} y2={y + 6} stroke="#4C1C0B" strokeWidth={2} opacity={0.65} strokeLinecap="round" />
        <line x1={x + 4} y1={y + 13} x2={x + 16} y2={y + 13} stroke="#4C1C0B" strokeWidth={2} opacity={0.65} strokeLinecap="round" />
      </g>
    )
  })
  return (
    <g>
      <ellipse cx={CX + 3} cy={CY + 8} rx={56} ry={52} fill={INK} opacity={0.12} />
      <circle cx={CX} cy={CY} r={55} fill="#2B3142" stroke={LAM} strokeWidth={3} />
      {[-36, -18, 0, 18, 36].map((d) => <line key={d} x1={CX - 48} y1={CY + d} x2={CX + 48} y2={CY + d} stroke="#4A5168" strokeWidth={3} strokeLinecap="round" />)}
      {pieces}
      <line x1={CX - 54} y1={CY - 4} x2={CX + 54} y2={CY + 14} stroke="#C9A36B" strokeWidth={2.4} strokeLinecap="round" />
      {[-30, 0, 28].map((x, i) => <path key={i} d={`M${CX + x} ${CY + 52} q -5 -12 0 -18 q 4 8 9 0 q 4 10 -1 18z`} fill={i % 2 ? OT : NGHE} opacity={0.9} />)}
    </g>
  )
}

function Snack(rand: () => number) {
  const sticks = Array.from({ length: 9 }, (_, i) => {
    const a = -70 + i * 17
    return <rect key={i} x={CX - 5} y={CY - 46} width={10} height={44 + (i % 3) * 5} rx={5} fill={i % 2 ? '#F2B53B' : '#E49F20'} stroke="#A56A0F" strokeWidth={1.2} transform={`rotate(${a} ${CX} ${CY + 18})`} />
  })
  return (
    <g>
      <ellipse cx={CX + 3} cy={CY + 40} rx={64} ry={11} fill={INK} opacity={0.12} />
      {sticks}
      <path d={`M${CX - 56} ${CY + 4} L ${CX + 56} ${CY + 4} L ${CX + 44} ${CY + 44} L ${CX - 44} ${CY + 44} Z`} fill={CREAM} stroke={LAM} strokeWidth={3} strokeLinejoin="round" />
      {[0, 1, 2, 3, 4].map((i) => <circle key={i} cx={CX - 34 + i * 17} cy={CY + 24} r={2.8} fill={LAM} opacity={0.7} />)}
      <circle cx={CX + 40} cy={CY - 6} r={7} fill={OT} stroke="#8F1F10" strokeWidth={1.2} />
      <circle cx={CX + 40 + (rand() > 0.5 ? 1 : -1)} cy={CY - 8} r={2} fill="#fff" opacity={0.5} />
    </g>
  )
}

function Drink(rand: () => number, seed: number) {
  const tea = ['#D9A66B', '#9CC77A', '#F2A07B'][seed % 3]
  const boba = Array.from({ length: 11 }, (_, i) => <circle key={i} cx={CX - 18 + (i % 6) * 7.2 + (rand() - 0.5) * 3} cy={CY + 36 - Math.floor(i / 6) * 7} r={3.4} fill={INK} />)
  return (
    <g>
      <ellipse cx={CX + 4} cy={CY + 50} rx={32} ry={6} fill={INK} opacity={0.14} />
      <rect x={CX + 6} y={CY - 66} width={7} height={52} rx={3} fill={LAM} transform={`rotate(12 ${CX + 6} ${CY - 14})`} />
      <path d={`M${CX - 28} ${CY - 22} L ${CX + 28} ${CY - 22} L ${CX + 21} ${CY + 48} Q ${CX} ${CY + 54} ${CX - 21} ${CY + 48} Z`} fill="#FFFFFF" fillOpacity={0.55} stroke={LAM} strokeWidth={3} strokeLinejoin="round" />
      <path d={`M${CX - 26} ${CY - 6} L ${CX + 26} ${CY - 6} L ${CX + 20.5} ${CY + 47} Q ${CX} ${CY + 53} ${CX - 20.5} ${CY + 47} Z`} fill={tea} />
      {boba}
      <rect x={CX - 31} y={CY - 30} width={62} height={10} rx={5} fill={LAM} />
      <ellipse cx={CX - 12} cy={CY + 12} rx={3.5} ry={12} fill="#fff" opacity={0.4} />
    </g>
  )
}

const DRAW: Record<ArtKind, (rand: () => number, seed: number) => ReactNode> = {
  noodle: Noodle, rice: Rice, veg: Veg, dessert: Dessert, bread: Bread, grill: Grill, snack: Snack, drink: Drink,
}

export interface DishArtProps {
  kind: ArtKind
  seed: number
  sx?: SxProps<Theme>
}

/** Trang trí: tên món luôn nằm cạnh hình nên ẩn khỏi trình đọc màn hình. */
export function DishArt({ kind, seed, sx }: DishArtProps) {
  const src = foodPhoto(kind, seed)
  const [failed, setFailed] = useState('')
  if (failed !== src) {
    return <Box component="img" src={src} alt="" aria-hidden loading="lazy" decoding="async"
      onError={() => setFailed(src)}
      sx={{ display: 'block', width: '100%', height: '100%', objectFit: 'cover', bgcolor: TINT[kind], ...sx }} />
  }
  const rand = rng(seed + 1)
  return (
    <Box component="svg" viewBox="0 0 200 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false" sx={{ display: 'block', width: '100%', height: '100%', bgcolor: TINT[kind], ...sx }}>
      {DRAW[kind](rand, seed)}
    </Box>
  )
}

export const artTint = (kind: ArtKind) => TINT[kind]
