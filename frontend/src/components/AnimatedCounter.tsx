import { useEffect, useRef } from 'react'
import { animate, useInView } from 'motion/react'

interface AnimatedCounterProps {
  value: number
  suffix?: string
  prefix?: string
  decimals?: number
}

export function AnimatedCounter({
  value,
  suffix = '',
  prefix = '',
  decimals = 0,
}: AnimatedCounterProps) {
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, { once: true, margin: '-50px' })

  useEffect(() => {
    if (!inView || !ref.current) return
    const node = ref.current
    const controls = animate(0, value, {
      duration: 1.5,
      ease: 'easeOut',
      onUpdate(val) {
        node.textContent = `${prefix}${val.toFixed(decimals)}${suffix}`
      },
    })
    return () => controls.stop()
  }, [inView, value, prefix, suffix, decimals])

  return (
    <span ref={ref}>
      {prefix}0{suffix}
    </span>
  )
}
