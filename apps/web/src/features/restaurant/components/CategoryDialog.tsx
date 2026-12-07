import { Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField } from '@mui/material'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { api, ApiError, qk } from '../../../api/client'
import { useToast } from '../../../components/Toast'

interface Props {
  open: boolean
  /** Có `category` là đổi tên, không có là thêm mới. */
  category: { id: number; name: string } | null
  onClose: () => void
  onDone: (id: number) => void
}

function Form({ category, onClose, onDone }: Omit<Props, 'open'>) {
  const qc = useQueryClient()
  const toast = useToast()
  const [name, setName] = useState(category?.name ?? '')
  const [error, setError] = useState('')

  const save = useMutation({
    mutationFn: (n: string) => (category ? api.restaurant.updateCategory(category.id, { name: n }) : api.restaurant.createCategory(n)),
    onSuccess: (c, n) => {
      qc.invalidateQueries({ queryKey: qk.myMenu })
      toast.success(category ? `Đã đổi tên danh mục thành ${n}` : `Đã thêm danh mục ${n}`)
      onDone(c.id)
    },
    onError: (e: Error) => setError(e instanceof ApiError ? (e.fields?.name ?? e.message) : e.message),
  })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const n = name.trim()
    if (n.length < 2) return setError('Tên danh mục có ít nhất 2 ký tự.')
    setError('')
    save.mutate(n)
  }

  return (
    <form onSubmit={submit} noValidate>
      <DialogTitle id="cat-title">{category ? 'Đổi tên danh mục' : 'Thêm danh mục'}</DialogTitle>
      <DialogContent>
        <TextField
          autoFocus fullWidth margin="dense" label="Tên danh mục" value={name} onChange={(e) => { setName(e.target.value); setError('') }}
          error={!!error} helperText={error || 'Ví dụ: Món chính, Đồ uống, Ăn kèm.'} slotProps={{ htmlInput: { maxLength: 50 } }}
        />
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button color="inherit" onClick={onClose}>Đóng</Button>
        <Button type="submit" variant="contained" disabled={save.isPending}>{category ? 'Lưu tên' : 'Thêm danh mục'}</Button>
      </DialogActions>
    </form>
  )
}

export function CategoryDialog({ open, ...rest }: Props) {
  return (
    <Dialog open={open} onClose={rest.onClose} maxWidth="xs" fullWidth aria-labelledby="cat-title">
      <Form {...rest} />
    </Dialog>
  )
}
