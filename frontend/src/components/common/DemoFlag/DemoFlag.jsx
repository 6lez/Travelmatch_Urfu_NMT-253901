import Icon from '../Icon/Icon.jsx'
import styles from './DemoFlag.module.css'

function DemoFlag({ children = 'Демонстрационные данные' }) {
  return (
    <span className={styles.flag}>
      <Icon name="info" size="sm" />
      {children}
    </span>
  )
}

export default DemoFlag
