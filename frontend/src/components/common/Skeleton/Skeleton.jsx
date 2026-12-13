import styles from './Skeleton.module.css'

const VARIANTS = {
  line: 'line',
  lineLg: 'lineLg',
  media: 'media',
  button: 'button',
  circle: 'circle',
}

function Skeleton({ variant = 'line', width, height, className = '' }) {
  const resolved = VARIANTS[variant] ?? 'line'
  const classes = [styles.skeleton, styles[resolved], className].filter(Boolean).join(' ')
  const style = {}

  if (width) style.width = width
  if (height) style.height = height

  return <span className={classes} style={style} aria-hidden="true" />
}

export default Skeleton
