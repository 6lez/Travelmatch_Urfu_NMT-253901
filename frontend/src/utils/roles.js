export const ROLE_ADMIN = 'ADMIN'
export const ROLE_MANAGER = 'MANAGER'
export const ROLE_TRAVEL_MANAGER = 'TRAVEL_MANAGER'
export const ROLE_EMPLOYEE = 'EMPLOYEE'

export function getRoleCode(user) {
  return user?.roleCode || ROLE_EMPLOYEE
}

export function isAdmin(user) {
  return getRoleCode(user) === ROLE_ADMIN
}

export function isTravelManager(user) {
  return getRoleCode(user) === ROLE_TRAVEL_MANAGER
}

// Аналитика и подбор фильтров — не для рядового сотрудника (требование тимлида).
export function canViewAnalytics(user) {
  return [ROLE_ADMIN, ROLE_MANAGER, ROLE_TRAVEL_MANAGER].includes(getRoleCode(user))
}

// Пункт «Аналитика» скрыт из навигации для всех ролей (требование тимлида, 10.12.2026).
// Страница и маршрут /analytics остаются на месте — вернуть пункт можно флагом true.
export const SHOW_ANALYTICS_NAV = false

export function canViewFilters(user) {
  return canViewAnalytics(user)
}

// Сотрудники и роли — только администратору компании.
export function canViewEmployees(user) {
  return isAdmin(user)
}

// Справочники — только тревел-менеджеру.
export function canViewDirectory(user) {
  return isTravelManager(user)
}

// Инициатора выбирает только тревел-менеджер (и админ как суперпользователь).
// Сотрудник оформляет заявку только на себя.
export function canChooseInitiator(user) {
  return isTravelManager(user) || isAdmin(user)
}

// Подтверждать заявку (PATCH /applications) может только менеджер или тревел-менеджер.
// Сотруднику сервер разрешает лишь создать заявку (POST /applications).
export function canConfirmApplication(user) {
  const role = getRoleCode(user)
  return role === ROLE_MANAGER || role === ROLE_TRAVEL_MANAGER
}
