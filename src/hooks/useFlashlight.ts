import { createContext, useContext } from 'react'

export const FlashlightContext = createContext({ enabled: false, toggle: () => {} })
export const useFlashlight = () => useContext(FlashlightContext)
