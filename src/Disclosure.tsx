import { useId, useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'

type Props = {
  label: ReactNode
  children: ReactNode
  initial?: boolean
  variant?: string
}

export function Disclosure({ label, children, initial = false, variant = '' }: Props) {
  const id = useId()
  const [open, setOpen] = useState(initial)
  const [visited, setVisited] = useState(initial)
  return (
    <div className={'disclosure ' + variant}>
      <button
        type="button"
        className="toggle"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => {
          setOpen(!open)
          setVisited(true)
        }}
      >
        {label}
        <ChevronDown aria-hidden size={19} className="chevron" />
      </button>
      <div className="collapse-grid" id={id} inert={!open}>
        <div>{visited && children}</div>
      </div>
    </div>
  )
}
