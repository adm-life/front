import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { HeartPulse, Play, Search, ShieldCheck, Shirt, TrendingUp, Youtube } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { LucideIcon } from 'lucide-react'
import { api } from '@/lib/api'
import { useAuth } from '@/stores/auth'
import type { Video, VideoTrack } from '@/types'
import { Badge, Button, Card, EmptyState, Input, Modal, PageHeader, Skeleton } from '@/components/ui'

const TRACKS: Array<{ value: VideoTrack; label: string; icon: LucideIcon; description: string }> = [
  {
    value: 'financas',
    label: 'Finanças',
    icon: TrendingUp,
    description: 'Educação financeira, investimentos e organização do dinheiro.',
  },
  {
    value: 'saude',
    label: 'Saúde e bem-estar',
    icon: HeartPulse,
    description: 'Corpo, mente e rotinas que sustentam boas decisões.',
  },
  {
    value: 'estilo',
    label: 'Estilo e vestimenta',
    icon: Shirt,
    description: 'Presença, cuidado pessoal e consumo consciente.',
  },
]

export function Videos() {
  const user = useAuth((state) => state.user)
  const [track, setTrack] = useState<VideoTrack>('financas')
  const [search, setSearch] = useState('')
  const [playing, setPlaying] = useState<Video | null>(null)

  const { data: videos = [], isLoading } = useQuery({
    queryKey: ['library', 'videos'],
    queryFn: api.library.videos,
  })

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return videos
      .filter((video) => video.track === track)
      .filter((video) =>
        term
          ? video.title.toLowerCase().includes(term) || video.channel.toLowerCase().includes(term)
          : true,
      )
      .sort((a, b) => a.position - b.position || a.title.localeCompare(b.title))
  }, [videos, track, search])

  const activeTrack = TRACKS.find((item) => item.value === track) ?? TRACKS[0]

  function countFor(value: VideoTrack) {
    return videos.filter((video) => video.track === value).length
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Vídeos"
        description="Trilhas curtas para aprender e manter hábitos saudáveis ao longo da jornada."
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
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1">
            {TRACKS.map((item) => {
              const isActive = item.value === track
              return (
                <button
                  key={item.value}
                  onClick={() => setTrack(item.value)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                    isActive ? 'bg-brand-600 text-white' : 'text-ink-600 hover:bg-canvas'
                  }`}
                >
                  <item.icon size={15} />
                  {item.label}
                  <span
                    className={`rounded-full px-1.5 text-[10px] ${
                      isActive ? 'bg-white/20' : 'bg-ink-300/40 text-ink-600'
                    }`}
                  >
                    {countFor(item.value)}
                  </span>
                </button>
              )
            })}
          </div>
          <div className="relative sm:w-64">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
            <Input
              className="pl-9"
              placeholder="Buscar vídeo ou canal…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
        </div>
      </Card>

      <div>
        <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-500">{activeTrack.label}</h2>
        <p className="text-xs text-ink-400">{activeTrack.description}</p>
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} className="h-52" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Youtube size={22} />}
          title="Nenhum vídeo nesta trilha"
          description="A curadoria ainda não adicionou vídeos aqui. Enquanto isso, explore as outras trilhas."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((video) => (
            <Card key={video.id} className="group overflow-hidden">
              <button
                onClick={() => setPlaying(video)}
                className="relative block w-full text-left"
                aria-label={`Assistir ${video.title}`}
              >
                <img
                  src={`https://i.ytimg.com/vi/${video.youtubeId}/hqdefault.jpg`}
                  alt=""
                  className="aspect-video w-full object-cover"
                  loading="lazy"
                />
                <span className="absolute inset-0 grid place-items-center bg-ink-900/25 opacity-90 transition-opacity group-hover:bg-ink-900/40">
                  <span className="grid h-11 w-11 place-items-center rounded-full bg-surface/90 text-brand-700 shadow-lg">
                    <Play size={18} className="ml-0.5" />
                  </span>
                </span>
              </button>
              <div className="p-4">
                <h3 className="line-clamp-2 text-sm font-semibold leading-snug">{video.title}</h3>
                <p className="mt-1 text-xs text-ink-500">{video.channel}</p>
                {video.description ? (
                  <p className="mt-1.5 line-clamp-2 text-xs text-ink-500">{video.description}</p>
                ) : null}
                <div className="mt-2 flex items-center gap-2">
                  <Badge tone="neutral">{activeTrack.label}</Badge>
                  <a
                    href={`https://www.youtube.com/watch?v=${video.youtubeId}`}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="text-[11px] font-medium text-brand-700 hover:underline"
                  >
                    Abrir no YouTube
                  </a>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(playing)}
        onClose={() => setPlaying(null)}
        title={playing?.title ?? ''}
        description={playing?.channel}
        width="max-w-3xl"
      >
        {playing ? (
          <div className="space-y-3">
            <div className="overflow-hidden rounded-lg bg-black">
              <iframe
                className="aspect-video w-full"
                src={`https://www.youtube-nocookie.com/embed/${playing.youtubeId}?autoplay=1&rel=0`}
                title={playing.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
            {playing.description ? <p className="text-sm text-ink-600">{playing.description}</p> : null}
          </div>
        ) : null}
      </Modal>
    </div>
  )
}
