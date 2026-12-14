import { Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, TextField } from '@mui/material'
import { useState } from 'react'

import { t } from '../i18n'
interface ConfirmProps {
  open: boolean
  title: string
  message?: string
  confirmLabel: string
  tone?: 'default' | 'danger'
  busy?: boolean
  onConfirm: () => void
  onClose: () => void
}

/** Xác nhận trước việc không hoàn tác được. Nút xác nhận mang tên đúng hành động, không phải "OK". */
export function ConfirmDialog({ open, title, message, confirmLabel, tone = 'default', busy, onConfirm, onClose }: ConfirmProps) {
  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth aria-labelledby="confirm-title">
      <DialogTitle id="confirm-title">{title}</DialogTitle>
      {message ? <DialogContent><DialogContentText>{message}</DialogContentText></DialogContent> : null}
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} color="inherit">{t('Không, quay lại')}</Button>
        <Button variant="contained" color={tone === 'danger' ? 'error' : 'primary'} onClick={onConfirm} disabled={busy} autoFocus>{confirmLabel}</Button>
      </DialogActions>
    </Dialog>
  )
}

interface ReasonProps {
  open: boolean
  title: string
  label?: string
  confirmLabel: string
  required?: boolean
  busy?: boolean
  onConfirm: (reason: string) => void
  onClose: () => void
}

/** Hỏi lý do (từ chối đơn, hủy đơn, giao không được). */
export function ReasonDialog({ open, title, label = t('Lý do'), confirmLabel, required = true, busy, onConfirm, onClose }: ReasonProps) {
  const [reason, setReason] = useState('')
  const [touched, setTouched] = useState(false)
  const tooShort = required && reason.trim().length < 3
  const close = () => { setReason(''); setTouched(false); onClose() }
  return (
    <Dialog open={open} onClose={close} maxWidth="xs" fullWidth aria-labelledby="reason-title" slotProps={{ transition: { onExited: () => { setReason(''); setTouched(false) } } }}>
      <DialogTitle id="reason-title">{title}</DialogTitle>
      <DialogContent>
        <TextField
          autoFocus fullWidth multiline minRows={2} margin="dense" label={label} value={reason}
          onChange={(e) => { setReason(e.target.value); setTouched(true) }}
          error={touched && tooShort} helperText={touched && tooShort ? t('Nhập ít nhất 3 ký tự để người liên quan hiểu lý do.') : ' '}
          slotProps={{ htmlInput: { maxLength: 300 } }}
        />
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={close} color="inherit">{t('Không, quay lại')}</Button>
        <Button variant="contained" color="error" disabled={busy} onClick={() => { setTouched(true); if (!tooShort) { onConfirm(reason.trim()); setReason(''); setTouched(false) } }}>{confirmLabel}</Button>
      </DialogActions>
    </Dialog>
  )
}
