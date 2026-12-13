import { STATUS, STATUS_TONE } from '../../../data/dictionaries.js'
import Badge from '../Badge/Badge.jsx'

const TONE_MAP = {
  neutral: 'neutral',
  info: 'brand',
  warning: 'warning',
  success: 'success',
  danger: 'danger',
  selected: 'selected',
  outline: 'outline',
}

function StatusBadge({ status, tone, dot = true }) {
  const source = tone ?? STATUS_TONE[status] ?? 'neutral'
  const resolvedTone = TONE_MAP[source] ?? 'neutral'

  return (
    <Badge tone={resolvedTone} dot={dot}>
      {STATUS[status] ?? status}
    </Badge>
  )
}

export default StatusBadge
