import { ReactNode } from 'react'
import Header from './Header'

interface LayoutProps {
  children: ReactNode
  onNewBooking?: () => void
  openRequests: number
}

export default function Layout({ children, onNewBooking, openRequests }: LayoutProps) {
  return (
    <div className="min-h-screen bg-gray-50">
      <Header onNewBooking={onNewBooking} openRequests={openRequests} />
      <main className="max-w-full">
        {children}
      </main>
    </div>
  )
}
