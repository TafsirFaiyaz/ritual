import type { LucideIcon } from 'lucide-react'
import {
  BedDouble,
  BookOpen,
  Coffee,
  Droplets,
  Dumbbell,
  Feather,
  Footprints,
  Heart,
  Lamp,
  Leaf,
  Moon,
  NotebookPen,
  PenLine,
  PhoneOff,
  Power,
  Sparkles,
  Sun,
  Target,
  Timer,
  Wind
} from 'lucide-react'

export const RITUAL_ICON_MAP: Record<string, LucideIcon> = {
  droplets: Droplets,
  sun: Sun,
  bed: BedDouble,
  footprints: Footprints,
  'pen-line': PenLine,
  target: Target,
  'smartphone-off': PhoneOff,
  timer: Timer,
  power: Power,
  sparkles: Sparkles,
  lamp: Lamp,
  moon: Moon,
  'book-open': BookOpen,
  feather: Feather,
  leaf: Leaf,
  coffee: Coffee,
  heart: Heart,
  wind: Wind,
  dumbbell: Dumbbell,
  notebook: NotebookPen
}

export const RITUAL_ICON_OPTIONS = [
  'droplets',
  'sun',
  'coffee',
  'footprints',
  'pen-line',
  'book-open',
  'leaf',
  'timer',
  'sparkles',
  'moon',
  'heart',
  'wind'
] as const

export function ritualIcon(name: string): LucideIcon {
  return RITUAL_ICON_MAP[name] ?? Sparkles
}
