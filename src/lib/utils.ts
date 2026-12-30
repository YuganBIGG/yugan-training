export const uid = (prefix = 'id') => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`

export const localDateKey = (value: Date | string = new Date()) => {
  const date = typeof value === 'string' ? new Date(value) : value
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export const todayKey = () => localDateKey(new Date())

export const formatDuration = (seconds: number) => {
  if (seconds < 60) return `${seconds}秒`
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.round((seconds % 3600) / 60)
  return hours ? `${hours}小时${minutes ? ` ${minutes}分` : ''}` : `${minutes}分钟`
}

export const formatTimer = (seconds: number) => {
  const safe = Math.max(0, seconds)
  return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`
}

export const formatVolume = (value: number) => value >= 10000 ? `${(value / 10000).toFixed(1)}万` : Math.round(value).toLocaleString('zh-CN')

export const formatDateCN = (value: Date | string) => {
  const date = typeof value === 'string' ? new Date(value) : value
  return `${date.getMonth() + 1}月${date.getDate()}日`
}

export const weekdayCN = (value: Date | string) => ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][typeof value === 'string' ? new Date(value).getDay() : value.getDay()]

export const downloadFile = (content: BlobPart, fileName: string, type = 'application/json') => {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = fileName
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export const readFileText = (file: File) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve(String(reader.result))
  reader.onerror = () => reject(new Error('文件读取失败'))
  reader.readAsText(file)
})

export const compressImage = (file: File) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => {
    const image = new Image()
    image.onload = () => {
      const max = 1000
      const scale = Math.min(1, max / Math.max(image.width, image.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(image.width * scale)
      canvas.height = Math.round(image.height * scale)
      const context = canvas.getContext('2d')
      if (!context) return reject(new Error('图片处理不可用'))
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      resolve(canvas.toDataURL('image/jpeg', 0.76))
    }
    image.onerror = () => reject(new Error('图片格式不受支持'))
    image.src = String(reader.result)
  }
  reader.onerror = () => reject(new Error('图片读取失败'))
  reader.readAsDataURL(file)
})

export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
