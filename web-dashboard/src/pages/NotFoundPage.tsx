import { Link } from 'react-router-dom'
import { Card, CardBody, CardHeader, CardTitle } from '../components/ui/Card'

export function NotFoundPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Not found</CardTitle>
      </CardHeader>
      <CardBody>
        <div className="text-[13px] text-muted">The requested page does not exist.</div>
        <div className="mt-3">
          <Link className="text-[13px] text-accent underline underline-offset-4" to="/dashboard">
            Return to dashboard
          </Link>
        </div>
      </CardBody>
    </Card>
  )
}

