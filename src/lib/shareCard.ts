export interface ShareCardInput {
  eyebrow: string
  title: string
  verdict: string
  lines: Array<{ label: string; value: string; highlight?: boolean }>
  footnote?: string
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.min(radius, width / 2, height / 2)
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + width, y, x + width, y + height, r)
  ctx.arcTo(x + width, y + height, x, y + height, r)
  ctx.arcTo(x, y + height, x, y, r)
  ctx.arcTo(x, y, x + width, y, r)
  ctx.closePath()
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 3,
): number {
  const words = text.split(/\s+/)
  let line = ''
  let lines = 0
  let cursorY = y
  for (const word of words) {
    const next = line ? `${line} ${word}` : word
    if (ctx.measureText(next).width > maxWidth && line) {
      ctx.fillText(line, x, cursorY)
      cursorY += lineHeight
      lines += 1
      line = word
      if (lines >= maxLines) return cursorY
    } else {
      line = next
    }
  }
  if (line && lines < maxLines) {
    ctx.fillText(line, x, cursorY)
    cursorY += lineHeight
  }
  return cursorY
}

/** Gera o cartão 1080x1350 (formato feed do Instagram) com o resultado da simulação. */
export async function generateShareCardBlob(input: ShareCardInput): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1350
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Não foi possível gerar a imagem neste navegador.')

  const gradient = ctx.createLinearGradient(0, 0, 1080, 1350)
  gradient.addColorStop(0, '#06231d')
  gradient.addColorStop(0.55, '#0a3d33')
  gradient.addColorStop(1, '#0e7c66')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 1080, 1350)

  // Órbita decorativa
  ctx.save()
  ctx.translate(880, 170)
  ctx.rotate(-0.42)
  ctx.strokeStyle = 'rgba(233, 196, 106, 0.75)'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.ellipse(0, 0, 230, 104, 0, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.arc(0, 0, 58, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#e9c46a'
  ctx.beginPath()
  ctx.arc(212, -94, 16, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  // Marca
  ctx.fillStyle = '#ffffff'
  ctx.font = '700 54px Sora, Inter, Arial, sans-serif'
  ctx.fillText('Kalisto', 84, 148)
  ctx.fillStyle = '#e9c46a'
  ctx.fillText('.', 84 + ctx.measureText('Kalisto').width, 148)
  ctx.fillStyle = 'rgba(255,255,255,0.72)'
  ctx.font = '500 26px Inter, Arial, sans-serif'
  ctx.fillText('Finanças + qualidade de vida', 84, 192)

  // Selo
  ctx.fillStyle = 'rgba(255,255,255,0.12)'
  roundRect(ctx, 84, 270, 560, 54, 27)
  ctx.fill()
  ctx.fillStyle = '#e9c46a'
  ctx.font = '600 24px Inter, Arial, sans-serif'
  ctx.fillText(input.eyebrow.toUpperCase(), 112, 306)

  // Título
  ctx.fillStyle = '#ffffff'
  ctx.font = '600 50px Sora, Inter, Arial, sans-serif'
  let cursorY = wrapText(ctx, input.title, 84, 410, 900, 62, 3)

  // Veredito
  cursorY += 24
  ctx.fillStyle = 'rgba(255,255,255,0.1)'
  roundRect(ctx, 84, cursorY, 912, 150, 28)
  ctx.fill()
  ctx.fillStyle = '#e9c46a'
  ctx.font = '600 30px Inter, Arial, sans-serif'
  wrapText(ctx, input.verdict, 118, cursorY + 58, 844, 40, 2)
  cursorY += 200

  // Números
  for (const line of input.lines.slice(0, 5)) {
    const height = line.highlight ? 118 : 92
    ctx.fillStyle = line.highlight ? 'rgba(255,255,255,0.96)' : 'rgba(255,255,255,0.1)'
    roundRect(ctx, 84, cursorY, 912, height, 22)
    ctx.fill()
    ctx.textBaseline = 'middle'
    ctx.fillStyle = line.highlight ? '#0a3d33' : 'rgba(255,255,255,0.72)'
    ctx.font = '500 28px Inter, Arial, sans-serif'
    ctx.fillText(line.label, 116, cursorY + height / 2)
    ctx.fillStyle = line.highlight ? '#0a4f44' : '#ffffff'
    ctx.font = `700 ${line.highlight ? 44 : 36}px Sora, Inter, Arial, sans-serif`
    ctx.textAlign = 'right'
    ctx.fillText(line.value, 964, cursorY + height / 2)
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    cursorY += height + 16
  }

  // Rodapé
  ctx.fillStyle = 'rgba(255,255,255,0.65)'
  ctx.font = '400 24px Inter, Arial, sans-serif'
  ctx.fillText(input.footnote ?? 'Simulação feita no Kalisto — cálculos no seu navegador.', 84, 1268)
  ctx.fillStyle = 'rgba(255,255,255,0.45)'
  ctx.font = '400 22px Inter, Arial, sans-serif'
  ctx.fillText('www.kalisto.com.br', 84, 1306)

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('Não foi possível gerar a imagem.'))
    }, 'image/png')
  })
}

export async function shareOrDownloadCard(
  blob: Blob,
  filename: string,
  title: string,
): Promise<'shared' | 'downloaded'> {
  const file = new File([blob], filename, { type: 'image/png' })
  const nav = navigator as Navigator & {
    canShare?: (data: { files: File[] }) => boolean
    share?: (data: { files?: File[]; title?: string; text?: string }) => Promise<void>
  }
  if (nav.share && nav.canShare?.({ files: [file] })) {
    await nav.share({ files: [file], title, text: title })
    return 'shared'
  }
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
  return 'downloaded'
}

export async function copyResultText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    try {
      const area = document.createElement('textarea')
      area.value = text
      area.style.position = 'fixed'
      area.style.opacity = '0'
      document.body.appendChild(area)
      area.select()
      const ok = document.execCommand('copy')
      area.remove()
      return ok
    } catch {
      return false
    }
  }
}
