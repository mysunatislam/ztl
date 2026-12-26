import { Link } from 'react-router-dom'
import { Card, Page } from '../ui.tsx'
import { ALL_ROUTES } from '../routes.ts'
export default function NotFound() {
  return <Page title="Page not found" lead="This address does not exist. Here is every page that does."><Card><ul className="grid gap-x-4 sm:grid-cols-2 lg:grid-cols-3">{ALL_ROUTES.map((r) => <li key={r.path}><Link to={r.path} className="flex min-h-11 items-center">{r.title}</Link></li>)}</ul></Card></Page>
}
