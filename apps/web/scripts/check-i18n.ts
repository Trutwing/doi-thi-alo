/**
 * Dò chỗ chưa dịch: mọi chuỗi tiếng Việt trong mã giao diện phải có trong từ điển src/i18n/en.
 * Chạy: npm run i18n:check -w @dta/web   (thoát mã 1 nếu còn thiếu)
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { parseAst } from 'rolldown/parseAst'
import { dicts, en } from '../src/i18n/en/index.ts'

const root = resolve(import.meta.dirname, '../src')
/** Tên riêng và thông báo dành cho lập trình viên, giữ nguyên. */
const KEEP = new Set(['Đói Thì Alo', 'Tiếng Việt', 'Ngôn ngữ', 'useAuth cần nằm trong AuthProvider', 'useCart cần nằm trong CartProvider', 'useToast cần nằm trong ToastProvider', 'useDeliveryArea cần nằm trong LocationProvider'])
const VI = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđĐÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸ]/

/** Bảng dữ liệu có tên món tiếng Việt làm khóa tra cứu (khớp seed), không phải chữ hiện lên màn hình. */
const DATA_FILES = new Set(['components/foodPhotos.ts'])
const files: string[] = []
const walk = (dir: string) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) { if (p !== join(root, 'i18n', 'en')) walk(p) } else if (/\.tsx?$/.test(name) && !DATA_FILES.has(relative(root, p).replace(/\\/g, '/'))) files.push(p)
  }
}
walk(root)
// Nhãn dùng chung (trạng thái đơn, tên nút...) nằm trong packages/shared và được dịch lúc vẽ.
walk(resolve(import.meta.dirname, '../../../packages/shared/src'))

const missing: string[] = []
const dynamic: string[] = []
const bare: string[] = []
const WRAPPERS = new Set(['t', 'tx', 'tr', 'translateText', 'useTitle'])
const literals = new Set<string>()

interface Node { type: string; start: number; end: number; [k: string]: unknown }

for (const file of files) {
  const text = readFileSync(file, 'utf8')
  const ast = parseAst(text, { lang: file.endsWith('x') ? 'tsx' : 'ts' }) as unknown as Node
  const lineOf = (pos: number) => text.slice(0, pos).split('\n').length
  const where = (n: Node) => `${relative(root, file)}:${lineOf(n.start)}`
  const check = (n: Node, value: string) => {
    literals.add(value)
    if (VI.test(value) && !KEEP.has(value) && !(value in en) && !(value + '_other' in en)) missing.push(`${where(n)}  ${JSON.stringify(value)}`)
  }
  const visit = (n: unknown, parent?: Node) => {
    if (Array.isArray(n)) { n.forEach((c) => visit(c, parent)); return }
    if (!n || typeof n !== 'object') return
    const node = n as Node
    if (typeof node.type !== 'string') return
    const wrapped = parent?.type === 'CallExpression' && (parent.callee as Node).type === 'Identifier' && WRAPPERS.has(String((parent.callee as { name: string }).name))
    // Khóa không dấu ("Doanh thu", "Shipper") không bị bộ dò chữ Việt bắt được: kiểm riêng ở chỗ gọi t()/tx().
    if (node.type === 'CallExpression' && (node.callee as Node).type === 'Identifier' && ['t', 'tx'].includes(String((node.callee as { name: string }).name))) {
      const first = (node.arguments as Node[])[0]
      if (first?.type === 'Literal' && typeof first.value === 'string' && first.value.trim() && !VI.test(first.value) && !KEEP.has(first.value) && !(first.value in en) && !(first.value + '_other' in en)) missing.push(`${where(first)}  ${JSON.stringify(first.value)}`)
    }
    if (node.type === 'Literal' && typeof node.value === 'string') {
      if (parent?.type !== 'ImportDeclaration' && parent?.type !== 'ExportNamedDeclaration' && parent?.type !== 'ExportAllDeclaration') {
        check(node, node.value)
        if (VI.test(node.value) && !KEEP.has(node.value) && !wrapped) bare.push(`${where(node)}  ${JSON.stringify(node.value)}`)
      }
    } else if (node.type === 'JSXText') {
      const v = String(node.value).replace(/\s+/g, ' ').trim()
      if (v) { check(node, v); if (VI.test(v) && !KEEP.has(v)) bare.push(`${where(node)}  ${JSON.stringify(v)}`) }
    } else if (node.type === 'TemplateLiteral') {
      const quasis = node.quasis as { value: { cooked: string } }[]
      const exprs = node.expressions as unknown[]
      if (exprs.length === 0) { check(node, quasis[0].value.cooked); if (VI.test(quasis[0].value.cooked) && !wrapped) bare.push(`${where(node)}  ${JSON.stringify(quasis[0].value.cooked)}`) }
      else if (quasis.some((q) => VI.test(q.value.cooked.replace(/Đói Thì Alo|đ$/g, '')))) dynamic.push(`${where(node)}  ${text.slice(node.start, node.end).replace(/\s+/g, ' ').slice(0, 110)}`)
    }
    for (const [k, v] of Object.entries(node)) if (k !== 'type' && typeof v === 'object') visit(v, node)
  }
  visit(ast)
}

const conflicts: string[] = []
const seen = new Map<string, [string, string]>()
for (const [file, d] of Object.entries(dicts)) {
  for (const [k, v] of Object.entries(d)) {
    const prev = seen.get(k)
    if (prev && prev[1] !== v) conflicts.push(`${JSON.stringify(k)}: ${prev[0]} = ${JSON.stringify(prev[1])}, ${file} = ${JSON.stringify(v)}`)
    else if (!prev) seen.set(k, [file, v])
  }
}

// Chuỗi máy chủ (server.ts) nằm ở apps/api nên không thấy trong mã giao diện.
const orphan = Object.keys(en).filter((k) => !k.includes('{{') && !literals.has(k) && !/_(one|other)$/.test(k) && !(k in dicts.server))

const show = (title: string, list: string[]) => { if (list.length) console.log(`\n${title} (${list.length})\n${list.map((l) => '  ' + l).join('\n')}`) }
show('Chưa có trong từ điển', missing)
show('Chuỗi ghép bằng ${...} (dùng t(\'... {{biến}}\', { biến }) thay vì ghép)', dynamic)
if (process.argv.includes('--bare')) show('Chuỗi nằm ngoài lời gọi t() (đúng nếu là hằng số được dịch lúc vẽ, sai nếu hiện thẳng lên màn hình)', bare)
show('Cùng một khóa, hai bản dịch khác nhau (giữ một, dùng lại của file có trước)', conflicts)
show('Khóa trong từ điển không thấy trong mã (có thể gõ sai so với bản gốc)', orphan)
if (!missing.length && !dynamic.length) console.log('Đủ bản dịch.')
process.exit(missing.length || dynamic.length || conflicts.length ? 1 : 0)
