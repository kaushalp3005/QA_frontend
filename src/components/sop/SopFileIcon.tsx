import { FileSpreadsheet, FileText } from 'lucide-react'
import { SOP_FILE_LABEL, type SopFileType } from '@/lib/api/sop'

/** PDF red, Word blue, Excel green — the colours people know them by. */
const STYLES: Record<SopFileType, { Icon: typeof FileText; tone: string }> = {
  pdf: { Icon: FileText, tone: 'bg-danger-50 text-danger-600 dark:bg-danger-500/10' },
  word: { Icon: FileText, tone: 'bg-blue-50 text-blue-600 dark:bg-blue-500/10' },
  excel: { Icon: FileSpreadsheet, tone: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10' },
}

interface Props {
  /** Documents saved before Word / Excel were accepted are all PDFs. */
  type?: SopFileType | null
  size?: number
  className?: string
}

/** The file-type tile shown beside a document. */
export default function SopFileIcon({ type, size = 20, className = 'h-10 w-10' }: Props) {
  const kind = type ?? 'pdf'
  const { Icon, tone } = STYLES[kind]
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-lg ${tone} ${className}`}
      title={SOP_FILE_LABEL[kind]}
    >
      <Icon size={size} />
    </span>
  )
}
