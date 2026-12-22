import React, { useEffect } from 'react'
import { useAppStore } from './store/useAppStore'
import { Dashboard } from './components/Dashboard'
import { StudioLayout } from './components/StudioLayout'

export default function App() {
  const { activeBook, init } = useAppStore()

  useEffect(() => {
    init()
  }, [init])

  return activeBook ? <StudioLayout /> : <Dashboard />
}
