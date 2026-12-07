import { Link } from 'react-router-dom'
import { ArrowLeft, Compass } from 'lucide-react'
import { Button } from '@/components/ui'

export function NotFound() {
  return (
    <div className="grid min-h-full place-items-center bg-canvas px-6">
      <div className="max-w-md text-center">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-brand-100 text-brand-700">
          <Compass size={26} />
        </div>
        <p className="mt-5 text-xs font-semibold uppercase tracking-wide text-brand-700">Erro 404</p>
        <h1 className="mt-1 text-2xl font-semibold">Página não encontrada</h1>
        <p className="mt-2 text-sm text-ink-500">
          O endereço pode ter mudado ou o link está incompleto. Volte para o painel e continue de lá.
        </p>
        <Link to="/" className="mt-6 inline-flex">
          <Button>
            <ArrowLeft size={16} /> Voltar ao painel
          </Button>
        </Link>
      </div>
    </div>
  )
}
