import type { ArtKind } from '@dta/shared'

// Tên tệp WebP trong public/food. Món mới dùng ảnh đại diện của nhóm.
const categories: Record<ArtKind, string> = {
  rice: 'rice0', noodle: 'pho1', bread: 'bread0', grill: 'grill3',
  snack: 'snack0', drink: 'bob0', dessert: 'dessert0', veg: 'veg3',
}

// Khớp cách tạo artSeed trong apps/api/src/db/seed.ts, áp dụng cả ở Alo AI.
function seedOf(name: string) {
  let h = 2166136261
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 16777619)
  return (h >>> 0) % 997
}
const photos = new Map<string, string>()
function usePhoto(kind: ArtKind, file: string, ...names: string[]) {
  for (const name of names) photos.set(kind + ':' + seedOf(name), file)
}
usePhoto('rice', 'pho2', 'Cơm tấm sườn bì chả', 'Cơm tấm bì chả trứng', 'Cơm sườn non', 'Bì heo')
usePhoto('rice', 'ga2', 'Cơm Gà Xối Mỡ Thủ Đức', 'Cơm gà xối mỡ', 'Cơm gà chiên nước mắm')
usePhoto('rice', 'ga0', 'Cơm gà quay', 'Cơm tấm gà nướng')
usePhoto('rice', 'omelet0', 'Chả trứng hấp')
usePhoto('rice', 'egg0', 'Trứng ốp la')
usePhoto('snack', 'egg0', 'Trứng chần')
usePhoto('rice', 'soup0', 'Canh chua', 'Canh khổ qua')
usePhoto('rice', 'chay3', 'Cơm chay thập cẩm')
usePhoto('veg', 'chay3', 'Rau củ nướng')
usePhoto('veg', 'tofu0', 'Đậu hũ sốt nấm')
usePhoto('veg', 'chay3', 'Canh rong biển')
usePhoto('veg', 'ga0', 'Gỏi gà')
usePhoto('noodle', 'bun1', 'Bún Bò O Hà', 'Bún bò đặc biệt', 'Bún bò chả cua')
usePhoto('noodle', 'bun0', 'Bún bò giò heo')
usePhoto('noodle', 'noodle0', 'Phở bò viên')
usePhoto('noodle', 'pho5', 'Phở gà')
usePhoto('noodle', 'chay3', 'Mì xào chay', 'Bún riêu chay')
usePhoto('snack', 'pho4', 'Quẩy giòn')
usePhoto('snack', 'fries0', 'Khoai tây lắc')
usePhoto('snack', 'fish4', 'Xiên que chiên', 'Cá viên chiên', 'Chả cua')
usePhoto('snack', 'roll0', 'Nem chua rán', 'Chả giò chay')
usePhoto('snack', 'banh2', 'Bánh Cuốn Nóng Bà Sáu', 'Bánh cuốn nhân thịt', 'Bánh cuốn chả quế')
usePhoto('grill', 'sea0', 'Hải Sản Biển Xanh', 'Ốc hương rang muối')
usePhoto('grill', 'shrimp0', 'Tôm nướng muối ớt')
usePhoto('grill', 'grill0', 'Combo nướng 2 người', 'Combo nướng 4 người')
usePhoto('grill', 'chay3', 'Nấm nướng bơ tỏi')
usePhoto('drink', 'tea0', 'Trà đá', 'Trà tắc', 'Trà vải', 'Trà đào cam sả', 'Nước sâm')
usePhoto('drink', 'milk0', 'Sữa đậu nành', 'Kem cheese')
usePhoto('drink', 'bob3', 'Trà sữa trân châu đường đen', 'Hồng trà macchiato')
usePhoto('drink', 'drink2', 'Trân châu đen')
usePhoto('drink', 'coffee1', 'Cà phê sữa đá', 'Cà phê muối')
usePhoto('drink', 'pudding2', 'Thạch dừa', 'Nước sương sa')
usePhoto('dessert', 'flan0', 'Bánh flan')
usePhoto('dessert', 'che1', 'Chè bưởi', 'Chè khúc bạch', 'Sâm bổ lượng')
usePhoto('dessert', 'pudding2', 'Sữa chua nếp cẩm', 'Rau câu dừa')

export function foodPhoto(kind: ArtKind, seed: number) {
  const file = photos.get(kind + ':' + seed) ?? categories[kind]
  return '/food/' + file + '.webp'
}
