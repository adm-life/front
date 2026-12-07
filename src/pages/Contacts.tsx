import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Download,
  Filter,
  Mail,
  MoreHorizontal,
  Search,
  ShieldOff,
  Tag as TagIcon,
  UserPlus,
  Users,
} from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import type { Contact } from '@/lib/mock'
import { mockTags } from '@/lib/mock'
import { Avatar, Badge, Button, Card, EmptyState, Input, Modal, PageHeader, Skeleton } from '@/components/ui'
import { cn } from '@/lib/utils'
import { formatDateTime } from '@/lib/format'

export function Contacts() {
  const queryClient = useQueryClient()
  const { data = [], isLoading } = useQuery({ queryKey: ['contacts'], queryFn: api.listContacts })
  const [query, setQuery] = useState('')
  const [tag, setTag] = useState<string | null>(null)
  const [selected, setSelected] = useState<Contact | null>(null)
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')

  const update = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<Contact> }) => api.updateContact(id, patch),
    onSuccess: (contact) => {
      queryClient.setQueryData<Contact[]>(['contacts'], (current = []) =>
        current.map((item) => (item.id === contact.id ? contact : item)),
      )
      setSelected(contact)
      toast.success('Contato atualizado.')
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const filtered = useMemo(
    () =>
      data.filter((contact) => {
        const matchesQuery = `${contact.name} ${contact.username} ${contact.email}`
          .toLowerCase()
          .includes(query.toLowerCase())
        const matchesTag = !tag || contact.tags.includes(tag)
        return matchesQuery && matchesTag
      }),
    [data, query, tag],
  )

  function open(contact: Contact) {
    setSelected(contact)
    setEmail(contact.email)
    setName(contact.name)
  }

  function save() {
    if (!selected) return
    update.mutate({ id: selected.id, patch: { email, name } })
  }

  return (
    <div className="mx-auto max-w-7xl space-y-5 p-4 lg:p-6">
      <PageHeader
        title="Contatos"
        description="Todas as pessoas que interagiram com a sua conta."
        actions={
          <>
            <Button variant="secondary">
              <Download size={16} /> Exportar
            </Button>
            <Button>
              <UserPlus size={16} /> Importar CSV
            </Button>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { label: 'Contatos totais', value: data.length, icon: Users },
          { label: 'Novos neste mês', value: 1284, icon: UserPlus },
          { label: 'Opt-outs', value: data.filter((item) => item.optOut).length, icon: ShieldOff },
        ].map((item) => (
          <Card key={item.label} className="flex items-center gap-3 p-4">
            <span className="grid h-10 w-10 place-items-center rounded-lg bg-brand-50 text-brand-700">
              <item.icon size={18} />
            </span>
            <div>
              <p className="text-xs text-ink-500">{item.label}</p>
              <p className="text-lg font-semibold tabular-nums">{new Intl.NumberFormat('pt-BR').format(item.value)}</p>
            </div>
          </Card>
        ))}
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-ink-300/70 p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:max-w-xs">
            <Search size={16} className="pointer-events-none absolute left-3 top-3 text-ink-400" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar por nome, @username ou e-mail…"
              className="pl-9"
              aria-label="Buscar contato"
            />
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Filter size={14} className="text-ink-400" />
            <button
              onClick={() => setTag(null)}
              className={cn(
                'rounded-full px-2.5 py-1 text-[11px] font-medium',
                !tag ? 'bg-brand-600 text-white' : 'bg-canvas text-ink-500',
              )}
            >
              Todas
            </button>
            {mockTags.map((item) => (
              <button
                key={item}
                onClick={() => setTag(item)}
                className={cn(
                  'rounded-full px-2.5 py-1 text-[11px] font-medium',
                  tag === item ? 'bg-brand-600 text-white' : 'bg-canvas text-ink-500 hover:text-ink-900',
                )}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-12 w-full" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-4">
            <EmptyState
              icon={<Users size={24} />}
              title="Nenhum contato encontrado"
              description="Ajuste a busca ou as etiquetas. Novos contatos aparecem aqui automaticamente."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-canvas text-[11px] uppercase tracking-wide text-ink-400">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Contato</th>
                  <th className="px-4 py-2.5 font-medium">Etiquetas</th>
                  <th className="px-4 py-2.5 font-medium">Origem</th>
                  <th className="px-4 py-2.5 font-medium">Última interação</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-300/60">
                {filtered.map((contact) => (
                  <tr key={contact.id} className="hover:bg-canvas/70">
                    <td className="px-4 py-3">
                      <button className="flex items-center gap-2.5 text-left" onClick={() => open(contact)}>
                        <Avatar name={contact.name} color={contact.avatarColor} size={32} />
                        <span>
                          <span className="block text-sm font-medium">{contact.name}</span>
                          <span className="block text-[11px] text-ink-500">@{contact.username}</span>
                        </span>
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {contact.tags.length ? (
                          contact.tags.map((item) => (
                            <Badge key={item} tone="neutral">
                              {item}
                            </Badge>
                          ))
                        ) : (
                          <span className="text-xs text-ink-400">—</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-600">{contact.source}</td>
                    <td className="px-4 py-3 text-xs text-ink-600">{formatDateTime(contact.lastInteraction)}</td>
                    <td className="px-4 py-3">
                      {contact.optOut ? <Badge tone="danger">Opt-out</Badge> : <Badge tone="success">Ativo</Badge>}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button className="rounded-lg p-1.5 text-ink-400 hover:bg-canvas" aria-label="Ações do contato">
                        <MoreHorizontal size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-ink-300/70 px-4 py-2.5 text-[11px] text-ink-500">
          <span>
            {filtered.length} de {data.length} contatos
          </span>
          <span>Página 1</span>
        </div>
      </Card>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title="Detalhes do contato"
        description={selected ? `@${selected.username}` : undefined}
        footer={
          <>
            <Button variant="secondary" onClick={() => setSelected(null)}>
              Fechar
            </Button>
            <Button onClick={save} disabled={update.isPending}>
              {update.isPending ? 'Salvando…' : 'Salvar alterações'}
            </Button>
          </>
        }
      >
        {selected ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <Avatar name={selected.name} color={selected.avatarColor} size={52} />
              <div>
                <p className="text-sm font-semibold">{selected.name}</p>
                <p className="text-xs text-ink-500">Origem: {selected.source}</p>
              </div>
              {selected.optOut ? <Badge tone="danger" className="ml-auto">Opt-out</Badge> : <Badge tone="success" className="ml-auto">Ativo</Badge>}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-medium text-ink-600" htmlFor="contact-name">
                  Nome
                </label>
                <Input id="contact-name" className="mt-1" value={name} onChange={(event) => setName(event.target.value)} />
              </div>
              <div>
                <label className="text-xs font-medium text-ink-600" htmlFor="contact-email">
                  E-mail
                </label>
                <Input id="contact-email" className="mt-1" value={email} onChange={(event) => setEmail(event.target.value)} />
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-ink-600">Etiquetas</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {selected.tags.length ? (
                  selected.tags.map((item) => (
                    <Badge key={item} tone="brand">
                      <TagIcon size={10} /> {item}
                    </Badge>
                  ))
                ) : (
                  <span className="text-xs text-ink-400">Sem etiquetas</span>
                )}
              </div>
            </div>

            <div className="grid gap-2 rounded-lg bg-canvas p-3 text-xs">
              <div className="flex justify-between">
                <span className="text-ink-500">Última interação</span>
                <span className="font-medium">{formatDateTime(selected.lastInteraction)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-500">E-mail</span>
                <span className="flex items-center gap-1 font-medium">
                  <Mail size={11} /> {selected.email || 'não informado'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-500">IGSID</span>
                <span className="font-mono text-[10px]">178414…{(selected.id ?? '').slice(-4)}</span>
              </div>
            </div>

            <p className="text-[11px] leading-relaxed text-ink-400">
              A exclusão de contato remove os dados pessoais em até 15 dias, mantendo apenas métricas anônimas (LGPD).
            </p>
          </div>
        ) : null}
      </Modal>
    </div>
  )
}
