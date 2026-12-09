import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { BookOpen, ExternalLink, Search, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { api } from '@/lib/api'
import { useAuth } from '@/stores/auth'
import type { Book } from '@/types'
import { Badge, Button, Card, EmptyState, Input, PageHeader, Select, Skeleton } from '@/components/ui'

export function Library() {
  const user = useAuth((state) => state.user)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')

  const { data: books = [], isLoading } = useQuery({
    queryKey: ['library', 'books'],
    queryFn: api.library.books,
  })

  const categories = useMemo(
    () => [...new Set(books.map((book) => book.category).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [books],
  )

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return books.filter((book) => {
      if (category && book.category !== category) return false
      if (!term) return true
      return (
        book.title.toLowerCase().includes(term) ||
        book.author.toLowerCase().includes(term) ||
        (book.description ?? '').toLowerCase().includes(term)
      )
    })
  }, [books, search, category])

  const grouped = useMemo(() => {
    const map = new Map<string, Book[]>()
    for (const book of filtered) {
      const list = map.get(book.category) ?? []
      list.push(book)
      map.set(book.category, list)
    }
    return [...map.entries()]
  }, [filtered])

  return (
    <div className="space-y-5">
      <PageHeader
        title="Biblioteca"
        description="Livros gratuitos e de domínio público para cuidar do dinheiro e da vida."
        actions={
          (user?.type ?? user?.role) === 'admin' ? (
            <Link to="/curadoria">
              <Button variant="secondary">
                <ShieldCheck size={15} /> Curadoria
              </Button>
            </Link>
          ) : null
        }
      />

      <Card className="p-3">
        <div className="grid gap-2 sm:grid-cols-[1fr_220px]">
          <div className="relative">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
            <Input
              className="pl-9"
              placeholder="Buscar por título, autor ou tema…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <Select value={category} onChange={(event) => setCategory(event.target.value)} aria-label="Categoria">
            <option value="">Todas as categorias</option>
            {categories.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </Select>
        </div>
      </Card>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((index) => (
            <Skeleton key={index} className="h-40" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<BookOpen size={22} />}
          title={books.length === 0 ? 'A biblioteca está sendo montada' : 'Nenhum livro encontrado'}
          description={
            books.length === 0
              ? 'Os administradores ainda não cadastraram livros. Volte em breve ou sugira um título.'
              : 'Tente outro termo ou remova o filtro de categoria.'
          }
        />
      ) : (
        <div className="space-y-8">
          {grouped.map(([groupName, items]) => (
            <section key={groupName}>
              <div className="mb-3 flex items-center gap-2">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-500">{groupName}</h2>
                <span className="text-xs text-ink-400">{items.length}</span>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {items.map((book) => (
                  <Card key={book.id} className="flex gap-3 p-4">
                    <div className="grid h-24 w-16 shrink-0 place-items-center overflow-hidden rounded-md bg-brand-800 text-white">
                      {book.coverUrl ? (
                        <img
                          src={book.coverUrl}
                          alt={`Capa de ${book.title}`}
                          className="h-full w-full object-cover"
                          loading="lazy"
                        />
                      ) : (
                        <BookOpen size={22} className="text-white/70" />
                      )}
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col">
                      <h3 className="text-sm font-semibold leading-snug text-ink-900">{book.title}</h3>
                      <p className="text-xs text-ink-500">{book.author}</p>
                      {book.description ? (
                        <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-ink-500">{book.description}</p>
                      ) : null}
                      <div className="mt-auto flex items-center gap-2 pt-2">
                        <a href={book.pdfUrl} target="_blank" rel="noreferrer noopener">
                          <Button variant="secondary" size="sm">
                            <ExternalLink size={13} /> Ler PDF
                          </Button>
                        </a>
                        {book.source ? <Badge tone="neutral">{book.source}</Badge> : null}
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <p className="text-[11px] text-ink-400">
        Os links abrem em uma nova aba. Nenhum arquivo é armazenado pelo Kalisto.
      </p>
    </div>
  )
}
