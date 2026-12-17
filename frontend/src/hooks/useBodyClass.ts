import { useEffect } from 'react'

export function useBodyClass(className: string, bgImage?: string) {
  useEffect(() => {
    document.body.className = className
    if (bgImage) {
      document.body.style.setProperty('--bgimg', `url('${bgImage}')`)
    } else {
      document.body.style.removeProperty('--bgimg')
    }
    return () => {
      document.body.className = ''
      document.body.style.removeProperty('--bgimg')
    }
  }, [className, bgImage])
}
