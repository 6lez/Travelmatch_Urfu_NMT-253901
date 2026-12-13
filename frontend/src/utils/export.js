import { downloadXlsx } from './xlsx.js'

function escapeCell(value) {
  return `"${String(value ?? '').replace(/"/g, '""')}"`
}

// Выгрузка таблицы в XLSX (см. utils/xlsx.js): ячейки-строки и числа,
// файл открывается в Excel и Google Таблицах без предупреждений.
export function downloadXlsxTable(filename, sheet, rows) {
  downloadXlsx(filename, { sheet, rows })
}

export function downloadCsv(filename, rows) {
  const csv = rows.map((row) => row.map(escapeCell).join(';')).join('\r\n')
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')

  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
