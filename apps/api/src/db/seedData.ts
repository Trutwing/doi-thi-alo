import type { ArtKind, RestaurantStatus } from '@dta/shared'

export interface SeedDish { name: string; desc: string; price: number; art?: ArtKind; off?: boolean }
export interface SeedCategory { name: string; dishes: SeedDish[] }
export interface SeedRestaurant {
  owner: string; name: string; desc: string; cuisine: ArtKind; areaId: number; street: string; phone: string
  open: string; close: string; radius: number; prep: number; status: RestaurantStatus; reason?: string; menu: SeedCategory[]
}

export const CUSTOMERS = [
  { name: 'Nguyễn Minh Anh', phone: '0901234501', addresses: [{ label: 'Nhà', street: '25/4 Lê Văn Sỹ', areaId: 2 }, { label: 'Công ty', street: '68 Nguyễn Huệ', areaId: 1 }] },
  { name: 'Trần Quốc Bảo', phone: '0901234502', addresses: [{ label: 'Ký túc xá', street: '180 Cao Lỗ', areaId: 7 }] },
  { name: 'Lê Thị Cẩm Tú', phone: '0901234503', addresses: [{ label: 'Nhà', street: '12 Phan Xích Long', areaId: 9 }, { label: 'Nhà bạn', street: '301 Xô Viết Nghệ Tĩnh', areaId: 10 }] },
  { name: 'Phạm Hoàng Long', phone: '0901234504', addresses: [{ label: 'Nhà', street: '45 Nguyễn Văn Quá', areaId: 12 }] },
  { name: 'Võ Ngọc Hân', phone: '0901234505', addresses: [{ label: 'Nhà', street: '9 Hoàng Hoa Thám', areaId: 11 }, { label: 'Công ty', street: '55 Nguyễn Thị Thập', areaId: 6 }] },
]

export const SHIPPERS = [
  { name: 'Hoàng Văn Tâm', phone: '0912000001' },
  { name: 'Lương Đức Thắng', phone: '0912000002' },
  { name: 'Bùi Thanh Sơn', phone: '0912000003' },
  { name: 'Đỗ Quang Huy', phone: '0912000004' },
]

export const REVIEW_COMMENTS = [
  'Món ngon, giao nhanh, đóng gói gọn gàng.',
  'Ăn vừa miệng, phần hơi nhiều so với giá.',
  'Giao hơi trễ nhưng món vẫn còn nóng.',
  'Sẽ đặt lại, quán làm đúng ghi chú của mình.',
  'Nước dùng đậm đà, thịt mềm.',
  'Hơi mặn một chút, còn lại ổn.',
  'Đặt buổi trưa mà tới rất nhanh, shipper lịch sự.',
  'Ngon nhưng đóng gói chưa kỹ, nước hơi tràn.',
  'Giá hợp lý cho sinh viên.',
  'Quán nấu ngon, mình ăn hết sạch.',
]

