import type { GridColDef, GridValidRowModel } from '@mui/x-data-grid'
import { enUS, viVN } from '@mui/x-data-grid/locales'
import { useMemo } from 'react'
import { useI18n } from './index'

/**
 * Chữ của bảng DataGrid theo ngôn ngữ. `extra` là các dòng riêng của từng bảng, viết bằng tiếng Việt
 * (ví dụ `{ noRowsLabel: 'Không có đơn nào' }`) và được dịch bằng từ điển.
 */
export function useGridText(extra: Record<string, string> = {}) {
  const { lang, t } = useI18n()
  const key = JSON.stringify(extra)
  return useMemo(() => {
    const base = (lang === 'vi' ? viVN : enUS).components.MuiDataGrid.defaultProps.localeText
    const own = Object.fromEntries(Object.entries(extra).map(([k, v]) => [k, t(v)]))
    return { ...base, ...own } as typeof base
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, t, key])
}

/**
 * Cột bảng được khai báo ở phạm vi module với tên cột tiếng Việt. Hook này trả về bản đã dịch tên cột,
 * dựng lại mỗi khi đổi ngôn ngữ (DataGrid chỉ vẽ lại tiêu đề khi mảng cột đổi).
 */
export function useGridColumns<T extends GridValidRowModel>(columns: GridColDef<T>[]): GridColDef<T>[] {
  const { lang, t } = useI18n()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => columns.map((c) => (c.headerName ? { ...c, headerName: t(c.headerName) } : c)), [columns, lang])
}
