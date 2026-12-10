declare module 'lucide-react' {
  import type { ComponentType, SVGProps } from 'react'
  type Icon = ComponentType<SVGProps<SVGSVGElement> & { size?: number | string; strokeWidth?: number }>
  export const Camera: Icon
  export const Search: Icon
  export const Sun: Icon
  export const Moon: Icon
  export const History: Icon
  export const ShieldCheck: Icon
  export const UploadCloud: Icon
  export const X: Icon
  export const Pill: Icon
  export const ArrowUpRight: Icon
}
