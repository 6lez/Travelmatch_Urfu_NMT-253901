import { useContext } from 'react'
import { TripContext } from './TripContext.js'

export function useTrip() {
  const context = useContext(TripContext)

  if (!context) {
    throw new Error('useTrip должен использоваться внутри TripProvider')
  }

  return context
}