export const RESTAURANTS: SeedRestaurant[] = [
  {
    owner: 'Nguyễn Thị Ba', name: 'Cơm Tấm Cô Ba', desc: 'Cơm tấm sườn nướng than, bì chả làm mỗi sáng. Gần trường, giao nhanh.', cuisine: 'rice', areaId: 7,
    street: '98 Cao Lỗ, Phường 4', phone: '0281234501', open: '06:30', close: '22:00', radius: 6, prep: 15, status: 'approved',
    menu: [
      { name: 'Cơm tấm', dishes: [
        { name: 'Cơm tấm sườn bì chả', desc: 'Sườn nướng, bì, chả trứng, mỡ hành, nước mắm chua ngọt.', price: 45000 },
        { name: 'Cơm tấm sườn nướng', desc: 'Một miếng sườn cốt lết nướng than.', price: 40000 },
        { name: 'Cơm tấm gà nướng', desc: 'Đùi gà ướp sả nướng vàng.', price: 42000 },
        { name: 'Cơm tấm sườn trứng', desc: 'Sườn nướng kèm trứng ốp la.', price: 48000 },
        { name: 'Cơm tấm bì chả trứng', desc: 'Dành cho bạn không ăn sườn.', price: 38000 },
      ] },
      { name: 'Món thêm', dishes: [
        { name: 'Chả trứng hấp', desc: 'Một miếng chả trứng hấp mềm.', price: 12000 },
        { name: 'Bì heo', desc: 'Phần bì thêm, trộn thính.', price: 10000 },
        { name: 'Trứng ốp la', desc: 'Lòng đào, rắc tiêu.', price: 8000 },
        { name: 'Canh khổ qua', desc: 'Khổ qua nhồi thịt, hầm mềm.', price: 15000, off: true },
      ] },
      { name: 'Nước uống', dishes: [
        { name: 'Trà đá', desc: 'Ly lớn.', price: 5000, art: 'drink' },
        { name: 'Nước sâm', desc: 'Nấu từ lá dứa và la hán quả.', price: 12000, art: 'drink' },
        { name: 'Sữa đậu nành', desc: 'Nấu tại quán, ít đường.', price: 12000, art: 'drink' },
      ] },
    ],
  },
  {
    owner: 'Trần Văn Hòa', name: 'Phở Hẻm 24', desc: 'Nước dùng hầm xương 8 tiếng, bánh phở tươi trong ngày.', cuisine: 'noodle', areaId: 2,
    street: '24/3 Võ Văn Tần, Phường 6', phone: '0281234502', open: '06:00', close: '23:00', radius: 7, prep: 12, status: 'approved',
    menu: [
      { name: 'Phở bò', dishes: [
        { name: 'Phở tái', desc: 'Thịt bò tái chín vừa, hành lá, tiêu.', price: 55000 },
        { name: 'Phở tái nạm', desc: 'Tái và nạm gầu mềm.', price: 58000 },
        { name: 'Phở bò viên', desc: 'Bò viên tự làm, dai giòn.', price: 52000 },
        { name: 'Phở đặc biệt', desc: 'Tái, nạm, gân, bò viên.', price: 70000 },
      ] },
      { name: 'Phở gà', dishes: [{ name: 'Phở gà', desc: 'Gà ta xé, nước dùng trong.', price: 50000 }] },
      { name: 'Ăn kèm', dishes: [
        { name: 'Quẩy giòn', desc: 'Ba cái, chiên khi có đơn.', price: 8000, art: 'snack' },
        { name: 'Trứng chần', desc: 'Một quả, chần nước dùng.', price: 8000, art: 'snack' },
        { name: 'Thịt bò thêm', desc: 'Một phần tái thêm.', price: 25000 },
      ] },
    ],
  },
  {
    owner: 'Lê Văn Tư', name: 'Bánh Mì Chú Tư', desc: 'Bánh mì giòn vỏ, pate nhà làm, nước sốt bí truyền.', cuisine: 'bread', areaId: 3,
    street: '171 Khánh Hội, Phường 3', phone: '0281234503', open: '06:00', close: '21:30', radius: 5, prep: 8, status: 'approved',
    menu: [
      { name: 'Bánh mì', dishes: [
        { name: 'Bánh mì thịt nướng', desc: 'Thịt heo nướng sả, đồ chua, rau thơm.', price: 25000 },
        { name: 'Bánh mì chả lụa', desc: 'Chả lụa, pate, bơ.', price: 22000 },
        { name: 'Bánh mì xíu mại', desc: 'Xíu mại sốt cà, chan nước sốt.', price: 25000 },
        { name: 'Bánh mì ốp la', desc: 'Hai trứng ốp la, pate.', price: 20000 },
        { name: 'Bánh mì đặc biệt', desc: 'Đủ loại thịt nguội, chả, pate.', price: 30000 },
      ] },
      { name: 'Nước', dishes: [
        { name: 'Trà tắc', desc: 'Tắc tươi, ít đường.', price: 12000, art: 'drink' },
        { name: 'Cà phê sữa đá', desc: 'Pha phin, vừa ngọt.', price: 18000, art: 'drink' },
      ] },
    ],
  },
  {
    owner: 'Phạm Đức Thành', name: 'Nướng Bếp Than Gò Vấp', desc: 'Thịt ướp tại quán, nướng bếp than hoa. Hợp đi nhóm.', cuisine: 'grill', areaId: 12,
    street: '212 Quang Trung, Phường 10', phone: '0281234504', open: '10:00', close: '23:00', radius: 8, prep: 25, status: 'approved',
    menu: [
      { name: 'Combo', dishes: [
        { name: 'Combo nướng 2 người', desc: 'Ba chỉ bò, sườn, nấm, rau củ, cơm trắng.', price: 289000 },
        { name: 'Combo nướng 4 người', desc: 'Gấp đôi phần combo 2 người, thêm tôm.', price: 529000 },
      ] },
      { name: 'Món nướng', dishes: [
        { name: 'Ba chỉ bò Mỹ nướng', desc: '300g, kèm xà lách và nước chấm.', price: 119000 },
        { name: 'Sườn nướng mật ong', desc: 'Sườn heo non ướp mật ong.', price: 89000 },
        { name: 'Gà nướng sả', desc: 'Nửa con gà ta ướp sả ớt.', price: 79000 },
        { name: 'Tôm nướng muối ớt', desc: '8 con tôm sú.', price: 109000 },
        { name: 'Nấm nướng bơ tỏi', desc: 'Nấm đùi gà, bơ, tỏi phi.', price: 49000 },
      ] },
      { name: 'Ăn kèm', dishes: [
        { name: 'Cơm trắng', desc: 'Chén đầy.', price: 10000, art: 'rice' },
        { name: 'Rau củ nướng', desc: 'Bắp, bí, hành tây, ớt chuông.', price: 45000, art: 'veg' },
      ] },
    ],
  },
  {
    owner: 'Huỳnh Thị Năm', name: 'Chè Bà Năm', desc: 'Chè nấu tại quán từ 1998, ngọt thanh, ít đường.', cuisine: 'dessert', areaId: 4,
    street: '46 Trần Hưng Đạo B, Phường 7', phone: '0281234505', open: '10:00', close: '22:30', radius: 6, prep: 8, status: 'approved',
    menu: [
      { name: 'Chè', dishes: [
        { name: 'Chè thái', desc: 'Trái cây, thạch, nước cốt dừa.', price: 25000 },
        { name: 'Chè khúc bạch', desc: 'Khúc bạch, nhãn, hạnh nhân.', price: 28000 },
        { name: 'Sâm bổ lượng', desc: 'Sâm, nhãn, hạt sen, củ năng.', price: 22000 },
        { name: 'Chè bưởi', desc: 'Cùi bưởi giòn, đậu xanh.', price: 25000 },
      ] },
      { name: 'Bánh và kem', dishes: [
        { name: 'Bánh flan', desc: 'Caramel đậm, ăn lạnh.', price: 15000 },
        { name: 'Sữa chua nếp cẩm', desc: 'Sữa chua nhà làm, nếp cẩm dẻo.', price: 22000 },
        { name: 'Rau câu dừa', desc: 'Một trái dừa nhỏ.', price: 20000, off: true },
      ] },
    ],
  },
  {
    owner: 'Đặng Mỹ Linh', name: 'Trà Sữa Mây', desc: 'Trà pha mới mỗi ly, chọn đường và đá theo ý bạn.', cuisine: 'drink', areaId: 6,
    street: '88 Nguyễn Thị Thập, Tân Phong', phone: '0281234506', open: '08:00', close: '22:30', radius: 7, prep: 10, status: 'approved',
    menu: [
      { name: 'Trà sữa', dishes: [
        { name: 'Trà sữa trân châu đường đen', desc: 'Trân châu nấu mỗi giờ.', price: 38000 },
        { name: 'Trà sữa matcha', desc: 'Matcha Nhật, sữa tươi.', price: 42000 },
        { name: 'Hồng trà macchiato', desc: 'Lớp kem cheese mặn ngọt.', price: 35000 },
        { name: 'Sữa tươi trân châu', desc: 'Không trà, ít ngọt.', price: 40000 },
      ] },
      { name: 'Trà trái cây', dishes: [
        { name: 'Trà đào cam sả', desc: 'Đào ngâm, cam vàng, sả.', price: 39000 },
        { name: 'Trà vải', desc: 'Vải thiều, hoa nhài.', price: 36000 },
        { name: 'Cà phê muối', desc: 'Cà phê phin, kem muối.', price: 32000 },
      ] },
      { name: 'Topping', dishes: [
        { name: 'Trân châu đen', desc: 'Thêm một muỗng.', price: 8000, art: 'drink' },
        { name: 'Thạch dừa', desc: 'Thêm một muỗng.', price: 8000, art: 'drink' },
        { name: 'Kem cheese', desc: 'Lớp kem béo mặn.', price: 12000, art: 'drink' },
      ] },
    ],
  },
  {
    owner: 'Võ Thanh Tâm', name: 'Bếp Chay An Lạc', desc: 'Món chay thanh đạm, không dùng đồ chay công nghiệp.', cuisine: 'veg', areaId: 9,
    street: '17 Phan Đình Phùng, Phường 15', phone: '0281234507', open: '07:00', close: '21:00', radius: 6, prep: 15, status: 'approved',
    menu: [
      { name: 'Cơm và mì', dishes: [
        { name: 'Cơm chay thập cẩm', desc: 'Đậu hũ, nấm, rau củ, chả chay.', price: 45000, art: 'rice' },
        { name: 'Mì xào chay', desc: 'Mì trứng chay, cải thìa, nấm rơm.', price: 40000, art: 'noodle' },
        { name: 'Bún riêu chay', desc: 'Nước dùng cà chua, đậu hũ chiên.', price: 42000, art: 'noodle' },
      ] },
      { name: 'Món lẻ', dishes: [
        { name: 'Đậu hũ sốt nấm', desc: 'Đậu hũ non, nấm đông cô.', price: 38000 },
        { name: 'Gỏi cuốn chay', desc: 'Bốn cuốn, chấm tương đậu phộng.', price: 32000 },
        { name: 'Chả giò chay', desc: 'Sáu cuốn chiên giòn.', price: 35000, art: 'snack' },
        { name: 'Canh rong biển', desc: 'Rong biển, đậu hũ, nấm.', price: 25000 },
      ] },
    ],
  },
  {
    owner: 'Ngô Thị Hà', name: 'Bún Bò O Hà', desc: 'Bún bò Huế nấu sáng sớm, bán đến trưa.', cuisine: 'noodle', areaId: 11,
    street: '33 Hoàng Hoa Thám, Phường 6', phone: '0281234508', open: '05:30', close: '11:30', radius: 6, prep: 10, status: 'approved',
    menu: [
      { name: 'Bún bò', dishes: [
        { name: 'Bún bò giò heo', desc: 'Giò heo, bắp bò, sả, mắm ruốc.', price: 55000 },
        { name: 'Bún bò đặc biệt', desc: 'Giò, bắp bò, chả cua, huyết.', price: 65000 },
        { name: 'Bún bò chả cua', desc: 'Thêm chả cua tươi.', price: 60000 },
      ] },
      { name: 'Ăn thêm', dishes: [
        { name: 'Giò heo thêm', desc: 'Một khúc giò.', price: 25000, art: 'grill' },
        { name: 'Chả cua', desc: 'Hai viên.', price: 15000, art: 'snack' },
        { name: 'Nước sương sa', desc: 'Ly vừa.', price: 10000, art: 'drink' },
      ] },
    ],
  },
  {
    owner: 'Cao Thị Lan', name: 'Ăn Vặt Cô Lan', desc: 'Bánh tráng, xiên que, khoai lắc. Đồ ăn vặt làm khi có đơn.', cuisine: 'snack', areaId: 10,
    street: '77 Điện Biên Phủ, Phường 15', phone: '0281234509', open: '11:00', close: '23:00', radius: 7, prep: 10, status: 'approved',
    menu: [
      { name: 'Bánh tráng', dishes: [
        { name: 'Bánh tráng trộn', desc: 'Khô bò, trứng cút, xoài, rau răm.', price: 25000 },
        { name: 'Bánh tráng nướng', desc: 'Trứng, hành, xúc xích, phô mai.', price: 20000 },
      ] },
      { name: 'Chiên', dishes: [
        { name: 'Xiên que chiên', desc: 'Năm xiên hỗn hợp.', price: 30000 },
        { name: 'Cá viên chiên', desc: 'Chiên giòn, tương ớt.', price: 25000 },
        { name: 'Khoai tây lắc', desc: 'Vị phô mai hoặc rong biển.', price: 28000 },
        { name: 'Nem chua rán', desc: 'Mười cái.', price: 30000 },
        { name: 'Bắp xào', desc: 'Bắp, tép khô, hành phi.', price: 22000, off: true },
      ] },
    ],
  },
  {
    owner: 'Lý Văn Phúc', name: 'Cơm Gà Xối Mỡ Thủ Đức', desc: 'Da gà giòn rụm, cơm chiên vàng, canh chua đi kèm.', cuisine: 'rice', areaId: 13,
    street: '120 Võ Văn Ngân', phone: '0281234510', open: '10:00', close: '21:30', radius: 9, prep: 18, status: 'approved',
    menu: [
      { name: 'Cơm gà', dishes: [
        { name: 'Cơm gà xối mỡ', desc: 'Đùi gà góc tư chiên xối mỡ.', price: 50000 },
        { name: 'Cơm gà chiên nước mắm', desc: 'Gà chiên sốt nước mắm tỏi.', price: 52000 },
        { name: 'Cơm gà quay', desc: 'Gà quay da giòn.', price: 52000 },
        { name: 'Cơm sườn non', desc: 'Sườn non rim mặn ngọt.', price: 55000 },
      ] },
      { name: 'Món phụ', dishes: [
        { name: 'Canh chua', desc: 'Canh chua cá lóc.', price: 15000 },
        { name: 'Gỏi gà', desc: 'Gà xé, bắp cải, rau răm.', price: 45000, art: 'veg' },
      ] },
    ],
  },
  {
    owner: 'Phan Thị Sáu', name: 'Bánh Cuốn Nóng Bà Sáu', desc: 'Bánh cuốn tráng mỏng, nhân thịt và mộc nhĩ.', cuisine: 'snack', areaId: 5,
    street: '15 Hậu Giang, Phường 2', phone: '0281234511', open: '06:00', close: '14:00', radius: 5, prep: 10, status: 'pending',
    menu: [{ name: 'Bánh cuốn', dishes: [
      { name: 'Bánh cuốn nhân thịt', desc: 'Một đĩa 8 cái, chả lụa, hành phi.', price: 35000 },
      { name: 'Bánh cuốn chả quế', desc: 'Kèm chả quế thơm.', price: 42000 },
    ] }],
  },
  {
    owner: 'Trịnh Văn Biển', name: 'Hải Sản Biển Xanh', desc: 'Hải sản tươi sống, chế biến theo yêu cầu.', cuisine: 'grill', areaId: 3,
    street: '5 Tôn Đản, Phường 13', phone: '0281234512', open: '16:00', close: '23:30', radius: 6, prep: 30, status: 'rejected',
    reason: 'Giấy phép kinh doanh chưa hợp lệ. Hãy bổ sung giấy phép còn hạn rồi đăng ký lại.',
    menu: [{ name: 'Hải sản', dishes: [{ name: 'Ốc hương rang muối', desc: 'Một đĩa 500g.', price: 150000 }] }],
  },
]
