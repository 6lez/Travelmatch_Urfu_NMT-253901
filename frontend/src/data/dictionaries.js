// Локальные справочники интерфейса. Данные поездок приходят из FastAPI.

export const EMPLOYEES = [
  { id: 1, fullName: 'Ефимова Анна Игоревна', role: 'TRAVEL_MANAGER', department: 'маркетинг' },
  { id: 2, fullName: 'Кокорин Павел Сергеевич', role: 'EMPLOYEE', department: 'производство' },
  {
    id: 3,
    fullName: 'Гребенкина Анна Викторовна',
    role: 'MANAGER',
    department: 'тревел-отдел',
  },
  { id: 4, fullName: 'Смирнова Ольга Викторовна', role: 'EMPLOYEE', department: 'ИТ' },
]

export const CURRENT_EMPLOYEE_ID = 1

export const ROLES = {
  EMPLOYEE: 'Сотрудник',
  MANAGER: 'Руководитель',
  TRAVEL_MANAGER: 'Тревел-менеджер',
  ADMIN: 'Администратор',
}

export const STATUS = {
  DRAFT: 'Черновик',
  VARIANTS_READY: 'Варианты готовы',
  SELECTED: 'Вариант выбран',
  APPROVED: 'Согласовано',
  REJECTED: 'Отклонено',
}

export const STATUS_TONE = {
  DRAFT: 'outline',
  VARIANTS_READY: 'info',
  SELECTED: 'selected',
  APPROVED: 'success',
  REJECTED: 'danger',
}

export const TRANSFER_TYPE = {
  PLANE: 'Самолёт',
  TRAIN: 'Поезд',
  BUS: 'Автобус',
  MINIVAN: 'Минивэн',
  OTHER: 'Прочее',
}

export const TRAVEL_STYLE = {
  active: 'Активный',
  relaxed: 'Спокойный',
  mixed: 'Смешанный',
}

export const TRAVEL_STYLE_VALUES = Object.keys(TRAVEL_STYLE)

export const HISTORY_TYPE = {
  CREATED: 'Заявка создана',
  VARIANTS_READY: 'Варианты готовы',
  APPROVED: 'Заявка согласована',
}
