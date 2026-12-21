import { Link } from 'react-router-dom'
import { Compass } from 'lucide-react'
import { EmptyState } from '../components/ui/StateViews.jsx'

export function NotFoundPage() {
  return (
    <div className="auth-page">
      <div className="card" style={{ maxWidth: 460, width: '100%' }}>
        <EmptyState
          icon={<Compass size={22} />}
          title="Page not found"
          description="The route you requested does not exist."
          action={
            <Link to="/dashboard" className="btn btn-primary">
              Go to Dashboard
            </Link>
          }
        />
      </div>
    </div>
  )
}
