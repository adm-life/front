import { useEffect, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { BookOpen, Pencil, Plus, ShieldCheck, Trash2, Youtube } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import type { Book, Video, VideoTrack } from '@/types'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  Segmented,
  Select,
  Textarea,
} from '@/components/ui'

type Tab = 'books' | 'videos'

const TRACK_LABELS: Record<VideoTrack, string> = {
  financas: 'Finanças',
  saude: 'Saúde e bem-estar',
  estilo: 'Estilo e vestimenta',
}

export function Curatorship() {
  const queryClient = useQueryClient()
  const [tab, setTab] = useState<Tab>('books')
  const [bookModal, setBookModal] = useState(false)
  const [videoModal, setVideoModal] = useState(false)
  const [editingBook, setEditingBook] = useState<Book | null>(null)
  const [editingVideo, setEditingVideo] = useState<Video | null>(null)
  const [deletingBook, setDeletingBook] = useState<Book | null>(null)
  const [deletingVideo, setDeletingVideo] = useState<Video | null>(null)

  const [bookTitle, setBookTitle] = useState('')
  const [bookAuthor, setBookAuthor] = useState('')
  const [bookPdfUrl, setBookPdfUrl] = useState('')
  const [bookCategory, setBookCategory] = useState('Finanças pessoais')
  const [bookCoverUrl, setBookCoverUrl] = useState('')
  const [bookSource, setBookSource] = useState('')
  const [bookDescription, setBookDescription] = useState('')
  const [bookError, setBookError] = useState('')

  const [videoTitle, setVideoTitle] = useState('')
  const [videoChannel, setVideoChannel] = useState('')
  const [videoYoutubeId, setVideoYoutubeId] = useState('')
  const [videoTrack, setVideoTrack] = useState<VideoTrack>('financas')
  const [videoPosition, setVideoPosition] = useState('0')
  const [videoDescription, setVideoDescription] = useState('')
  const [videoError, setVideoError] = useState('')

  const { data: books = [] } = useQuery({ queryKey: ['library', 'books'], queryFn: api.library.books })
  const { data: videos = [] } = useQuery({ queryKey: ['library', 'videos'], queryFn: api.library.videos })

  useEffect(() => {
    if (!bookModal) return
    setBookError('')
    if (editingBook) {
      setBookTitle(editingBook.title)
      setBookAuthor(editingBook.author)
      setBookPdfUrl(editingBook.pdfUrl)
      setBookCategory(editingBook.category)
      setBookCoverUrl(editingBook.coverUrl ?? '')
      setBookSource(editingBook.source ?? '')
      setBookDescription(editingBook.description ?? '')
    } else {
      setBookTitle('')
      setBookAuthor('')
      setBookPdfUrl('')
      setBookCategory('Finanças pessoais')
      setBookCoverUrl('')
      setBookSource('')
      setBookDescription('')
    }
  }, [bookModal, editingBook])

  useEffect(() => {
    if (!videoModal) return
    setVideoError('')
    if (editingVideo) {
      setVideoTitle(editingVideo.title)
      setVideoChannel(editingVideo.channel)
      setVideoYoutubeId(editingVideo.youtubeId)
      setVideoTrack(editingVideo.track)
      setVideoPosition(String(editingVideo.position))
      setVideoDescription(editingVideo.description ?? '')
    } else {
      setVideoTitle('')
      setVideoChannel('')
      setVideoYoutubeId('')
      setVideoTrack('financas')
      setVideoPosition('0')
      setVideoDescription('')
    }
  }, [videoModal, editingVideo])

  const saveBook = useMutation({
    mutationFn: async () => {
      const payload = {
        title: bookTitle.trim(),
        author: bookAuthor.trim(),
        pdfUrl: bookPdfUrl.trim(),
        category: bookCategory.trim() || 'Desenvolvimento pessoal',
        coverUrl: bookCoverUrl.trim() || null,
        source: bookSource.trim() || null,
        description: bookDescription.trim() || null,
      }
      if (editingBook) return api.library.updateBook(editingBook.id, payload)
      return api.library.createBook(payload)
    },
    onSuccess: () => {
      toast.success(editingBook ? 'Livro atualizado.' : 'Livro adicionado.')
      setBookModal(false)
      setEditingBook(null)
      void queryClient.invalidateQueries({ queryKey: ['library', 'books'] })
    },
    onError: (error: Error) => setBookError(error.message),
  })

  const saveVideo = useMutation({
    mutationFn: async () => {
      const payload = {
        title: videoTitle.trim(),
        channel: videoChannel.trim(),
        youtubeId: videoYoutubeId.trim(),
        track: videoTrack,
        position: Number(videoPosition) || 0,
        description: videoDescription.trim() || null,
      }
      if (editingVideo) return api.library.updateVideo(editingVideo.id, payload)
      return api.library.createVideo(payload)
    },
    onSuccess: () => {
      toast.success(editingVideo ? 'Vídeo atualizado.' : 'Vídeo adicionado.')
      setVideoModal(false)
      setEditingVideo(null)
      void queryClient.invalidateQueries({ queryKey: ['library', 'videos'] })
    },
    onError: (error: Error) => setVideoError(error.message),
  })

  const removeBook = useMutation({
    mutationFn: (id: string) => api.library.removeBook(id),
    onSuccess: () => {
      toast.success('Livro removido.')
      setDeletingBook(null)
      void queryClient.invalidateQueries({ queryKey: ['library', 'books'] })
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const removeVideo = useMutation({
    mutationFn: (id: string) => api.library.removeVideo(id),
    onSuccess: () => {
      toast.success('Vídeo removido.')
      setDeletingVideo(null)
      void queryClient.invalidateQueries({ queryKey: ['library', 'videos'] })
    },
    onError: (error: Error) => toast.error(error.message),
  })

  return (
    <div className="space-y-5">
      <PageHeader
        title="Curadoria"
        description="Área de administração: mantenha a biblioteca e as trilhas de vídeos atualizadas para todos."
        actions={
          <Segmented
            value={tab}
            onChange={setTab}
            options={[
              { value: 'books', label: `Livros (${books.length})` },
              { value: 'videos', label: `Vídeos (${videos.length})` },
            ]}
          />
        }
      />

      <div className="flex items-center gap-2 rounded-lg border border-accent-200 bg-accent-50 px-3 py-2 text-xs text-accent-800">
        <ShieldCheck size={15} /> Apenas administradores podem criar ou editar itens da biblioteca.
      </div>

      {tab === 'books' ? (
        <>
          <div className="flex justify-end">
            <Button
              onClick={() => {
                setEditingBook(null)
                setBookModal(true)
              }}
            >
              <Plus size={15} /> Novo livro
            </Button>
          </div>

          {books.length === 0 ? (
            <EmptyState
              icon={<BookOpen size={22} />}
              title="Nenhum livro cadastrado"
              description="Adicione links de PDFs gratuitos e de domínio público para começar a biblioteca."
            />
          ) : (
            <Card className="overflow-hidden">
              <div className="divide-y divide-ink-300/40">
                {books.map((book) => (
                  <div key={book.id} className="flex items-center gap-3 px-4 py-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-brand-100 text-brand-700">
                      <BookOpen size={17} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{book.title}</p>
                      <p className="truncate text-xs text-ink-500">
                        {book.author} · {book.category}
                      </p>
                    </div>
                    <a
                      href={book.pdfUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="hidden text-xs font-medium text-brand-700 hover:underline sm:block"
                    >
                      PDF
                    </a>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => {
                        setEditingBook(book)
                        setBookModal(true)
                      }}
                      aria-label="Editar livro"
                    >
                      <Pencil size={15} />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => setDeletingBook(book)} aria-label="Remover livro">
                      <Trash2 size={15} className="text-red-500" />
                    </Button>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </>
      ) : (
        <>
          <div className="flex justify-end">
            <Button
              onClick={() => {
                setEditingVideo(null)
                setVideoModal(true)
              }}
            >
              <Plus size={15} /> Novo vídeo
            </Button>
          </div>

          {videos.length === 0 ? (
            <EmptyState
              icon={<Youtube size={22} />}
              title="Nenhum vídeo cadastrado"
              description="Adicione vídeos do YouTube nas trilhas de finanças, saúde e estilo."
            />
          ) : (
            <Card className="overflow-hidden">
              <div className="divide-y divide-ink-300/40">
                {videos.map((video) => (
                  <div key={video.id} className="flex items-center gap-3 px-4 py-3">
                    <img
                      src={`https://i.ytimg.com/vi/${video.youtubeId}/default.jpg`}
                      alt=""
                      className="h-10 w-16 shrink-0 rounded object-cover"
                      loading="lazy"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{video.title}</p>
                      <p className="truncate text-xs text-ink-500">{video.channel}</p>
                    </div>
                    <Badge tone="brand">{TRACK_LABELS[video.track]}</Badge>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => {
                        setEditingVideo(video)
                        setVideoModal(true)
                      }}
                      aria-label="Editar vídeo"
                    >
                      <Pencil size={15} />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => setDeletingVideo(video)} aria-label="Remover vídeo">
                      <Trash2 size={15} className="text-red-500" />
                    </Button>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </>
      )}

      <Modal
        open={bookModal}
        onClose={() => {
          setBookModal(false)
          setEditingBook(null)
        }}
        title={editingBook ? 'Editar livro' : 'Novo livro'}
        width="max-w-xl"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setBookModal(false)
                setEditingBook(null)
              }}
            >
              Cancelar
            </Button>
            <Button type="submit" form="book-form" disabled={saveBook.isPending}>
              {saveBook.isPending ? 'Salvando…' : 'Salvar'}
            </Button>
          </>
        }
      >
        <form
          id="book-form"
          className="space-y-4"
          onSubmit={(event: FormEvent) => {
            event.preventDefault()
            saveBook.mutate()
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Título" htmlFor="book-title">
              <Input id="book-title" value={bookTitle} onChange={(event) => setBookTitle(event.target.value)} required />
            </Field>
            <Field label="Autor" htmlFor="book-author">
              <Input id="book-author" value={bookAuthor} onChange={(event) => setBookAuthor(event.target.value)} required />
            </Field>
          </div>
          <Field label="Link do PDF" htmlFor="book-pdf" hint="Deve ser um link público (http/https).">
            <Input
              id="book-pdf"
              value={bookPdfUrl}
              onChange={(event) => setBookPdfUrl(event.target.value)}
              placeholder="https://…"
              required
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Categoria" htmlFor="book-category">
              <Input
                id="book-category"
                value={bookCategory}
                onChange={(event) => setBookCategory(event.target.value)}
              />
            </Field>
            <Field label="Fonte" htmlFor="book-source" hint="Ex.: Open Library, Gutendex.">
              <Input id="book-source" value={bookSource} onChange={(event) => setBookSource(event.target.value)} />
            </Field>
          </div>
          <Field label="Capa (URL)" htmlFor="book-cover" hint="Opcional.">
            <Input id="book-cover" value={bookCoverUrl} onChange={(event) => setBookCoverUrl(event.target.value)} />
          </Field>
          <Field label="Descrição" htmlFor="book-description">
            <Textarea
              id="book-description"
              rows={3}
              value={bookDescription}
              onChange={(event) => setBookDescription(event.target.value)}
              placeholder="Opcional"
            />
          </Field>
          {bookError ? <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{bookError}</p> : null}
        </form>
      </Modal>

      <Modal
        open={videoModal}
        onClose={() => {
          setVideoModal(false)
          setEditingVideo(null)
        }}
        title={editingVideo ? 'Editar vídeo' : 'Novo vídeo'}
        width="max-w-xl"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setVideoModal(false)
                setEditingVideo(null)
              }}
            >
              Cancelar
            </Button>
            <Button type="submit" form="video-form" disabled={saveVideo.isPending}>
              {saveVideo.isPending ? 'Salvando…' : 'Salvar'}
            </Button>
          </>
        }
      >
        <form
          id="video-form"
          className="space-y-4"
          onSubmit={(event: FormEvent) => {
            event.preventDefault()
            saveVideo.mutate()
          }}
        >
          <Field label="Título" htmlFor="video-title">
            <Input id="video-title" value={videoTitle} onChange={(event) => setVideoTitle(event.target.value)} required />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Canal" htmlFor="video-channel">
              <Input
                id="video-channel"
                value={videoChannel}
                onChange={(event) => setVideoChannel(event.target.value)}
                required
              />
            </Field>
            <Field label="ID do YouTube" htmlFor="video-youtube" hint="Ex.: dQw4w9WgXcQ">
              <Input
                id="video-youtube"
                value={videoYoutubeId}
                onChange={(event) => setVideoYoutubeId(event.target.value)}
                required
              />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Trilha">
              <Select value={videoTrack} onChange={(event) => setVideoTrack(event.target.value as VideoTrack)}>
                <option value="financas">Finanças</option>
                <option value="saude">Saúde e bem-estar</option>
                <option value="estilo">Estilo e vestimenta</option>
              </Select>
            </Field>
            <Field label="Ordem" htmlFor="video-position" hint="Menor aparece primeiro.">
              <Input
                id="video-position"
                inputMode="numeric"
                value={videoPosition}
                onChange={(event) => setVideoPosition(event.target.value)}
              />
            </Field>
          </div>
          <Field label="Descrição" htmlFor="video-description">
            <Textarea
              id="video-description"
              rows={3}
              value={videoDescription}
              onChange={(event) => setVideoDescription(event.target.value)}
              placeholder="Opcional"
            />
          </Field>
          {videoError ? <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{videoError}</p> : null}
        </form>
      </Modal>

      <Modal
        open={Boolean(deletingBook)}
        onClose={() => setDeletingBook(null)}
        title="Remover livro"
        description={deletingBook ? `"${deletingBook.title}" sairá da biblioteca.` : undefined}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeletingBook(null)}>
              Cancelar
            </Button>
            <Button variant="danger" onClick={() => deletingBook && removeBook.mutate(deletingBook.id)}>
              Remover
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-600">O link do PDF não é afetado — apenas o cadastro no OrbeSaldo.</p>
      </Modal>

      <Modal
        open={Boolean(deletingVideo)}
        onClose={() => setDeletingVideo(null)}
        title="Remover vídeo"
        description={deletingVideo ? `"${deletingVideo.title}" sairá da trilha.` : undefined}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeletingVideo(null)}>
              Cancelar
            </Button>
            <Button variant="danger" onClick={() => deletingVideo && removeVideo.mutate(deletingVideo.id)}>
              Remover
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-600">O vídeo continua disponível no YouTube.</p>
      </Modal>
    </div>
  )
}
